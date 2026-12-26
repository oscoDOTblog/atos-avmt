// Local profile, settings and onboarding state for the whole app. Framework
// free: both clients read snapshots and send changes through this service, so
// AR and 2D share one source of truth within the page (docs/ARCHITECTURE.md
// §1.1, §4.1).
//
// Saving: settings are debounced (250 ms) and flushed on route/session exit;
// onboarding changes and lesson checkpoints (ADR 0013) are written immediately. A store that held an invalid
// record is never written to until the user explicitly resets it.

import { BACKUP_REPLACES, backupWrites, readBackup } from './backup.js';
import { runPrefix } from './lesson-runs.js';
import type { ActivityResult } from '../core/activities/contract.js';
import { type SavedRun, savedRun } from '../core/curriculum/history.js';
import {
  addIntroduced,
  completeStep as completeLessonStep,
  emptyLessonProgress,
  type LessonProgress,
  type LessonSteps,
} from '../core/curriculum/lesson-progress.js';
import { historyWrites, loadHistory } from '../shared/storage/history.js';
import { loadLessonProgress, saveLessonProgress } from '../shared/storage/lesson-progress.js';
import { type LocalStore, STORE_NAMES, type StoreName } from '../shared/storage/local-store.js';
import {
  loadOnboarding,
  NOT_STARTED,
  type OnboardingMode,
  type OnboardingRecord,
  type OnboardingState,
  saveOnboarding,
} from '../shared/storage/onboarding.js';
import { InvalidRecordError, loadOrCreateProfile, type Profile } from '../shared/storage/profile.js';
import {
  defaultSettings,
  isValidScope,
  loadSettingsScope,
  saveSettings,
  type Settings,
  type SettingsScope,
} from '../shared/storage/settings.js';

export type StorageStatus = 'loading' | 'saved' | 'temporary' | 'invalid' | 'error';

export interface LocalDataState {
  status: StorageStatus;
  profile: Profile | null;
  settings: Settings;
  onboarding: OnboardingState;
  /** Checkpoint per Foundations lesson, keyed by lesson ID. */
  lessons: Readonly<Record<string, LessonProgress>>;
  /** Every saved run with its answers (ADR 0032). */
  history: readonly SavedRun[];
  /** Stores whose stored record was invalid; left untouched and not written. */
  invalid: StoreName[];
  /** The last write failed; changes are kept in memory until a retry. */
  saveFailed: boolean;
  /** Settings changed in memory but not yet written. */
  dirty: boolean;
}

export interface LocalDataDeps {
  openStore: () => Promise<LocalStore>;
  now: () => Date;
  uuid: () => string;
  saveDelayMs?: number;
  /** Lessons whose checkpoints are loaded at start. */
  lessonIds?: readonly string[];
}

type Listener = (state: Readonly<LocalDataState>) => void;

export class LocalData {
  private state: LocalDataState = {
    status: 'loading',
    profile: null,
    settings: defaultSettings(),
    onboarding: { '2d': { ...NOT_STARTED }, ar: { ...NOT_STARTED } },
    lessons: {},
    history: [],
    invalid: [],
    saveFailed: false,
    dirty: false,
  };
  private store: LocalStore | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private pending: Promise<boolean> | null = null;
  /** Next attempt per step and date; both clients count here. */
  private readonly attempts = new Map<string, number>();
  private readonly listeners = new Set<Listener>();

  constructor(private readonly deps: LocalDataDeps) {}

