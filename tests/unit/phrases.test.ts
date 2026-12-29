// The pass/fail list of ADR 0033, as far as a test can judge it.
import { describe, expect, it } from 'vitest';
import { conceptFacts, contentRegistry, findStep, focusPlan, LESSONS, metConcepts, planStep } from '../../src/app/lesson-runs';
import { lessonComplete, lessonTitle, resumeLabel } from '../../src/app/screen-copy';
import { writtenArt } from '../../src/clients/ar/activities/card-art';
import { answerToSay, generateSelectionQuestions, reduceSelection, startSelection, type SelectionConfig } from '../../src/core/activities/selection';
import { CONTENT } from '../../src/content/catalog';
import { validateContent } from '../../src/content/validate';

const LESSON = 'lesson.phrases-1';
const context = (attempt = 0) => ({ profileId: 'p', localDate: '2026-12-26', attempt, mode: '2d' as const });
const everything = metConcepts((id) => ({ lessonId: id, completedStepIds: LESSONS.find((l) => l.id === id)!.steps.map((s) => s.id), completedAt: null, updatedAt: null }));
const plan = (stepId: string, met: ReadonlySet<string> = everything, attempt = 0) => {
  const { lesson, step } = findStep(LESSON, stepId)!;
  return planStep(lesson, step, context(attempt), met);
};
const configOf = (stepId: string, attempt = 0): SelectionConfig => {
  const { run } = plan(stepId, everything, attempt);
  if (run.kind !== 'selection') throw new Error(run.kind);
  return run.config;
};
const questions = (config: SelectionConfig) => {
  const made = generateSelectionQuestions(config, conceptFacts());
  if (!made.ok) throw new Error(made.reason);
  return made.questions;
};

describe('phrases', () => {
  it('come after every word in them, in the authored order and for someone who starts here', () => {
    expect(validateContent(CONTENT).filter((i) => i.level === 'error')).toEqual([]);
    const early = { ...CONTENT, lessons: CONTENT.lessons.map((l) => (l.id === LESSON ? { ...l, prerequisiteLessonIds: [] } : l)) };
    expect(validateContent(early).filter((i) => i.code === 'PHRASE_BEFORE_WORDS').map((i) => i.id)).toEqual([`${LESSON}/phrases1-meet-a`, `${LESSON}/phrases1-meet-a`, `${LESSON}/phrases1-meet-b`, `${LESSON}/phrases1-meet-b`]);

    for (const step of findStep(LESSON, 'phrases1-reply')!.lesson.steps) {
      const { introduction } = plan(step.id, new Set());
      const shown = [...(introduction?.conceptIds ?? []), ...step.introduces.map((r) => r.conceptId)];
      for (const id of new Set(shown.filter((x) => x.startsWith('phrase.')))) {
        for (const word of contentRegistry.phrases.get(id)!.wordIds) expect(shown.indexOf(word), `${word} before ${id}`).toBeLessThan(shown.indexOf(id));
        for (const word of contentRegistry.phrases.get(id)!.wordIds) expect(shown).toContain(word);
      }
      expect(introduction!.introduces).toEqual(expect.arrayContaining(['listening', 'reading']));
      expect(plan(step.id).introduction).toBeNull();
    }
  });

  it('do not turn up in the games of other lessons, or in the word count', () => {
    for (const lesson of LESSONS.filter((l) => l.id !== LESSON)) for (const step of lesson.steps) {
      const { run } = planStep(lesson, step, context(), everything);
      if (run.kind === 'selection') expect(run.config.eligibleConceptIds.filter((id) => id.startsWith('phrase.'))).toEqual([]);
    }
    expect(contentRegistry.vocabulary.size).toBe(105);
  });

  it('are offered as four different scenes', () => {
    for (let attempt = 0; attempt < 20; attempt++) for (const q of questions(configOf('phrases1-hunt', attempt))) {
      expect(new Set(q.options.map((id) => contentRegistry.exercise(id).image)).size).toBe(4);
      expect(q.prompt.kind).toBe('audio');
    }
  });

  it('are checked by the content validator', () => {
    const change = (id: string, patch: object) => validateContent({ ...CONTENT, phrases: CONTENT.phrases.map((p) => (p.id === id ? { ...p, ...patch } : p)) }).filter((i) => i.level === 'error').map((i) => i.code);
    expect(change('phrase.i-am-student', { lines: ['我是'] })).toContain('PHRASE_LINES');
    expect(change('phrase.i-am-student', { wordIds: ['vocab.cat'] })).toContain('PHRASE_WORDS');
    expect(change('phrase.i-am-student', { hanzi: 'I am 学生', lines: ['I am 学生'] })).toContain('HANZI');
    expect(change('phrase.yes', { asks: 'vocab.student' })).toContain('PHRASE_KIND');
  });

  it('break onto two lines on a small AR card, and only there', () => {
    expect(writtenArt(contentRegistry.exercise('phrase.are-you-student'), true)).toEqual({ kind: 'hanzi', text: '你是\n学生吗？', pinyin: 'nǐ shì xuésheng ma' });
    expect(contentRegistry.exercise('phrase.are-you-student').hanzi).toBe('你是学生吗？');
  });
});

