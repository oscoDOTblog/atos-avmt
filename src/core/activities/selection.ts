// Shared rules for the choose-one activities (docs/CONTENT_GUIDE.md §2):
// Sound Hunt (hear a word, pick the referent), Character Smash (audio or
// picture, pick the Hanzi) and Number Rush (audio or quantity, pick the
// written number). One deterministic generator and one reducer serve both
// clients, so the same seed gives the same questions and evidence in 2D and AR.
import { ACTIVITY_DEFINITIONS } from './definitions.js';
import type { Mode, Purpose, Skill, InputKind } from '../learning.js';
import { createRng, hashSeed, shuffle, type Rng } from '../random.js';
import { pauseClock, resumeClock, startClock, tick, type ActiveClock } from './clock.js';
import type { ActivityResult, CommonAction, ConceptFacts, Evidence, HintKind } from './contract.js';

export const SELECTION_ACTIVITIES = ['sound-hunt', 'character-smash', 'number-rush'] as const;
export type SelectionActivityId = (typeof SELECTION_ACTIVITIES)[number];

export type PromptKind = 'audio' | 'picture' | 'quantity';
/** The hints a choose-one activity offers (ADR 0007). */
export type SelectionHintKind = Extract<HintKind, 'visual' | 'pinyin'>;
export type OptionKind = 'picture' | 'hanzi';
export type Difficulty = 0 | 1 | 2;

interface SelectionRules {
  skill: Skill;
  optionKind: OptionKind;
  /** Option count per difficulty, reduced when the eligible pool is smaller. */
  optionCounts: readonly [number, number, number];
  candidate: (concept: ConceptFacts, difficulty: Difficulty) => boolean;
  prompts: (concept: ConceptFacts) => PromptKind[];
}

const NUMBER_RANGE: readonly [number, number, number] = [3, 5, 10];

export const SELECTION_RULES: Readonly<Record<SelectionActivityId, SelectionRules>> = {
  'sound-hunt': {
    skill: 'listening',
    optionKind: 'picture',
    optionCounts: [2, 4, 6],
    candidate: (c) => c.quantity === undefined && c.visual && c.audio,
    prompts: () => ['audio'],
  },
  'character-smash': {
    skill: 'reading',
    optionKind: 'hanzi',
    optionCounts: [2, 4, 6],
    candidate: (c) => c.quantity === undefined && (c.audio || c.visual),
    prompts: (c) => [...(c.audio ? (['audio'] as const) : []), ...(c.visual ? (['picture'] as const) : [])],
  },
  'number-rush': {
    skill: 'reading',
    optionKind: 'hanzi',
    optionCounts: [3, 4, 6],
    candidate: (c, d) => c.quantity !== undefined && c.quantity <= NUMBER_RANGE[d],
    prompts: (c) => (c.audio ? ['audio', 'quantity'] : ['quantity']),
  },
};

export interface SelectionConfig {
  runId: string;
  seed: number;
  activityId: SelectionActivityId;
  purpose: Purpose;
  mode: Mode;
  /** Concepts already introduced for the activity's skill: the option pool. */
  eligibleConceptIds: readonly string[];
  /** Concepts this run tests; defaults to the whole eligible pool. */
  targetConceptIds?: readonly string[];
  difficulty: Difficulty;
  questionCount: number;
  /** Start with a demonstration question that produces no evidence. */
  demo: boolean;
}

export interface SelectionPrompt {
  kind: PromptKind;
  conceptId: string;
  /** For quantity prompts: how many items to show. */
  quantity?: number;
}

export interface SelectionQuestion {
  /** Stable for a given seed and pool, identical on both clients. */
  id: string;
  index: number;
  targetConceptId: string;
  skill: Skill;
  prompt: SelectionPrompt;
  optionKind: OptionKind;
  /** Option concept IDs in display order; each appears once. */
  options: string[];
}

export type GenerationResult =
  | { ok: true; questions: SelectionQuestion[]; demo?: SelectionQuestion }
  | { ok: false; reason: 'too-few-concepts' | 'no-targets' };

