// Lesson sequencing and checkpoints in 2D (M3, ADR 0013). A lesson plays its
// steps in order; a completed step is saved, so the lesson resumes at its
// first unfinished step after a reload; Home resumes the next lesson. Speech
// clips are blocked and no voices are reported, so discovery takes the
// deterministic no-audio path. Simulated input only.
import { expect, test, type Page } from '@playwright/test';
import { navigate, skipWelcome, storedRecord } from './helpers';

const DAY1 = 'lesson.foundations-01';
const DAY1_STEPS = ['d1-greeting', 'd1-objects', 'd1-sound-hunt', 'd1-numbers', 'd1-number-rush', 'd1-character-smash', 'd1-write'];

test.use({ serviceWorkers: 'block' });

test.beforeEach(async ({ page }) => {
  await page.route('**/assets/audio/zh/**', (route) => route.abort());
  await page.addInitScript(() => {
    if ('speechSynthesis' in window) speechSynthesis.getVoices = () => [];
  });
  await skipWelcome(page);
});

/** Steps through an Object Discovery run to its result. */
async function finishDiscovery(page: Page): Promise<void> {
  const discovery = page.getByTestId('discovery-activity');
  await expect(discovery).toBeVisible();
  while (!(await page.getByTestId('activity-result').isVisible())) {
    await expect(discovery).toHaveAttribute('data-inspected', 'true');
    await page.getByTestId('discovery-next').click();
  }
}

const saved = (page: Page) => expect.poll(async () => (await storedRecord<{ completedStepIds: string[] }>(page, 'lessonProgress', DAY1))?.completedStepIds);

test('a lesson plays its steps in order and resumes at the first unfinished one after a reload', async ({ page }) => {
  await navigate(page, 'foundations');
  const progress = page.getByTestId('lesson-progress-1');
  await expect(progress).toContainText('0 / 7');
  await expect(progress).toHaveAttribute('data-status', 'not-started');
  await expect(page.getByTestId('lesson-start-1')).toContainText('开始');

  await page.getByTestId('lesson-start-1').click();
  await finishDiscovery(page); // 你好
  await expect(page.getByTestId('result-next')).toBeVisible();
  await saved(page).toEqual(['d1-greeting']);

  // Next step goes straight on to the lesson's second step.
  await page.getByTestId('result-next').click();
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('苹果');
  // Leaving mid-step keeps the checkpoint where it was.
  await page.getByTestId('activity-exit').click();
  await page.getByTestId('exit-leave').click();
  await expect(progress).toContainText('1 / 7');
  await expect(progress).toHaveAttribute('data-status', 'in-progress');
  await expect(page.getByTestId('step-d1-greeting')).toHaveClass(/lesson__start--done/);
  await expect(page.getByTestId('lesson-start-1')).toContainText('继续');

  await page.reload();
  await navigate(page, 'foundations');
  await expect(progress).toContainText('1 / 7');
  await page.getByTestId('lesson-start-1').click();
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('苹果');
  await page.getByTestId('activity-exit').click();
  await page.getByTestId('exit-leave').click();

  // Home's primary action resumes the same lesson.
  await navigate(page, 'home');
  await expect(page.getByTestId('home-resume')).toHaveText('继续第一天 / Resume Day 1');
  await page.getByTestId('home-resume').click();
  await expect(page.getByTestId('foundations-screen')).toBeVisible();
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('苹果');
});

test('finishing the last unfinished step completes the lesson; a completed lesson replays every step', async ({ page }) => {
  // Every Day 1 step but the objects discovery was completed earlier.
  const earlier = DAY1_STEPS.filter((id) => id !== 'd1-objects');
  await page.evaluate(
    (record) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('avmt-local');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('lessonProgress', 'readwrite');
          tx.objectStore('lessonProgress').put(record, record.lessonId);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    { lessonId: DAY1, completedStepIds: earlier, completedAt: null, updatedAt: '2026-12-04T09:00:00.000Z' },
  );
  await page.reload();
  await navigate(page, 'foundations');
  await expect(page.getByTestId('lesson-progress-1')).toContainText('6 / 7');

  await page.getByTestId('lesson-start-1').click();
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('苹果');
  await finishDiscovery(page);
  await expect(page.getByTestId('lesson-complete')).toHaveText('第一天完成 / Day 1 complete');
  await expect(page.getByTestId('result-next')).toHaveCount(0);
  await expect
    .poll(async () => (await storedRecord<{ completedAt: string | null }>(page, 'lessonProgress', DAY1))?.completedAt)
    .not.toBeNull();

  await page.getByTestId('result-back').click();
  await expect(page.getByTestId('lesson-progress-1')).toHaveAttribute('data-status', 'completed');
  await expect(page.getByTestId('lesson-progress-1')).toContainText('7 / 7');
  await expect(page.getByTestId('lesson-start-1')).toContainText('再学一次');

  // Replay starts again from the first step.
  await page.getByTestId('lesson-start-1').click();
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('你好');
  await page.getByTestId('activity-exit').click();
  await page.getByTestId('exit-leave').click();

  await navigate(page, 'home');
  await expect(page.getByTestId('home-resume')).toHaveText('开始第二天 / Start Day 2');
});
