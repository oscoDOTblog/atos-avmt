// Design tokens shared by both clients (ADR 0014). The 2D client styles with
// CSS (src/clients/web/theme.css); the AR client cannot run CSS, so it takes
// the same colours from here, resolved for one scheme and one light/dark mode.
// tests/unit/theme-tokens.test.ts checks these presets against theme.css, so
// the two stay one design. Pure: no DOM, no SDK.

import type { Appearance, ColorScheme } from '../storage/settings.js';

/** Shape language: `hud` = the sao-ux-web design, `classic` = the rounded jade layout. */
export type Look = 'hud' | 'classic';
/** `classic` is the original SAO split: light cards on the dark backdrop (ADR 0005). */
export type ResolvedMode = 'light' | 'dark' | 'classic';

/** One preset, as theme.css declares it (`:root[data-scheme=...]`). */
export interface SchemePreset {
  id: ColorScheme;
  look: Look;
  /** --hud-base: the backdrop. */
  base: string;
  /** --surface: the dark control strip. */
  strip: string;
  /** --accent-fill: primary fills (ink text on them). */
  fill: string;
  /** --hud-tint: highlights on dark surfaces. */
  tint: string;
  /** --panel-accent: text and lines on light panels. */
  deep: string;
}

export const SCHEME_PRESETS: Readonly<Record<ColorScheme, SchemePreset>> = {
  sao: { id: 'sao', look: 'hud', base: '#2f2f33', strip: '#1e2024', fill: '#f5a800', tint: '#ffc94d', deep: '#8a5a00' },
  sakura: { id: 'sakura', look: 'hud', base: '#2e2730', strip: '#1f1a21', fill: '#ff7aa8', tint: '#ffb3cd', deep: '#a8285a' },
  azure: { id: 'azure', look: 'hud', base: '#232a36', strip: '#171c25', fill: '#5cb8ff', tint: '#a8d8ff', deep: '#1a5f99' },
  emerald: { id: 'emerald', look: 'hud', base: '#222c29', strip: '#161e1b', fill: '#34d399', tint: '#9be8c8', deep: '#0f6b4c' },
  vermilion: { id: 'vermilion', look: 'hud', base: '#2e2624', strip: '#201a18', fill: '#ff7448', tint: '#ffb59c', deep: '#a8381a' },
  violet: { id: 'violet', look: 'hud', base: '#29263a', strip: '#1c1a29', fill: '#b794ff', tint: '#d8c6ff', deep: '#6a3fc4' },
  // Jade (classic look): theme.css :root and its dark override.
  jade: { id: 'jade', look: 'classic', base: '#223a30', strip: '#304b3e', fill: '#4e7258', tint: '#bc8a4c', deep: '#8a6232' },
};

/** Everything a client needs to draw one screen. All colours are #rrggbb. */
export interface ThemeTokens {
  scheme: ColorScheme;
  look: Look;
  mode: ResolvedMode;
  /** Page backdrop and the text written straight on it (screen titles). */
  page: string;
  pageText: string;
  pageMuted: string;
  /** Navigation menu background and its text. */
  strip: string;
  stripText: string;
  /** Cards, the top bar and banners. */
  card: string;
  cardText: string;
  cardMuted: string;
  /** Secondary buttons and answer tiles inside a card. */
  control: string;
  controlText: string;
  /** Accent lines and marks on cards (title diamonds, button underlines, top edges). */
  line: string;
  /** Primary fills and the text on them. */
  fill: string;
  onFill: string;
  /** Highlight (focus, demonstration). */
  highlight: string;
  error: string;
  /** Writing sheet and its ink (paper in every scheme). */
  sheet: string;
  ink: string;
  /** Corner radius of cards and of controls, in CSS px / UIKit units. */
  cardRadius: number;
  controlRadius: number;
}

/** `system` follows the OS (prefers-color-scheme), as in 2D. */
export function resolveMode(appearance: Appearance, systemDark: boolean): ResolvedMode {
  if (appearance === 'system') return systemDark ? 'dark' : 'light';
  return appearance;
}

const hex = (value: string): [number, number, number] => [
  parseInt(value.slice(1, 3), 16),
  parseInt(value.slice(3, 5), 16),
  parseInt(value.slice(5, 7), 16),
];

/** CSS `color-mix(in srgb, a pct%, b)`, rounded to #rrggbb. */
export function mix(a: string, pct: number, b: string): string {
  const [ar, ag, ab] = hex(a);
  const [br, bg, bb] = hex(b);
  const part = (x: number, y: number) =>
    Math.round(x * (pct / 100) + y * (1 - pct / 100))
      .toString(16)
      .padStart(2, '0');
  return `#${part(ar, br)}${part(ag, bg)}${part(ab, bb)}`;
}

const INK = '#232529';

/** The resolved palette for one scheme and mode (mirrors theme.css). */
export function resolveTheme(scheme: ColorScheme, mode: ResolvedMode): ThemeTokens {
  const p = SCHEME_PRESETS[scheme];
  if (p.look === 'classic') {
    // Jade has no split look: Classic is the same as Dark.
    const dark = mode !== 'light';
    return {
      scheme,
      look: 'classic',
      mode,
      page: dark ? '#223a30' : '#f5f1e6',
      pageText: dark ? '#f5f1e6' : '#223a30',
      pageMuted: dark ? '#d7d1c2' : '#4a5f54',
      strip: dark ? '#304b3e' : '#fffdf7',
      stripText: dark ? '#f5f1e6' : '#223a30',
      card: dark ? '#304b3e' : '#fffdf7',
      cardText: dark ? '#f5f1e6' : '#223a30',
      cardMuted: dark ? '#d7d1c2' : '#4a5f54',
      control: dark ? '#223a30' : '#f5f1e6',
      controlText: dark ? '#f5f1e6' : '#223a30',
      line: p.fill,
      fill: p.fill,
      onFill: '#f5f1e6',
      highlight: dark ? '#bc8a4c' : '#8a6232',
      error: dark ? '#ffb4a6' : '#8f2d22',
      sheet: '#fbf8f0',
      ink: '#223a30',
      cardRadius: 12,
      controlRadius: 8,
    };
  }
  const shared = { scheme, look: 'hud' as const, mode, fill: p.fill, onFill: INK, sheet: '#fbfbfc', ink: INK, cardRadius: 0, controlRadius: 0 };
  if (mode === 'dark') {
    return {
      ...shared,
      page: mix(p.base, 65, '#000000'),
      pageText: '#f4f4f5',
      pageMuted: '#a9afb9',
      strip: p.base,
      stripText: '#f4f4f5',
      card: mix(p.base, 93, '#ffffff'),
      cardText: '#f4f4f5',
      cardMuted: '#b4b9c2',
      control: mix(p.base, 86, '#ffffff'),
      controlText: '#f4f4f5',
      line: p.fill,
      highlight: p.tint,
      error: '#ff9a8c',
    };
  }
  // Light and classic share the light cards; they differ in the page.
  const light = mode === 'light';
  return {
    ...shared,
    page: light ? '#e7e8ec' : p.base,
    pageText: light ? INK : '#f4f4f5',
    pageMuted: light ? '#4f535a' : '#a9afb9',
    strip: light ? '#d9dce2' : p.strip,
    stripText: light ? INK : '#f4f4f5',
    card: light ? '#fbfbfc' : '#f4f4f5',
    cardText: INK,
    cardMuted: '#5f636b',
    control: '#e3e3e7',
    controlText: INK,
    line: p.deep,
    highlight: p.deep,
    error: '#b3261e',
  };
}
