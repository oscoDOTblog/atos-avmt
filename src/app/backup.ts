// Portable snapshot of every record in database v3. A new store or catalog
// revision needs an explicit format decision before accepting older snapshots.
import type { LocalDataState } from './local-data.js';
import { LESSONS } from './lesson-runs.js';
import { AR_TUTORIAL_STEPS, WEB_TUTORIAL_STEPS } from './tutorial.js';
import { emptyLessonProgress, type LessonProgress } from '../core/curriculum/lesson-progress.js';
import { conceptSkillKey } from '../core/learning.js';
import { isLessonProgress } from '../shared/storage/lesson-progress.js';
import { DB_VERSION, type StoreWrite } from '../shared/storage/local-store.js';
import { isOnboardingRecord, ONBOARDING_MODES, type OnboardingState } from '../shared/storage/onboarding.js';
import { isProfile, type Profile, PROFILE_KEY } from '../shared/storage/profile.js';
import { isRecord, isIsoDate } from '../shared/storage/records.js';
import { isValidScope, parseScope, settingsWrites, type Settings } from '../shared/storage/settings.js';

const format = 'avmt-local/1';
// Force an explicit compatibility review whenever IndexedDB gains another store.
const database: 3 = DB_VERSION;
const catalog = LESSONS.map((l) => l.id + '@' + l.version).join(',');
const knownSkills = new Set(LESSONS.flatMap((l) => l.steps.flatMap((step) => [...step.introduces, ...step.practices].map(conceptSkillKey))));
export const MAX_BACKUP_BYTES = 1024 * 1024;

interface BackupData {
  profile: Profile;
  settings: Settings;
  onboarding: OnboardingState;
  lessons: Record<string, LessonProgress>;
}

function requireValid(valid: unknown): asserts valid {
  if (!valid) throw new RangeError('Incompatible AVMT backup');
}

/** Validate before preview and again before writing. Require every current checkpoint. */
export function readBackup(text: string) {
  requireValid(text.length <= MAX_BACKUP_BYTES);
  const file: unknown = JSON.parse(text);
  requireValid(isRecord(file) && file.format === format && file.database === database && file.catalog === catalog && isIsoDate(file.savedAt));
  const { profile, settings, onboarding, lessons } = file;
  requireValid(isProfile(profile) && isRecord(settings) && isRecord(onboarding) && isRecord(lessons));
  requireValid(isValidScope('shared', settings.shared) && isValidScope('web', settings.web) && isValidScope('ar', settings.ar));
  const tutorials = {} as OnboardingState;
  for (const mode of ONBOARDING_MODES) {
    const record = onboarding[mode];
    const max = mode === 'ar' ? AR_TUTORIAL_STEPS.length : WEB_TUTORIAL_STEPS.length;
    requireValid(isOnboardingRecord(record) && record.step <= max);
    tutorials[mode] = { status: record.status, step: record.step, updatedAt: record.updatedAt };
  }
  requireValid(Object.keys(lessons).length === LESSONS.length);
  const checkpoints: Record<string, LessonProgress> = {};
  let steps = 0;
  for (const lesson of LESSONS) {
    const record = lessons[lesson.id];
    requireValid(isLessonProgress(record) && record.lessonId === lesson.id);
    const ids = new Set(lesson.steps.map((s) => s.id));
    requireValid(record.completedStepIds.every((id) => ids.has(id)));
    requireValid(record.introduced?.every((key) => knownSkills.has(key)) ?? true);
    requireValid(!record.completedAt || record.completedStepIds.length > 0);
    steps += record.completedStepIds.length;
    checkpoints[lesson.id] = {
      lessonId: lesson.id, completedStepIds: record.completedStepIds, completedAt: record.completedAt,
      updatedAt: record.updatedAt, introduced: [...new Set(record.introduced)],
    };
  }
  const data: BackupData = {
    profile: { id: profile.id, schemaVersion: profile.schemaVersion, createdAt: profile.createdAt, updatedAt: profile.updatedAt },
    settings: { shared: parseScope('shared', settings.shared), web: parseScope('web', settings.web), ar: parseScope('ar', settings.ar) },
    onboarding: tutorials, lessons: checkpoints,
  };
  return { data, steps, savedAt: file.savedAt };
}

export function backupText(state: Readonly<LocalDataState>, now: Date): string {
  requireValid(!state.invalid.length && state.profile);
  const lessons = Object.fromEntries(LESSONS.map(({ id }) => [id, state.lessons[id] ?? emptyLessonProgress(id)]));
  const text = JSON.stringify({
    format, database, catalog, savedAt: now.toISOString(),
    profile: state.profile, settings: state.settings, onboarding: state.onboarding, lessons,
  });
  readBackup(text);
  return text;
}

/** Include empty checkpoints so a restore replaces all current lessons atomically. */
export function backupWrites(data: BackupData): StoreWrite[] {
  return [
    { store: 'profile', key: PROFILE_KEY, value: data.profile },
    ...settingsWrites(data.settings),
    ...ONBOARDING_MODES.map((mode) => ({ store: 'onboarding' as const, key: mode, value: data.onboarding[mode] })),
    ...Object.values(data.lessons).map((record) => ({ store: 'lessonProgress' as const, key: record.lessonId, value: record })),
  ];
}
