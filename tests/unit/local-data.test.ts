import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalData } from '../../src/app/local-data';
import { createMemoryStore, type LocalStore } from '../../src/shared/storage/local-store';
import { loadSettings } from '../../src/shared/storage/settings';

const make = (openStore: () => Promise<LocalStore>) =>
  new LocalData({
    openStore,
    now: () => new Date('2026-12-02T08:00:00Z'),
    uuid: () => 'uuid-1',
    saveDelayMs: 250,
  });

describe('LocalData', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('debounces settings saves and flushes them on demand', async () => {
    // fake-indexeddb schedules work on timers, so this uses the memory store.
    const store = createMemoryStore();
    const data = make(async () => store);
    await data.init();

    expect(data.updateSettings('shared', { masterVolume: 0.3 })).toBe(true);
    expect(data.updateSettings('shared', { masterVolume: 0.4 })).toBe(true);
    expect(data.snapshot.dirty).toBe(true);
    expect((await loadSettings(store)).shared.masterVolume).toBe(0.8);

    await data.flush();
    expect(data.snapshot.dirty).toBe(false);
    expect((await loadSettings(store)).shared.masterVolume).toBe(0.4);
  });

  it('writes after the debounce delay', async () => {
    const store = createMemoryStore();
    const data = make(async () => store);
    await data.init();
    data.updateSettings('ar', { scale: 1.125 });
    await vi.advanceTimersByTimeAsync(300);
    expect((await loadSettings(store)).ar.scale).toBe(1.125);
  });

  it('rejects invalid changes without touching state', async () => {
    const data = make(async () => createMemoryStore());
    await data.init();
    expect(data.updateSettings('shared', { masterVolume: 2 })).toBe(false);
    expect(data.updateSettings('ar', { heightOffset: 0.3 })).toBe(false);
    expect(data.snapshot.settings.shared.masterVolume).toBe(0.8);
    expect(data.snapshot.dirty).toBe(false);
  });

  it('saves a completed lesson step at once and loads it back', async () => {
    const store = createMemoryStore();
    const lesson = { id: 'lesson.foundations-01', steps: [{ id: 'a' }, { id: 'b' }] };
    const data = new LocalData({
      openStore: async () => store,
      now: () => new Date('2026-12-04T10:00:00Z'),
      uuid: () => 'uuid-1',
      lessonIds: [lesson.id],
    });
    await data.init();
    expect(data.lessonProgress(lesson.id).completedStepIds).toEqual([]);
    expect(await data.completeStep(lesson, 'a')).toBe(true);
    expect(await store.get('lessonProgress', lesson.id)).toMatchObject({ completedStepIds: ['a'], updatedAt: '2026-12-04T10:00:00.000Z' });
    // Completing it again does not rewrite the record.
    await store.put('lessonProgress', lesson.id, { lessonId: lesson.id, completedStepIds: ['a'], completedAt: null, updatedAt: '2026-12-04T09:00:00.000Z' });
    expect(await data.completeStep(lesson, 'a')).toBe(true);
    expect(await store.get('lessonProgress', lesson.id)).toMatchObject({ updatedAt: '2026-12-04T09:00:00.000Z' });

    const reopened = new LocalData({ openStore: async () => store, now: () => new Date(), uuid: () => 'uuid-1', lessonIds: [lesson.id] });
    await reopened.init();
    expect(reopened.lessonProgress(lesson.id).completedStepIds).toEqual(['a']);
  });

  it('keeps words introduced early (ADR 0020) through later steps and a reload', async () => {
    const store = createMemoryStore();
    const lesson = { id: 'lesson.foundations-05', steps: [{ id: 'a' }, { id: 'b' }] };
    const open = async () => {
      const data = new LocalData({ openStore: async () => store, now: () => new Date('2026-12-22T10:00:00Z'), uuid: () => 'u', lessonIds: [lesson.id] });
      await data.init();
      return data;
    };
    const data = await open();
    expect(await data.recordIntroduced(lesson.id, ['vocab.apple/listening'])).toBe(true);
    expect(await data.completeStep(lesson, 'a', ['vocab.apple/listening', 'vocab.one/writing'])).toBe(true);
    expect(await data.completeStep(lesson, 'b')).toBe(true);
    expect((await open()).lessonProgress(lesson.id)).toEqual({
      lessonId: lesson.id,
      completedStepIds: ['a', 'b'],
      completedAt: '2026-12-22T10:00:00.000Z',
      updatedAt: '2026-12-22T10:00:00.000Z',
      introduced: ['vocab.apple/listening', 'vocab.one/writing'],
    });
    await store.put('lessonProgress', lesson.id, { lessonId: lesson.id, completedStepIds: [], completedAt: null, updatedAt: null, introduced: [1] });
    expect((await open()).snapshot.invalid).toEqual(['lessonProgress']);
  });

  it('keeps lesson progress in memory, unsaved, when the stored checkpoint is invalid', async () => {
    const store = createMemoryStore();
    const lesson = { id: 'lesson.foundations-01', steps: [{ id: 'a' }] };
    await store.put('lessonProgress', lesson.id, { broken: true });
    const data = new LocalData({ openStore: async () => store, now: () => new Date('2026-12-04T10:00:00Z'), uuid: () => 'u', lessonIds: [lesson.id] });
    await data.init();
    expect(data.snapshot.invalid).toEqual(['lessonProgress']);
    expect(await data.completeStep(lesson, 'a')).toBe(false);
    expect(data.lessonProgress(lesson.id).completedAt).toBe('2026-12-04T10:00:00.000Z');
    expect(await store.get('lessonProgress', lesson.id)).toEqual({ broken: true });
  });

  it('reports a temporary session on the memory fallback', async () => {
    const data = make(async () => createMemoryStore());
    await data.init();
    expect(data.snapshot.status).toBe('temporary');
  });

  it('keeps invalid stored settings untouched until an explicit reset', async () => {
    const store = createMemoryStore();
    await store.put('settings', 'shared', { masterVolume: 9 });
    const data = make(async () => store);
    await data.init();
    expect(data.snapshot.status).toBe('invalid');
    expect(data.snapshot.invalid).toEqual(['settings']);
    expect(data.snapshot.profile?.id).toBe('uuid-1');

    data.updateSettings('shared', { timerPressure: true });
    await data.flush();
    expect(await store.get('settings', 'shared')).toEqual({ masterVolume: 9 });

    expect(await data.resetSettings()).toBe(true);
    expect(data.snapshot.status).toBe('temporary');
    expect((await loadSettings(store)).shared.masterVolume).toBe(0.8);
  });

  it('marks a failed save and keeps the change for retry', async () => {
    const store = createMemoryStore();
    let fail = true;
    const flaky: LocalStore = {
      ...store,
      putMany: async (writes) => {
        if (fail) throw new Error('quota');
        return store.putMany(writes);
      },
    };
    const data = make(async () => flaky);
    await data.init();
    data.updateSettings('shared', { timerPressure: true });
    expect(await data.flush()).toBe(false);
    expect(data.snapshot.saveFailed).toBe(true);
    expect(data.snapshot.dirty).toBe(true);
    fail = false;
    expect(await data.flush()).toBe(true);
    expect(data.snapshot.saveFailed).toBe(false);
    expect((await loadSettings(store)).shared.timerPressure).toBe(true);
  });

  it('saves onboarding immediately and separately per mode', async () => {
    const store = createMemoryStore();
    const data = make(async () => store);
    await data.init();
    await data.setOnboarding('ar', { status: 'completed', step: 4, updatedAt: '2026-12-02T08:00:00.000Z' });
    expect(await store.get('onboarding', 'ar')).toMatchObject({ status: 'completed' });
    expect(await store.get('onboarding', '2d')).toBeUndefined();
    expect(data.snapshot.onboarding['2d'].status).toBe('not-started');
  });

  it('reports an error status when storage cannot be opened at all', async () => {
    const data = make(async () => {
      throw new Error('boom');
    });
    await data.init();
    expect(data.snapshot.status).toBe('error');
    expect(data.updateSettings('shared', { timerPressure: true })).toBe(true);
    expect(await data.flush()).toBe(false);
  });
});
