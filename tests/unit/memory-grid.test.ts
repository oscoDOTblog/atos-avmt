// Memory-grid engine (src/core/activities/memory-grid.ts): Memory Chamber and
// Number Order share layouts, recall, correction, peek and evidence rules.
import { describe, expect, it } from 'vitest';
import { conceptFacts, findStep, planRun } from '../../src/app/lesson-runs';
import type { ConceptFacts } from '../../src/core/activities/contract';
import {
  cellOf,
  currentRound,
  currentTarget,
  generateMemoryRounds,
  layoutShown,
  missingCell,
  MEMORY_GRID_RULES,
  PEEK_MS,
  reduceMemoryGrid,
  ROUNDS_PER_RUN,
  startMemoryGrid,
  type MemoryGridAction,
  type MemoryGridConfig,
  type MemoryGridState,
} from '../../src/core/activities/memory-grid';

const picture = (id: string): ConceptFacts => ({ id, category: 'object', visual: true, audio: true });
const number = (id: string, quantity: number): ConceptFacts => ({ id, category: 'number', quantity, visual: true, audio: true });
const FACTS = [picture('apple'), picture('book'), picture('cat'), picture('dog'), number('one', 1), number('two', 2), number('three', 3), number('four', 4), number('five', 5)];

function config(extra: Partial<MemoryGridConfig> = {}): MemoryGridConfig {
  return {
    runId: 'p:d2-memory:2026-12-04:0',
    seed: 11,
    activityId: 'memory-chamber',
    purpose: 'practice',
    mode: '2d',
    conceptIds: ['apple', 'book', 'cat', 'dog'],
    difficulty: 0,
    demo: true,
    ...extra,
  };
}

let t = 0;
const at = () => (t += 100);
type Input = MemoryGridAction extends infer A ? (A extends { atMs: number } ? Omit<A, 'atMs'> : never) : never;
const act = (s: MemoryGridState, a: Input): MemoryGridState => reduceMemoryGrid(s, { ...a, atMs: at() } as MemoryGridAction);

function start(extra: Partial<MemoryGridConfig> = {}): MemoryGridState {
  const started = startMemoryGrid(config(extra), FACTS, at());
  if (!started.ok) throw new Error(started.reason);
  return started.state;
}

/** Picks the right cell for every item of the round. */
function solveRound(s: MemoryGridState): MemoryGridState {
  let state = s;
  while (state.phase === 'recall') state = act(state, { type: 'select', cell: cellOf(state, currentTarget(state)!), inputKind: 'mouse' });
  return state;
}

