// The memory-grid engine (docs/CONTENT_GUIDE.md §2, ADR 0010): one reducer
// for Memory Chamber (memorize where pictures are, then find each one from
// its picture) and Number Order (numerals flash in a grid, then hide; find
// them from smallest to largest). Same seed, same layouts and evidence in 2D
// and AR.
//
// A run is a few rounds. Each round shows a layout for a fixed study time
// (the learner may hide it sooner), then hides it and asks for the items one
// at a time. A wrong cell shows where the item was until the learner goes on
// (correction, ADR 0023), and the answer counts as wrong. A peek shows
// the layout again briefly and makes the answer assisted. Found items stay
// visible. The first round can start with a demonstration that produces no
// evidence.
//
// Evidence is visual recall of each item's place. It never counts as reading
// or listening: memory performance stays separate from language skills.
import type { InputKind, Mode, Purpose } from '../learning.js';
import { createRng, hashSeed, shuffle } from '../random.js';
import { pauseClock, resumeClock, startClock, tick, type ActiveClock } from './clock.js';
import type { ActivityResult, CommonAction, ConceptFacts, Evidence, HintKind } from './contract.js';
import { ACTIVITY_DEFINITIONS } from './definitions.js';

export const MEMORY_GRID_ACTIVITIES = ['memory-chamber', 'number-order', 'whats-missing'] as const;
export type MemoryGridActivityId = (typeof MEMORY_GRID_ACTIVITIES)[number];
export const isMemoryGrid = (id: string): id is MemoryGridActivityId => (MEMORY_GRID_ACTIVITIES as readonly string[]).includes(id);

/** How long a peek shows the layout again, in active time (both clients). */
export const PEEK_MS = 1500;
export const ROUNDS_PER_RUN = 3;

export interface RoundSpec {
  columns: number;
  rows: number;
  /** Items placed in the grid; the other cells stay empty. */
  items: number;
}

export type MemoryDifficulty = 0 | 1 | 2;

interface MemoryGridRules {
  /** Grid and item count per difficulty. */
  levels: readonly [RoundSpec, RoundSpec, RoundSpec];
  studyMs: number;
  /** Which concepts can be placed. */
  candidate: (concept: ConceptFacts) => boolean;
}

/** CONTENT_GUIDE §2: Memory Chamber 2×2 for 5 s → 3×2; Number Order 3 → 5 → 7 known numerals. */
export const MEMORY_GRID_RULES: Readonly<Record<MemoryGridActivityId, MemoryGridRules>> = {
  'memory-chamber': {
    levels: [
      { columns: 2, rows: 2, items: 3 },
      { columns: 3, rows: 2, items: 4 },
      { columns: 3, rows: 2, items: 5 },
    ],
    studyMs: 5000,
    candidate: (c) => c.visual && c.quantity === undefined,
  },
  'whats-missing': {
    // The final row is reserved for choices, within the 12-card AR budget.
    levels: [
      { columns: 3, rows: 2, items: 3 },
      { columns: 3, rows: 3, items: 5 },
      { columns: 4, rows: 3, items: 7 },
    ],
    studyMs: 5000,
    candidate: (c) => c.visual && c.quantity === undefined,
  },
  'number-order': {
    levels: [
      { columns: 3, rows: 2, items: 3 },
      { columns: 3, rows: 3, items: 5 },
      { columns: 4, rows: 3, items: 7 },
    ],
    studyMs: 5000,
    candidate: (c) => c.quantity !== undefined,
  },
};

export interface MemoryGridConfig {
  runId: string;
  seed: number;
  activityId: MemoryGridActivityId;
  purpose: Purpose;
  mode: Mode;
  /** The concepts that may be placed (already introduced for visual recall). */
  conceptIds: readonly string[];
  difficulty: MemoryDifficulty;
  /** Start with a demonstration of the first round that produces no evidence. */
  demo: boolean;
}

