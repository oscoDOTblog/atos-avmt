// Settings repository (docs/ARCHITECTURE.md §4.1, §5). One record per scope:
// `shared` (both modes), `2d` (web client) and `ar` (AR preferences). Physical
// placement is session-only and never stored.
//
// Records written by older versions may lack fields added later; missing
// fields take their defaults, and retired fields (`shared.pinyin`, ADR 0007)
// are dropped on load. A field that is present but invalid makes the
// whole record invalid: it is reported and left untouched. The colour scheme
// and appearance moved from the 2D record to the shared one (ADR 0014): an
// older 2D record's values are carried over when the shared record has none.

import type { LocalStore, StoreWrite } from './local-store.js';
import { InvalidRecordError, isRecord } from './records.js';

export type ReducedMotion = 'system' | 'reduce' | 'no-preference';
export const TEXT_SCALES = [1, 1.25, 1.5] as const;
export type TextScale = (typeof TEXT_SCALES)[number];

export interface SharedSettings {
  masterVolume: number;
  effectsVolume: number;
  voiceVolume: number;
  reducedMotion: ReducedMotion;
  textScale: TextScale;
  timerPressure: boolean;
  /** Both clients use one colour scheme and appearance (ADR 0014). */
  colorScheme: ColorScheme;
  appearance: Appearance;
}

export type PenPreference = 'auto' | 'pen-only';
/** Colour schemes; `sao` is the default (docs/adr/0005-sao-color-schemes.md, ADR 0014). */
export const COLOR_SCHEMES = ['sao', 'sakura', 'azure', 'emerald', 'vermilion', 'violet', 'jade'] as const;
export type ColorScheme = (typeof COLOR_SCHEMES)[number];
/**
 * Light/dark mode; `system` follows prefers-color-scheme. `classic` is the
 * original SAO split: light panels on a dark backdrop (ADR 0005).
 */
export const APPEARANCES = ['system', 'light', 'dark', 'classic'] as const;
export type Appearance = (typeof APPEARANCES)[number];
export interface WebSettings {
  penPreference: PenPreference;
}

export type DominantHand = 'right' | 'left';
/** Workstation scale steps (docs/ARCHITECTURE.md §2 table). */
export const WORKSTATION_SCALES = [0.75, 0.875, 1, 1.125, 1.25] as const;
export const HEIGHT_STEP_M = 0.025;
export const HEIGHT_LIMIT_M = 0.2;

export interface ArSettings {
  dominantHand: DominantHand;
  haptics: boolean;
  /** Workstation height offset in metres, ±0.20 in 0.025 steps. */
  heightOffset: number;
  /** One of WORKSTATION_SCALES. */
  scale: number;
}

export interface Settings {
  shared: SharedSettings;
  web: WebSettings;
  ar: ArSettings;
}

export type SettingsScope = keyof Settings;
/** IndexedDB keys of the scope records. */
export const SETTINGS_KEYS: Record<SettingsScope, string> = {
  shared: 'shared',
  web: '2d',
  ar: 'ar',
};

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  shared: Object.freeze({
    masterVolume: 0.8,
    effectsVolume: 0.7,
    voiceVolume: 1,
    reducedMotion: 'system',
    textScale: 1,
    timerPressure: false,
    colorScheme: 'sao',
    appearance: 'dark',
  }),
  web: Object.freeze({ penPreference: 'auto' }),
  ar: Object.freeze({ dominantHand: 'right', haptics: true, heightOffset: 0, scale: 1 }),
}) as Readonly<Settings>;

export function defaultSettings(): Settings {
  return {
    shared: { ...DEFAULT_SETTINGS.shared },
    web: { ...DEFAULT_SETTINGS.web },
    ar: { ...DEFAULT_SETTINGS.ar },
  };
}

type Validator = (value: unknown) => boolean;

const volume: Validator = (v) => typeof v === 'number' && v >= 0 && v <= 1;
const bool: Validator = (v) => typeof v === 'boolean';
const oneOf =
  (...options: readonly unknown[]): Validator =>
  (v) =>
    options.includes(v);

export function isHeightOffset(v: unknown): v is number {
  if (typeof v !== 'number' || Math.abs(v) > HEIGHT_LIMIT_M + 1e-9) return false;
  const steps = v / HEIGHT_STEP_M;
  return Math.abs(steps - Math.round(steps)) < 1e-6;
}