describe('memory grid', () => {
  it('builds the same seeded layouts in 2D and AR, with the level’s grid and item count', () => {
    const a = generateMemoryRounds(config(), FACTS);
    const b = generateMemoryRounds(config({ mode: 'ar' }), FACTS);
    expect(a).toEqual(b);
    if (!a.ok) throw new Error(a.reason);
    expect(a.rounds).toHaveLength(ROUNDS_PER_RUN);
    for (const round of a.rounds) {
      expect(round.cells).toHaveLength(4);
      expect(round.cells.filter(Boolean)).toHaveLength(3);
      expect([...round.targets].sort()).toEqual(round.cells.filter((c): c is string => c !== null).sort());
    }
    expect(generateMemoryRounds(config({ seed: 12 }), FACTS)).not.toEqual(a);
  });

  it('asks Number Order from smallest to largest and only places numbers', () => {
    const generated = generateMemoryRounds(config({ activityId: 'number-order', conceptIds: ['one', 'two', 'three', 'four', 'five', 'apple'] }), FACTS);
    if (!generated.ok) throw new Error(generated.reason);
    const quantity = new Map(FACTS.map((f) => [f.id, f.quantity ?? -1]));
    for (const round of generated.rounds) {
      expect(round.cells).toHaveLength(6);
      expect(round.cells).not.toContain('apple');
      const values = round.targets.map((id) => quantity.get(id)!);
      expect(values).toEqual([...values].sort((x, y) => x - y));
      expect(values).toHaveLength(MEMORY_GRID_RULES['number-order'].levels[0].items);
    }
  });

  it('refuses a pool too small for the level', () => {
    expect(generateMemoryRounds(config({ conceptIds: ['apple', 'book'] }), FACTS)).toEqual({ ok: false, reason: 'needs 3 concepts, has 2' });
  });

  it('runs demo → study → recall → feedback for each round; independent first picks score', () => {
    let s = start();
    expect(s.phase).toBe('demo');
    expect(layoutShown(s)).toBe(true);
    expect(currentTarget(s)).toBe(currentRound(s).targets[0]);
    expect(act(s, { type: 'select', cell: 0, inputKind: 'mouse' })).toBe(s);
    s = act(s, { type: 'start' });
    expect(s.phase).toBe('study');
    s = act(s, { type: 'hide' });
    expect(s.phase).toBe('recall');
    expect(layoutShown(s)).toBe(false);
    for (let r = 0; r < ROUNDS_PER_RUN; r++) {
      s = solveRound(s);
      expect(s.phase).toBe('feedback');
      expect(s.found).toHaveLength(3);
      s = act(s, { type: 'continue' });
      if (r < ROUNDS_PER_RUN - 1) s = act(s, { type: 'hide' });
    }
    expect(s.phase).toBe('complete');
    expect(s.result).toMatchObject({ activityId: 'memory-chamber', status: 'completed', score: { correct: 9, answered: 9 } });
    expect(s.result!.evidence.every((e) => e.skill === 'visual-recall' && e.correct && !e.assisted)).toBe(true);
    expect(new Set(s.result!.evidence.map((e) => e.eventId)).size).toBe(9);
  });

  it('a wrong cell counts as wrong, shows the right one, and moves on without asking for it (ADR 0023)', () => {
    let s = act(start({ demo: false }), { type: 'hide' });
    const target = currentTarget(s)!;
    const right = cellOf(s, target);
    const wrong = currentRound(s).cells.findIndex((c, i) => i !== right);
    s = act(s, { type: 'select', cell: wrong, inputKind: 'touch' });
    expect(s.phase).toBe('correction');
    expect(s.wrongCell).toBe(wrong);
    expect(s.evidence).toHaveLength(1);
    expect(s.evidence[0]).toMatchObject({ conceptId: target, correct: false, inputKind: 'touch' });
    expect(act(s, { type: 'select', cell: wrong, inputKind: 'touch' })).toBe(s);
    expect(act(s, { type: 'skip' })).toBe(s);
    expect(act(s, { type: 'select', cell: right, inputKind: 'touch' })).toBe(s);
    s = act(s, { type: 'continue' });
    expect(s.phase).toBe('recall');
    expect(s.evidence).toHaveLength(1);
    expect(s.found).toEqual([right]);
    // A found cell cannot be picked again.
    expect(act(s, { type: 'select', cell: right, inputKind: 'touch' })).toBe(s);
  });

  it('a peek shows the layout briefly and makes the answer assisted', () => {
    let s = act(start({ demo: false }), { type: 'hide' });
    s = act(s, { type: 'hint', kind: 'peek' });
    expect(layoutShown(s)).toBe(true);
    expect(act(s, { type: 'hint', kind: 'peek' })).toBe(s);
    s = reduceMemoryGrid(s, { type: 'resume', atMs: t });
    s = reduceMemoryGrid(s, { type: 'select', cell: cellOf(s, currentTarget(s)!), inputKind: 'mouse', atMs: (t += PEEK_MS) });
    expect(s.evidence[0]).toMatchObject({ correct: true, assisted: true, hints: ['peek'] });
    // The next item starts without the hint.
    expect(s.hints).toEqual([]);
    expect(layoutShown(s)).toBe(false);
  });

  it('skip reveals the place without evidence; pause blocks input; cancel abandons', () => {
    let s = act(start({ demo: false }), { type: 'hide' });
    const target = currentTarget(s)!;
    s = act(s, { type: 'skip' });
    expect(s.skippedQuestionIds).toEqual([`r1q1-${target}`]);
    expect(s.found).toEqual([cellOf(s, target)]);
    expect(s.evidence).toHaveLength(0);
    s = act(s, { type: 'pause' });
    expect(act(s, { type: 'select', cell: cellOf(s, currentTarget(s)!), inputKind: 'mouse' })).toBe(s);
    s = act(s, { type: 'resume' });
    s = act(s, { type: 'cancel' });
    expect(s.result).toMatchObject({ status: 'abandoned', score: { correct: 0, answered: 0 } });
  });

  it('plans Day 2 Memory Chamber and Day 3 Number Order from the lessons', () => {
    const plan = (lessonId: string, stepId: string) => {
      const found = findStep(lessonId, stepId)!;
      return planRun(found.lesson, found.step, { profileId: 'p1', localDate: '2026-12-04', attempt: 0, mode: '2d' });
    };
    const day2 = plan('lesson.foundations-02', 'd2-memory');
    expect(day2).toMatchObject({ kind: 'memory', config: { activityId: 'memory-chamber', difficulty: 0, demo: false } });
    const day3 = plan('lesson.foundations-03', 'd3-number-order');
    expect(day3).toMatchObject({ kind: 'memory', config: { activityId: 'number-order', conceptIds: ['vocab.zero', 'vocab.one', 'vocab.two', 'vocab.three', 'vocab.four', 'vocab.five'] } });
    for (const run of [day2, day3]) {
      if (run.kind !== 'memory') throw new Error('expected memory');
      expect(startMemoryGrid(run.config, conceptFacts(), 0).ok).toBe(true);
    }
  });
});

