// Colours and shapes of the AR panel, from the shared theme tokens (ADR 0014).
// The panel's UIKitML classes give layout only (plus editor-preview
// colours); at runtime every element whose class names a role here gets a
// style object computed from the tokens, added through UIKit's class list so
// it overrides the stylesheet. Changing the scheme or mode swaps the
// objects. States (active nav item, chosen option, done pip) are extra
// layers set per element. Pure apart from the element objects it is handed.

import type { ThemeTokens } from '../../../shared/ui/theme-tokens.js';

/** UIKit style properties (the subset this panel uses). */
export type PanelStyle = Record<string, unknown>;

/** What the theme needs from a UIKit element: its class list. */
export interface ThemedElement {
  classList: {
    add(...classes: Array<string | PanelStyle>): void;
    remove(...classes: Array<string | PanelStyle>): void;
    [Symbol.iterator](): Iterator<unknown>;
  };
}

const hud = (t: ThemeTokens) => t.look === 'hud';

/** Secondary buttons: HUD blocks with an accent base line; classic outlined, rounded. */
const control = (t: ThemeTokens, line = 3): PanelStyle =>
  hud(t)
    ? {
        backgroundColor: t.control,
        color: t.controlText,
        borderColor: t.line,
        borderBottomWidth: line,
        borderRadius: 0,
        hover: { backgroundColor: t.card, borderWidth: 1, borderBottomWidth: line },
      }
    : {
        backgroundColor: t.card,
        color: t.cardText,
        borderColor: t.line,
        borderWidth: 2,
        borderRadius: t.controlRadius,
        hover: { backgroundColor: t.control },
      };

const primary = (t: ThemeTokens): PanelStyle => ({
  backgroundColor: t.fill,
  color: t.onFill,
  borderColor: hud(t) ? '#00000048' : t.fill,
  hover: { backgroundColor: t.highlight, color: hud(t) ? t.onFill : t.cardText },
});

const cardSurface = (t: ThemeTokens): PanelStyle => ({
  backgroundColor: t.card,
  color: t.cardText,
  borderColor: t.fill,
  borderTopWidth: hud(t) ? 3 : 0,
  borderRadius: t.cardRadius,
});

