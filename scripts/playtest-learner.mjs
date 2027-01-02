// A clumsy robot learner: a new profile that taps through every step of every lesson in 2D. It gets answers wrong, taps twice,
// taps too early, turns the tablet, pauses and reloads in the middle. It looks for places where a learner gets stuck, has to
// scroll to find the next button, sees English inside an activity, or meets a broken picture. Every run differs, so it is not a test.
//   npm run build && node scripts/playtest-learner.mjs [tablet|upright|phone] [seed] [lesson number, or 0 for all] [folder for pictures]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const SIZES = { tablet: [1024, 640], upright: [640, 1024], phone: [390, 844] };
const [size = 'tablet', seedText, only = '0', folder = 'test-results/learner'] = process.argv.slice(2);
const seed = Number(seedText ?? Date.now() % 1e6);
const port = 4300 + Object.keys(SIZES).indexOf(size) * 10 + (Number(only) % 10);
mkdirSync(folder, { recursive: true });
let a = seed;
const random = () => {
  a = (a + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), a | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (list) => list[Math.floor(random() * list.length)];

const server = spawn('node', ['scripts/serve-static.mjs', 'dist', String(port), '127.0.0.1'], { stdio: 'ignore' });
process.on('exit', () => server.kill());
await new Promise((r) => setTimeout(r, 1000));
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const [width, height] = SIZES[size];
const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, baseURL: `http://127.0.0.1:${port}` });
const page = await context.newPage();

const found = new Map();
let at = 'start';
const moves = [];
function note(kind, detail, where = at) {
  const key = `${kind}|${where}|${detail}`;
  found.set(key, { kind, where, detail, times: (found.get(key)?.times ?? 0) + 1 });
}
page.on('pageerror', (e) => note('error', String(e).slice(0, 200)));
page.on('console', (m) => { if (m.type() === 'error') note('console', m.text().slice(0, 200)); });
page.on('response', (r) => { if (r.status() >= 400) note('missing file', new URL(r.url()).pathname); });

/** What is on screen now, read in one go. */
const look = () => page.evaluate(() => {
  const id = (name) => document.querySelector(`[data-testid="${name}"]`);
  const box = (e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; };
  const on = (name) => { const e = id(name); return Boolean(e && !e.disabled && e.getClientRects().length); };
  const root = document.querySelector('.activity');
  const main = id('selection-activity') ?? document.querySelector('.memory') ?? id('market-activity') ?? id('writing-activity') ?? id('discovery-activity');
  const choices = [...document.querySelectorAll('[data-testid="activity-option"],[data-testid="missing-option"],[data-testid="memory-cell"],[data-testid="market-item"]')];
  const next = ['activity-continue', 'activity-start', 'discovery-next', 'writing-continue', 'writing-start', 'memory-ready', 'market-submit'].filter(on);
  const pictures = [...document.querySelectorAll('.activity img')].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute('src'));
  const copy = root?.cloneNode(true);
  copy?.querySelectorAll('.pinyin,[data-testid*="pinyin"],.activity__overlay,[data-testid="exit-confirm"]').forEach((e) => e.remove());
  const english = (copy?.textContent ?? '').match(/[A-Za-z]{3,}/g) ?? [];
  const cut = [...document.querySelectorAll('.activity .option,.activity .prompt,.activity .hanzi')].filter((e) => e.scrollWidth - e.clientWidth > 3).map((e) => `${e.className.split(' ')[0]} "${e.textContent.trim().slice(0, 14)}" by ${e.scrollWidth - e.clientWidth}px`);
  return {
    activity: main?.dataset.activity ?? main?.dataset.testid ?? null, phase: main?.dataset.phase ?? null,
    target: id('activity-prompt')?.dataset.concept ?? null,
    choices: choices.map((e) => ({ concept: e.dataset.concept, cell: e.dataset.cell, off: e.disabled || e.ariaDisabled === 'true', ...box(e) })),
    next: next.map((name) => ({ name, ...box(id(name)) })),
    small: [...document.querySelectorAll('.activity button')].filter((e) => e.getClientRects().length && !e.disabled).map((e) => ({ what: e.dataset.testid ?? e.className, ...box(e) })).filter((b) => b.width < 44 || b.height < 44).map((b) => `${b.what} ${Math.round(b.width)}x${Math.round(b.height)}`),
    done: Boolean(id('result-score') ?? id('result-learned') ?? id('result-back')), unavailable: Boolean(id('activity-unavailable')), overlay: Boolean(id('pause-overlay')), confirm: Boolean(id('exit-confirm')),
    pictures, english, cut, wide: document.documentElement.scrollWidth - innerWidth, tall: innerHeight, stamp: `${main?.dataset.phase}|${id('activity-progress')?.getAttribute('aria-label')}|${main?.dataset.concept}|${main?.dataset.accepted}|${id('market-basket')?.childElementCount}|${main?.dataset.found}|${main?.dataset.round}`,
  };
});
const tap = async (name) => page.locator(`[data-testid="${name}"]`).first().click({ timeout: 3000 }).then(() => true, () => false);
const seen = new Set();
async function picture(label) {
  if (seen.has(label)) return;
  seen.add(label);
  await page.waitForTimeout(700); // Let the writing animation settle.
  await page.screenshot({ path: `${folder}/${size}-${label}.png` });
}

