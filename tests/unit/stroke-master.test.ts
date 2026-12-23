// Stroke Master reducer (src/core/activities/stroke-master.ts) and its run
// plan: observe → trace → recall for learn steps, recall only for review;
// tracing is assisted evidence, recall is independent only without hints.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findStep, LESSONS, planRun, planTrace } from '../../src/app/lesson-runs';
import {
  AUTO_HINT_AFTER,
  currentItem,
  reduceStrokeMaster,
  startStrokeMaster,
  strokeGuideShown,
  type StrokeMasterAction,
  type StrokeMasterConfig,
  type StrokeMasterState,
} from '../../src/core/activities/stroke-master';
import { type CharacterStrokes, isCharacterStrokes, surfaceMedian } from '../../src/core/writing/evaluate';
import type { Stroke } from '../../src/core/writing/stroke';

const template = (hanzi: string): CharacterStrokes =>
  JSON.parse(readFileSync(join('public/assets/strokes', `${(hanzi.codePointAt(0) as number).toString(16)}.json`), 'utf8')) as CharacterStrokes;

const toStroke = (points: readonly (readonly [number, number])[]): Stroke => ({ points: points.map(([x, y], i) => ({ x, y, tMs: i * 16 })) });
const right = (t: CharacterStrokes, i: number) => toStroke(surfaceMedian(t, i));
const backwards = (t: CharacterStrokes, i: number) => toStroke([...surfaceMedian(t, i)].reverse());

const ITEMS = [
  { conceptId: 'vocab.one', template: template('一') },
  { conceptId: 'vocab.ten', template: template('十') },
  { conceptId: 'vocab.person', template: template('人') },
];

function config(guided: boolean, seed = 7): StrokeMasterConfig {
  return { runId: 'p:step:2026-12-03:0', seed, purpose: guided ? 'learn' : 'review', mode: '2d', surface: 'screen', items: ITEMS, guided, introduces: guided ? ['writing'] : [] };
}

let t = 0;
const at = () => (t += 100);
/** An action without its timestamp (distributes over the union). */
type Input = StrokeMasterAction extends infer A ? (A extends StrokeMasterAction ? Omit<A, 'atMs'> : never) : never;
const act = (state: StrokeMasterState, action: Input) => reduceStrokeMaster(state, { ...action, atMs: at() } as StrokeMasterAction);

/** Writes every remaining stroke of the current character correctly. */
function writeAll(state: StrokeMasterState): StrokeMasterState {
  const tpl = currentItem(state).template;
  let s = state;
  for (let i = s.accepted; i < tpl.strokes.length; i++) s = act(s, { type: 'stroke', stroke: right(tpl, i), inputKind: 'pen' });
  return s;
}

describe('Stroke Master: learn steps', () => {
  it('with traceOnly, ends after the trace and leaves recall for later (ADR 0022)', () => {
    let s = startStrokeMaster({ ...config(true), traceOnly: true, items: [ITEMS[0]] }, at());
    s = act(writeAll(act(s, { type: 'watched' })), { type: 'continue' });
    expect(s.result).toMatchObject({ status: 'completed', introduced: [{ conceptId: ITEMS[0].conceptId, skill: 'writing' }] });
    expect(s.result?.evidence).toEqual([expect.objectContaining({ assisted: true })]);
  });

  it('observes, traces (assisted, introduces writing), then recalls (independent)', () => {
    let s = startStrokeMaster(config(true), at());
    expect(s.phase).toBe('observe');
    expect(act(s, { type: 'stroke', stroke: right(ITEMS[0].template, 0), inputKind: 'pen' })).toBe(s);
    s = act(s, { type: 'watched' });
    expect(s.phase).toBe('trace');
    expect(strokeGuideShown(s)).toBe(true);

    s = writeAll(s);
    expect(s.phase).toBe('feedback');
    expect(s.evidence).toEqual([expect.objectContaining({ questionId: 'w1-vocab.one-trace', skill: 'writing', correct: true, assisted: true, inputKind: 'pen' })]);
    expect(s.introduced).toEqual([{ conceptId: 'vocab.one', skill: 'writing' }]);

    s = act(s, { type: 'continue' });
    expect(s).toMatchObject({ phase: 'recall', stage: 'recall', accepted: 0 });
    expect(strokeGuideShown(s)).toBe(false);
    s = writeAll(s);
    expect(s.evidence[1]).toMatchObject({ eventId: 'p:step:2026-12-03:0:w1-vocab.one-recall', correct: true, assisted: false, hints: [] });

    for (let i = 1; i < ITEMS.length; i++) {
      s = act(s, { type: 'continue' });
      expect(s.phase).toBe('observe');
      s = writeAll(act(s, { type: 'watched' }));
      s = writeAll(act(s, { type: 'continue' }));
    }
    s = act(s, { type: 'continue' });
    expect(s.phase).toBe('complete');
    expect(s.result).toMatchObject({ activityId: 'stroke-master', status: 'completed', score: { correct: 3, answered: 3 } });
    expect(s.result?.introduced).toHaveLength(3);
  });

  it('rejects a wrong stroke with feedback and keeps the character until it is right', () => {
    let s = act(startStrokeMaster(config(true), at()), { type: 'watched' });
    s = act(s, { type: 'stroke', stroke: backwards(ITEMS[0].template, 0), inputKind: 'touch' });
    expect(s).toMatchObject({ phase: 'trace', accepted: 0, misses: 1, mistakes: 1 });
    expect(s.lastAttempt?.check.issues).toEqual(['reversed']);
    s = writeAll(s);
    expect(s.evidence[0]).toMatchObject({ correct: false, assisted: true });
  });
});

