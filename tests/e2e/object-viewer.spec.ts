// Turning and zooming 3D objects in 2D (ADR 0021). Software rendering and
// simulated input: this proves the wiring, not touch feel or frame rate.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { meetWeek1, navigate, nextWord, skipWelcome } from './helpers';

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

/** The large object in Object Discovery. */
const stage = (page: Page) => page.getByTestId('object-stage').getByTestId('object-view');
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
  await expect(stage(page).locator('canvas')).toBeVisible();
  await expect(stage(page).locator('.visual__image')).toBeHidden();
  await expect(page.getByTestId('object-cue')).toBeVisible();
  const start = await pose(page);

  const view = stage(page);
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

  await page.getByTestId('object-keys').focus();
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
  await expect(stage(page).locator('canvas')).toHaveCount(1);
});

test('pinching zooms without turning a touch into a replay', async ({ page, browserName }, info) => {
  test.skip(browserName !== 'chromium' || info.project.name !== 'tablet-touch', 'needs touch');
  await openApple(page);
  const box = (await stage(page).boundingBox())!;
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
      await nextWord(page);
    }
    await expect(page.getByTestId('activity-result')).toBeVisible();
    await page.getByTestId('result-back').click();
  }
});

/** Drags across an element, from its middle. */
async function drag(page: Page, target: Locator): Promise<void> {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 30, y + 4, { steps: 5 });
  await page.mouse.up();
}

test('in a question, dragging an object turns it without answering, and a press answers', async ({ page }) => {
  await page.getByTestId('step-d2-sound-hunt').click();
  await page.getByTestId('activity-start').click();
  const activity = page.getByTestId('selection-activity');
  await expect(activity).toHaveAttribute('data-phase', 'answering');
  const target = await page.getByTestId('activity-prompt').getAttribute('data-concept');
  const options = page.getByTestId('activity-option');
  await expect(options.locator('[data-ready="true"]')).toHaveCount(4);

  // Both a right and a wrong option can be turned.
  for (const option of [options.and(page.locator(`[data-concept="${target}"]`)), options.and(page.locator(`:not([data-concept="${target}"])`)).first()]) {
    const view = option.getByTestId('object-view');
    const before = await view.getAttribute('data-azimuth');
    await drag(page, view);
    await expect(view).not.toHaveAttribute('data-azimuth', before!);
    await expect(activity).toHaveAttribute('data-phase', 'answering');
  }
  // The wheel scrolls the page rather than zooming a tile.
  await options.first().hover();
  await page.mouse.wheel(0, -100);
  await expect(options.first().getByTestId('object-view')).toHaveAttribute('data-zoom', '1');

  await options.and(page.locator(`[data-concept="${target}"]`)).click();
  await expect(activity).toHaveAttribute('data-phase', 'feedback');
});

test('a drag that ends outside its tile does not answer either', async ({ page }) => {
  await page.getByTestId('step-d2-sound-hunt').click();
  await page.getByTestId('activity-start').click();
  await expect(page.getByTestId('selection-activity')).toHaveAttribute('data-phase', 'answering');
  const option = page.getByTestId('activity-option').first();
  await expect(option.locator('[data-ready="true"]')).toHaveCount(1);
  await option.scrollIntoViewIfNeeded();
  const box = (await option.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 3, box.y + 3, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByTestId('selection-activity')).toHaveAttribute('data-phase', 'answering');
});

test('memory cells show objects to turn while face up, and nothing once hidden', async ({ page }) => {
  await page.getByTestId('step-d2-memory').click();
  await page.getByTestId('activity-start').click();
  const activity = page.getByTestId('memory-activity');
  await expect(activity).toHaveAttribute('data-phase', 'study');
  const grid = page.getByTestId('memory-grid');
  await expect(grid.locator('[data-ready="true"]')).toHaveCount(3);
  await page.getByTestId('memory-ready').click();
  await expect(activity).toHaveAttribute('data-phase', 'recall');
  await expect(grid.getByTestId('object-view')).toHaveCount(0);
  // The object asked for can be turned too.
  await expect(page.getByTestId('memory-prompt').locator('[data-ready="true"]')).toHaveCount(1);
  await drag(page, page.getByTestId('memory-prompt').getByTestId('object-view'));
  await expect(activity).toHaveAttribute('data-phase', 'recall');
});

test('questions keep their pictures when models cannot be loaded', async ({ page }) => {
  await page.route('**/assets/models/*.glb', (route) => route.abort());
  await page.getByTestId('step-d2-sound-hunt').click();
  await page.getByTestId('activity-start').click();
  await expect(page.getByTestId('activity-option').locator('.visual__image')).toHaveCount(4);
  await expect(page.getByTestId('object-view')).toHaveCount(0);
  await expect(page.getByTestId('activity-option').locator('.visual__image').first()).toBeVisible();
});
