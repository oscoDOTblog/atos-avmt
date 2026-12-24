// A05 probes on the writing surface. CDP input emulation, not real pens.
import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { navigate, SAVE_DEBOUNCE_MS, skipWelcome } from './helpers';

async function openWriting(page: Page) {
  await skipWelcome(page);
  await navigate(page, 'writing');
  const canvas = page.getByTestId('drawing-canvas');
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  const at = (fx: number, fy: number) => ({ x: box.x + box.width * fx, y: box.y + box.height * fy });
  return { canvas, box, at };
}

const cdp = (page: Page): Promise<CDPSession> => page.context().newCDPSession(page);

test('A05: mouse strokes, undo, and no scroll while inking', async ({ page }) => {
  const { canvas, at } = await openWriting(page);
  expect(await canvas.evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');
  await page.mouse.move(at(0.2, 0.5).x, at(0.2, 0.5).y);
  await page.mouse.down();
  await page.mouse.move(at(0.8, 0.5).x, at(0.8, 0.5).y, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByTestId('stroke-count')).toHaveText('1');
  await expect(page.getByTestId('drawing-stats')).toContainText('mouse');
  await page.getByRole('button', { name: /Undo/ }).click();
  await expect(page.getByTestId('stroke-count')).toHaveText('0');
});

test('A05: pen strokes record pressure and later touch contacts are ignored', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP input emulation');
  const { at } = await openWriting(page);
  const session = await cdp(page);
  const pen = (type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', fx: number, fy: number, force: number) =>
    session.send('Input.dispatchMouseEvent', {
      type,
      ...at(fx, fy),
      button: 'left',
      buttons: type === 'mouseReleased' ? 0 : 1,
      clickCount: 1,
      pointerType: 'pen',
      force,
    });
  await pen('mousePressed', 0.5, 0.2, 0.6);
  for (let i = 1; i <= 6; i++) await pen('mouseMoved', 0.5, 0.2 + i * 0.1, 0.6);
  await pen('mouseReleased', 0.5, 0.8, 0);
  await expect(page.getByTestId('stroke-count')).toHaveText('1');
  await expect(page.getByTestId('drawing-stats')).toContainText('pen');
  await expect(page.getByTestId('drawing-stats')).toContainText('有 / yes');

  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', fx: number, fy: number) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ ...at(fx, fy), id: 1 }],
    });
  await touch('touchStart', 0.2, 0.2);
  await touch('touchMove', 0.3, 0.3);
  await touch('touchEnd', 0.3, 0.3);
  await expect(page.getByTestId('stroke-count')).toHaveText('1');
});

test('A05: touch strokes draw without scrolling the page', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP input emulation');
  const { at } = await openWriting(page);
  const scrollBefore = await page.evaluate(() => window.scrollY);
  const session = await cdp(page);
  const point = (fy: number) => ({ ...at(0.5, fy), id: 7 });
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0.2)] });
  for (let i = 1; i <= 6; i++) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(0.2 + i * 0.1)] });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.getByTestId('stroke-count')).toHaveText('1');
  await expect(page.getByTestId('drawing-stats')).toContainText('touch');
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
});

test('A05: pen-only setting ignores finger contact', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'CDP input emulation');
  await skipWelcome(page);
  await navigate(page, 'settings');
  await page.getByTestId('pen-preference').selectOption('pen-only');
  await page.waitForTimeout(SAVE_DEBOUNCE_MS);
  await navigate(page, 'writing');
  await expect(page.getByTestId('pen-only-note')).toBeVisible();
  const canvas = page.getByTestId('drawing-canvas');
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  const session = await cdp(page);
  const point = (fy: number) => ({ x: box.x + box.width / 2, y: box.y + box.height * fy, id: 3 });
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0.2)] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(0.6)] });
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.getByTestId('stroke-count')).toHaveText('0');
});

test('guided character practice includes standalone glyphs and preserves the free pad', async ({ page }) => {
  const { at } = await openWriting(page);
  await page.mouse.move(at(0.2, 0.5).x, at(0.2, 0.5).y);
  await page.mouse.down();
  await page.mouse.move(at(0.8, 0.5).x, at(0.8, 0.5).y, { steps: 8 });
  await page.mouse.up();
  const picker = page.getByTestId('trace-picker');
  await picker.locator('summary').click();
  await expect(picker.getByRole('button')).toHaveCount(50);
  await picker.getByRole('button', { name: '是', exact: true }).click();
  await expect(page.getByTestId('writing-activity')).toHaveAttribute('data-character', '是');
  await expect(page.getByTestId('writing-animated')).toHaveCount(9);
  await page.getByTestId('writing-start').click();
  await expect(page.getByTestId('writing-guide')).toBeVisible();
  await page.getByTestId('activity-skip').click();
  await expect(picker).toBeVisible();
  await expect(page.getByTestId('stroke-count')).toHaveText('1');
});
