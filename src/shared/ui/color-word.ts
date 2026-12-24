// What the Color Conflict question looks like, for the 2D and AR clients to
// draw (ADR 0028). The sheet, the edge and the two rule signs keep these greys
// in every theme: an accent colour next to the word would be one more colour
// to take for the answer.
import type { ColorRule } from '../../core/activities/color-conflict.js';

export const COLOR_SHEET = {
  sheet: '#b9b9c1',
  /** Around the paint, so white and black keep their shape on the sheet. */
  edge: '#55555c',
  /** A word without a colour: grey is not one of the answers, black and white are. */
  plain: '#505057',
  signOn: '#2f2f33',
  onSign: '#ffffff',
  signOff: '#85858e',
} as const;

/** The rule signs, in the order they stand: read the character, or look at the paint. */
export const COLOR_RULES: readonly ColorRule[] = ['word', 'ink'];
export const RULE_SIGN_CHARACTER = '字';
/** A drop of paint in a 24 × 24 box. */
export const RULE_SIGN_DROP = 'M12 3C12 3 5.5 10.5 5.5 15a6.5 6.5 0 0 0 13 0C18.5 10.5 12 3 12 3Z';

export const RULE_LABELS: Readonly<Record<ColorRule, string>> = {
  word: '看字 / Read the word',
  ink: '看颜色 / Look at the colour',
};
