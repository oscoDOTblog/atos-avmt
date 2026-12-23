// Days 9–14 (ADR 0024): places and colours are fixed cards, and close words are asked against each other.
import { expect, test } from '@playwright/test';
import { meetWeek1, navigate, nextWord, skipWelcome } from './helpers';

test.beforeEach(async ({ page }) => {
  await skipWelcome(page);
  await meetWeek1(page);
  await navigate(page, 'foundations');
});

test('上 can be turned; 左 and 右 cannot, because turning would swap them', async ({ page }) => {
  await page.getByTestId('step-d9-learn-a').click();
  const views = page.getByTestId('discovery-activity').getByTestId('object-view');
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('上');
  await expect(views).toHaveCount(1);
  await nextWord(page);
  await nextWord(page);
  for (const [hanzi, key] of [['左', 'left'], ['右', 'right']]) {
    await expect(page.getByTestId('discovery-hanzi')).toHaveText(hanzi);
    await expect(views).toHaveCount(0);
    await expect(page.getByTestId('discovery-activity').locator('.visual__image')).toHaveJSProperty('src', new URL(`/assets/cards/${key}.png`, page.url()).href);
    if (key === 'left') await nextWord(page);
  }
});

test('a colour question offers only colours', async ({ page }) => {
  await page.getByTestId('step-d11-hunt-b').click();
  await expect(page.getByTestId('selection-activity')).toHaveAttribute('data-phase', 'answering');
  const pictures = page.getByTestId('activity-option').locator('img');
  await expect(pictures).toHaveCount(4);
  for (const src of await pictures.evaluateAll((all) => all.map((img) => (img as HTMLImageElement).src))) {
    expect(src).toMatch(/\/(red|blue|green|yellow|black|white)\.png$/);
  }
});

test('the picture beside the writing sheet is large enough to recognise', async ({ page }) => {
  await page.getByTestId('step-d9-write').click();
  const picture = await page.getByTestId('writing-prompt').getByTestId('object-view').boundingBox();
  expect(picture?.width).toBeGreaterThan(90);
  const sound = await page.getByTestId('writing-prompt').locator('.writing__sound').boundingBox();
  expect(sound?.width).toBeCloseTo(sound?.height ?? 0, 0);
});
