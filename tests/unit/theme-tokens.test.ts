// ADR 0014: the AR client takes its colours from src/shared/ui/theme-tokens.ts,
// the 2D client from theme.css. These tests keep the two one design: every
// preset value the tokens use must match the stylesheet.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COLOR_SCHEMES } from '../../src/shared/storage/settings';
import { mix, resolveMode, resolveTheme, SCHEME_PRESETS } from '../../src/shared/ui/theme-tokens';
import { COLOR_SCHEME_OPTIONS } from '../../src/shared/ui/schemes';

const css = readFileSync(join(__dirname, '../../src/clients/web/theme.css'), 'utf8');

/** Custom properties declared in the first block whose selector is exactly `selector`. */
function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  const body = css.slice(start, css.indexOf('}', start));
  const props: Record<string, string> = {};
  for (const [, name, value] of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) props[name] = value.trim();
  return props;
}

describe('theme tokens (ADR 0014)', () => {
  it('has a preset for every colour scheme, matching the 2D scheme list', () => {
    expect(Object.keys(SCHEME_PRESETS).sort()).toEqual([...COLOR_SCHEMES].sort());
    for (const option of COLOR_SCHEME_OPTIONS) expect(SCHEME_PRESETS[option.id].look).toBe(option.look);
  });

  it('HUD presets match theme.css', () => {
    for (const preset of Object.values(SCHEME_PRESETS).filter((p) => p.look === 'hud')) {
      const props = block(`:root[data-scheme='${preset.id}']`);
      expect(props['--hud-base'], preset.id).toBe(preset.base);
      expect(props['--surface'], preset.id).toBe(preset.strip);
      expect(props['--accent-fill'], preset.id).toBe(preset.fill);
      expect(props['--hud-tint'], preset.id).toBe(preset.tint);
      expect(props['--panel-accent'], preset.id).toBe(preset.deep);
    }
  });

  it('jade matches the classic palette in theme.css', () => {
    const light = block(':root');
    const dark = block(":root[data-scheme='jade']:is([data-mode='dark'], [data-mode='classic'])");
    const day = resolveTheme('jade', 'light');
    const night = resolveTheme('jade', 'dark');
    expect(day.page).toBe(light['--bg']);
    expect(day.card).toBe(light['--surface']);
    expect(day.cardText).toBe(light['--text']);
    expect(day.fill).toBe(light['--accent']);
    expect(night.page).toBe(dark['--bg']);
    expect(night.card).toBe(dark['--surface']);
    expect(night.cardText).toBe(dark['--text']);
    expect(night.highlight).toBe(dark['--gold']);
    expect(resolveTheme('jade', 'classic')).toEqual({ ...night, mode: 'classic' });
  });

  it('mixes colours like CSS color-mix in sRGB', () => {
    expect(mix('#2f2f33', 93, '#ffffff')).toBe('#3e3e41');
    expect(mix('#ffffff', 50, '#000000')).toBe('#808080');
  });

  it('resolves the appearance as 2D does', () => {
    expect(resolveMode('system', true)).toBe('dark');
    expect(resolveMode('system', false)).toBe('light');
    expect(resolveMode('classic', false)).toBe('classic');
    // Dark SAO: dark cards on a darker page; classic: light cards on the backdrop.
    expect(resolveTheme('sao', 'dark')).toMatchObject({ card: '#3e3e41', cardText: '#f4f4f5', line: '#f5a800', onFill: '#232529' });
    expect(resolveTheme('sao', 'classic')).toMatchObject({ page: '#2f2f33', card: '#f4f4f5', line: '#8a5a00' });
  });
});
