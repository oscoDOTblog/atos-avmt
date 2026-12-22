// Stroke Master (docs/CONTENT_GUIDE.md §2, ARCHITECTURE.md §3.2): write a
// character stroke by stroke. One reducer serves both clients; the client
// only supplies normalized strokes and the surface kind.
//
// A learn step walks each character through observe (stroke order animated,
// no input) → trace (the character shown, the next stroke highlighted) →
// recall (written from its picture and sound, no guide). A review step asks
// recall only, in a seeded order. Object Discovery traces a new word with
// `traceOnly`: observe → trace, leaving recall for later (ADR 0022). Strokes are checked one at a time: a
// stroke that does not match is rejected with feedback and the learner
// retries it, so a finished character always has every stroke in order.
//
// Evidence: tracing is guided, so it is assisted evidence; completing it
// introduces the writing skill. Recall is independent only without hints;
// after AUTO_HINT_AFTER misses on one stroke its guide appears on its own,
// which also makes the answer assisted. `correct` means no stroke was
// rejected. Raw strokes are never kept in state or results.
//
// Pinyin (ADR 0007) is hidden until the pinyin hint, which shows it for the
// current character's stage only. In recall it makes the answer assisted;
// while observing, tracing or after a character is done it is free.
import type { ConceptSkillRef, InputKind, Mode, Purpose, Skill } from '../learning.js';
import { createRng, hashSeed, shuffle } from '../random.js';
import { checkNextStroke, toleranceFor, type CharacterStrokes, type StrokeAttempt, type WritingSurface } from '../writing/evaluate.js';
import type { Stroke } from '../writing/stroke.js';
import { pauseClock, resumeClock, startClock, tick, type ActiveClock } from './clock.js';
import type { ActivityResult, CommonAction, Evidence } from './contract.js';
import { ACTIVITY_DEFINITIONS } from './definitions.js';

/** Misses on one stroke before its start point and direction are shown. */
export const AUTO_HINT_AFTER = 2;

export interface WritingItem {
  conceptId: string;
  /** The concept's single written character. */
  template: CharacterStrokes;
}

export interface StrokeMasterConfig {
  runId: string;
  seed: number;
  purpose: Purpose;
  mode: Mode;
  surface: WritingSurface;
  items: readonly WritingItem[];
  /** Observe and trace each character before writing it from memory (learn steps). */
  guided: boolean;
  /** With `guided`: stop after the trace; writing from memory comes in a later step. */
  traceOnly?: boolean;
  /** Skills introduced by finishing the trace of a character. */
  introduces: readonly Skill[];
}

export type WritingPhase = 'observe' | 'trace' | 'recall' | 'feedback' | 'complete';
/**
 * `stroke` shows the next stroke's start and direction; `outline` shows the
 * whole character; `pinyin` shows the word's pinyin (ADR 0007).
 */
export type WritingHint = 'stroke' | 'outline' | 'pinyin';

export interface StrokeMasterState {
  config: StrokeMasterConfig;
  /** Item indices in play order. */
  order: readonly number[];
  index: number;
  phase: WritingPhase;
  /** The stage that `feedback` follows. */
  stage: 'trace' | 'recall';
  /** Strokes of the current character accepted so far. */
  accepted: number;
  /** Rejected attempts at the current stroke. */
  misses: number;
  /** Rejected strokes for the current character in this stage. */
  mistakes: number;
  /** Hints shown for the current character's recall. */
  hints: WritingHint[];
  /** Pinyin is showing for the current character's stage (ADR 0007). */
  pinyinShown: boolean;
  /** The latest stroke check, for corrective feedback. */
  lastAttempt: StrokeAttempt | null;
  clock: ActiveClock;
  answerableAtMs: number;
  replays: number;
  evidence: Evidence[];
  introduced: ConceptSkillRef[];
  skippedQuestionIds: string[];
  result?: ActivityResult;
}

