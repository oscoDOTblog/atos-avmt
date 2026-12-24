// Stroke evaluation (docs/ARCHITECTURE.md §3.2). Pure: no DOM, no clock.
//
// A drawn stroke is compared in order with the expected stroke median: both
// are resampled by arc length, then mean point deviation, start and end
// displacement, length ratio and coverage are checked. Positions are
// absolute in the writing square; no per-stroke translation or scaling is
// applied, so a stroke in the wrong place is wrong. Short "dot" strokes are
// judged by position and size only.
//
// Tolerances are provisional tuning values, not claims of linguistic
// validity; they must be validated with real handwriting per surface (A06).
import type { Stroke } from './stroke.js';

/** A point: x and y in [0, 1], origin top-left, y down. */
export type Point = readonly [number, number];

/**
 * The glyph box sits inside the writing surface with this margin on every
 * side, so a stroke that overshoots the character a little (人's last stroke
 * reaches 96% of the box) is still on the surface. Drawing and evaluation
 * both use it: surface = GLYPH_INSET + glyph * GLYPH_SCALE.
 */
export const GLYPH_INSET = 0.06;
export const GLYPH_SCALE = 1 - 2 * GLYPH_INSET;

export function glyphToSurface([x, y]: Point): Point {
  return [GLYPH_INSET + x * GLYPH_SCALE, GLYPH_INSET + y * GLYPH_SCALE];
}

/**
 * The reference strokes of one character, in stroke order. `median` is the
 * centre line used for evaluation, in the glyph box (unit square, y down);
 * map it with `glyphToSurface`. `outline` is the filled SVG path for drawing
 * and animation, in the source's 1024-unit box with y up and the top edge at
 * y = 900: in a 1024 viewBox the surface transform is
 * `translate(61.44 61.44) scale(0.88) matrix(1 0 0 -1 0 900)`.
 */
export interface StrokeTemplate {
  median: readonly Point[];
  outline: string;
}

export interface CharacterStrokes {
  character: string;
  strokes: readonly StrokeTemplate[];
}

const isPoint = (p: unknown): boolean =>
  Array.isArray(p) && p.length === 2 && p.every((v) => typeof v === 'number' && v >= 0 && v <= 1);

/** Checks loaded stroke data before it reaches the evaluator. */
export function isCharacterStrokes(value: unknown): value is CharacterStrokes {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.character === 'string' &&
    Array.isArray(v.strokes) &&
    v.strokes.length > 0 &&
    v.strokes.every((s: unknown) => {
      const stroke = s as Record<string, unknown> | null;
      return typeof stroke?.outline === 'string' && Array.isArray(stroke.median) && stroke.median.length >= 2 && stroke.median.every(isPoint);
    })
  );
}

export type WritingSurface = 'screen' | 'floating' | 'physical';

export interface WritingTolerance {
  /** Mean distance between corresponding resampled points. */
  meanDeviation: number;
  /** Distance between drawn and expected start, and end, points. */
  endpointDeviation: number;
  /** Drawn length over expected length. */
  minLengthRatio: number;
  maxLengthRatio: number;
  /** Share of the expected median within `meanDeviation` of the drawn line. */
  minCoverage: number;
}

/** Provisional values from ARCHITECTURE.md §3.2: screen, and AR (floating or physical). */
const SCREEN: WritingTolerance = { meanDeviation: 0.12, endpointDeviation: 0.2, minLengthRatio: 0.5, maxLengthRatio: 1.8, minCoverage: 0.7 };
const AR: WritingTolerance = { meanDeviation: 0.18, endpointDeviation: 0.28, minLengthRatio: 0.5, maxLengthRatio: 1.8, minCoverage: 0.7 };

export function toleranceFor(surface: WritingSurface): WritingTolerance {
  return surface === 'screen' ? SCREEN : AR;
}

export const RESAMPLE_POINTS = 32;
/** Expected strokes shorter than this (unit square) are judged as dots. */
export const DOT_MAX_LENGTH = 0.1;
/** Drawn strokes shorter than this are taps, not strokes. */
export const MIN_STROKE_LENGTH = 0.02;