const SCHEMA: { [S in SettingsScope]: { [K in keyof Settings[S]]: Validator } } = {
  shared: {
    masterVolume: volume,
    effectsVolume: volume,
    voiceVolume: volume,
    reducedMotion: oneOf('system', 'reduce', 'no-preference'),
    textScale: oneOf(...TEXT_SCALES),
    timerPressure: bool,
    colorScheme: oneOf(...COLOR_SCHEMES),
    appearance: oneOf(...APPEARANCES),
  },
  web: {
    penPreference: oneOf('auto', 'pen-only'),
  },
  ar: {
    dominantHand: oneOf('right', 'left'),
    haptics: bool,
    heightOffset: isHeightOffset,
    scale: oneOf(...WORKSTATION_SCALES),
  },
};

/** Validates a complete scope value. */
export function isValidScope<S extends SettingsScope>(
  scope: S,
  value: unknown,
): value is Settings[S] {
  if (!isRecord(value)) return false;
  const schema = SCHEMA[scope] as Record<string, Validator>;
  return Object.entries(schema).every(([key, valid]) => valid(value[key]));
}

/**
 * Parses a stored scope record: missing fields take defaults (older records),
 * unknown fields are dropped, invalid present fields reject the record.
 */
export function parseScope<S extends SettingsScope>(scope: S, stored: unknown): Settings[S] {
  const defaults = DEFAULT_SETTINGS[scope] as unknown as Record<string, unknown>;
  if (stored === undefined) return { ...defaults } as unknown as Settings[S];
  if (!isRecord(stored)) throw new InvalidRecordError(`settings/${SETTINGS_KEYS[scope]}`);
  const schema = SCHEMA[scope] as Record<string, Validator>;
  const result: Record<string, unknown> = {};
  for (const [key, valid] of Object.entries(schema)) {
    const value = key in stored ? stored[key] : defaults[key];
    if (!valid(value)) throw new InvalidRecordError(`settings/${SETTINGS_KEYS[scope]}`);
    result[key] = value;
  }
  return result as unknown as Settings[S];
}

/** Fields that moved from the 2D record to the shared one (ADR 0014). */
const MOVED_TO_SHARED = ['colorScheme', 'appearance'] as const;

/**
 * Carries the colour scheme and appearance of an older 2D record into the
 * shared record when it has none, so an upgrade keeps the learner's choice.
 * Invalid old values are ignored (the shared defaults apply).
 */
export function withMovedDisplaySettings(shared: unknown, web: unknown): unknown {
  if (!isRecord(web) || (shared !== undefined && !isRecord(shared))) return shared;
  const next: Record<string, unknown> = { ...(shared ?? {}) };
  let moved = false;
  for (const key of MOVED_TO_SHARED) {
    if (!(key in next) && key in web && SCHEMA.shared[key](web[key])) {
      next[key] = web[key];
      moved = true;
    }
  }
  return moved ? next : shared;
}

export async function loadSettingsScope<S extends SettingsScope>(
  store: LocalStore,
  scope: S,
): Promise<Settings[S]> {
  let stored = await store.get<unknown>('settings', SETTINGS_KEYS[scope]);
  if (scope === 'shared') stored = withMovedDisplaySettings(stored, await store.get<unknown>('settings', SETTINGS_KEYS.web));
  return parseScope(scope, stored);
}

export async function loadSettings(store: LocalStore): Promise<Settings> {
  return {
    shared: await loadSettingsScope(store, 'shared'),
    web: await loadSettingsScope(store, 'web'),
    ar: await loadSettingsScope(store, 'ar'),
  };
}

export function settingsWrites(
  settings: Partial<Settings>,
): StoreWrite[] {
  return (Object.keys(settings) as SettingsScope[]).map((scope) => {
    const value = settings[scope];
    if (!isValidScope(scope, value)) throw new RangeError(`Invalid ${scope} settings`);
    return { store: 'settings', key: SETTINGS_KEYS[scope], value: { ...value } };
  });
}

/** Saves the given scopes in one transaction. */
export async function saveSettings(
  store: LocalStore,
  settings: Partial<Settings>,
): Promise<void> {
  await store.putMany(settingsWrites(settings));
}

/** Clamps and snaps a height offset to the stored grid. */
export function snapHeightOffset(value: number): number {
  const clamped = Math.min(HEIGHT_LIMIT_M, Math.max(-HEIGHT_LIMIT_M, value));
  return Math.round(clamped / HEIGHT_STEP_M) * HEIGHT_STEP_M;
}

/** Moves `steps` along WORKSTATION_SCALES, clamped at both ends. */
export function stepScale(current: number, steps: number): number {
  const index = WORKSTATION_SCALES.indexOf(current as (typeof WORKSTATION_SCALES)[number]);
  const from = index === -1 ? WORKSTATION_SCALES.indexOf(1) : index;
  const next = Math.min(WORKSTATION_SCALES.length - 1, Math.max(0, from + steps));
  return WORKSTATION_SCALES[next];
}
