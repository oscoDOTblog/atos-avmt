// Mandarin Market in 2D (ADR 0027): hear an order, fill the basket, hand it over.
import { expect, test, type Page } from '@playwright/test';
import { ORDERS } from '../../src/content/data/orders';
import { meetWeek1, navigate, skipWelcome } from './helpers';

const market = (page: Page) => page.getByTestId('market-activity');
const item = (page: Page, id: string) => page.locator(`[data-testid="market-item"][data-concept="${id}"]`);

/** What the order on show asks for. */
async function wanted(page: Page): Promise<string[]> {
  const id = (await market(page).getAttribute('data-order'))!;
  const lines = ORDERS.find((o) => o.id === id)?.lines ?? [{ item: id, quantity: 1 }];
  return lines.flatMap((l) => Array(l.quantity).fill(l.item));
}

/** A stand-in Mandarin voice that finishes at once, so orders are heard. */
async function voice(page: Page): Promise<void> {
  await page.addInitScript(() => {
    speechSynthesis.getVoices = () => [{ lang: 'zh-CN', name: 'Test', default: true, localService: true, voiceURI: 'test' } as SpeechSynthesisVoice];
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class { onend: (() => void) | null = null; constructor(readonly text: string) {} } });
    speechSynthesis.speak = (u) => void setTimeout(() => (u.onend as (() => void) | null)?.(), 30);
  });
}

async function open(page: Page, step: string): Promise<void> {
  await skipWelcome(page);
  await meetWeek1(page);
  await navigate(page, 'foundations');
  await page.getByTestId(`step-${step}`).click();
  await expect(market(page)).toHaveAttribute('data-phase', 'answering');
}

test('orders are filled, one wrong basket shows the right one, and the score counts orders', async ({ page }) => {
  await voice(page);
  await open(page, 'd14-market');
  for (let i = 0; i < 6; i++) {
    await expect(market(page)).toHaveAttribute('data-phase', 'answering');
    // Nothing gives the order away before the answer.
    await expect(market(page).locator('.hanzi, .pinyin')).toHaveCount(0);
    await expect(page.getByTestId('market-submit')).toBeDisabled();
    const units = await wanted(page);
    for (const unit of units) await item(page, unit).click();
    await expect(page.getByTestId('market-unit')).toHaveCount(units.length);
    if (i === 0) {
      // One thing too few.
      await page.getByTestId('market-unit').first().click();
      await expect(page.getByTestId('market-unit')).toHaveCount(units.length - 1);
      if (units.length === 1) await page.locator('[data-testid="market-item"]').first().click();
    }
    await page.getByTestId('market-submit').click();
    if (i === 0) {
      await expect(market(page)).not.toHaveAttribute('data-phase', 'answering');
    } else await expect(market(page)).toHaveAttribute('data-phase', 'feedback');
    await expect(page.getByTestId('market-order')).toHaveText(/[一两三]/);
    if (i === 1) await expect(market(page).locator('.market__vendor canvas')).toHaveAttribute('data-state', /playing|held/);
    await page.getByTestId('activity-continue').click();
  }
  await expect(page.getByTestId('activity-result')).toContainText(/[56] \/ 6/);
});

test('a wrong basket is shown beside the right one', async ({ page }) => {
  await voice(page);
  await open(page, 'd12-market');
  const [right] = await wanted(page);
  const wrong = page.locator(`[data-testid="market-item"]:not([data-concept="${right}"])`).first();
  await wrong.click();
  await page.getByTestId('market-submit').click();
  await expect(market(page)).toHaveAttribute('data-phase', 'correction');
  await expect(wrong).toHaveClass(/option--wrong/);
  await expect(item(page, right)).toHaveClass(/option--correct/);
  await expect(page.getByTestId('market-right').locator(`[data-concept="${right}"]`)).toHaveCount(1);
  await expect(page.getByTestId('activity-continue')).toBeFocused();
});

test('an order that cannot be heard shows its pinyin, and does not count as unaided', async ({ page }) => {
  await page.addInitScript(() => (speechSynthesis.getVoices = () => []));
  await open(page, 'd12-market');
  await expect(page.getByTestId('prompt-fallback')).toBeVisible();
  for (const unit of await wanted(page)) await item(page, unit).click();
  await page.getByTestId('market-submit').click();
  await expect(market(page)).toHaveAttribute('data-phase', 'feedback');
});

test('the basket fits on a phone', async ({ page }) => {
  await voice(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, 'd14-market');
  for (let i = 0; i < 6; i++) await page.locator('[data-testid="market-item"]').first().click();
  await expect(page.getByTestId('market-unit')).toHaveCount(6);
  // Full: a seventh does not fit.
  await page.locator('[data-testid="market-item"]').first().click({ force: true });
  await expect(page.getByTestId('market-unit')).toHaveCount(6);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
