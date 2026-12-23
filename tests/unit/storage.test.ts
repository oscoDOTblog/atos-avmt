import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import {
  createMemoryStore,
  DB_NAME,
  DB_VERSION,
  openLocalStore,
} from '../../src/shared/storage/local-store';
import {
  loadOnboarding,
  NOT_STARTED,
  saveOnboarding,
} from '../../src/shared/storage/onboarding';
import { loadLessonProgress, saveLessonProgress } from '../../src/shared/storage/lesson-progress';
import { InvalidRecordError, loadOrCreateProfile } from '../../src/shared/storage/profile';
import {
  DEFAULT_SETTINGS,
  defaultSettings,
  isHeightOffset,
  loadSettings,
  saveSettings,
  snapHeightOffset,
  stepScale,
} from '../../src/shared/storage/settings';

const deps = (iso: string, id = 'profile-1') => ({
  now: () => new Date(iso),
  uuid: () => id,
});

/** Creates a database exactly as the M0 (schema v1) build left it. */
function seedV1(factory: IDBFactory): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('profile');
      request.result.createObjectStore('settings');
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(['profile', 'settings'], 'readwrite');
      tx.objectStore('profile').put(
        {
          id: 'm0-profile',
          createdAt: '2026-12-01T09:00:00.000Z',
          updatedAt: '2026-12-01T09:00:00.000Z',
          schemaVersion: 1,
        },
        'local-player',
      );
      tx.objectStore('settings').put({ masterVolume: 0.35, pinyin: false }, 'shared');
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => reject(tx.error);
    };
  });
}