function judge(s) {
  const where = `${at} (${s.activity}, ${s.phase})`;
  for (const p of s.pictures) note('broken picture', p, where);
  for (const c of s.cut) note('text cut off', c, where);
  for (const b of s.small) note('small button', b, where);
  if (s.english.length) note('English in the activity', s.english.join(' '), where);
  if (s.wide > 0) note('page wider than the screen', `${s.wide}px`, where);
  for (const n of s.next) if (n.top > s.tall - 20 && n.name !== 'market-submit') note('next button below the screen', `${n.name}, ${Math.round(n.bottom - s.tall)}px`, `${s.activity}, ${s.phase}`);
  const live = s.choices.filter((c) => !c.off), last = Math.max(0, ...live.map((c) => c.bottom));
  if (live.length && last > s.tall + 8) note('answers below the screen', `${Math.round(last - s.tall)}px`, `${s.activity}, ${live.length} choices`);
}

async function clumsy(s) {
  const roll = random();
  if (roll < 0.012) { moves.push('turn'); const v = page.viewportSize(); await page.setViewportSize({ width: v.height, height: v.width }); await page.waitForTimeout(300); const t = await look(); if (t.stamp !== s.stamp && t.activity !== s.activity) note('turning the screen lost the place', `${s.stamp} to ${t.stamp}`); await page.setViewportSize(v); }
  else if (roll < 0.03) { moves.push('pause'); if (await tap('activity-pause')) { await page.waitForTimeout(200); await tap('activity-resume'); } }
  else if (roll < 0.045) { moves.push('almost left'); if (await tap('activity-exit')) { await page.waitForTimeout(150); await tap('exit-stay'); await page.waitForTimeout(100); if ((await look()).overlay) await tap('activity-resume'); } }
  else if (roll < 0.06) { moves.push('pinyin'); await tap('activity-pinyin'); }
  else if (roll < 0.075) { moves.push('hint'); await tap('activity-hint'); }
}

