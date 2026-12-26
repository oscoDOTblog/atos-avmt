// Content packs (docs/CONTENT_GUIDE.md §4, ADR 0018). Pure: file sizes and the
// hash function are injected, so the same rules run in unit tests and in
// `npm run content:build`.
//
// Each lesson gets a shared pack and an AR pack holding only what its
// prerequisites do not already bring. A question may offer anything
// introduced earlier as a distractor, so a lesson needs its whole
// dependency chain, not just its own words.
import { MOTIONS } from './data/motion.js';
import { REPLY_PICTURES } from './data/phrases.js';
import type { Mode } from '../core/learning.js';
import type { ContentManifest, ContentPack, ContentSource, Lesson, PackFile } from './schema.js';

export interface PackInputs {
  /** Hash and size of a file under `public/`. */
  measure: (publicPath: string) => { sha256: string; bytes: number };
  sha256: (text: string) => string;
  release: boolean;
}

export interface BuiltContent {
  manifest: ContentManifest;
  packs: ContentPack[];
  /** Referenced assets whose files do not exist yet. */
  planned: string[];
}

export const packId = (lessonId: string, mode: Mode): string => `pack.${lessonId.slice('lesson.'.length)}${mode === 'ar' ? '.ar' : ''}`;

const VERSION_LENGTH = 12;

/** Asset IDs a lesson's own steps can show or play, split by who needs them. */
function lessonAssets(source: ContentSource, lesson: Lesson): { shared: Set<string>; ar: Set<string> } {
  const vocabulary = new Map(source.vocabulary.map((v) => [v.id, v]));
  const phrases = new Map(source.phrases.map((p) => [p.id, p]));
  const characters = new Map(source.characters.map((c) => [c.id, c]));
  const shared = new Set<string>();
  const ar = new Set<string>();
  const add = (set: Set<string>, ...ids: (string | undefined)[]) => ids.forEach((id) => id && set.add(id));
  const orders = new Map(source.orders.map((o) => [o.id, o]));
  for (const step of lesson.steps) {
    if (step.activityId === 'mandarin-market') {
      add(shared, 'image.market-stall', 'image.market-vendor', 'image.market-basket');
      add(ar, `model.motion-${MOTIONS.market.key}`);
    }
    add(shared, ...(step.orders ?? []).map((id) => orders.get(id)?.audioId));
    for (const { conceptId, skill } of [...step.introduces, ...step.practices]) {
      const p = phrases.get(conceptId);
      if (p) {
        add(shared, p.audioId, p.cardId);
        add(ar, p.modelId);
        // Quick Reply shows the person who is asked, and that person answering.
        const replies = step.activityId === 'quick-reply' && p.asks ? REPLY_PICTURES[p.asks] : undefined;
        if (p.asks && replies) {
          const person = vocabulary.get(p.asks);
          add(shared, person?.cardId, `image.card.${replies.yes}`, `image.card.${replies.no}`);
          add(ar, person?.modelId, `model.${replies.yes}`, `model.${replies.no}`);
        }
        continue;
      }
      const v = vocabulary.get(conceptId);
      if (!v) throw new RangeError(`${step.id}: unknown concept ${conceptId}`);
      // The imported picture stays: it stands in when the rendered card fails.
      add(shared, v.audioId, v.cardId, v.imageId, v.demonstrationId);
      add(ar, v.modelId);
      const motion = MOTIONS[conceptId];
      if (motion) add(ar, `model.motion-${motion.key}`);
      if (skill === 'writing') add(shared, ...v.characterIds.map((id) => characters.get(id)?.strokeAssetId));
    }
  }
  return { shared, ar };
}

type PackRef = Pick<ContentPack, 'id' | 'dependencies'>;

