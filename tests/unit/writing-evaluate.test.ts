// Stroke evaluation (src/core/writing/evaluate.ts, ARCHITECTURE.md §3.2, A06).
// Fixtures are built from the imported stroke data of every writable
// character: the expected strokes with seeded hand jitter must pass on both
// surfaces; reversed, shifted, partial, swapped, missing and extra strokes
// must not. Synthetic fixtures are not real handwriting: the provisional
// tolerances still need validating on a tablet and on Quest.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content/catalog';
import { createRng, hashSeed } from '../../src/core/random';
import {
  type CharacterStrokes,
  checkCharacter,
  GLYPH_INSET,
  glyphToSurface,
  checkNextStroke,
  checkStroke,
  type Point,
  polylineLength,
  resample,
  surfaceMedian,
  toleranceFor,
  type WritingSurface,
} from '../../src/core/writing/evaluate';
import type { Stroke } from '../../src/core/writing/stroke';

const strokeFile = (assetId: string): CharacterStrokes =>
  JSON.parse(readFileSync(join('public/assets/strokes', `${assetId.slice('strokes.'.length)}.json`), 'utf8')) as CharacterStrokes;

const TEMPLATES = CONTENT.characters.filter((c) => c.writingEnabled).map((c) => strokeFile(c.strokeAssetId as string));
const SURFACES: WritingSurface[] = ['screen', 'floating'];

const toStroke = (points: readonly Point[]): Stroke => ({ points: points.map(([x, y], i) => ({ x, y, tMs: i * 16 })) });

/**
 * The expected median as a hand might draw it: 40 samples, a slow wobble of
 * up to 0.03 and an offset of up to 0.02 (the hand), plus ±0.003 sample noise
 * (about one pixel on a 300 px square, the digitizer).
 */
function handDrawn(median: readonly Point[], seed: string): Stroke {
  const rng = createRng(hashSeed(seed));
  const [ox, oy, ax, ay, phase] = [(rng() - 0.5) * 0.04, (rng() - 0.5) * 0.04, rng() * 0.03, rng() * 0.03, rng() * Math.PI * 2];
  return toStroke(
    resample(median, 40).map(([x, y], i) => {
      const wobble = Math.sin(phase + (i / 39) * Math.PI);
      return [x + ox + ax * wobble + (rng() - 0.5) * 0.006, y + oy + ay * wobble + (rng() - 0.5) * 0.006];
    }),
  );
}

function shifted(median: readonly Point[], by: number): Stroke {
  const [cx, cy] = resample(median).reduce(([sx, sy], [x, y]) => [sx + x / 32, sy + y / 32], [0, 0]);
  const dx = cx < 0.5 ? by : -by;
  const dy = cy < 0.5 ? by : -by;
  return toStroke(median.map(([x, y]) => [x + dx, y + dy]));
}

describe('resampling', () => {
  it('spaces points evenly by arc length and keeps both ends', () => {
    const line: Point[] = [[0, 0], [0.3, 0], [0.3, 0.4]];
    const out = resample(line, 8);
    expect(out).toHaveLength(8);
    expect(out[0]).toEqual([0, 0]);
    expect(out[7]).toEqual([0.3, 0.4]);
    expect(polylineLength(line)).toBeCloseTo(0.7);
    for (let i = 1; i < out.length; i++) expect(Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1])).toBeCloseTo(0.1, 6);
  });

  it('repeats a single point and rejects an empty line', () => {
    expect(resample([[0.2, 0.3]], 4)).toEqual([[0.2, 0.3], [0.2, 0.3], [0.2, 0.3], [0.2, 0.3]]);
    expect(() => resample([])).toThrow(RangeError);
  });
});