  get snapshot(): Readonly<LocalDataState> {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  async init(): Promise<void> {
    let store: LocalStore;
    try {
      store = await this.deps.openStore();
    } catch (error) {
      console.error('[AVMT] storage unavailable', error);
      this.set({ status: 'error' });
      return;
    }
    this.store = store;
    const invalid: StoreName[] = [];
    const guard = async <T>(name: StoreName, load: () => Promise<T>, fallback: T): Promise<T> => {
      try {
        return await load();
      } catch (error) {
        if (!(error instanceof InvalidRecordError)) throw error;
        console.warn('[AVMT]', error.message);
        if (!invalid.includes(name)) invalid.push(name);
        return fallback;
      }
    };
    try {
      const defaults = defaultSettings();
      const profile = await guard('profile', () => loadOrCreateProfile(store, this.deps), null);
      const settings: Settings = {
        shared: await guard('settings', () => loadSettingsScope(store, 'shared'), defaults.shared),
        web: await guard('settings', () => loadSettingsScope(store, 'web'), defaults.web),
        ar: await guard('settings', () => loadSettingsScope(store, 'ar'), defaults.ar),
      };
      const onboarding = await guard('onboarding', () => loadOnboarding(store), this.state.onboarding);
      const lessons = await guard('lessonProgress', () => loadLessonProgress(store, this.deps.lessonIds ?? []), {});
      const history = await guard('sessions', () => loadHistory(store), []);
      this.set({
        profile,
        settings,
        onboarding,
        lessons,
        history,
        invalid,
        status: invalid.length > 0 ? 'invalid' : store.persistent ? 'saved' : 'temporary',
      });
    } catch (error) {
      console.error('[AVMT] storage read failed', error);
      this.set({ status: 'error' });
    }
  }

  /** Applies a validated patch to one settings scope and schedules a save. */
  updateSettings<S extends SettingsScope>(scope: S, patch: Partial<Settings[S]>): boolean {
    const next = { ...this.state.settings[scope], ...patch };
    if (!isValidScope(scope, next)) return false;
    this.set({ settings: { ...this.state.settings, [scope]: next }, dirty: true });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), this.deps.saveDelayMs ?? 250);
    return true;
  }

  /** Writes pending settings now (route/session exit, page hide). */
  flush(): Promise<boolean> {
    clearTimeout(this.timer);
    this.timer = undefined;
    if (!this.state.dirty) return this.pending ?? Promise.resolve(!this.state.saveFailed);
    const store = this.writableStore('settings');
    if (!store) return Promise.resolve(false);
    const settings = this.state.settings;
    this.set({ dirty: false });
    const write = saveSettings(store, settings).then(
      () => {
        if (this.state.settings === settings) this.set({ saveFailed: false });
        return true;
      },
      (error) => {
        console.error('[AVMT] settings save failed', error);
        this.set({ saveFailed: true, dirty: true });
        return false;
      },
    );
    this.pending = write;
    void write.then(() => {
      if (this.pending === write) this.pending = null;
    });
    return write;
  }

  /** Persists an onboarding change immediately. */
  async setOnboarding(mode: OnboardingMode, record: OnboardingRecord): Promise<boolean> {
    this.set({ onboarding: { ...this.state.onboarding, [mode]: { ...record } } });
    const store = this.writableStore('onboarding');
    if (!store) return false;
    try {
      await saveOnboarding(store, mode, record);
      this.set({ saveFailed: false });
      return true;
    } catch (error) {
      console.error('[AVMT] onboarding save failed', error);
      this.set({ saveFailed: true });
      return false;
    }
  }

  /** A lesson's checkpoint (empty if never started). */
  lessonProgress(lessonId: string): Readonly<LessonProgress> {
    return this.state.lessons[lessonId] ?? emptyLessonProgress(lessonId);
  }

  /**
   * Records a completed lesson step, with any words it introduced early
   * (ADR 0020), and saves the checkpoint at once. A step already completed
   * changes nothing and is not written again.
   */
  completeStep(lesson: LessonSteps, stepId: string, introduced: readonly string[] = []): Promise<boolean> {
    const at = this.deps.now().toISOString();
    return this.saveLesson(addIntroduced(completeLessonStep(lesson, this.lessonProgress(lesson.id), stepId, at), introduced, at));
  }

  /** Records words introduced before a step, for a learner who had not met them (ADR 0020). */
  recordIntroduced(lessonId: string, introduced: readonly string[]): Promise<boolean> {
    return this.saveLesson(addIntroduced(this.lessonProgress(lessonId), introduced, this.deps.now().toISOString()));
  }

  /**
   * Counts a new attempt at a step and returns its number: one past every
   * attempt started on this page or saved before, so no two runs share an ID.
   */
  beginRun(stepId: string, date: string): number {
    const prefix = runPrefix(this.state.profile?.id ?? 'temporary', stepId, date);
    const saved = this.state.history.filter((run) => run.runId.startsWith(prefix)).map((run) => Number(run.runId.slice(prefix.length)) + 1).filter(Number.isInteger);
    const attempt = Math.max(this.attempts.get(prefix) ?? 0, 0, ...saved);
    this.attempts.set(prefix, attempt + 1);
    return attempt;
  }

  /** Saves the answers of a finished or abandoned run, once (ADR 0032). */
  async recordRun(stepId: string, date: string, result: ActivityResult): Promise<boolean> {
    const run = savedRun(result, { stepId, localDate: date, finishedAt: this.deps.now().toISOString() });
    if (!run || this.state.history.some(({ runId }) => runId === run.runId)) return true;
    this.set({ history: [...this.state.history, run] });
    const store = this.writableStore('sessions');
    if (!store) return false;
    try {
      await store.putMany(historyWrites([run]));
      this.set({ saveFailed: false });
      return true;
    } catch (error) {
      console.error('[AVMT] answers save failed', error);
      this.set({ saveFailed: true });
      return false;
    }
  }

  private async saveLesson(after: LessonProgress): Promise<boolean> {
    if (after === this.lessonProgress(after.lessonId)) return true;
    this.set({ lessons: { ...this.state.lessons, [after.lessonId]: after } });
    const store = this.writableStore('lessonProgress');
    if (!store) return false;
    try {
      await saveLessonProgress(store, after);
      this.set({ saveFailed: false });
      return true;
    } catch (error) {
      console.error('[AVMT] lesson progress save failed', error);
      this.set({ saveFailed: true });
      return false;
    }
  }

  /**
   * Explicit, user-confirmed reset of all settings scopes (not learning data
   * or tutorial status). Also the recovery path for an invalid settings record.
   */
  async resetSettings(): Promise<boolean> {
    clearTimeout(this.timer);
    const settings = defaultSettings();
    this.set({ settings, dirty: false, ...this.recovered(['settings']) });
    const store = this.writableStore('settings');
    if (!store) return false;
    try {
      await saveSettings(store, settings);
      this.set({ saveFailed: false });
      return true;
    } catch (error) {
      console.error('[AVMT] settings reset failed', error);
      this.set({ saveFailed: true, dirty: true });
      return false;
    }
  }

  /**
   * Explicit, user-confirmed reset of all learning progress: checkpoints and
   * answers. Settings and tutorial status stay. Also the recovery path for an
   * invalid lesson or answer record.
   */
  async resetProgress(): Promise<boolean> {
    if (!this.store) return false;
    try {
      await this.store.clear(['lessonProgress', 'sessions']);
    } catch (error) {
      console.error('[AVMT] progress reset failed', error);
      return false;
    }
    this.set({ lessons: {}, history: [], ...this.recovered(['lessonProgress', 'sessions']) });
    return true;
  }

  /**
   * Explicit, user-confirmed factory reset: progress, settings, tutorial
   * status and profile, as on a first launch. Recovers any invalid record.
   */
  async factoryReset(): Promise<boolean> {
    const { store } = this;
    if (!store) return false;
    // No settings write may land after the clear.
    clearTimeout(this.timer);
    this.timer = undefined;
    await this.pending;
    try {
      await store.clear(STORE_NAMES);
      const profile = await loadOrCreateProfile(store, this.deps);
      this.set({
        profile,
        settings: defaultSettings(),
        onboarding: { '2d': { ...NOT_STARTED }, ar: { ...NOT_STARTED } },
        lessons: {},
        history: [],
        dirty: false,
        saveFailed: false,
        ...this.recovered(STORE_NAMES),
      });
      return true;
    } catch (error) {
      console.error('[AVMT] factory reset failed', error);
      return false;
    }
  }

  /** Called only after a file preview and explicit confirmation in Settings. */
  async restoreBackup(text: string): Promise<boolean> {
    const store = this.store;
    if (!store || this.state.invalid.length || this.state.status !== 'saved') return false;
    try {
      const { data } = readBackup(text);
      if (!(await this.flush())) return false;
      await store.putMany(backupWrites(data), BACKUP_REPLACES);
      this.set({ ...data, dirty: false, saveFailed: false });
      return true;
    } catch {
      // The adapter commits the entire snapshot or nothing.
      return false;
    }
  }

  dispose(): void {
    clearTimeout(this.timer);
    this.listeners.clear();
    this.store?.close();
    this.store = null;
  }

  /** The invalid list and status once the given stores hold valid data again. */
  private recovered(stores: readonly StoreName[]): Pick<LocalDataState, 'invalid' | 'status'> {
    const invalid = this.state.invalid.filter((name) => !stores.includes(name));
    const status = this.state.status === 'invalid' && invalid.length === 0 && this.store ? (this.store.persistent ? 'saved' : 'temporary') : this.state.status;
    return { invalid, status };
  }

  private writableStore(name: StoreName): LocalStore | null {
    if (!this.store || this.state.invalid.includes(name)) return null;
    return this.store;
  }

  private set(patch: Partial<LocalDataState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener(this.state);
  }
}
