// Color Conflict (ADR 0028): a colour word written in a colour. Under the
// `word` rule the learner reads the word and picks its colour; under the `ink`
// rule they look at the paint and pick its word. Pure.
import type { Rng } from '../random.js';

export type ColorRule = 'word' | 'ink';

/** `plain`: the word without a colour of its own, or the paint without a word. */
export interface ColorTrial {
  rule: ColorRule;
  conflict: boolean;
}

/** Same rule at most this many times in a row once the rules switch. */
const MAX_SAME_RULE = 2;

/**
 * The course of a run. Each rule comes alone first, so what it asks is plain,
 * then each with a conflict, then both rules switching. `conflicts: false`
 * stays with the first part.
 */
export function colorTrials(count: number, conflicts: boolean, rng: Rng): ColorTrial[] {
  const plain = conflicts ? Math.ceil(count / 3) : count;
  const blocked = Math.ceil((count - plain) / 2);
  const trials: ColorTrial[] = [];
  const block = (length: number, conflict: boolean) => {
    for (let i = 0; i < length; i++) trials.push({ rule: i < Math.ceil(length / 2) ? 'word' : 'ink', conflict });
  };
  block(plain, false);
  block(blocked, true);
  while (trials.length < count) {
    const recent = trials.slice(-MAX_SAME_RULE).map((t) => t.rule);
    const last = recent[recent.length - 1];
    const other: ColorRule = last === 'word' ? 'ink' : 'word';
    // The first of the switching questions switches.
    const must = trials.length === plain + blocked || (recent.length === MAX_SAME_RULE && recent.every((rule) => rule === last));
    trials.push({ rule: must || rng() < 0.5 ? other : last, conflict: true });
  }
  return trials;
}
