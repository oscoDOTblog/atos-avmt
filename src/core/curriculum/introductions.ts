// What a learner has been introduced to before each lesson step
// (docs/CONTENT_GUIDE.md §2.1, §4.2): everything introduced by the lesson's
// transitive prerequisites plus earlier steps of the same lesson. That is the
// authored plan, used by the content validator and as the upper limit of what a
// step may use. Lessons are open in any order (ADR 0020), so what one learner
// has actually met comes from their saved progress.
import { conceptSkillKey, type ConceptSkillRef } from '../learning.js';
import type { LessonProgress } from './lesson-progress.js';

export interface LessonOutline {
  id: string;
  day: number;
  prerequisiteLessonIds: readonly string[];
  steps: readonly { id: string; introduces: readonly ConceptSkillRef[] }[];
}

export const stepKey = (lessonId: string, stepId: string) => `${lessonId}/${stepId}`;

/** Map from `lessonId/stepId` to the concept-skill keys known before that step. */
export function knownBeforeSteps(lessons: readonly LessonOutline[]): Map<string, ReadonlySet<string>> {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  const knownAfter = new Map<string, Set<string>>();
  const before = new Map<string, ReadonlySet<string>>();
  // Prerequisites must be earlier days (the validator enforces it), so day
  // order visits every prerequisite first.
  for (const lesson of [...lessons].sort((a, b) => a.day - b.day)) {
    const known = new Set<string>();
    const visited = new Set<string>();
    const visit = (id: string) => {
      if (visited.has(id)) return;
      visited.add(id);
      for (const key of knownAfter.get(id) ?? []) known.add(key);
      for (const pre of byId.get(id)?.prerequisiteLessonIds ?? []) visit(pre);
    };
    lesson.prerequisiteLessonIds.forEach(visit);
    for (const step of lesson.steps) {
      before.set(stepKey(lesson.id, step.id), new Set(known));
      step.introduces.forEach((ref) => known.add(conceptSkillKey(ref)));
    }
    knownAfter.set(lesson.id, known);
  }
  return before;
}

/** The concept-skill keys this learner has been introduced to, in any lesson order. */
export function metByLearner(
  lessons: readonly LessonOutline[],
  progressOf: (lessonId: string) => Readonly<LessonProgress> | undefined,
): Set<string> {
  const met = new Set<string>();
  for (const lesson of lessons) {
    const progress = progressOf(lesson.id);
    if (!progress) continue;
    for (const step of lesson.steps) {
      if (progress.completedStepIds.includes(step.id)) step.introduces.forEach((ref) => met.add(conceptSkillKey(ref)));
    }
    progress.introduced?.forEach((key) => met.add(key));
  }
  return met;
}
