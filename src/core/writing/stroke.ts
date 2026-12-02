// Writing input contract (docs/ARCHITECTURE.md §3.1). Pure: no DOM, no clock.
// Coordinates are normalized to the writing surface: origin top-left, x/y in
// [0, 1], increasing right/down. Time is relative to the first point of the
// attempt and never decreases.

export interface StrokePoint {
  x: number;
  y: number;
  tMs: number;
  pressure?: number;
}

export interface Stroke {
  points: StrokePoint[];
}

export interface SurfaceRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function normalizePoint(
  clientX: number,
  clientY: number,
  rect: SurfaceRect,
  tMs: number,
  pressure?: number,
): StrokePoint {
  if (rect.width <= 0 || rect.height <= 0) {
    throw new RangeError('Writing surface has no area');
  }
  const point: StrokePoint = {
    x: (clientX - rect.left) / rect.width,
    y: (clientY - rect.top) / rect.height,
    tMs,
  };
  if (pressure !== undefined && pressure > 0) point.pressure = pressure;
  return point;
}

export function isInBounds(point: StrokePoint): boolean {
  return point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1;
}

/** Out-of-bounds strokes are kept raw so evaluation can reject them later. */
export function strokeLeavesBounds(stroke: Stroke): boolean {
  return stroke.points.some((point) => !isInBounds(point));
}

/**
 * Collects strokes for one attempt. An incomplete stroke can be cancelled
 * (pointer cancel, tracking loss, pause) without becoming part of the attempt.
 */
export class StrokeRecorder {
  readonly strokes: Stroke[] = [];
  private active: StrokePoint[] | null = null;
  private lastTMs = 0;

  get isDrawing(): boolean {
    return this.active !== null;
  }

  begin(point: StrokePoint): void {
    if (!isInBounds(point)) return;
    this.active = [this.monotonic(point)];
  }

  add(point: StrokePoint): void {
    this.active?.push(this.monotonic(point));
  }

  /** Completes the active stroke; returns it, or null if nothing was drawing. */
  end(): Stroke | null {
    if (this.active === null) return null;
    const stroke: Stroke = { points: this.active };
    this.active = null;
    this.strokes.push(stroke);
    return stroke;
  }

  cancel(): void {
    this.active = null;
  }

  undo(): Stroke | undefined {
    this.cancel();
    return this.strokes.pop();
  }

  clear(): void {
    this.cancel();
    this.strokes.length = 0;
    this.lastTMs = 0;
  }

  private monotonic(point: StrokePoint): StrokePoint {
    if (point.tMs < this.lastTMs) point = { ...point, tMs: this.lastTMs };
    this.lastTMs = point.tMs;
    return point;
  }
}
