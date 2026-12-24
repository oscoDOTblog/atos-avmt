// M2 activities in 2D (A02, A04 partial, A14 partial): Object Discovery,
// Sound Hunt, Character Smash and Number Rush on the draft Week 1 content.
// Speech clips are blocked and the browser reports no speech voices, so
// audio prompts take the deterministic "audio unavailable" path (pinyin
// fallback, answers counted as assisted). Simulated input only.
import { expect, test, type Page } from '@playwright/test';
import { meetWeek1, navigate, nextWord, skipWelcome } from './helpers';

const GLOSSES = ['hello', 'apple', 'water', 'book', 'cat', 'dog', 'tea', 'banana', 'chair', 'three', 'person', 'mouth', 'radical'];

// The offline service worker would answer clip requests before routing sees them.
test.use({ serviceWorkers: 'block' });

test.beforeEach(async ({ page }) => {
  await page.route('**/assets/audio/zh/**', (route) => route.abort());
  await page.addInitScript(() => {
    if ('speechSynthesis' in window) speechSynthesis.getVoices = () => [];
  });
  await skipWelcome(page);
  await meetWeek1(page);
  await navigate(page, 'foundations');
  await expect(page.getByTestId('foundations-screen')).toBeVisible();
});

/** Exercise area text must carry no English (pinyin is allowed once revealed). */
async function expectNoEnglish(page: Page, testId: string): Promise<void> {
  const text = (await page.getByTestId(testId).innerText()).toLowerCase();
  for (const word of GLOSSES) expect(text).not.toMatch(new RegExp(`\\b${word}\\b`));
}

async function answer(page: Page, correct: boolean): Promise<void> {
  const activity = page.getByTestId('selection-activity');
  await expect(activity).toHaveAttribute('data-phase', 'answering');
  const target = await page.getByTestId('activity-prompt').getAttribute('data-concept');
  const options = page.getByTestId('activity-option');
  const pick = correct
    ? options.and(page.locator(`[data-concept="${target}"]`))
    : options.and(page.locator(`:not([data-concept="${target}"])`)).first();
  await pick.click();
}

/** Plays a selection step to the end; the first `wrong` questions start with a miss. */
async function playSelection(page: Page, questions: number, wrong = 0): Promise<void> {
  // Every activity starts with a real question (ADR 0023).
  await expect(page.getByTestId('activity-demo')).toHaveCount(0);
  for (let i = 0; i < questions; i++) {
    if (i < wrong) {
      await answer(page, false);
      await expect(page.getByTestId('selection-activity')).toHaveAttribute('data-phase', 'correction');
      await expect(page.locator('.option--wrong .option__mark--no')).toHaveCount(1);
      await expect(page.locator('.option--correct')).toHaveCount(1);
    } else {
      await answer(page, true);
    }
    await expect(page.getByTestId('activity-feedback')).toBeVisible();
    await expectNoEnglish(page, 'selection-activity');
    await page.getByTestId('activity-continue').click();
  }
  await expect(page.getByTestId('activity-result')).toBeVisible();
}

test('Foundations lists Weeks 1 and 2 (Days 1–14) with every step playable in 2D', async ({ page }) => {
  await expect(page.getByTestId('draft-notice')).toBeVisible();
  for (let day = 1; day <= 14; day++) await expect(page.getByTestId(`lesson-${day}`)).toBeVisible();
  await expect(page.getByTestId('step-d4-learn-a')).toBeEnabled();
  await expect(page.getByTestId('step-d8-smash-b')).toBeEnabled();
  await expect(page.getByTestId('step-d14-write')).toBeEnabled();
  await expect(page.getByTestId('step-d1-objects')).toBeEnabled();
  // M3: Stroke Master, Memory Chamber and Number Order are playable.
  for (const step of ['d1-write', 'd7-write', 'd8-write', 'd2-memory', 'd3-number-order']) await expect(page.getByTestId(`step-${step}`)).toBeEnabled();
  await expect(page.locator('.lesson__later')).toHaveCount(0);
});

