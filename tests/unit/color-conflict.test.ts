import { describe, expect, it } from 'vitest';
import { colorArt } from '../../src/clients/ar/activities/card-art';
import { conceptFacts, contentRegistry, findStep, LESSONS, metConcepts, planStep } from '../../src/app/lesson-runs';
import { colorTrials } from '../../src/core/activities/color-conflict';
import { generateSelectionQuestions, reduceSelection, startSelection, type SelectionConfig, type SelectionState } from '../../src/core/activities/selection';
import { createRng } from '../../src/core/random';
import { CONTENT } from '../../src/content/catalog';
import { validateContent } from '../../src/content/validate';
import { COLOR_SHEET } from '../../src/shared/ui/color-word';

const everything = metConcepts((id) => {
  const lesson = LESSONS.find((l) => l.id === id)!;
  return { lessonId: id, completedStepIds: lesson.steps.map((s) => s.id), completedAt: null, updatedAt: null };
});
function configOf(attempt = 0, met: ReadonlySet<string> = everything): SelectionConfig {
  const { lesson, step } = findStep('lesson.foundations-11', 'd11-conflict')!;
  const { run } = planStep(lesson, step, { profileId: 'p', localDate: '2026-12-24', attempt, mode: '2d' }, met);
  if (run.kind !== 'selection') throw new Error('expected selection');
  return run.config;
}
function questionsOf(config: SelectionConfig) {
  const made = generateSelectionQuestions(config, conceptFacts());
  if (!made.ok) throw new Error(made.reason);
  return made.questions;
}
const RUNS = Array.from({ length: 60 }, (_, i) => questionsOf(configOf(i)));

describe('the course of a run', () => {
  it('shows each rule alone, then each with a conflict, then switches between them', () => {
    for (let seed = 0; seed < 50; seed++) {
      const trials = colorTrials(12, true, createRng(seed));
      expect(trials.slice(0, 8).map((t) => `${t.rule}${t.conflict ? '!' : ''}`)).toEqual(['word', 'word', 'ink', 'ink', 'word!', 'word!', 'ink!', 'ink!']);
      expect(trials.slice(8).every((t) => t.conflict)).toBe(true);
      expect(trials[8].rule).toBe('word');
      expect(trials.slice(8).map((t) => t.rule).join(' ')).not.toMatch(/(word word word|ink ink ink)/);
    }
  });

  it('keeps its length for any number of questions, and has no conflict at the easiest level', () => {
    for (let n = 1; n <= 14; n++) expect(colorTrials(n, true, createRng(n))).toHaveLength(n);
    expect(colorTrials(6, false, createRng(1)).some((t) => t.conflict)).toBe(false);
  });
});

describe('Color Conflict questions', () => {
  it('ask for the paint of the word, or the word for the paint', () => {
    for (const q of RUNS.flat()) {
      expect(q.optionKind).toBe(q.rule === 'word' ? 'picture' : 'hanzi');
      expect(q.answer).toBe(q.targetConceptId);
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.answer);
      if (!q.lure) {
        expect(q.prompt).toEqual({ kind: q.rule === 'word' ? 'word' : 'paint', conceptId: q.answer });
        continue;
      }
      // The word and the paint always disagree, and both are offered.
      expect(q.prompt.kind).toBe('word');
      expect([q.prompt.conceptId, q.prompt.ink]).toEqual(q.rule === 'word' ? [q.answer, q.lure] : [q.lure, q.answer]);
      expect(q.lure).not.toBe(q.answer);
      expect(q.options).toContain(q.lure);
    }
  });

  it('put the answer and the lure in every place, and never ask a colour twice in a row', () => {
    const conflicts = RUNS.flat().filter((q) => q.lure);
    for (const place of [0, 1, 2, 3]) {
      expect(conflicts.filter((q) => q.options.indexOf(q.answer) === place).length / conflicts.length).toBeCloseTo(0.25, 1);
      expect(conflicts.filter((q) => q.options.indexOf(q.lure!) === place).length / conflicts.length).toBeCloseTo(0.25, 1);
    }
    for (const run of RUNS) for (let i = 1; i < run.length; i++) expect(run[i].answer).not.toBe(run[i - 1].answer);
  });

  it('can be opened first by a new learner, with the colours introduced', () => {
    const questions = questionsOf(configOf(0, new Set()));
    expect(questions.length).toBeGreaterThanOrEqual(8);
    expect(questions.some((q) => q.lure)).toBe(true);
  });
});

