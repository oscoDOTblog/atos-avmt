// Turning and zooming 3D objects in 2D (ADR 0021). Software rendering and
// simulated input: this proves the wiring, not touch feel or frame rate.
import { expect, test, type Page } from '@playwright/test';
import { meetWeek1, navigate, skipWelcome } from './helpers';

test.use({ serviceWorkers: 'block' });

test.beforeEach(async ({ page }) => {
  await page.route('**/assets/audio/zh/**', (route) => route.abort());
  await page.addInitScript(() => {
    if ('speechSynthesis' in window) speechSynthesis.getVoices = () => [];
  });
  await skipWelcome(page);
  await meetWeek1(page);
  await navigate(page, 'foundations');
});

const stage = (page: Page) => page.getByTestId('object-stage');
const pose = async (page: Page) => {
  const read = async (name: string) => Number(await stage(page).getAttribute(`data-${name}`));
  return { azimuth: await read('azimuth'), elevation: await read('elevation'), zoom: await read('zoom') };
};

async function openApple(page: Page): Promise<void> {
  await page.getByTestId('step-d1-objects').click();
  await expect(stage(page)).toHaveAttribute('data-ready', 'true');
  await expect(stage(page)).toHaveAttribute('data-zoom', '1');
}

test('an object turns by dragging and zooms by wheel, buttons and keys, then resets', async ({ page }) => {
  await openApple(page);
  await expect(page.getByTestId('object-view').locator('canvas')).toBeVisible();
  await expect(page.getByTestId('object-view').locator('.visual__image')).toBeHidden();
  await expect(page.getByTestId('object-cue')).toBeVisible();
  const start = await pose(page);

  const view = page.getByTestId('object-view');
  await view.scrollIntoViewIfNeeded();
  const box = (await view.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 20, { steps: 6 });
  await page.mouse.up();
  await expect.poll(async () => (await pose(page)).azimuth).not.toBe(start.azimuth);
  await expect(page.getByTestId('object-cue')).toHaveCount(0);

  await page.getByTestId('object-reset').click();
  await expect.poll(() => pose(page)).toEqual(start);
  await page.getByTestId('object-zoom-in').click();
  await expect.poll(async () => (await pose(page)).zoom).toBeGreaterThan(1.2);
  // Zoom stops at its limits.
  for (let i = 0; i < 12; i++) await page.getByTestId('object-zoom-out').click();
  await expect.poll(async () => (await pose(page)).zoom).toBe(0.6);
  await view.hover();
  await page.mouse.wheel(0, -400);
  await expect.poll(async () => (await pose(page)).zoom).toBeGreaterThan(0.6);

  await view.focus();
  await page.keyboard.press('0');
  await expect.poll(() => pose(page)).toEqual(start);
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await pose(page)).azimuth).toBe(start.azimuth + 15);
  await page.keyboard.press('+');
  await expect.poll(async () => (await pose(page)).zoom).toBeGreaterThan(1.2);
});

test('the next word shows its own object from its own starting angle', async ({ page }) => {
  await openApple(page);
  await page.getByTestId('object-zoom-in').click();
  await page.getByTestId('discovery-next').click();
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('水');
  await expect(stage(page)).toHaveAttribute('data-ready', 'true');
  await expect(stage(page)).toHaveAttribute('data-zoom', '1');
  await expect(page.getByTestId('object-view').locator('canvas')).toHaveCount(1);
});

test('pinching zooms without turning a touch into a replay', async ({ page, browserName }, info) => {
  test.skip(browserName !== 'chromium' || info.project.name !== 'tablet-touch', 'needs touch');
  await openApple(page);
  const box = (await page.getByTestId('object-view').boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const touch = await page.context().newCDPSession(page);
  const points = (gap: number) => [{ x: x - gap, y, id: 1 }, { x: x + gap, y, id: 2 }];
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(20) });
  for (const gap of [30, 40, 50, 60]) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(gap) });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await pose(page)).zoom).toBeGreaterThan(1.5);
});

test('the picture stays when the model cannot be loaded, and pictures without a model are unchanged', async ({ page }) => {
  await page.route('**/assets/models/*.glb', (route) => route.abort());
  await page.getByTestId('step-d1-objects').click();
  const discovery = page.getByTestId('discovery-activity');
  await expect(stage(page)).toHaveCount(0);
  await expect(discovery.locator('.discovery__card .visual__image')).toBeVisible();
  await expect(discovery).toHaveAttribute('data-inspected', 'true');
  await page.getByTestId('activity-exit').click();
  await page.getByTestId('exit-leave').click();
  await page.getByTestId('step-d4-learn-a').click();
  await expect(discovery.locator('.discovery__card .visual__image')).toBeVisible();
  await expect(stage(page)).toHaveCount(0);
});

test('every object in the Week 1 lessons loads', async ({ page }) => {
  for (const [step, words] of [['d1-objects', 3], ['d2-objects', 5], ['d5-learn-a', 5], ['d5-learn-b', 5], ['d6-learn-a', 5], ['d6-learn-b', 5]] as const) {
    await page.getByTestId(`step-${step}`).click();
    for (let i = 0; i < words; i++) {
      await expect(page.getByTestId('discovery-activity')).toHaveAttribute('data-inspected', 'true');
      if ((await stage(page).count()) > 0) {
        await expect(stage(page)).toHaveAttribute('data-ready', 'true');
        if (process.env.SHOTS) await page.getByTestId('discovery-activity').screenshot({ path: `/tmp/shots/${step}-${i}.png` });
      }
      await page.getByTestId('discovery-next').click();
    }
    await expect(page.getByTestId('activity-result')).toBeVisible();
    await page.getByTestId('result-back').click();
  }
});
