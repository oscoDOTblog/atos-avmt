// Lessons open in any order (ADR 0020): what a learner has met decides what a
// step may ask, and Home follows the lesson used last.
import { describe, expect, it } from 'vitest';
import { contentRegistry, MIN_REVIEW_WORDS, conceptFacts, earlyIntroductions, LESSONS, MAX_NEW_BEFORE_STEP, metConcepts, planRun, planStep, type RunContext, type StepPlan } from '../../src/app/lesson-runs';
import { lessonSummaries, nextLesson, startedLessons } from '../../src/app/screen-copy';
import type { Lesson, LessonStep } from '../../src/content/schema';
import { generateMarket } from '../../src/core/activities/market';
import { generateMemoryRounds } from '../../src/core/activities/memory-grid';
import { generateSelectionQuestions, SELECTION_RULES } from '../../src/core/activities/selection';
import { addIntroduced, completeStep, emptyLessonProgress, type LessonProgress } from '../../src/core/curriculum/lesson-progress';
import { conceptSkillKey, type Skill } from '../../src/core/learning';

const AT = '2026-12-22T10:00:00.000Z';
const context: RunContext = { profileId: 'p1', localDate: '2026-12-22', attempt: 0, mode: '2d' };
const lessonOf = (day: number) => LESSONS.find((l) => l.day === day)!;
const stepOf = (id: string) => {
  const lesson = LESSONS.find((l) => l.steps.some((s) => s.id === id))!;
  return { lesson, step: lesson.steps.find((s) => s.id === id)! };
};

/** A learner's saved progress, changed the way both clients change it. */
class Learner {
  readonly progress: Record<string, LessonProgress> = {};
  met = () => metConcepts((id) => this.progress[id]);
  plan = (lesson: Lesson, step: LessonStep) => planStep(lesson, step, context, this.met());
  finish(lesson: Lesson, step: LessonStep, plan: StepPlan, at = AT): void {
    let p = this.progress[lesson.id] ?? emptyLessonProgress(lesson.id);
    if (plan.introduction) {
      const { conceptIds, introduces } = plan.introduction;
      const early = earlyIntroductions(step, conceptIds.flatMap((conceptId) => introduces.map((skill) => ({ conceptId, skill }))));
      if (early.length > 0) p = addIntroduced(p, early, at);
    }
    p = completeStep(lesson, p, step.id, at);
    if (plan.run.kind === 'writing' && plan.run.config.guided) {
      p = addIntroduced(p, earlyIntroductions(step, plan.run.characters.map(({ conceptId }) => ({ conceptId, skill: 'writing' as const }))), at);
    }
    this.progress[lesson.id] = p;
  }
  play(lesson: Lesson, step: LessonStep, at = AT): StepPlan {
    const plan = this.plan(lesson, step);
    this.finish(lesson, step, plan, at);
    return plan;
  }
}

