// Mandarin Market (docs/CONTENT_GUIDE.md §2, ADR 0027): hear an order, put the
// right things in the basket, hand it over. One deterministic generator and one
// reducer serve both clients, so the same seed gives the same orders, stall and
// evidence in 2D and AR. Placement is a tap or a ray press; there is no physics.
//
// An order can go partly right, so each word gets evidence of its own: the
// noun (the right kind of thing), the number (how many) and the measure word,
// but the last only when the stall offers the same noun in another container.
import type { InputKind, Mode, Purpose, Skill } from '../learning.js';
import { createRng, hashSeed, shuffle } from '../random.js';
import { pauseClock, resumeClock, startClock, tick, type ActiveClock } from './clock.js';
import type { ActivityResult, CommonAction, ConceptFacts, Evidence, HintKind } from './contract.js';
import { ACTIVITY_DEFINITIONS } from './definitions.js';

/** Most things the basket holds, and so most an order may ask for. */
export const MAX_BASKET = 6;
/** Things on the stall for an order of one or of two parts. */
const STALL_SIZE: readonly [number, number] = [4, 6];

/** Something the stall can sell: `item` is the concept whose picture it shows, `noun` the word for it. */
export interface StockItem {
  item: string;
  noun: string;
}

export interface MarketLine extends StockItem {
  quantity: number;
  /** The words for the amount; an order of a bare noun has none and means one. */
  number?: string;
  measure?: string;
}

export interface MarketOrder {
  id: string;
  lines: readonly MarketLine[];
}

export interface MarketConfig {
  runId: string;
  seed: number;
  activityId: 'mandarin-market';
  purpose: Purpose;
  mode: Mode;
  orders: readonly MarketOrder[];
  /** What the learner can already name, for the rest of the stall. */
  stock: readonly StockItem[];
  questionCount: number;
}

export interface MarketQuestion {
  /** Stable for a given seed and plan, identical on both clients. */
  id: string;
  order: MarketOrder;
  /** Items on the stall, in display order. */
  stall: string[];
}

export type MarketGeneration = { ok: true; questions: MarketQuestion[] } | { ok: false; reason: 'no-orders' | 'too-few-items' };

/** The things an order asks for, one entry each. */
export const orderUnits = (order: MarketOrder): string[] => order.lines.flatMap((l) => Array.from({ length: l.quantity }, () => l.item));

/** Easier orders first: a bare noun, then one amount, then two. */
const rank = (order: MarketOrder): number => order.lines.length * 2 + (order.lines.some((l) => l.measure) ? 1 : 0);

export function generateMarket(config: MarketConfig, facts: readonly ConceptFacts[]): MarketGeneration {
  if (config.orders.length === 0 || config.questionCount < 1) return { ok: false, reason: 'no-orders' };
  const byId = new Map(facts.map((f) => [f.id, f]));
  const alike = (a: string, b: string) => Boolean(byId.get(a)?.confusable?.includes(b) || byId.get(b)?.confusable?.includes(a));
  const rng = createRng(hashSeed(config.seed, config.activityId, 'orders'));
  const chosen = shuffle(config.orders, rng)
    .slice(0, config.questionCount)
    .sort((a, b) => rank(a) - rank(b));
  const questions: MarketQuestion[] = [];
  for (const [index, order] of chosen.entries()) {
    const needed = [...new Set(order.lines.map((l) => l.item))];
    const other = config.stock.filter((s) => !needed.includes(s.item));
    // The same noun in another container: the reason to listen for the measure word.
    // Without a measure word both would be right, so then it stays off the stall.
    const rivals = other.filter((s) => order.lines.some((l) => l.noun === s.noun && l.measure)).map((s) => s.item);
    const rest = other.filter((s) => !order.lines.some((l) => l.noun === s.noun) && !needed.some((n) => alike(n, s.item))).map((s) => s.item);
    const size = STALL_SIZE[order.lines.length > 1 ? 1 : 0];
    const fill = shuffle(rest, rng).slice(0, Math.max(0, size - needed.length - rivals.length));
    const stall = shuffle([...needed, ...rivals, ...fill], rng);
    if (stall.length < 2) return { ok: false, reason: 'too-few-items' };
    questions.push({ id: `q${index + 1}-${order.id}`, order, stall });
  }
  return { ok: true, questions };
}

