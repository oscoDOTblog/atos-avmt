// Daily suggestions reuse existing steps and require all authored skills. There
// are no inferred mastery or due dates until persistent answer history exists.
import { isPlayable, LESSONS, metConcepts, planStep, type RunContext } from './lesson-runs.js';
import type { LessonProgress } from '../core/curriculum/lesson-progress.js';
import { conceptSkillKey } from '../core/learning.js';
import { createRng, hashSeed, shuffle } from '../core/random.js';

export function practicePicks(progress: Readonly<Record<string, LessonProgress>>, context: Omit<RunContext, 'attempt'>) {
  const met = metConcepts((id) => progress[id]);
  const pool = LESSONS.flatMap((lesson) => lesson.steps
    .filter((step) => isPlayable(step, context.mode) && step.introduces.length === 0 && step.practices.length > 0
      && progress[lesson.id]?.completedStepIds.includes(step.id)
      && step.practices.every((ref) => met.has(conceptSkillKey(ref))))
    .map((step) => ({ lesson, step })));
  const rng = createRng(hashSeed('picks-v1', context.profileId, context.localDate, context.mode));
  const kinds = new Set<string>();
  const picks = [];
  for (const entry of shuffle(pool, rng)) {
    if (kinds.has(entry.step.activityId)) continue;
    // A choice step may still need an extra contrast word or tone example.
    const plan = planStep(entry.lesson, entry.step, { ...context, attempt: 0 }, met);
    if (plan.introduction || plan.run.kind === 'later') continue;
    kinds.add(entry.step.activityId);
    picks.push(entry);
    if (picks.length === 3) break;
  }
  return picks;
}
