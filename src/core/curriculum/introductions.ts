// What a learner has been introduced to before each lesson step
// (docs/CONTENT_GUIDE.md §2.1, §4.2): everything introduced by the lesson's
// transitive prerequisites plus earlier steps of the same lesson. Used by the
// content validator and to build activity eligibility until learner progress
// is persisted (M4).
import { conceptSkillKey, type ConceptSkillRef } from '../learning.js';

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
