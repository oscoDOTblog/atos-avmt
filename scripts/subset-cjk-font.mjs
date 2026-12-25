#!/usr/bin/env node
// Builds the bundled Simplified Chinese font subset used by both the 2D DOM
// and the AR spatial UI (see docs/adr/0003-chinese-font.md).
//
// Usage:
//   node scripts/subset-cjk-font.mjs <source-font> [faceIndex] [output]
//
// The default source is Noto Sans CJK Regular (SIL OFL 1.1) as shipped by most
// Linux distributions. Face index 2 of NotoSansCJK-Regular.ttc is the
// Simplified Chinese ("SC") face; index 0 is Japanese and draws several Hanzi
// with Japanese glyph forms, so never subset face 0 for AVMT.
//
// The charset is every CJK character found in docs/, src/ and public/ui/ plus
// Latin, Latin-1, pinyin tone marks and CJK punctuation. Re-run after adding
// Chinese strings; the M0 probe reports any glyph missing from the subset.

import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

const source =
  process.argv[2] ?? '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc';
const faceIndex = Number(process.argv[3] ?? 2);
const output =
  process.argv[4] ?? join(root, 'public/fonts/avmt-sc-subset.otf');

const BASE_CHARSET =
  ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~' +
  '·×÷–—‘’“”…' +
  'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüÜĀÁǍÀĒÉĚÈĪÍǏÌŌÓǑÒŪÚǓÙ' +
  '，。、！？：；（）《》「」『』【】～·';

const SCAN_DIRS = ['docs', 'src', 'public/ui'];
const SCAN_EXT = new Set(['.md', '.ts', '.vue', '.uikitml', '.json']);
const HANZI = /[\u2e80-\u2eff\u3400-\u4dbf\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/gu;

async function collectText(dir) {
  let text = '';
  let entries;
  try {
    entries = await readdir(join(root, dir), { withFileTypes: true });
  } catch {
    return text;
  }
  for (const entry of entries) {
    const rel = join(dir, entry.name);
    if (entry.isDirectory()) text += await collectText(rel);
    else if (SCAN_EXT.has(extname(entry.name)))
      text += await readFile(join(root, rel), 'utf8');
  }
  return text;
}

let scanned = '';
for (const dir of SCAN_DIRS) scanned += await collectText(dir);
const charset = new Set(BASE_CHARSET);
for (const match of scanned.matchAll(HANZI)) charset.add(match[0]);

const wasmPath = require.resolve('harfbuzzjs/hb-subset.wasm');
const {
  instance: { exports: hb },
} = await WebAssembly.instantiate(await readFile(wasmPath));

const fontBytes = await readFile(source);
const fontPtr = hb.malloc(fontBytes.byteLength);
new Uint8Array(hb.memory.buffer).set(fontBytes, fontPtr);
const blob = hb.hb_blob_create(fontPtr, fontBytes.byteLength, 2, 0, 0);
const face = hb.hb_face_create(blob, faceIndex);
hb.hb_blob_destroy(blob);

const input = hb.hb_subset_input_create_or_fail();
const unicodes = hb.hb_subset_input_unicode_set(input);
for (const ch of charset) hb.hb_set_add(unicodes, ch.codePointAt(0));
const subset = hb.hb_subset_or_fail(face, input);
hb.hb_subset_input_destroy(input);
if (!subset) throw new Error('hb_subset_or_fail returned null');

const resultBlob = hb.hb_face_reference_blob(subset);
const offset = hb.hb_blob_get_data(resultBlob, 0);
const length = hb.hb_blob_get_length(resultBlob);
if (length === 0) throw new Error(`Subset is empty; check face ${faceIndex}`);
const bytes = new Uint8Array(hb.memory.buffer).slice(offset, offset + length);

hb.hb_blob_destroy(resultBlob);
hb.hb_face_destroy(subset);
hb.hb_face_destroy(face);
hb.free(fontPtr);

await mkdir(dirname(output), { recursive: true });
await writeFile(output, bytes);
console.log(
  `Wrote ${output} (${(length / 1024).toFixed(1)} KiB, ${charset.size} code points, face ${faceIndex})`,
);