/** A pack and everything it depends on, each once. */
function closure<P extends PackRef>(packs: readonly P[], rootId: string): P[] {
  const byId = new Map(packs.map((p) => [p.id, p]));
  const needed = new Map<string, P>();
  const visit = (id: string) => {
    if (needed.has(id)) return;
    const pack = byId.get(id);
    if (!pack) throw new RangeError(`Unknown pack ${id}`);
    needed.set(id, pack);
    pack.dependencies.forEach(visit);
  };
  visit(rootId);
  return [...needed.values()];
}

/** Packs to install to play a lesson in a mode: its own pack first, then every dependency. */
export const packsFor = <P extends PackRef>(packs: readonly P[], lessonId: string, mode: Mode): P[] => closure(packs, packId(lessonId, mode));

export function buildPacks(source: ContentSource, { measure, sha256, release }: PackInputs): BuiltContent {
  const assets = new Map(source.assets.map((a) => [a.id, a]));
  const licenses = new Map(source.licenses.map((l) => [l.id, l]));
  const packs: ContentPack[] = [];
  const planned = new Set<string>();

  const assetFile = (id: string): PackFile | null => {
    const asset = assets.get(id);
    if (!asset) throw new RangeError(`Unknown asset ${id}`);
    if (asset.status !== 'present') {
      planned.add(id);
      return null;
    }
    if (!asset.licenseId) throw new RangeError(`${id} has no licence`);
    const credit = licenses.get(asset.licenseId)?.attribution && asset.source.author;
    return { path: asset.path, ...measure(asset.path), licenseId: asset.licenseId, assetId: id, ...(credit ? { author: credit } : {}) };
  };

  const addPack = (lesson: Lesson, mode: Mode, assetIds: ReadonlySet<string>) => {
    const dependencies = lesson.prerequisiteLessonIds.map((id) => packId(id, mode));
    if (mode === 'ar') dependencies.unshift(packId(lesson.id, '2d'));
    const inherited = new Set(dependencies.flatMap((id) => closure(packs, id).flatMap((p) => p.files.map((f) => f.path))));
    const files = [...assetIds].map(assetFile).filter((f): f is PackFile => f !== null);
    for (const licenseId of new Set(files.map((f) => f.licenseId))) {
      const notice = licenses.get(licenseId)?.noticePath;
      if (notice) files.push({ path: notice, ...measure(notice), licenseId });
    }
    const own = files.filter((f) => !inherited.has(f.path)).sort((a, b) => (a.path < b.path ? -1 : 1));
    const contents = {
      schemaVersion: 1 as const,
      id: packId(lesson.id, mode),
      lessons: [{ id: lesson.id, version: lesson.version }],
      modes: (mode === 'ar' ? ['ar'] : ['2d', 'ar']) as Mode[],
      dependencies,
      files: own,
      bytes: own.reduce((sum, f) => sum + f.bytes, 0),
    };
    packs.push({ ...contents, version: sha256(JSON.stringify(contents)).slice(0, VERSION_LENGTH) });
  };

  // Prerequisites are always earlier days (validator), so day order builds them first.
  for (const lesson of [...source.lessons].sort((a, b) => a.day - b.day)) {
    const { shared, ar } = lessonAssets(source, lesson);
    addPack(lesson, '2d', shared);
    addPack(lesson, 'ar', ar);
  }

  const used = new Set(packs.flatMap((p) => p.files.map((f) => f.licenseId)));
  const manifest: ContentManifest = {
    schemaVersion: 1,
    version: sha256(packs.map((p) => `${p.id}@${p.version}`).join('\n')).slice(0, VERSION_LENGTH),
    release,
    licenses: source.licenses.filter((l) => used.has(l.id)),
    packs: packs.map((p) => ({
      id: p.id,
      version: p.version,
      file: `packs/${p.id}-${p.version}.json`,
      lessons: p.lessons.map((l) => l.id),
      modes: p.modes,
      dependencies: p.dependencies,
      bytes: p.bytes,
    })),
  };
  return { manifest, packs, planned: [...planned].sort() };
}
