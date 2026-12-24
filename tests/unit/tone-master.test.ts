import { describe, expect, it } from 'vitest';
import { contentRegistry, conceptFacts, findStep, LESSONS, metConcepts, planStep } from '../../src/app/lesson-runs';
import { generateSelectionQuestions, reduceSelection, startSelection, type SelectionConfig } from '../../src/core/activities/selection';
import { optionTones, toneOption, toneOptions, type Tone } from '../../src/core/activities/tones';
import { createRng } from '../../src/core/random';
import { validateContent } from '../../src/content/validate';
import { CONTENT } from '../../src/content/catalog';
import { wordTones } from '../../src/content/registry';
import { drawTones, toneLabel } from '../../src/shared/ui/tone-contour';

const context = { profileId: 'p', localDate: '2026-12-24', attempt: 1, mode: '2d' } as const;
const everything = metConcepts((id) => {
  const lesson = LESSONS.find((l) => l.id === id)!;
  return { lessonId: id, completedStepIds: lesson.steps.map((s) => s.id), completedAt: null, updatedAt: null };
});
const TONE_STEPS = LESSONS.flatMap((lesson) => lesson.steps.filter((s) => s.activityId === 'tone-master').map((step) => ({ lesson, step })));

function questionsOf(id: string, attempt = 1) {
  const { lesson, step } = TONE_STEPS.find((s) => s.step.id === id)!;
  const { run } = planStep(lesson, step, { ...context, attempt }, everything);
  if (run.kind !== 'selection') throw new Error('expected selection');
  const made = generateSelectionQuestions(run.config, conceptFacts());
  if (!made.ok) throw new Error(made.reason);
  return made.questions;
}

describe('tones of a word', () => {
  it('come from the pinyin and the reading of each character', () => {
    expect(wordTones('māo', [['māo']])).toEqual([1]);
    expect(wordTones('yǐzi', [['yǐ'], ['zǐ', 'zi']])).toEqual([3, 5]);
    expect(wordTones('nǐ hǎo', [['nǐ'], ['hǎo']])).toEqual([3, 3]);
    expect(wordTones('lǜsè', [['lǜ'], ['sè']])).toEqual([4, 4]);
    expect(wordTones('yǐzī', [['yǐ'], ['zǐ', 'zi']])).toBeUndefined();
  });

  it('are known for every word with the tone skill, and never two low tones in a row', () => {
    for (const v of CONTENT.vocabulary.filter((w) => w.skills.includes('tone'))) {
      const { tones, hanzi } = contentRegistry.exercise(v.id);
      expect(tones, hanzi).toHaveLength([...hanzi].length);
      expect(tones!.join(''), hanzi).not.toContain('33');
    }
    // Spoken rising then low, but written with two low tones.
    expect(contentRegistry.exercise('vocab.hello').tones).toBeUndefined();
    expect(contentRegistry.exercise('vocab.teacher').tones).toEqual([3, 1]);
  });
});

describe('tone options', () => {
  const options = (tones: Tone[], count: number, seed = 1) => toneOptions(tones, count, createRng(seed));

  it('start with the easiest contrast, then offer all four in their usual order', () => {
    expect(options([1], 2)).toEqual(['tone:1', 'tone:4']);
    expect(options([4], 2)).toEqual(['tone:1', 'tone:4']);
    expect(options([2], 2)).toEqual(['tone:2', 'tone:3']);
    expect(options([3], 2)).toEqual(['tone:2', 'tone:3']);
    expect(options([3], 4)).toEqual(['tone:1', 'tone:2', 'tone:3', 'tone:4']);
  });

  it('for two syllables differ in one of them, and could all be spoken as drawn', () => {
    for (const tones of [[2, 3], [1, 1], [3, 5], [2, 4], [3, 4], [4, 1]] as Tone[][]) {
      for (let seed = 0; seed < 40; seed++) {
        const made = options(tones, 4, seed);
        expect(new Set(made).size).toBe(4);
        expect(made).toContain(toneOption(tones));
        for (const option of made) {
          const [a, b] = optionTones(option)!;
          expect(Number(a !== tones[0]) + Number(b !== tones[1])).toBeLessThanOrEqual(1);
          expect(a).not.toBe(5);
          expect(option).not.toBe('tone:3-3');
        }
      }
    }
  });
});

