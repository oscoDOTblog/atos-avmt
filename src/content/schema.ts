// Content contracts (docs/CONTENT_GUIDE.md §4). Stable IDs are independent of
// English text, file paths and platform. Authored as typed records so the
// compiler checks shapes; `validate.ts` checks references and teaching rules.
import type { ActivityId } from '../core/activities/definitions.js';
import type { MarketLine, StockItem } from '../core/activities/market.js';
import type { Difficulty } from '../core/activities/selection.js';
import type { ConceptSkillRef, Mode, Purpose, Skill } from '../core/learning.js';

export type ReviewStatus = 'draft' | 'reviewed' | 'approved';

/** Language/asset review record; production builds include approved items only. */
export interface Review {
  status: ReviewStatus;
  reviewer?: string;
  /** ISO date of the review. */
  date?: string;
  notes?: string;
}

export type LicenseId =
  | 'CC0-1.0'
  | 'CC-BY-3.0'
  | 'CC-BY-4.0'
  | 'AWS-Polly-output'
  | 'AVMT-original'
  | 'Owner-generated'
  | 'Arphic-PL';

export interface License {
  id: LicenseId;
  name: string;
  url: string;
  /** Author and source must be credited in the shipped notices. */
  attribution: boolean;
  /** Licence text under `public/` that must accompany the assets. */
  noticePath?: string;
}

export type AssetKind = 'audio' | 'image' | 'model' | 'demonstration' | 'strokes';
export type AssetProvider = 'amazon-polly' | 'poly-pizza' | 'avmt' | 'dtp-manny' | 'hanzi-writer-data';

export interface AssetRecord {
  id: string;
  kind: AssetKind;
  /** Path under `public/`. */
  path: string;
  /** `planned` until the file is generated or downloaded and committed. */
  status: 'planned' | 'present';
  licenseId?: LicenseId;
  source: {
    provider: AssetProvider;
    /** Source page of an external asset (required for external providers once present). */
    url?: string;
    author?: string;
    title?: string;
  };
  /** Audio: the Mandarin text to synthesize or record. */
  text?: string;
  /** Strokes: the number of strokes in the imported data. */
  strokeCount?: number;
  review: Review;
}

/**
 * Provenance of one generated speech clip, written by `npm run content:audio`
 * to `data/audio-manifest.json`. An audio asset is present only while its
 * entry speaks the asset's current text.
 */
export interface AudioClipRecord {
  text: string;
  /** Path under `public/`. */
  file: string;
  provider: 'amazon-polly';
  voice: string;
  engine: string;
  language: string;
  format: 'mp3';
  sampleRate: string;
  /** SHA-256 of the synthesis request (text and voice settings). */
  requestHash: string;
  /** SHA-256 and size of the clip file. */
  sha256: string;
  bytes: number;
  /** Set when the clip was reused from another project's Polly output. */
  origin?: string;
}

/**
 * A picture imported from the owner's dtp-manny flashcards by
 * `npm run content:images`, recorded in `data/image-manifest.json`.
 */
export interface ImportedImageRecord {
  /** Path under `public/`. */
  file: string;
  /** `dtp-manny@<commit>:<card id>`. */
  origin: string;
  /** Source file inside the dtp-manny repository, and its SHA-256. */
  sourcePath: string;
  sourceSha256: string;
  sha256: string;
  bytes: number;
  width: number;
  height: number;
}

/**
 * Stroke data for one writable character, imported by `npm run content:strokes`
 * from the pinned hanzi-writer-data package and recorded in
 * `data/stroke-manifest.json` (ADR 0011).
 */
export interface StrokeDataRecord {
  /** Path under `public/`. */
  file: string;
  character: string;
  /** `hanzi-writer-data@<version>`. */
  origin: string;
  /** SHA-256 of the source `<character>.json` inside the package. */
  sourceSha256: string;
  sha256: string;
  bytes: number;
  strokeCount: number;
}

export type Category =
  | 'greeting'
  | 'person'
  | 'body'
  | 'nature'
  | 'place'
  | 'action'
  | 'descriptor'
  | 'food'
  | 'drink'
  | 'object'
  | 'animal'
  | 'furniture'
  | 'number'
  | 'color'
  | 'measure'
  | 'social';

