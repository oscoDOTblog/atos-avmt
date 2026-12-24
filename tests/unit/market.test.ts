import { describe, expect, it } from 'vitest';
import { conceptFacts, contentRegistry, findStep, LESSONS, metConcepts, planRun, planStep } from '../../src/app/lesson-runs';
import { CONTENT } from '../../src/content/catalog';
import { validateContent } from '../../src/content/validate';
import { currentOrder, generateMarket, judgeBasket, MAX_BASKET, orderUnits, reduceMarket, startMarket, type MarketAction, type MarketConfig, type MarketState } from '../../src/core/activities/market';

const context = { profileId: 'p', localDate: '2026-12-24', attempt: 1, mode: '2d' } as const;
const config = (day: number, id: string, extra: Partial<MarketConfig> = {}): MarketConfig => {
  const { lesson, step } = findStep(`lesson.foundations-${day}`, id)!;
  const run = planRun(lesson, step, context);
  if (run.kind !== 'market') throw new Error('expected market');
  return { ...run.config, ...extra };
};
const only = (order: string) => config(12, 'd12-market', { orders: [{ id: order, lines: contentRegistry.order(order).lines }], questionCount: 1 });
const questions = (c: MarketConfig) => {
  const made = generateMarket(c, conceptFacts());
  if (!made.ok) throw new Error(made.reason);
  return made.questions;
};
const v = (key: string) => `vocab.${key}`;

/** A run of one order whose prompt was heard. */
function opened(c: MarketConfig, degraded = false): MarketState {
  const started = startMarket(c, conceptFacts(), 0);
  if (!started.ok) throw new Error(started.reason);
  return reduceMarket(started.state, { type: 'prompt-ready', atMs: 1000, degraded });
}
const act = (s: MarketState, ...actions: MarketAction[]) => actions.reduce(reduceMarket, s);
const fill = (s: MarketState, ...items: string[]) => act(s, ...items.map((key): MarketAction => ({ type: 'add', item: v(key), atMs: 1500 })));
const submit: MarketAction = { type: 'submit', inputKind: 'touch', atMs: 3000 };
const seen = (s: MarketState) => Object.fromEntries(s.evidence.map((e) => [`${e.conceptId.slice(6)}#${e.skill}`, e.correct]));

describe('market orders', () => {
  it('are written and spoken from the words they are made of', () => {
    const text = Object.fromEntries(CONTENT.orders.map((o) => [o.hanzi, o.pinyin]));
    expect(text['两杯茶']).toBe('liǎng bēi chá');
    // 一 changes its tone before the measure word.
    expect(text['一个苹果']).toBe('yí gè píngguǒ');
    expect(text['一瓶水']).toBe('yì píng shuǐ');
    expect(text['两个面包，一瓶水']).toBe('liǎng gè miànbāo, yì píng shuǐ');
    expect(Object.keys(text)).toHaveLength(CONTENT.orders.length);
  });

  it('a plain word is an order of one, with its own clip', () => {
    expect(contentRegistry.order(v('tea'))).toMatchObject({ hanzi: '茶', pinyin: 'chá', audio: '/assets/audio/zh/tea.mp3', lines: [{ item: v('tea'), quantity: 1 }] });
  });
});

