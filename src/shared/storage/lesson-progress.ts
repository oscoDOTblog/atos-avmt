// Per-lesson checkpoints (docs/ARCHITECTURE.md §4.1 `lessonProgress`, ADR 0013).
// The rules live in core; this validates and stores the records.

import type { LessonProgress } from '../../core/curriculum/lesson-progress.js';
import { emptyLessonProgress } from '../../core/curriculum/lesson-progress.js';
import type { LocalStore } from './local-store.js';
import { InvalidRecordError, isIsoDate, isRecord } from './records.js';

const isStepId = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

export function isLessonProgress(value: unknown): value is LessonProgress {
  return (
    isRecord(value) &&
    isStepId(value.lessonId) &&
    Array.isArray(value.completedStepIds) &&
    value.completedStepIds.every(isStepId) &&
    new Set(value.completedStepIds).size === value.completedStepIds.length &&
    (value.completedAt === null || isIsoDate(value.completedAt)) &&
    (value.updatedAt === null || isIsoDate(value.updatedAt)) &&
    // Added by ADR 0020; older records do not have it.
    (value.introduced === undefined || (Array.isArray(value.introduced) && value.introduced.every(isStepId)))
  );
}

const copy = (record: LessonProgress): LessonProgress => ({
  ...record,
  completedStepIds: [...record.completedStepIds],
  ...(record.introduced ? { introduced: [...record.introduced] } : {}),
});

/** Loads the given lessons' checkpoints; a lesson never started gets an empty one. */
export async function loadLessonProgress(store: LocalStore, lessonIds: readonly string[]): Promise<Record<string, LessonProgress>> {
  const progress: Record<string, LessonProgress> = {};
  for (const id of lessonIds) {
    const stored = await store.get<unknown>('lessonProgress', id);
    if (stored === undefined) progress[id] = emptyLessonProgress(id);
    else if (isLessonProgress(stored) && stored.lessonId === id) progress[id] = copy(stored);
    else throw new InvalidRecordError(`lessonProgress/${id}`);
  }
  return progress;
}

export async function saveLessonProgress(store: LocalStore, record: LessonProgress): Promise<void> {
  if (!isLessonProgress(record)) throw new RangeError('Invalid lesson progress record');
  await store.put('lessonProgress', record.lessonId, copy(record));
}