export type StrokeIssue =
  /** The stroke left the writing square; it is rejected, not clipped into an answer. */
  | 'out-of-bounds'
  /** A tap or tiny mark where a stroke was expected. */
  | 'too-short'
  /** The right path drawn in the opposite direction. */
  | 'reversed'
  | 'start'
  | 'end'
  | 'shape'
  | 'length'
  | 'coverage'
  /** A dot in the wrong place, or too big to be a dot. */
  | 'dot'
  /** The stroke fits a later stroke of the character better: written out of order. */
  | 'order';

export interface StrokeMetrics {
  meanDeviation: number;
  startDeviation: number;
  endDeviation: number;
  lengthRatio: number;
  coverage: number;
}

export interface StrokeCheck {
  ok: boolean;
  issues: StrokeIssue[];
  /** Null when the stroke could not be measured (out of bounds, a tap). */
  metrics: StrokeMetrics | null;
}

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function polylineLength(points: readonly Point[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += distance(points[i - 1], points[i]);
  return length;
}

/** `count` points evenly spaced by arc length along the polyline (count ≥ 2). */
export function resample(points: readonly Point[], count = RESAMPLE_POINTS): Point[] {
  if (points.length === 0) throw new RangeError('Cannot resample an empty polyline');
  const total = polylineLength(points);
  if (points.length === 1 || total === 0) return Array.from({ length: count }, () => points[0]);
  const out: Point[] = [points[0]];
  const step = total / (count - 1);
  let segment = 1;
  let walked = 0; // arc length at the start of `segment`
  for (let i = 1; i < count - 1; i++) {
    const target = i * step;
    while (segment < points.length - 1 && walked + distance(points[segment - 1], points[segment]) < target) {
      walked += distance(points[segment - 1], points[segment]);
      segment++;
    }
    const a = points[segment - 1];
    const b = points[segment];
    const length = distance(a, b);
    const t = length === 0 ? 0 : Math.min(1, (target - walked) / length);
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  out.push(points[points.length - 1]);
  return out;
}

function pointToSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSq = dx * dx + dy * dy;
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSq));
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t));
}

function distanceToPolyline(p: Point, line: readonly Point[]): number {
  if (line.length === 1) return distance(p, line[0]);
  let best = Infinity;
  for (let i = 1; i < line.length; i++) best = Math.min(best, pointToSegment(p, line[i - 1], line[i]));
  return best;
}