/** Style per class name. A class not listed here keeps its stylesheet look. */
export const ROLES: Readonly<Record<string, (t: ThemeTokens) => PanelStyle>> = {
  root: (t) => ({ backgroundColor: t.page, borderRadius: hud(t) ? 0 : 16 }),
  topbar: cardSurface,
  card: cardSurface,
  'card-primary': (t) => (hud(t) ? { borderTopWidth: 5 } : { borderLeftWidth: 6, borderColor: t.line }),
  banner: (t) => ({ ...cardSurface(t), borderColor: t.highlight }),
  nav: (t) => ({ backgroundColor: t.strip, borderColor: t.fill, borderTopWidth: hud(t) ? 3 : 0, borderRadius: t.cardRadius }),
  'nav-item': (t) => ({ color: t.stripText, backgroundColor: t.strip, borderRadius: t.controlRadius, hover: { backgroundColor: t.page } }),
  'nav-item--active': (t) => ({ color: t.onFill, backgroundColor: t.fill, hover: { backgroundColor: t.fill } }),
  'nav-mark': () => ({ display: 'none' }),
  'nav-mark--active': (t) => ({ display: hud(t) ? 'flex' : 'none', backgroundColor: t.onFill }),
  'nav-lock': (t) => ({ color: t.stripText }),
  // The SAO diamonds; the classic look has none.
  diamond: (t) => ({ backgroundColor: t.fill, display: hud(t) ? 'flex' : 'none' }),
  'brand-zh': (t) => ({ color: t.cardText }),
  'brand-en': (t) => ({ color: t.cardMuted }),
  'h1-zh': (t) => ({ color: t.pageText }),
  'h1-en': (t) => ({ color: t.pageMuted }),
  'h1-sub': (t) => ({ color: t.pageMuted }),
  'card-title': (t) => ({ color: t.cardText }),
  body: (t) => ({ color: t.cardText }),
  muted: (t) => ({ color: t.cardMuted }),
  'field-label': (t) => ({ color: t.cardText }),
  'stepper-value': (t) => ({ color: t.cardText }),
  status: (t) => ({ color: t.cardText }),
  'overlay-title': (t) => ({ color: t.cardText }),
  score: (t) => ({ color: t.cardText }),
  btn: (t) => control(t),
  'btn-primary': primary,
  // A secondary button that is the screen's main action now (as 2D's `primary` class).
  'btn--primary': primary,
  // A primary button shown as secondary (Replay of a completed lesson).
  'btn-primary--secondary': (t) => control(t),
  'lesson-step': (t) => control(t, 2),
  'lesson-step--done': (t) => ({ borderColor: t.highlight }),
  'step-check': (t) => ({ color: hud(t) ? t.fill : t.line }),
  scheme: (t) => control(t, 2),
  'scheme--on': (t) => ({ backgroundColor: t.fill, color: t.onFill, hover: { backgroundColor: t.fill } }),
  switcher: (t) => ({ backgroundColor: t.strip, borderColor: hud(t) ? '#4a4e57' : t.line }),
  choice: (t) => ({ color: t.stripText, hover: { backgroundColor: t.page } }),
  'choice--on': (t) => ({ backgroundColor: t.fill, color: t.onFill, hover: { backgroundColor: t.fill } }),
  pip: (t) => ({ borderColor: t.line, backgroundColor: t.card, borderRadius: hud(t) ? 0 : 6, transformRotateZ: hud(t) ? 45 : 0 }),
  'pip--done': (t) => ({ backgroundColor: t.line }),
  'pip--now': (t) => ({ backgroundColor: t.fill, borderColor: t.fill, transformScaleX: 1.25, transformScaleY: 1.25 }),
  mark: (t) => ({ backgroundColor: t.fill, borderRadius: hud(t) ? 0 : 17, transformRotateZ: hud(t) ? 45 : 0 }),
  'tut-step': (t) => ({ backgroundColor: t.control, color: t.controlText, borderRadius: t.controlRadius }),
  'tut-step--done': (t) => ({ backgroundColor: t.line, color: hud(t) ? t.onFill : t.card }),
  'tut-step--now': (t) => ({ backgroundColor: t.fill, color: t.onFill }),
  'debug-line': (t) => ({ color: t.cardMuted }),
};

interface Entry {
  element: ThemedElement;
  roles: string[];
  states: Set<string>;
  applied: PanelStyle[];
}

/** Restyles panel elements from theme tokens; one per panel. */
export class PanelTheme {
  private readonly entries = new Map<ThemedElement, Entry>();
  private tokens: ThemeTokens | null = null;

  /** Registers elements found by class name (`find` is the document's getElementsByClassName). */
  collect(find: (className: string) => readonly ThemedElement[]): void {
    for (const role of Object.keys(ROLES)) {
      if (role.includes('--')) continue;
      for (const element of find(role)) {
        const entry = this.entry(element);
        if (!entry.roles.includes(role)) entry.roles.push(role);
      }
    }
  }

  /** Applies the tokens to every registered element. */
  apply(tokens: ThemeTokens): void {
    this.tokens = tokens;
    for (const entry of this.entries.values()) this.restyle(entry);
  }

  /** Turns a state layer (`<role>--<state>`) on or off for one element. */
  state(element: ThemedElement | undefined | null, state: string, on: boolean): void {
    if (!element) return;
    const entry = this.entry(element);
    if (entry.states.has(state) === on) return;
    if (on) entry.states.add(state);
    else entry.states.delete(state);
    this.restyle(entry);
  }

  private entry(element: ThemedElement): Entry {
    let entry = this.entries.get(element);
    if (!entry) {
      entry = { element, roles: [], states: new Set(), applied: [] };
      this.entries.set(element, entry);
    }
    return entry;
  }

  private restyle(entry: Entry): void {
    const tokens = this.tokens;
    if (!tokens) return;
    if (entry.applied.length > 0) entry.element.classList.remove(...entry.applied);
    const next: PanelStyle[] = [];
    for (const role of entry.roles) {
      next.push(ROLES[role](tokens));
      for (const state of entry.states) {
        const layer = ROLES[`${role}--${state}`];
        if (layer) next.push(layer(tokens));
      }
    }
    entry.applied = next;
    if (next.length > 0) entry.element.classList.add(...next);
  }
}
