// Shared rules for the choose-one activities (docs/CONTENT_GUIDE.md §2):
// Sound Hunt (hear a word, pick the referent), Character Smash (audio or
// picture, pick the Hanzi), Number Rush (audio or quantity, pick the written
// number) and Tone Master (hear a word, pick its tones). One deterministic generator and one reducer serve both
// clients, so the same seed gives the same questions and evidence in 2D and AR.
import { colorTrials, type ColorRule, type ColorTrial } from './color-conflict.js';
import { ACTIVITY_DEFINITIONS } from './definitions.js';
import type { Mode, Purpose, Skill, InputKind } from '../learning.js';
import { createRng, hashSeed, shuffle, type Rng } from '../random.js';
import { pauseClock, resumeClock, startClock, tick, type ActiveClock } from './clock.js';
import { toneOption, toneOptions } from './tones.js';
import type { ActivityResult, CommonAction, ConceptFacts, Evidence, HintKind } from './contract.js';

export const SELECTION_ACTIVITIES = ['sound-hunt', 'character-smash', 'number-rush', 'tone-master', 'color-conflict', 'quick-reply'] as const;
export type SelectionActivityId = (typeof SELECTION_ACTIVITIES)[number];

/** `word` and `paint` belong to Color Conflict: a colour word, or paint without a word. */
export type PromptKind = 'audio' | 'picture' | 'quantity' | 'word' | 'paint';
/** The hints a choose-one activity offers (ADR 0007). */
export type SelectionHintKind = Extract<HintKind, 'visual' | 'pinyin'>;
/** `reply`: the person asked, giving that answer. */
export type OptionKind = 'picture' | 'hanzi' | 'tone' | 'reply';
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
  'tone-master': {
    skill: 'tone',
    optionKind: 'tone',
    optionCounts: [2, 4, 4],
    candidate: (c) => c.audio && c.tones !== undefined,
    prompts: () => ['audio'],
  },
  // The rule of each question decides its prompt and options (colorQuestion).
  'color-conflict': {
    skill: 'reading',
    optionKind: 'picture',
    optionCounts: [2, 4, 6],
    candidate: (c) => c.ink === true && c.visual,
    prompts: () => ['word'],
  },
  // Quick Reply asks a question to a person; the answers are always the same two (replyQuestions).
  'quick-reply': {
    skill: 'listening',
    optionKind: 'reply',
    optionCounts: [2, 2, 2],
    candidate: (c) => c.asks !== undefined && c.audio,
    prompts: () => ['audio'],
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
  /** For a word in a conflict: the concept whose colour it is written in. */
  ink?: string;
  /** Quick Reply: the person who is asked. */
  person?: string;
}

export interface SelectionQuestion {
  /** Stable for a given seed and pool, identical on both clients. */
  id: string;
  index: number;
  targetConceptId: string;
  skill: Skill;
  prompt: SelectionPrompt;
  optionKind: OptionKind;
  /** Options in display order, each once: concept IDs, or tones (`toneOption`). */
  options: string[];
  /** The right option: the target concept, or its tones. */
  answer: string;
  /** Color Conflict: what to go by. */
  rule?: ColorRule;
  /** Color Conflict: the option the other rule would make right. */
  lure?: string;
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
  const tones = rules.optionKind === 'tone' ? target.tones : undefined;
  let options: string[];
  if (tones) {
    options = toneOptions(tones, optionCount, rng);
  } else {
    options = shuffle(
      pool.filter((c) => c.id !== target.id && !confusable(target, c)),
      rng,
    ).slice(0, optionCount - 1).map((c) => c.id);
    options.splice(position, 0, target.id);
  }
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
    answer: tones ? toneOption(tones) : target.id,
  };
}

/**
 * Quick Reply (ADR 0033): every question is put to the person it is true of and
 * to someone else equally often, so neither the person nor the question gives
 * the answer away. Undefined without both answers or a second person.
 */
function replyQuestions(config: SelectionConfig, targets: readonly ConceptFacts[], pool: readonly ConceptFacts[], concepts: readonly ConceptFacts[], rng: Rng): SelectionQuestion[] | undefined {
  const answers = (['yes', 'no'] as const).map((reply) => concepts.find((c) => c.reply === reply)?.id);
  const [yes, no] = answers;
  const people = [...new Set(pool.map((c) => c.asks as string))];
  if (!yes || !no || people.length < 2) return undefined;
  const questions: SelectionQuestion[] = [];
  let deck: { target: ConceptFacts; person: string }[] = [];
  let previous = '';
  for (let index = 0; index < config.questionCount; index++) {
    if (deck.length === 0) {
      deck = shuffle(targets.flatMap((target) => [
        { target, person: target.asks as string },
        { target, person: shuffle(people.filter((id) => id !== target.asks), rng)[0] },
      ]), rng);
      if (`${deck[0].target.id} ${deck[0].person}` === previous) deck.push(deck.shift()!);
    }
    const { target, person } = deck.shift()!;
    previous = `${target.id} ${person}`;
    questions.push({
      id: `q${index + 1}-${target.id}`,
      index,
      targetConceptId: target.id,
      skill: SELECTION_RULES['quick-reply'].skill,
      prompt: { kind: 'audio', conceptId: target.id, person },
      optionKind: 'reply',
      options: [yes, no],
      answer: person === target.asks ? yes : no,
    });
  }
  return questions;
}

/** What is said once a question is answered: the word or phrase, or the right reply. */
export const answerToSay = (question: SelectionQuestion): string => (question.optionKind === 'reply' ? question.answer : question.targetConceptId);