describe("What's Missing", () => {
  const ids = [...'abcdefghij'];
  const pictures = ids.map(picture);
  const base = config({ activityId: 'whats-missing', conceptIds: ids, demo: false });
  it.each([0, 1, 2] as const)('hides one item and only offers absent choices at level %i', (difficulty) => {
    const run = { ...base, difficulty };
    const result = startMemoryGrid(run, pictures, 0);
    if (!result.ok) throw new Error(result.reason);
    const ar = startMemoryGrid({ ...run, mode: 'ar' }, pictures, 0);
    expect(ar.ok && ar.state.rounds).toEqual(result.state.rounds);
    for (const [i, round] of result.state.rounds.entries()) {
      const s = { ...result.state, round: i };
      const project = (state: MemoryGridState) => round.cells.map((_, index) => missingCell(state, index, false));
      const study = project(s).flatMap((item) => item?.id ? [item.id] : []);
      expect(study).toHaveLength([3, 5, 7][difficulty]);
      const recall = act(s, { type: 'hide' });
      const cells = project(recall);
      expect(cells.filter((c) => c?.gap)).toHaveLength(1);
      const choices = cells.filter((c) => c?.live).map((c) => c?.id);
      expect(new Set(choices).size).toBeGreaterThanOrEqual(3);
      expect(study.filter((id) => choices.includes(id))).toEqual(round.targets);
      expect(act(recall, { type: 'select', cell: 0, inputKind: 'mouse' })).toBe(recall);
      const hinted = act(recall, { type: 'hint', kind: 'peek' });
      expect(missingCell(hinted, cells.findIndex((c) => c?.gap), true)?.id).toBe(round.targets[0]);
      expect(solveRound(hinted).evidence).toMatchObject([{ conceptId: round.targets[0], skill: 'visual-recall', correct: true, assisted: true }]);
    }
  });
  const recallFrom = (seed = 1) => {
    const started = startMemoryGrid({ ...base, seed }, pictures, at());
    if (!started.ok) throw new Error(started.reason);
    return act(started.state, { type: 'hide' });
  };
  it('goes straight on after a wrong or skipped answer, and stops for a right one', () => {
    let s = recallFrom();
    const wrong = currentRound(s).cells.findIndex((id, i) => i >= currentRound(s).choicesFrom! && id !== currentTarget(s));
    s = act(s, { type: 'select', cell: wrong, inputKind: 'mouse' });
    expect(s.phase).toBe('correction');
    s = act(s, { type: 'continue' });
    expect(s).toMatchObject({ phase: 'study', round: 1, wrongCell: null, found: [] });
    s = act(act(s, { type: 'hide' }), { type: 'skip' });
    expect(s).toMatchObject({ phase: 'study', round: 2 });
    s = solveRound(act(s, { type: 'hide' }));
    expect(s.phase).toBe('feedback');
    s = act(s, { type: 'continue' });
    expect(s.result).toMatchObject({ status: 'completed', score: { correct: 1, answered: 2 } });
    expect(s.result!.skippedQuestionIds).toHaveLength(1);
  });
  it('never hides the same item twice in a run, even from the five of Day 2', () => {
    for (let seed = 0; seed < 200; seed++) {
      const made = generateMemoryRounds({ ...base, seed, conceptIds: ids.slice(0, 5) }, pictures);
      if (!made.ok) throw new Error(made.reason);
      expect(new Set(made.rounds.map((r) => r.targets[0])).size).toBe(3);
    }
  });
  it('requires two distinct distractors outside the study set', () => {
    expect(generateMemoryRounds(base, pictures.slice(0, 4)).ok).toBe(false);
  });
});
