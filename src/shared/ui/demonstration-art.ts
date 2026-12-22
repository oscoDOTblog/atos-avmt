// Loads and draws demonstration files (ADR 0017) on a 2D canvas. Both clients
// use it, so the 2D card and the AR card show the same scene and motion.
import { isDemonstration, sampleTrack, type Demonstration, type DemonstrationNode } from '../../content/demonstration.js';

interface PreparedShape {
  path: Path2D;
  fill?: string;
  stroke?: string;
  width: number;
}

interface PreparedNode {
  node: DemonstrationNode;
  shapes: PreparedShape[];
  children: PreparedNode[];
}

export interface PreparedDemonstration {
  size: number;
  seconds: number;
  nodes: PreparedNode[];
}

const prepareNode = (node: DemonstrationNode): PreparedNode => ({
  node,
  shapes: (node.shapes ?? []).map((s) => ({ path: new Path2D(s.d), fill: s.fill, stroke: s.stroke, width: s.width ?? 0 })),
  children: (node.children ?? []).map(prepareNode),
});

const prepare = (demo: Demonstration): PreparedDemonstration => ({ size: demo.size, seconds: demo.seconds, nodes: demo.nodes.map(prepareNode) });

const loaded = new Map<string, PreparedDemonstration>();
const loading = new Map<string, Promise<PreparedDemonstration>>();

/** Loads a demonstration once per page; a failed load can be tried again. */
export function loadDemonstration(url: string): Promise<PreparedDemonstration> {
  let request = loading.get(url);
  if (!request) {
    request = (async () => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`demonstration ${url}: HTTP ${response.status}`);
      const data: unknown = await response.json();
      if (!isDemonstration(data)) throw new Error(`demonstration ${url}: invalid file`);
      const prepared = prepare(data);
      loaded.set(url, prepared);
      return prepared;
    })();
    request.catch(() => loading.delete(url));
    loading.set(url, request);
  }
  return request;
}

/** The demonstration if it has loaded. */
export const loadedDemonstration = (url: string): PreparedDemonstration | undefined => loaded.get(url);

function drawNode(ctx: CanvasRenderingContext2D, { node, shapes, children }: PreparedNode, size: number, seconds: number): void {
  const opacity = sampleTrack(node.opacity, seconds, 1);
  if (opacity <= 0) return;
  ctx.save();
  ctx.globalAlpha *= opacity;
  if (node.mirror) {
    ctx.translate(size, 0);
    ctx.scale(-1, 1);
  }
  ctx.translate(sampleTrack(node.x, seconds, 0), sampleTrack(node.y, seconds, 0));
  if (node.pivot && node.rotate) {
    ctx.translate(node.pivot[0], node.pivot[1]);
    ctx.rotate((sampleTrack(node.rotate, seconds, 0) * Math.PI) / 180);
    ctx.translate(-node.pivot[0], -node.pivot[1]);
  }
  for (const shape of shapes) {
    if (shape.fill) {
      ctx.fillStyle = shape.fill;
      ctx.fill(shape.path);
    }
    if (shape.stroke) {
      ctx.strokeStyle = shape.stroke;
      ctx.lineWidth = shape.width;
      ctx.stroke(shape.path);
    }
  }
  for (const child of children) drawNode(ctx, child, size, seconds);
  ctx.restore();
}

/** Draws the scene at a time into a square; times past the end show the last frame. */
export function drawDemonstration(ctx: CanvasRenderingContext2D, demo: PreparedDemonstration, left: number, top: number, edge: number, seconds: number): void {
  ctx.save();
  ctx.translate(left, top);
  ctx.scale(edge / demo.size, edge / demo.size);
  ctx.beginPath();
  ctx.rect(0, 0, demo.size, demo.size);
  ctx.clip();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const node of demo.nodes) drawNode(ctx, node, demo.size, Math.min(seconds, demo.seconds));
  ctx.restore();
}
