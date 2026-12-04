// Placement of the AR activity cards and panel (metres, Y up, the viewer on
// +Z), mirroring the 2D activity screen: the exercise is in the centre of
// view, the prompt on top and the options in a grid below it, and the
// controls (the navigation panel) hang underneath. Positions are relative
// to the panel mount, which sits just below eye level. Pure, for tests.

export const OPTION_SIZE_M = 0.2;
export const PROMPT_SIZE_M = 0.22;
export const MAX_OPTIONS = 6;
const GAP_M = 0.03;
/** Option rows reserved below the prompt, so the panel never jumps between questions. */
const OPTION_ROWS = 2;
const PANEL_MARGIN_M = 0.05;
/** Panel height with the activity view showing, in UIKit units (measured in IWER). */
export const ACTIVITY_PANEL_UNITS = 190;
/** Extra height of the dev-only diagnostics rows (measured in IWER). */
export const DEBUG_ROWS_UNITS = 80;
/** World metres per UIKit unit at text scale 1 (the panel's scene scale is 0.25). */
export const PANEL_UNIT_M = 0.0025;
/** Step buttons in the panel's lessons view: enough for the longest day (tested). */
export const LESSON_STEP_SLOTS = 8;

/** The exercise area: the prompt, then up to two option rows, centred on the mount. */
export const CONTENT_HEIGHT_M = PROMPT_SIZE_M + OPTION_ROWS * (GAP_M + OPTION_SIZE_M);
export const CONTENT_TOP_M = CONTENT_HEIGHT_M / 2;

export interface Slot {
  x: number;
  y: number;
  z: number;
}

/** Half the panel's height during an activity; it grows with text scale and debug rows. */
export function activityPanelHalfHeight(textScale: number, debug = false): number {
  return ((ACTIVITY_PANEL_UNITS + (debug ? DEBUG_ROWS_UNITS : 0)) / 2) * PANEL_UNIT_M * textScale;
}

export interface ActivityLayout {
  /** Panel centre (mount-local Y) while an activity shows. */
  panelY: number;
  /** Raise of the whole activity (cards and panel), so the panel stays above a desk. */
  lift: number;
}

/**
 * Where the panel goes during an activity: under the exercise area. On a
 * desk (`floorY`: the desk plane in mount-parent space, mount at `mountY`),
 * everything rises until the panel's bottom clears the desk.
 */
export function activityLayout(textScale: number, debug: boolean, mountY: number, floorY?: number): ActivityLayout {
  const half = activityPanelHalfHeight(textScale, debug);
  const panelY = -CONTENT_TOP_M - PANEL_MARGIN_M - half;
  const bottom = mountY + panelY - half;
  const lift = floorY === undefined ? 0 : Math.max(0, floorY - bottom);
  return { panelY, lift };
}

const STEP_M = OPTION_SIZE_M + GAP_M;
const OPTIONS_TOP_M = CONTENT_TOP_M - PROMPT_SIZE_M - GAP_M;

/** Options in centred rows of up to three under the prompt (4 options form a 2 by 2 grid). */
export function optionSlots(count: number): Slot[] {
  if (count < 1 || count > MAX_OPTIONS) throw new RangeError(`Unsupported option count ${count}`);
  const perRow = count === 4 ? 2 : Math.min(3, count);
  const rows = Math.ceil(count / perRow);
  const slots: Slot[] = [];
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? count - row * perRow : perRow;
    const column = i - row * perRow;
    slots.push({ x: (column - (inRow - 1) / 2) * STEP_M, y: OPTIONS_TOP_M - OPTION_SIZE_M / 2 - row * STEP_M, z: 0 });
  }
  return slots;
}

/** The prompt card, centred at the top of the exercise area. */
export function promptSlot(): Slot {
  return { x: 0, y: CONTENT_TOP_M - PROMPT_SIZE_M / 2, z: 0 };
}

/** Object Discovery, as the 2D card: the referent with its written form underneath. */
export function discoverySlots(): { referent: Slot; written: Slot } {
  const referent = promptSlot();
  return { referent, written: { x: 0, y: referent.y - PROMPT_SIZE_M - GAP_M, z: 0 } };
}

/** Option cards kept for the memory grid's largest level (memory-grid.ts). */
export const MAX_GRID_CELLS = 12;
/** Full-size columns that fit under the prompt; wider or taller grids shrink. */
const GRID_COLUMNS = 4;

/**
 * Memory-grid cells in the option area, row by row from the top left (the
 * cell order of the shared engine). Grids taller than two rows or wider than
 * four columns shrink to fit; `scale` multiplies the option card size.
 */
export function gridSlots(columns: number, rows: number): { slots: Slot[]; scale: number } {
  if (columns < 1 || rows < 1 || columns * rows > MAX_GRID_CELLS) throw new RangeError(`Unsupported grid ${columns}x${rows}`);
  const fit = (count: number, room: number) => (room * STEP_M - GAP_M) / (count * STEP_M - GAP_M);
  const scale = Math.min(1, fit(rows, OPTION_ROWS), fit(columns, GRID_COLUMNS));
  const step = STEP_M * scale;
  const slots: Slot[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      slots.push({ x: (column - (columns - 1) / 2) * step, y: OPTIONS_TOP_M - (OPTION_SIZE_M * scale) / 2 - row * step, z: 0 });
    }
  }
  return { slots, scale };
}
