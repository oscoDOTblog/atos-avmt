// The first phrases in 2D (ADR 0033): scenes, questions and answers.
import { expect, test, type Page } from '@playwright/test';
import { meetWeek1, navigate, skipWelcome } from './helpers';

const activity = (page: Page) => page.getByTestId('selection-activity');
const option = (page: Page, id: string) => page.locator(`[data-testid="activity-option"][data-concept="${id}"]`);

async function open(page: Page, step: string) {
  await navigate(page, 'foundations');
  await page.getByTestId(`step-${step}`).click();
}

/** English in an activity: a word of three Latin letters without tone marks outside the pinyin. */
async function english(page: Page) {
  const text = await activity(page).evaluate((root) => {
    const copy = root.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('.pinyin, [data-testid*="pinyin"], button:not([data-testid="activity-option"]), .topbar').forEach((e) => e.remove());
    return copy.textContent ?? '';
  });
  return text.match(/[A-Za-z]{3,}/g) ?? [];
}

test('Quick Reply asks a person, and the reply has to be true', async ({ page }) => {
  await skipWelcome(page);
  await meetWeek1(page);
  await open(page, 'phrases1-reply');
  await expect(activity(page)).toHaveAttribute('data-activity', 'quick-reply');
  let slipped = false;
  const replies: string[] = [];
  for (let i = 0; i < 8; i++) {
    await expect(activity(page)).toHaveAttribute('data-phase', 'answering');
    const prompt = page.getByTestId('activity-prompt');
    const asked = (await prompt.getAttribute('data-concept'))!.replace('phrase.are-you-', '');
    const person = (await prompt.getAttribute('data-person'))!.replace('vocab.', '');
    const right = asked === person ? 'phrase.yes' : 'phrase.no';
    replies.push(right);
    await expect(page.getByTestId('activity-option')).toHaveCount(2);
    await expect(page.locator('.option__hanzi')).toHaveText(['是。', '不是。']);
    expect(await english(page)).toEqual([]);
    const slip = !slipped;
    slipped = true;
    await option(page, slip ? (right === 'phrase.yes' ? 'phrase.no' : 'phrase.yes') : right).click();
    await expect(activity(page)).toHaveAttribute('data-phase', slip ? 'correction' : 'feedback');
    await expect(page.locator('.option--correct')).toHaveAttribute('data-concept', right);
    await page.getByTestId('activity-continue').click();
  }
  expect(replies.filter((r) => r === 'phrase.yes')).toHaveLength(4);
  // 0 of 8 count until the clips exist: a question without its sound shows pinyin, which is help.
  await expect(page.getByTestId('activity-result')).toContainText(/[07] \/ 8/);
});

test('scenes, replies and written phrases fit a phone, without English', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await skipWelcome(page);
  await meetWeek1(page);
  for (const step of ['phrases1-hunt', 'phrases1-reply', 'phrases1-read']) {
    await open(page, step);
    await expect(page.getByTestId('activity-option').first()).toBeVisible();
    expect(await english(page)).toEqual([]);
    // Text decodes out of random letters, which can be wider than the phrase (ADR 0026). Measure what stays.
    await expect(page.locator('[data-spawn]')).toHaveCount(0);
    for (const box of await page.getByTestId('activity-option').all()) {
      expect(await box.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    }
    // Nothing is cut off at the right edge of the card.
    expect(await activity(page).evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    await page.goto('/');
  }
});

test('a new learner who starts here meets the words first', async ({ page }) => {
  await skipWelcome(page);
  await open(page, 'phrases1-reply');
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('你');
});
