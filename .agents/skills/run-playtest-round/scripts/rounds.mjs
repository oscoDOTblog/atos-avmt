#!/usr/bin/env node
// Turns playtest notes into one small, checked round of changes, and back into questions for the next playtest. Run from the game's root. Node 20+, no dependencies.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';

const HELP = `node rounds.mjs <command>
  init                         start playtest/, with the health checks in playtest/settings.json
  start <notes.md> "<who>"     begin a round with somebody's notes, kept word for word
  check                        every line of the notes is sorted, and every item is complete
  pick "<who>" <id>...         what the user chose for this round
  later|no "<who>" <id> "<why>"  what the user decided against
  red <id> <smoke>             run scripts/smoke-<smoke>.mjs before the change. It has to fail
  prove <id> [picture]         run it again after the change. Without a smoke, give a picture from the game
  health                       run all health checks on the committed version
  fps <number> "<where>"       frame rate read on a headset. Name the headset, because only the slowest one counts as proof
  finish                       write playtest/round-<n>.md, the checklist for the headset
  answer <id> yes|no ["<words>"]  what the player said about it
  next                         where things stand and what to do now (start here after a break)
Exit codes: 0 fine, 1 a check failed, 2 can't run, 3 stop and ask the user`;
const DIR = 'playtest', ITEMS = `${DIR}/items.json`, LOG = `${DIR}/log.json`, SETTINGS = `${DIR}/settings.json`;
const KINDS = { bug: 'something is broken', feel: 'it works but feels wrong', idea: 'something new', rework: 'replace something that works', keep: 'the player liked it', skip: 'not about the game' };
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const stop = (code, text) => { console.log(text); process.exit(code); };
const now = () => new Date().toISOString();
const git = (...args) => spawnSync('git', args, { encoding: 'utf8' }).stdout.trim();
const save = log => writeFileSync(LOG, JSON.stringify(log, null, 2) + '\n');
const plain = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const isWork = i => ['bug', 'feel', 'idea', 'rework'].includes(i.kind);