describe.each(SURFACES)('writing fixtures on the %s surface', (surface) => {
  const tolerance = toleranceFor(surface);

  it.each(TEMPLATES.map((t) => [t.character, t] as const))('accepts %s written in order with hand jitter', (character, template) => {
    const strokes = template.strokes.map((_, i) => handDrawn(surfaceMedian(template, i), `${character}:${i}:${surface}`));
    strokes.forEach((stroke, i) => {
      const attempt = checkNextStroke(template, i, stroke, tolerance);
      expect(attempt.check.issues, `${character} stroke ${i}`).toEqual([]);
      expect(attempt.outOfOrder).toBeUndefined();
    });
    expect(checkCharacter(template, strokes, tolerance).correct).toBe(true);
  });

  it.each(TEMPLATES.map((t) => [t.character, t] as const))('rejects reversed, shifted and partial strokes of %s', (character, template) => {
    template.strokes.forEach((_, i) => {
      const median = surfaceMedian(template, i);
      const reversed = checkStroke(toStroke([...median].reverse()), median, tolerance);
      expect(reversed.issues, `${character} stroke ${i} reversed`).toEqual(['reversed']);
      expect(checkStroke(shifted(median, 0.25), median, tolerance).ok, `${character} stroke ${i} shifted`).toBe(false);
      const partial = toStroke(resample(median, 32).slice(0, 12));
      expect(checkStroke(partial, median, tolerance).ok, `${character} stroke ${i} partial`).toBe(false);
    });
  });

  it.each(TEMPLATES.filter((t) => t.strokes.length > 1).map((t) => [t.character, t] as const))(
    'reports swapped strokes of %s as out of order',
    (character, template) => {
      for (let i = 0; i + 1 < template.strokes.length; i++) {
        const attempt = checkNextStroke(template, i, toStroke(surfaceMedian(template, i + 1)), tolerance);
        expect(attempt.check.ok, `${character} stroke ${i + 1} written as ${i}`).toBe(false);
        expect(attempt.outOfOrder).toBe(i + 1);
      }
    },
  );

  it('needs the expected stroke count: missing and extra strokes fail the character', () => {
    for (const template of TEMPLATES) {
      const exact = template.strokes.map((_, i) => toStroke(surfaceMedian(template, i)));
      const missing = checkCharacter(template, exact.slice(0, -1), tolerance);
      expect(missing).toMatchObject({ correct: false, missing: 1, extra: 0 });
      const extra = checkCharacter(template, [...exact, exact[0]], tolerance);
      expect(extra).toMatchObject({ correct: false, missing: 0, extra: 1 });
    }
  });
});

describe('stroke checks', () => {
  const one = strokeFile('strokes.4e00');
  const line = surfaceMedian(one, 0);

  it('treats taps and empty strokes as too short, and rejects strokes leaving the square', () => {
    expect(checkStroke(toStroke([[0.5, 0.5]]), line, toleranceFor('screen')).issues).toEqual(['too-short']);
    expect(checkStroke({ points: [] }, line, toleranceFor('screen')).issues).toEqual(['too-short']);
    const outside = toStroke(line.map(([x, y]) => [x - 0.2, y]));
    expect(checkStroke(outside, line, toleranceFor('floating'))).toEqual({ ok: false, issues: ['out-of-bounds'], metrics: null });
  });

  it('places the glyph box inside the surface with a margin', () => {
    expect(glyphToSurface([0, 0])).toEqual([GLYPH_INSET, GLYPH_INSET]);
    expect(glyphToSurface([1, 1])[0]).toBeCloseTo(1 - GLYPH_INSET);
    // 人's last stroke ends at 96% of the glyph box; overshooting it a little stays on the surface.
    const person = strokeFile('strokes.4eba');
    const last = surfaceMedian(person, 1);
    expect(Math.max(...last.map(([x]) => x))).toBeLessThan(0.92);
    const overshoot = toStroke([...last, [last[last.length - 1][0] + 0.06, last[last.length - 1][1] + 0.03]]);
    expect(checkNextStroke(person, 1, overshoot, toleranceFor('screen')).check.ok).toBe(true);
  });

  it('allows AR more deviation than the screen', () => {
    const lower = toStroke(line.map(([x, y]) => [x, y + 0.15]));
    expect(checkStroke(lower, line, toleranceFor('screen')).ok).toBe(false);
    expect(checkStroke(lower, line, toleranceFor('floating')).ok).toBe(true);
    expect(toleranceFor('physical')).toEqual(toleranceFor('floating'));
  });

  it('judges dots by position and size, not direction', () => {
    const dot: Point[] = [[0.5, 0.5], [0.52, 0.53]];
    const tolerance = toleranceFor('screen');
    expect(checkStroke(toStroke([[0.51, 0.52]]), dot, tolerance).ok).toBe(true);
    expect(checkStroke(toStroke([[0.53, 0.54], [0.5, 0.5]]), dot, tolerance).ok).toBe(true);
    expect(checkStroke(toStroke([[0.85, 0.85], [0.86, 0.86]]), dot, tolerance).issues).toEqual(['dot']);
    expect(checkStroke(toStroke([[0.3, 0.5], [0.75, 0.52]]), dot, tolerance).issues).toEqual(['dot']);
  });
});
