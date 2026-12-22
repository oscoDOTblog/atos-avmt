import { describe, expect, it } from 'vitest';
import type { ConceptFacts } from '../../src/core/activities/contract';
import {
  currentQuestion,
  generateSelectionQuestions,
  reduceSelection,
  startSelection,
  type SelectionAction,
  type SelectionConfig,
  type SelectionState,
} from '../../src/core/activities/selection';
import { CONTENT } from '../../src/content/catalog';
import { createRegistry } from '../../src/content/registry';

const object = (id: string, extra: Partial<ConceptFacts> = {}): ConceptFacts => ({ id, category: 'object', visual: true, audio: true, ...extra });
const number = (n: number): ConceptFacts => ({ id: `n${n}`, category: 'number', quantity: n, visual: false, audio: true });
const OBJECTS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => object(id));
const NUMBERS = Array.from({ length: 10 }, (_, i) => number(i + 1));

const config = (extra: Partial<SelectionConfig> = {}): SelectionConfig => ({
  runId: 'run-1',
  seed: 1234,
  activityId: 'sound-hunt',
  purpose: 'learn',
  mode: '2d',
  eligibleConceptIds: OBJECTS.map((c) => c.id),
  difficulty: 1,
  questionCount: 8,
  demo: false,
  ...extra,
});

function generate(extra: Partial<SelectionConfig> = {}, pool: ConceptFacts[] = [...OBJECTS, ...NUMBERS]) {
  const result = generateSelectionQuestions(config(extra), pool);
  if (!result.ok) throw new Error(result.reason);
  return result;
}

describe('selection question generation', () => {
  it('gives the same questions for the same seed in both modes, different ones for another seed', () => {
    const twoD = generate({ mode: '2d' });
    expect(generate({ mode: 'ar' })).toEqual(twoD);
    expect(generate({ seed: 99 }).questions).not.toEqual(twoD.questions);
  });

  it('builds valid options: target included once, distractors only from the eligible pool', () => {
    const eligible = ['a', 'b', 'c', 'd', 'e'];
    for (const q of generate({ eligibleConceptIds: eligible }).questions) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.options).toContain(q.targetConceptId);
      expect(q.options.every((id) => eligible.includes(id))).toBe(true);
      expect(q.prompt).toEqual({ kind: 'audio', conceptId: q.targetConceptId });
    }
  });

  it('asks every target before repeating and never the same concept twice in a row', () => {
    const { questions } = generate({ targetConceptIds: ['a', 'b', 'c'], questionCount: 9 });
    const targets = questions.map((q) => q.targetConceptId);
    for (let i = 0; i < 9; i += 3) expect(new Set(targets.slice(i, i + 3)).size).toBe(3);
    targets.forEach((t, i) => i > 0 && expect(t).not.toBe(targets[i - 1]));
  });

  it('spreads the correct answer evenly over option positions', () => {
    const { questions } = generate({ difficulty: 0, questionCount: 6 });
    const positions = questions.map((q) => q.options.indexOf(q.targetConceptId));
    expect(positions.filter((p) => p === 0)).toHaveLength(3);
  });

  it('reduces the option count for a small pool and is unavailable below two concepts', () => {
    expect(generate({ eligibleConceptIds: ['a', 'b'], difficulty: 2 }).questions[0].options).toHaveLength(2);
    expect(generateSelectionQuestions(config({ eligibleConceptIds: ['a'] }), OBJECTS)).toEqual({ ok: false, reason: 'too-few-concepts' });
    expect(generateSelectionQuestions(config({ targetConceptIds: ['zz'] }), OBJECTS)).toEqual({ ok: false, reason: 'no-targets' });
  });

  it('applies each activity’s candidate rules', () => {
    const pool = [...OBJECTS, object('silent', { audio: false }), object('abstract', { visual: false }), ...NUMBERS];
    const all = pool.map((c) => c.id);
    const hunt = generate({ eligibleConceptIds: all, questionCount: 20 }, pool).questions;
    expect(hunt.flatMap((q) => q.options).some((id) => ['silent', 'abstract'].includes(id) || id.startsWith('n'))).toBe(false);

    const rush = generate({ activityId: 'number-rush', eligibleConceptIds: all, difficulty: 0, questionCount: 12 }, pool).questions;
    expect(rush.flatMap((q) => q.options).every((id) => ['n1', 'n2', 'n3'].includes(id))).toBe(true);
    expect(rush.some((q) => q.prompt.kind === 'quantity' && q.prompt.quantity === Number(q.targetConceptId.slice(1)))).toBe(true);
    expect(rush[0].optionKind).toBe('hanzi');

    const smash = generate({ activityId: 'character-smash', eligibleConceptIds: all, questionCount: 20 }, pool).questions;
    expect(new Set(smash.map((q) => q.prompt.kind))).toEqual(new Set(['audio', 'picture']));
    expect(smash.find((q) => q.targetConceptId === 'silent')?.prompt.kind ?? 'picture').toBe('picture');
  });

  it('adds a two-option demo with a different target', () => {
    const result = generate({ demo: true });
    expect(result.demo?.options).toHaveLength(2);
    expect(result.demo?.targetConceptId).not.toBe(result.questions[0].targetConceptId);
    expect(result.demo?.id.startsWith('demo-')).toBe(true);
  });

  it('generates identical Day 1 questions from the real catalog for 2D and AR', () => {
    const facts = createRegistry(CONTENT).conceptFacts();
    const day1 = { eligibleConceptIds: ['vocab.apple', 'vocab.water', 'vocab.book'], difficulty: 0 as const, questionCount: 6 };
    const a = generateSelectionQuestions(config({ ...day1, mode: '2d' }), facts);
    expect(a.ok).toBe(true);
    expect(generateSelectionQuestions(config({ ...day1, mode: 'ar' }), facts)).toEqual(a);
  });
});