describe('Quick Reply', () => {
  it('never gives the answer away: each question and each person gets both answers equally often', () => {
    for (let attempt = 0; attempt < 50; attempt++) {
      const made = questions(configOf('phrases1-reply', attempt));
      expect(made).toHaveLength(8);
      for (const by of ['targetConceptId', 'person'] as const) {
        const groups = new Map<string, string[]>();
        for (const q of made) {
          const key = by === 'person' ? q.prompt.person! : q.targetConceptId;
          groups.set(key, [...(groups.get(key) ?? []), q.answer]);
        }
        expect(groups.size).toBe(2);
        for (const answers of groups.values()) expect(answers.filter((a) => a === 'phrase.yes')).toHaveLength(2);
      }
      for (let i = 1; i < made.length; i++) expect([made[i].targetConceptId, made[i].prompt.person]).not.toEqual([made[i - 1].targetConceptId, made[i - 1].prompt.person]);
    }
  });

  it('is right: yes only when the question is true of the person', () => {
    const truth = { 'phrase.are-you-student': 'vocab.student', 'phrase.are-you-teacher': 'vocab.teacher' } as Record<string, string>;
    for (const q of questions(configOf('phrases1-reply'))) {
      expect(q.options).toEqual(['phrase.yes', 'phrase.no']);
      expect(q.answer).toBe(truth[q.targetConceptId] === q.prompt.person ? 'phrase.yes' : 'phrase.no');
      expect(answerToSay(q)).toBe(q.answer);
      const [yes, no] = q.options.map((id) => contentRegistry.reply(id, q.prompt.person!));
      expect(yes.image).not.toBe(no.image);
      expect(yes.image).toContain(q.prompt.person!.replace('vocab.', 'reply-'));
    }
  });

  it('takes a wrong answer, shows the right one, and goes on after one Next', () => {
    const made = startSelection(configOf('phrases1-reply'), conceptFacts(), 0);
    if (!made.ok) throw new Error(made.reason);
    let s = reduceSelection(made.state, { type: 'prompt-ready', atMs: 10 });
    const q = s.questions[0];
    s = reduceSelection(s, { type: 'select', conceptId: q.options.find((id) => id !== q.answer)!, inputKind: 'touch', atMs: 20 });
    expect(s.phase).toBe('correction');
    expect(s.evidence[0]).toMatchObject({ conceptId: q.targetConceptId, skill: 'listening', correct: false });
    s = reduceSelection(s, { type: 'continue', atMs: 30 });
    expect([s.index, s.phase]).toEqual([1, 'presenting']);
  });

  it('can review one missed question, still with both answers', () => {
    const { lesson, step } = findStep(LESSON, 'phrases1-reply')!;
    const { run } = focusPlan(planStep(lesson, step, context(), everything), ['phrase.are-you-teacher']);
    if (run.kind !== 'selection') throw new Error(run.kind);
    expect(new Set(questions(run.config).map((q) => q.answer)).size).toBe(2);
  });
});

describe('the pack on screen', () => {
  it('has a name of its own', () => {
    const lesson = LESSONS.at(-1)!;
    expect(lessonTitle(lesson)).toEqual({ zh: '我是学生', en: 'First phrases' });
    expect(lessonComplete(lesson.day).en).toBe('First phrases complete');
    expect(lessonComplete(15).en).toBe('Family pack complete');
    expect(resumeLabel({ lesson, status: 'not-started' }).en).toBe('Start First phrases');
  });
});