export type StrokeMasterAction =
  | CommonAction
  /** The stroke order animation was shown; tracing can start. */
  | { type: 'watched'; atMs: number }
  | { type: 'replay'; atMs: number }
  | { type: 'stroke'; stroke: Stroke; inputKind: InputKind; atMs: number }
  | { type: 'hint'; kind: WritingHint; atMs: number }
  /** Removes the last accepted stroke. */
  | { type: 'undo'; atMs: number }
  /** Removes every accepted stroke of the current character. */
  | { type: 'clear'; atMs: number }
  | { type: 'skip'; atMs: number }
  | { type: 'continue'; atMs: number };

export function startStrokeMaster(config: StrokeMasterConfig, atMs: number): StrokeMasterState {
  if (config.items.length === 0) throw new RangeError('Stroke Master needs at least one character');
  for (const item of config.items) {
    if (item.template.strokes.length === 0) throw new RangeError(`${item.conceptId} has no strokes`);
  }
  const indices = config.items.map((_, i) => i);
  const order = config.guided ? indices : shuffle(indices, createRng(hashSeed(config.seed, 'stroke-master', 'order')));
  return {
    config,
    order,
    index: 0,
    phase: config.guided ? 'observe' : 'recall',
    stage: config.guided ? 'trace' : 'recall',
    accepted: 0,
    misses: 0,
    mistakes: 0,
    hints: [],
    pinyinShown: false,
    lastAttempt: null,
    clock: startClock(atMs),
    answerableAtMs: 0,
    replays: 0,
    evidence: [],
    introduced: [],
    skippedQuestionIds: [],
  };
}

export const currentItem = (state: StrokeMasterState): WritingItem => state.config.items[state.order[state.index]];

/** Stable question ID of the current character's stage, identical on both clients. */
export const questionId = (state: StrokeMasterState, stage: 'trace' | 'recall' = state.stage): string =>
  `w${state.index + 1}-${currentItem(state).conceptId}-${stage}`;

/** Whether the stroke guide shows: always while tracing, after a stroke hint while recalling. */
export const strokeGuideShown = (state: StrokeMasterState): boolean =>
  state.phase === 'trace' || (state.phase === 'recall' && state.hints.includes('stroke'));

function finish(state: StrokeMasterState, status: 'completed' | 'abandoned'): StrokeMasterState {
  const recalls = state.evidence.filter((e) => e.questionId.endsWith('-recall'));
  return {
    ...state,
    phase: 'complete',
    result: {
      runId: state.config.runId,
      activityId: 'stroke-master',
      activityVersion: ACTIVITY_DEFINITIONS['stroke-master'].version,
      mode: state.config.mode,
      purpose: state.config.purpose,
      status,
      evidence: state.evidence,
      introduced: state.introduced,
      skippedQuestionIds: state.skippedQuestionIds,
      activeMs: state.clock.activeMs,
      // Recall only: tracing is guided and never counts as independent.
      score: { correct: recalls.filter((e) => e.correct && !e.assisted).length, answered: recalls.length },
    },
  };
}

const freshCharacter = { accepted: 0, misses: 0, mistakes: 0, hints: [] as WritingHint[], pinyinShown: false, lastAttempt: null };

function nextItem(state: StrokeMasterState): StrokeMasterState {
  const index = state.index + 1;
  if (index >= state.order.length) return finish(state, 'completed');
  const guided = state.config.guided;
  return {
    ...state,
    ...freshCharacter,
    index,
    phase: guided ? 'observe' : 'recall',
    stage: guided ? 'trace' : 'recall',
    replays: 0,
    answerableAtMs: state.clock.activeMs,
  };
}

function evidenceFor(state: StrokeMasterState, inputKind: InputKind): Evidence {
  const id = questionId(state);
  const tracing = state.stage === 'trace';
  return {
    eventId: `${state.config.runId}:${id}`,
    questionId: id,
    conceptId: currentItem(state).conceptId,
    skill: 'writing',
    correct: state.mistakes === 0,
    assisted: tracing || state.hints.length > 0,
    hints: tracing ? [] : [...state.hints],
    firstAttempt: true,
    responseMs: Math.max(0, state.clock.activeMs - state.answerableAtMs),
    inputKind,
  };
}