function meanDeviation(a: readonly Point[], b: readonly Point[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += distance(a[i], b[i]);
  return sum / a.length;
}

function centroid(points: readonly Point[]): Point {
  let x = 0;
  let y = 0;
  for (const p of points) {
    x += p[0];
    y += p[1];
  }
  return [x / points.length, y / points.length];
}

const strokePoints = (stroke: Stroke): Point[] => stroke.points.map((p) => [p.x, p.y]);
const inSquare = (p: Point) => p[0] >= 0 && p[0] <= 1 && p[1] >= 0 && p[1] <= 1;

/**
 * Compares one drawn stroke (writing surface coordinates) with one expected
 * median (also in surface coordinates: see `glyphToSurface`).
 */
export function checkStroke(drawn: Stroke, expected: readonly Point[], tolerance: WritingTolerance): StrokeCheck {
  const points = strokePoints(drawn);
  if (points.length === 0) return { ok: false, issues: ['too-short'], metrics: null };
  if (!points.every(inSquare)) return { ok: false, issues: ['out-of-bounds'], metrics: null };
  const drawnLength = polylineLength(points);
  const expectedLength = polylineLength(expected);

  if (expectedLength < DOT_MAX_LENGTH) {
    const offset = distance(centroid(resample(points)), centroid(resample(expected)));
    const tooBig = drawnLength > Math.max(2 * DOT_MAX_LENGTH, expectedLength * tolerance.maxLengthRatio);
    const metrics: StrokeMetrics = {
      meanDeviation: offset,
      startDeviation: distance(points[0], expected[0]),
      endDeviation: distance(points[points.length - 1], expected[expected.length - 1]),
      lengthRatio: expectedLength === 0 ? 1 : drawnLength / expectedLength,
      coverage: 1,
    };
    const ok = offset <= tolerance.endpointDeviation && !tooBig;
    return { ok, issues: ok ? [] : ['dot'], metrics };
  }

  if (drawnLength < MIN_STROKE_LENGTH) return { ok: false, issues: ['too-short'], metrics: null };

  const a = resample(points);
  const b = resample(expected);
  const forward = meanDeviation(a, b);
  const metrics: StrokeMetrics = {
    meanDeviation: forward,
    startDeviation: distance(a[0], b[0]),
    endDeviation: distance(a[a.length - 1], b[b.length - 1]),
    // Compare both paths at the same sampling rate. Raw input length accumulates
    // digitizer noise, especially on short diagonals such as the ones in 两.
    lengthRatio: polylineLength(a) / polylineLength(b),
    coverage: b.filter((p) => distanceToPolyline(p, points) <= tolerance.meanDeviation).length / b.length,
  };

  // Direction: a short stroke drawn backwards can stay within the deviation
  // tolerance, so compare both directions instead.
  const backward = meanDeviation([...a].reverse(), b);
  if (backward < forward) {
    return { ok: false, issues: backward <= tolerance.meanDeviation ? ['reversed'] : ['reversed', 'shape'], metrics };
  }
  const issues: StrokeIssue[] = [];
  if (metrics.startDeviation > tolerance.endpointDeviation) issues.push('start');
  if (metrics.endDeviation > tolerance.endpointDeviation) issues.push('end');
  if (forward > tolerance.meanDeviation) issues.push('shape');
  if (metrics.lengthRatio < tolerance.minLengthRatio || metrics.lengthRatio > tolerance.maxLengthRatio) issues.push('length');
  if (metrics.coverage < tolerance.minCoverage) issues.push('coverage');
  return { ok: issues.length === 0, issues, metrics };
}

/** Stroke `index` of the template in writing surface coordinates. */
export function surfaceMedian(template: CharacterStrokes, index: number): Point[] {
  return template.strokes[index].median.map(glyphToSurface);
}

export interface StrokeAttempt {
  /** Index of the expected stroke this attempt was checked against. */
  index: number;
  check: StrokeCheck;
  /**
   * The later stroke of the character that this one fits (better than the
   * expected one): the learner wrote the strokes out of order.
   */
  outOfOrder?: number;
}

/**
 * Checks the next stroke of a character, for per-stroke feedback: `index` is
 * the number of strokes already accepted. A failed stroke is not accepted;
 * the learner retries it.
 */
export function checkNextStroke(
  template: CharacterStrokes,
  index: number,
  drawn: Stroke,
  tolerance: WritingTolerance,
): StrokeAttempt {
  if (index < 0 || index >= template.strokes.length) throw new RangeError(`No stroke ${index} in ${template.character}`);
  const check = checkStroke(drawn, surfaceMedian(template, index), tolerance);
  // A later stroke that also fits, and fits better, means the strokes were
  // swapped: with the wide AR tolerance, 月's two short inner strokes each
  // pass as the other.
  let outOfOrder: number | undefined;
  let best = check.ok && check.metrics ? check.metrics.meanDeviation : Infinity;
  for (let later = index + 1; later < template.strokes.length; later++) {
    const other = checkStroke(drawn, surfaceMedian(template, later), tolerance);
    if (other.ok && other.metrics && other.metrics.meanDeviation < best) {
      best = other.metrics.meanDeviation;
      outOfOrder = later;
    }
  }
  if (outOfOrder === undefined) return { index, check };
  return { index, check: { ok: false, issues: check.ok ? ['order'] : check.issues, metrics: check.metrics }, outOfOrder };
}

export interface CharacterCheck {
  /** Every expected stroke written once, in order, and nothing else. */
  correct: boolean;
  strokes: StrokeAttempt[];
  /** Expected strokes that were not written. */
  missing: number;
  /** Strokes written beyond the expected count. */
  extra: number;
}

/** Checks a whole written character: expected stroke count and order (independent recall). */
export function checkCharacter(template: CharacterStrokes, drawn: readonly Stroke[], tolerance: WritingTolerance): CharacterCheck {
  const count = Math.min(drawn.length, template.strokes.length);
  const strokes: StrokeAttempt[] = [];
  for (let i = 0; i < count; i++) strokes.push(checkNextStroke(template, i, drawn[i], tolerance));
  const missing = template.strokes.length - count;
  const extra = drawn.length - count;
  return { correct: missing === 0 && extra === 0 && strokes.every((s) => s.check.ok), strokes, missing, extra };
}
