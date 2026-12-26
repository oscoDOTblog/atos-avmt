import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import { backupText, readBackup } from '../../src/app/backup';
import { conceptFacts, contentRegistry, findStep, focusPlan, LESSONS, metConcepts, planStep } from '../../src/app/lesson-runs';
import { LocalData } from '../../src/app/local-data';
import { practicePicks } from '../../src/app/practice-picks';
import type { ActivityResult, Evidence } from '../../src/core/activities/contract';
import { generateSelectionQuestions } from '../../src/core/activities/selection';
import { answerTotals, type SavedRun, savedRun, skillsToReview } from '../../src/core/curriculum/history';
import { emptyLessonProgress } from '../../src/core/curriculum/lesson-progress';
import { createMemoryStore, DB_NAME, type LocalStore, openLocalStore } from '../../src/shared/storage/local-store';

const DATE = '2026-12-26';
let minute = 0;
const answer = (conceptId: string, correct: boolean, extra: Partial<Evidence> = {}): Evidence => ({
  eventId: 'e', questionId: `q-${conceptId}-${minute++}`, conceptId, skill: 'listening', correct, assisted: false, hints: [], firstAttempt: true, responseMs: 900, inputKind: 'touch', ...extra,
});
const result = (runId: string, evidence: Evidence[], extra: Partial<ActivityResult> = {}): ActivityResult => ({
  runId, activityId: 'sound-hunt', activityVersion: 1, mode: '2d', purpose: 'practice', status: 'completed', evidence, introduced: [], skippedQuestionIds: [], activeMs: 5000,
  score: { correct: evidence.filter((e) => e.correct).length, answered: evidence.length }, ...extra,
});
const run = (evidence: Evidence[], extra: Partial<SavedRun> = {}): SavedRun =>
  ({ ...savedRun(result(`p:s:${DATE}:${minute}`, evidence), { stepId: 's', localDate: DATE, finishedAt: new Date(Date.UTC(2026, 11, 26, 9, minute++)).toISOString() })!, ...extra });
const persistent = () => ({ ...createMemoryStore(), persistent: true });
const open = async (store: LocalStore, id = 'one') => {
  const data = new LocalData({ openStore: async () => store, now: () => new Date('2026-12-26T10:00:00Z'), uuid: () => id, lessonIds: LESSONS.map((l) => l.id) });
  await data.init();
  return data;
};

describe('what to review', () => {
  const ids = (runs: SavedRun[]) => skillsToReview(runs).map((r) => `${r.conceptId}#${r.skill}`);

  it('is what was missed without help and not right twice in a row since, latest mistake first', () => {
    expect(ids([run([answer('cat', false), answer('dog', false), answer('tea', true)])])).toEqual(['dog#listening', 'cat#listening']);
    expect(ids([run([answer('cat', false), answer('cat', true)])])).toEqual(['cat#listening']);
    expect(ids([run([answer('cat', false)]), run([answer('cat', true), answer('cat', true)])])).toEqual([]);
    expect(ids([run([answer('cat', false), answer('cat', true), answer('cat', false), answer('cat', true)])])).toEqual(['cat#listening']);
  });

  it('keeps skills apart, and ignores answers with help and memory games', () => {
    expect(ids([run([answer('cat', false, { skill: 'reading' }), answer('cat', true), answer('cat', true)])])).toEqual(['cat#reading']);
    expect(ids([run([answer('cat', false, { assisted: true }), answer('dog', false, { skill: 'visual-recall' })])])).toEqual([]);
    expect(ids([run([answer('cat', false), answer('cat', true, { assisted: true }), answer('cat', true, { assisted: true })])])).toEqual(['cat#listening']);
  });

  it('goes by when runs finished, not by the order they were stored in', () => {
    const missed = run([answer('cat', false)]);
    const recovered = run([answer('cat', true), answer('cat', true)]);
    expect(ids([recovered, missed])).toEqual([]);
  });

  it('counts days and answers as they are', () => {
    expect(answerTotals([run([answer('cat', true), answer('dog', false), answer('tea', true, { assisted: true })]), run([answer('cat', true)], { localDate: '2026-12-27' })]))
      .toEqual({ days: 2, answered: 4, correct: 2 });
  });
});

