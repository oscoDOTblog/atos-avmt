// Per-mode tutorial/onboarding status (docs/V1_IMPLEMENTATION.md §2.1 step 5,
// docs/ARCHITECTURE.md §4.1). 2D and AR are stored separately; skipped is not
// completed.

import type { LocalStore } from './local-store.js';
import { InvalidRecordError, isIsoDate, isRecord } from './records.js';

export const ONBOARDING_MODES = ['2d', 'ar'] as const;
export type OnboardingMode = (typeof ONBOARDING_MODES)[number];
export const ONBOARDING_STATUSES = [
  'not-started',
  'in-progress',
  'skipped',
  'completed',
] as const;
export type OnboardingStatus = (typeof ONBOARDING_STATUSES)[number];

export interface OnboardingRecord {
  status: OnboardingStatus;
  /** Index of the current (next unfinished) tutorial step. */
  step: number;
  updatedAt: string | null;
}

export type OnboardingState = Record<OnboardingMode, OnboardingRecord>;

export const NOT_STARTED: Readonly<OnboardingRecord> = Object.freeze({
  status: 'not-started',
  step: 0,
  updatedAt: null,
});

export function isOnboardingRecord(value: unknown): value is OnboardingRecord {
  return (
    isRecord(value) &&
    (ONBOARDING_STATUSES as readonly unknown[]).includes(value.status) &&
    Number.isInteger(value.step) &&
    (value.step as number) >= 0 &&
    (value.updatedAt === null || isIsoDate(value.updatedAt))
  );
}

export async function loadOnboarding(store: LocalStore): Promise<OnboardingState> {
  const state = {} as OnboardingState;
  for (const mode of ONBOARDING_MODES) {
    const stored = await store.get<unknown>('onboarding', mode);
    if (stored === undefined) state[mode] = { ...NOT_STARTED };
    else if (isOnboardingRecord(stored)) state[mode] = { ...stored };
    else throw new InvalidRecordError(`onboarding/${mode}`);
  }
  return state;
}

export async function saveOnboarding(
  store: LocalStore,
  mode: OnboardingMode,
  record: OnboardingRecord,
): Promise<void> {
  if (!isOnboardingRecord(record)) throw new RangeError('Invalid onboarding record');
  await store.put('onboarding', mode, { ...record });
}
