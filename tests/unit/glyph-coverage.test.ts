// A12 (partial, automated): the bundled font subset contains every Chinese
// character the app currently displays, and the AR MSDF charset covers every
// Hanzi used by the spatial UI. Visual rendering on devices stays manual.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { AR_CHARSET } from '../../src/clients/ar/ui/ar-charset';
import { ATLAS_JSON, ATLAS_PAGE } from '../../src/clients/ar/ui/spatial-font-options';
import { readCmap } from './helpers/cmap';

const root = join(__dirname, '../..');
const HAN = /[㐀-䶿一-鿿]/gu;

function filesUnder(dir: string, exts: string[]): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return filesUnder(path, exts);
    return exts.includes(extname(name)) ? [path] : [];
  });
}

function hanzi(paths: string[]): Set<string> {
  const chars = new Set<string>();
  for (const path of paths) {
    for (const [ch] of readFileSync(path, 'utf8').matchAll(HAN)) chars.add(ch);
  }
  return chars;
}

let fontCodepoints: Set<number>;

beforeAll(() => {
  fontCodepoints = readCmap(readFileSync(join(root, 'public/fonts/avmt-sc-subset.otf')));
});

describe('Chinese glyph coverage', () => {
  it('reads a non-trivial character map from the subset', () => {
    expect(fontCodepoints.has('汉'.codePointAt(0)!)).toBe(true);
    expect(fontCodepoints.has('ǚ'.codePointAt(0)!)).toBe(true);
    // A traditional-only character is absent: the subset is not the full font.
    expect(fontCodepoints.has('漢'.codePointAt(0)!)).toBe(false);
  });

  it('bundled subset covers all Hanzi in src/ and public/ui/', () => {
    const used = hanzi([
      ...filesUnder(join(root, 'src'), ['.ts', '.vue']),
      ...filesUnder(join(root, 'public/ui'), ['.uikitml']),
    ]);
    const missing = [...used].filter((ch) => !fontCodepoints.has(ch.codePointAt(0)!));
    expect(missing, 'run `npm run font:subset`').toEqual([]);
  });

  it('AR MSDF charset covers every Hanzi shown by the spatial UI', () => {
    const used = hanzi([
      join(root, 'public/ui/avmt-workstation.uikitml'),
      ...filesUnder(join(root, 'src/clients/ar'), ['.ts']),
    ]);
    const missing = [...used].filter((ch) => !AR_CHARSET.includes(ch));
    expect(missing).toEqual([]);
  });

  it('the prebuilt AR atlas has every glyph of the AR charset', () => {
    const atlas = JSON.parse(readFileSync(join(root, 'public', ATLAS_JSON), 'utf8')) as {
      pages: string[];
      common: { scaleW: number; scaleH: number };
      chars: { char: string; x: number; y: number; width: number; height: number }[];
    };
    const glyphs = new Set(atlas.chars.map((c) => c.char));
    const missing = [...new Set(AR_CHARSET)].filter((ch) => !glyphs.has(ch));
    expect(missing, 'run `npm run font:msdf`').toEqual([]);
    expect(atlas.pages).toEqual([ATLAS_PAGE]);
    // The packer lists glyphs that did not fit, placed past the edge, where they draw as blank blocks.
    const png = readFileSync(join(root, 'public/fonts', ATLAS_PAGE));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([atlas.common.scaleW, atlas.common.scaleH]);
    const outside = atlas.chars.filter((c) => c.x + c.width > atlas.common.scaleW || c.y + c.height > atlas.common.scaleH);
    expect(outside.map((c) => c.char), 'raise ATLAS_OPTIONS.textureSize').toEqual([]);
  });
});