function candidates(config: SelectionConfig, concepts: readonly ConceptFacts[]): ConceptFacts[] {
  const rules = SELECTION_RULES[config.activityId];
  const eligible = new Set(config.eligibleConceptIds);
  return concepts.filter((c) => eligible.has(c.id) && rules.candidate(c, config.difficulty));
}

const confusable = (a: ConceptFacts, b: ConceptFacts): boolean =>
  Boolean(a.confusable?.includes(b.id) || b.confusable?.includes(a.id));

/** Option-position deck: correct answers are spread evenly over positions. */
function positionDeck(count: number, rng: Rng): () => number {
  let deck: number[] = [];
  return () => {
    if (deck.length === 0) deck = shuffle([...Array(count).keys()], rng);
    return deck.pop() as number;
  };
}

function buildQuestion(
  config: SelectionConfig,
  index: number,
  target: ConceptFacts,
  pool: readonly ConceptFacts[],
  optionCount: number,
  position: number,
  rng: Rng,
  idPrefix = '',
): SelectionQuestion {
  const rules = SELECTION_RULES[config.activityId];
  const distractors = shuffle(
    pool.filter((c) => c.id !== target.id && !confusable(target, c)),
    rng,
  ).slice(0, optionCount - 1).map((c) => c.id);
  const options = [...distractors];
  options.splice(position, 0, target.id);
  const kinds = rules.prompts(target);
  const kind = kinds[Math.floor(rng() * kinds.length)];
  return {
    id: `${idPrefix}q${index + 1}-${target.id}`,
    index,
    targetConceptId: target.id,
    skill: rules.skill,
    prompt: kind === 'quantity' ? { kind, conceptId: target.id, quantity: target.quantity } : { kind, conceptId: target.id },
    optionKind: rules.optionKind,
    options,
  };
}

/**
 * Deterministic question generation. Distractors come only from the eligible
 * pool (never unintroduced concepts); with a small pool the option count is
 * reduced, and with fewer than two candidates the activity is unavailable.
 */
export function generateSelectionQuestions(
  config: SelectionConfig,
  concepts: readonly ConceptFacts[],
): GenerationResult {
  const pool = candidates(config, concepts);
  if (pool.length < 2) return { ok: false, reason: 'too-few-concepts' };
  const wanted = new Set(config.targetConceptIds ?? config.eligibleConceptIds);
  const targets = pool.filter((c) => wanted.has(c.id));
  if (targets.length === 0 || config.questionCount < 1) return { ok: false, reason: 'no-targets' };

  const rng = createRng(hashSeed(config.seed, config.activityId, 'questions'));
  const optionCount = Math.min(SELECTION_RULES[config.activityId].optionCounts[config.difficulty], pool.length);
  const nextPosition = positionDeck(optionCount, rng);

  // Cycle through shuffled targets so each is asked before any repeats and
  // the same concept is never asked twice in a row.
  const questions: SelectionQuestion[] = [];
  let deck: ConceptFacts[] = [];
  let previous: string | undefined;
  for (let index = 0; index < config.questionCount; index++) {
    if (deck.length === 0) {
      deck = shuffle(targets, rng);
      if (deck.length > 1 && deck[0].id === previous) [deck[0], deck[1]] = [deck[1], deck[0]];
    }
    const target = deck.shift() as ConceptFacts;
    previous = target.id;
    const usable = pool.filter((c) => c.id === target.id || !confusable(target, c)).length;
    if (usable < 2) return { ok: false, reason: 'too-few-concepts' };
    // Confusable concepts can shrink the options; the position stays in range.
    const count = Math.min(optionCount, usable);
    questions.push(buildQuestion(config, index, target, pool, count, nextPosition() % count, rng));
  }

  if (!config.demo) return { ok: true, questions };
  const demoRng = createRng(hashSeed(config.seed, config.activityId, 'demo'));
  // The pool has at least two candidates, so a different target always exists.
  const [demoTarget] = shuffle(pool.filter((c) => c.id !== questions[0].targetConceptId), demoRng);
  const demo = buildQuestion(config, 0, demoTarget, pool, 2, Math.floor(demoRng() * 2), demoRng, 'demo-');
  return { ok: true, questions, demo };
}

