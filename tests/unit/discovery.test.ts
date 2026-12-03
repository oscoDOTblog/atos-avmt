import { describe, expect, it } from 'vitest';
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

  it('keeps introductions of inspected items when abandoned, and pauses time', () => {
    const s = run(start(), { type: 'inspect', atMs: 100 }, { type: 'pause', atMs: 200 }, { type: 'inspect', atMs: 5000 }, { type: 'resume', atMs: 9000 }, { type: 'cancel', atMs: 9100 });
    expect(s.result?.status).toBe('abandoned');
    expect(s.result?.introduced.map((r) => r.conceptId)).toEqual(['vocab.apple', 'vocab.apple']);
    expect(s.result?.activeMs).toBe(300);
  });
});
