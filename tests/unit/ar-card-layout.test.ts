// AR activity layout (src/clients/ar/activities/card-layout.ts), mirroring
// 2D: the exercise is centred on the panel mount, prompt above options, and
// the panel hangs underneath at every text scale; on a desk everything rises
// so the panel never sinks into it.
import { describe, expect, it } from 'vitest';
import {
  activityLayout,
  activityPanelHalfHeight,
  CONTENT_HEIGHT_M,
  CONTENT_TOP_M,
  discoverySlots,
  OPTION_SIZE_M,
  optionSlots,
  PROMPT_SIZE_M,
  promptSlot,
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

  it('hangs the panel under the exercise area at every text scale', () => {
    for (const scale of [1, 1.25, 1.5]) {
      for (const debug of [false, true]) {
        const { panelY, lift } = activityLayout(scale, debug, 0.3);
        expect(lift).toBe(0);
        const panelTop = panelY + activityPanelHalfHeight(scale, debug);
        expect(panelTop).toBeLessThan(CONTENT_TOP_M - CONTENT_HEIGHT_M);
      }
    }
  });

  it('raises the activity on a desk until the panel clears it', () => {
    const mountY = 0.34;
    const { panelY, lift } = activityLayout(1, false, mountY, 0);
    expect(lift).toBeGreaterThan(0);
    expect(mountY + lift + panelY - activityPanelHalfHeight(1)).toBeCloseTo(0);
    expect(activityLayout(1, false, 2, 0).lift).toBe(0);
  });
});