// ---- Run state ---------------------------------------------------------------

/**
 * demo: a worked example is shown, no evidence. presenting: the prompt plays
 * (answers are not yet timed). answering: options are live. correction: the
 * first answer was wrong; the correct option is revealed and must be chosen.
 * feedback: the question is resolved. complete: the result is final.
 */
export type SelectionPhase = 'demo' | 'presenting' | 'answering' | 'correction' | 'feedback' | 'complete';

export interface SelectionState {
  config: SelectionConfig;
  questions: readonly SelectionQuestion[];
  demo?: SelectionQuestion;
  phase: SelectionPhase;
  index: number;
  clock: ActiveClock;
  /** Active time at which the current prompt became answerable. */
  answerableAtMs: number;
  /** Options removed by a hint for the current question. */
  hiddenOptions: string[];
  /** Wrong options chosen for the current question. */
  wrongOptions: string[];
  /** Hints used on the current question while it was unanswered (they make the answer assisted). */
  hints: HintKind[];
  /** Pinyin is revealed for the current question (ADR 0007: hidden until asked for). */
  pinyinShown: boolean;
  /** The prompt could not be presented as authored (e.g. audio missing); answers count as assisted. */
  promptDegraded: boolean;
  replays: number;
  evidence: Evidence[];
  skippedQuestionIds: string[];
  result?: ActivityResult;
}

export type SelectionAction =
  | CommonAction
  | { type: 'start'; atMs: number }
  | { type: 'prompt-ready'; atMs: number; degraded?: boolean }
  | { type: 'select'; conceptId: string; inputKind: InputKind; atMs: number }
  | { type: 'hint'; kind: SelectionHintKind; atMs: number }
  | { type: 'replay'; atMs: number }
  | { type: 'skip'; atMs: number }
  | { type: 'continue'; atMs: number };

export function startSelection(
  config: SelectionConfig,
  concepts: readonly ConceptFacts[],
  atMs: number,
): { ok: true; state: SelectionState } | { ok: false; reason: 'too-few-concepts' | 'no-targets' } {
  const generated = generateSelectionQuestions(config, concepts);
  if (!generated.ok) return generated;
  return {
    ok: true,
    state: {
      config,
      questions: generated.questions,
      demo: generated.demo,
      phase: generated.demo ? 'demo' : 'presenting',
      index: 0,
      clock: startClock(atMs),
      answerableAtMs: 0,
      hiddenOptions: [],
      wrongOptions: [],
      hints: [],
      pinyinShown: false,
      promptDegraded: false,
      replays: 0,
      evidence: [],
      skippedQuestionIds: [],
    },
  };
}

export const currentQuestion = (state: SelectionState): SelectionQuestion | undefined =>
  state.phase === 'demo' ? state.demo : state.questions[state.index];

function finish(state: SelectionState, status: 'completed' | 'abandoned'): SelectionState {
  const firstAttempts = state.evidence.filter((e) => e.firstAttempt);
  const definition = ACTIVITY_DEFINITIONS[state.config.activityId];
  return {
    ...state,
    phase: 'complete',
    result: {
      runId: state.config.runId,
      activityId: state.config.activityId,
      activityVersion: definition.version,
      mode: state.config.mode,
      purpose: state.config.purpose,
      status,
      evidence: state.evidence,
      introduced: [],
      skippedQuestionIds: state.skippedQuestionIds,
      activeMs: state.clock.activeMs,
      score: {
        correct: firstAttempts.filter((e) => e.correct && !e.assisted).length,
        answered: firstAttempts.length,
      },
    },
  };
}

function nextQuestion(state: SelectionState): SelectionState {
  const index = state.index + 1;
  if (index >= state.questions.length) return finish(state, 'completed');
  return { ...state, index, phase: 'presenting', hiddenOptions: [], wrongOptions: [], hints: [], pinyinShown: false, promptDegraded: false, replays: 0 };
}

