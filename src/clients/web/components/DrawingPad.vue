<script setup lang="ts">
// Pen/touch/mouse drawing surface (docs/ARCHITECTURE.md §3.1). Points are
// drawn imperatively; only per-stroke summaries are reactive, so Vue never
// re-renders per pointer sample. An incomplete stroke is cancelled (not
// counted) when the page is hidden or the pointer is lost.
//
// `bare` is for activities: no buttons or grid, a transparent sheet over the
// default slot (the activity's own grid and guides), and each finished
// stroke is emitted so the activity can check it and clear the ink.
import { onBeforeUnmount, onMounted, reactive, ref, watchEffect } from 'vue';
import {
  normalizePoint,
  StrokeRecorder,
  strokeLeavesBounds,
  type Stroke,
  type StrokePoint,
} from '../../../core/writing/stroke.js';
import { PointerArbiter, pointerKind, type PointerKind } from '../input/pointer-arbiter.js';

const props = defineProps<{ penOnly?: boolean; showStats?: boolean; bare?: boolean; disabled?: boolean }>();
const emit = defineEmits<{ stroke: [count: number]; strokeEnd: [stroke: Stroke, kind: PointerKind] }>();

const canvas = ref<HTMLCanvasElement | null>(null);
const recorder = new StrokeRecorder();
const arbiter = new PointerArbiter();
watchEffect(() => (arbiter.penOnly = props.penOnly ?? false));
const stats = reactive({
  strokes: 0,
  lastKind: null as PointerKind | null,
  pressure: false,
  outOfBounds: 0,
  cancelled: 0,
});

let ctx: CanvasRenderingContext2D | null = null;
let attemptStart = -1;
let lastPoint: StrokePoint | null = null;
let resizeObserver: ResizeObserver | null = null;

const INK = '#223a30';
const GUIDE = 'rgba(84, 121, 94, 0.35)';

function sizeCanvas(): void {
  const el = canvas.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  el.width = Math.max(1, Math.round(rect.width * dpr));
  el.height = Math.max(1, Math.round(rect.height * dpr));
  redraw();
}

function lineWidth(point: StrokePoint): number {
  const base = (ctx?.canvas.width ?? 300) * 0.018;
  return point.pressure === undefined ? base : base * (0.4 + point.pressure);
}

function segment(from: StrokePoint, to: StrokePoint): void {
  if (!ctx) return;
  const { width, height } = ctx.canvas;
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = lineWidth(to);
  ctx.beginPath();
  ctx.moveTo(from.x * width, from.y * height);
  ctx.lineTo(to.x * width, to.y * height);
  ctx.stroke();
}

function drawGuide(): void {
  if (!ctx) return;
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  if (props.bare) return;
  ctx.strokeStyle = GUIDE;
  ctx.lineWidth = Math.max(1, w * 0.003);
  ctx.setLineDash([w * 0.02, w * 0.02]);
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.moveTo(0, 0);
  ctx.lineTo(w, h);
  ctx.moveTo(w, 0);
  ctx.lineTo(0, h);
  ctx.stroke();
  ctx.setLineDash([]);
}

function redraw(): void {
  drawGuide();
  for (const stroke of recorder.strokes) {
    for (let i = 1; i < stroke.points.length; i++) {
      segment(stroke.points[i - 1], stroke.points[i]);
    }
  }
}

function toPoint(event: PointerEvent): StrokePoint {
  const rect = canvas.value!.getBoundingClientRect();
  if (attemptStart < 0) attemptStart = event.timeStamp;
  const pressure = event.pointerType === 'pen' ? event.pressure : undefined;
  return normalizePoint(
    event.clientX,
    event.clientY,
    rect,
    event.timeStamp - attemptStart,
    pressure,
  );
}

function onPointerDown(event: PointerEvent): void {
  if (props.disabled || !arbiter.claim(event)) return;
  event.preventDefault();
  canvas.value?.setPointerCapture(event.pointerId);
  const point = toPoint(event);
  recorder.begin(point);
  if (!recorder.isDrawing) {
    arbiter.release(event.pointerId);
    return;
  }
  lastPoint = point;
  stats.lastKind = pointerKind(event.pointerType);
  if (point.pressure !== undefined) stats.pressure = true;
}

