// Memory Chamber (Day 2) and Number Order (Day 3) in 2D on the shared
// memory-grid engine (M3, ADR 0012). Simulated mouse input only; the seeded
// layout is read from the cells' data attributes, as a learner would see it
// during study.
import { expect, test, type Page } from '@playwright/test';
import { meetWeek1, navigate, skipWelcome } from './helpers';

const GLOSSES = ['apple', 'water', 'book', 'cat', 'dog', 'one', 'two', 'three', 'four', 'five', 'remember', 'memory'];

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

async function expectNoEnglish(page: Page): Promise<void> {
  const text = (await page.getByTestId('memory-activity').innerText()).toLowerCase();
  for (const word of GLOSSES) expect(text).not.toMatch(new RegExp(`\\b${word}\\b`));
}

const activity = (page: Page) => page.getByTestId('memory-activity');
const cell = (page: Page, concept: string) => page.locator(`[data-testid="memory-cell"][data-concept="${concept}"]`);

async function pickTarget(page: Page): Promise<void> {
  const target = (await activity(page).getAttribute('data-target'))!;
  await cell(page, target).click();
}

async function solveRound(page: Page): Promise<void> {
  while ((await activity(page).getAttribute('data-phase')) === 'recall') await pickTarget(page);
  await expect(activity(page)).toHaveAttribute('data-phase', 'feedback');
}

test('Day 2 Memory Chamber: study, recall with a correction and a peek, then the result', async ({ page }) => {
  await page.getByTestId('step-d2-memory').click();
  await expect(activity(page)).toHaveAttribute('data-phase', 'study');
  await expect(page.getByTestId('memory-timer')).toBeVisible();
  await expect(page.locator('[data-testid="memory-cell"].cell--up')).toHaveCount(3);
  await expectNoEnglish(page);
  await page.getByTestId('memory-ready').click();
  await expect(activity(page)).toHaveAttribute('data-phase', 'recall');
  await expect(page.locator('[data-testid="memory-cell"].cell--up')).toHaveCount(0);

  // A wrong place is shown, then Next goes on (ADR 0023).
  const target = (await activity(page).getAttribute('data-target'))!;
  await page.locator(`[data-testid="memory-cell"]:not([data-concept="${target}"])`).first().click();
  await expect(activity(page)).toHaveAttribute('data-phase', 'correction');
  await expect(page.locator('[data-testid="memory-cell"].option--wrong')).toHaveCount(1);
  await expect(cell(page, target)).toHaveClass(/option--correct/);
  await expect(page.getByTestId('activity-skip')).toHaveCount(0);
  await page.getByTestId('activity-continue').click();
  await expect(activity(page)).toHaveAttribute('data-phase', 'recall');
  await expect(activity(page)).toHaveAttribute('data-found', '1');

  // The peek shows the layout briefly.
  await page.getByTestId('activity-hint').click();
  await expect(activity(page)).toHaveAttribute('data-peek', 'true');
  await expect(page.locator('[data-testid="memory-cell"].cell--up')).toHaveCount(3);
  await expect(activity(page)).not.toHaveAttribute('data-peek', 'true', { timeout: 4000 });
  await solveRound(page);
  await expectNoEnglish(page);

  for (let round = 2; round <= 3; round++) {
    await page.getByTestId('activity-continue').click();
    await expect(activity(page)).toHaveAttribute('data-round', String(round));
    await expect(activity(page)).toHaveAttribute('data-phase', 'study');
    await page.getByTestId('memory-ready').click();
    await solveRound(page);
  }
  await page.getByTestId('activity-continue').click();
  await expect(page.getByTestId('activity-result')).toBeVisible();
  // 9 items: one wrong first pick and one peeked answer are not independent.
  await expect(page.getByTestId('result-score')).toContainText('7');
});

test('Day 3 Number Order: numbers are recalled smallest first; the study timer hides the layout', async ({ page }) => {
  await page.getByTestId('step-d3-number-order').click();
  await expect(activity(page)).toHaveAttribute('data-activity', 'number-order');
  await expect(page.getByTestId('memory-sequence').locator('li')).toHaveCount(3);
  await expect(activity(page)).toHaveAttribute('data-phase', 'study');
  // No early hide: the 5 s timer ends the study.
  await expect(activity(page)).toHaveAttribute('data-phase', 'recall', { timeout: 8000 });

  const quantities: number[] = [];
  for (let i = 0; i < 3; i++) {
    const target = (await activity(page).getAttribute('data-target'))!;
    quantities.push(['vocab.one', 'vocab.two', 'vocab.three', 'vocab.four', 'vocab.five'].indexOf(target));
    await cell(page, target).click();
  }
  expect(quantities).toEqual([...quantities].sort((a, b) => a - b));
  await expect(activity(page)).toHaveAttribute('data-phase', 'feedback');
  await expectNoEnglish(page);

  // Pause stops the study timer; exit leaves the activity.
  await page.getByTestId('activity-continue').click();
  await expect(activity(page)).toHaveAttribute('data-phase', 'study');
  await page.getByTestId('activity-pause').click();
  await page.waitForTimeout(5500);
  await expect(activity(page)).toHaveAttribute('data-phase', 'study');
  await page.getByTestId('activity-resume').click();
  await page.getByTestId('activity-exit').click();
});

test("What's Missing uses the pictures remembered during study, without revealing them by sound", async ({ page }) => {
  await page.getByTestId('step-d2-missing').click();
  const pictures = page.locator('[data-testid="missing-study"][data-concept]');
  const options = page.getByTestId('missing-option');
  for (let i = 0; i < 3; i++) {
    await expect(pictures).toHaveCount(3);
    await expect(options).toHaveCount(0);
    const shown = await pictures.evaluateAll((nodes) => nodes.map((el) => el.getAttribute('data-concept')));
    await page.getByTestId('memory-ready').click();
    await expect(pictures).toHaveCount(2);
    await expect(options).toHaveCount(3);
    await expect(page.getByTestId('activity-replay')).toHaveCount(0);
    const left = await pictures.evaluateAll((nodes) => nodes.map((el) => el.getAttribute('data-concept')));
    const missing = shown.find((id) => !left.includes(id));
    const answer = options.and(page.locator(`[data-concept="${missing}"]`));
    if (i === 0) {
      await options.and(page.locator(`:not([data-concept="${missing}"])`)).first().click();
      // Shown at full strength, with no praise, and one Next goes on.
      await expect(answer).toHaveClass(/option--correct/);
      await expect(answer).toHaveCSS('opacity', '1');
      await expect(page.locator('.selection__ok')).toHaveCount(0);
      await page.getByTestId('activity-continue').click();
      await expect(activity(page)).toHaveAttribute('data-round', '2');
      continue;
    } else {
      if (i === 1) {
        await page.getByTestId('activity-hint').click();
        await expect(pictures).toHaveCount(3);
      }
      await answer.click();
    }
    await expect(activity(page)).toHaveAttribute('data-phase', 'feedback');
    await page.getByTestId('activity-continue').click();
  }
  await expect(page.getByTestId('result-score')).toContainText('1 / 3');
});
