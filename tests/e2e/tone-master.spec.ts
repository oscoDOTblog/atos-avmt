// Tone Master in 2D (ADR 0025): meet the tones, then choose the shape of a word that is heard.
import { expect, test, type Page } from '@playwright/test';
import { meetWeek1, navigate, nextWord, skipWelcome } from './helpers';

const TONES: Record<string, string> = { cat: '1', tea: '2', horse: '3', big: '4', eight: '1', person: '2', five: '3', six: '4', seven: '1', door: '2', water: '3', moon: '4' };
const activity = (page: Page) => page.getByTestId('selection-activity');
const asked = async (page: Page) => (await page.getByTestId('activity-prompt').getAttribute('data-concept'))!.replace('vocab.', '');

test.beforeEach(async ({ page }) => {
  await skipWelcome(page);
});

test('the four tones are shown with known words, then two shapes are offered', async ({ page }) => {
  await meetWeek1(page, ['d10-tones']);
  await navigate(page, 'foundations');
  await page.getByTestId('step-d10-tones').click();
  const card = page.getByTestId('discovery-activity');
  for (const [hanzi, label] of [['猫', '第一声 / First tone'], ['茶', '第二声 / Second tone'], ['马', '第三声 / Third tone'], ['大', '第四声 / Fourth tone']]) {
    await expect(card.getByTestId('discovery-hanzi')).toHaveText(hanzi);
    await expect(card.getByTestId('discovery-tones')).toHaveAttribute('aria-label', label);
    await expect(card.getByTestId('discovery-pinyin')).toHaveCount(0);
    await nextWord(page);
  }
  await expect(activity(page)).toHaveAttribute('data-phase', 'answering');
  await expect(page.getByTestId('activity-option')).toHaveCount(2);
  // Nothing in the question gives the tone away.
  await expect(activity(page).locator('.hanzi, .pinyin')).toHaveCount(0);
});

test('a right shape counts, a wrong one shows the right one, and both move on', async ({ page }) => {
  await meetWeek1(page);
  await navigate(page, 'foundations');
  await page.getByTestId('step-d11-tones').click();
  await expect(activity(page)).toHaveAttribute('data-activity', 'tone-master');
  for (let i = 0; i < 8; i++) {
    await expect(activity(page)).toHaveAttribute('data-phase', 'answering');
    const options = page.getByTestId('activity-option');
    await expect(options).toHaveCount(4);
    await expect(options.nth(2)).toHaveAttribute('aria-label', '第三声 / Third tone');
    const right = `tone:${TONES[await asked(page)]}`;
    const wrong = right === 'tone:1' ? 'tone:2' : 'tone:1';
    await page.locator(`[data-testid="activity-option"][data-concept="${i === 0 ? wrong : right}"]`).click();
    await expect(activity(page)).toHaveAttribute('data-phase', i === 0 ? 'correction' : 'feedback');
    await expect(page.locator('.option--correct')).toHaveAttribute('data-concept', right);
    await expect(page.getByTestId('activity-feedback').locator('.hanzi')).toBeVisible();
    await page.getByTestId('activity-continue').click();
  }
  await expect(page.getByTestId('activity-result')).toContainText('7 / 8');
});

test('two-syllable words offer pairs of tones, and the neutral tone is met first', async ({ page }) => {
  await meetWeek1(page, ['d13-tones']);
  await navigate(page, 'foundations');
  await page.getByTestId('step-d13-tones').click();
  await expect(page.getByTestId('discovery-tones')).toHaveAttribute('aria-label', '第三声、轻声 / Third tone, neutral tone');
  await nextWord(page);
  await expect(activity(page)).toHaveAttribute('data-phase', 'answering');
  const options = page.getByTestId('activity-option');
  await expect(options).toHaveCount(4);
  for (const label of await options.evaluateAll((all) => all.map((o) => o.getAttribute('aria-label')))) expect(label).toContain('、');
});