// ---- Items are written by the agent, the log only by this script.
function load() {
  if (!existsSync(SETTINGS)) stop(2, 'Nothing here yet. Run: init');
  const settings = json(SETTINGS), log = json(LOG), items = json(ITEMS), round = log.rounds.at(-1);
  for (const i of items) i.log = log.items[i.id] ??= {};
  // An item that says "same" is another mention of an older one.
  for (const i of items) {
    const rounds = [i, ...items.filter(x => x.same === i.id)].map(x => x.round);
    i.raised = new Set(rounds).size;
    i.last = Math.max(...rounds);
  }
  const main = items.filter(i => !i.same && isWork(i));
  return { settings, log, items, main, round, n: log.rounds.length };
}
function state(i, n) {
  const l = i.log, decided = l.decision?.round >= i.last; // Brought up again later, it is open again.
  if (l.pickedIn === n && !l.proof) return 'to do';
  if (l.proof && !(l.answer && i.last > l.answer.round)) return l.answer ? 'confirmed' : 'waiting for the headset';
  if (decided) return l.decision.what === 'no' ? 'decided: no' : 'later';
  return 'undecided';
}
function find({ main }, id) { return main.find(i => i.id === id) ?? stop(2, `No item "${id}". There are: ${main.map(i => i.id).join(', ')}`); }
// Headings and quoted status lines aren't the player's words.
const linesOf = file => readFileSync(file, 'utf8').split('\n').map(l => l.trim()).filter(l => plain(l) && !/^[#>]/.test(l));

function problems({ items, round, n }) {
  const found = [], seen = new Set();
  if (!round) return ['No round yet. Run: start <notes.md> "<who>"'];
  for (const i of items) {
    const say = text => found.push(`${i.id || 'an item without an id'}: ${text}`);
    if (!/^[a-z][a-z0-9-]*$/.test(i.id ?? '') || seen.has(i.id)) say('needs its own id in lowercase letters, digits and dashes');
    seen.add(i.id);
    if (!KINDS[i.kind]) say(`"kind" is one of ${Object.keys(KINDS).join(', ')}`);
    if (!(i.round >= 1 && i.round <= n)) say(`"round" is 1 to ${n}`);
    if (!i.quote?.trim()) say('"quote" needs the words from the notes');
    if (i.same) { if (!items.some(x => x.id === i.same && !x.same)) say(`"same" names an older item that isn't itself a repeat`); continue; }
    if (isWork(i) && !i.do?.trim()) say('"do" says what will be true in the game afterwards');
    if (isWork(i) && !i.ask?.trim()) say('"ask" is the question that somebody wearing a headset can answer with yes or no');
  }
  // Every line of this round's notes belongs to an item, so nothing gets lost.
  const quotes = items.filter(i => i.round === n).map(i => plain(i.quote ?? ''));
  for (const line of linesOf(round.notes)) if (!quotes.some(q => q && (plain(line).includes(q) || q.includes(plain(line))))) found.push(`not sorted yet: "${line}"`);
  const text = plain(readFileSync(round.notes, 'utf8'));
  for (const i of items.filter(i => i.round === n && i.quote)) if (!text.includes(plain(i.quote))) found.push(`${i.id}: the quote isn't in the notes. Use the exact words`);
  return found;
}

// ---- Checks: a shell command, smoke:<name>, smoke:* (all of them) or size:<folder><<MB>.
const smokes = () => existsSync('scripts') ? readdirSync('scripts').filter(f => /^smoke-.+\.mjs$/.test(f)).map(f => f.slice(6, -4)).sort() : [];
const bytes = folder => readdirSync(folder, { recursive: true, withFileTypes: true }).reduce((sum, f) => sum + (f.isFile() ? statSync(`${f.parentPath ?? f.path}/${f.name}`).size : 0), 0);
function run(check, settings) {
  const [, kind, rest] = check.match(/^(smoke|size):(.+)$/) ?? [];
  if (kind === 'size') {
    const [folder, limit] = rest.split('<'), mb = existsSync(folder) ? bytes(folder) / 1e6 : NaN;
    return { code: mb <= Number(limit) ? 0 : 1, output: Number.isNaN(mb) ? `${folder} does not exist` : `${folder} is ${mb.toFixed(1)} MB, limit ${limit} MB` };
  }
  const file = `scripts/smoke-${rest}.mjs`;
  if (kind && !existsSync(file)) return { code: 2, output: `${file} does not exist` };
  const r = spawnSync(kind ? `${settings.smoke} ${file}` : check, { shell: true, encoding: 'utf8', timeout: 9e5, maxBuffer: 64e6 }), output = (r.stdout + r.stderr).trim();
  // Only a FAIL line from the smoke is a failed check. A missing GPU or server also exits 1.
  return { code: kind && r.status === 1 && !/^FAIL/m.test(output) ? 2 : r.status ?? 2, output };
}
const missed = i => (i.log.answers ?? []).filter(a => !a.yes).length;
const dirty = () => git('status', '--porcelain', '--', '.', `:!${DIR}`);
const changedSince = commit => git('diff', '--name-only', commit, 'HEAD', '--', '.', `:!${DIR}`);
/** Changes that nobody has confirmed on a headset, oldest first. */
const unconfirmed = ({ main, n }) => main.filter(i => state(i, n) === 'waiting for the headset').sort((a, b) => a.log.pickedIn - b.log.pickedIn);
/** The last reading on the slowest headset the game is for. Without "headset" in the settings, any headset counts. */
const reading = ({ log, settings: { fps: { headset } } }) => log.fps.findLast(f => !headset || new RegExp(`\\b${headset.replace(/\s+/g, '\\s*')}\\b`, 'i').test(f.where));
function fpsNote(all) {
  const { log, settings, n } = all, { target, headset = 'headset', everyRounds } = settings.fps, last = log.fps.at(-1), counts = reading(all);
  const slow = [counts, last].find(f => f?.fps < target);
  if (slow) return `${slow.fps} fps in round ${slow.round} (${slow.where}), target ${target}. This comes before new features`;
  if (!counts) return `The frame rate has never been read on a ${headset}${last ? `. ${last.fps} fps elsewhere (${last.where}) doesn't show how it runs there` : ''}`;
  const age = n - counts.round;
  return age >= everyRounds ? `The last ${headset} reading is ${age} rounds old (${counts.fps} fps)` : null;
}
/** The heaviest moment that a smoke weighed with weight() from xr.mjs. */
const heaviest = output => [...output.matchAll(/weight: (\d+) draw calls, (\d+) triangles/g)].map(m => ({ calls: +m[1], triangles: +m[2] })).sort((a, b) => b.calls - a.calls)[0];
const heavy = w => `${w.calls} draw calls and ${w.triangles} triangles`;

const commands = {
  init() {
    if (existsSync(SETTINGS)) stop(2, SETTINGS + ' already exists');
    mkdirSync(DIR, { recursive: true });
    copyFileSync(new URL('../assets/settings.json', import.meta.url), SETTINGS);
    if (existsSync('mvp/brief.json')) { // Keep the smoke command that worked while the game was built, and the headset it was planned for.
      const settings = json(SETTINGS), brief = json('mvp/brief.json');
      settings.smoke = brief.smoke ?? settings.smoke;
      settings.fps.headset = brief.player?.slowest ?? settings.fps.headset;
      writeFileSync(SETTINGS, JSON.stringify(settings, null, 2) + '\n');
    }
    writeFileSync(ITEMS, '[]\n');
    save({ rounds: [], items: {}, fps: [], health: null });
    stop(0, `${SETTINGS} written. Make its checks fit this game, then run: start <notes.md> "<who>"`);
  },
  start(file, ...who) {
    const all = load(), { log, round, settings } = all;
    if (!file || !existsSync(file) || !who.length) stop(2, 'Usage: start <notes.md> "<who>"');
    if (!linesOf(file).length) stop(2, 'The notes are empty');
    if (round && !round.finished) stop(2, `Round ${all.n} is still open. Finish it first`);
    const open = unconfirmed(all);
    if (open.length > settings.openChecks) stop(3, `${open.length} changes are waiting for somebody to try them on a headset. Record those answers before changing more:\n${open.map(i => `- ${i.id}: ${i.ask}`).join('\n')}`);
    const notes = `${DIR}/notes-${all.n + 1}.md`;
    if (file !== notes) copyFileSync(file, notes);
    log.rounds.push({ notes, by: who.join(' '), at: now(), build: git('rev-parse', '--short', 'HEAD') });
    save(log);
    stop(0, `Round ${all.n + 1}. Sort every line of ${notes} into ${ITEMS}, then run: check`);
  },
  check() {
    const all = load(), found = problems(all);
    if (found.length) stop(1, found.map(p => '- ' + p).join('\n'));
    console.log('Every line is sorted.\n');
    for (const kind of Object.keys(KINDS).slice(0, 4)) for (const i of all.main.filter(i => i.kind === kind && ['undecided', 'later'].includes(state(i, all.n))))
      console.log(`${kind.padEnd(7)} ${i.id.padEnd(24)} ${i.do}${i.raised > 1 ? `   (came up in ${i.raised} rounds)` : ''}${missed(i) ? `   (tried ${missed(i)}x, not fixed)` : ''}`);
    stop(0, `\nShow the user this list with your suggestion. They choose up to ${all.settings.perRound}, with at most one rework`);
  },
  pick(who, ...ids) {
    const all = load(), { log, settings, main, n } = all, found = problems(all);
    if (found.length) stop(1, found.map(p => '- ' + p).join('\n'));
    if (!who || !ids.length) stop(2, 'Usage: pick "<who>" <id>...');
    if (all.round.finished) stop(2, 'This round is finished. Run: start');
    const picked = [...new Set([...main.filter(i => i.log.pickedIn === n).map(i => i.id), ...ids])].map(id => find(all, id));
    if (picked.length > settings.perRound) stop(3, `${picked.length} is more than ${settings.perRound}. Ask the user what can wait`);
    if (picked.filter(i => i.kind === 'rework').length > 1) stop(3, 'One rework per round. Otherwise nobody can tell which one made it better or worse');
    // Something that keeps coming back needs an answer, even if the answer is no.
    const again = main.filter(i => i.raised > 1 && !picked.includes(i) && ['undecided', 'later'].includes(state(i, n)) && i.log.decision?.round !== n);
    if (again.length) stop(3, `These came up before and still have no answer for this round. Ask the user: now, later or no?\n${again.map(i => `- ${i.id}: ${i.do} (${i.raised} rounds)`).join('\n')}`);
    for (const i of picked) { i.log.pickedIn = n; i.log.pickedBy ??= who; if (ids.includes(i.id)) for (const key of ['decision', 'proof', 'red', 'answer']) delete i.log[key]; }
    save(log);
    stop(0, `Round ${n}: ${picked.map(i => i.id).join(', ')}. Bugs first`);
  },
  later(...args) { decide('later', args); },
  no(...args) { decide('no', args); },
  red(id, smoke) {
    const all = load(), i = find(all, id);
    if (state(i, all.n) !== 'to do') stop(2, `${id} is "${state(i, all.n)}"`);
    if (!smoke) stop(2, 'Usage: red <id> <smoke>');
    const r = run('smoke:' + smoke, all.settings);
    console.log(r.output.slice(-2000));
    if (r.code === 0) stop(1, 'It passes before the change, so it doesn\'t show the problem. Make it check what the player noticed');
    if (r.code !== 1) stop(2, 'It broke instead of failing a check. Fix the smoke or the emulator first');
    i.log.red = { smoke, saw: r.output.match(/^FAIL.*/m)[0].slice(0, 300), at: now() };
    save(all.log);
    stop(0, `Seen failing. If that line is about "${i.do}", change the game now`);
  },
  prove(id, picture) {
    const all = load(), i = find(all, id);
    if (i.log.pickedIn !== all.n) stop(2, `${id} isn't part of this round`);
    if (i.kind === 'bug' && !i.log.red) stop(2, `A bug needs a smoke that failed first. Run: red ${id} <smoke>. If no smoke can show it, mark it as "feel"`);
    if (i.log.red) {
      const r = run('smoke:' + i.log.red.smoke, all.settings);
      if (r.code) { console.log(r.output.slice(-2000)); stop(r.code === 1 ? 1 : 2, `${i.log.red.smoke} does not pass`); }
    } else if (!picture || !existsSync(picture)) stop(2, 'Give a picture from the running game, or run red with a smoke first');
    i.log.proof = { ...(i.log.red ? { smoke: i.log.red.smoke } : {}), ...(picture ? { picture } : {}), at: now() };
    save(all.log);
    stop(0, `${id} works here. Only somebody with a headset can confirm it`);
  },
  health() {
    const all = load(), { log, settings } = all;
    const open = dirty();
    if (open) stop(2, 'Commit first, so the result belongs to a version:\n' + open);
    const list = settings.health.flatMap(c => c === 'smoke:*' ? smokes().map(s => 'smoke:' + s) : [c]), results = {}, weights = [];
    for (const check of list) {
      const r = run(check, settings);
      results[check] = r.code;
      if (check.startsWith('smoke:')) weights.push(r.output);
      console.log(`${r.code === 0 ? 'ok   ' : r.code === 1 ? 'FAIL ' : 'BROKE'} ${check}${r.code ? '\n' + r.output.slice(-1500) : ''}`);
    }
    // A check that quietly disappears is how tests and game drift apart.
    const before = log.rounds.findLast(r => r.checks)?.checks ?? [], gone = before.filter(c => !(c in results));
    const failed = list.filter(c => results[c]), weight = heaviest(weights.join('\n')), earlier = log.rounds.findLast(r => r.weight)?.weight;
    log.lastHealth = { commit: git('rev-parse', '--short', 'HEAD'), at: now(), failed, gone };
    if (!failed.length) log.health = { commit: log.lastHealth.commit, at: now(), passed: results, gone, weight };
    save(log);
    if (gone.length) console.log(`\nNo longer checked since the last round: ${gone.join(', ')}. Tell the user why`);
    console.log('\n' + (weight ? `Heaviest moment: ${heavy(weight)}${earlier ? `. Last round: ${heavy(earlier)}` : ''}` : 'No smoke weighs the scene, so nobody notices when it gets heavier. Call weight() from xr.mjs at the busiest moment of one'));
    const fps = fpsNote(all);
    if (fps) console.log(fps);
    if (failed.length) stop(1, `\n${failed.length} of ${list.length} failed. If the game changed on purpose, update the smoke. Otherwise fix the game`);
    stop(0, `\nAll ${list.length} checks pass at ${log.health.commit}`);
  },
  fps(value, ...where) {
    const all = load(), fps = Number(value);
    if (!(fps > 0) || !where.length) stop(2, 'Usage: fps <number> "<where it was read, such as busiest moment, Quest 2, production build>"');
    all.log.fps.push({ fps, where: where.join(' '), round: all.n, commit: git('rev-parse', '--short', 'HEAD'), at: now() });
    save(all.log);
    stop(0, fpsNote(all) ?? `${fps} fps, target ${all.settings.fps.target}`);
  },
  finish() {
    const all = load(), { log, main, items, round, n, settings } = all;
    if (!round || round.finished) stop(2, 'No open round');
    const mine = main.filter(i => i.log.pickedIn === n), undone = mine.filter(i => !i.log.proof);
    if (!mine.length) stop(2, 'Nothing was picked. Run: pick');
    if (undone.length) stop(1, `Not proven yet: ${undone.map(i => i.id).join(', ')}. Prove it, or ask the user to move it to later`);
    if (!log.health || dirty() || changedSince(log.health.commit) || log.lastHealth.failed.length) stop(1, 'The health checks have not passed on this version. Commit, then run: health');
    const older = unconfirmed(all).filter(i => i.log.pickedIn < n), liked = items.filter(i => i.kind === 'keep').slice(-3), fps = fpsNote(all);
    const row = i => `| ${i.ask} | ${i.id} | |`;
    writeFileSync(`${DIR}/round-${n}.md`, [`# Playtest round ${n}`, '', `Version ${git('rev-parse', '--short', 'HEAD')}. Notes by ${round.by}, [word for word](${round.notes.replace(DIR + '/', '')}).`, '',
      '## Try this on the headset', '', 'Play normally first, for about five minutes. Then go through the list.', '',
      '| Question | Item | Yes or no, and your words |', '| --- | --- | --- |', ...mine.map(row), ...older.map(row),
      ...liked.map(i => `| You liked this before: "${i.quote.trim().replaceAll('|', '/')}" Is it still as good? | | |`),
      ...(fps ? [`| What is the frame rate in the busiest moment${settings.fps.headset ? `, on a ${settings.fps.headset}` : ''}? Target ${settings.fps.target}. | | |`] : []), '| What else did you notice? | | |', '',
      '## What changed', '', ...mine.map(i => `- **${i.id}** (${i.kind}): ${i.do.replace(/[.\s]*$/, '.')} Shown by ${i.log.proof.smoke ? `smoke-${i.log.proof.smoke}` : i.log.proof.picture}.`), '',
      '## Not in this round', '', ...(main.filter(i => ['undecided', 'later', 'decided: no'].includes(state(i, n))).map(i => `- **${i.id}** ${state(i, n)}${i.log.decision ? `. ${i.log.decision.why}` : ''}`)), '',
      '## Health', '', `- ${Object.keys(log.health.passed).length} checks passed, ${Object.keys(log.health.passed).filter(c => c.startsWith('smoke:')).length} of them played in the emulator`,
      ...(log.health.gone.length ? [`- No longer checked: ${log.health.gone.join(', ')}`] : []), ...(log.health.weight ? [`- Heaviest moment: ${heavy(log.health.weight)}`] : []), `- ${fps ?? `${reading(all).fps} fps in round ${reading(all).round} (${reading(all).where})`}`, ''].join('\n'));
    round.finished = now();
    round.checks = Object.keys(log.health.passed);
    round.weight = log.health.weight;
    save(log);
    stop(0, `${DIR}/round-${n}.md is the checklist. READY FOR THE HEADSET`);
  },
  answer(id, yes, ...words) {
    const all = load(), i = find(all, id);
    if (!['yes', 'no'].includes(yes)) stop(2, 'Usage: answer <id> yes|no ["<words>"]');
    if (!i.log.proof) stop(2, `${id} has no change to confirm`);
    (i.log.answers ??= []).push({ yes: yes === 'yes', words: words.join(' '), round: i.log.pickedIn, at: now() });
    if (yes === 'yes') i.log.answer = i.log.answers.at(-1);
    else { delete i.log.proof; delete i.log.red; delete i.log.pickedIn; }
    const misses = missed(i);
    save(all.log);
    stop(0, yes === 'yes' ? `${id} is confirmed` : misses < 2 ? `${id} is open again` : `${id} missed ${misses} times. Don't tune it again. Offer the user a different approach, or going back to how it was`);
  },
  next() {
    const all = load(), { log, main, round, n, settings } = all;
    if (!round) stop(0, 'Now: start <notes.md> "<who>"');
    console.log(`Round ${n}, ${round.finished ? 'finished' : 'open'}. Notes by ${round.by}`);
    for (const i of main.filter(i => !['confirmed', 'decided: no'].includes(state(i, n)))) console.log(`  ${state(i, n).padEnd(24)} ${i.kind.padEnd(7)} ${i.id}`);
    const fps = fpsNote(all), waiting = unconfirmed(all);
    if (fps) console.log(fps);
    if (round.finished) stop(0, `\nNow: ${waiting.length ? `get answers from the headset for ${waiting.map(i => i.id).join(', ')}, then ` : ''}start the next round with the new notes`);
    if (problems(all).length) stop(0, '\nNow: sort the notes, then run check');
    const mine = main.filter(i => i.log.pickedIn === n), todo = mine.find(i => !i.log.proof);
    if (!mine.length) stop(0, `\nNow: show the list from check to the user and ask for up to ${settings.perRound}`);
    if (todo) stop(0, `\nNow: ${todo.id}. ${todo.do}${todo.kind === 'bug' && !todo.log.red ? '\nFirst a smoke that fails: red ' + todo.id + ' <smoke>' : ''}`);
    stop(0, !log.health || dirty() || changedSince(log.health.commit) || log.lastHealth.failed.length ? '\nNow: commit, then health' : '\nNow: finish');
  },
};
function decide(what, [who, id, ...why]) {
  const all = load(), i = find(all, id);
  if (!who || !why.length) stop(2, `Usage: ${what} "<who>" <id> "<why>"`);
  i.log.decision = { what, who, why: why.join(' '), round: all.n, at: now() };
  if (i.log.pickedIn === all.n) delete i.log.pickedIn;
  save(all.log);
  stop(0, `${id}: ${what}`);
}
const [command, ...args] = process.argv.slice(2);
if (!commands[command]) stop(command === undefined || command === 'help' ? 0 : 2, HELP);
commands[command](...args);
