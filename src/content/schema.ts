// Content contracts (docs/CONTENT_GUIDE.md §4). Stable IDs are independent of
// English text, file paths and platform. Authored as typed records so the
// compiler checks shapes; `validate.ts` checks references and teaching rules.
import type { ActivityId } from '../core/activities/definitions.js';
import type { Difficulty } from '../core/activities/selection.js';
import type { ConceptSkillRef, Purpose, Skill } from '../core/learning.js';

export type ReviewStatus = 'draft' | 'reviewed' | 'approved';

/** Language/asset review record; production builds include approved items only. */
export interface Review {
  status: ReviewStatus;
  reviewer?: string;
  /** ISO date of the review. */
  date?: string;
  notes?: string;
}

export type LicenseId = 'CC0-1.0' | 'CC-BY-3.0' | 'CC-BY-4.0' | 'AWS-Polly-output' | 'AVMT-original';

export interface License {
  id: LicenseId;
  name: string;
  url: string;
  /** Author and source must be credited in the shipped notices. */
  attribution: boolean;
}

export type AssetKind = 'audio' | 'image' | 'model' | 'demonstration';
export type AssetProvider = 'amazon-polly' | 'poly-pizza' | 'avmt';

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
  review: Review;
}

export type Category = 'greeting' | 'food' | 'drink' | 'object' | 'animal' | 'furniture' | 'number';

export interface VocabularyItem {
  id: string;
  hanzi: string;
  /** Dictionary pinyin with tone marks, syllables of one word joined. */
  pinyin: string;
  category: Category;
  characterIds: string[];
  audioId: string;
  imageId?: string;
  modelId?: string;
  demonstrationId?: string;
  /** Numeric value of a number word. */
  quantity?: number;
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

export interface ContentSource {
  licenses: readonly License[];
  assets: readonly AssetRecord[];
  characters: readonly CharacterItem[];
  vocabulary: readonly VocabularyItem[];
  lessons: readonly Lesson[];
}
