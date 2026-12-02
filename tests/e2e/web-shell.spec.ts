// Production-build 2D probes. Simulated input only: these do not establish
// real stylus, tablet or headset behavior (docs/TESTING.md §2).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type CDPSession, type Page } from '@playwright/test';

interface ManifestChunk {
  file: string;
  imports?: string[];
  dynamicImports?: string[];
  isEntry?: boolean;
}

const manifest = JSON.parse(
  readFileSync(join(process.cwd(), 'dist/.vite/manifest.json'), 'utf8'),
) as Record<string, ManifestChunk>;

function closure(key: string, seen = new Set<string>()): Set<string> {
  if (seen.has(key)) return seen;
  seen.add(key);
  for (const dep of manifest[key]?.imports ?? []) closure(dep, seen);
  return seen;
}

/**
 * Files reachable only through the entry's dynamic imports (the lazy AR
 * client and everything it pulls in, e.g. IWSDK/Three.js and workers).
 */
function arOnlyFiles(): string[] {
  const entry = closure('index.html');
  const lazy = new Set<string>();
  const visit = (key: string) => {
    if (lazy.has(key) || entry.has(key)) return;
    lazy.add(key);
    for (const dep of manifest[key]?.imports ?? []) visit(dep);
    for (const dep of manifest[key]?.dynamicImports ?? []) visit(dep);
  };
  for (const key of manifest['index.html'].dynamicImports ?? []) visit(key);
  return [...lazy].filter((k) => manifest[k]).map((k) => manifest[k].file);
}

async function canvasBox(page: Page) {
  const box = await page.getByTestId('drawing-canvas').boundingBox();
  if (!box) throw new Error('canvas not visible');
  return box;
}

async function cdp(page: Page): Promise<CDPSession> {
  return page.context().newCDPSession(page);
}

test('A01: 2D starts without fetching the XR engine', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(new URL(request.url()).pathname));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('A Very Mandarin Time');
  await expect(page.getByTestId('ar-card')).toBeVisible();
  await page.waitForLoadState('networkidle');

  const arFiles = arOnlyFiles();
  expect(arFiles.length).toBeGreaterThan(0);
  for (const file of arFiles) {
    expect(requested.some((path) => path.endsWith(file)), `fetched ${file}`).toBe(false);
  }
  expect(requested.filter((p) => /\.(wasm|gltf|glb|uikitml)$|\/scenes\//.test(p))).toEqual([]);
  expect(errors).toEqual([]);
});

test('A01: browsers without immersive-ar stay in 2D', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('ar-unsupported')).toBeVisible();
  await expect(page.getByTestId('ar-prepare')).toHaveCount(0);
});

test('A12 (DOM probe): bundled Simplified Chinese font loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('font-status')).toContainText('Bundled font loaded');
});

test('A05: mouse strokes, undo, and no scroll while inking', async ({ page }) => {
  await page.goto('/');
  const canvas = page.getByTestId('drawing-canvas');
  await canvas.scrollIntoViewIfNeeded();
  expect(await canvas.evaluate((el) => getComputedStyle(el).touchAction)).toBe('none');

  const box = await canvasBox(page);
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.5, { steps: 8 });
  await page.mouse.up();
  await expect(page.getByTestId('stroke-count')).toHaveText('1');
  await expect(page.getByTestId('drawing-stats')).toContainText('mouse');

  await page.getByRole('button', { name: /Undo/ }).click();
  await expect(page.getByTestId('stroke-count')).toHaveText('0');
});

test('A05: pen strokes record pressure and later touch contacts are ignored', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'CDP input emulation');
  await page.goto('/');
  await page.getByTestId('drawing-canvas').scrollIntoViewIfNeeded();
  const box = await canvasBox(page);
  const session = await cdp(page);
  const at = (fx: number, fy: number) => ({
    x: box.x + box.width * fx,
    y: box.y + box.height * fy,
  });

  const pen = async (
    type: 'mousePressed' | 'mouseMoved' | 'mouseReleased',
    fx: number,
    fy: number,
    force: number,
  ) =>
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

  // A palm/finger contact after the pen has been seen does not ink.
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
  await page.goto('/');
  await page.getByTestId('drawing-canvas').scrollIntoViewIfNeeded();
  const box = await canvasBox(page);
  const scrollBefore = await page.evaluate(() => window.scrollY);
  const session = await cdp(page);
  const point = (fy: number) => ({ x: box.x + box.width * 0.5, y: box.y + box.height * fy, id: 7 });
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point(0.2)] });
  for (let i = 1; i <= 6; i++) {
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point(0.2 + i * 0.1)] });
  }
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(page.getByTestId('stroke-count')).toHaveText('1');
  await expect(page.getByTestId('drawing-stats')).toContainText('touch');
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
});

test('A17: profile and settings persist across reload (IndexedDB)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('storage-status')).toContainText('Saved on this device');
  const profileId = await page.getByTestId('profile-id').textContent();
  const created = await page.getByTestId('profile-created').textContent();

  await page.getByTestId('volume').fill('0.35');
  await page.getByTestId('pinyin').uncheck();
  await page.waitForTimeout(500); // settings save is debounced (250 ms)

  await page.reload();
  await expect(page.getByTestId('storage-status')).toContainText('Saved on this device');
  await expect(page.getByTestId('profile-id')).toHaveText(profileId ?? '');
  await expect(page.getByTestId('profile-created')).toHaveText(created ?? '');
  await expect(page.getByTestId('volume')).toHaveValue('0.35');
  await expect(page.getByTestId('pinyin')).not.toBeChecked();
});

test('A21: local audio plays from a user gesture without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const audioRequests: number[] = [];
  page.on('response', (response) => {
    if (response.url().endsWith('/audio/chime.mp3')) audioRequests.push(response.status());
  });
  await page.goto('/');
  await expect(page.getByTestId('audio-state')).toHaveText(/Idle/);
  await page.getByTestId('audio-play').click();
  await expect(page.getByTestId('audio-state')).toHaveText(/Playing|Idle/);
  await expect(page.getByTestId('audio-state')).not.toHaveText(/failed/);
  expect(audioRequests).toEqual([200]);
  expect(errors).toEqual([]);
});

test('Layout: no horizontal page scroll at 320 CSS px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
