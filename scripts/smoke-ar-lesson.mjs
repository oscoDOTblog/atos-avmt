// Plays one question in AR in the IWSDK emulator with a real controller ray: enter, open a lesson, answer, move on, leave.
// npm run runtime -- run --require-server -- node scripts/smoke-ar-lesson.mjs   Exit codes: 1 a check failed, 2 the test broke.
import { iwsdkSync } from 'iwsdk-agent-kit/cli-sync';

process.on('uncaughtException', (e) => { console.log(e.failed ? e.message : `BROKE ${e.stack ?? e}`); process.exit(e.failed ? 1 : 2); });
const call = (group, action, input = {}) => {
  const reply = JSON.parse(iwsdkSync([group, action, '--input-json', JSON.stringify(input)]));
  if (!reply.ok) throw Error(`${group} ${action}: ${JSON.stringify(reply.error).slice(0, 300)}`);
  return reply.data.result;
};
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const check = (what, good, saw) => {
  if (good) return console.log(`ok    ${what}`);
  throw Object.assign(Error(`FAIL  ${what}. Saw: ${JSON.stringify(saw)?.slice(0, 400)}`), { failed: true });
};
const until = (what, read, good, ms = 20000) => {
  let saw;
  for (const end = Date.now() + ms; Date.now() < end; sleep(300)) {
    try { saw = read(); } catch (e) { saw = String(e).slice(0, 200); continue; }
    if (good(saw)) { console.log(`ok    ${what}`); return saw; }
  }
  return check(what, false, saw);
};
const click = (testId) => { try { call('browser', 'interact', { steps: [{ action: 'click', locator: { testId } }] }); return true; } catch { return false; } };
const targets = () => { const r = call('xr', 'list-targets'); return r.targets ?? r; };
const named = (name) => targets().find((t) => t.name === name);
const press = (name) => {
  const t = until(`${name} is there`, () => named(name), Boolean);
  const c = t.center ?? t.position;
  call('xr', 'look-at', { device: 'controller-right', target: Array.isArray(c) ? { x: c[0], y: c[1], z: c[2] } : c });
  sleep(250);
  call('xr', 'select', { device: 'controller-right', duration: 0.2 });
  sleep(700);
};
let panel;
const text = (id) => {
  panel ??= call('ecs', 'find', { namePattern: 'Workstation Panel', limit: 1 }).entities[0].entityIndex;
  return JSON.stringify(call('ui', 'inspect', { entityIndex: panel, selector: `#${id}` })).match(/"text":"([^"]*)"/)?.[1] ?? '';
};

// In 2D there is no AR world yet, so its status is an error.
const inAr = () => { try { return call('xr', 'status').sessionActive; } catch { return false; } };
const began = Date.now();
if (inAr()) call('xr', 'exit');
call('browser', 'reload');
sleep(3000);
until('the page is open', () => inAr() || call('browser', 'snapshot'), Boolean, 90000);
if (!inAr()) {
  click('welcome-skip');
  sleep(800);
  click('ar-prepare');
  until('AR starts', () => { click('ar-enter'); sleep(1500); return inAr(); }, Boolean, 90000);
}
until('the panel is in view', () => targets().some((t) => t.name === 'btn-home-lessons'), Boolean, 40000);
press('btn-home-lessons');
// Day 1, step 3: Sound Hunt with the three first words.
for (let i = 0; i < 20 && !text('day-title').startsWith('第一天'); i++) press('btn-day-prev');
check('Day 1 is open', text('day-title').startsWith('第一天'), text('day-title'));
press('btn-step-2');
// A learner who has not met the words sees them first.
for (let i = 0; i < 6 && text('act-title') === '认识新词'; i++) press('btn-act-next');
until('a question with at least two answers', () => targets().filter((t) => t.name.startsWith('activity-option-')).length, (n) => n >= 2);
until('the answers can be chosen', () => Boolean(named('btn-act-skip')), Boolean);
sleep(500);
press('activity-option-0');
const count = text('act-count');
press('btn-act-continue');
until('the next question comes', () => text('act-count'), (now) => now !== count);
press('btn-act-exit');
if (named('btn-exit-leave')) press('btn-exit-leave');
until('back at the lessons', () => Boolean(named('btn-step-2')), Boolean);
// Controller models come from a CDN, which a test machine may block.
const errors = call('browser', 'logs', { count: 200 });
const bad = (Array.isArray(errors) ? errors : errors.logs ?? []).filter((l) => l.level === 'error' && l.timestamp >= began && !/favicon|WebGL|GPU|webxr-input-profiles/i.test(JSON.stringify(l)));
check('no errors in the browser log', bad.length === 0, bad.slice(0, 3));
