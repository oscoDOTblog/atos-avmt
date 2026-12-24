// Text decoding into place in activities (ADR 0026).
import { expect, test, type Page } from '@playwright/test';
import { meetWeek1, navigate, skipWelcome } from './helpers';

test.use({ serviceWorkers: 'block' });

/** Records every element that spawns, with its real text while it does. */
async function open(page: Page): Promise<() => Promise<{ on: string; text: string }[]>> {
  await page.addInitScript(() => {
    if ('speechSynthesis' in window) speechSynthesis.getVoices = () => [];
    const log: { on: string; text: string }[] = [];
    Object.assign(window, { spawnLog: log });
    new MutationObserver((records) => {
      for (const { target, oldValue } of records) {
        const el = target as HTMLElement;
        if (oldValue === null && el.dataset.spawn !== undefined) log.push({ on: el.className, text: el.textContent!.trim() });
      }
    }).observe(document, { subtree: true, attributeFilter: ['data-spawn'], attributeOldValue: true });
  });
  await page.route('**/assets/audio/zh/**', (route) => route.abort());
  await skipWelcome(page);
  await meetWeek1(page);
  await navigate(page, 'foundations');
  return () => page.evaluate(() => (window as unknown as { spawnLog: { on: string; text: string }[] }).spawnLog);
}

const settled = (page: Page) => expect(page.locator('[data-spawn]')).toHaveCount(0);

test('a new word spawns in, and spawns again for the next word', async ({ page }) => {
  const log = await open(page);
  await page.getByTestId('step-d1-objects').click();
  const word = page.getByTestId('discovery-hanzi');
  await expect(word).toHaveText('苹果');
  await settled(page);
  await expect(page.getByTestId('discovery-activity')).toHaveAttribute('data-inspected', 'true');
  await page.getByTestId('discovery-next').click();
  await expect(word).toHaveText('水');
  await settled(page);
  expect((await log()).filter((e) => e.on.includes('discovery__hanzi')).map((e) => e.text)).toEqual(['苹果', '水']);
});

test('answers spawn with their question and can be pressed at once', async ({ page }) => {
  const log = await open(page);
  await page.getByTestId('step-d1-character-smash').click();
  const activity = page.getByTestId('selection-activity');
  await expect(activity).toHaveAttribute('data-phase', 'answering');
  const target = await page.getByTestId('activity-prompt').getAttribute('data-concept');
  // Without waiting for the text to settle.
  await page.locator(`.option[data-concept="${target}"]`).dispatchEvent('click');
  await expect(activity).toHaveAttribute('data-phase', 'feedback');
  const options = await page.getByTestId('activity-option').count();
  expect((await log()).filter((e) => e.on === 'option__hanzi')).toHaveLength(options);
});

test('reduced motion shows the text at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const log = await open(page);
  await page.getByTestId('step-d1-objects').click();
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('苹果');
  await expect(page.getByTestId('discovery-activity')).toHaveAttribute('data-inspected', 'true');
  expect(await log()).toEqual([]);
});

test('the animations toggle in Settings turns it off', async ({ page }) => {
  const log = await open(page);
  await navigate(page, 'settings');
  await page.getByTestId('animations').uncheck();
  await navigate(page, 'foundations');
  await page.getByTestId('step-d1-objects').click();
  await expect(page.getByTestId('discovery-activity')).toHaveAttribute('data-inspected', 'true');
  expect(await log()).toEqual([]);
});
