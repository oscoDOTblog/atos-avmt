import { expect, test } from '@playwright/test';
import { navigate, skipWelcome, storeLessons } from './helpers';

test('download, preview, cancel, reject and restore in a fresh browser profile', async ({ page, browser, baseURL }) => {
  await skipWelcome(page);
  await storeLessons(page, [{
    lessonId: 'lesson.foundations-01', completedStepIds: ['d1-objects', 'd1-sound-hunt'],
    completedAt: null, updatedAt: '2026-12-24T09:00:00Z',
  }, {
    // A step that Color Conflict replaced (ADR 0028): kept in the backup, not counted.
    lessonId: 'lesson.foundations-11', completedStepIds: ['d11-memory'],
    completedAt: null, updatedAt: '2026-12-24T09:00:00Z',
  }]);
  await navigate(page, 'settings');
  const original = await page.getByTestId('profile-id').innerText();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-backup').click()]);
  expect(file.suggestedFilename()).toBe('AVMT-backup.json');
  const fresh = await browser.newContext({ baseURL });
  try {
    const other = await fresh.newPage();
    await skipWelcome(other);
    await navigate(other, 'settings');
    const profile = other.getByTestId('profile-id');
    const before = await profile.innerText();
    const input = other.getByTestId('backup-file');
    await input.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
    await expect(other.getByRole('alert')).toContainText('Nothing changed');
    await input.setInputFiles(await file.path());
    await expect(other.getByTestId('backup-summary')).toContainText('2 个');
    await other.getByTestId('cancel-backup').click();
    await expect(profile).toHaveText(before);
    await input.setInputFiles(await file.path());
    await Promise.all([other.waitForEvent('load'), other.getByTestId('confirm-backup').click()]);
    await expect(profile).toHaveText(original);
    await navigate(other, 'progress');
    await expect(other.getByTestId('introduced-words')).toContainText('3 / 105');
    await navigate(other, 'foundations');
    const picks = other.getByTestId('practice-picks');
    await expect(picks.getByRole('button')).toHaveCount(1);
    await picks.getByRole('button').click();
    await expect(other.getByTestId('selection-activity')).toBeVisible();
  } finally {
    await fresh.close();
  }
});
