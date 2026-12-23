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
    ['cast', 'AVMT-Cast.html', 46, 'father', 'brother'],
    ['motion', 'AVMT-Motion.html', 18, 'pick-up', 'put-down'],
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
    } else {
      await expect(page.locator('#bar')).toBeHidden();
    }
    await page.locator('#back').click();
  }
  await page.locator('#home').click();
  await expect(page.getByTestId('home-screen')).toBeVisible();
});