describe('local store', () => {
  it('uses the documented database name and schema version', () => {
    expect(DB_NAME).toBe('avmt-local');
    expect(DB_VERSION).toBe(3);
  });

  it('persists profile, settings and onboarding across reopen (IndexedDB)', async () => {
    const factory = new IDBFactory();
    const first = await openLocalStore(factory);
    expect(first.persistent).toBe(true);
    const created = await loadOrCreateProfile(first, deps('2026-12-01T10:00:00Z'));
    const settings = defaultSettings();
    settings.shared.masterVolume = 0.35;
    settings.ar.heightOffset = -0.05;
    await saveSettings(first, settings);
    await saveOnboarding(first, 'ar', { status: 'skipped', step: 2, updatedAt: '2026-12-01T10:01:00.000Z' });
    first.close();

    const second = await openLocalStore(factory);
    const again = await loadOrCreateProfile(second, deps('2026-12-02T10:00:00Z', 'other-id'));
    expect(again.id).toBe(created.id);
    expect(again.createdAt).toBe('2026-12-01T10:00:00.000Z');
    expect(again.updatedAt).toBe('2026-12-02T10:00:00.000Z');
    expect(await loadSettings(second)).toEqual(settings);
    const onboarding = await loadOnboarding(second);
    expect(onboarding.ar.status).toBe('skipped');
    expect(onboarding['2d']).toEqual(NOT_STARTED);
    second.close();
  });

  it('migrates a v1 database without losing the M0 profile or settings', async () => {
    const factory = new IDBFactory();
    await seedV1(factory);
    const store = await openLocalStore(factory);
    expect(store.persistent).toBe(true);
    const profile = await loadOrCreateProfile(store, deps('2026-12-03T00:00:00Z', 'new'));
    expect(profile.id).toBe('m0-profile');
    const settings = await loadSettings(store);
    // The retired M0/M1 pinyin toggle is dropped on load (ADR 0007).
    expect(settings.shared).toEqual({ ...DEFAULT_SETTINGS.shared, masterVolume: 0.35 });
    expect(settings.shared).not.toHaveProperty('pinyin');
    expect(settings.ar).toEqual(DEFAULT_SETTINGS.ar);
    expect((await loadOnboarding(store))['2d'].status).toBe('not-started');
    store.close();
  });

  it('migrates an M1 (v2) database to v3, keeping onboarding and adding lesson checkpoints', async () => {
    const factory = new IDBFactory();
    await new Promise<void>((resolve, reject) => {
      const request = factory.open(DB_NAME, 2);
      request.onupgradeneeded = () => {
        for (const name of ['profile', 'settings', 'onboarding']) request.result.createObjectStore(name);
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction(['onboarding'], 'readwrite');
        tx.objectStore('onboarding').put({ status: 'completed', step: 4, updatedAt: '2026-12-02T09:00:00.000Z' }, 'ar');
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
      };
    });
    const store = await openLocalStore(factory);
    expect((await loadOnboarding(store)).ar.status).toBe('completed');
    expect(await loadLessonProgress(store, ['lesson.foundations-01'])).toEqual({
      'lesson.foundations-01': { lessonId: 'lesson.foundations-01', completedStepIds: [], completedAt: null, updatedAt: null },
    });
    const record = { lessonId: 'lesson.foundations-01', completedStepIds: ['d1-objects'], completedAt: null, updatedAt: '2026-12-04T10:00:00.000Z' };
    await saveLessonProgress(store, record);
    store.close();
    const again = await openLocalStore(factory);
    expect((await loadLessonProgress(again, ['lesson.foundations-01']))['lesson.foundations-01']).toEqual(record);
    again.close();
  });

  it('rejects invalid lesson checkpoints without touching them', async () => {
    const store = createMemoryStore();
    const bad = { lessonId: 'lesson.foundations-01', completedStepIds: ['a', 'a'], completedAt: null, updatedAt: null };
    await store.put('lessonProgress', 'lesson.foundations-01', bad);
    await expect(loadLessonProgress(store, ['lesson.foundations-01'])).rejects.toBeInstanceOf(InvalidRecordError);
    expect(await store.get('lessonProgress', 'lesson.foundations-01')).toEqual(bad);
    // A record stored under another lesson's key is invalid too.
    await store.put('lessonProgress', 'lesson.foundations-02', { ...bad, completedStepIds: [] });
    await expect(loadLessonProgress(store, ['lesson.foundations-02'])).rejects.toBeInstanceOf(InvalidRecordError);
    await expect(saveLessonProgress(store, { ...bad, completedAt: 'never' })).rejects.toBeInstanceOf(RangeError);
  });

  it('writes several records atomically', async () => {
    const factory = new IDBFactory();
    const store = await openLocalStore(factory);
    await store.put('settings', 'shared', { masterVolume: 0.5 });
    // The second write fails (a function cannot be cloned), so the first must
    // not be applied either.
    await expect(
      store.putMany([
        { store: 'settings', key: 'shared', value: { masterVolume: 0.1 } },
        { store: 'onboarding', key: '2d', value: { bad: () => 1 } },
      ]),
    ).rejects.toBeTruthy();
    expect(await store.get('settings', 'shared')).toEqual({ masterVolume: 0.5 });
    expect(await store.get('onboarding', '2d')).toBeUndefined();
    store.close();
  });

  it('falls back to an explicit temporary store without IndexedDB', async () => {
    const store = await openLocalStore(undefined);
    expect(store.persistent).toBe(false);
    expect(await loadSettings(store)).toEqual(DEFAULT_SETTINGS);
  });

  it('falls back when opening IndexedDB fails', async () => {
    const broken = {
      open: () => {
        throw new Error('denied');
      },
    } as unknown as IDBFactory;
    const store = await openLocalStore(broken);
    expect(store.persistent).toBe(false);
  });

  it('clears only the given stores', async () => {
    const store = await openLocalStore(new IDBFactory());
    await store.put('settings', 'shared', { a: 1 });
    await store.put('lessonProgress', 'x', { b: 1 });
    await store.clear(['lessonProgress']);
    expect(await store.get('lessonProgress', 'x')).toBeUndefined();
    expect(await store.get('settings', 'shared')).toEqual({ a: 1 });
    store.close();
  });

  it('leaves invalid records untouched instead of resetting them', async () => {
    const store = createMemoryStore();
    const corrupt = { id: '', createdAt: 'nope', schemaVersion: 99 };
    await store.put('profile', 'local-player', corrupt);
    await expect(loadOrCreateProfile(store, deps('2026-12-01T00:00:00Z'))).rejects.toBeInstanceOf(
      InvalidRecordError,
    );
    expect(await store.get('profile', 'local-player')).toEqual(corrupt);

    await store.put('settings', 'shared', { masterVolume: 4, pinyin: 'yes' });
    await expect(loadSettings(store)).rejects.toBeInstanceOf(InvalidRecordError);
    await store.put('settings', 'shared', { masterVolume: 0.4 });
    await store.put('settings', 'ar', { scale: 3 });
    await expect(loadSettings(store)).rejects.toBeInstanceOf(InvalidRecordError);

    await store.put('onboarding', 'ar', { status: 'done', step: -1 });
    await expect(loadOnboarding(store)).rejects.toBeInstanceOf(InvalidRecordError);
  });

  it('refuses to save out-of-range settings or onboarding', async () => {
    const settings = defaultSettings();
    settings.shared.masterVolume = -1;
    await expect(saveSettings(createMemoryStore(), settings)).rejects.toBeInstanceOf(RangeError);
    const ar = defaultSettings();
    ar.ar.heightOffset = 0.013;
    await expect(saveSettings(createMemoryStore(), ar)).rejects.toBeInstanceOf(RangeError);
    await expect(
      saveOnboarding(createMemoryStore(), '2d', { status: 'completed', step: 1.5, updatedAt: null }),
    ).rejects.toBeInstanceOf(RangeError);
  });
});

