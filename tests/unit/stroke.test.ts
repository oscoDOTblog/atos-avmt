import { describe, expect, it } from 'vitest';
import {
  normalizePoint,
  StrokeRecorder,
  strokeLeavesBounds,
} from '../../src/core/writing/stroke';

const rect = { left: 100, top: 50, width: 200, height: 400 };

describe('normalizePoint', () => {
  it('maps the surface to [0,1] with origin top-left, y down', () => {
    expect(normalizePoint(100, 50, rect, 0)).toEqual({ x: 0, y: 0, tMs: 0 });
    expect(normalizePoint(300, 450, rect, 5)).toEqual({ x: 1, y: 1, tMs: 5 });
    expect(normalizePoint(200, 150, rect, 9)).toEqual({ x: 0.5, y: 0.25, tMs: 9 });
  });

  it('keeps pressure only when positive', () => {
    expect(normalizePoint(100, 50, rect, 0, 0.7).pressure).toBe(0.7);
    expect(normalizePoint(100, 50, rect, 0, 0)).not.toHaveProperty('pressure');
  });

  it('rejects a surface without area', () => {
    expect(() => normalizePoint(0, 0, { ...rect, width: 0 }, 0)).toThrow(RangeError);
  });
});

describe('StrokeRecorder', () => {
  it('records completed strokes and supports undo/clear', () => {
    const r = new StrokeRecorder();
    r.begin({ x: 0.1, y: 0.1, tMs: 0 });
    r.add({ x: 0.9, y: 0.1, tMs: 10 });
    expect(r.end()?.points).toHaveLength(2);
    r.begin({ x: 0.5, y: 0.1, tMs: 20 });
    r.end();
    expect(r.strokes).toHaveLength(2);
    r.undo();
    expect(r.strokes).toHaveLength(1);
    r.clear();
    expect(r.strokes).toHaveLength(0);
  });

  it('cancels an incomplete stroke without recording it', () => {
    const r = new StrokeRecorder();
    r.begin({ x: 0.1, y: 0.1, tMs: 0 });
    r.add({ x: 0.2, y: 0.2, tMs: 5 });
    r.cancel();
    expect(r.isDrawing).toBe(false);
    expect(r.end()).toBeNull();
    expect(r.strokes).toHaveLength(0);
  });

  it('does not start a stroke outside the surface', () => {
    const r = new StrokeRecorder();
    r.begin({ x: -0.1, y: 0.5, tMs: 0 });
    expect(r.isDrawing).toBe(false);
  });

  it('keeps time monotonic', () => {
    const r = new StrokeRecorder();
    r.begin({ x: 0.1, y: 0.1, tMs: 10 });
    r.add({ x: 0.2, y: 0.1, tMs: 4 });
    const stroke = r.end()!;
    expect(stroke.points.map((p) => p.tMs)).toEqual([10, 10]);
  });

  it('keeps out-of-bounds samples raw so evaluation can reject them', () => {
    const r = new StrokeRecorder();
    r.begin({ x: 0.9, y: 0.5, tMs: 0 });
    r.add({ x: 1.2, y: 0.5, tMs: 5 });
    const stroke = r.end()!;
    expect(stroke.points[1].x).toBe(1.2);
    expect(strokeLeavesBounds(stroke)).toBe(true);
  });
});
