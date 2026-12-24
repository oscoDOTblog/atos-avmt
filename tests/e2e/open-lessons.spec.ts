// Lessons open in any order (ADR 0020): a new learner starts at a later day,
// is shown the words it needs, and Home and Progress follow what they did.
// Clips are blocked, so prompts take the no-audio path. Simulated input only.
import { expect, test, type Page } from '@playwright/test';
import { navigate, skipWelcome, storedRecord, type StoredLesson } from './helpers';

test.use({ serviceWorkers: 'block' });

test.beforeEach(async ({ page }) => {
  await page.route('**/assets/audio/zh/**', (route) => route.abort());
  await page.addInitScript(() => {
    if ('speechSynthesis' in window) speechSynthesis.getVoices = () => [];
  });
  await skipWelcome(page);
  await navigate(page, 'foundations');
});

/** Steps through a discovery and returns the words it showed. */
async function discover(page: Page): Promise<string[]> {
  const discovery = page.getByTestId('discovery-activity');
  const words: string[] = [];
  while (await discovery.isVisible()) {
    await expect(discovery).toHaveAttribute('data-inspected', 'true');
    words.push(await page.getByTestId('discovery-hanzi').innerText());
    await page.getByTestId('discovery-next').click();
  }
  return words;
}

test('starting at Day 5 introduces the review words first, then asks only those', async ({ page }) => {
  await page.getByTestId('lesson-start-5').click();
  await expect(page.locator('.activity-title')).toContainText('认识新词');
  const words = await discover(page);
  expect(words).toEqual(['人', '口', '手', '目', '耳']);

  // The step follows at once, under its own name, and offers only those words.
  await expect(page.locator('.activity-title')).toContainText('汉字快选');
  const activity = page.getByTestId('selection-activity');
  for (let i = 0; i < 5; i++) {
    await expect(activity).toHaveAttribute('data-phase', 'answering');
    for (const text of await page.locator('.option__hanzi').allInnerTexts()) expect(words).toContain(text);
    const target = await page.getByTestId('activity-prompt').getAttribute('data-concept');
    await page.locator(`[data-testid="activity-option"][data-concept="${target}"]`).click();
    await page.getByTestId('activity-continue').click();
  }
  await expect(page.getByTestId('activity-result')).toBeVisible();
  await expect
    .poll(async () => (await storedRecord<StoredLesson>(page, 'lessonProgress', 'lesson.foundations-05'))?.completedStepIds)
    .toEqual(['d5-review']);

  // Home resumes Day 5; Progress lists every lesson, and earlier days stay not started.
  await navigate(page, 'home');
  await expect(page.getByTestId('home-resume')).toHaveText('继续第五天 / Resume Day 5');
  await expect(page.getByTestId('home-progress')).toContainText('1');
  await navigate(page, 'progress');
  await expect(page.getByTestId('progress-empty')).toHaveCount(0);
  await expect(page.locator('[data-testid^="progress-lesson-"]')).toHaveCount(15);
  await expect(page.getByTestId('progress-lessons')).toContainText('Family pack');
  await expect(page.getByTestId('progress-lesson-5')).toContainText('1 / 7');
  await expect(page.getByTestId('progress-lesson-1')).toHaveAttribute('data-status', 'not-started');
});

test('words introduced before a step are saved, so opening it again goes straight to it', async ({ page }) => {
  await page.getByTestId('step-d2-memory').click();
  expect(await discover(page)).toEqual(['苹果', '书', '猫', '狗']);
  await expect(page.getByTestId('memory-activity')).toBeVisible();
  await page.getByTestId('activity-exit').click();
  await page.getByTestId('exit-leave').click();
  await expect
    .poll(async () => (await storedRecord<StoredLesson>(page, 'lessonProgress', 'lesson.foundations-02'))?.introduced?.length)
    .toBe(12);

  await page.reload();
  await page.getByTestId('step-d2-memory').click();
  await expect(page.getByTestId('memory-activity')).toBeVisible();
});

test('leaving the introduction returns to the list and saves nothing', async ({ page }) => {
  await page.getByTestId('step-d6-review').click();
  await expect(page.getByTestId('discovery-activity')).toBeVisible();
  await page.getByTestId('activity-exit').click();
  await page.getByTestId('exit-leave').click();
  await expect(page.getByTestId('lesson-6')).toBeVisible();
  await expect(page.getByTestId('activity-result')).toHaveCount(0);
  expect(await storedRecord(page, 'lessonProgress', 'lesson.foundations-06')).toBeUndefined();
});

test('a writing review of characters never traced shows and traces them first', async ({ page }) => {
  await page.getByTestId('step-d8-write').click();
  await expect(page.getByTestId('writing-activity')).toHaveAttribute('data-phase', 'observe');
});
