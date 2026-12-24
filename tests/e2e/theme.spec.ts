// Colour schemes (docs/adr/0005-sao-color-schemes.md): SAO is the default,
// Jade is selectable in Settings, the choice persists, and every visible text
// element meets WCAG AA contrast (4.5:1) against its rendered background in
// both schemes. Simulated browser only; real-display review is still manual.
import { expect, test, type Page } from '@playwright/test';
import { meetWeek1, navigate, SAVE_DEBOUNCE_MS, skipWelcome } from './helpers';

interface ContrastFailure {
  text: string;
  ratio: number;
  fg: string;
  bg: string;
}

/** Measures the contrast of each visible, enabled element with its own text. */
async function lowContrast(page: Page): Promise<ContrastFailure[]> {
  // Text is measured once it has settled (ADR 0026).
  await expect(page.locator('[data-spawn]')).toHaveCount(0);
  return page.evaluate(() => {
    const parse = (value: string): number[] => {
      const m = value.match(/rgba?\(([^)]+)\)/);
      if (!m) return [0, 0, 0, 0];
      const parts = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return [parts[0], parts[1], parts[2], parts[3] ?? 1];
    };
    const lum = ([r, g, b]: number[]) => {
      const c = [r, g, b].map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const failures: ContrastFailure[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
      const own = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent?.trim() ?? '')
        .join('');
      if (!own || el.closest('[aria-hidden="true"], .visually-hidden, :disabled, .scene')) continue;
      // Labels of disabled inputs are inactive components (WCAG 1.4.3 exception).
      if (el.closest('label')?.querySelector(':disabled')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden') continue;
      let fg = parse(style.color);
      let opacity = 1;
      let bg: number[] | null = null;
      for (let node: HTMLElement | null = el; node; node = node.parentElement) {
        const s = getComputedStyle(node);
        opacity *= Number(s.opacity);
        const color = parse(s.backgroundColor);
        if (color[3] > 0.5) {
          bg = color;
          break;
        }
      }
      bg ??= parse(getComputedStyle(document.documentElement).backgroundColor);
      const alpha = fg[3] * opacity;
      fg = fg.slice(0, 3).map((v, i) => v * alpha + bg![i] * (1 - alpha));
      const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
      const ratio = (hi + 0.05) / (lo + 0.05);
      if (ratio < 4.5) {
        failures.push({ text: own.slice(0, 40), ratio: Math.round(ratio * 100) / 100, fg: fg.map(Math.round).join(','), bg: bg.slice(0, 3).join(',') });
      }
    }
    return failures;
  });
}

type Scheme = 'sao' | 'sakura' | 'azure' | 'emerald' | 'vermilion' | 'violet' | 'jade';

async function chooseScheme(page: Page, scheme: Scheme): Promise<void> {
  await navigate(page, 'settings');
  await page.getByTestId(`color-scheme-${scheme}`).check();
  await expect(page.locator('html')).toHaveAttribute('data-scheme', scheme);
  await expect(page.locator('html')).toHaveAttribute('data-look', scheme === 'jade' ? 'classic' : 'hud');
}

test('SAO is the default scheme on first launch', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('welcome-skip')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-scheme', 'sao');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#2f2f33');
  expect(await lowContrast(page)).toEqual([]);
});

