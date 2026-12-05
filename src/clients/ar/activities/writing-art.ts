// Canvas art for the AR writing board (ADR 0011 decision 14), matching the
// 2D sheet in WritingActivity.vue: a 田字格 grid, the reference outlines in
// the glyph frame, the stroke-order animation, the next-stroke guide, the
// ink being drawn and a rejected stroke. No IWSDK imports. Everything that
// allocates (Path2D, median lengths) happens once per character in
// `prepareCharacter`; drawing is allocation-free.
import { GLYPH_INSET, GLYPH_SCALE, surfaceMedian, type CharacterStrokes } from '../../../core/writing/evaluate.js';

export const BOARD_PX = 512;
const BOX = 1024;
/** The source outlines' baseline: y up, top of the em box at 900. */
const SOURCE_TOP = 900;
export const STROKE_SECONDS = 0.6;
export const STROKE_GAP_SECONDS = 0.15;
/** Width of the sweep that reveals an outline, in source units. */
const SWEEP_WIDTH = 170;

// The sheet is light in every theme, as in 2D (WritingActivity.vue), so
// these colours are fixed and match the 2D sheet.
const SHEET = '#fbf8f0';
const GRID = 'rgba(84, 121, 94, 0.35)';
const GHOST = 'rgba(34, 58, 48, 0.14)';
const INK = '#223a30';
const LIVE_INK = '#3f6150';
const GUIDE = '#b2541f';
const REJECTED = '#b3261e';

export interface PreparedStroke {
  outline: Path2D;
  /** The median in source outline units (y up), for the sweep. */
  source: Float32Array;
  /** Cumulative length along `source`, per point. */
  lengths: Float32Array;
  /** The median on the writing surface, in board pixels (for the guide). */
  guide: Float32Array;
}

export interface PreparedCharacter {
  character: string;
  strokes: PreparedStroke[];
}

export function prepareCharacter(template: CharacterStrokes): PreparedCharacter {
  return {
    character: template.character,
    strokes: template.strokes.map((stroke, index) => {
      const n = stroke.median.length;
      const source = new Float32Array(n * 2);
      const lengths = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        source[i * 2] = stroke.median[i][0] * BOX;
        source[i * 2 + 1] = SOURCE_TOP - stroke.median[i][1] * BOX;
        if (i > 0) {
          lengths[i] = lengths[i - 1] + Math.hypot(source[i * 2] - source[i * 2 - 2], source[i * 2 + 1] - source[i * 2 - 1]);
        }
      }
      const surface = surfaceMedian(template, index);
      const guide = new Float32Array(surface.length * 2);
      for (let i = 0; i < surface.length; i++) {
        guide[i * 2] = surface[i][0] * BOARD_PX;
        guide[i * 2 + 1] = surface[i][1] * BOARD_PX;
      }
      return { outline: new Path2D(stroke.outline), source, lengths, guide };
    }),
  };
}

/** Seconds the whole stroke-order animation takes. */
export const animationSeconds = (character: PreparedCharacter): number =>
  character.strokes.length * (STROKE_SECONDS + STROKE_GAP_SECONDS);

export interface BoardScene {
  character: PreparedCharacter;
  /** Seconds into the stroke-order animation, or null when not animating. */
  animation: number | null;
  /** Strokes drawn in ink from the reference outlines. */
  accepted: number;
  ghost: boolean;
  /** Index of the stroke whose guide shows, or -1. */
  guide: number;
  /** A rejected stroke in surface coordinates (x, y pairs), or null. */
  rejected: Float32Array | null;
  rejectedCount: number;
  /** The stroke being drawn, in surface coordinates (x, y, t triples). */
  live: Float32Array;
  liveCount: number;
}

function glyphFrame(ctx: CanvasRenderingContext2D): void {
  const k = BOARD_PX / BOX;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.translate(GLYPH_INSET * BOX, GLYPH_INSET * BOX);
  ctx.scale(GLYPH_SCALE, GLYPH_SCALE);
  ctx.transform(1, 0, 0, -1, 0, SOURCE_TOP);
}