function answer(state: SelectionState, conceptId: string, inputKind: InputKind): SelectionState {
  const question = state.questions[state.index];
  if (!question.options.includes(conceptId) || state.hiddenOptions.includes(conceptId)) return state;
  const correct = conceptId === question.targetConceptId;
  const firstAttempt = state.phase === 'answering';
  if (!firstAttempt && !correct) {
    // During correction the answer is revealed; further wrong picks are not evidence.
    return state.wrongOptions.includes(conceptId) ? state : { ...state, wrongOptions: [...state.wrongOptions, conceptId] };
  }
  const evidence: Evidence = {
    eventId: `${state.config.runId}:${question.id}:${firstAttempt ? 1 : 2}`,
    questionId: question.id,
    conceptId: question.targetConceptId,
    skill: question.skill,
    correct,
    assisted: state.hints.length > 0 || state.promptDegraded || !firstAttempt,
    hints: [...state.hints],
    firstAttempt,
    responseMs: Math.max(0, state.clock.activeMs - state.answerableAtMs),
    inputKind,
  };
  return {
    ...state,
    evidence: [...state.evidence, evidence],
    phase: correct ? 'feedback' : 'correction',
    wrongOptions: correct ? state.wrongOptions : [...state.wrongOptions, conceptId],
  };
}

/** Pure reducer. Actions that do not apply in the current phase return the same state. */
export function reduceSelection(state: SelectionState, action: SelectionAction): SelectionState {
  if (state.phase === 'complete') return state;
  if (action.type === 'cancel') return finish({ ...state, clock: tick(state.clock, action.atMs) }, 'abandoned');
  if (state.clock.paused) {
    return action.type === 'resume' ? { ...state, clock: resumeClock(state.clock, action.atMs) } : state;
  }
  const clock = tick(state.clock, action.atMs);
  const timed = { ...state, clock };

  switch (action.type) {
    case 'pause':
      return { ...state, clock: pauseClock(state.clock, action.atMs) };
    case 'resume':
      return state;
    case 'start':
      return state.phase === 'demo' ? { ...timed, phase: 'presenting', pinyinShown: false } : state;
    case 'prompt-ready':
      return state.phase === 'presenting'
        ? { ...timed, phase: 'answering', answerableAtMs: clock.activeMs, promptDegraded: Boolean(action.degraded) }
        : state;
    case 'replay':
      return state.phase === 'demo' ? state : { ...timed, replays: state.replays + 1 };
    case 'hint': {
      if (action.kind === 'pinyin') {
        if (state.pinyinShown) return state;
        // Before the question is answered pinyin is help; in the demo or once
        // the answer is known it is free (ADR 0007).
        const unanswered = state.phase === 'presenting' || state.phase === 'answering';
        return { ...timed, pinyinShown: true, hints: unanswered ? [...state.hints, 'pinyin'] : state.hints };
      }
      if (state.phase !== 'answering' || state.hints.includes('visual')) return state;
      // Keep the answer and one distractor.
      const question = state.questions[state.index];
      const keep = question.options.find((id) => id !== question.targetConceptId);
      const hidden = question.options.filter((id) => id !== question.targetConceptId && id !== keep);
      return { ...timed, hints: [...state.hints, 'visual'], hiddenOptions: hidden };
    }
    case 'select': {
      if (state.phase !== 'answering' && state.phase !== 'correction') return state;
      const next = answer(timed, action.conceptId, action.inputKind);
      return next === timed ? state : next;
    }
    case 'skip': {
      if (!['presenting', 'answering', 'correction'].includes(state.phase)) return state;
      const question = state.questions[state.index];
      const answered = state.evidence.some((e) => e.questionId === question.id);
      return nextQuestion({
        ...timed,
        skippedQuestionIds: answered ? state.skippedQuestionIds : [...state.skippedQuestionIds, question.id],
      });
    }
    case 'continue':
      return state.phase === 'feedback' ? nextQuestion(timed) : state;
  }
}
