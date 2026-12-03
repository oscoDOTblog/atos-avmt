// Controls-tutorial progression shared by both clients (docs/V1_IMPLEMENTATION.md
// §2.1 step 5). Pure: callers pass the current time. Steps are mode-specific;
// the stored record only keeps the status and current step index.

import type { OnboardingRecord } from '../shared/storage/onboarding.js';

/** 2D: select, move (drag or tap-then-tap), draw a stroke. */
export const WEB_TUTORIAL_STEPS = ['select', 'move', 'draw'] as const;
/** AR: select, grab and release onto a target, reposition, return to menu. */
export const AR_TUTORIAL_STEPS = ['select', 'grab', 'reposition', 'menu'] as const;

export function startTutorial(now: Date): OnboardingRecord {
  return { status: 'in-progress', step: 0, updatedAt: now.toISOString() };
}

/** Resume an unfinished tutorial; restart a finished or skipped one. */
export function resumeOrStart(record: OnboardingRecord, stepCount: number, now: Date): OnboardingRecord {
  if (record.status === 'in-progress' && record.step < stepCount) return record;
  return startTutorial(now);
}

/** Marks `step` done. Ignores stale or out-of-order completions. */
export function completeStep(
  record: OnboardingRecord,
  step: number,
  stepCount: number,
  now: Date,
): OnboardingRecord {
  if (record.status !== 'in-progress' || step !== record.step) return record;
  const next = step + 1;
  return {
    status: next >= stepCount ? 'completed' : 'in-progress',
    step: Math.min(next, stepCount),
    updatedAt: now.toISOString(),
  };
}

/** Skipping keeps the reached step; it never counts as completed. */
export function skipTutorial(record: OnboardingRecord, now: Date): OnboardingRecord {
  if (record.status === 'completed') return record;
  return { status: 'skipped', step: record.step, updatedAt: now.toISOString() };
}
