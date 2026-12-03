// A01, A02 (navigation shell), A24 (keyboard, labels), layout probes.
import { expect, test } from '@playwright/test';
import { arOnlyFiles, navigate, skipWelcome } from './helpers';

const ROUTES = [
  ['home', '/', '主页', 'Home'],
  ['foundations', '/foundations', '入门学习', 'Foundations'],
  ['training', '/training', '每日训练', 'Daily Training'],
  ['practice', '/practice', '自由练习', 'Free Practice'],
  ['writing', '/writing', '书写练习', 'Writing Practice'],
  ['assessment', '/assessment', '能力测试', 'Skill Assessment'],
  ['progress', '/progress', '学习进度', 'Progress'],
  ['settings', '/settings', '设置', 'Settings'],
  ['tutorial', '/tutorial', '操作教程', 'Controls Tutorial'],
] as const;

test('A01: 2D starts without fetching the XR engine', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (request) => requested.push(new URL(request.url()).pathname));
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await skipWelcome(page);
  await expect(page.getByTestId('ar-card')).toBeVisible();
  for (const [id] of ROUTES.slice(1)) await navigate(page, id);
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
  await skipWelcome(page);
  await expect(page.getByTestId('ar-unsupported')).toBeVisible();
  await expect(page.getByTestId('ar-prepare')).toHaveCount(0);
});

test('A02: every route has a Mandarin-first bilingual label and heading', async ({ page }) => {
  await skipWelcome(page);
  for (const [id, path, zh, en] of ROUTES) {
    const link = page.getByTestId(`nav-${id}`);
    await expect(link).toHaveAttribute('href', path);
    const text = (await link.textContent()) ?? '';
    expect(text.indexOf(zh)).toBeGreaterThanOrEqual(0);
    expect(text.indexOf(zh)).toBeLessThan(text.indexOf(en));
    await navigate(page, id);
    await expect(page).toHaveURL(new RegExp(`${path === '/' ? '/$' : path}$`));
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toContainText(zh);
    await expect(heading).toContainText(en);
    if (id !== 'home') await expect(heading).toBeFocused();
  }
});

test('locked routes explain why and show no scores', async ({ page }) => {
  await skipWelcome(page);
  for (const id of ['training', 'practice', 'assessment']) {
    await navigate(page, id);
    await expect(page.getByTestId('locked-screen')).toBeVisible();
    await expect(page.getByTestId('locked-reason')).not.toBeEmpty();
    await expect(page.getByTestId('locked-screen')).not.toContainText(/\d+\s*%|分数|score/i);
  }
  await navigate(page, 'home');
  await page.getByTestId('home-foundations').click();
  await expect(page.getByTestId('foundations-screen')).toBeVisible();
});

test('deep links survive reload, unknown paths go home, Back returns', async ({ page }) => {
  await skipWelcome(page);
  await page.goto('/settings');
  await expect(page.getByTestId('settings-screen')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('settings-screen')).toBeVisible();

  await page.goto('/no-such-page');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('home-screen')).toBeVisible();

  await navigate(page, 'progress');
  await navigate(page, 'writing');
  await page.goBack();
  await expect(page.getByTestId('progress-screen')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('home-screen')).toBeVisible();
});

test('A24: navigation works with the keyboard alone', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) < 900, 'side navigation is collapsed on narrow layouts');
  await skipWelcome(page);
  await page.reload();
  await expect(page.getByTestId('home-screen')).toBeVisible();
  await page.keyboard.press('Tab'); // skip link comes first
  await expect(page.getByRole('link', { name: /Skip to content/ })).toBeFocused();
  // Tab through brand, menu links until Settings is focused.
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    if (await page.getByTestId('nav-settings').evaluate((el) => el === document.activeElement)) break;
  }
  await expect(page.getByTestId('nav-settings')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('settings-screen')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
});

test('A24: interactive controls meet the 44 px target size', async ({ page }) => {
  await skipWelcome(page);
  for (const id of ['home', 'settings', 'tutorial']) {
    await navigate(page, id);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('main button, main select, nav a')]
        .filter((el) => (el as HTMLElement).offsetParent !== null)
        .map((el) => ({ el: el.textContent?.trim().slice(0, 30), box: el.getBoundingClientRect() }))
        .filter(({ box }) => box.height < 44 || box.width < 44)
        .map(({ el, box }) => `${el} ${Math.round(box.width)}x${Math.round(box.height)}`),
    );
    expect(small, id).toEqual([]);
  }
});

test('Layout: no horizontal page scroll at 320 CSS px on any route', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/');
  for (const [, path] of ROUTES) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
