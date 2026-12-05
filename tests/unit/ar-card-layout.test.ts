// AR activity layout (src/clients/ar/activities/card-layout.ts), mirroring
// 2D: the exercise is centred on the panel mount, prompt above options, and
// the panel hangs underneath at every text scale; on a desk everything rises
// so the panel never sinks into it.
import { describe, expect, it } from 'vitest';
import {
  activityLayout,
  CONTENT_HEIGHT_M,
  CONTENT_TOP_M,
  discoverySlots,
  gridSlots,
  MAX_GRID_CELLS,
  OPTION_SIZE_M,
  optionSlots,
  PROMPT_SIZE_M,
  promptSlot,
  panelHeight,
  SCREEN_TOP_M,
  screenLayout,
  type Slot,
} from '../../src/clients/ar/activities/card-layout';

const overlap = (a: Slot, sa: number, b: Slot, sb: number) =>
  Math.abs(a.x - b.x) < (sa + sb) / 2 && Math.abs(a.y - b.y) < (sa + sb) / 2;
const within = (s: Slot, size: number) =>
  s.y + size / 2 <= CONTENT_TOP_M + 1e-9 && s.y - size / 2 >= CONTENT_TOP_M - CONTENT_HEIGHT_M - 1e-9;

describe('AR activity layout', () => {
  it('centres the exercise area on the mount (eye level)', () => {
    expect(CONTENT_TOP_M).toBeCloseTo(CONTENT_HEIGHT_M / 2);
    expect(promptSlot()).toEqual({ x: 0, y: CONTENT_TOP_M - PROMPT_SIZE_M / 2, z: 0 });
  });

  it.each([2, 3, 4, 5, 6])('places %i options under the prompt, centred, without overlap', (count) => {
    const options = optionSlots(count);
    const prompt = promptSlot();
    expect(options).toHaveLength(count);
    const xs = options.map((s) => s.x);
    expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(0);
    for (let i = 0; i < count; i++) {
      expect(within(options[i], OPTION_SIZE_M)).toBe(true);
      expect(options[i].y + OPTION_SIZE_M / 2).toBeLessThan(prompt.y - PROMPT_SIZE_M / 2);
      for (let j = i + 1; j < count; j++) expect(overlap(options[i], OPTION_SIZE_M, options[j], OPTION_SIZE_M)).toBe(false);
    }
  });

  it('uses a 2 by 2 grid for four options and rows of three for six', () => {
    expect(new Set(optionSlots(4).map((s) => s.y.toFixed(3))).size).toBe(2);
    expect(new Set(optionSlots(6).map((s) => s.y.toFixed(3))).size).toBe(2);
    expect(new Set(optionSlots(3).map((s) => s.y.toFixed(3))).size).toBe(1);
    expect(() => optionSlots(7)).toThrow(RangeError);
  });

  it('shows the discovery written card under the picture, as in 2D', () => {
    const { referent, written } = discoverySlots();
    expect(referent.x).toBe(written.x);
    expect(written.y).toBeLessThan(referent.y);
    expect(overlap(referent, PROMPT_SIZE_M, written, PROMPT_SIZE_M)).toBe(false);
    expect(within(written, PROMPT_SIZE_M)).toBe(true);
  });

  it('hangs the panel under the exercise area at every text scale and height', () => {
    for (const scale of [1, 1.25, 1.5]) {
      for (const units of [300, 360]) {
        const { panelY, lift } = activityLayout(units, scale, 0.3);
        expect(lift).toBe(0);
        const panelTop = panelY + panelHeight(units, scale) / 2;
        expect(panelTop).toBeLessThan(CONTENT_TOP_M - CONTENT_HEIGHT_M);
      }
    }
  });

  it('raises the activity on a desk until the panel clears it', () => {
    const mountY = 0.34;
    const { panelY, lift } = activityLayout(320, 1, mountY, 0);
    expect(lift).toBeGreaterThan(0);
    expect(mountY + panelY - panelHeight(320, 1) / 2).toBeCloseTo(0.02);
    expect(activityLayout(320, 1, 2, 0).lift).toBe(0);
  });

  it('hangs a screen from just above the mount and lifts it clear of a desk', () => {
    const floating = screenLayout(550, 1, 1.5);
    expect(floating.panelY + panelHeight(550, 1) / 2).toBeCloseTo(SCREEN_TOP_M);
    const onDesk = screenLayout(550, 1, 0.3, 0);
    expect(0.3 + onDesk.panelY - panelHeight(550, 1) / 2).toBeCloseTo(0.02);
    expect(onDesk.lift).toBe(0);
  });

  it.each([
    [2, 2],
    [3, 2],
    [3, 3],
    [4, 3],
  ])('lays out a %ix%i memory grid row by row inside the option area, without overlap', (columns, rows) => {
    const { slots, scale } = gridSlots(columns, rows);
    const size = OPTION_SIZE_M * scale;
    expect(slots).toHaveLength(columns * rows);
    expect(scale).toBeLessThanOrEqual(1);
    if (rows <= 2) expect(scale).toBe(1);
    const prompt = promptSlot();
    for (const [i, slot] of slots.entries()) {
      expect(within(slot, size)).toBe(true);
      expect(overlap(slot, size, prompt, PROMPT_SIZE_M)).toBe(false);
      for (const other of slots.slice(i + 1)) expect(overlap(slot, size, other, size)).toBe(false);
    }
    // Row-major from the top left, centred.
    expect(slots[0].x).toBeLessThan(slots[1].x);
    expect(slots[0].y).toBeGreaterThan(slots[columns].y);
    expect(slots[0].x).toBeCloseTo(-slots[columns - 1].x);
  });

  it('refuses a grid larger than the cards kept for it', () => {
    expect(() => gridSlots(4, 4)).toThrow(RangeError);
    expect(MAX_GRID_CELLS).toBe(12);
  });
});
