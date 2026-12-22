// Lesson sequencing and checkpoints (M3, ADR 0013). A lesson is played as its
// steps in order. A step counts once its activity has been completed (score
// does not matter: completion and mastery are separate, CONTENT_GUIDE §3).
// The checkpoint is the set of completed steps, so a lesson interrupted
// anywhere resumes at its first unfinished step, in either mode.

export interface LessonProgress {
  lessonId: string;
  /** Completed step IDs, in the order they were first completed. */
  completedStepIds: string[];
  /** When every step was first complete; kept on replays. */
  completedAt: string | null;
  updatedAt: string | null;
  /**
   * Concept-skill keys the learner met in this lesson outside its own
   * introducing steps, because they opened it before earlier days (ADR 0020).
   */
  introduced?: string[];
}

export type LessonStatus = 'not-started' | 'in-progress' | 'completed';

/** What sequencing needs from a lesson. */
export interface LessonSteps {
  id: string;
  steps: readonly { id: string }[];
}

export const emptyLessonProgress = (lessonId: string): LessonProgress => ({
  lessonId,
  completedStepIds: [],
  completedAt: null,
  updatedAt: null,
});

/** Completed steps that the lesson still has (content can change between versions). */
export function completedSteps(lesson: LessonSteps, progress: LessonProgress): number {
  return lesson.steps.filter((s) => progress.completedStepIds.includes(s.id)).length;
}

export function lessonStatus(lesson: LessonSteps, progress: LessonProgress): LessonStatus {
  if (progress.completedAt !== null) return 'completed';
  return completedSteps(lesson, progress) > 0 ? 'in-progress' : 'not-started';
}

/**
 * The steps a lesson run plays, in lesson order: the unfinished ones, or
 * every step to replay a completed lesson.
 */
export function lessonQueue(lesson: LessonSteps, progress: LessonProgress): string[] {
  const all = lesson.steps.map((s) => s.id);
  if (lessonStatus(lesson, progress) === 'completed') return all;
  return all.filter((id) => !progress.completedStepIds.includes(id));
}

/**
 * Records a completed step. Returns the same object when nothing changes
 * (a step completed again), so a replay never rewrites the checkpoint.
 */
export function completeStep(lesson: LessonSteps, progress: LessonProgress, stepId: string, atIso: string): LessonProgress {
  if (progress.lessonId !== lesson.id) throw new RangeError(`progress for ${progress.lessonId}, not ${lesson.id}`);
  if (!lesson.steps.some((s) => s.id === stepId)) throw new RangeError(`no step ${stepId} in ${lesson.id}`);
  if (progress.completedStepIds.includes(stepId)) return progress;
  const completedStepIds = [...progress.completedStepIds, stepId];
  const done = lesson.steps.every((s) => completedStepIds.includes(s.id));
  return {
    ...progress,
    completedStepIds,
    completedAt: progress.completedAt ?? (done ? atIso : null),
    updatedAt: atIso,
  };
}

/** Adds concept-skills met before their own day. Returns the same object when none is new. */
export function addIntroduced(progress: LessonProgress, keys: readonly string[], atIso: string): LessonProgress {
  const before = progress.introduced ?? [];
  const added = [...new Set(keys)].filter((key) => !before.includes(key));
  return added.length === 0 ? progress : { ...progress, introduced: [...before, ...added], updatedAt: atIso };
}
