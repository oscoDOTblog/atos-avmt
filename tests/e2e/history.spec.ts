// Saved answers (ADR 0032): a missed word is kept across a reload, shown in
// Progress and asked again from Today's review.
import { expect, test, type Page } from '@playwright/test';
import { LESSONS } from '../../src/content/data/lessons';
import { conceptSkillKey } from '../../src/core/learning';
import { navigate, skipWelcome, storeLessons } from './helpers';

const activity = (page: Page) => page.getByTestId('selection-activity');
const target = async (page: Page) => (await page.getByTestId('activity-prompt').getAttribute('data-concept'))!;
const option = (page: Page, id: string) => page.locator(`[data-testid="activity-option"][data-concept="${id}"]`);

async function answer(page: Page, right: boolean): Promise<string> {
  await expect(activity(page)).toHaveAttribute('data-phase', 'answering');
  const id = await target(page);
  if (right) await option(page, id).click();
  else await page.locator(`[data-testid="activity-option"]:not([data-concept="${id}"])`).first().click();
  await expect(activity(page)).toHaveAttribute('data-phase', right ? 'feedback' : 'correction');
  await page.getByTestId('activity-continue').click();
  return id;
}

test.beforeEach(async ({ page }) => {
  await skipWelcome(page);
  await storeLessons(page, LESSONS.map((lesson) => ({
    lessonId: lesson.id,
    completedStepIds: lesson.steps.map((step) => step.id),
    completedAt: '2026-12-24T09:00:00Z',
    updatedAt: '2026-12-24T09:00:00Z',
    introduced: lesson.steps.flatMap((step) => step.introduces.map((ref) => conceptSkillKey(ref))),
  })));
  await navigate(page, 'foundations');
});

test('a missed word survives a reload and comes back in the review', async ({ page }) => {
  test.setTimeout(60_000);
  await expect(page.getByTestId('pick-words')).toHaveCount(0);
  await page.getByTestId('step-d2-character-smash').click();
  const missed = await answer(page, false);
  await answer(page, true);
  // Leaving through the menu, mid-run, keeps the answers given so far.
  await navigate(page, 'progress');
  await expect(page.getByTestId('history-answered')).toHaveText('2');
  await page.reload();
  await expect(page.getByTestId('history-answered')).toHaveText('2');
  await expect(page.getByTestId('history-correct')).toHaveText('1');
  const word = await page.getByTestId('history-review').innerText();
  expect(word.length).toBeGreaterThan(0);

  await navigate(page, 'foundations');
  const pick = page.getByTestId('practice-picks').getByRole('button').first();
  await expect(pick.getByTestId('pick-words')).toHaveText(word);
  await pick.click();
  // Answer everything right; the missed word is among the questions.
  const asked: string[] = [];
  const done = page.getByTestId('activity-result');
  for (;;) {
    await expect(done.or(page.locator('[data-testid="selection-activity"][data-phase="answering"]'))).toBeVisible();
    if (await done.isVisible()) break;
    asked.push(await answer(page, true));
  }
  expect(asked).toContain(missed);
  await navigate(page, 'progress');
  await expect(page.getByTestId('history-answered')).toHaveText(String(2 + asked.length));
});

test('resetting learning progress clears the answers', async ({ page }) => {
  await page.getByTestId('step-d2-character-smash').click();
  await answer(page, false);
  await navigate(page, 'settings');
  await page.getByTestId('reset-progress').click();
  await page.getByTestId('reset-confirm').click();
  await expect(page.getByTestId('reset-done')).toBeVisible();
  await page.reload();
  await navigate(page, 'progress');
  await expect(page.getByTestId('answer-history')).toHaveCount(0);
});
