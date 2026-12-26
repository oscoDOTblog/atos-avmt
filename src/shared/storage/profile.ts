// Local player profile (docs/ARCHITECTURE.md §4.1). Validates the stored record
// and never overwrites one it cannot read.

import type { LocalStore } from './local-store.js';
import { InvalidRecordError, isIsoDate, isRecord } from './records.js';

export { InvalidRecordError } from './records.js';

export const PROFILE_SCHEMA_VERSION = 1;
export const PROFILE_KEY = 'local-player';

export interface Profile {
  id: string;
  createdAt: string;
  updatedAt: string;
  schemaVersion: number;
}

export function isProfile(value: unknown): value is Profile {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    isIsoDate(value.createdAt) &&
    isIsoDate(value.updatedAt) &&
    value.schemaVersion === PROFILE_SCHEMA_VERSION
  );
}

export interface ProfileDeps {
  now: () => Date;
  uuid: () => string;
}

/** Loads the local profile, creating it on first launch and touching updatedAt. */
export async function loadOrCreateProfile(
  store: LocalStore,
  deps: ProfileDeps,
): Promise<Profile> {
  const stored = await store.get<unknown>('profile', PROFILE_KEY);
  const now = deps.now().toISOString();
  if (stored === undefined) {
    const profile: Profile = {
      id: deps.uuid(),
      createdAt: now,
      updatedAt: now,
      schemaVersion: PROFILE_SCHEMA_VERSION,
    };
    await store.put('profile', PROFILE_KEY, profile);
    return profile;
  }
  if (!isProfile(stored)) throw new InvalidRecordError('profile');
  const profile = { ...stored, updatedAt: now };
  await store.put('profile', PROFILE_KEY, profile);
  return profile;
}