/** Strokes a median up to `length` (source units), clipped to its outline. */
function sweep(ctx: CanvasRenderingContext2D, stroke: PreparedStroke, length: number): void {
  const { source, lengths } = stroke;
  ctx.save();
  ctx.clip(stroke.outline);
  ctx.beginPath();
  ctx.moveTo(source[0], source[1]);
  for (let i = 1; i < lengths.length; i++) {
    if (lengths[i] <= length) {
      ctx.lineTo(source[i * 2], source[i * 2 + 1]);
      continue;
    }
    const span = lengths[i] - lengths[i - 1];
    const f = span > 0 ? (length - lengths[i - 1]) / span : 0;
    ctx.lineTo(source[i * 2 - 2] + (source[i * 2] - source[i * 2 - 2]) * f, source[i * 2 - 1] + (source[i * 2 + 1] - source[i * 2 - 1]) * f);
    break;
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = SWEEP_WIDTH;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

function polyline(ctx: CanvasRenderingContext2D, points: Float32Array, count: number, stride: number, scale: number): void {
  ctx.beginPath();
  for (let i = 0; i < count; i++) {
    const x = points[i * stride] * scale;
    const y = points[i * stride + 1] * scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

export function drawBoard(ctx: CanvasRenderingContext2D, scene: BoardScene): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = SHEET;
  ctx.fillRect(0, 0, BOARD_PX, BOARD_PX);

  const mid = BOARD_PX / 2;
  ctx.strokeStyle = GRID;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(mid, 0);
  ctx.lineTo(mid, BOARD_PX);
  ctx.moveTo(0, mid);
  ctx.lineTo(BOARD_PX, mid);
  ctx.stroke();
  ctx.setLineDash([4, 12]);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(BOARD_PX, BOARD_PX);
  ctx.moveTo(BOARD_PX, 0);
  ctx.lineTo(0, BOARD_PX);
  ctx.stroke();
  ctx.setLineDash([]);

  const strokes = scene.character.strokes;
  glyphFrame(ctx);
  if (scene.animation !== null) {
    ctx.fillStyle = GHOST;
    for (const stroke of strokes) ctx.fill(stroke.outline);
    for (let i = 0; i < strokes.length; i++) {
      const t = (scene.animation - i * (STROKE_SECONDS + STROKE_GAP_SECONDS)) / STROKE_SECONDS;
      if (t <= 0) break;
      const stroke = strokes[i];
      if (t >= 1) {
        ctx.fillStyle = INK;
        ctx.fill(stroke.outline);
      } else {
        sweep(ctx, stroke, t * stroke.lengths[stroke.lengths.length - 1]);
      }
    }
  } else {
    if (scene.ghost) {
      ctx.fillStyle = GHOST;
      for (const stroke of strokes) ctx.fill(stroke.outline);
    }
    ctx.fillStyle = INK;
    for (let i = 0; i < scene.accepted && i < strokes.length; i++) ctx.fill(strokes[i].outline);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const guide = scene.guide >= 0 ? strokes[scene.guide] : undefined;
  if (guide) {
    ctx.strokeStyle = GUIDE;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([14, 12]);
    polyline(ctx, guide.guide, guide.guide.length / 2, 2, 1);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = GUIDE;
    ctx.beginPath();
    ctx.arc(guide.guide[0], guide.guide[1], 17, 0, Math.PI * 2);
    ctx.fill();
  }

  if (scene.rejected && scene.rejectedCount > 1) {
    ctx.strokeStyle = REJECTED;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    polyline(ctx, scene.rejected, scene.rejectedCount, 2, BOARD_PX);
    ctx.stroke();
  }
  if (scene.liveCount > 1) {
    ctx.strokeStyle = LIVE_INK;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    polyline(ctx, scene.live, scene.liveCount, 3, BOARD_PX);
    ctx.stroke();
  }
}

/** Adds one segment of the stroke being drawn, without redrawing the board. */
export function drawLiveSegment(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.strokeStyle = LIVE_INK;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0 * BOARD_PX, y0 * BOARD_PX);
  ctx.lineTo(x1 * BOARD_PX, y1 * BOARD_PX);
  ctx.stroke();
}
