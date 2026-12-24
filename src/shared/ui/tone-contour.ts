// The shape of each Mandarin tone on the usual five-level pitch scale, for the
// 2D and AR clients to draw (ADR 0025). Pure geometry: x runs with time, y is
// the pitch from 0 (highest) to 1 (lowest).
import type { Tone } from '../../core/activities/tones.js';

type Point = readonly [x: number, y: number];

/** A rounded dip. With straight lines it would look like the tick of a right answer. */
const DIP: readonly Point[] = [...Array(17).keys()].map((i) => {
  const x = i / 16;
  const side = Math.abs(x - 0.5) * 2;
  return [x, 1 - side ** 2 * (x < 0.5 ? 0.55 : 0.7)];
});

/** The neutral tone is short and has no shape of its own: a dot. */
export const TONE_SHAPES: Readonly<Record<Tone, readonly Point[]>> = {
  1: [[0, 0], [1, 0]],
  2: [[0, 0.6], [1, 0]],
  3: DIP,
  4: [[0, 0], [1, 1]],
  5: [[0.5, 0.6]],
};

export interface ToneDrawing {
  width: number;
  height: number;
  /** One per syllable; a single point is a dot. */
  shapes: Point[][];
  /** Heights of the highest and lowest pitch, drawn as faint lines so level tones can be judged. */
  guides: [number, number];
}

/** Tones side by side, `cell` units each, with room for thick lines at the edges. */
export function drawTones(tones: readonly Tone[], cell = 60): ToneDrawing {
  const pad = cell * 0.15;
  const gap = cell * 0.4;
  const at = (i: number) => ([x, y]: Point): Point => [pad + i * (cell + gap) + x * cell, pad + y * cell];
  return {
    width: 2 * pad + tones.length * cell + (tones.length - 1) * gap,
    height: 2 * pad + cell,
    shapes: tones.map((tone, i) => TONE_SHAPES[tone].map(at(i))),
    guides: [pad, pad + cell],
  };
}

const NAMES: Readonly<Record<Tone, { zh: string; en: string }>> = {
  1: { zh: '第一声', en: 'first tone' },
  2: { zh: '第二声', en: 'second tone' },
  3: { zh: '第三声', en: 'third tone' },
  4: { zh: '第四声', en: 'fourth tone' },
  5: { zh: '轻声', en: 'neutral tone' },
};

/** Accessible name, e.g. 第三声、轻声 / Third tone, neutral tone. */
export function toneLabel(tones: readonly Tone[]): string {
  const en = tones.map((t) => NAMES[t].en).join(', ');
  return `${tones.map((t) => NAMES[t].zh).join('、')} / ${en[0].toUpperCase()}${en.slice(1)}`;
}
