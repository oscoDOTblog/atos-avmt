import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import {
  createMemoryStore,
  DB_NAME,
  openLocalStore,
} from '../../src/shared/storage/local-store';
import {
  DEFAULT_SETTINGS,
  InvalidRecordError,
  loadOrCreateProfile,
  loadSettings,
  saveSettings,
} from '../../src/shared/storage/profile';

const deps = (iso: string, id = 'profile-1') => ({
  now: () => new Date(iso),
  uuid: () => id,
});

describe('local store', () => {
  it('persists profile and settings across reopen (IndexedDB)', async () => {
    const factory = new IDBFactory();
    const first = await openLocalStore(factory);
    expect(first.persistent).toBe(true);
    const created = await loadOrCreateProfile(first, deps('2026-12-01T10:00:00Z'));
    await saveSettings(first, { masterVolume: 0.35, pinyin: false });
    first.close();

    const second = await openLocalStore(factory);
    const again = await loadOrCreateProfile(
      second,
      deps('2026-12-02T10:00:00Z', 'other-id'),
    );
    expect(again.id).toBe(created.id);
    expect(again.createdAt).toBe('2026-12-01T10:00:00.000Z');
    expect(again.updatedAt).toBe('2026-12-02T10:00:00.000Z');
    expect(await loadSettings(second)).toEqual({ masterVolume: 0.35, pinyin: false });
    second.close();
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
  });

  it('refuses to save out-of-range settings', async () => {
    await expect(
      saveSettings(createMemoryStore(), { masterVolume: -1, pinyin: true }),
    ).rejects.toBeInstanceOf(RangeError);
  });

  it('uses the documented database name', () => {
    expect(DB_NAME).toBe('avmt-local');
  });
});