test('Object Discovery shows each item before moving on and lists what was introduced', async ({ page }) => {
  await page.getByTestId('step-d1-objects').click();
  const discovery = page.getByTestId('discovery-activity');
  for (const [hanzi, key] of [['苹果', 'apple'], ['水', 'water'], ['书', 'book']]) {
    await expect(page.getByTestId('discovery-hanzi')).toHaveText(hanzi);
    await expect(discovery).toHaveAttribute('data-inspected', 'true');
    const picture = discovery.locator('.visual__image');
    await expect(picture).toHaveJSProperty('src', new URL(`/assets/cards/${key}.png`, page.url()).href);
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(256);
    await expectNoEnglish(page, 'discovery-activity');
    await page.getByTestId('discovery-next').click();
  }
  await expect(page.getByTestId('result-learned')).toHaveText('苹果 水 书');
  await page.getByTestId('result-back').click();
  await expect(page.getByTestId('step-d1-objects')).toContainText('已完成');
});

test('the animated greeting pauses, plays once and replays in 3D', async ({ page }) => {
  await page.getByTestId('step-d1-greeting').click();
  const canvas = page.getByTestId('object-view').locator('canvas');
  await expect(canvas).toHaveAttribute('data-state', 'playing');
  await page.getByTestId('activity-pause').click();
  await expect(canvas).toHaveAttribute('data-state', 'paused');
  const frame = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const paused = await frame();
  await page.waitForTimeout(250);
  expect(await frame()).toBe(paused);
  await page.getByTestId('activity-resume').click();
  await expect(canvas).toHaveAttribute('data-state', 'held', { timeout: 10000 });
  const end = await frame();
  await page.getByTestId('activity-replay').click();
  await expect(canvas).toHaveAttribute('data-state', 'playing');
  expect(await frame()).not.toBe(end);
});

test('reduced motion shows the last 3D pose without playing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByTestId('step-d1-greeting').click();
  await expect(page.getByTestId('object-view').locator('canvas')).toHaveAttribute('data-state', 'held');
});

test('the 你好 demonstration plays once, pauses, replays and holds its last frame', async ({ page }) => {
  await page.route('**/assets/motion/*.glb', route => route.abort());
  await page.addInitScript(stubVoice);
  await page.reload();
  await page.getByTestId('step-d1-greeting').click();
  const demo = page.getByTestId('demonstration');
  await expect(demo).toHaveAttribute('data-state', 'playing');
  await expect(page.getByTestId('discovery-activity').locator('[data-placeholder]')).toHaveCount(0);
  await page.getByTestId('activity-pause').click();
  const frame = () => demo.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const paused = await frame();
  await page.waitForTimeout(300);
  expect(await frame()).toBe(paused);
  await page.getByTestId('activity-resume').click();
  await expect(demo).toHaveAttribute('data-state', 'held', { timeout: 8000 });
  const end = await frame();
  expect(end).not.toBe(paused);
  await page.getByTestId('activity-replay').click();
  await expect(demo).toHaveAttribute('data-state', 'playing');
  expect(await frame()).not.toBe(end);
  await expectNoEnglish(page, 'discovery-activity');
});

test('reduced motion shows the finished 你好 demonstration at once', async ({ page }) => {
  await page.route('**/assets/motion/*.glb', route => route.abort());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByTestId('step-d1-greeting').click();
  await expect(page.getByTestId('demonstration')).toHaveAttribute('data-state', 'held');
});

test('你好 falls back to the emoji when its demonstration cannot load', async ({ page }) => {
  await page.route('**/assets/motion/*.glb', route => route.abort());
  await page.route('**/assets/demos/*.json', (route) => route.abort());
  await page.getByTestId('step-d1-greeting').click();
  await expect(page.getByTestId('discovery-activity').locator('[data-placeholder]')).toHaveText('👋');
  await expect(page.getByTestId('discovery-next')).toBeEnabled();
});

