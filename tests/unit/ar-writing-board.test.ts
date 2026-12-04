import { describe, expect, it } from 'vitest';
import { isPlayable, LESSONS } from '../../src/app/lesson-runs';
import { CONTENT_TOP_M, LESSON_STEP_SLOTS, PROMPT_SIZE_M } from '../../src/clients/ar/activities/card-layout';
import { BOARD_SIZE_M, boardSlot, onBoard, rayToBoard, writingPromptSlot, type BoardPoint } from '../../src/clients/ar/activities/writing-board';

const hit = (o: [number, number, number], d: [number, number, number]): BoardPoint | null => {
  const out = { x: NaN, y: NaN };
  return rayToBoard(...o, ...d, BOARD_SIZE_M, out) ? out : null;
};

describe('AR writing board', () => {
  it('maps a ray onto writing-surface coordinates (origin top-left, y down)', () => {
    expect(hit([0, 0, 1], [0, 0, -1])).toEqual({ x: 0.5, y: 0.5 });
    const half = BOARD_SIZE_M / 2;
    const topLeft = hit([-half, half, 0.5], [0, 0, -1])!;
    expect(topLeft.x).toBeCloseTo(0);
    expect(topLeft.y).toBeCloseTo(0);
    // An angled ray from below and to the right still lands where it meets the plane.
    const angled = hit([0.1, -0.2, 1], [-0.1, 0.2, -1])!;
    expect(angled.x).toBeCloseTo(0.5);
    expect(angled.y).toBeCloseTo(0.5);
  });

  it('keeps points off the board outside [0, 1] so the stroke is rejected, not clipped', () => {
    const off = hit([BOARD_SIZE_M, 0, 1], [0, 0, -1])!;
    expect(off.x).toBeGreaterThan(1);
    expect(onBoard(off)).toBe(false);
    expect(onBoard({ x: 0.2, y: 0.9 })).toBe(true);
  });

  it('ignores rays from behind the board, pointing away or running along it', () => {
    expect(hit([0, 0, -1], [0, 0, 1])).toBeNull();
    expect(hit([0, 0, 1], [0, 0, 1])).toBeNull();
    expect(hit([0, 0, 1], [1, 0, 0])).toBeNull();
  });

  it('places the prompt card left of the board without overlap, inside the exercise area', () => {
    const board = boardSlot();
    const prompt = writingPromptSlot();
    expect(prompt.x + PROMPT_SIZE_M / 2).toBeLessThan(board.x - BOARD_SIZE_M / 2);
    expect(board.y + BOARD_SIZE_M / 2).toBeCloseTo(CONTENT_TOP_M);
    expect(prompt.y + PROMPT_SIZE_M / 2).toBeCloseTo(CONTENT_TOP_M);
    // The row is centred on the panel.
    expect(prompt.x - PROMPT_SIZE_M / 2).toBeCloseTo(-(board.x + BOARD_SIZE_M / 2));
  });

  it('has a step button for every playable step of every day', () => {
    const longest = Math.max(...LESSONS.map((lesson) => lesson.steps.filter((s) => isPlayable(s, 'ar')).length));
    expect(longest).toBeLessThanOrEqual(LESSON_STEP_SLOTS);
    expect(LESSONS.find((l) => l.day === 1)!.steps.filter((s) => isPlayable(s, 'ar')).map((s) => s.id)).toContain('d1-write');
  });
});
