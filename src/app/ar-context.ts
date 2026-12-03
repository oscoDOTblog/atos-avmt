// What the AR client receives from the composition root besides the session
// callbacks: shared settings, its own tutorial record and the shared audio
// service. Keeps the AR client independent of the web client and storage.

import type { AudioChannel } from '../shared/audio.js';
import type { OnboardingRecord } from '../shared/storage/onboarding.js';
import type { ArSettings, Settings } from '../shared/storage/settings.js';

export interface ArClientContext {
  settings(): Readonly<Settings>;
  /** Persist AR preferences (height, scale); returns false if invalid. */
  updateArSettings(patch: Partial<ArSettings>): boolean;
  tutorial(): Readonly<OnboardingRecord>;
  setTutorial(record: OnboardingRecord): void;
  play(url: string, channel?: AudioChannel): void;
  /** Resolved URL of a public asset (respects the deploy base). */
  assetUrl(path: string): string;
  /** Dev diagnostics (frame rate, input owner) on the spatial panel. */
  debug: boolean;
}