export interface MemoryRound {
  columns: number;
  rows: number;
  /** Concept per cell, row by row; null for an empty cell. */
  cells: readonly (string | null)[];
  /** Concepts in the order they are asked for. */
  targets: readonly string[];
  /** What's Missing keeps choices in the last row. The study cells never accept input. */
  choicesFrom?: number;
}

export type MemoryGridGeneration = { ok: true; rounds: MemoryRound[] } | { ok: false; reason: string };

/** Deterministic layouts for a run: the same config and facts give the same rounds on both clients. */
export function generateMemoryRounds(config: MemoryGridConfig, facts: readonly ConceptFacts[]): MemoryGridGeneration {
  const rules = MEMORY_GRID_RULES[config.activityId];
  const spec = rules.levels[config.difficulty];
  const byId = new Map(facts.map((f) => [f.id, f]));
  const pool = [...new Set(config.conceptIds)].filter((id) => {
    const fact = byId.get(id);
    return fact !== undefined && rules.candidate(fact);
  });
  if (spec.items > spec.columns * spec.rows) return { ok: false, reason: 'more items than cells' };
  if (pool.length < spec.items) return { ok: false, reason: `needs ${spec.items} concepts, has ${pool.length}` };
  const missing = config.activityId === 'whats-missing';
  if (missing && pool.length < spec.items + 2) return { ok: false, reason: 'needs two distractors outside the study set' };
  // A different item goes missing in every round.
  const order = missing ? shuffle(pool, createRng(hashSeed(config.seed, config.activityId, 'missing'))) : [];
  const rounds: MemoryRound[] = [];
  for (let r = 0; r < ROUNDS_PER_RUN; r++) {
    const rng = createRng(hashSeed(config.seed, config.activityId, 'round', r));
    const target = order[r % pool.length];
    const shuffled = shuffle(pool, rng);
    const deck = missing ? [target, ...shuffled.filter((id) => id !== target)] : shuffled;
    const chosen = deck.slice(0, spec.items);
    if (missing) {
      const choicesFrom = spec.columns * (spec.rows - 1);
      const choices = shuffle([target, ...deck.slice(spec.items, spec.items + spec.columns - 1)], rng);
      const cells: (string | null)[] = Array(spec.columns * spec.rows).fill(null);
      cells.splice(0, chosen.length, ...shuffle(chosen, rng));
      cells.splice(choicesFrom, choices.length, ...choices);
      rounds.push({ columns: spec.columns, rows: spec.rows, cells, targets: [target], choicesFrom });
      continue;
    }
    const places = shuffle(
      Array.from({ length: spec.columns * spec.rows }, (_, i) => i),
      rng,
    ).slice(0, spec.items);
    const cells: (string | null)[] = Array.from({ length: spec.columns * spec.rows }, () => null);
    chosen.forEach((id, i) => {
      cells[places[i]] = id;
    });
    const targets =
      config.activityId === 'number-order'
        ? [...chosen].sort((a, b) => (byId.get(a)?.quantity ?? 0) - (byId.get(b)?.quantity ?? 0))
        : shuffle(chosen, rng);
    rounds.push({ columns: spec.columns, rows: spec.rows, cells, targets });
  }
  return { ok: true, rounds };
}

export type MemoryPhase = 'demo' | 'study' | 'recall' | 'correction' | 'feedback' | 'complete';
export type MemoryHintKind = Extract<HintKind, 'peek'>;

export interface MemoryGridState {
  config: MemoryGridConfig;
  rounds: readonly MemoryRound[];
  round: number;
  /** Index into the round's targets. */
  step: number;
  phase: MemoryPhase;
  /** Cells shown face up in this round (found or corrected). */
  found: readonly number[];
  /** The wrong cell picked for the current item, during correction. */
  wrongCell: number | null;
  /** Hints used for the current item. */
  hints: MemoryHintKind[];
  /** Active time of the latest peek, or null. */
  peekAtMs: number | null;
  clock: ActiveClock;
  answerableAtMs: number;
  evidence: Evidence[];
  skippedQuestionIds: string[];
  result?: ActivityResult;
}

