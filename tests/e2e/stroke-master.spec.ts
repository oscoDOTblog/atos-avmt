// Stroke Master in 2D (M3, ADR 0011; A05/A06 in the browser, simulated
// input only). Strokes are drawn with the mouse along the reference medians
// of the imported stroke data, mapped onto the canvas with the glyph inset.
// This shows the activity wiring, not real handwriting tolerance.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { meetWeek1, navigate, skipWelcome } from './helpers';

const INSET = 0.06;
type Point = [number, number];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if ('speechSynthesis' in window) speechSynthesis.getVoices = () => [];
  });
  await skipWelcome(page);
  await meetWeek1(page);
  await navigate(page, 'foundations');
});

function medians(character: string): Point[][] {
  const file = join('public/assets/strokes', `${(character.codePointAt(0) as number).toString(16)}.json`);
  const data = JSON.parse(readFileSync(file, 'utf8')) as { strokes: { median: Point[] }[] };
  return data.strokes.map((s) => s.median);
}

async function draw(page: Page, median: Point[], reverse = false): Promise<void> {
  const canvas = page.getByTestId('drawing-canvas');
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  const points = (reverse ? [...median].reverse() : median).map(([x, y]) => ({
    x: box.x + (INSET + x * (1 - 2 * INSET)) * box.width,
    y: box.y + (INSET + y * (1 - 2 * INSET)) * box.height,
  }));
  await page.mouse.move(points[0].x, points[0].y);
  await page.mouse.down();
  for (const p of points.slice(1)) await page.mouse.move(p.x, p.y, { steps: 4 });
  await page.mouse.up();
}

/** Writes the current character correctly, stroke by stroke. */
async function writeCharacter(page: Page): Promise<void> {
  const activity = page.getByTestId('writing-activity');
  const character = (await activity.getAttribute('data-character'))!;
  const strokes = medians(character);
  for (let i = 0; i < strokes.length; i++) {
    await draw(page, strokes[i]);
    if (i + 1 < strokes.length) await expect(activity).toHaveAttribute('data-accepted', String(i + 1));
  }
  await expect(activity).toHaveAttribute('data-phase', 'feedback');
}

test('Day 1 writing: watch the stroke order, trace with feedback, then write from memory', async ({ page }) => {
  await page.getByTestId('step-d1-write').click();
  const activity = page.getByTestId('writing-activity');
  await expect(activity).toHaveAttribute('data-phase', 'observe');
  await expect(activity).toHaveAttribute('data-character', '一');
  await expect(page.getByTestId('writing-demo')).toBeVisible();
  await expect(page.getByTestId('writing-animated')).toHaveCount(1);
  const text = (await activity.innerText()).toLowerCase();
  expect(text).not.toMatch(/\b(one|two|three|write|stroke)\b/);

  // Pinyin stays hidden until asked for (ADR 0007); while learning it is free.
  await expect(page.getByTestId('writing-pinyin')).toHaveCount(0);
  await page.getByTestId('activity-pinyin').click();
  await expect(page.getByTestId('writing-pinyin')).toHaveText('yī');
  await expect(page.getByTestId('activity-pinyin')).toHaveCount(0);

  await page.getByTestId('writing-start').click();
  await expect(activity).toHaveAttribute('data-phase', 'trace');
  await expect(page.getByTestId('writing-pinyin')).toHaveText('yī');
  await expect(page.getByTestId('writing-ghost')).toHaveCount(1);
  await expect(page.getByTestId('writing-guide')).toBeVisible();

  // A backwards stroke is rejected and shown; nothing is accepted.
  await draw(page, medians('一')[0], true);
  await expect(page.getByTestId('writing-rejected')).toBeVisible();
  await expect(activity).toHaveAttribute('data-accepted', '0');
  await expect(activity).toHaveAttribute('data-phase', 'trace');

  await writeCharacter(page);
  await page.getByTestId('writing-continue').click();
  await expect(activity).toHaveAttribute('data-phase', 'recall');
  // Writing from memory starts with pinyin hidden again.
  await expect(page.getByTestId('writing-pinyin')).toHaveCount(0);
  await expect(page.getByTestId('activity-pinyin')).toBeVisible();
  await expect(page.getByTestId('writing-ghost')).toHaveCount(0);
  await expect(page.getByTestId('writing-guide')).toHaveCount(0);
  await writeCharacter(page);
  await page.getByTestId('writing-continue').click();

  for (const character of ['二', '三']) {
    await expect(activity).toHaveAttribute('data-character', character);
    await page.getByTestId('writing-start').click();
    await writeCharacter(page);
    await page.getByTestId('writing-continue').click();
    await writeCharacter(page);
    await page.getByTestId('writing-continue').click();
  }
  await expect(page.getByTestId('activity-result')).toBeVisible();
  await expect(page.getByTestId('result-score')).toContainText('3 / 3');
});

