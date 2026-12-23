import { describe, expect, it } from 'vitest';
import type { ActivityResult } from '../../src/core/activities/contract';
import { reduceDiscovery, startDiscovery, type DiscoveryAction, type DiscoveryState } from '../../src/core/activities/discovery';

const start = () =>
  startDiscovery({ runId: 'd1', purpose: 'learn', mode: 'ar', conceptIds: ['vocab.apple', 'vocab.water'], introduces: ['listening', 'reading'] }, 0);
const run = (s: DiscoveryState, ...actions: DiscoveryAction[]) => actions.reduce(reduceDiscovery, s);

describe('object discovery', () => {
  it('moves on only after the current item was shown, then introduces its skills', () => {
    let s = start();
    expect(run(s, { type: 'next', atMs: 100 })).toBe(s);
    s = run(s, { type: 'inspect', atMs: 500 }, { type: 'next', atMs: 600 }, { type: 'inspect', atMs: 900 }, { type: 'next', atMs: 1000 });
    expect(s.result).toMatchObject({
      status: 'completed',
      activityId: 'object-discovery',
      evidence: [],
      activeMs: 1000,
      introduced: [
        { conceptId: 'vocab.apple', skill: 'listening' },
        { conceptId: 'vocab.apple', skill: 'reading' },
        { conceptId: 'vocab.water', skill: 'listening' },
        { conceptId: 'vocab.water', skill: 'reading' },
      ],
    });
    expect(s.result?.score).toBeUndefined();
  });

  describe('tracing a word as it is met (ADR 0022)', () => {
    const tracing = () =>
      startDiscovery({ runId: 'd1', purpose: 'learn', mode: '2d', conceptIds: ['vocab.one', 'vocab.apple'], introduces: ['listening'], traces: ['vocab.one'] }, 0);
    const written = { conceptId: 'vocab.one', skill: 'writing' as const };
    const result = (extra: Partial<ActivityResult> = {}): ActivityResult => ({
      runId: 'd1:trace:vocab.one', activityId: 'stroke-master', activityVersion: 2, mode: '2d', purpose: 'learn', status: 'completed',
      evidence: [{ eventId: 'e', questionId: 'q', conceptId: 'vocab.one', skill: 'writing', correct: true, assisted: true, hints: [], firstAttempt: true, responseMs: 5, inputKind: 'pen' }],
      introduced: [written], skippedQuestionIds: [], activeMs: 2000, ...extra,
    });

    it('waits for the trace, keeps its evidence and time, and does not ask twice', () => {
      let s = run(tracing(), { type: 'inspect', atMs: 100 }, { type: 'next', atMs: 200 });
      expect(s).toMatchObject({ tracing: true, index: 0 });
      expect(run(s, { type: 'next', atMs: 300 }, { type: 'pause', atMs: 300 })).toBe(s);
      s = run(s, { type: 'traced', result: result(), atMs: 9000 });
      expect(s).toMatchObject({ tracing: false, index: 1 });
      s = run(s, { type: 'previous', atMs: 9000 }, { type: 'next', atMs: 9000 });
      expect(s).toMatchObject({ tracing: false, index: 1 });
      s = run(s, { type: 'inspect', atMs: 9000 }, { type: 'next', atMs: 9100 });
      expect(s.result).toMatchObject({ status: 'completed', activeMs: 2300, evidence: [{ assisted: true }], introduced: [{ conceptId: 'vocab.one' }, { conceptId: 'vocab.apple' }, written] });
    });

    it('moves on when the trace is skipped or cannot be shown, and ends when it is left', () => {
      const s = run(tracing(), { type: 'inspect', atMs: 100 }, { type: 'next', atMs: 200 });
      expect(run(s, { type: 'traced', result: result({ evidence: [], introduced: [], skippedQuestionIds: ['q'] }), atMs: 300 })).toMatchObject({ index: 1, skippedQuestionIds: ['q'], written: [] });
      expect(run(s, { type: 'traced', result: null, atMs: 300 })).toMatchObject({ index: 1, complete: false });
      expect(run(s, { type: 'traced', result: result({ status: 'abandoned', introduced: [] }), atMs: 300 }).result?.status).toBe('abandoned');
    });
  });

  it('keeps introductions of inspected items when abandoned, and pauses time', () => {
    const s = run(start(), { type: 'inspect', atMs: 100 }, { type: 'pause', atMs: 200 }, { type: 'inspect', atMs: 5000 }, { type: 'resume', atMs: 9000 }, { type: 'cancel', atMs: 9100 });
    expect(s.result?.status).toBe('abandoned');
    expect(s.result?.introduced.map((r) => r.conceptId)).toEqual(['vocab.apple', 'vocab.apple']);
    expect(s.result?.activeMs).toBe(300);
  });
});