export type MemoryGridAction =
  | CommonAction
  /** Ends the demonstration. */
  | { type: 'start'; atMs: number }
  /** Ends the study time (the timer ran out, or the learner is ready). */
  | { type: 'hide'; atMs: number }
  | { type: 'select'; cell: number; inputKind: InputKind; atMs: number }
  | { type: 'hint'; kind: MemoryHintKind; atMs: number }
  | { type: 'skip'; atMs: number }
  /** On from a shown answer (correction), or to the next round after its feedback. */
  | { type: 'continue'; atMs: number };

export type MemoryGridStart = { ok: true; state: MemoryGridState } | { ok: false; reason: string };

export function startMemoryGrid(config: MemoryGridConfig, facts: readonly ConceptFacts[], atMs: number): MemoryGridStart {
  const generated = generateMemoryRounds(config, facts);
  if (!generated.ok) return generated;
  return {
    ok: true,
    state: {
      config,
      rounds: generated.rounds,
      round: 0,
      step: 0,
      phase: config.demo ? 'demo' : 'study',
      found: [],
      wrongCell: null,
      hints: [],
      peekAtMs: null,
      clock: startClock(atMs),
      answerableAtMs: 0,
      evidence: [],
      skippedQuestionIds: [],
    },
  };
}

export const currentRound = (state: MemoryGridState): MemoryRound => state.rounds[state.round];

/** The item being asked for, or undefined between questions. */
export function currentTarget(state: MemoryGridState): string | undefined {
  return state.phase === 'recall' || state.phase === 'correction' || state.phase === 'demo' ? currentRound(state).targets[state.step] : undefined;
}

/** The cell holding a concept in the current round. */
export function cellOf(state: MemoryGridState, conceptId: string): number {
  const round = currentRound(state);
  return round.cells.indexOf(conceptId, round.choicesFrom ?? 0);
}

/**
 * What's Missing asks one question a round. Its feedback is praise for that
 * answer, so a wrong or skipped one goes straight on to the next round.
 */
const asksOnce = (state: MemoryGridState): boolean => currentRound(state).choicesFrom !== undefined;

/** Shared visibility and answer slots. Neither view receives a hidden image to draw. */
export function missingCell(state: MemoryGridState, index: number, peeking: boolean) {
  const { cells, choicesFrom, targets } = currentRound(state);
  const id = cells[index];
  if (choicesFrom === undefined || !id) return null;
  const choice = index >= choicesFrom;
  const gap = !choice && state.phase === 'recall' && !peeking && id === targets[0];
  const hidden = choice && (state.phase === 'study' || state.phase === 'demo');
  return { choice, gap, id: gap || hidden ? null : id, live: choice && state.phase === 'recall' && !state.clock.paused };
}

/** Stable question ID, identical on both clients. */
export const memoryQuestionId = (state: MemoryGridState): string =>
  `r${state.round + 1}q${state.step + 1}-${currentRound(state).targets[state.step]}`;

/** Whether the layout is face up: while studying, during the demo, after the round and during a peek. */
export function layoutShown(state: MemoryGridState): boolean {
  if (state.phase === 'study' || state.phase === 'demo' || state.phase === 'feedback') return true;
  return state.peekAtMs !== null && state.clock.activeMs - state.peekAtMs < PEEK_MS;
}

function finish(state: MemoryGridState, status: 'completed' | 'abandoned'): MemoryGridState {
  const first = state.evidence;
  return {
    ...state,
    phase: 'complete',
    result: {
      runId: state.config.runId,
      activityId: state.config.activityId,
      activityVersion: ACTIVITY_DEFINITIONS[state.config.activityId].version,
      mode: state.config.mode,
      purpose: state.config.purpose,
      status,
      evidence: state.evidence,
      introduced: [],
      skippedQuestionIds: state.skippedQuestionIds,
      activeMs: state.clock.activeMs,
      score: { correct: first.filter((e) => e.correct && !e.assisted).length, answered: first.length },
    },
  };
}