// ---- Reducer -------------------------------------------------------------

function start(extra: Partial<SelectionConfig> = {}): SelectionState {
  const started = startSelection(config({ questionCount: 3, difficulty: 0, ...extra }), OBJECTS, 1000);
  if (!started.ok) throw new Error(started.reason);
  return started.state;
}
const run = (state: SelectionState, ...actions: SelectionAction[]) => actions.reduce(reduceSelection, state);
const target = (s: SelectionState) => currentQuestion(s)!.targetConceptId;
const wrong = (s: SelectionState) => currentQuestion(s)!.options.find((id) => id !== target(s))!;

describe('selection run', () => {
  it('shows the demo first and only times answers once the prompt is ready', () => {
    let s = start({ demo: true });
    expect(s.phase).toBe('demo');
    s = run(s, { type: 'start', atMs: 2000 });
    expect(s.phase).toBe('presenting');
    expect(run(s, { type: 'select', conceptId: target(s), inputKind: 'touch', atMs: 2100 })).toBe(s);
    s = run(s, { type: 'prompt-ready', atMs: 3000 }, { type: 'select', conceptId: target(s), inputKind: 'touch', atMs: 4500 });
    expect(s.phase).toBe('feedback');
    expect(s.evidence).toEqual([
      expect.objectContaining({ correct: true, assisted: false, firstAttempt: true, responseMs: 1500, inputKind: 'touch', skill: 'listening' }),
    ]);
  });

  it('excludes paused time and ignores input while paused', () => {
    let s = run(start(), { type: 'prompt-ready', atMs: 1000 }, { type: 'pause', atMs: 1500 });
    const paused = s;
    expect(run(s, { type: 'select', conceptId: target(s), inputKind: 'mouse', atMs: 5000 })).toBe(paused);
    s = run(s, { type: 'resume', atMs: 10_000 }, { type: 'select', conceptId: target(s), inputKind: 'mouse', atMs: 10_700 });
    expect(s.evidence[0].responseMs).toBe(1200);
    expect(s.clock.activeMs).toBe(1200);
  });

  it('shows the right answer after a wrong one, and moves on without asking for it (ADR 0023)', () => {
    let s = run(start(), { type: 'prompt-ready', atMs: 1000 });
    const miss = wrong(s);
    s = run(s, { type: 'select', conceptId: miss, inputKind: 'pen', atMs: 2000 });
    expect(s).toMatchObject({ phase: 'correction', wrongOptions: [miss] });
    // The options are no longer live, and a missed question is not a skipped one.
    expect(run(s, { type: 'select', conceptId: target(s), inputKind: 'pen', atMs: 2100 })).toBe(s);
    expect(run(s, { type: 'skip', atMs: 2100 })).toBe(s);
    s = run(s, { type: 'continue', atMs: 2500 });
    expect(s).toMatchObject({ phase: 'presenting', index: 1, wrongOptions: [], skippedQuestionIds: [] });
    expect(s.evidence).toEqual([expect.objectContaining({ correct: false, firstAttempt: true, assisted: false })]);
  });

  it('marks hinted answers assisted and hides removed options', () => {
    let s = start({ eligibleConceptIds: OBJECTS.map((c) => c.id), difficulty: 2 });
    s = run(s, { type: 'prompt-ready', atMs: 1000 }, { type: 'hint', kind: 'visual', atMs: 1100 });
    expect(s.hiddenOptions).toHaveLength(currentQuestion(s)!.options.length - 2);
    expect(run(s, { type: 'hint', kind: 'visual', atMs: 1150 })).toBe(s);
    expect(run(s, { type: 'select', conceptId: s.hiddenOptions[0], inputKind: 'touch', atMs: 1200 })).toBe(s);
    s = run(s, { type: 'select', conceptId: target(s), inputKind: 'touch', atMs: 1300 });
    expect(s.evidence[0]).toMatchObject({ correct: true, assisted: true, firstAttempt: true, hints: ['visual'] });
  });

  it('keeps pinyin hidden until the pinyin hint, which makes the answer assisted (ADR 0007)', () => {
    let s = run(start(), { type: 'prompt-ready', atMs: 1000 });
    expect(s.pinyinShown).toBe(false);
    s = run(s, { type: 'hint', kind: 'pinyin', atMs: 1100 });
    expect(s.pinyinShown).toBe(true);
    expect(run(s, { type: 'hint', kind: 'pinyin', atMs: 1150 })).toBe(s);
    s = run(s, { type: 'select', conceptId: target(s), inputKind: 'touch', atMs: 1200 });
    expect(s.evidence[0]).toMatchObject({ correct: true, assisted: true, firstAttempt: true, hints: ['pinyin'] });
    expect(s.hiddenOptions).toEqual([]);
    // The next question starts hidden again and unassisted.
    s = run(s, { type: 'continue', atMs: 1300 }, { type: 'prompt-ready', atMs: 1400 });
    expect(s.pinyinShown).toBe(false);
    s = run(s, { type: 'select', conceptId: target(s), inputKind: 'touch', atMs: 1500 });
    expect(s.evidence[1]).toMatchObject({ assisted: false, hints: [] });
  });

  it('reveals pinyin for free once the answer is known or in the demo', () => {
    let s = run(start(), { type: 'prompt-ready', atMs: 1000 });
    s = run(s, { type: 'select', conceptId: target(s), inputKind: 'touch', atMs: 1100 });
    expect(s.phase).toBe('feedback');
    s = run(s, { type: 'hint', kind: 'pinyin', atMs: 1200 });
    expect(s.pinyinShown).toBe(true);
    expect(s.hints).toEqual([]);
    expect(s.evidence[0]).toMatchObject({ assisted: false, hints: [] });
    let d = start({ demo: true });
    expect(d.phase).toBe('demo');
    d = run(d, { type: 'hint', kind: 'pinyin', atMs: 1000 });
    expect(d.pinyinShown).toBe(true);
    d = run(d, { type: 'start', atMs: 1100 });
    expect(d.pinyinShown).toBe(false);
    expect(d.hints).toEqual([]);
  });

  it('records skips separately from wrong answers and completes with a score', () => {
    let s = run(start(), { type: 'skip', atMs: 1000 });
    expect(s.skippedQuestionIds).toEqual([s.questions[0].id]);
    s = run(s, { type: 'prompt-ready', atMs: 1100 });
    s = run(s, { type: 'select', conceptId: wrong(s), inputKind: 'keyboard', atMs: 1200 }, { type: 'continue', atMs: 1300 });
    expect(s.skippedQuestionIds).toHaveLength(1);
    s = run(s, { type: 'prompt-ready', atMs: 1400 });
    s = run(s, { type: 'select', conceptId: target(s), inputKind: 'keyboard', atMs: 1500 }, { type: 'continue', atMs: 1600 });
    expect(s.phase).toBe('complete');
    expect(s.result).toMatchObject({ status: 'completed', activityId: 'sound-hunt', activeMs: 600, score: { correct: 1, answered: 2 } });
    expect(run(s, { type: 'skip', atMs: 2000 })).toBe(s);
  });

  it('cancels into an abandoned result that keeps committed evidence', () => {
    let s = run(start(), { type: 'prompt-ready', atMs: 1000 });
    s = run(s, { type: 'select', conceptId: target(s), inputKind: 'controller', atMs: 1200 }, { type: 'cancel', atMs: 1300 });
    expect(s.result).toMatchObject({ status: 'abandoned', evidence: [expect.objectContaining({ inputKind: 'controller' })] });
  });
});