function onPointerMove(event: PointerEvent): void {
  if (!arbiter.owns(event.pointerId) || !recorder.isDrawing) return;
  const samples = event.getCoalescedEvents?.() ?? [];
  for (const sample of samples.length > 0 ? samples : [event]) {
    const point = toPoint(sample);
    recorder.add(point);
    if (lastPoint) segment(lastPoint, point);
    lastPoint = point;
  }
}

function onPointerUp(event: PointerEvent): void {
  if (!arbiter.release(event.pointerId)) return;
  const stroke = recorder.end();
  lastPoint = null;
  if (!stroke) return;
  stats.strokes = recorder.strokes.length;
  if (strokeLeavesBounds(stroke)) stats.outOfBounds += 1;
  emit('stroke', stats.strokes);
  if (stats.lastKind) emit('strokeEnd', stroke, stats.lastKind);
}

function onPointerCancel(event: PointerEvent): void {
  if (!arbiter.release(event.pointerId)) return;
  cancelStroke();
}

function cancelStroke(): void {
  if (recorder.isDrawing) stats.cancelled += 1;
  recorder.cancel();
  lastPoint = null;
  redraw();
}

function onVisibilityChange(): void {
  if (document.visibilityState === 'hidden' && arbiter.activePointerId !== null) {
    arbiter.reset();
    cancelStroke();
  }
}

function undo(): void {
  arbiter.reset();
  recorder.undo();
  stats.strokes = recorder.strokes.length;
  redraw();
}

function clear(): void {
  arbiter.reset();
  recorder.clear();
  attemptStart = -1;
  Object.assign(stats, { strokes: 0, outOfBounds: 0, cancelled: 0 });
  redraw();
}

onMounted(() => {
  ctx = canvas.value?.getContext('2d') ?? null;
  resizeObserver = new ResizeObserver(sizeCanvas);
  if (canvas.value) resizeObserver.observe(canvas.value);
  sizeCanvas();
  document.addEventListener('visibilitychange', onVisibilityChange);
});

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange);
  resizeObserver?.disconnect();
  recorder.cancel();
});

/** Cancels an unfinished stroke (pause, leaving the activity); finished strokes stay. */
function cancel(): void {
  if (arbiter.activePointerId !== null) arbiter.reset();
  cancelStroke();
}

defineExpose({ stats, clear, cancel });
</script>

<template>
  <div class="pad" :class="{ 'pad--bare': bare }">
    <div class="pad__sheet">
      <slot />
      <canvas
        ref="canvas"
        class="pad__canvas"
        data-testid="drawing-canvas"
        aria-label="书写区 / Drawing area"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerCancel"
        @lostpointercapture="onPointerCancel"
      />
    </div>
    <div v-if="!bare" class="pad__actions">
      <button type="button" :disabled="stats.strokes === 0" @click="undo">
        撤销 / Undo
      </button>
      <button type="button" :disabled="stats.strokes === 0" @click="clear">
        清除 / Clear
      </button>
    </div>
    <dl v-if="showStats" class="facts" data-testid="drawing-stats">
      <dt>笔画 / Strokes</dt>
      <dd data-testid="stroke-count">{{ stats.strokes }}</dd>
      <dt>输入 / Input</dt>
      <dd>{{ stats.lastKind ?? '-' }}</dd>
      <dt>压感 / Pressure</dt>
      <dd>{{ stats.pressure ? '有 / yes' : '无 / no' }}</dd>
      <dt>越界 / Out of bounds</dt>
      <dd>{{ stats.outOfBounds }}</dd>
      <dt>取消 / Cancelled</dt>
      <dd>{{ stats.cancelled }}</dd>
    </dl>
  </div>
</template>

<style scoped>
.pad {
  display: grid;
  gap: 12px;
}

.pad__sheet {
  position: relative;
  width: min(100%, 420px);
  aspect-ratio: 1;
  /* The writing sheet stays light in every theme (ink is dark). */
  background: var(--sheet, var(--paper));
  border: 2px solid var(--accent);
  border-radius: 8px;
}

.pad__sheet > :deep(svg) {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.pad__canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: 6px;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  cursor: crosshair;
}

.pad__actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