/** Plays whatever is open until its result. */
async function play(limit = 240) {
  let same = 0, before = '', taps = 0;
  const started = Date.now();
  for (let i = 0; i < limit; i++) {
    const s = await look();
    if (s.done) { await picture(`result`); return { taps, seconds: Math.round((Date.now() - started) / 1000) }; }
    if (s.unavailable) { note('activity unavailable', s.activity ?? ''); return null; }
    if (!s.activity) { await page.waitForTimeout(250); if (i > 30 && !before) { note('nothing opened', ''); return null; } continue; }
    if (s.confirm) { await tap('exit-stay'); continue; }
    if (s.overlay) { await tap('activity-resume'); continue; }
    judge(s);
    const before2 = s.stamp;
    same = s.stamp === before ? same + 1 : 0;
    before = s.stamp;
    if (same > 45) { note('stuck', `${s.stamp}; last: ${moves.slice(-6).join(', ')}`); await page.screenshot({ path: `${folder}/${size}-stuck-${at}.png` }); await tap('activity-skip'); if (same > 60) return null; }
    await clumsy(s);
    const live = s.choices.filter((c) => !c.off);
    const names = s.next.map((n) => n.name);
    await picture(`${s.activity}-${s.phase}-${s.choices.length}`);
    let did = false;
    if (names.includes('activity-continue')) did = await tap('activity-continue');
    else if (names.includes('activity-start')) did = await tap('activity-start');
    else if (names.includes('discovery-next')) did = await tap('discovery-next');
    else if (names.includes('writing-continue')) did = await tap('writing-continue');
    else if (names.includes('writing-start')) did = await tap('writing-start');
    else if (names.includes('memory-ready')) did = await tap('memory-ready');
    else if (names.includes('market-submit') && random() < 0.55) did = await tap('market-submit');
    else if (live.length) {
      const right = live.find((c) => c.concept === s.target);
      const choice = right && random() < 0.75 ? right : pick(live);
      const box = { x: choice.left + choice.width / 2, y: choice.top + choice.height / 2 };
      if (box.y > s.tall - 4 || box.y < 0) { await page.mouse.wheel(0, box.y - s.tall / 2); await page.waitForTimeout(120); }
      else { await page.touchscreen.tap(box.x, box.y); if (random() < 0.15) { moves.push('double tap'); await page.touchscreen.tap(box.x, box.y); } }
      did = true;
      moves.push(`tap ${choice.concept ?? choice.cell}`);
    } else if (s.activity === 'writing-activity') {
      if (s.phase === 'observe') await page.waitForTimeout(150);
      if (same > 1) did = await tap('activity-skip');
      else { const pad = await page.locator('[data-testid="drawing-canvas"]').first().boundingBox().catch(() => null); if (pad) { await page.mouse.move(pad.x + pad.width * .2, pad.y + pad.height * .5); await page.mouse.down(); await page.mouse.move(pad.x + pad.width * .8, pad.y + pad.height * .48, { steps: 6 }); await page.mouse.up(); did = true; } }
    }
    if (did) taps++;
    await page.waitForTimeout(did ? 60 : 180);
    if (before2 === '' ) break;
  }
  note('never finished', `after ${limit} turns; last: ${moves.slice(-6).join(', ')}`);
  return null;
}

async function openLessons() {
  if (await page.getByTestId('menu-toggle').isVisible().catch(() => false)) await tap('menu-toggle');
  await tap('nav-foundations');
  await page.getByTestId('foundations-screen').waitFor({ timeout: 8000 });
}

await page.goto('/');
await page.getByTestId('welcome-screen').waitFor();
await picture('welcome');
await tap('welcome-skip');
await page.getByTestId('home-screen').waitFor();
await picture('home');
await openLessons();
await picture('lessons');
const steps = await page.evaluate(() => [...document.querySelectorAll('[data-testid^="step-"]')].map((e) => e.dataset.testid));
const wanted = only === '0' ? steps : steps.filter((s) => s.startsWith(only === '15' ? 'step-family' : only === '16' ? 'step-phrases' : `step-d${only}-`));
const report = [];
for (const step of wanted) {
  at = step.replace('step-', '');
  const button = page.locator(`[data-testid="${step}"]`);
  await button.scrollIntoViewIfNeeded().catch(() => {});
  if (!(await button.click({ timeout: 4000 }).then(() => true, () => false))) { note('step does not open', ''); await page.goto('/'); await openLessons(); continue; }
  if (random() < 0.06) { moves.push('reload'); await page.waitForTimeout(700); await page.reload(); await page.waitForTimeout(700); if (!(await look()).activity) { await page.goto('/'); await openLessons(); await button.click({ timeout: 4000 }).catch(() => {}); } }
  const r = await play();
  report.push({ step: at, ...(r ?? { failed: true }) });
  console.log(`${r ? 'ok  ' : 'BAD '} ${at} ${r ? `${r.taps} taps, ${r.seconds} s` : ''}`);
  await page.goto('/');
  await page.getByTestId('home-screen').waitFor();
  await openLessons();
}
await picture('lessons-after');
const findings = [...found.values()].sort((x, y) => x.kind.localeCompare(y.kind));
writeFileSync(`${folder}/${size}.json`, JSON.stringify({ size, seed, report, findings }, null, 2));
console.log(`\nseed ${seed}, ${report.filter((r) => !r.failed).length} of ${report.length} steps finished`);
for (const f of findings) console.log(`${f.kind.padEnd(28)} ${f.where}  ${f.detail}  x${f.times}`);
await browser.close();
process.exit(0);
