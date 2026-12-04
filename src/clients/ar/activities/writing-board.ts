// Stroke Master's floating writing board in AR (ADR 0011 decision 14). Pure
// placement and ray math, kept free of IWSDK imports for tests.
//
// The board sits in the exercise area like the cards (card-layout.ts): the
// prompt card on its left, the panel's controls underneath. Strokes are
// drawn with the target ray of a controller or hand: the trigger or pinch
// starts and ends a stroke, and each point is where the ray meets the board.
// With ray input the board's angular size is what matters for precision, so
// a larger board in the exercise area writes like the 0.30 m square at reach
// (ARCHITECTURE.md §2) without hiding the panel behind it.
import { CONTENT_TOP_M, PROMPT_SIZE_M, type Slot } from './card-layout.js';

export const BOARD_SIZE_M = 0.56;
const GAP_M = 0.03;
const ROW_WIDTH_M = PROMPT_SIZE_M + GAP_M + BOARD_SIZE_M;

/** Board centre: the right of the exercise row, top-aligned with the content area. */
export function boardSlot(): Slot {
  return { x: ROW_WIDTH_M / 2 - BOARD_SIZE_M / 2, y: CONTENT_TOP_M - BOARD_SIZE_M / 2, z: 0 };
}

/** The prompt card (picture and sound), left of the board, level with its top. */
export function writingPromptSlot(): Slot {
  return { x: -ROW_WIDTH_M / 2 + PROMPT_SIZE_M / 2, y: CONTENT_TOP_M - PROMPT_SIZE_M / 2, z: 0 };
}

export interface BoardPoint {
  x: number;
  y: number;
}

/**
 * Where a ray in board-local space (board centred at the origin, facing +Z,
 * `size` metres square) meets the board plane, in writing-surface
 * coordinates: origin top-left, x right and y down, the board spanning
 * [0, 1]. Points off the board fall outside [0, 1]; they are kept so the
 * evaluator rejects the stroke. Returns false when the ray points away from
 * the board's face or runs along it. Writes into `out` (no allocation).
 */
export function rayToBoard(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  size: number,
  out: BoardPoint,
): boolean {
  if (oz <= 0 || dz > -1e-6) return false;
  const t = -oz / dz;
  out.x = (ox + t * dx) / size + 0.5;
  out.y = 0.5 - (oy + t * dy) / size;
  return true;
}

export const onBoard = (point: BoardPoint): boolean => point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1;