function stroke(state: StrokeMasterState, drawn: Stroke, inputKind: InputKind): StrokeMasterState {
  const item = currentItem(state);
  const attempt = checkNextStroke(item.template, state.accepted, drawn, toleranceFor(state.config.surface));
  if (!attempt.check.ok) {
    const misses = state.misses + 1;
    const autoHint = state.phase === 'recall' && misses >= AUTO_HINT_AFTER && !state.hints.includes('stroke');
    return {
      ...state,
      misses,
      mistakes: state.mistakes + 1,
      lastAttempt: attempt,
      hints: autoHint ? [...state.hints, 'stroke'] : state.hints,
    };
  }
  const accepted = state.accepted + 1;
  const next = { ...state, accepted, misses: 0, lastAttempt: attempt };
  if (accepted < item.template.strokes.length) return next;
  const evidence = [...state.evidence, evidenceFor(next, inputKind)];
  const introduced =
    state.stage === 'trace'
      ? [...state.introduced, ...state.config.introduces.map((skill) => ({ conceptId: item.conceptId, skill }))]
      : state.introduced;
  return { ...next, phase: 'feedback', evidence, introduced };
}

/** Pure reducer. Actions that do not apply in the current phase return the same state. */
export function reduceStrokeMaster(state: StrokeMasterState, action: StrokeMasterAction): StrokeMasterState {
  if (state.phase === 'complete') return state;
  if (action.type === 'cancel') return finish({ ...state, clock: tick(state.clock, action.atMs) }, 'abandoned');
  if (state.clock.paused) {
    return action.type === 'resume' ? { ...state, clock: resumeClock(state.clock, action.atMs) } : state;
  }
  const timed = { ...state, clock: tick(state.clock, action.atMs) };
  const writing = state.phase === 'trace' || state.phase === 'recall';

  switch (action.type) {
    case 'pause':
      return { ...state, clock: pauseClock(state.clock, action.atMs) };
    case 'resume':
      return state;
    case 'watched':
      return state.phase === 'observe' ? { ...timed, phase: 'trace', answerableAtMs: timed.clock.activeMs } : state;
    case 'replay':
      return { ...timed, replays: state.replays + 1 };
    case 'stroke':
      return writing ? stroke(timed, action.stroke, action.inputKind) : state;
    case 'hint':
      if (action.kind === 'pinyin') {
        if (state.pinyinShown) return state;
        // Help only while writing from memory; otherwise nothing is being measured.
        return { ...timed, pinyinShown: true, hints: state.phase === 'recall' ? [...state.hints, 'pinyin'] : state.hints };
      }
      if (state.phase !== 'recall' || state.hints.includes(action.kind)) return state;
      return { ...timed, hints: [...state.hints, action.kind] };
    case 'undo':
      return writing && state.accepted > 0 ? { ...timed, accepted: state.accepted - 1, misses: 0, lastAttempt: null } : state;
    case 'clear':
      return writing && state.accepted > 0 ? { ...timed, accepted: 0, misses: 0, lastAttempt: null } : state;
    case 'skip': {
      if (state.phase === 'feedback') return state;
      // Skipping a character is neither right nor wrong; a finished trace keeps its evidence.
      const id = questionId(state, state.phase === 'observe' ? 'trace' : state.stage);
      return nextItem({ ...timed, skippedQuestionIds: [...state.skippedQuestionIds, id] });
    }
    case 'continue': {
      if (state.phase !== 'feedback') return state;
      if (state.stage === 'trace' && !state.config.traceOnly) {
        return { ...timed, ...freshCharacter, phase: 'recall', stage: 'recall', answerableAtMs: timed.clock.activeMs };
      }
      return nextItem(timed);
    }
  }
}