describe('colour scheme and appearance (shared by both clients, ADR 0014)', () => {
  it('defaults to SAO, including for M1 records saved before the setting existed', async () => {
    expect(DEFAULT_SETTINGS.shared.colorScheme).toBe('sao');
    expect(DEFAULT_SETTINGS.shared.appearance).toBe('dark');
    const store = createMemoryStore();
    await store.put('settings', '2d', { penPreference: 'pen-only' });
    const loaded = await loadSettings(store);
    expect(loaded.web).toEqual({ penPreference: 'pen-only' });
    expect(loaded.shared).toMatchObject({ colorScheme: 'sao', appearance: 'dark' });
  });

  it('carries the choice of an older 2D record into the shared record', async () => {
    const store = createMemoryStore();
    await store.put('settings', '2d', { penPreference: 'auto', colorScheme: 'azure', appearance: 'light' });
    let loaded = await loadSettings(store);
    expect(loaded.shared).toMatchObject({ colorScheme: 'azure', appearance: 'light' });
    expect(loaded.web).toEqual({ penPreference: 'auto' });
    // A stored shared value wins over the old 2D one.
    await store.put('settings', 'shared', { ...DEFAULT_SETTINGS.shared, colorScheme: 'jade' });
    loaded = await loadSettings(store);
    expect(loaded.shared).toMatchObject({ colorScheme: 'jade', appearance: 'dark' });
    // An invalid old value is ignored rather than invalidating either record.
    const fresh = createMemoryStore();
    await fresh.put('settings', '2d', { penPreference: 'auto', colorScheme: 'neon', appearance: 'classic' });
    loaded = await loadSettings(fresh);
    expect(loaded.shared).toMatchObject({ colorScheme: 'sao', appearance: 'classic' });
  });

  it('round-trips a preset and rejects unknown schemes', async () => {
    const store = createMemoryStore();
    const settings = defaultSettings();
    settings.shared.colorScheme = 'jade';
    await saveSettings(store, { shared: settings.shared });
    expect((await loadSettings(store)).shared.colorScheme).toBe('jade');

    await store.put('settings', 'shared', { ...DEFAULT_SETTINGS.shared, colorScheme: 'neon' });
    await expect(loadSettings(store)).rejects.toBeInstanceOf(InvalidRecordError);
    await store.put('settings', 'shared', { ...DEFAULT_SETTINGS.shared, appearance: 'dim' });
    await expect(loadSettings(store)).rejects.toBeInstanceOf(InvalidRecordError);
    const bad = defaultSettings();
    (bad.shared as { colorScheme: string }).colorScheme = 'neon';
    await expect(saveSettings(createMemoryStore(), bad)).rejects.toBeInstanceOf(RangeError);
  });
});

describe('AR workstation preferences', () => {
  it('accepts height offsets on the 2.5 cm grid within ±20 cm', () => {
    expect(isHeightOffset(0.2)).toBe(true);
    expect(isHeightOffset(-0.075)).toBe(true);
    expect(isHeightOffset(0.225)).toBe(false);
    expect(isHeightOffset(0.01)).toBe(false);
    expect(snapHeightOffset(0.5)).toBeCloseTo(0.2);
    expect(snapHeightOffset(0.036)).toBeCloseTo(0.025);
    expect(isHeightOffset(snapHeightOffset(-0.0625))).toBe(true);
  });

  it('steps the scale through discrete values, clamped at the ends', () => {
    expect(stepScale(1, 1)).toBe(1.125);
    expect(stepScale(1.25, 1)).toBe(1.25);
    expect(stepScale(0.75, -1)).toBe(0.75);
    expect(stepScale(0.9, -1)).toBe(0.875);
  });
});