/**
 * presenting: the order is spoken. answering: the stall is open. correction:
 * the basket was wrong and the right one is shown. feedback: it was right.
 * Both wait for `continue` (ADR 0023).
 */
export type MarketPhase = 'presenting' | 'answering' | 'correction' | 'feedback' | 'complete';
export type MarketHintKind = Extract<HintKind, 'visual' | 'pinyin'>;

export interface MarketState {
  config: MarketConfig;
  questions: readonly MarketQuestion[];
  phase: MarketPhase;
  index: number;
  /** Things in the basket, in the order they were put in. */
  basket: readonly string[];
  /** Items a hint took off the stall. */
  hiddenItems: readonly string[];
  hints: MarketHintKind[];
  pinyinShown: boolean;
  /** The order could not be played; answers count as assisted. */
  promptDegraded: boolean;
  clock: ActiveClock;
  answerableAtMs: number;
  evidence: Evidence[];
  /** One entry per order handed over. */
  outcomes: { correct: boolean; assisted: boolean }[];
  skippedQuestionIds: string[];
  result?: ActivityResult;
}

export type MarketAction =
  | CommonAction
  | { type: 'prompt-ready'; atMs: number; degraded?: boolean }
  | { type: 'add'; item: string; atMs: number }
  /** Takes one thing out: the one at `at`, or the last. */
  | { type: 'remove'; at?: number; atMs: number }
  | { type: 'empty'; atMs: number }
  /** Hands the basket over. */
  | { type: 'submit'; inputKind: InputKind; atMs: number }
  | { type: 'hint'; kind: MarketHintKind; atMs: number }
  | { type: 'replay'; atMs: number }
  | { type: 'skip'; atMs: number }
  | { type: 'continue'; atMs: number };

export function startMarket(
  config: MarketConfig,
  facts: readonly ConceptFacts[],
  atMs: number,
): { ok: true; state: MarketState } | Extract<MarketGeneration, { ok: false }> {
  const generated = generateMarket(config, facts);
  if (!generated.ok) return generated;
  return {
    ok: true,
    state: {
      config,
      questions: generated.questions,
      phase: 'presenting',
      index: 0,
      basket: [],
      hiddenItems: [],
      hints: [],
      pinyinShown: false,
      promptDegraded: false,
      clock: startClock(atMs),
      answerableAtMs: 0,
      evidence: [],
      outcomes: [],
      skippedQuestionIds: [],
    },
  };
}

export const currentOrder = (state: MarketState): MarketQuestion => state.questions[state.index];

function finish(state: MarketState, status: 'completed' | 'abandoned'): MarketState {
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
      score: { correct: state.outcomes.filter((o) => o.correct && !o.assisted).length, answered: state.outcomes.length },
    },
  };
}

function nextOrder(state: MarketState): MarketState {
  const index = state.index + 1;
  if (index >= state.questions.length) return finish(state, 'completed');
  return { ...state, index, phase: 'presenting', basket: [], hiddenItems: [], hints: [], pinyinShown: false, promptDegraded: false };
}

/** What each word of the order shows about the learner, given the basket. */
export function judgeBasket(question: MarketQuestion, basket: readonly string[], stock: readonly StockItem[]) {
  const { lines } = question.order;
  const nounOf = new Map([...stock, ...lines].map((s) => [s.item, s.noun]));
  const stranger = basket.some((item) => !lines.some((l) => l.noun === nounOf.get(item)));
  const words: { conceptId: string; skill: Skill; correct: boolean }[] = [];
  let correct = !stranger;
  for (const line of lines) {
    const same = basket.filter((item) => nounOf.get(item) === line.noun);
    const container = same.every((item) => item === line.item);
    const amount = same.length === line.quantity;
    correct = correct && same.length > 0 && container && amount;
    // Something nobody ordered is in there too: that is not knowing the noun.
    words.push({ conceptId: line.noun, skill: 'listening', correct: same.length > 0 && !stranger });
    if (same.length === 0) continue;
    if (line.number) words.push({ conceptId: line.number, skill: 'context', correct: amount });
    if (line.measure && question.stall.some((item) => item !== line.item && nounOf.get(item) === line.noun)) {
      words.push({ conceptId: line.measure, skill: 'context', correct: container });
    }
  }
  return { correct, words };
}