/** A Color Conflict question: the target is the word to read, or the colour to name. */
function colorQuestion(index: number, target: ConceptFacts, trial: ColorTrial, pool: readonly ConceptFacts[], optionCount: number, position: number, rng: Rng): SelectionQuestion {
  const others = shuffle(pool.filter((c) => c.id !== target.id), rng).map((c) => c.id);
  const lure = trial.conflict ? others[0] : undefined;
  // The lure is always offered, in any of the other places.
  const options = shuffle(others.slice(0, optionCount - 1), rng);
  options.splice(position, 0, target.id);
  const word = trial.rule === 'word';
  let prompt: SelectionPrompt;
  if (lure) prompt = { kind: 'word', conceptId: word ? target.id : lure, ink: word ? lure : target.id };
  else prompt = { kind: word ? 'word' : 'paint', conceptId: target.id };
  return {
    id: `q${index + 1}-${target.id}`,
    index,
    targetConceptId: target.id,
    skill: SELECTION_RULES['color-conflict'].skill,
    prompt,
    optionKind: word ? 'picture' : 'hanzi',
    options,
    answer: target.id,
    rule: trial.rule,
    ...(lure ? { lure } : {}),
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
  if (config.activityId === 'quick-reply') {
    const questions = replyQuestions(config, targets, pool, concepts, rng);
    return questions ? { ok: true, questions } : { ok: false, reason: 'too-few-concepts' };
  }
  const rules = SELECTION_RULES[config.activityId];
  const wantedOptions = rules.optionCounts[config.difficulty];
  // Tones are options by themselves; other activities can offer no more than the words in the pool.
  const optionCount = rules.optionKind === 'tone' ? wantedOptions : Math.min(wantedOptions, pool.length);
  const nextPosition = positionDeck(optionCount, rng);

  // Cycle through shuffled targets so each is asked before any repeats and
  // the same concept is never asked twice in a row.
  const trials = config.activityId === 'color-conflict' ? colorTrials(config.questionCount, config.difficulty > 0, rng) : undefined;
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
    const usable = rules.optionKind === 'tone' ? optionCount : pool.filter((c) => c.id === target.id || !confusable(target, c)).length;
    if (usable < 2) return { ok: false, reason: 'too-few-concepts' };
    // Confusable concepts can shrink the options; the position stays in range.
    const count = Math.min(optionCount, usable);
    const position = nextPosition() % count;
    questions.push(trials ? colorQuestion(index, target, trials[index], pool, count, position, rng) : buildQuestion(config, index, target, pool, count, position, rng));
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
 * answer was wrong and the correct option is shown. feedback: the answer was
 * right. Both wait for `continue` (ADR 0023). complete: the result is final.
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
  /** Answers by the other rule in Color Conflict: wrong, but they say nothing about the word (ADR 0028). */
  ruleSlips: number;
  skippedQuestionIds: string[];
  result?: ActivityResult;
}

export type SelectionAction =
  | CommonAction
  | { type: 'start'; atMs: number }
  | { type: 'prompt-ready'; atMs: number; degraded?: boolean }
  /** `conceptId` is the chosen option, which is a tone in Tone Master. */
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
      ruleSlips: 0,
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
        answered: firstAttempts.length + state.ruleSlips,
      },
    },
  };
}

function nextQuestion(state: SelectionState): SelectionState {
  const index = state.index + 1;
  if (index >= state.questions.length) return finish(state, 'completed');
  return { ...state, index, phase: 'presenting', hiddenOptions: [], wrongOptions: [], hints: [], pinyinShown: false, promptDegraded: false, replays: 0 };
}

function answer(state: SelectionState, option: string, inputKind: InputKind): SelectionState {
  const question = state.questions[state.index];
  if (!question.options.includes(option) || state.hiddenOptions.includes(option)) return state;
  const correct = option === question.answer;
  if (option === question.lure) {
    return { ...state, ruleSlips: state.ruleSlips + 1, phase: 'correction', wrongOptions: [...state.wrongOptions, option] };
  }
  const evidence: Evidence = {
    eventId: `${state.config.runId}:${question.id}:1`,
    questionId: question.id,
    conceptId: question.targetConceptId,
    skill: question.skill,
    correct,
    assisted: state.hints.length > 0 || state.promptDegraded,
    hints: [...state.hints],
    firstAttempt: true,
    responseMs: Math.max(0, state.clock.activeMs - state.answerableAtMs),
    inputKind,
  };
  return {
    ...state,
    evidence: [...state.evidence, evidence],
    phase: correct ? 'feedback' : 'correction',
    wrongOptions: correct ? state.wrongOptions : [...state.wrongOptions, option],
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
      // Keep the answer and one distractor: in a conflict, the one that makes it a question.
      const question = state.questions[state.index];
      const keep = question.lure ?? question.options.find((id) => id !== question.answer);
      const hidden = question.options.filter((id) => id !== question.answer && id !== keep);
      return { ...timed, hints: [...state.hints, 'visual'], hiddenOptions: hidden };
    }
    case 'select': {
      if (state.phase !== 'answering') return state;
      const next = answer(timed, action.conceptId, action.inputKind);
      return next === timed ? state : next;
    }
    case 'skip': {
      if (state.phase !== 'presenting' && state.phase !== 'answering') return state;
      return nextQuestion({ ...timed, skippedQuestionIds: [...state.skippedQuestionIds, state.questions[state.index].id] });
    }
    case 'continue':
      return state.phase === 'feedback' || state.phase === 'correction' ? nextQuestion(timed) : state;
  }
}