/** The run can start, and asks and offers only words met before it or in its introduction. */
function expectOnlyKnownWords(met: ReadonlySet<string>, step: LessonStep, { introduction, run }: StepPlan): void {
  const shown = new Set(introduction?.conceptIds ?? []);
  const isKnown = (conceptId: string, skill: Skill) =>
    met.has(conceptSkillKey({ conceptId, skill })) || (shown.has(conceptId) && introduction!.introduces.includes(skill));
  if (run.kind === 'selection') {
    const { skill } = SELECTION_RULES[run.config.activityId];
    const generated = generateSelectionQuestions(run.config, conceptFacts());
    if (!generated.ok) throw new Error(`${step.id}: ${generated.reason}`);
    for (const q of [...generated.questions, ...(generated.demo ? [generated.demo] : [])]) {
      expect(q.options.length, step.id).toBeGreaterThanOrEqual(2);
      if (run.config.activityId === 'tone-master') {
        // Its options are tones. The word is one the learner can hear, and its tones have been shown.
        expect(isKnown(q.targetConceptId, 'listening'), `${step.id} asks ${q.targetConceptId}`).toBe(true);
        const seen = [...[...met].filter((key) => key.endsWith('#tone')).map((key) => key.slice(0, -5)), ...(introduction?.introduces.includes('tone') ? shown : [])];
        const tonesSeen = new Set(seen.flatMap((id) => contentRegistry.exercise(id).tones ?? []));
        for (const tone of [1, 2, 3, 4] as const) expect(tonesSeen, `${step.id} tone ${tone}`).toContain(tone);
        continue;
      }
      for (const id of q.options) expect(isKnown(id, skill), `${step.id} offers ${id}`).toBe(true);
    }
  } else if (run.kind === 'market') {
    const generated = generateMarket(run.config, conceptFacts());
    if (!generated.ok) throw new Error(`${step.id}: ${generated.reason}`);
    expect(generated.questions.length, step.id).toBeGreaterThanOrEqual(MIN_REVIEW_WORDS);
    for (const { order, stall } of generated.questions) {
      const words = [...stall, ...order.lines.flatMap((l) => [l.noun, l.number, l.measure])].filter((id) => id !== undefined);
      for (const id of words) expect(isKnown(id, 'listening'), `${step.id} uses ${id}`).toBe(true);
    }
  } else if (run.kind === 'memory') {
    expect(generateMemoryRounds(run.config, conceptFacts()).ok, step.id).toBe(true);
    for (const id of run.config.conceptIds) expect(isKnown(id, 'visual-recall'), `${step.id} places ${id}`).toBe(true);
  } else if (run.kind === 'writing' && !run.config.guided) {
    for (const { conceptId } of run.characters) expect(met.has(conceptSkillKey({ conceptId, skill: 'writing' })), `${step.id} asks to write ${conceptId}`).toBe(true);
  }
}

describe('open lesson order (ADR 0020)', () => {
  it('in lesson order, every step is exactly the authored one, with only the tones it introduces shown first', () => {
    const learner = new Learner();
    for (const lesson of LESSONS) {
      for (const step of lesson.steps) {
        const plan = learner.play(lesson, step);
        const shown = step.activityId === 'tone-master' ? step.introduces.map((r) => r.conceptId) : [];
        expect(plan.introduction && { conceptIds: plan.introduction.conceptIds, introduces: plan.introduction.introduces }, step.id).toEqual(
          shown.length > 0 ? { conceptIds: shown, introduces: ['tone'] } : null,
        );
        expect(plan.run, step.id).toEqual(planRun(lesson, step, context));
      }
      expect(learner.progress[lesson.id].introduced, lesson.id).toBeUndefined();
    }
  });

  it.each(LESSONS.map((l) => l.day))('a new learner can start at Day %i and is asked only about words they were shown', (day) => {
    const learner = new Learner();
    const lesson = lessonOf(day);
    for (const step of lesson.steps) {
      const met = learner.met();
      const plan = learner.play(lesson, step);
      expectOnlyKnownWords(met, step, plan);
      expect(plan.introduction?.conceptIds.length ?? 0, step.id).toBeLessThanOrEqual(MAX_NEW_BEFORE_STEP + 1);
    }
    expect(learner.progress[lesson.id].completedAt).toBe(AT);
    // Skipping ahead completes nothing else.
    expect(Object.keys(learner.progress)).toEqual([lesson.id]);
  });

  it('any single step can be opened first, and lessons can be played backwards', () => {
    for (const lesson of LESSONS) for (const step of lesson.steps) expectOnlyKnownWords(new Set(), step, new Learner().plan(lesson, step));
    const backwards = new Learner();
    for (const lesson of [...LESSONS].reverse()) {
      for (const step of lesson.steps) {
        const met = backwards.met();
        expectOnlyKnownWords(met, step, backwards.play(lesson, step));
      }
    }
  });

  it('introduces unmet words once, then not again', () => {
    const learner = new Learner();
    const { lesson, step } = stepOf('d2-memory');
    const first = learner.play(lesson, step);
    expect(first.introduction).toMatchObject({ conceptIds: ['vocab.apple', 'vocab.book', 'vocab.cat', 'vocab.dog'], introduces: ['listening', 'reading', 'visual-recall'] });
    expect(learner.plan(lesson, step).introduction).toBeNull();
  });

  it('a review asks only known words when there are enough, and asks fewer questions', () => {
    const learner = new Learner();
    const day1 = lessonOf(1);
    for (const step of day1.steps) learner.play(day1, step);
    const { lesson, step } = stepOf('d8-objects');
    const { introduction, run } = learner.plan(lesson, step);
    expect(introduction).toBeNull();
    expect(run).toMatchObject({ kind: 'selection', config: { targetConceptIds: ['vocab.apple', 'vocab.water', 'vocab.book'], questionCount: 3 } });
  });

  it('a writing review asks for characters already traced, or traces some first', () => {
    const learner = new Learner();
    const { lesson, step } = stepOf('d8-write');
    const first = learner.plan(lesson, step).run;
    expect(first).toMatchObject({ kind: 'writing', config: { guided: true, introduces: ['writing'] } });
    learner.play(stepOf('d3-write').lesson, stepOf('d3-write').step);
    const second = learner.plan(lesson, step).run;
    expect(second.kind === 'writing' && [second.config.guided, second.characters.map((c) => c.conceptId)]).toEqual([false, ['vocab.ten']]);
  });
});