function submit(state: MarketState, inputKind: InputKind): MarketState {
  const question = currentOrder(state);
  const { correct, words } = judgeBasket(question, state.basket, state.config.stock);
  const assisted = state.hints.length > 0 || state.promptDegraded;
  // A word can come twice in one order (一个…，一杯…): it is right only if it was right both times.
  const merged = new Map<string, (typeof words)[number]>();
  for (const word of words) {
    const key = `${word.conceptId}#${word.skill}`;
    merged.set(key, { ...word, correct: word.correct && (merged.get(key)?.correct ?? true) });
  }
  return {
    ...state,
    phase: correct ? 'feedback' : 'correction',
    outcomes: [...state.outcomes, { correct, assisted }],
    evidence: [
      ...state.evidence,
      ...[...merged].map(([key, word]) => ({
        eventId: `${state.config.runId}:${question.id}:${key}`,
        questionId: question.id,
        ...word,
        assisted,
        hints: [...state.hints],
        firstAttempt: true,
        responseMs: Math.max(0, state.clock.activeMs - state.answerableAtMs),
        inputKind,
      })),
    ],
  };
}

/** Pure reducer. Actions that do not apply in the current phase return the same state. */
export function reduceMarket(state: MarketState, action: MarketAction): MarketState {
  if (state.phase === 'complete') return state;
  if (action.type === 'cancel') return finish({ ...state, clock: tick(state.clock, action.atMs) }, 'abandoned');
  if (state.clock.paused) {
    return action.type === 'resume' ? { ...state, clock: resumeClock(state.clock, action.atMs) } : state;
  }
  const clock = tick(state.clock, action.atMs);
  const timed = { ...state, clock };
  const open = state.phase === 'answering';
  const question = currentOrder(state);
  switch (action.type) {
    case 'pause':
      return { ...state, clock: pauseClock(state.clock, action.atMs) };
    case 'resume':
      return state;
    case 'prompt-ready':
      return state.phase === 'presenting' ? { ...timed, phase: 'answering', answerableAtMs: clock.activeMs, promptDegraded: Boolean(action.degraded) } : state;
    case 'replay':
      return timed;
    case 'add':
      if (!open || state.basket.length >= MAX_BASKET || !question.stall.includes(action.item) || state.hiddenItems.includes(action.item)) return state;
      return { ...timed, basket: [...state.basket, action.item] };
    case 'remove': {
      const at = action.at ?? state.basket.length - 1;
      if (!open || at < 0 || at >= state.basket.length) return state;
      return { ...timed, basket: state.basket.filter((_, i) => i !== at) };
    }
    case 'empty':
      return open && state.basket.length > 0 ? { ...timed, basket: [] } : state;
    case 'submit':
      return open && state.basket.length > 0 ? submit(timed, action.inputKind) : state;
    case 'hint': {
      if (action.kind === 'pinyin') {
        if (state.pinyinShown) return state;
        const unanswered = state.phase === 'presenting' || open;
        return { ...timed, pinyinShown: true, hints: unanswered ? [...state.hints, 'pinyin'] : state.hints };
      }
      if (!open || state.hints.includes('visual')) return state;
      // Keep what was ordered and one other thing.
      const others = question.stall.filter((item) => !question.order.lines.some((l) => l.item === item));
      const hiddenItems = others.slice(1);
      return { ...timed, hints: [...state.hints, 'visual'], hiddenItems, basket: state.basket.filter((item) => !hiddenItems.includes(item)) };
    }
    case 'skip':
      if (state.phase !== 'presenting' && !open) return state;
      return nextOrder({ ...timed, skippedQuestionIds: [...state.skippedQuestionIds, question.id] });
    case 'continue':
      return state.phase === 'feedback' || state.phase === 'correction' ? nextOrder(timed) : state;
  }
}