test('the scheme preset persists across reload', async ({ page }) => {
  await skipWelcome(page);
  await chooseScheme(page, 'jade');
  await expect(page.getByTestId('color-scheme-detail')).toContainText('Jade');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#223a30');
  await page.waitForTimeout(SAVE_DEBOUNCE_MS);
  await page.reload();
  await expect(page.getByTestId('settings-screen')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-scheme', 'jade');
  await expect(page.getByTestId('color-scheme-jade')).toBeChecked();
});

const SCHEMES: readonly Scheme[] = ['sao', 'sakura', 'azure', 'emerald', 'vermilion', 'violet', 'jade'];

test('the header toggle switches light/dark and the choice persists', async ({ page }) => {
  await skipWelcome(page);
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-mode', 'dark');
  await expect(page.getByTestId('mode-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('mode-toggle').click();
  await expect(html).toHaveAttribute('data-mode', 'light');
  await expect(page.getByTestId('mode-toggle')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#e7e8ec');
  await page.waitForTimeout(SAVE_DEBOUNCE_MS);
  await page.reload();
  await expect(html).toHaveAttribute('data-mode', 'light');
  await navigate(page, 'settings');
  await expect(page.getByTestId('appearance-light')).toBeChecked();
});

test('dark mode darkens the cards; classic keeps light cards on a dark page', async ({ page }) => {
  await skipWelcome(page);
  const lightness = () =>
    page.locator('.card').first().evaluate((el) => {
      const [r, g, b] = getComputedStyle(el).backgroundColor.match(/[\d.]+/g)!.map(Number);
      return (r + g + b) / 3;
    });
  expect(await lightness()).toBeLessThan(90);
  await navigate(page, 'settings');
  await page.getByTestId('appearance-classic').check();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'classic');
  expect(await lightness()).toBeGreaterThan(200);
  // The header button treats classic as dark and switches to light.
  await expect(page.getByTestId('mode-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('mode-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
});

test('System appearance follows the OS setting live', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await skipWelcome(page);
  await navigate(page, 'settings');
  await page.getByTestId('appearance-system').check();
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-mode', 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(html).toHaveAttribute('data-mode', 'dark');
});

for (const scheme of SCHEMES) {
  for (const mode of ['dark', 'light', 'classic'] as const) {
    test(`A24: text contrast meets 4.5:1 on every screen (${scheme}, ${mode})`, async ({ page }) => {
      // No speech voices: audio prompts take the deterministic fallback path.
      await page.addInitScript(() => {
        if ('speechSynthesis' in window) speechSynthesis.getVoices = () => [];
      });
      test.setTimeout(60_000);
      await skipWelcome(page);
      await meetWeek1(page);
      await chooseScheme(page, scheme);
      await page.getByTestId(`appearance-${mode}`).check();
      await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
      const results: Record<string, ContrastFailure[]> = {};
      for (const route of ['home', 'settings', 'progress', 'writing', 'foundations', 'tutorial']) {
        await navigate(page, route);
        await expect(page.locator('main h1')).toBeVisible();
        if (route === 'tutorial') await page.getByTestId('tutorial-begin').click();
        results[route] = await lowContrast(page);
      }
      // Activity states (M2): discovery card, question, correction and feedback.
      await navigate(page, 'foundations');
      await page.getByTestId('step-d1-objects').click();
      await expect(page.locator('[data-inspected="true"]')).toBeVisible();
      results.discovery = await lowContrast(page);
      await page.getByTestId('activity-exit').click();
      results['exit-confirm'] = await lowContrast(page);
      await page.getByTestId('exit-leave').click();
      await page.getByTestId('step-d1-character-smash').click();
      const activity = page.getByTestId('selection-activity');
      await expect(activity).toHaveAttribute('data-phase', 'answering');
      await page.getByTestId('activity-pinyin').click(); // option pinyin is checked too (ADR 0007)
      const target = await page.getByTestId('activity-prompt').getAttribute('data-concept');
      await page.locator(`.option:not([data-concept="${target}"])`).first().click();
      await expect(activity).toHaveAttribute('data-phase', 'correction');
      results['smash-correction'] = await lowContrast(page);
      await page.getByTestId('activity-continue').click();
      await expect(activity).toHaveAttribute('data-phase', 'answering');
      const next = await page.getByTestId('activity-prompt').getAttribute('data-concept');
      await page.locator(`.option[data-concept="${next}"]`).click();
      await expect(activity).toHaveAttribute('data-phase', 'feedback');
      results['smash-feedback'] = await lowContrast(page);
      await page.getByTestId('activity-pause').click();
      results.paused = await lowContrast(page);
      const failures = Object.entries(results).filter(([, list]) => list.length > 0);
      expect(failures).toEqual([]);
    });
  }
}