export interface VocabularyItem {
  id: string;
  hanzi: string;
  /** Dictionary pinyin with tone marks, syllables of one word joined. */
  pinyin: string;
  category: Category;
  characterIds: string[];
  audioId: string;
  imageId?: string;
  cardId?: string;
  modelId?: string;
  demonstrationId?: string;
  /** Numeric value of a number word. */
  quantity?: number;
  /**
   * Colour words: the paint on the word's card, #rrggbb. The word ends in 色,
   * and the character before it stands for it by itself (红 for 红色).
   */
  ink?: string;
  /** What the prompt audio says when it differs from `hanzi` (食 for the radical 饣). */
  spokenText?: string;
  /** Concepts whose picture or sound could be taken for this one; never each other's distractors. */
  confusableWith?: string[];
  skills: Skill[];
  tags: string[];
  /** Developer-only English gloss. Never rendered in learning views. */
  devGloss: string;
  review: Review;
}

export interface CharacterItem {
  id: string;
  hanzi: string;
  pinyin: string[];
  strokeCount?: number;
  strokeAssetId?: string;
  writingEnabled: boolean;
  /** Radical forms of this character, e.g. 亻 for 人 (dtp-manny cards). */
  variants?: string[];
  review: Review;
}

export interface LessonStep {
  id: string;
  activityId: ActivityId;
  purpose: Purpose;
  introduces: ConceptSkillRef[];
  practices: ConceptSkillRef[];
  durationTargetSeconds: number;
  /** Short authoring note on the variant, e.g. a stroke focus. */
  variant: string;
  difficulty?: Difficulty;
  questionCount?: number;
  /** Choose-one steps: wrong answers come only from this step's own words (左 against 右, one colour against another). */
  contrast?: true;
  /** Mandarin Market: order IDs, or concept IDs for an order of the bare noun. */
  orders?: string[];
}

export interface Lesson {
  id: string;
  version: number;
  day: number;
  titleZh: string;
  prerequisiteLessonIds: string[];
  steps: LessonStep[];
  review: Review;
}

/** One file of a pack, as `npm run content:build` measured it. */
export interface PackFile {
  /** Path under `public/`. */
  path: string;
  sha256: string;
  bytes: number;
  licenseId: LicenseId;
  /** The asset; absent for a licence text. */
  assetId?: string;
  /** Credit required by the licence. */
  author?: string;
}

/**
 * The files one lesson adds in one mode (ADR 0018). A lesson can be played
 * offline with its pack and everything its `dependencies` lead to.
 */
export interface ContentPack {
  schemaVersion: 1;
  id: string;
  /** Hash of the pack's own contents: the same version always means the same files. */
  version: string;
  lessons: { id: string; version: number }[];
  /** Modes the files are for: shared packs list both, AR packs only `ar`. */
  modes: Mode[];
  /** Pack IDs. */
  dependencies: string[];
  files: PackFile[];
  /** Total size of `files`. */
  bytes: number;
}

export interface ContentManifest {
  schemaVersion: 1;
  /** Hash over every pack version. */
  version: string;
  /** True only when built with `--release`: everything is present and approved. */
  release: boolean;
  /** Licences the packed files use, for the notices. */
  licenses: License[];
  packs: (Pick<ContentPack, 'id' | 'version' | 'modes' | 'dependencies' | 'bytes'> & {
    /** Pack file, next to the manifest. */
    file: string;
    lessons: string[];
  })[];
}

/** A Mandarin Market order: one or two amounts of things (ADR 0027). */
export interface OrderItem {
  id: string;
  hanzi: string;
  /** As spoken: 一 with the tone it has before the measure word. */
  pinyin: string;
  audioId: string;
  lines: readonly MarketLine[];
  review: Review;
}

/** A phrase pattern with its scene (docs/CONTENT_GUIDE.md §1.4, ADR 0033). */
export interface PhraseItem {
  id: string;
  hanzi: string;
  /** `hanzi`, broken where a small card may break it. */
  lines: string[];
  /** As spoken: 不 and 一 with the tone they take here. */
  pinyin: string;
  audioId: string;
  modelId: string;
  cardId: string;
  /** Words the learner must have met before this phrase. */
  wordIds: string[];
  /** A yes-or-no question about who someone is: the person it is true of. */
  asks?: string;
  /** An answer to such a question. */
  reply?: 'yes' | 'no';
  skills: Skill[];
  /** Developer-only English gloss. Never rendered in learning views. */
  devGloss: string;
  review: Review;
}

export interface ContentSource {
  licenses: readonly License[];
  assets: readonly AssetRecord[];
  characters: readonly CharacterItem[];
  vocabulary: readonly VocabularyItem[];
  phrases: readonly PhraseItem[];
  orders: readonly OrderItem[];
  /** Everything a market stall can sell. */
  stock: readonly StockItem[];
  lessons: readonly Lesson[];
}
