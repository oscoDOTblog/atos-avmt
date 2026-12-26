import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createServer, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test } from '@playwright/test';
import { skipWelcome } from './helpers';

test('Gallery is separate from startup and opens each interactive collection on demand', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', request => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/gallery')) requests.push(path);
  });

  await skipWelcome(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  expect(requests).toEqual([]);
  await page.getByTestId('home-gallery').click();
  await expect(page.getByRole('heading', {level: 1})).toContainText('3D Gallery');
  expect(requests).toEqual(['/gallery.html']);
  for (const [id, file, count, first, second] of [
    ['objects', 'AVMT-3D-viewer.html', 30, 'horse', 'bird'],
    ['cast', 'AVMT-Cast.html', 78, 'father', 'brother'],
    ['motion', 'AVMT-Motion.html', 32, 'pick-up', 'put-down'],
  ] as const) {
    const card = page.locator('article.' + id);
    await expect(card.locator('[download]')).toHaveAttribute('download', file);
    await card.locator('.open').click();
    await expect(page.locator('.tile')).toHaveCount(count);
    await expect(page.locator('#view')).toHaveAttribute('data-shown', first);
    await page.locator('#next').click();
    await expect(page.locator('#view')).toHaveAttribute('data-shown', second);
    await expect(page.locator('#save')).toHaveAttribute('download', second + '.glb');
    if (id === 'motion') {
      await expect(page.locator('#play')).toBeEnabled();
      await page.locator('#freeze').check();
      await expect(page.locator('#time')).toHaveText('2.00 s');
      await page.goto('/gallery/AVMT-Motion.html?wordless#i-am-a-student');
      await expect(page.locator('#view')).toHaveAttribute('data-shown', 'i-am-a-student');
      await expect(page.locator('#hanzi')).toBeEmpty();
      await expect(page.locator('#gloss')).toBeEmpty();
      await page.locator('#hide').click();
      await expect(page.locator('#hanzi')).toHaveText('我是学生。');
    } else {
      await expect(page.locator('#bar')).toBeHidden();
    }
    await page.locator('#back').click();
  }
  await page.locator('#home').click();
  await expect(page.getByTestId('home-screen')).toBeVisible();
});

test('offline, a collection says it needs internet and opens once connected', async ({ page, context }) => {
  await skipWelcome(page);
  await page.evaluate(async () => { await navigator.serviceWorker.ready; });
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await page.getByTestId('home-gallery').click();
  await expect(page.locator('article')).toHaveCount(4);

  await context.setOffline(true);
  await page.locator('article.objects .open').click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('The gallery needs internet');
  await expect(page.locator('#home')).toHaveAttribute('href', '../');
  await context.setOffline(false);
  await expect(page.locator('#view')).toHaveAttribute('data-shown', 'horse');

  await context.setOffline(true);
  await page.goto('/gallery.html');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('The gallery needs internet');
  await page.locator('#home').click();
  await expect(page.getByTestId('home-screen')).toBeVisible();
  await context.setOffline(false);
});

