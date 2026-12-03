import { describe, expect, it } from 'vitest';
import { resolvePath, ROUTES } from '../../src/app/routes';
import {
  AR_TUTORIAL_STEPS,
  completeStep,
  resumeOrStart,
  skipTutorial,
  startTutorial,
  WEB_TUTORIAL_STEPS,
} from '../../src/app/tutorial';
import { NOT_STARTED } from '../../src/shared/storage/onboarding';

const t0 = new Date('2026-12-02T08:00:00Z');

describe('tutorial progression', () => {
  it('advances step by step to completed', () => {
    let record = startTutorial(t0);
    for (let i = 0; i < AR_TUTORIAL_STEPS.length; i++) {
      expect(record.status).toBe('in-progress');
      record = completeStep(record, i, AR_TUTORIAL_STEPS.length, t0);
    }
    expect(record).toMatchObject({ status: 'completed', step: AR_TUTORIAL_STEPS.length });
  });

  it('ignores stale or out-of-order step completions', () => {
    const record = startTutorial(t0);
    expect(completeStep(record, 1, 3, t0)).toBe(record);
    const done = completeStep(record, 0, 3, t0);
    expect(completeStep(done, 0, 3, t0)).toBe(done);
  });

  it('skipping is never completion and keeps the reached step', () => {
    const record = completeStep(startTutorial(t0), 0, WEB_TUTORIAL_STEPS.length, t0);
    const skipped = skipTutorial(record, t0);
    expect(skipped).toMatchObject({ status: 'skipped', step: 1 });
    const completed = { ...record, status: 'completed' as const };
    expect(skipTutorial(completed, t0)).toBe(completed);
  });

  it('resumes an unfinished tutorial and restarts otherwise', () => {
    const inProgress = completeStep(startTutorial(t0), 0, 3, t0);
    expect(resumeOrStart(inProgress, 3, t0)).toBe(inProgress);
    expect(resumeOrStart({ ...NOT_STARTED }, 3, t0).step).toBe(0);
    expect(resumeOrStart({ status: 'skipped', step: 2, updatedAt: null }, 3, t0)).toMatchObject({
      status: 'in-progress',
      step: 0,
    });
  });
});

describe('routes', () => {
  it('lists every V1 route with a Mandarin-first bilingual label', () => {
    expect(ROUTES.map((r) => r.path)).toEqual([
      '/',
      '/foundations',
      '/training',
      '/practice',
      '/writing',
      '/assessment',
      '/progress',
      '/settings',
      '/tutorial',
    ]);
    for (const route of ROUTES) {
      expect(route.label.zh).toMatch(/\p{Script=Han}/u);
      expect(route.label.en).toMatch(/^[A-Z]/);
    }
  });

  it('explains every locked route in both languages', () => {
    const locked = ROUTES.filter((r) => r.locked);
    expect(locked.map((r) => r.id)).toEqual(['foundations', 'training', 'practice', 'assessment']);
    for (const route of locked) {
      expect(route.locked!.zh).toMatch(/\p{Script=Han}/u);
      expect(route.locked!.en.length).toBeGreaterThan(10);
    }
  });

  it('resolves paths, tolerating a trailing slash', () => {
    expect(resolvePath('/')?.id).toBe('home');
    expect(resolvePath('/settings/')?.id).toBe('settings');
    expect(resolvePath('/nope')).toBeNull();
  });
});