describe('the stall', () => {
  it('has everything ordered, never two right answers, and nothing that looks alike', () => {
    const facts = new Map(conceptFacts().map((f) => [f.id, f]));
    const nounOf = new Map(CONTENT.stock.map((s) => [s.item, s.noun]));
    for (const [day, id] of [[12, 'd12-market'], [14, 'd14-market']] as const) {
      for (let seed = 0; seed < 60; seed++) {
        for (const { order, stall } of questions(config(day, id, { seed }))) {
          const needed = order.lines.map((l) => l.item);
          expect(stall).toEqual(expect.arrayContaining(needed));
          expect(new Set(stall).size).toBe(stall.length);
          expect(stall.length).toBe(order.lines.length > 1 ? 6 : 4);
          for (const line of order.lines) {
            const same = stall.filter((item) => nounOf.get(item) === line.noun);
            // Water comes in a cup and a bottle, so there the measure word decides.
            expect(same).toHaveLength(line.noun === v('water') ? 2 : 1);
          }
          for (const n of needed) for (const item of stall) expect(facts.get(n)?.confusable ?? [], `${order.id}: ${item}`).not.toContain(item);
        }
      }
    }
  });

  it('goes from single words to amounts to two amounts, and is the same for the same seed', () => {
    const sizes = questions(config(14, 'd14-market')).map((q) => q.order.lines.length);
    expect(sizes).toEqual([...sizes].sort());
    expect(questions(config(12, 'd12-market'))).toEqual(questions(config(12, 'd12-market')));
    expect(questions(config(12, 'd12-market', { seed: 9 }))).not.toEqual(questions(config(12, 'd12-market', { seed: 8 })));
    const first = questions(config(12, 'd12-market', { questionCount: 10 })).map((q) => q.order.id);
    expect(first.slice(0, 2).sort()).toEqual([v('milk'), v('rice')]);
  });
});

describe('judging a basket', () => {
  const judge = (order: string, ...basket: string[]) => {
    const c = only(order);
    const { correct, words } = judgeBasket(questions(c)[0], basket.map(v), c.stock);
    return { correct, words: Object.fromEntries(words.map((w) => [w.conceptId.slice(6), w.correct])) };
  };

  it('keeps the noun, the number and the measure word apart', () => {
    expect(judge('order.two-teas', 'tea', 'tea')).toEqual({ correct: true, words: { tea: true, pair: true } });
    expect(judge('order.two-teas', 'tea')).toEqual({ correct: false, words: { tea: true, pair: false } });
    // Nothing is learned about the number from a basket without the thing.
    expect(judge('order.two-teas', 'apple', 'apple')).toEqual({ correct: false, words: { tea: false } });
    expect(judge('order.one-cup-water', 'cup')).toEqual({ correct: true, words: { water: true, one: true, cup: true } });
    expect(judge('order.one-cup-water', 'bottle')).toEqual({ correct: false, words: { water: true, one: true, cup: false } });
  });

  it('gives no credit for a noun when other things were put in too', () => {
    expect(judge('order.two-teas', 'tea', 'tea', 'apple')).toEqual({ correct: false, words: { tea: false, pair: true } });
  });

  it('in an order of two parts, one can be right without the other', () => {
    expect(judge('order.apple-teas', 'apple', 'tea')).toEqual({ correct: false, words: { apple: true, one: true, tea: true, pair: false } });
    expect(judge('order.apple-teas', 'tea', 'apple', 'tea').correct).toBe(true);
    expect(judge('order.apple-teas', 'tea', 'tea').words).toEqual({ apple: false, tea: true, pair: true });
  });
});

