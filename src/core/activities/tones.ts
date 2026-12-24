// Tones as answer options (ADR 0025). An option is a tone per syllable, such as
// `tone:3-5` for 椅子 (low, then neutral). Pure data; the clients draw it.
import { shuffle, type Rng } from '../random.js';

/** 1 high, 2 rising, 3 low, 4 falling, 5 neutral. */
export type Tone = 1 | 2 | 3 | 4 | 5;

const PREFIX = 'tone:';
export const toneOption = (tones: readonly Tone[]): string => PREFIX + tones.join('-');
/** The tones of an option, or null for an option that is a concept. */
export const optionTones = (option: string): Tone[] | null =>
  option.startsWith(PREFIX) ? (option.slice(PREFIX.length).split('-').map(Number) as Tone[]) : null;

/** The easiest contrast for each tone: high against falling, rising against low (CONTENT_GUIDE §2.2). */
const PARTNER: Readonly<Record<Tone, Tone>> = { 1: 4, 4: 1, 2: 3, 3: 2, 5: 4 };
const FULL: readonly Tone[] = [1, 2, 3, 4];

/** Patterns that differ from the word in exactly one syllable and can be spoken as written. */
function oneChange(tones: readonly Tone[]): Tone[][] {
  return tones
    .flatMap((tone, i) => (tone === 5 || i > 0 ? ([...FULL, 5] as Tone[]) : FULL)
      .filter((other) => other !== tone && (other !== 5 || i > 0))
      .map((other) => tones.map((t, j) => (j === i ? other : t))))
    // Two low tones in a row are spoken as rising and low, so they would be a second right answer.
    .filter((pattern) => !pattern.some((t, i) => t === 3 && pattern[i + 1] === 3));
}

/**
 * The options for a word, the right one included, always from tone 1 to 4 so
 * each shape keeps its place. One syllable: its easiest contrast, or all four.
 */
export function toneOptions(tones: readonly Tone[], count: number, rng: Rng): string[] {
  let patterns: Tone[][];
  if (tones.length === 1) {
    patterns = count <= 2 ? [[tones[0]], [PARTNER[tones[0]]]] : FULL.map((t) => [t]);
  } else {
    patterns = [[...tones], ...shuffle(oneChange(tones), rng).slice(0, count - 1)];
  }
  return patterns.map(toneOption).sort();
}
