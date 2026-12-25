import { describe, expect, it, vi } from 'vitest';
import { backupText, readBackup } from '../../src/app/backup';
import { LocalData } from '../../src/app/local-data';
import { LESSONS } from '../../src/app/lesson-runs';
import { practicePicks } from '../../src/app/practice-picks';
import { emptyLessonProgress } from '../../src/core/curriculum/lesson-progress';
import { createMemoryStore, type LocalStore } from '../../src/shared/storage/local-store';

const now = () => new Date('2026-12-24T10:00:00Z');
const init = async (store: LocalStore, id = 'one') => {
  const data = new LocalData({ openStore: async () => store, now, uuid: () => id, lessonIds: LESSONS.map((l) => l.id) });
  await data.init();
  return data;
};
const memory = () => ({ ...createMemoryStore(), persistent: true });
const [first, second] = LESSONS;

describe('local backups', () => {
  it('restores a complete snapshot and overwrites even lessons empty in the backup', async () => {
    const original = await init(memory());
    original.updateSettings('shared', { voiceVolume: 0.3 });
    await original.flush();
    await original.setOnboarding('ar', { status: 'completed', step: 4, updatedAt: now().toISOString() });
    await original.completeStep(first, 'd1-objects');
    await original.recordIntroduced(second.id, ['vocab.dog#reading']);
    const text = backupText(original.snapshot, now());
    expect(readBackup(text).steps).toBe(1);
    const store = memory();
    const target = await init(store, 'two');
    await target.completeStep(second, 'd2-objects');
    expect(await target.restoreBackup(text)).toBe(true);
    const reopened = await init(store);
    expect(reopened.snapshot.profile?.id).toBe('one');
    expect(reopened.snapshot.settings.shared.voiceVolume).toBe(0.3);
    expect(reopened.snapshot.onboarding.ar.status).toBe('completed');
    expect(reopened.lessonProgress(first.id).completedStepIds).toEqual(['d1-objects']);
    expect(reopened.lessonProgress(second.id)).toMatchObject({ completedStepIds: [], introduced: ['vocab.dog#reading'] });
  });

  it('rejects mismatched, invalid or partial backups before writing', async () => {
    const store = memory();
    const data = await init(store);
    const text = backupText(data.snapshot, now());
    const file = JSON.parse(text);
    const put = vi.spyOn(store, 'putMany');
    for (const update of [
      { format: 'other' }, { database: 99 }, { catalog: 'old' }, { lessons: {} }, { settings: {} }, { onboarding: {} },
      { profile: null }, { settings: { ...file.settings, web: { penPreference: 'bad' } } },
      ...[{ introduced: ['vocab.fake#reading'] }, { completedStepIds: ['d2-memory'] }, { completedStepIds: ['d1-write', 'd1-write'] }]
        .map((record) => ({ lessons: { ...file.lessons, [first.id]: { ...file.lessons[first.id], ...record } } })),
    ]) expect(await data.restoreBackup(JSON.stringify({ ...file, ...update }))).toBe(false);
    expect(await data.restoreBackup('{')).toBe(false);
    expect(put).not.toHaveBeenCalled();
  });

  it('keeps the active profile when the single transaction fails', async () => {
    const store = memory();
    const target = await init(store, 'two');
    const backup = backupText((await init(memory())).snapshot, now());
    const put = vi.spyOn(store, 'putMany').mockRejectedValueOnce(new Error('quota'));
    expect(await target.restoreBackup(backup)).toBe(false);
    expect(put).toHaveBeenCalledTimes(1);
    expect(target.snapshot.profile?.id).toBe('two');
    expect((await init(store)).snapshot.profile?.id).toBe('two');
  });
});

describe('daily review suggestions', () => {
  const context = { mode: '2d' as const, localDate: '2026-12-24', profileId: 'one' };
  it('requires both step completion and the relevant introductions', () => {
    const day = { ...emptyLessonProgress(first.id), completedStepIds: ['d1-sound-hunt'] };
    expect(practicePicks({}, context)).toEqual([]);
    expect(practicePicks({ [first.id]: day }, context)).toEqual([]);
    day.completedStepIds.push('d1-objects');
    expect(practicePicks({ [first.id]: day }, context).map((p) => p.step.id)).toEqual(['d1-sound-hunt']);
  });
  it('returns at most three different games and stays stable for the day', () => {
    const all = Object.fromEntries(LESSONS.map((lesson) =>
      [lesson.id, { ...emptyLessonProgress(lesson.id), completedStepIds: lesson.steps.map((s) => s.id) }]));
    const picks = practicePicks(all, context);
    expect(picks).toEqual(practicePicks(all, context));
    expect(picks).toHaveLength(3);
    expect(new Set(picks.map((p) => p.step.activityId)).size).toBe(3);
    expect(picks).not.toEqual(practicePicks(all, { ...context, localDate: '2026-12-25' }));
  });
});