describe('a run', () => {
  it('fills, takes out and hands over; the stall opens only after the order was heard', () => {
    const started = startMarket(only('order.two-teas'), conceptFacts(), 0);
    if (!started.ok) throw new Error(started.reason);
    expect(fill(started.state, 'tea')).toBe(started.state);
    let s = opened(only('order.two-teas'));
    expect(act(s, submit)).toBe(s);
    s = fill(s, 'tea', 'tea', 'tea');
    s = act(s, { type: 'remove', atMs: 1600 });
    expect(s.basket).toEqual([v('tea'), v('tea')]);
    s = act(s, submit);
    expect(s.phase).toBe('feedback');
    expect(s.evidence.every((e) => !e.assisted && e.responseMs === 2000)).toBe(true);
    s = act(s, { type: 'continue', atMs: 4000 });
    expect(s.result).toMatchObject({ status: 'completed', score: { correct: 1, answered: 1 } });
  });

  it('a wrong basket shows the right one and goes on (ADR 0023)', () => {
    let s = act(fill(opened(only('order.one-bottle-water')), 'cup'), submit);
    expect(s.phase).toBe('correction');
    expect(seen(s)).toEqual({ 'water#listening': true, 'one#context': true, 'bottle#context': false });
    expect(orderUnits(currentOrder(s).order)).toEqual([v('bottle')]);
    s = act(s, { type: 'continue', atMs: 4000 });
    expect(s.result?.score).toEqual({ correct: 0, answered: 1 });
  });

  it('holds at most six things, and a pause changes nothing', () => {
    const s = fill(opened(only('order.four-bread')), ...Array(9).fill('bread'));
    expect(s.basket).toHaveLength(MAX_BASKET);
    const paused = act(s, { type: 'pause', atMs: 2000 });
    expect(act(paused, submit)).toBe(paused);
    expect(act(s, { type: 'empty', atMs: 2000 }).basket).toEqual([]);
  });

  it('hints and a missing clip make the answer assisted', () => {
    let s = fill(opened(only('order.two-teas')), 'tea');
    const other = currentOrder(s).stall.filter((item) => item !== v('tea'));
    s = act(s, ...other.map((item): MarketAction => ({ type: 'add', item, atMs: 1600 })), { type: 'hint', kind: 'visual', atMs: 1700 });
    expect(s.hiddenItems).toEqual(other.slice(1));
    // What left the stall also leaves the basket.
    expect(s.basket).toEqual([v('tea'), other[0]]);
    s = act(s, { type: 'remove', at: 1, atMs: 1800 }, { type: 'add', item: v('tea'), atMs: 1900 }, submit);
    expect(s.phase).toBe('feedback');
    expect(s.evidence.every((e) => e.correct && e.assisted && e.hints.includes('visual'))).toBe(true);
    const unheard = act(fill(opened(only('order.two-teas'), true), 'tea', 'tea'), submit, { type: 'continue', atMs: 4000 });
    expect(unheard.result?.score).toEqual({ correct: 0, answered: 1 });
  });

  it('a skipped order is neither right nor wrong', () => {
    const s = act(opened(only('order.two-teas')), { type: 'skip', atMs: 1500 });
    expect(s.result).toMatchObject({ skippedQuestionIds: ['q1-order.two-teas'], score: { correct: 0, answered: 0 }, evidence: [] });
  });
});

describe('planning', () => {
  it('has a step on Days 12 and 14', () => {
    expect(LESSONS.filter((l) => l.steps.some((s) => s.activityId === 'mandarin-market')).map((l) => l.day)).toEqual([12, 14]);
  });

  it('someone who opens it first is asked for a few things by name', () => {
    const { lesson, step } = findStep('lesson.foundations-14', 'd14-market')!;
    const { introduction, run } = planStep(lesson, step, context, new Set());
    expect(introduction?.conceptIds.length).toBeLessThanOrEqual(5);
    expect(run.kind === 'market' && run.config.orders.length).toBeGreaterThanOrEqual(3);
  });

  it('someone who knows only Week 1 gets the orders they can follow, plus a few new words', () => {
    const week1 = metConcepts((id) => {
      const l = LESSONS.find((x) => x.id === id)!;
      return l.day > 8 ? undefined : { lessonId: id, completedStepIds: l.steps.map((s) => s.id), completedAt: null, updatedAt: null };
    });
    const { lesson, step } = findStep('lesson.foundations-12', 'd12-market')!;
    const { introduction, run } = planStep(lesson, step, context, week1);
    expect(introduction?.conceptIds).toHaveLength(5);
    expect(run.kind === 'market' && run.config.orders.map((o) => o.id)).toContain('order.one-apple');
  });

  it('the validator rejects orders the stall or the basket cannot serve', () => {
    const copy = structuredClone(CONTENT);
    (copy.orders[0].lines[0] as { quantity: number }).quantity = 7;
    (copy.orders[1].lines[0] as { item: string }).item = v('cat');
    copy.lessons.flatMap((l) => l.steps).find((s) => s.id === 'd14-market')!.orders = ['order.nothing'];
    const codes = validateContent(copy).filter((i) => i.level === 'error').map((i) => i.code);
    expect(codes).toEqual(expect.arrayContaining(['ORDER_SIZE', 'NOT_IN_STOCK', 'UNKNOWN_ORDER']));
  });
});
