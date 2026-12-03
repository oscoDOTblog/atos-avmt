// Active-time accounting for activities (docs/CONTENT_GUIDE.md §2.1): time
// only runs while the activity is unpaused, measured from monotonic
// timestamps the client passes with each action. A timestamp that goes
// backwards adds nothing.

export interface ActiveClock {
  /** Accumulated unpaused milliseconds up to `lastAt`. */
  activeMs: number;
  lastAt: number;
  paused: boolean;
}

export const startClock = (atMs: number): ActiveClock => ({ activeMs: 0, lastAt: atMs, paused: false });

export function tick(clock: ActiveClock, atMs: number): ActiveClock {
  const delta = clock.paused ? 0 : Math.max(0, atMs - clock.lastAt);
  return { activeMs: clock.activeMs + delta, lastAt: Math.max(clock.lastAt, atMs), paused: clock.paused };
}

export const pauseClock = (clock: ActiveClock, atMs: number): ActiveClock => ({ ...tick(clock, atMs), paused: true });

export function resumeClock(clock: ActiveClock, atMs: number): ActiveClock {
  return { activeMs: clock.activeMs, lastAt: Math.max(clock.lastAt, atMs), paused: false };
}
