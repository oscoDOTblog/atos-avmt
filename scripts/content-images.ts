// Imports the owner's dtp-manny flashcard pictures for the content catalog
// (ADR 0008), run with vite-node on a developer machine:
//
//   npm run content:images -- --from ../dtp-manny [--dry-run] [--force]
//
// Each AVMT concept with an `imageId` is matched to the Manny card with the
// same Hanzi (variant forms in brackets are ignored). Number cards are not
// imported: AVMT draws counted dots for numbers. The 640 px PNGs become
// 320 px WebP files in public/assets/images/, converted in the preinstalled
// Playwright Chromium; provenance goes to src/content/data/image-manifest.json.
// A picture whose source is unchanged is skipped. Imported pictures are draft
// until the owner reviews them.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { chromium } from 'playwright';
import { CONTENT } from '../src/content/catalog.js';
import type { ImportedImageRecord } from '../src/content/schema.js';

const SIZE = 320;
const QUALITY = 0.85;
const MANIFEST = join(process.cwd(), 'src/content/data/image-manifest.json');
const PUBLIC = join(process.cwd(), 'public');
const VOCABULARY_JSON = 'app/src/main/assets/vocabulary.json';
const DRAWABLES = 'app/src/main/res/drawable-nodpi';
const CARD_FACE = 'app/src/main/java/party/debaucherytea/manny/ui/FlashcardFace.kt';

interface MannyCard {
  id: string;
  sectionId: string;
  hanzi: string;
}

const sha256 = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');

function option(args: string[], name: string): string | undefined {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
}

/** Manny maps card IDs to drawables in FlashcardFace.kt; fall back to its naming convention. */
function drawableFor(root: string, card: MannyCard): string {
  const face = existsSync(join(root, CARD_FACE)) ? readFileSync(join(root, CARD_FACE), 'utf8') : '';
  const match = face.match(new RegExp(`"${card.id}"\\s*->\\s*R\\.drawable\\.(\\w+)`));
  return `${DRAWABLES}/${match ? match[1] : `flashcard_${card.id.replace(/-/g, '_')}_retro`}.png`;
}

async function main(): Promise<number> {
  const args = process.argv.slice(2).filter((a) => a !== '--');
  const from = option(args, 'from');
  if (!from) throw new Error('--from <path to dtp-manny> is required');
  const root = resolve(from);
  const dryRun = args.includes('--dry-run');
  const force = args.includes('--force');
  const commit = execFileSync('git', ['-C', root, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  const sections: { cards: MannyCard[] }[] = JSON.parse(readFileSync(join(root, VOCABULARY_JSON), 'utf8'));
  const cards = sections.flatMap((s) => s.cards).filter((c) => c.sectionId !== 'numbers');
  const manifest: Record<string, ImportedImageRecord> = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};

  const jobs = CONTENT.vocabulary.filter((v) => v.imageId).map((v) => {
    const card = cards.find((c) => c.hanzi.replace(/（.*?）|\(.*?\)/g, '') === v.hanzi);
    const asset = CONTENT.assets.find((a) => a.id === v.imageId);
    return { id: v.imageId as string, hanzi: v.hanzi, card, path: asset?.path as string };
  });
  const missing = jobs.filter((j) => !j.card);
  for (const j of missing) console.log(`  no Manny card for ${j.id} ${j.hanzi}`);

  const browser = dryRun ? null : await chromium.launch();
  const page = browser ? await browser.newPage() : null;
  let imported = 0;
  let skipped = 0;
  try {
    for (const job of jobs) {
      if (!job.card) continue;
      const sourcePath = drawableFor(root, job.card);
      const source = new Uint8Array(readFileSync(join(root, sourcePath)));
      const entry = manifest[job.id];
      if (!force && entry?.sourceSha256 === sha256(source) && entry.file === job.path && existsSync(join(PUBLIC, job.path))) {
        skipped++;
        continue;
      }
      console.log(`  ${dryRun ? 'would import' : 'import'} ${job.id} ${job.hanzi} <- ${job.card.id} ${sourcePath}`);
      if (!page) continue;
      const webp = await page.evaluate(
        async ({ png, size, quality }) => {
          const blob = await (await fetch(`data:image/png;base64,${png}`)).blob();
          const bitmap = await createImageBitmap(blob, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' });
          const canvas = new OffscreenCanvas(size, size);
          canvas.getContext('2d')?.drawImage(bitmap, 0, 0);
          const out = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/webp', quality })).arrayBuffer());
          let binary = '';
          for (const byte of out) binary += String.fromCharCode(byte);
          return btoa(binary);
        },
        { png: Buffer.from(source).toString('base64'), size: SIZE, quality: QUALITY },
      );
      const data = new Uint8Array(Buffer.from(webp, 'base64'));
      if (data.length < 12 || Buffer.from(data.subarray(8, 12)).toString('ascii') !== 'WEBP') throw new Error(`${job.id}: conversion did not produce WebP`);
      const target = join(PUBLIC, job.path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(`${target}.tmp`, data);
      renameSync(`${target}.tmp`, target);
      manifest[job.id] = {
        file: job.path,
        origin: `dtp-manny@${commit}:${job.card.id}`,
        sourcePath,
        sourceSha256: sha256(source),
        sha256: sha256(data),
        bytes: data.length,
        width: SIZE,
        height: SIZE,
      };
      imported++;
    }
  } finally {
    await browser?.close();
  }
  if (imported) {
    const sorted = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
    writeFileSync(MANIFEST, `${JSON.stringify(sorted, null, 2)}\n`);
  }
  console.log(`\n${dryRun ? 'dry run: ' : ''}imported ${imported}, unchanged ${skipped}, without a Manny card ${missing.length}`);
  return missing.length ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(`content:images: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  },
);