describe('saving runs', () => {
  it('keeps every answer across a restart, saves a run once, and gives the next run its own ID', async () => {
    const store = persistent();
    const first = await open(store);
    const attempt = first.beginRun('d1-sound-hunt', DATE);
    expect(attempt).toBe(0);
    const outcome = result(`one:d1-sound-hunt:${DATE}:0`, [answer('vocab.apple', false), answer('vocab.book', true)]);
    expect(await first.recordRun('d1-sound-hunt', DATE, outcome)).toBe(true);
    expect(await first.recordRun('d1-sound-hunt', DATE, outcome)).toBe(true);
    expect(first.snapshot.history).toHaveLength(1);

    const again = await open(store);
    expect(again.snapshot.history).toEqual(first.snapshot.history);
    expect(again.snapshot.history[0]).toMatchObject({ stepId: 'd1-sound-hunt', localDate: DATE, score: { correct: 1, answered: 2 } });
    // The same step on the same day, after a reload: a new run, not an overwrite.
    expect(again.beginRun('d1-sound-hunt', DATE)).toBe(1);
    expect(again.beginRun('d1-sound-hunt', DATE)).toBe(2);
    expect(again.beginRun('d1-sound-hunt', '2026-12-27')).toBe(0);
  });

  it('keeps the answers of an abandoned run, and nothing of a run without answers', async () => {
    const data = await open(persistent());
    await data.recordRun('s', DATE, result('a', [answer('vocab.apple', true)], { status: 'abandoned', score: undefined }));
    await data.recordRun('s', DATE, result('b', [], { status: 'abandoned', score: undefined }));
    expect(data.snapshot.history.map((r) => [r.runId, r.status])).toEqual([['a', 'abandoned']]);
  });

  it('keeps answers in memory and says so when they cannot be written', async () => {
    const store = persistent();
    const data = await open(store);
    vi.spyOn(store, 'putMany').mockRejectedValueOnce(new Error('quota'));
    expect(await data.recordRun('s', DATE, result('a', [answer('vocab.apple', true)]))).toBe(false);
    expect(data.snapshot).toMatchObject({ saveFailed: true, history: [{ runId: 'a' }] });
  });

  it('leaves a damaged record alone until learning progress is reset, which clears all answers', async () => {
    const store = persistent();
    await store.put('sessions', 'x', { runId: 'x', answers: 'none' });
    const data = await open(store);
    expect(data.snapshot).toMatchObject({ status: 'invalid', invalid: ['sessions'], history: [] });
    expect(await data.recordRun('s', DATE, result('a', [answer('vocab.apple', true)]))).toBe(false);
    expect(await store.getAll('sessions')).toHaveLength(1);
    expect(await data.resetProgress()).toBe(true);
    expect(data.snapshot).toMatchObject({ status: 'saved', invalid: [], history: [] });
    expect(await store.getAll('sessions')).toEqual([]);
  });

  it('upgrades the database of an existing learner without touching their progress', async () => {
    const factory = new IDBFactory();
    const progress = { lessonId: LESSONS[0].id, completedStepIds: ['d1-objects'], completedAt: null, updatedAt: '2026-12-24T09:00:00.000Z' };
    const profile = { id: 'existing', createdAt: '2026-12-01T09:00:00.000Z', updatedAt: '2026-12-01T09:00:00.000Z', schemaVersion: 1 };
    await new Promise<void>((resolve, reject) => {
      const request = factory.open(DB_NAME, 3);
      request.onupgradeneeded = () => {
        for (const name of ['profile', 'settings', 'onboarding', 'lessonProgress']) request.result.createObjectStore(name);
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const tx = request.result.transaction(['profile', 'lessonProgress'], 'readwrite');
        tx.objectStore('profile').put(profile, 'local-player');
        tx.objectStore('lessonProgress').put(progress, progress.lessonId);
        tx.oncomplete = () => {
          request.result.close();
          resolve();
        };
      };
    });
    const store = await openLocalStore(factory);
    const data = await open(store);
    expect(data.snapshot).toMatchObject({ status: 'saved', profile: { id: 'existing' }, history: [] });
    expect(data.lessonProgress(LESSONS[0].id).completedStepIds).toEqual(['d1-objects']);
    await data.recordRun('s', DATE, result('a', [answer('vocab.apple', true)]));
    store.close();
    const later = await open(await openLocalStore(factory));
    expect(later.snapshot.history.map((r) => r.runId)).toEqual(['a']);
  });
});

