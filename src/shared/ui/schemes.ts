// Colour scheme and appearance choices, shared by the 2D Settings screen and
// the AR settings view (ADR 0014). Labels are Mandarin first, English second.
import type { Appearance, ColorScheme } from '../storage/settings.js';
import type { Look } from './theme-tokens.js';

/**
 * Colour scheme presets, shared by both clients (ADR 0005, ADR 0014). `look` selects the shape language (`hud` = the
 * sao-ux-web design, `classic` = the original rounded jade layout).
 * `primary` and `secondary` are display swatches only; the full palettes live
 * in theme.css (2D) and theme-tokens.ts (AR); theme.css is contrast-checked by
 * tests/e2e/theme.spec.ts.
 */
export type SchemeLook = Look;

/** Browser UI colour in light mode, per look (dark mode uses each preset's `chrome`). */
export const LIGHT_CHROME: Record<SchemeLook, string> = { hud: '#e7e8ec', classic: '#f5f1e6' };

export const COLOR_SCHEME_OPTIONS: ReadonlyArray<{
  id: ColorScheme;
  look: SchemeLook;
  zh: string;
  en: string;
  detail: string;
  primary: string;
  secondary: string;
  /** Browser UI colour (meta theme-color). */
  chrome: string;
}> = [
  { id: 'sao', look: 'hud', zh: '琥珀', en: 'Amber (SAO)', detail: '琥珀色配炭灰 / Amber on charcoal', primary: '#f5a800', secondary: '#2f2f33', chrome: '#2f2f33' },
  { id: 'sakura', look: 'hud', zh: '樱花', en: 'Sakura', detail: '樱花粉配梅灰 / Cherry pink on plum grey', primary: '#ff7aa8', secondary: '#2e2730', chrome: '#2e2730' },
  { id: 'azure', look: 'hud', zh: '天青', en: 'Azure', detail: '天青蓝配夜蓝 / Sky blue on night blue', primary: '#5cb8ff', secondary: '#232a36', chrome: '#232a36' },
  { id: 'emerald', look: 'hud', zh: '翡翠', en: 'Emerald', detail: '翡翠绿配墨绿 / Emerald on deep green', primary: '#34d399', secondary: '#222c29', chrome: '#222c29' },
  { id: 'vermilion', look: 'hud', zh: '朱红', en: 'Vermilion', detail: '朱红配赭灰 / Vermilion on warm grey', primary: '#ff7448', secondary: '#2e2624', chrome: '#2e2624' },
  { id: 'violet', look: 'hud', zh: '紫罗兰', en: 'Violet', detail: '紫罗兰配夜紫 / Violet on midnight', primary: '#b794ff', secondary: '#29263a', chrome: '#29263a' },
  { id: 'jade', look: 'classic', zh: '玉绿', en: 'Jade (classic)', detail: '玉绿配古铜 / Jade with bronze', primary: '#4e7258', secondary: '#8a6232', chrome: '#223a30' },
];


/** The light/dark choices, in the order both Settings screens show them. */
export const APPEARANCE_OPTIONS: ReadonlyArray<{ id: Appearance; zh: string; en: string }> = [
  { id: 'system', zh: '跟随系统', en: 'System' },
  { id: 'light', zh: '浅色', en: 'Light' },
  { id: 'dark', zh: '深色', en: 'Dark' },
  { id: 'classic', zh: '经典', en: 'Classic' },
];