describe('Home and Progress', () => {
  const progressOf = (records: Record<number, Partial<LessonProgress>>) => (id: string) => {
    const lesson = LESSONS.find((l) => l.id === id)!;
    return records[lesson.day] && { ...emptyLessonProgress(id), ...records[lesson.day] };
  };
  const all = (day: number) => lessonOf(day).steps.map((s) => s.id);

  it('resumes the lesson used last, not the earliest unfinished one', () => {
    expect(nextLesson(LESSONS, () => undefined)).toMatchObject({ lesson: { day: 1 }, status: 'not-started' });
    const records = {
      1: { completedStepIds: ['d1-greeting'], updatedAt: '2026-12-20T10:00:00.000Z' },
      5: { completedStepIds: ['d5-learn-a'], updatedAt: '2026-12-22T10:00:00.000Z' },
    };
    expect(nextLesson(LESSONS, progressOf(records))).toMatchObject({ lesson: { day: 5 }, status: 'in-progress' });
  });

  it('after a completed lesson offers the next unfinished one, then earlier ones that were skipped', () => {
    const done = (day: number, at: string) => ({ completedStepIds: all(day), completedAt: at, updatedAt: at });
    expect(nextLesson(LESSONS, progressOf({ 5: done(5, AT) }))).toMatchObject({ lesson: { day: 6 } });
    expect(nextLesson(LESSONS, progressOf({ 14: done(14, AT) }))).toMatchObject({ lesson: { id: 'lesson.family' } });
    expect(nextLesson(LESSONS, progressOf({ 15: done(15, AT) }))).toMatchObject({ lesson: { id: 'lesson.phrases-1' } });
    expect(nextLesson(LESSONS, progressOf({ 16: done(16, AT) }))).toMatchObject({ lesson: { day: 1 } });
    expect(nextLesson(LESSONS, progressOf(Object.fromEntries(LESSONS.map((l) => [l.day, done(l.day, AT)]))))).toBeNull();
  });

  it('Progress lists every lesson with its saved state', () => {
    const of = progressOf({ 5: { completedStepIds: ['d5-learn-a', 'd5-hunt-a'], updatedAt: AT } });
    expect(lessonSummaries(of).map((e) => e.lesson.day)).toEqual(LESSONS.map((l) => l.day));
    expect(startedLessons(of)).toMatchObject([{ lesson: { day: 5 }, status: 'in-progress', done: 2, total: 7 }]);
  });
});