describe('answers in backups', () => {
  it('are saved and restored, replacing the answers on the device', async () => {
    const original = await open(persistent());
    await original.recordRun('s', DATE, result('a', [answer('vocab.apple', false)]));
    const text = backupText(original.snapshot, new Date());
    expect(readBackup(text).answers).toBe(1);
    const store = persistent();
    const target = await open(store, 'two');
    await target.recordRun('s', DATE, result('b', [answer('vocab.book', true)]));
    expect(await target.restoreBackup(text)).toBe(true);
    expect((await open(store)).snapshot.history).toEqual(original.snapshot.history);
  });

  it('may be missing from a first-format backup, which restores with none', async () => {
    const file = JSON.parse(backupText((await open(persistent())).snapshot, new Date()));
    delete file.history;
    const old = JSON.stringify({ ...file, format: 'avmt-local/1', database: 3 });
    const target = await open(persistent(), 'two');
    await target.recordRun('s', DATE, result('b', [answer('vocab.book', true)]));
    expect(await target.restoreBackup(old)).toBe(true);
    expect(target.snapshot.history).toEqual([]);
    // The current format always has them, each run once and whole.
    const [one] = [run([answer('cat', true)])];
    for (const history of [undefined, [{ runId: 'x' }], [one, one], [{ ...one, answers: [{ ...one.answers[0], skill: 'guessing' }] }]]) {
      expect(() => readBackup(JSON.stringify({ ...file, history }))).toThrow(RangeError);
    }
  });

  it('fit in the size limit after years of practice', async () => {
    const data = await open(persistent());
    const twelve = Array.from({ length: 12 }, (_, i) => answer('vocab.apple', i % 3 > 0, { hints: ['visual', 'pinyin'] }));
    const history = Array.from({ length: 10_000 }, (_, i) => run(twelve, { runId: `${'p'.repeat(36)}:d11-conflict:${DATE}:${i}` }));
    expect(readBackup(backupText({ ...data.snapshot, history }, new Date())).answers).toBe(120_000);
  });
});

describe("today's review", () => {
  const context = { mode: '2d' as const, localDate: DATE, profileId: 'one' };
  const all = Object.fromEntries(LESSONS.map((l) => [l.id, { ...emptyLessonProgress(l.id), completedStepIds: l.steps.map((s) => s.id) }]));

  it('puts the steps that ask what was missed first, and says which words', () => {
    const picks = practicePicks(all, context, [{ conceptId: 'vocab.cat', skill: 'listening' }]);
    expect(picks).toHaveLength(3);
    expect(picks[0].focus).toEqual(['vocab.cat']);
    expect(picks[0].step.practices).toContainEqual({ conceptId: 'vocab.cat', skill: 'listening' });
  });

  it('is unchanged with nothing to review, or with words the course no longer has', () => {
    const ids = (picks: ReturnType<typeof practicePicks>) => picks.map((p) => p.step.id);
    expect(ids(practicePicks(all, context, [{ conceptId: 'vocab.gone', skill: 'reading' }]))).toEqual(ids(practicePicks(all, context)));
  });

  it('really asks every word it names, in every choice step of the course', () => {
    const met = metConcepts((id) => all[id]);
    let checked = 0;
    for (const lesson of LESSONS) for (const step of lesson.steps) {
      const plan = planStep(lesson, step, { ...context, attempt: 3 }, met);
      if (plan.run.kind !== 'selection') continue;
      const targets = plan.run.config.targetConceptIds!.filter((id) => !contentRegistry.phrases.get(id)?.reply);
      for (const focus of [[targets[0]], targets.slice(-3)]) {
        const focused = focusPlan(plan, focus);
        if (focused.run.kind !== 'selection') throw new Error('kind');
        const made = generateSelectionQuestions(focused.run.config, conceptFacts());
        if (!made.ok) throw new Error(`${step.id}: ${made.reason}`);
        const asked = made.questions.map((q) => q.targetConceptId);
        for (const id of focus) expect(asked, step.id).toContain(id);
        expect(made.questions).toHaveLength(plan.run.config.questionCount);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(20);
    expect(findStep('lesson.foundations-01', 'd1-sound-hunt')).toBeTruthy();
  });
});
