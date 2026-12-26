// Portable snapshot of every record in database v3. A new store needs an
// explicit format decision before accepting older snapshots. Lessons may change:
// a backup made by an older version of the course is still read (ADR 0031).
import type { LocalDataState } from './local-data.js';
import { LESSONS } from './lesson-runs.js';
import { AR_TUTORIAL_STEPS, WEB_TUTORIAL_STEPS } from './tutorial.js';
import { completedSteps, emptyLessonProgress, type LessonProgress } from '../core/curriculum/lesson-progress.js';
import { SKILLS } from '../core/learning.js';
import { isLessonProgress } from '../shared/storage/lesson-progress.js';
import { DB_VERSION, type StoreWrite } from '../shared/storage/local-store.js';
import { isOnboardingRecord, ONBOARDING_MODES, type OnboardingState } from '../shared/storage/onboarding.js';
import { isProfile, type Profile, PROFILE_KEY } from '../shared/storage/profile.js';
import { isRecord, isIsoDate } from '../shared/storage/records.js';
import { parseScope, settingsWrites, type Settings } from '../shared/storage/settings.js';

const format = 'avmt-local/1';
// Force an explicit compatibility review whenever IndexedDB gains another store.
const database: 3 = DB_VERSION;
const catalog = LESSONS.map((l) => l.id + '@' + l.version).join(',');
/** The lesson each current step belongs to. */
const lessonOfStep = new Map(LESSONS.flatMap((l) => l.steps.map((s) => [s.id, l.id] as const)));
const introducedKey = new RegExp(`^[a-z][\\w.-]*#(${SKILLS.join('|')})$`);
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

/**
 * The lessons of a backup's catalog. Lessons that came later may be missing;
 * a lesson or a version this app does not have means a newer app made it.
 */
function catalogLessons(value: unknown): Set<string> {
  requireValid(typeof value === 'string');
  const entries = value.split(',').map((entry) => /^(.+)@(\d+)$/.exec(entry));
  const ids = new Set<string>();
  for (const entry of entries) {
    const lesson = entry && LESSONS.find((l) => l.id === entry[1]);
    requireValid(lesson && Number(entry[2]) <= lesson.version && !ids.has(lesson.id));
    ids.add(lesson.id);
  }
  return ids;
}

/** Validate before preview and again before writing. Require a checkpoint for every lesson of the backup's catalog. */
export function readBackup(text: string) {
  requireValid(text.length <= MAX_BACKUP_BYTES);
  const file: unknown = JSON.parse(text);
  requireValid(isRecord(file) && file.format === format && file.database === database && isIsoDate(file.savedAt));
  const saved = catalogLessons(file.catalog);
  const { profile, settings, onboarding, lessons } = file;
  requireValid(isProfile(profile) && isRecord(settings) && isRecord(onboarding) && isRecord(lessons));
  // Fields added since the backup take their defaults (parseScope), but every scope is there.
  requireValid(isRecord(settings.shared) && isRecord(settings.web) && isRecord(settings.ar));
  const tutorials = {} as OnboardingState;
  for (const mode of ONBOARDING_MODES) {
    const record = onboarding[mode];
    const max = mode === 'ar' ? AR_TUTORIAL_STEPS.length : WEB_TUTORIAL_STEPS.length;
    requireValid(isOnboardingRecord(record));
    tutorials[mode] = { status: record.status, step: Math.min(record.step, max), updatedAt: record.updatedAt };
  }
  requireValid(Object.keys(lessons).length === saved.size);
  const checkpoints: Record<string, LessonProgress> = {};
  let steps = 0;
  for (const lesson of LESSONS) {
    if (!saved.has(lesson.id)) {
      checkpoints[lesson.id] = emptyLessonProgress(lesson.id);
      continue;
    }
    const record = lessons[lesson.id];
    requireValid(isLessonProgress(record) && record.lessonId === lesson.id);
    // Steps and words the course no longer has stay in the record, as they do
    // in the app's own storage, and do not count. A step of another lesson is damage.
    requireValid(record.completedStepIds.every((id) => (lessonOfStep.get(id) ?? lesson.id) === lesson.id));
    requireValid(record.introduced?.every((key) => introducedKey.test(key)) ?? true);
    requireValid(!record.completedAt || record.completedStepIds.length > 0);
    steps += completedSteps(lesson, record);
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
