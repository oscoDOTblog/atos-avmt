// Placement of the AR activity cards (metres, Y up, the viewer on +Z). Cards
// hang in the navigation panel's plane, just below its compact activity view,
// so controller rays aimed at the panel never pass through a card and the
// cards stay in the comfortable downward gaze band. Positions are relative to
// the panel centre (the nav mount). Pure, for tests.

export const OPTION_SIZE_M = 0.16;
export const PROMPT_SIZE_M = 0.18;
export const MAX_OPTIONS = 6;
const GAP_M = 0.03;
const BAND_MARGIN_M = 0.05;
/** Panel height with the activity view showing, in UIKit units (measured in IWER). */
export const ACTIVITY_PANEL_UNITS = 190;
/** Extra height of the dev-only diagnostics rows (measured in IWER). */
export const DEBUG_ROWS_UNITS = 80;
/** World metres per UIKit unit at text scale 1 (the panel's scene scale is 0.25). */
export const PANEL_UNIT_M = 0.0025;

export interface Slot {
  x: number;
  y: number;
  z: number;
}

/** Top of the card band below the panel; the panel grows with text scale and debug rows. */
export function bandTop(textScale: number, debug = false): number {
  const units = ACTIVITY_PANEL_UNITS + (debug ? DEBUG_ROWS_UNITS : 0);
  return -(units / 2) * PANEL_UNIT_M * textScale - BAND_MARGIN_M;
}

const STEP_M = OPTION_SIZE_M + GAP_M;
const OPTIONS_SHIFT_M = (PROMPT_SIZE_M + GAP_M) / 2;

/**
 * Options in rows of up to three (4 options form a 2 by 2 grid) to the right
 * of the prompt card, which sits on the left at the grid's mid-height.
 */
export function optionSlots(count: number, top: number): Slot[] {
  if (count < 1 || count > MAX_OPTIONS) throw new RangeError(`Unsupported option count ${count}`);
  const perRow = count === 4 ? 2 : Math.min(3, count);
  const rows = Math.ceil(count / perRow);
  const slots: Slot[] = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? count - row * perRow : perRow;
    const column = i - row * perRow;
    slots.push({ x: OPTIONS_SHIFT_M + (column - (inRow - 1) / 2) * STEP_M, y: top - OPTION_SIZE_M / 2 - row * STEP_M, z: 0 });
  }
  return slots;
}

export function promptSlot(count: number, top: number): Slot {
  const perRow = count === 4 ? 2 : Math.min(3, count);
  const rows = Math.ceil(count / perRow);
  const widest = Math.min(perRow, count);
  const gridLeft = OPTIONS_SHIFT_M - ((widest - 1) / 2) * STEP_M - OPTION_SIZE_M / 2;
  const gridMid = top - OPTION_SIZE_M / 2 - ((rows - 1) * STEP_M) / 2;
  return { x: gridLeft - GAP_M - PROMPT_SIZE_M / 2, y: Math.min(gridMid, top - PROMPT_SIZE_M / 2), z: 0 };
}

/** Object Discovery: referent on the left, written form on the right. */
export function discoverySlots(top: number): { referent: Slot; written: Slot } {
  const y = top - PROMPT_SIZE_M / 2;
  const x = (PROMPT_SIZE_M + GAP_M) / 2;
  return { referent: { x: -x, y, z: 0 }, written: { x, y, z: 0 } };
}