test('writing review: hints show the stroke guide, then the outline; undo, skip and exit', async ({ page }) => {
  await page.getByTestId('step-d8-write').click();
  const activity = page.getByTestId('writing-activity');
  await expect(activity).toHaveAttribute('data-phase', 'recall');
  await expect(page.getByTestId('activity-progress')).toHaveAttribute('aria-label', /11/);
  await expect(page.getByTestId('writing-guide')).toHaveCount(0);

  await page.getByTestId('activity-hint').click();
  await expect(page.getByTestId('writing-guide')).toBeVisible();
  await expect(page.getByTestId('writing-ghost')).toHaveCount(0);
  await page.getByTestId('activity-hint').click();
  await expect(page.getByTestId('writing-ghost').first()).toBeVisible();
  await expect(page.getByTestId('activity-hint')).toHaveCount(0);

  // The review order is seeded by the profile, so the first character varies.
  const first = (await activity.getAttribute('data-concept'))!;
  const strokes = medians((await activity.getAttribute('data-character'))!);
  await draw(page, strokes[0]);
  if (strokes.length > 1) {
    await expect(activity).toHaveAttribute('data-accepted', '1');
    await page.getByTestId('writing-undo').click();
    await expect(activity).toHaveAttribute('data-accepted', '0');
    // Skipping moves on without evidence.
    await page.getByTestId('activity-skip').click();
  } else {
    await expect(activity).toHaveAttribute('data-phase', 'feedback');
    await expect(page.getByTestId('activity-skip')).toHaveCount(0);
    await page.getByTestId('writing-continue').click();
  }
  await expect(activity).not.toHaveAttribute('data-concept', first);
  await expect(page.getByTestId('writing-guide')).toHaveCount(0);

  await page.getByTestId('activity-pause').click();
  await expect(page.getByTestId('pause-overlay')).toBeVisible();
  await page.getByTestId('activity-resume').click();
  await page.getByTestId('activity-exit').click();
  await page.getByTestId('exit-leave').click();
  await expect(page.getByTestId('step-d8-write')).toBeVisible();
});

test('writing review: a character written after the pinyin hint is assisted', async ({ page }) => {
  await page.getByTestId('step-d8-write').click();
  const activity = page.getByTestId('writing-activity');
  await expect(activity).toHaveAttribute('data-phase', 'recall');
  await page.getByTestId('activity-pinyin').click();
  await expect(page.getByTestId('writing-pinyin')).not.toBeEmpty();
  // The stroke hint is still offered after pinyin.
  await expect(page.getByTestId('activity-hint')).toBeVisible();
  await writeCharacter(page);
  await page.getByTestId('writing-continue').click();
  await expect(page.getByTestId('writing-pinyin')).toHaveCount(0);
  await writeCharacter(page);
  await page.getByTestId('writing-continue').click();
  // Skip the rest: two answered, one of them assisted.
  for (let i = 2; i < 11; i++) await page.getByTestId('activity-skip').click();
  await expect(page.getByTestId('result-score')).toContainText('1 / 2');
});
