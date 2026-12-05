// ADR 0014: the AR panel mirrors the 2D screens at a size made for rays.
// These tests keep its targets at the ARCHITECTURE §2 minimum (0.09 m), its
// width at 1.1 m, its text inside the font atlas, and its theme layers working.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PANEL_UNIT_M } from '../../src/clients/ar/activities/card-layout';
import { panelText } from '../../src/clients/ar/ui/ar-copy';
import { PanelTheme, ROLES, type PanelStyle, type ThemedElement } from '../../src/clients/ar/ui/panel-theme';
import { resolveTheme } from '../../src/shared/ui/theme-tokens';

const uikitml = readFileSync(join(__dirname, '../../public/ui/avmt-workstation.uikitml'), 'utf8');
const style = uikitml.slice(uikitml.indexOf('<style>'), uikitml.indexOf('</style>'));
const rules = new Map([...style.matchAll(/\.([\w-]+) \{([^}]*)\}/g)].map(([, name, body]) => [name, body] as const));
const px = (body: string, prop: string): number | undefined => {
  const match = new RegExp(`(?:^|[; ])${prop}: (\\d+)px`).exec(body);
  return match ? Number(match[1]) : undefined;
};

describe('AR panel size (ADR 0014)', () => {
  it('every selectable class is at least 0.09 m tall', () => {
    const clickable = [...rules].filter(([, body]) => body.includes('cursor: pointer'));
    expect(clickable.map(([name]) => name).sort()).toEqual(['btn', 'choice', 'lesson-step', 'nav-item', 'scheme']);
    for (const [name, body] of [...clickable, ['icon-btn', rules.get('icon-btn') ?? ''] as const]) {
      const height = px(body, 'height');
      expect(height, name).toBeDefined();
      expect((height ?? 0) * PANEL_UNIT_M, name).toBeGreaterThanOrEqual(0.09 - 1e-9);
    }
  });

  it('is 1.1 m wide at the default size', () => {
    expect((px(rules.get('root') ?? '', 'width') ?? 0) * PANEL_UNIT_M).toBeCloseTo(1.1);
  });

  it('every themed role names a class the panel declares', () => {
    for (const role of Object.keys(ROLES).filter((name) => !name.includes('--'))) expect(rules.has(role), role).toBe(true);
  });
});

describe('panelText', () => {
  it('turns full-width punctuation into ASCII the atlas carries', () => {
    expect(panelText('退出这个练习？')).toBe('退出这个练习?');
    expect(panelText('第一周，第一到八天（草稿）。')).toBe('第一周, 第一到八天 (草稿).');
    expect(panelText('经典：深色背景上的浅色卡片。')).toBe('经典: 深色背景上的浅色卡片.');
    expect(panelText('Days 1–8 — draft…')).toBe('Days 1-8 - draft...');
  });
});

/** A UIKit-like element whose class list records what was added. */
function element(): ThemedElement & { styles: PanelStyle[] } {
  const styles: PanelStyle[] = [];
  return {
    styles,
    classList: {
      add: (...items) => styles.push(...(items as PanelStyle[])),
      remove: (...items) => {
        for (const item of items) styles.splice(styles.indexOf(item as PanelStyle), 1);
      },
      [Symbol.iterator]: () => styles[Symbol.iterator](),
    },
  };
}

describe('PanelTheme', () => {
  it('styles elements by role, swaps styles on a new theme and layers states', () => {
    const button = element();
    const theme = new PanelTheme();
    theme.collect((name) => (name === 'btn' ? [button] : []));
    theme.apply(resolveTheme('sao', 'dark'));
    expect(button.styles).toHaveLength(1);
    expect(button.styles[0]).toMatchObject({ backgroundColor: resolveTheme('sao', 'dark').control });

    theme.state(button, 'primary', true);
    expect(button.styles).toHaveLength(2);
    expect(button.styles[1]).toMatchObject({ backgroundColor: '#f5a800' });

    theme.apply(resolveTheme('jade', 'light'));
    expect(button.styles).toHaveLength(2);
    expect(button.styles[0]).toMatchObject({ borderRadius: resolveTheme('jade', 'light').controlRadius });

    theme.state(button, 'primary', false);
    expect(button.styles).toHaveLength(1);
  });
});