describe('Tone Master', () => {
  it('has a step on Days 10, 11, 13 and 14, each asking every word once', () => {
    expect(TONE_STEPS.map((s) => s.lesson.day)).toEqual([10, 11, 13, 14]);
    for (const { step } of TONE_STEPS) {
      const words = questionsOf(step.id).map((q) => q.targetConceptId);
      expect(new Set(words).size, step.id).toBe(words.length);
      expect(words).toHaveLength(8);
    }
  });

  it('asks each tone equally often until two-syllable words begin', () => {
    for (const id of ['d10-tones', 'd11-tones']) {
      expect(questionsOf(id).map((q) => q.answer).sort(), id).toEqual(['tone:1', 'tone:1', 'tone:2', 'tone:2', 'tone:3', 'tone:3', 'tone:4', 'tone:4']);
    }
    expect(questionsOf('d10-tones').every((q) => q.options.length === 2)).toBe(true);
    expect(questionsOf('d11-tones').every((q) => q.options.length === 4)).toBe(true);
  });

  it('the same seed gives the same questions, and another attempt a new order', () => {
    expect(questionsOf('d13-tones')).toEqual(questionsOf('d13-tones'));
    expect(questionsOf('d13-tones', 2)).not.toEqual(questionsOf('d13-tones'));
  });

  it('shows the four tones first to a learner who starts at a later one', () => {
    const { lesson, step } = findStep('lesson.foundations-13', 'd13-tones')!;
    const { introduction, run } = planStep(lesson, step, context, new Set());
    expect(introduction).toMatchObject({ conceptIds: ['vocab.cat', 'vocab.tea', 'vocab.horse', 'vocab.big', 'vocab.chair'], introduces: ['listening', 'reading', 'visual-recall', 'tone'] });
    // Only 椅子 of its own words is known, so the four examples are asked as well.
    expect(run.kind === 'selection' && run.config.targetConceptIds).toHaveLength(5);
  });

  it('records the tone skill of the word, and pinyin makes the answer assisted', () => {
    const { lesson, step } = findStep('lesson.foundations-11', 'd11-tones')!;
    const { run } = planStep(lesson, step, context, everything);
    const started = startSelection((run as { config: SelectionConfig }).config, conceptFacts(), 0);
    if (!started.ok) throw new Error(started.reason);
    let s = reduceSelection(started.state, { type: 'prompt-ready', atMs: 100 });
    const [first, second] = s.questions;
    s = reduceSelection(s, { type: 'select', conceptId: first.answer, inputKind: 'mouse', atMs: 200 });
    expect(s.phase).toBe('feedback');
    expect(s.evidence[0]).toMatchObject({ conceptId: first.targetConceptId, skill: 'tone', correct: true, assisted: false });
    s = reduceSelection(reduceSelection(s, { type: 'continue', atMs: 300 }), { type: 'prompt-ready', atMs: 400 });
    s = reduceSelection(s, { type: 'hint', kind: 'visual', atMs: 450 });
    expect(second.options.filter((o) => !s.hiddenOptions.includes(o))).toHaveLength(2);
    s = reduceSelection(s, { type: 'hint', kind: 'pinyin', atMs: 500 });
    const wrong = second.options.find((o) => o !== second.answer && !s.hiddenOptions.includes(o))!;
    s = reduceSelection(s, { type: 'select', conceptId: wrong, inputKind: 'mouse', atMs: 600 });
    expect(s.phase).toBe('correction');
    expect(s.evidence[1]).toMatchObject({ correct: false, assisted: true, hints: ['visual', 'pinyin'] });
  });

  it('the validator wants each tone shown before it is asked, and pinyin that matches the characters', () => {
    const copy = structuredClone(CONTENT) as typeof CONTENT & { lessons: { steps: { id: string; introduces: unknown[] }[] }[] };
    const step = copy.lessons.flatMap((l) => l.steps).find((s) => s.id === 'd13-tones')!;
    step.introduces = [];
    (copy.vocabulary.find((v) => v.id === 'vocab.cat') as { pinyin: string }).pinyin = 'gāo';
    const codes = validateContent(copy).filter((i) => i.level === 'error').map((i) => `${i.code} ${i.id}`);
    expect(codes).toContain('TONE_NOT_SHOWN lesson.foundations-13/d13-tones');
    expect(codes).toContain('TONES vocab.cat');
  });
});

describe('tone drawings', () => {
  it('stay inside their box and are named in Mandarin first', () => {
    const drawing = drawTones([3, 5]);
    for (const [x, y] of drawing.shapes.flat()) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(drawing.width);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(drawing.height);
    }
    expect(drawing.shapes[1]).toHaveLength(1);
    expect(toneLabel([3, 5])).toBe('第三声、轻声 / Third tone, neutral tone');
  });
});
