// Object Discovery (docs/CONTENT_GUIDE.md §2): untimed, unscored inspection
// of new concepts in authored order. Inspecting an item (seeing its referent
// with Mandarin audio and written form) introduces the step's skills for that
// concept. Introduction is not mastery and produces no answer evidence.
//
// A word with a writable character can be traced once before moving on
// (`traces`, ADR 0022). The client runs that trace with the Stroke Master
// reducer and hands its result back with `traced`: guided writing, so its
// evidence is always assisted.
import type { ConceptSkillRef, Mode, Purpose, Skill } from '../learning.js';
import { ACTIVITY_DEFINITIONS } from './definitions.js';
import { pauseClock, resumeClock, startClock, tick, type ActiveClock } from './clock.js';
import type { ActivityResult, CommonAction, Evidence } from './contract.js';

export interface DiscoveryConfig {
  runId: string;
  purpose: Purpose;
  mode: Mode;
  /** Items in teaching order. */
  conceptIds: readonly string[];
  /** Skills introduced by inspecting an item. */
  introduces: readonly Skill[];
  /** Items to trace once, right after they are shown. */
  traces?: readonly string[];
}

export interface DiscoveryState {
  config: DiscoveryConfig;
  index: number;
  inspected: string[];
  /** The current item is being traced; only `traced` and `cancel` apply. */
  tracing: boolean;
  /** Items whose trace was finished or skipped. */
  traced: string[];
  evidence: Evidence[];
  written: ConceptSkillRef[];
  skippedQuestionIds: string[];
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
  /** The current item's trace ended; null if it could not be shown. */
  | { type: 'traced'; result: ActivityResult | null; atMs: number }
  | { type: 'previous'; atMs: number };

export function startDiscovery(config: DiscoveryConfig, atMs: number): DiscoveryState {
  if (config.conceptIds.length === 0) throw new RangeError('Discovery needs at least one concept');
  return {
    config,
    index: 0,
    inspected: [],
    tracing: false,
    traced: [],
    evidence: [],
    written: [],
    skippedQuestionIds: [],
    replays: 0,
    clock: startClock(atMs),
    complete: false,
  };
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
      evidence: state.evidence,
      introduced: [...introduced, ...state.written],
      skippedQuestionIds: state.skippedQuestionIds,
      activeMs: state.clock.activeMs,
    },
  };
}

/** On to the next item, or the result after the last one. */
const advance = (state: DiscoveryState): DiscoveryState =>
  state.index + 1 < state.config.conceptIds.length ? { ...state, index: state.index + 1 } : finish(state, 'completed');

function traced(state: DiscoveryState, result: ActivityResult | null, atMs: number): DiscoveryState {
  const merged: DiscoveryState = {
    ...state,
    tracing: false,
    traced: [...state.traced, state.config.conceptIds[state.index]],
    evidence: [...state.evidence, ...(result?.evidence ?? [])],
    written: [...state.written, ...(result?.introduced ?? [])],
    skippedQuestionIds: [...state.skippedQuestionIds, ...(result?.skippedQuestionIds ?? [])],
    // The trace kept its own active time (it can be paused).
    clock: { ...state.clock, activeMs: state.clock.activeMs + (result?.activeMs ?? 0), lastAt: Math.max(state.clock.lastAt, atMs) },
  };
  return result?.status === 'abandoned' ? finish(merged, 'abandoned') : advance(merged);
}

export function reduceDiscovery(state: DiscoveryState, action: DiscoveryAction): DiscoveryState {
  if (state.complete) return state;
  if (state.tracing) {
    if (action.type === 'traced') return traced(state, action.result, action.atMs);
    return action.type === 'cancel' ? finish(state, 'abandoned') : state;
  }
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
      if (state.config.traces?.includes(current) && !state.traced.includes(current)) return { ...timed, tracing: true };
      return advance(timed);
    case 'traced':
      return state;
  }
}
