// AR activity card placement (src/clients/ar/activities/card-layout.ts):
// cards hang below the panel, never overlap each other or the prompt, and
// the band moves down with text scale and the dev diagnostics rows.
import { describe, expect, it } from 'vitest';
import {
  bandTop,
  discoverySlots,
  OPTION_SIZE_M,
  optionSlots,
  PANEL_UNIT_M,
  ACTIVITY_PANEL_UNITS,
  PROMPT_SIZE_M,
  promptSlot,
  type Slot,
} from '../../src/clients/ar/activities/card-layout';

const overlap = (a: Slot, sa: number, b: Slot, sb: number) =>
  Math.abs(a.x - b.x) < (sa + sb) / 2 && Math.abs(a.y - b.y) < (sa + sb) / 2;

describe('AR card layout', () => {
  it('starts below the panel bottom at every text scale', () => {
    for (const scale of [1, 1.25, 1.5]) {
      const panelBottom = -(ACTIVITY_PANEL_UNITS / 2) * PANEL_UNIT_M * scale;
      expect(bandTop(scale)).toBeLessThan(panelBottom);
      expect(bandTop(scale, true)).toBeLessThan(bandTop(scale));
    }
  });

  it.each([2, 3, 4, 6])('places %i options without overlap, under the band top', (count) => {
    const top = bandTop(1);
    const options = optionSlots(count, top);
    const prompt = promptSlot(count, top);
    expect(options).toHaveLength(count);
    for (let i = 0; i < count; i++) {
      expect(options[i].y + OPTION_SIZE_M / 2).toBeLessThanOrEqual(top + 1e-9);
      expect(overlap(options[i], OPTION_SIZE_M, prompt, PROMPT_SIZE_M)).toBe(false);
      for (let j = i + 1; j < count; j++) expect(overlap(options[i], OPTION_SIZE_M, options[j], OPTION_SIZE_M)).toBe(false);
    }
    expect(prompt.y + PROMPT_SIZE_M / 2).toBeLessThanOrEqual(top + 1e-9);
  });

  it('uses a 2 by 2 grid for four options and rows of three for six', () => {
    const four = optionSlots(4, 0);
    expect(new Set(four.map((s) => s.y.toFixed(3))).size).toBe(2);
    const six = optionSlots(6, 0);
    expect(new Set(six.map((s) => s.y.toFixed(3))).size).toBe(2);
    expect(() => optionSlots(7, 0)).toThrow(RangeError);
  });

  it('shows discovery cards side by side', () => {
    const { referent, written } = discoverySlots(bandTop(1));
    expect(referent.y).toBe(written.y);
    expect(overlap(referent, PROMPT_SIZE_M, written, PROMPT_SIZE_M)).toBe(false);
  });
});
