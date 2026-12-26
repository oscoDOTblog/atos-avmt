// Daily suggestions reuse completed steps and require all authored skills.
// Steps that ask what the learner got wrong come first (ADR 0032); there are no
// due dates or mastery stages yet.
import { focusPlan, isPlayable, LESSONS, metConcepts, planStep, type RunContext } from './lesson-runs.js';
import type { Lesson, LessonStep } from '../content/schema.js';
import type { LessonProgress } from '../core/curriculum/lesson-progress.js';
import { conceptSkillKey, type ConceptSkillRef } from '../core/learning.js';
import { createRng, hashSeed, shuffle } from '../core/random.js';

export interface PracticePick {
  lesson: Lesson;
  step: LessonStep;
  /** Concepts to review that this step is sure to ask, in the order of `review`. */
  focus: string[];
}

/** These choose their own words, so they promise none of the words to review. */
const OWN_CHOICE: readonly LessonStep['activityId'][] = ['mandarin-market', 'memory-chamber', 'number-order', 'whats-missing'];

export function practicePicks(
  progress: Readonly<Record<string, LessonProgress>>,
  context: Omit<RunContext, 'attempt'>,
  review: readonly ConceptSkillRef[] = [],
): PracticePick[] {
  const met = metConcepts((id) => progress[id]);
  const focusOf = (step: LessonStep): string[] => {
    if (OWN_CHOICE.includes(step.activityId)) return [];
    const practised = new Set(step.practices.map(conceptSkillKey));
    return review.filter((ref) => practised.has(conceptSkillKey(ref))).map((ref) => ref.conceptId);
  };
  const pool = LESSONS.flatMap((lesson) => lesson.steps
    .filter((step) => isPlayable(step, context.mode) && step.introduces.length === 0 && step.practices.length > 0
      && progress[lesson.id]?.completedStepIds.includes(step.id)
      && step.practices.every((ref) => met.has(conceptSkillKey(ref))))
    .map((step) => ({ lesson, step, focus: focusOf(step) })));
  const rng = createRng(hashSeed('picks-v1', context.profileId, context.localDate, context.mode));
  const kinds = new Set<string>();
  const picks: PracticePick[] = [];
  // The sort is stable: with nothing to review, the day's shuffle decides.
  for (const entry of shuffle(pool, rng).sort((a, b) => b.focus.length - a.focus.length)) {
    if (kinds.has(entry.step.activityId)) continue;
    // A choice step may still need an extra contrast word or tone example.
    const plan = focusPlan(planStep(entry.lesson, entry.step, { ...context, attempt: 0 }, met), entry.focus);
    if (plan.introduction || plan.run.kind === 'later') continue;
    kinds.add(entry.step.activityId);
    picks.push(entry);
    if (picks.length === 3) break;
  }
  return picks;
}
