// Object Discovery (docs/CONTENT_GUIDE.md §2): untimed, unscored inspection
// of new concepts in authored order. Inspecting an item (seeing its referent
// with Mandarin audio and written form) introduces the step's skills for that
// concept. Introduction is not mastery and produces no answer evidence.
import type { ConceptSkillRef, Mode, Purpose, Skill } from '../learning.js';
import { ACTIVITY_DEFINITIONS } from './definitions.js';
import { pauseClock, resumeClock, startClock, tick, type ActiveClock } from './clock.js';
import type { ActivityResult, CommonAction } from './contract.js';

export interface DiscoveryConfig {
  runId: string;
  purpose: Purpose;
  mode: Mode;
  /** Items in teaching order. */
  conceptIds: readonly string[];
  /** Skills introduced by inspecting an item. */
  introduces: readonly Skill[];
}

export interface DiscoveryState {
  config: DiscoveryConfig;
  index: number;
  inspected: string[];
  replays: number;
  clock: ActiveClock;
  complete: boolean;
  result?: ActivityResult;
}

export type DiscoveryAction =
  | CommonAction
  /** The current item was shown with its audio and written form. */
  | { type: 'inspect'; atMs: number }
  | { type: 'replay'; atMs: number }
  | { type: 'next'; atMs: number }
  | { type: 'previous'; atMs: number };

export function startDiscovery(config: DiscoveryConfig, atMs: number): DiscoveryState {
  if (config.conceptIds.length === 0) throw new RangeError('Discovery needs at least one concept');
  return { config, index: 0, inspected: [], replays: 0, clock: startClock(atMs), complete: false };
}

function finish(state: DiscoveryState, status: 'completed' | 'abandoned'): DiscoveryState {
  const introduced: ConceptSkillRef[] = state.inspected.flatMap((conceptId) =>
    state.config.introduces.map((skill) => ({ conceptId, skill })),
  );
  return {
    ...state,
    complete: true,
    result: {
      runId: state.config.runId,
      activityId: 'object-discovery',
      activityVersion: ACTIVITY_DEFINITIONS['object-discovery'].version,
      mode: state.config.mode,
      purpose: state.config.purpose,
      status,
      evidence: [],
      introduced,
      skippedQuestionIds: [],
      activeMs: state.clock.activeMs,
    },
  };
}

export function reduceDiscovery(state: DiscoveryState, action: DiscoveryAction): DiscoveryState {
  if (state.complete) return state;
  if (action.type === 'cancel') return finish({ ...state, clock: tick(state.clock, action.atMs) }, 'abandoned');
  if (state.clock.paused) {
    return action.type === 'resume' ? { ...state, clock: resumeClock(state.clock, action.atMs) } : state;
  }
  const timed = { ...state, clock: tick(state.clock, action.atMs) };
  const current = state.config.conceptIds[state.index];
  switch (action.type) {
    case 'pause':
      return { ...state, clock: pauseClock(state.clock, action.atMs) };
    case 'resume':
      return state;
    case 'inspect':
      return state.inspected.includes(current) ? state : { ...timed, inspected: [...state.inspected, current] };
    case 'replay':
      return { ...timed, replays: state.replays + 1 };
    case 'previous':
      return state.index === 0 ? state : { ...timed, index: state.index - 1 };
    case 'next':
      // Moving on requires the current item to have been shown.
      if (!state.inspected.includes(current)) return state;
      if (state.index + 1 < state.config.conceptIds.length) return { ...timed, index: state.index + 1 };
      return finish(timed, 'completed');
  }
}