test('Day 5 discovery shows the rendered object, and the old picture if it cannot load', async ({ page }) => {
  await page.getByTestId('step-d5-learn-a').click();
  const picture = page.getByTestId('discovery-activity').locator('.visual__image');
  await expect(picture).toHaveAttribute('src', /assets\/cards\/sun\.png$/);
  await expect.poll(() => picture.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(256);
  await page.route('**/assets/cards/moon.png', (route) => route.abort());
  await nextWord(page);
  await expect(picture).toHaveAttribute('src', /assets\/images\/moon\.webp$/);
});

test('Day 4 shows the new person and mouth models', async ({ page }) => {
  await page.getByTestId('step-d4-learn-a').click();
  const view = page.getByTestId('object-view');
  await expect(view).toHaveAttribute('data-ready', 'true');
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('人');
  await nextWord(page);
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('口');
  await expect(view).toHaveAttribute('data-ready', 'true');
});

test('a missing action falls back to the still model and the next action still plays', async ({ page }) => {
  await page.route('**/assets/motion/pick-up.glb', route => route.abort());
  await page.getByTestId('step-d10-learn-b').click();
  const view = page.getByTestId('object-view');
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('拿');
  await expect(view).toHaveAttribute('data-ready', 'true');
  await expect(view.locator('canvas')).not.toHaveAttribute('data-state', 'playing');
  await nextWord(page);
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('放');
  await expect(view.locator('canvas')).toHaveAttribute('data-state', /playing|held/);
});

test('Day 4 falls back to the dtp-manny picture and keeps the radical variant', async ({ page }) => {
  await page.route('**/assets/models/person.glb', route => route.abort());
  await page.route('**/assets/cards/person.png', route => route.abort());
  await page.getByTestId('step-d4-learn-a').click();
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('人');
  await expect(page.getByTestId('discovery-variants')).toHaveText('亻');
  const picture = page.getByTestId('discovery-activity').locator('.visual__image');
  await expect(picture).toHaveAttribute('src', /assets\/images\/person\.webp$/);
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(320);
  await expectNoEnglish(page, 'discovery-activity');
  await nextWord(page);
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('口');
  await expect(page.getByTestId('discovery-variants')).toHaveCount(0);
});

test('Sound Hunt: no demo, correction after a miss, independent score excludes assisted answers', async ({ page }) => {
  await page.getByTestId('step-d1-sound-hunt').click();
  // It starts with a real question, not a demonstration.
  await expect(page.getByTestId('selection-activity')).toHaveAttribute('data-phase', 'answering');
  await expect(page.getByTestId('activity-demo')).toHaveCount(0);
  // No voice: the prompt falls back to pinyin and the answer counts as assisted.
  await expect(page.getByTestId('prompt-fallback')).toBeVisible();
  await playSelection(page, 6, 1);
  await expect(page.getByTestId('result-score')).toContainText('0 / 6');
});

test('Character Smash uses Hanzi options; picture prompts give independent evidence', async ({ page }) => {
  await page.getByTestId('step-d1-character-smash').click();
  await expect(page.getByTestId('activity-option').first().locator('.option__hanzi')).toBeVisible();
  const kinds = new Set<string>();
  let independent = 0;
  for (let i = 0; i < 6; i++) {
    await expect(page.getByTestId('selection-activity')).toHaveAttribute('data-phase', 'answering');
    const kind = (await page.getByTestId('activity-prompt').getAttribute('data-kind')) as string;
    kinds.add(kind);
    if (kind === 'picture') independent++;
    await answer(page, true);
    await page.getByTestId('activity-continue').click();
  }
  expect([...kinds].every((k) => ['audio', 'picture'].includes(k))).toBe(true);
  await expect(page.getByTestId('result-score')).toContainText(`${independent} / 6`);
});

test('Number Rush shows quantities or audio and written numbers 1–3', async ({ page }) => {
  await page.getByTestId('step-d1-number-rush').click();
  for (let i = 0; i < 6; i++) {
    await expect(page.getByTestId('selection-activity')).toHaveAttribute('data-phase', 'answering');
    const prompt = page.getByTestId('activity-prompt');
    if ((await prompt.getAttribute('data-kind')) === 'quantity') {
      const target = (await prompt.getAttribute('data-concept')) as string;
      const expected = { 'vocab.one': 1, 'vocab.two': 2, 'vocab.three': 3 }[target];
      await expect(prompt.locator('.visual__dot')).toHaveCount(expected as number);
    }
    for (const text of await page.locator('.option__hanzi').allInnerTexts()) expect(['一', '二', '三']).toContain(text);
    await answer(page, true);
    await page.getByTestId('activity-continue').click();
  }
  await expect(page.getByTestId('activity-result')).toBeVisible();
});

/** A stand-in Mandarin voice that finishes at once, so prompts are not degraded. */
function stubVoice(): void {
  const w = window as unknown as Record<string, unknown>;
  w.SpeechSynthesisUtterance = class {
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(public text: string) {}
  };
  speechSynthesis.getVoices = () => [{ lang: 'zh-CN', name: 'stub' } as SpeechSynthesisVoice];
  speechSynthesis.speak = (u) => void setTimeout(() => (u as unknown as { onend?: () => void }).onend?.(), 20);
  speechSynthesis.cancel = () => undefined;
}

test('pinyin stays hidden until the pinyin hint; hinted answers are assisted (ADR 0007)', async ({ page }) => {
  await page.addInitScript(stubVoice);
  await page.reload();
  await expect(page.getByTestId('foundations-screen')).toBeVisible();

  // Discovery: revealing pinyin is free, and each item starts hidden again.
  await page.getByTestId('step-d1-objects').click();
  await expect(page.getByTestId('discovery-activity')).toHaveAttribute('data-inspected', 'true');
  await expect(page.getByTestId('discovery-pinyin')).toHaveCount(0);
  await page.getByTestId('activity-pinyin').click();
  await expect(page.getByTestId('discovery-pinyin')).toBeVisible();
  await expect(page.getByTestId('activity-pinyin')).toHaveCount(0);
  await page.getByTestId('discovery-next').click();
  await expect(page.getByTestId('discovery-hanzi')).toHaveText('水');
  await expect(page.getByTestId('discovery-pinyin')).toHaveCount(0);
  await page.getByTestId('activity-exit').click();
  await page.getByTestId('exit-leave').click();

  // Sound Hunt: the hinted first answer is assisted; the rest are independent.
  await page.getByTestId('step-d1-sound-hunt').click();
  await expect(page.getByTestId('selection-activity')).toHaveAttribute('data-phase', 'answering');
  await expect(page.getByTestId('prompt-fallback')).toHaveCount(0);
  await page.getByTestId('activity-pinyin').click();
  await expect(page.getByTestId('prompt-fallback')).toBeVisible();
  await expectNoEnglish(page, 'selection-activity');
  await answer(page, true);
  await page.getByTestId('activity-continue').click();
  await expect(page.getByTestId('selection-activity')).toHaveAttribute('data-phase', 'answering');
  await expect(page.getByTestId('prompt-fallback')).toHaveCount(0);
  await expect(page.getByTestId('activity-pinyin')).toBeVisible();
  await playSelection(page, 5);
  await expect(page.getByTestId('result-score')).toContainText('5 / 6');
});

test('Character Smash shows option pinyin only after the pinyin hint', async ({ page }) => {
  await page.getByTestId('step-d1-character-smash').click();
  await expect(page.getByTestId('selection-activity')).toHaveAttribute('data-phase', 'answering');
  await expect(page.getByTestId('option-pinyin')).toHaveCount(0);
  await page.getByTestId('activity-pinyin').click();
  await expect(page.getByTestId('option-pinyin')).toHaveCount(await page.getByTestId('activity-option').count());
  await answer(page, true);
  await page.getByTestId('activity-continue').click();
  await expect(page.getByTestId('selection-activity')).toHaveAttribute('data-phase', 'answering');
  await expect(page.getByTestId('option-pinyin')).toHaveCount(0);
});

test('hint hides distractors; pause blocks input; exit asks first and returns to the list', async ({ page }) => {
  await page.getByTestId('step-d2-sound-hunt').click();
  await expect(page.getByTestId('selection-activity')).toHaveAttribute('data-phase', 'answering');
  await expect(page.locator('.option:not(.option--hidden)')).toHaveCount(4);
  await page.getByTestId('activity-hint').click();
  await expect(page.locator('.option:not(.option--hidden)')).toHaveCount(2);

  await page.getByTestId('activity-pause').click();
  await expect(page.getByTestId('pause-overlay')).toBeVisible();
  await expect(page.getByTestId('activity-resume')).toBeFocused();
  await page.getByTestId('activity-resume').click();
  await expect(page.getByTestId('pause-overlay')).toHaveCount(0);

  await page.getByTestId('activity-exit').click();
  await expect(page.getByTestId('exit-confirm')).toBeVisible();
  await page.getByTestId('exit-stay').click();
  await expect(page.getByTestId('selection-activity')).toBeVisible();
  await page.getByTestId('activity-exit').click();
  await page.getByTestId('exit-leave').click();
  await expect(page.getByTestId('lesson-1')).toBeVisible();
});

test('skip moves on without counting the question as wrong', async ({ page }) => {
  await page.getByTestId('step-d2-review-numbers').click();
  await expect(page.getByTestId('activity-demo')).toHaveCount(0);
  await expect(page.getByTestId('selection-activity')).toHaveAttribute('data-phase', 'answering');
  await page.getByTestId('activity-skip').click();
  for (let i = 0; i < 2; i++) {
    await answer(page, true);
    await page.getByTestId('activity-continue').click();
  }
  await expect(page.getByTestId('result-score')).toContainText('/ 2');
});

test('a missing render falls back to the original picture or emoji', async ({ page }) => {
  await page.route('**/assets/cards/*.png', (route) => route.abort());
  await page.getByTestId('step-d1-objects').click();
  const discovery = page.getByTestId('discovery-activity');
  await expect(discovery.locator('[data-placeholder]')).toHaveText('🍎');
  await page.getByTestId('discovery-next').click();
  const picture = discovery.locator('.visual__image');
  await expect(picture).toHaveJSProperty('src', new URL('/assets/images/water.webp', page.url()).href);
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(320);
});

test('Day 2 uses all five matching cards; each word loads its own model once (ADR 0021)', async ({ page }) => {
  const models: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('.glb')) models.push(r.url()); });
  await page.getByTestId('step-d2-objects').click();
  const picture = page.getByTestId('discovery-activity').locator('.visual__image');
  for (const key of ['cat', 'dog', 'tea', 'banana', 'chair']) {
    await expect(picture).toHaveJSProperty('src', new URL(`/assets/cards/${key}.png`, page.url()).href);
    await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(256);
    await expect(page.getByTestId('object-stage').getByTestId('object-view')).toHaveAttribute('data-ready', 'true');
    await page.getByTestId('discovery-next').click();
  }
  expect(models.map((url) => new URL(url).pathname)).toEqual(['cat', 'dog', 'tea', 'banana', 'chair'].map((key) => `/assets/models/${key}.glb`));
});

test('Family pack plays the family first, then the parents, without a Day 15 label', async ({ page }) => {
  const family = page.getByTestId('lesson-15');
  await expect(family).toContainText('Family pack');
  await expect(family).not.toContainText('Day 15');
  await page.getByTestId('step-family-home').click();
  for (const word of ['家', '爸爸', '妈妈']) {
    await expect(page.getByTestId('discovery-hanzi')).toHaveText(word);
    await expect(page.getByTestId('object-view').locator('canvas')).toHaveAttribute('data-state', /playing|held/);
    await nextWord(page);
  }
  await expect(page.getByTestId('result-learned')).toHaveText('家 爸爸 妈妈');
});

test('long family previews wrap below the activity label on a phone', async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const step = page.getByTestId('step-family-read');
    await expect(step).toBeVisible();
    const metrics = await step.evaluate((el) => {
      const label = el.querySelector('.lesson__label')!.getBoundingClientRect();
      const preview = el.querySelector('.lesson__preview')!.getBoundingClientRect();
      return { labelBottom: label.bottom, previewTop: preview.top, fits: el.scrollWidth <= el.clientWidth };
    });
    expect(metrics.previewTop).toBeGreaterThanOrEqual(metrics.labelBottom);
    expect(metrics.fits).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});