describe('answers', () => {
  const start = (): SelectionState => {
    const made = startSelection(configOf(), conceptFacts(), 0);
    if (!made.ok) throw new Error(made.reason);
    return made.state;
  };
  let at = 0;
  const ready = (s: SelectionState) => reduceSelection(s, { type: 'prompt-ready', atMs: (at += 100) });
  const pick = (s: SelectionState, conceptId: string) => reduceSelection(ready(s), { type: 'select', conceptId, inputKind: 'touch', atMs: (at += 100) });
  const next = (s: SelectionState) => reduceSelection(s, { type: 'continue', atMs: (at += 100) });

  it('by the other rule are wrong, but are no evidence about the word', () => {
    let s = start();
    let slips = 0;
    while (s.phase !== 'complete') {
      const q = s.questions[s.index];
      const slip = q.lure && slips < 2;
      if (slip) slips++;
      s = pick(s, slip ? q.lure! : q.answer);
      expect(s.phase).toBe(slip ? 'correction' : 'feedback');
      if (slip) expect(s.wrongOptions).toEqual([q.lure]);
      s = next(s);
    }
    expect(s.result!.score).toEqual({ correct: 10, answered: 12 });
    expect(s.result!.evidence).toHaveLength(10);
    expect(s.result!.evidence.every((e) => e.correct && e.skill === 'reading')).toBe(true);
  });

  it('that are neither are evidence, as in any other activity', () => {
    let s = start();
    while (!s.questions[s.index].lure) s = next(pick(s, s.questions[s.index].answer));
    const q = s.questions[s.index];
    s = pick(s, q.options.find((id) => id !== q.answer && id !== q.lure)!);
    expect(s.evidence.at(-1)).toMatchObject({ conceptId: q.answer, correct: false });
    expect(s.ruleSlips).toBe(0);
  });

  it('keep the conflict when a hint removes options', () => {
    let s = start();
    while (!s.questions[s.index].lure) s = next(pick(s, s.questions[s.index].answer));
    const q = s.questions[s.index];
    s = reduceSelection(ready(s), { type: 'hint', kind: 'visual', atMs: (at += 100) });
    expect(q.options.filter((id) => !s.hiddenOptions.includes(id)).sort()).toEqual([q.answer, q.lure!].sort());
  });
});

describe('colour words', () => {
  it('have their paint and a short form', () => {
    const colours = CONTENT.vocabulary.filter((v) => v.category === 'color').map((v) => contentRegistry.exercise(v.id).ink!);
    expect(colours.map((c) => `${c.hanzi} ${c.pinyin}`)).toEqual(['红 hóng', '蓝 lán', '绿 lǜ', '黄 huáng', '黑 hēi', '白 bái']);
    expect(new Set([...colours.map((c) => c.color), COLOR_SHEET.plain, COLOR_SHEET.edge, COLOR_SHEET.sheet]).size).toBe(9);
  });

  it('are checked by the content validator', () => {
    const broken = { ...CONTENT, vocabulary: CONTENT.vocabulary.map((v) => (v.id === 'vocab.red' ? { ...v, ink: undefined } : v.id === 'vocab.cat' ? { ...v, ink: '#ffffff' } : v)) };
    expect(validateContent(broken).filter((i) => i.code === 'INK').map((i) => i.id)).toEqual(['vocab.cat', 'vocab.red']);
  });

  it('are drawn the same way in AR: the pinyin of a conflict is never given away as the answer', () => {
    const exercise = (id: string) => contentRegistry.exercise(id);
    const base = { id: 'q', index: 0, targetConceptId: 'vocab.red', skill: 'reading', answer: 'vocab.red' } as const;
    const word = { ...base, options: [] as string[], optionKind: 'picture' as const, rule: 'word' as const };
    const ink = { ...base, options: [] as string[], optionKind: 'hanzi' as const, rule: 'ink' as const };
    expect(colorArt({ ...word, prompt: { kind: 'word', conceptId: 'vocab.red' } }, exercise, true)).toEqual({ kind: 'color', rule: 'word', word: '红', rest: '色', pinyin: 'hóngsè' });
    expect(colorArt({ ...word, prompt: { kind: 'word', conceptId: 'vocab.red', ink: 'vocab.blue' } }, exercise, true)).toEqual({ kind: 'color', rule: 'word', word: '红', paint: '#2563c9', pinyin: 'hóng' });
    expect(colorArt({ ...ink, prompt: { kind: 'word', conceptId: 'vocab.blue', ink: 'vocab.red' } }, exercise, true)).toEqual({ kind: 'color', rule: 'ink', word: '蓝', paint: '#d8322b' });
    expect(colorArt({ ...ink, prompt: { kind: 'paint', conceptId: 'vocab.red' } }, exercise, true)).toEqual({ kind: 'color', rule: 'ink', paint: '#d8322b' });
  });
});
