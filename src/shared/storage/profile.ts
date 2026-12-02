// M0 profile/settings persistence probe. Validates stored records and never
// overwrites a record it cannot read (docs/ARCHITECTURE.md §4.1).

import type { LocalStore } from './local-store.js';

export const PROFILE_SCHEMA_VERSION = 1;
const PROFILE_KEY = 'local-player';
const SHARED_SETTINGS_KEY = 'shared';

export interface Profile {
  id: string;
  createdAt: string;
  updatedAt: string;
  schemaVersion: number;
}

export interface SharedSettings {
  masterVolume: number;
  pinyin: boolean;
}

export const DEFAULT_SETTINGS: Readonly<SharedSettings> = {
  masterVolume: 0.8,
  pinyin: true,
};

export class InvalidRecordError extends Error {
  constructor(readonly store: string) {
    super(`Stored ${store} record is invalid; it was left untouched`);
  }
}

const isIsoDate = (value: unknown): value is string =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value));

export function isProfile(value: unknown): value is Profile {
  const v = value as Partial<Profile> | null;
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof v.id === 'string' &&
    v.id.length > 0 &&
    isIsoDate(v.createdAt) &&
    isIsoDate(v.updatedAt) &&
    v.schemaVersion === PROFILE_SCHEMA_VERSION
  );
}

export function isSharedSettings(value: unknown): value is SharedSettings {
  const v = value as Partial<SharedSettings> | null;
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof v.masterVolume === 'number' &&
    v.masterVolume >= 0 &&
    v.masterVolume <= 1 &&
    typeof v.pinyin === 'boolean'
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

export async function loadSettings(store: LocalStore): Promise<SharedSettings> {
  const stored = await store.get<unknown>('settings', SHARED_SETTINGS_KEY);
  if (stored === undefined) return { ...DEFAULT_SETTINGS };
  if (!isSharedSettings(stored)) throw new InvalidRecordError('settings');
  return { masterVolume: stored.masterVolume, pinyin: stored.pinyin };
}

export async function saveSettings(
  store: LocalStore,
  settings: SharedSettings,
): Promise<void> {
  if (!isSharedSettings(settings)) throw new RangeError('Invalid settings');
  await store.put('settings', SHARED_SETTINGS_KEY, { ...settings });
}
