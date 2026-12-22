// Demonstration files (`public/assets/demos/*.json`, ADR 0017): short vector
// scenes that show the meaning of a word no single picture can carry, such as
// a greeting. Data only: this module checks a file and samples its motion;
// `shared/ui/demonstration-art.ts` draws it for both clients.

/** Keyframes as [seconds, value], in time order; eased between frames. */
export type Track = readonly (readonly [number, number])[];

export interface DemonstrationShape {
  /** SVG path data in scene units. */
  d: string;
  fill?: string;
  stroke?: string;
  /** Stroke width in scene units. */
  width?: number;
}

export interface DemonstrationNode {
  /** Centre of `rotate`, in scene units. */
  pivot?: readonly [number, number];
  /** Reflects the node left to right across the scene. */
  mirror?: boolean;
  x?: Track;
  y?: Track;
  /** Degrees, clockwise. */
  rotate?: Track;
  opacity?: Track;
  shapes?: readonly DemonstrationShape[];
  children?: readonly DemonstrationNode[];
}

export interface Demonstration {
  schemaVersion: 1;
  /** Edge of the square scene, in scene units. */
  size: number;
  /** Plays once and holds its last frame, which must show the meaning by itself. */
  seconds: number;
  nodes: readonly DemonstrationNode[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const positive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;
const optional = (value: unknown, check: (v: unknown) => boolean) => value === undefined || check(value);
const colour = (value: unknown) => typeof value === 'string' && /^#[0-9a-f]{6}$/.test(value);
const pair = (value: unknown) => Array.isArray(value) && value.length === 2 && value.every((n) => Number.isFinite(n));

function isTrack(value: unknown, seconds: number): boolean {
  if (!Array.isArray(value) || value.length === 0 || !value.every(pair)) return false;
  return value.every(([at], i) => at >= 0 && at <= seconds && (i === 0 || at > value[i - 1][0]));
}

function isShape(value: unknown): boolean {
  if (!isRecord(value) || typeof value.d !== 'string' || !/^M[-\d\sMLHVCSQTAZ.,]+$/i.test(value.d)) return false;
  if (!optional(value.fill, colour) || !optional(value.stroke, colour) || !optional(value.width, positive)) return false;
  return Boolean(value.fill || (value.stroke && value.width));
}

function isNode(value: unknown, seconds: number): boolean {
  if (!isRecord(value)) return false;
  for (const key of ['x', 'y', 'rotate', 'opacity']) if (!optional(value[key], (v) => isTrack(v, seconds))) return false;
  if (value.rotate !== undefined && value.pivot === undefined) return false;
  if (!optional(value.pivot, pair) || !optional(value.mirror, (v) => typeof v === 'boolean')) return false;
  if (!optional(value.shapes, (v) => Array.isArray(v) && v.length > 0 && v.every(isShape))) return false;
  if (!optional(value.children, (v) => Array.isArray(v) && v.length > 0 && v.every((n) => isNode(n, seconds)))) return false;
  return Boolean(value.shapes || value.children);
}

export function isDemonstration(value: unknown): value is Demonstration {
  if (!isRecord(value) || value.schemaVersion !== 1 || !positive(value.size) || !positive(value.seconds)) return false;
  const { nodes, seconds } = value;
  return Array.isArray(nodes) && nodes.length > 0 && nodes.every((n) => isNode(n, seconds));
}

/** A track's value at a time; holds the first and last frames outside its range. */
export function sampleTrack(track: Track | undefined, seconds: number, fallback: number): number {
  if (!track) return fallback;
  if (seconds <= track[0][0]) return track[0][1];
  for (let i = 1; i < track.length; i++) {
    const [end, to] = track[i];
    if (seconds >= end) continue;
    const [start, from] = track[i - 1];
    const t = (seconds - start) / (end - start);
    return from + (to - from) * t * t * (3 - 2 * t);
  }
  return track[track.length - 1][1];
}