describe('confusable concepts (ADR 0008)', () => {
  const pic = (id: string, confusable?: string[]): ConceptFacts => ({ id, category: 'body', visual: true, audio: true, ...(confusable ? { confusable } : {}) });
  // 手 and 又 look alike; the rule holds whichever side declares it.
  const facts = [pic('hand', ['right-hand']), pic('right-hand'), pic('ear'), pic('eye'), pic('foot')];
  const config = (seed: number) => ({
    runId: 'c', seed, activityId: 'sound-hunt' as const, purpose: 'learn' as const, mode: '2d' as const,
    eligibleConceptIds: facts.map((f) => f.id), difficulty: 2 as const, questionCount: 10, demo: true,
  });

  it('never offers a confusable concept as a distractor, in either direction', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const run = generateSelectionQuestions(config(seed), facts);
      if (!run.ok) throw new Error(run.reason);
      for (const q of [...run.questions, run.demo!]) {
        if (q.targetConceptId === 'hand') expect(q.options).not.toContain('right-hand');
        if (q.targetConceptId === 'right-hand') expect(q.options).not.toContain('hand');
        expect(q.options).toContain(q.targetConceptId);
        expect(new Set(q.options).size).toBe(q.options.length);
      }
    }
  });

  it('shrinks the options instead, and is unavailable when nothing else is left', () => {
    const run = generateSelectionQuestions(config(7), facts);
    expect(run.ok && run.questions.filter((q) => q.targetConceptId === 'hand').every((q) => q.options.length === 4)).toBe(true);
    const pair = [pic('hand', ['right-hand']), pic('right-hand')];
    expect(generateSelectionQuestions({ ...config(1), eligibleConceptIds: ['hand', 'right-hand'] }, pair)).toEqual({ ok: false, reason: 'too-few-concepts' });
  });
});