describe('Stroke Master: recall and hints', () => {
  const recallFirst = () => startStrokeMaster(config(false), at());

  it('reviews in a seeded order that is the same on both clients', () => {
    const order = recallFirst().order;
    expect([...order].sort()).toEqual([0, 1, 2]);
    expect(startStrokeMaster({ ...config(false), mode: 'ar', surface: 'floating' }, 0).order).toEqual(order);
    const orders = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => startStrokeMaster(config(false, seed), 0).order.join()));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('shows the stroke guide on its own after repeated misses, which makes the answer assisted', () => {
    let s = recallFirst();
    const tpl = currentItem(s).template;
    for (let miss = 1; miss <= AUTO_HINT_AFTER; miss++) {
      expect(s.hints).toEqual([]);
      s = act(s, { type: 'stroke', stroke: backwards(tpl, 0), inputKind: 'mouse' });
    }
    expect(s.hints).toEqual(['stroke']);
    expect(strokeGuideShown(s)).toBe(true);
    s = writeAll(s);
    expect(s.evidence[0]).toMatchObject({ correct: false, assisted: true, hints: ['stroke'] });
  });

  it('counts an outline hint as assisted even when every stroke is right', () => {
    let s = act(recallFirst(), { type: 'hint', kind: 'outline' });
    expect(act(s, { type: 'hint', kind: 'outline' })).toBe(s);
    s = writeAll(s);
    expect(s.evidence[0]).toMatchObject({ correct: true, assisted: true, hints: ['outline'] });
    expect(act(startStrokeMaster(config(true), 0), { type: 'hint', kind: 'stroke' }).hints).toEqual([]);
  });

  it('pinyin (ADR 0007): free while observing and tracing, assisted in recall, shown for one stage only', () => {
    let s = startStrokeMaster(config(true), at());
    s = act(s, { type: 'hint', kind: 'pinyin' });
    expect(s.pinyinShown).toBe(true);
    expect(s.hints).toEqual([]);
    expect(act(s, { type: 'hint', kind: 'pinyin' })).toBe(s);
    s = writeAll(act(s, { type: 'watched' }));
    expect(s.evidence[0]).toMatchObject({ assisted: true, hints: [] });
    // Recall starts with pinyin hidden again; asking for it makes the answer assisted.
    s = act(s, { type: 'continue' });
    expect(s.phase).toBe('recall');
    expect(s.pinyinShown).toBe(false);
    s = act(s, { type: 'hint', kind: 'pinyin' });
    // The stroke hints stay available after pinyin.
    s = act(s, { type: 'hint', kind: 'stroke' });
    expect(s.hints).toEqual(['pinyin', 'stroke']);
    s = writeAll(s);
    expect(s.evidence[1]).toMatchObject({ correct: true, assisted: true, hints: ['pinyin', 'stroke'] });
    // Free once the character is done; the next character starts hidden.
    s = act(s, { type: 'hint', kind: 'stroke' });
    expect(s.phase).toBe('feedback');
    s = act(act(s, { type: 'hint', kind: 'pinyin' }), { type: 'continue' });
    expect(s.evidence[1].hints).toEqual(['pinyin', 'stroke']);
    expect(s.pinyinShown).toBe(false);
    expect(s.result).toBeUndefined();
  });

  it('undo and clear remove accepted strokes without changing the verdict', () => {
    let s = recallFirst();
    while (currentItem(s).template.strokes.length < 2) s = act(s, { type: 'skip' });
    const tpl = currentItem(s).template;
    s = act(s, { type: 'stroke', stroke: right(tpl, 0), inputKind: 'pen' });
    s = act(s, { type: 'undo' });
    expect(s.accepted).toBe(0);
    expect(act(s, { type: 'undo' })).toBe(s);
    s = act(s, { type: 'stroke', stroke: right(tpl, 0), inputKind: 'pen' });
    s = act(s, { type: 'clear' });
    expect(s.accepted).toBe(0);
    s = writeAll(s);
    expect(s.evidence.at(-1)).toMatchObject({ correct: true, assisted: false });
  });

  it('skips without evidence, blocks input while paused and abandons on cancel', () => {
    let s = recallFirst();
    const first = currentItem(s).conceptId;
    s = act(s, { type: 'skip' });
    expect(s.skippedQuestionIds).toEqual([`w1-${first}-recall`]);
    expect(s.evidence).toEqual([]);
    s = act(s, { type: 'pause' });
    expect(act(s, { type: 'stroke', stroke: right(currentItem(s).template, 0), inputKind: 'pen' })).toBe(s);
    s = act(s, { type: 'resume' });
    s = act(s, { type: 'cancel' });
    expect(s.result).toMatchObject({ status: 'abandoned', score: { correct: 0, answered: 0 } });
    expect(JSON.stringify(s.result)).not.toContain('"points"');
  });
});

