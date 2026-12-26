// What the AR client receives from the composition root besides the session
// callbacks: shared settings, its own tutorial record, the shared audio
// service and spoken prompts. Keeps the AR client independent of the web client and storage.

import type { ActivityResult } from '../core/activities/contract.js';
import type { LessonProgress, LessonSteps } from '../core/curriculum/lesson-progress.js';
import type { AudioChannel } from '../shared/audio.js';
import type { PromptOutcome, SpokenPrompt } from '../shared/prompt-audio.js';
import type { OnboardingRecord } from '../shared/storage/onboarding.js';
import type { ArSettings, Settings, SharedSettings } from '../shared/storage/settings.js';

export interface ArClientContext {
  settings(): Readonly<Settings>;
  /** Persist AR preferences (height, scale); returns false if invalid. */
  updateArSettings(patch: Partial<ArSettings>): boolean;
  /** Colour scheme and appearance, shared with 2D (ADR 0014); returns false if invalid. */
  updateDisplaySettings(patch: Partial<Pick<SharedSettings, 'colorScheme' | 'appearance'>>): boolean;
  tutorial(): Readonly<OnboardingRecord>;
  setTutorial(record: OnboardingRecord): void;
  play(url: string, channel?: AudioChannel): void;
  /** Speaks an activity prompt (clip, else the temporary placeholder voice). */
  say(prompt: SpokenPrompt): Promise<PromptOutcome>;
  /** Stops the spoken prompt; effects keep playing. */
  stopPrompt(): void;
  /** Local profile ID used to seed activity runs (same seeds as 2D). */
  profileId(): string;
  /** Lesson checkpoints, shared with 2D (ADR 0013). */
  lessonProgress(lessonId: string): Readonly<LessonProgress>;
  /** Records a completed step of a lesson, with any words it introduced early; saved at once. */
  completeStep(lesson: LessonSteps, stepId: string, introduced?: readonly string[]): void;
  /** Records words introduced before a step (ADR 0020); saved at once. */
  recordIntroduced(lessonId: string, introduced: readonly string[]): void;
  /** Counts a new attempt at a step on a date, across both clients. */
  beginRun(stepId: string, date: string): number;
  /** Saves the answers of a finished or abandoned run (ADR 0032); saved at once. */
  recordRun(stepId: string, date: string, result: ActivityResult): void;
  /** Resolved URL of a public asset (respects the deploy base). */
  assetUrl(path: string): string;
  /** Dev diagnostics (frame rate, input owner) on the spatial panel. */
  debug: boolean;
}
