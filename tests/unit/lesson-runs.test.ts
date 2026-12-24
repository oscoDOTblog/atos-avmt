import { describe, expect, it } from 'vitest';
import { conceptFacts, findStep, LESSONS, planRun, type RunContext } from '../../src/app/lesson-runs';
import { generateSelectionQuestions } from '../../src/core/activities/selection';

const context = (extra: Partial<RunContext> = {}): RunContext => ({ profileId: 'p1', localDate: '2026-12-03', attempt: 0, mode: '2d', ...extra });
const plan = (stepId: string, extra: Partial<RunContext> = {}) => {
  const lesson = LESSONS.find((l) => l.steps.some((s) => s.id === stepId))!;
  const found = findStep(lesson.id, stepId)!;
  return planRun(found.lesson, found.step, context(extra));
};

describe('lesson run planning', () => {
  it('plans discovery with the step’s concepts and introduced skills', () => {
    expect(plan('d1-objects')).toMatchObject({
      kind: 'discovery',
      config: { conceptIds: ['vocab.apple', 'vocab.water', 'vocab.book'], introduces: ['listening', 'reading', 'visual-recall'] },
    });
  });

  it('draws the wrong answers of a contrast step only from its own words', () => {
    const run = plan('d9-hunt-a');
    if (run.kind !== 'selection') throw new Error('expected selection');
    expect(run.config.eligibleConceptIds).toEqual(['vocab.above', 'vocab.below', 'vocab.left', 'vocab.right']);
    const mixed = plan('d9-hunt-b');
    expect(mixed.kind === 'selection' && mixed.config.eligibleConceptIds.length).toBeGreaterThan(20);
  });

  it('starts every activity without a demonstration (ADR 0023)', () => {
    for (const step of LESSONS.flatMap((l) => l.steps)) {
      const run = plan(step.id);
      if (run.kind === 'selection' || run.kind === 'memory') expect(run.config.demo, step.id).toBe(false);
    }
  });

  it('only offers concepts introduced before the step as options', () => {
    const day1 = plan('d1-sound-hunt');
    if (day1.kind !== 'selection') throw new Error('expected selection');
    // 你好 is introduced for listening but has no object picture, so the
    // generator never offers it in Sound Hunt.
    expect(day1.config.eligibleConceptIds).toEqual(['vocab.hello', 'vocab.apple', 'vocab.water', 'vocab.book']);
    const generated = generateSelectionQuestions(day1.config, conceptFacts());
    expect(generated.ok && generated.questions.flatMap((q) => q.options).includes('vocab.hello')).toBe(false);
    const day2 = plan('d2-sound-hunt');
    // 你好, eight objects and 一二三 (numbers are filtered out by Sound Hunt's rules).
    expect(day2.kind === 'selection' && day2.config.eligibleConceptIds).toHaveLength(12);
    const numbers = plan('d3-number-rush-a');
    if (numbers.kind !== 'selection') throw new Error('expected selection');
    expect(numbers.config.eligibleConceptIds).not.toContain('vocab.six');
    const numberQuestions = generateSelectionQuestions(numbers.config, conceptFacts());
    const offered = new Set(numberQuestions.ok ? numberQuestions.questions.flatMap((q) => q.options) : []);
    expect([...offered].sort()).toEqual(['vocab.five', 'vocab.four', 'vocab.one', 'vocab.three', 'vocab.two', 'vocab.zero']);
  });

  it('gives the same questions in 2D and AR, and new ones on another attempt or day', () => {
    const questions = (extra: Partial<RunContext>) => {
      const run = plan('d2-character-smash', extra);
      if (run.kind !== 'selection') throw new Error('expected selection');
      const generated = generateSelectionQuestions(run.config, conceptFacts());
      if (!generated.ok) throw new Error(generated.reason);
      return generated.questions;
    };
    expect(questions({ mode: 'ar' })).toEqual(questions({ mode: '2d' }));
    expect(questions({ attempt: 1 })).not.toEqual(questions({}));
    expect(questions({ localDate: '2026-12-04' })).not.toEqual(questions({}));
  });

  it('plans writing and memory steps (M3) and leaves unbuilt activities unplayable', () => {
    expect(plan('d1-write').kind).toBe('writing');
    expect(plan('d2-memory').kind).toBe('memory');
    const found = findStep('lesson.foundations-02', 'd2-memory')!;
    const unbuilt = { ...found.step, activityId: 'color-conflict' as const };
    expect(planRun(found.lesson, unbuilt, context())).toEqual({ kind: 'later', milestone: 'M5' });
  });
});
