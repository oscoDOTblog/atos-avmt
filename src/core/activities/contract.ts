// Activity state/action/result contract (docs/ARCHITECTURE.md §1.2). Core
// activities are pure reducers: clients send semantic actions with a
// monotonic timestamp, render the returned state and persist the result once.
import type { ConceptSkillRef, InputKind, Mode, Purpose, Skill } from '../learning.js';
import type { ActivityId } from './definitions.js';
import type { Tone } from './tones.js';

/**
 * What the core needs to know about a concept to build questions. The content
 * registry derives these from the authored catalog; no display text, paths
 * or developer glosses reach the rules.
 */
export interface ConceptFacts {
  id: string;
  category: string;
  /** Numeric value of a number word (一 → 1). */
  quantity?: number;
  /** A picture or model shows the referent. */
  visual: boolean;
  /** Prompt audio is authored for the concept. */
  audio: boolean;
  /** Spoken tone of each syllable, for words whose tone can be asked (ADR 0025). */
  tones?: readonly Tone[];
  /** A yes-or-no question: the person it is true of (ADR 0033). */
  asks?: string;
  /** An answer to such a question. */
  reply?: 'yes' | 'no';
  /** A colour word whose paint can be shown (ADR 0028). */
  ink?: true;
  /**
   * Concepts whose picture or sound could be taken for this one (e.g. 手 and
   * 又). They are never offered as each other's distractors.
   */
  confusable?: readonly string[];
}

/**
 * Help a learner can ask for while answering; any of it makes the answer
 * assisted. Selection (ADR 0007): `visual` removes wrong options, `pinyin`
 * reveals pinyin. Writing (ADR 0011): `stroke` shows the next stroke's start
 * and direction, `outline` shows the whole character. Memory grid: `peek`
 * shows the hidden layout again briefly.
 */
export type HintKind = 'visual' | 'pinyin' | 'stroke' | 'outline' | 'peek';

/** One committed answer. `eventId` is deterministic so a replayed save is a no-op. */
export interface Evidence {
  eventId: string;
  questionId: string;
  conceptId: string;
  skill: Skill;
  correct: boolean;
  /** A hint, answer reveal or degraded prompt preceded this answer. */
  assisted: boolean;
  /** Hint kinds used on this question before the answer. */
  hints: HintKind[];
  firstAttempt: boolean;
  /** Active time from the prompt becoming answerable to the answer. */
  responseMs: number;
  inputKind: InputKind;
}

export interface ActivityResult {
  runId: string;
  activityId: ActivityId;
  activityVersion: number;
  mode: Mode;
  purpose: Purpose;
  status: 'completed' | 'abandoned';
  evidence: Evidence[];
  /** Concept skills introduced by discovery; introduction is not mastery. */
  introduced: ConceptSkillRef[];
  /** Skipped questions are neither correct nor wrong. */
  skippedQuestionIds: string[];
  activeMs: number;
  /** Independent first-attempt accuracy, for scored activities. */
  score?: { correct: number; answered: number };
}

/** Actions every activity accepts. */
export type CommonAction =
  | { type: 'pause'; atMs: number }
  | { type: 'resume'; atMs: number }
  | { type: 'cancel'; atMs: number };