/** Moves past the current item: the next item, or the round's feedback. */
function advance(state: MemoryGridState, found: readonly number[]): MemoryGridState {
  const step = state.step + 1;
  const done = step >= currentRound(state).targets.length;
  return {
    ...state,
    step: done ? state.step : step,
    found,
    phase: done ? 'feedback' : 'recall',
    wrongCell: null,
    hints: [],
    peekAtMs: null,
    answerableAtMs: state.clock.activeMs,
  };
}

/** The next round, or the end of the run. */
function nextRound(state: MemoryGridState): MemoryGridState {
  const round = state.round + 1;
  if (round >= state.rounds.length) return finish(state, 'completed');
  return { ...state, round, step: 0, phase: 'study', found: [], wrongCell: null, hints: [], peekAtMs: null };
}

function evidenceFor(state: MemoryGridState, correct: boolean, inputKind: InputKind): Evidence {
  const questionId = memoryQuestionId(state);
  return {
    eventId: `${state.config.runId}:${questionId}`,
    questionId,
    conceptId: currentRound(state).targets[state.step],
    skill: 'visual-recall',
    correct,
    assisted: state.hints.length > 0,
    hints: [...state.hints],
    firstAttempt: true,
    responseMs: Math.max(0, state.clock.activeMs - state.answerableAtMs),
    inputKind,
  };
}

function select(state: MemoryGridState, cell: number, inputKind: InputKind): MemoryGridState {
  const round = currentRound(state);
  if (cell < 0 || cell >= round.cells.length || state.found.includes(cell)) return state;
  if (round.choicesFrom !== undefined && !missingCell(state, cell, false)?.live) return state;
  const target = cellOf(state, round.targets[state.step]);
  if (cell === target) {
    return advance({ ...state, evidence: [...state.evidence, evidenceFor(state, true, inputKind)] }, [...state.found, cell]);
  }
  return { ...state, phase: 'correction', wrongCell: cell, evidence: [...state.evidence, evidenceFor(state, false, inputKind)] };
}

/** Pure reducer. Actions that do not apply in the current phase return the same state. */
export function reduceMemoryGrid(state: MemoryGridState, action: MemoryGridAction): MemoryGridState {
  if (state.phase === 'complete') return state;
  if (action.type === 'cancel') return finish({ ...state, clock: tick(state.clock, action.atMs) }, 'abandoned');
  if (state.clock.paused) {
    return action.type === 'resume' ? { ...state, clock: resumeClock(state.clock, action.atMs) } : state;
  }
  const timed = { ...state, clock: tick(state.clock, action.atMs) };
  switch (action.type) {
    case 'pause':
      return { ...state, clock: pauseClock(state.clock, action.atMs) };
    case 'resume':
      return state;
    case 'start':
      return state.phase === 'demo' ? { ...timed, phase: 'study' } : state;
    case 'hide':
      return state.phase === 'study' ? { ...timed, phase: 'recall', answerableAtMs: timed.clock.activeMs } : state;
    case 'select': {
      if (state.phase !== 'recall') return state;
      const next = select(timed, action.cell, action.inputKind);
      return next === timed ? state : next;
    }
    case 'hint':
      if (state.phase !== 'recall' || layoutShown(timed)) return state;
      return { ...timed, peekAtMs: timed.clock.activeMs, hints: state.hints.includes(action.kind) ? state.hints : [...state.hints, action.kind] };
    case 'skip': {
      if (state.phase !== 'recall') return state;
      // Skipped: neither right nor wrong; the item's place is shown.
      const cell = cellOf(state, currentRound(state).targets[state.step]);
      const skipped = { ...timed, skippedQuestionIds: [...state.skippedQuestionIds, memoryQuestionId(state)] };
      return asksOnce(state) ? nextRound(skipped) : advance(skipped, [...state.found, cell]);
    }
    case 'continue': {
      if (state.phase === 'correction' && asksOnce(state)) return nextRound(timed);
      if (state.phase === 'correction') return advance(timed, [...state.found, cellOf(state, currentRound(state).targets[state.step])]);
      if (state.phase !== 'feedback') return state;
      return nextRound(timed);
    }
  }
}
