// Imports stroke data for every writable character (ADR 0011), run with
// vite-node on a developer machine:
//
//   npm run content:strokes [-- --from <extracted package dir>] [--dry-run]
//
// Without --from, `npm pack` fetches the pinned hanzi-writer-data tarball
// into a temporary folder and its npm integrity is checked before use. The
// package's licence file must match the pinned hash. Each character's
// strokes must match the catalog's stroke count. Output: one JSON file per
// character in public/assets/strokes/ (with the modification notice), the
// unaltered ARPHICPL.TXT beside them, and provenance in
// src/content/data/stroke-manifest.json. Unchanged files are skipped.
// Imported strokes are draft until the owner reviews them.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CONTENT } from '../src/content/catalog.js';
import type { StrokeDataRecord } from '../src/content/schema.js';
import {
  convertCharacter,
  INTEGRITY,
  LICENSE_FILE,
  LICENSE_SHA256,
  PACKAGE,
  serializeStrokeFile,
  VERSION,
} from './strokes/hanzi-writer.js';

const MANIFEST = join(process.cwd(), 'src/content/data/stroke-manifest.json');
const PUBLIC = join(process.cwd(), 'public');
const OUT_DIR = 'assets/strokes';

const sha256 = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');

function option(args: string[], name: string): string | undefined {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
}

function writeAtomic(target: string, data: string): void {
  writeFileSync(`${target}.tmp`, data);
  renameSync(`${target}.tmp`, target);
}

/** Fetches and unpacks the pinned tarball; returns the package folder and a cleanup. */
function fetchPackage(): { dir: string; cleanup: () => void } {
  const work = mkdtempSync(join(tmpdir(), 'avmt-strokes-'));
  const cleanup = () => rmSync(work, { recursive: true, force: true });
  try {
    const out = execFileSync('npm', ['pack', `${PACKAGE}@${VERSION}`, '--json', '--pack-destination', work], { encoding: 'utf8' });
    const [packed] = JSON.parse(out) as { filename: string; integrity: string }[];
    const tarball = join(work, packed.filename);
    const integrity = `sha512-${createHash('sha512').update(readFileSync(tarball)).digest('base64')}`;
    if (integrity !== INTEGRITY) throw new Error(`${PACKAGE}@${VERSION} integrity ${integrity} does not match the pinned ${INTEGRITY}`);
    execFileSync('tar', ['-xzf', tarball, '-C', work]);
    return { dir: join(work, 'package'), cleanup };
  } catch (error) {
    cleanup();
    throw error;
  }
}

function main(): void {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const from = option(args, 'from');
  const fetched = from ? null : fetchPackage();
  const dir = from ?? (fetched as { dir: string }).dir;
  try {
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as { name: string; version: string };
    if (pkg.name !== PACKAGE || pkg.version !== VERSION) throw new Error(`${dir} is ${pkg.name}@${pkg.version}, expected ${PACKAGE}@${VERSION}`);
    const license = readFileSync(join(dir, LICENSE_FILE));
    if (sha256(license) !== LICENSE_SHA256) throw new Error(`${LICENSE_FILE} differs from the pinned licence text`);

    const manifest = existsSync(MANIFEST) ? (JSON.parse(readFileSync(MANIFEST, 'utf8')) as Record<string, StrokeDataRecord>) : {};
    const next: Record<string, StrokeDataRecord> = {};
    let written = 0;
    let unchanged = 0;
    if (!dryRun) mkdirSync(join(PUBLIC, OUT_DIR), { recursive: true });

    for (const c of CONTENT.characters) {
      if (!c.writingEnabled || !c.strokeAssetId) continue;
      const key = c.strokeAssetId.slice(c.strokeAssetId.indexOf('.') + 1);
      const file = `${OUT_DIR}/${key}.json`;
      const sourceText = readFileSync(join(dir, `${c.hanzi}.json`), 'utf8');
      const data = serializeStrokeFile(convertCharacter(c.hanzi, JSON.parse(sourceText), c.strokeCount ?? 0));
      const record: StrokeDataRecord = {
        file,
        character: c.hanzi,
        origin: `${PACKAGE}@${VERSION}`,
        sourceSha256: sha256(sourceText),
        sha256: sha256(data),
        bytes: Buffer.byteLength(data),
        strokeCount: c.strokeCount ?? 0,
      };
      next[c.strokeAssetId] = record;
      const target = join(PUBLIC, file);
      const same = manifest[c.strokeAssetId]?.sha256 === record.sha256 && existsSync(target) && sha256(readFileSync(target)) === record.sha256;
      if (same) {
        unchanged++;
        continue;
      }
      console.log(`  ${dryRun ? 'would write' : 'write'} ${c.strokeAssetId} ${c.hanzi} (${record.strokeCount} strokes) -> public/${file}`);
      if (!dryRun) writeAtomic(target, data);
      written++;
    }

    if (!dryRun) {
      const licenseTarget = join(PUBLIC, OUT_DIR, LICENSE_FILE);
      if (!existsSync(licenseTarget) || sha256(readFileSync(licenseTarget)) !== LICENSE_SHA256) writeFileSync(licenseTarget, license);
      const sorted = Object.fromEntries(Object.entries(next).sort(([a], [b]) => a.localeCompare(b)));
      writeAtomic(MANIFEST, `${JSON.stringify(sorted, null, 2)}\n`);
    }
    console.log(`\n${dryRun ? 'dry run: ' : ''}written ${written}, unchanged ${unchanged} (${PACKAGE}@${VERSION})`);
  } finally {
    fetched?.cleanup();
  }
}

main();
