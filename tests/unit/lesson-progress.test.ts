// Lesson sequencing and checkpoints (src/core/curriculum/lesson-progress.ts, ADR 0013).
import { describe, expect, it } from 'vitest';
import { LESSONS } from '../../src/app/lesson-runs';
import {
  completedSteps,
  completeStep,
  emptyLessonProgress,
  lessonQueue,
  lessonStatus,
  type LessonSteps,
} from '../../src/core/curriculum/lesson-progress';

const lesson: LessonSteps = { id: 'lesson.x', steps: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] };

describe('lesson progress', () => {
  it('plays every step in order, then counts the lesson completed once all are done', () => {
    let p = emptyLessonProgress('lesson.x');
    expect(lessonStatus(lesson, p)).toBe('not-started');
    expect(lessonQueue(lesson, p)).toEqual(['a', 'b', 'c']);
    p = completeStep(lesson, p, 'a', '2026-12-04T10:00:00.000Z');
    expect(lessonStatus(lesson, p)).toBe('in-progress');
    expect(lessonQueue(lesson, p)).toEqual(['b', 'c']);
    p = completeStep(lesson, p, 'b', '2026-12-04T10:05:00.000Z');
    expect(p.completedAt).toBeNull();
    p = completeStep(lesson, p, 'c', '2026-12-04T10:09:00.000Z');
    expect(p).toEqual({ lessonId: 'lesson.x', completedStepIds: ['a', 'b', 'c'], completedAt: '2026-12-04T10:09:00.000Z', updatedAt: '2026-12-04T10:09:00.000Z' });
    expect(lessonStatus(lesson, p)).toBe('completed');
  });

  it('resumes at the first unfinished step, whatever order steps were completed in', () => {
    let p = completeStep(lesson, emptyLessonProgress('lesson.x'), 'b', '2026-12-04T10:00:00.000Z');
    expect(lessonQueue(lesson, p)).toEqual(['a', 'c']);
    p = completeStep(lesson, p, 'a', '2026-12-04T10:01:00.000Z');
    expect(lessonQueue(lesson, p)).toEqual(['c']);
    expect(completedSteps(lesson, p)).toBe(2);
  });

  it('a step completed again changes nothing; a replayed lesson plays every step and stays completed', () => {
    let p = emptyLessonProgress('lesson.x');
    for (const id of ['a', 'b', 'c']) p = completeStep(lesson, p, id, '2026-12-04T10:00:00.000Z');
    expect(completeStep(lesson, p, 'b', '2026-12-05T08:00:00.000Z')).toBe(p);
    expect(lessonQueue(lesson, p)).toEqual(['a', 'b', 'c']);
  });

  it('ignores stored steps the lesson no longer has, and refuses unknown steps or lessons', () => {
    const stale = { lessonId: 'lesson.x', completedStepIds: ['old', 'a'], completedAt: null, updatedAt: null };
    expect(completedSteps(lesson, stale)).toBe(1);
    expect(lessonQueue(lesson, stale)).toEqual(['b', 'c']);
    expect(() => completeStep(lesson, stale, 'zzz', '2026-12-04T10:00:00.000Z')).toThrow(RangeError);
    expect(() => completeStep(lesson, emptyLessonProgress('lesson.y'), 'a', '2026-12-04T10:00:00.000Z')).toThrow(RangeError);
  });

  it('works on the real lessons: Day 1 runs its steps in authored order', () => {
    const day1 = LESSONS.find((l) => l.day === 1)!;
    expect(lessonQueue(day1, emptyLessonProgress(day1.id))).toEqual(day1.steps.map((s) => s.id));
  });
});