test('a collection shows how much has arrived, and offers another try when it is cut off', async ({ page }) => {
  const html = readFileSync('dist/gallery/AVMT-Motion.html');
  let open: ServerResponse | undefined;
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': html.length });
    response.write(html.subarray(0, html.length / 2));
    open = response;
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  try {
    await page.goto(url, { waitUntil: 'commit' });
    await expect(page.locator('#status')).toHaveText('Loading Motion studies…');
    await expect.poll(() => page.locator('#progress').evaluate((bar) => (bar as HTMLProgressElement).value)).toBeGreaterThan(0.3);
    const amount = page.locator('#amount');
    await expect(amount).toHaveText(/^\d+\.\d of \d+\.\d MB$/);
    const [received, total] = (await amount.innerText()).replace(' MB', '').split(' of ').map(Number);
    // The HTML also bundles the viewer, which is excluded from the asset counter.
    expect(total).toBeGreaterThan(html.length / 1e6 - 1.5);
    expect(total).toBeLessThanOrEqual(html.length / 1e6 + 0.1);
    expect(received / total).toBeGreaterThan(0.29);
    expect(received / total).toBeLessThan(0.55);
    await expect(page.locator('nav')).toBeHidden();
    await expect(page.locator('#back')).toBeVisible();
    open?.end(html.subarray(html.length / 2));
    await expect(page.locator('#view')).toHaveAttribute('data-shown', 'pick-up');
    await expect(page.locator('#loading')).toBeHidden();

    await page.goto(url, { waitUntil: 'commit' });
    await expect(page.locator('#status')).toContainText('Loading');
    open?.destroy();
    await expect(page.locator('#status')).toHaveText('Loading has stopped. Check your connection.', { timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  } finally {
    open?.destroy();
    server.close();
  }
});

test('a link opens one model, and the address follows the selection', async ({ page }) => {
  await page.goto('/gallery/AVMT-Cast.html#mother');
  const view = page.locator('#view');
  await expect(view).toHaveAttribute('data-shown', 'mother');
  await page.locator('#next').click();
  await expect(view).toHaveAttribute('data-shown', 'classmate');
  await expect(page).toHaveURL(/#classmate$/);
  await page.locator('#link').click();
  await expect(page.locator('#hint')).toHaveText(/Link copied|#classmate$/);
  await page.evaluate(() => { location.hash = '#teacher'; });
  await expect(view).toHaveAttribute('data-shown', 'teacher');
  // An unknown name opens the first model.
  await page.goto('/gallery/AVMT-Motion.html#nothing');
  await expect(view).toHaveAttribute('data-shown', 'pick-up');
});

test('search and categories narrow the list, and the arrows stay inside it', async ({ page }) => {
  await page.goto('/gallery/AVMT-3D-viewer.html');
  const view = page.locator('#view');
  const tiles = page.locator('.tile:visible');
  await expect(view).toHaveAttribute('data-shown', 'horse');
  for (const [text, count] of [['mian', 2], ['miàn bāo', 1], ['桌', 1], ['food', 0], ['TEAPOT', 1]] as const) {
    await page.locator('#search').fill(text);
    await expect(tiles, text).toHaveCount(count);
  }
  await page.locator('#search').fill('zzz');
  await expect(page.locator('#none')).toBeVisible();
  await expect(page.locator('#next')).toBeDisabled();
  await page.locator('#search').fill('');
  await expect(tiles).toHaveCount(30);
  await page.locator('#group').selectOption('Tableware');
  await expect(tiles).toHaveCount(5);
  await page.locator('#next').click();
  await expect(view).toHaveAttribute('data-shown', 'cup');
  await page.locator('#prev').click();
  await expect(view).toHaveAttribute('data-shown', 'teapot');
});

test('full screen leaves only the model and its controls', async ({ page }) => {
  await page.goto('/gallery/AVMT-3D-viewer.html');
  const view = page.locator('#view');
  await expect(view).toHaveAttribute('data-shown', 'horse');
  const before = (await view.boundingBox())!.height;
  await page.getByRole('button', { name: 'Full screen' }).click();
  await expect(page.locator('aside')).toBeHidden();
  await expect(page.locator('header')).toBeHidden();
  await expect.poll(async () => (await view.boundingBox())!.height).toBeGreaterThan(before);
  await page.locator('#next').click();
  await expect(view).toHaveAttribute('data-shown', 'bird');
  await page.getByRole('button', { name: 'Exit full screen' }).click();
  await expect(page.locator('aside')).toBeVisible();
});

test('New assets opens from the gallery and filters the new models and animations together', async ({ page }) => {
  await page.goto('/gallery.html');
  const feature = page.locator('article.featured');
  await expect(feature.locator('[download]')).toHaveAttribute('download', 'AVMT-New-Assets.html');
  await feature.locator('.open').click();
  const cards = page.locator('#cards article');
  await expect(cards).toHaveCount(37);
  await page.getByRole('button', { name: /^Models/ }).click();
  await expect(cards).toHaveCount(24);
  await page.getByRole('button', { name: /^Animations/ }).click();
  await expect(cards).toHaveCount(13);
  await page.locator('#query').fill('xihuan');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('喜欢');
  await page.getByRole('button', { name: 'Save Like' }).click();
  await page.reload();
  await page.locator('#saved').click();
  await expect(cards).toHaveCount(1);
  await page.getByRole('button', { name: 'Open Like animation' }).click();
  await expect(page.locator('#space')).toHaveAttribute('data-shown', 'like');
  await expect(page.locator('#download')).toHaveAttribute('download', 'like.glb');
  await expect(page.locator('#time')).toHaveText('2.0 s', { timeout: 10000 });
  await page.locator('#scrub').press('Home');
  await expect(page.locator('#time')).toHaveText('0.0 s');
  await page.locator('#close').click();
  await page.locator('#back').click();
  await expect(feature).toBeVisible();
});

test('New assets has the first phrases as a collection of their own', async ({ page }) => {
  await page.goto('/gallery/AVMT-New-Assets.html');
  await page.getByRole('button', { name: 'Next collection' }).click();
  await expect(page.locator('#title')).toHaveText('First phrases');
  await expect(page.locator('#summary')).toHaveText('6 models');
  await page.locator('#explore').click();
  const cards = page.locator('#cards article');
  await expect(cards).toHaveCount(6);
  await expect(cards.first()).toContainText('我是学生。');
  await page.getByRole('button', { name: 'Open Are you a student? model' }).click();
  await expect(page.locator('#space')).toHaveAttribute('data-shown', 'you-student');
});

test('the saved showcase works offline, including its mixed market set and GLB viewer', async ({ page, context }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/gallery.html');
  const download = page.waitForEvent('download');
  await page.locator('.featured .download').click();
  const html = await download;
  const path = test.info().outputPath(html.suggestedFilename());
  await html.saveAs(path);
  await context.setOffline(true);
  await page.goto(pathToFileURL(path).href);
  await expect(page.locator('#back')).toBeHidden();
  await expect(page.locator('#cards article')).toHaveCount(37);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('#explore').click();
  await expect(page.locator('#cards article')).toHaveCount(5);
  await page.locator('#list').click();
  await expect(page.locator('#cards')).toHaveClass(/rows/);
  await page.getByRole('button', { name: 'Open Market stall model' }).click();
  await expect(page.locator('#space')).toHaveAttribute('data-shown', 'stall');
  await expect(page.locator('#playback')).toBeHidden();
  await page.locator('#nextItem').click();
  await expect(page.locator('#space')).toHaveAttribute('data-shown', 'vendor');
});
