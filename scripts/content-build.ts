// Builds the content packs into an existing production build (ADR 0018):
//   npm run build && npm run content:build
//   npm run content:build -- --release    refuses draft or missing content
//   npm run content:build -- --out <dir>  another output folder
// Writes `dist/content/manifest.json` and one immutable file per pack. The
// files themselves are the ones Vite already copied from `public/`.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { CONTENT } from '../src/content/catalog.js';
import { buildPacks, packsFor } from '../src/content/packs.js';
import { validateContent } from '../src/content/validate.js';

// docs/TESTING.md §1: the first lesson's shared download, and what AR adds to it.
const MB = 1024 * 1024;
const FIRST_LESSON_BUDGET = 10 * MB;
const AR_EXTRA_BUDGET = 25 * MB;

const args = process.argv.slice(2).filter((a) => a !== '--');
const release = args.includes('--release');
const outFlag = args.indexOf('--out');
if (outFlag >= 0 && !args[outFlag + 1]) fail('--out needs a folder');
const publicDir = join(process.cwd(), 'public');
const out = outFlag >= 0 ? resolve(args[outFlag + 1]) : join(process.cwd(), 'dist/content');

function fail(message: string): never {
  console.error(`content:build: ${message}`);
  process.exit(1);
}

if (outFlag < 0 && !existsSync(join(process.cwd(), 'dist/index.html'))) fail('no production build in dist/; run npm run build first');

const errors = validateContent(CONTENT, { release, fileExists: (path) => existsSync(join(publicDir, path)) }).filter((i) => i.level === 'error');
if (errors.length) {
  for (const e of errors.slice(0, 10)) console.error(`  ${e.code} ${e.id}: ${e.message}`);
  fail(`${errors.length} content error(s); see npm run content:validate${release ? ' -- --release' : ''}`);
}

const sha256 = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
const { manifest, packs, planned } = buildPacks(CONTENT, {
  release,
  sha256,
  measure: (path) => {
    const data = readFileSync(join(publicDir, path));
    return { sha256: sha256(data), bytes: data.length };
  },
});

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
rmSync(join(out, 'packs'), { recursive: true, force: true });
mkdirSync(join(out, 'packs'), { recursive: true });
packs.forEach((pack, i) => writeFileSync(join(out, manifest.packs[i].file), json(pack)));
writeFileSync(join(out, 'manifest.json'), json(manifest));

const size = (bytes: number) => (bytes >= MB ? `${(bytes / MB).toFixed(2)} MB` : `${(bytes / 1024).toFixed(0)} KB`);
const total = (lessonId: string, mode: '2d' | 'ar') => packsFor(packs, lessonId, mode).reduce((sum, p) => sum + p.bytes, 0);
for (const lesson of CONTENT.lessons) {
  const own = packs.filter((p) => p.lessons[0].id === lesson.id);
  console.log(
    `day ${lesson.day}: ${own.flatMap((p) => p.files).length} new files, shared ${size(own[0].bytes)}, AR ${size(own[1].bytes)}; ` +
      `to play offline: 2D ${size(total(lesson.id, '2d'))}, AR ${size(total(lesson.id, 'ar'))}`,
  );
}
const first = CONTENT.lessons[0].id;
if (total(first, '2d') > FIRST_LESSON_BUDGET) console.warn(`warning: the first lesson is over ${size(FIRST_LESSON_BUDGET)}`);
if (total(first, 'ar') - total(first, '2d') > AR_EXTRA_BUDGET) console.warn(`warning: the first lesson's AR files are over ${size(AR_EXTRA_BUDGET)}`);
if (planned.length) console.log(`left out (planned, no file yet): ${planned.join(', ')}`);
console.log(`content ${manifest.version}: ${packs.length} packs, ${release ? 'release' : 'DRAFT, not for release'}`);
