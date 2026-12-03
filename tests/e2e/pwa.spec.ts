// PWA manifest and the offline 2D app shell (ARCHITECTURE §4.2). A19 proper
// (offline lesson completion on a phone) needs content and physical devices.
import { expect, test } from '@playwright/test';
import { arOnlyFiles } from './helpers';

test('web manifest and icons are served', async ({ request }) => {
  const manifest = await request.get('/manifest.webmanifest');
  expect(manifest.ok()).toBe(true);
  expect(manifest.headers()['content-type']).toContain('application/manifest+json');
  const body = await manifest.json();
  expect(body).toMatchObject({ name: 'A Very Mandarin Time', start_url: '/', display: 'standalone' });
  for (const icon of body.icons as { src: string }[]) {
    const response = await request.get(`/${icon.src}`);
    expect(response.ok(), icon.src).toBe(true);
    expect(response.headers()['content-type']).toContain('image/png');
  }
});

test('service worker precaches only the 2D shell', async ({ request }) => {
  const sw = await (await request.get('/sw.js')).text();
  const list = JSON.parse(sw.match(/const PRECACHE = (\[[\s\S]*?\]);/)![1]) as string[];
  expect(list).toContain('index.html');
  for (const file of arOnlyFiles()) expect(list, file).not.toContain(file);
});

test('after one visit the app shell loads offline', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByTestId('welcome-screen')).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await page.getByTestId('welcome-skip').click();

  await context.setOffline(true);
  await page.goto('/settings');
  await expect(page.getByTestId('settings-screen')).toBeVisible();
  await expect(page.getByTestId('storage-status')).toContainText('Saved on this device');
  await context.setOffline(false);
});