describe('writing run plans', () => {
  const context = { profileId: 'p', localDate: '2026-12-03', attempt: 0, mode: '2d' as const };

  it('plans Day 1 writing as 一二三 from memory, with stroke data', () => {
    const found = findStep('lesson.foundations-01', 'd1-write')!;
    const run = planRun(found.lesson, found.step, context);
    expect(run.kind).toBe('writing');
    if (run.kind !== 'writing') return;
    expect(run.config).toMatchObject({ guided: false, purpose: 'practice', introduces: [] });
    expect(run.characters.map((c) => c.conceptId)).toEqual(['vocab.one', 'vocab.two', 'vocab.three']);
    for (const c of run.characters) {
      const data: unknown = JSON.parse(readFileSync(join('public', c.strokes), 'utf8'));
      expect(isCharacterStrokes(data)).toBe(true);
    }
  });

  it('traces every writable character in the step that introduces its word, before it is asked from memory (ADR 0022)', () => {
    const traced: string[] = [];
    for (const lesson of LESSONS) {
      for (const step of lesson.steps) {
        const run = planRun(lesson, step, context);
        if (run.kind === 'writing') for (const c of run.characters) expect(traced, step.id).toContain(c.conceptId);
        if (run.kind !== 'discovery') continue;
        expect(run.config.introduces).not.toContain('writing');
        expect(run.traces?.map((t) => t.conceptId)).toEqual(run.config.traces);
        for (const { conceptId } of run.traces ?? []) {
          expect(run.config.conceptIds).toContain(conceptId);
          const trace = planTrace(run.config, run.traces!, conceptId);
          expect(trace).toMatchObject({ characters: [{ conceptId }], config: { guided: true, traceOnly: true, introduces: ['writing'] } });
          traced.push(conceptId);
        }
      }
    }
    expect(traced).toHaveLength(19);
    expect(new Set(traced).size).toBe(19);
  });

  it('plans the Day 8 writing review as recall of all 11 writable characters', () => {
    const found = findStep('lesson.foundations-08', 'd8-write')!;
    const run = planRun(found.lesson, found.step, context);
    expect(run.kind === 'writing' && run.config.guided).toBe(false);
    expect(run.kind === 'writing' && run.characters).toHaveLength(11);
  });

  it('rejects malformed stroke data', () => {
    expect(isCharacterStrokes({ character: '一', strokes: [] })).toBe(false);
    expect(isCharacterStrokes({ character: '一', strokes: [{ outline: 'M 0 0', median: [[0, 0], [2, 0]] }] })).toBe(false);
    expect(isCharacterStrokes(template('十'))).toBe(true);
  });
});
