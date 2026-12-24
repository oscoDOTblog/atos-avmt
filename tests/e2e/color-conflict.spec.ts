// Color Conflict in 2D (ADR 0028): read the word, or name the paint.
import { expect, test, type Page } from '@playwright/test';
import { meetWeek1, navigate, skipWelcome } from './helpers';

const activity = (page: Page) => page.getByTestId('selection-activity');
const option = (page: Page, id: string) => page.locator(`[data-testid="activity-option"][data-concept="${id}"]`);

/** What each rule makes right for the question on screen. */
async function read(page: Page) {
  const sheet = page.getByTestId('color-prompt');
  const rule = await sheet.getAttribute('data-rule');
  const ink = await sheet.getAttribute('data-ink');
  const word = (await page.getByTestId('activity-prompt').getAttribute('data-concept'))!;
  return { rule, conflict: ink !== null, right: rule === 'ink' && ink ? ink : word, lure: rule === 'ink' ? word : ink };
}

test.beforeEach(async ({ page }) => {
  await skipWelcome(page);
  await meetWeek1(page);
  await navigate(page, 'foundations');
  await page.getByTestId('step-d11-conflict').click();
  await expect(activity(page)).toHaveAttribute('data-activity', 'color-conflict');
});

test('words are answered with paint and paint with words, and a slip shows the right answer', async ({ page }) => {
  const course: string[] = [];
  let slipped = 0;
  for (let i = 0; i < 12; i++) {
    await expect(activity(page)).toHaveAttribute('data-phase', 'answering');
    const { rule, conflict, right, lure } = await read(page);
    course.push(`${rule}${conflict ? '!' : ''}`);
    await expect(page.getByTestId('activity-option')).toHaveCount(4);
    await expect(page.locator('.option__hanzi')).toHaveCount(rule === 'ink' ? 4 : 0);
    // No written help, and nothing in English, before the answer.
    await expect(activity(page).locator('.pinyin')).toHaveCount(0);
    const slip = conflict && slipped < 2;
    if (slip) slipped++;
    await option(page, slip ? lure! : right).click();
    await expect(activity(page)).toHaveAttribute('data-phase', slip ? 'correction' : 'feedback');
    await expect(page.locator('.option--correct')).toHaveAttribute('data-concept', right);
    await page.getByTestId('activity-continue').click();
  }
  expect(course.slice(0, 8)).toEqual(['word', 'word', 'ink', 'ink', 'word!', 'word!', 'ink!', 'ink!']);
  expect(new Set(course.slice(8))).toEqual(new Set(['word!', 'ink!']));
  await expect(page.getByTestId('activity-result')).toContainText('10 / 12');
});

test('pinyin helps with what has to be read', async ({ page }) => {
  await page.getByTestId('activity-pinyin').click();
  await expect(page.getByTestId('prompt-pinyin')).toHaveText(/sè$/);
  for (let i = 0; i < 2; i++) await page.getByTestId('activity-skip').click();
  await expect(page.getByTestId('color-prompt')).toHaveAttribute('data-rule', 'ink');
  await page.getByTestId('activity-pinyin').click();
  await expect(page.getByTestId('option-pinyin')).toHaveCount(4);
  await expect(page.getByTestId('prompt-pinyin')).toHaveCount(0);
});
