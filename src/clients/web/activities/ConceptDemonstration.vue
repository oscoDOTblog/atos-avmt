<script setup lang="ts">
// Plays a concept's demonstration once and holds the last frame (ADR 0017).
// A new `play` value starts it again, with the spoken word. Reduced motion
// shows the last frame, which carries the meaning by itself.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { drawDemonstration, loadDemonstration, type PreparedDemonstration } from '../../../shared/ui/demonstration-art.js';
import { prefersReducedMotion } from '../../../shared/ui/reduced-motion.js';
import { useWeb } from '../context.js';

const props = defineProps<{ url: string; play?: number; paused?: boolean }>();
const emit = defineEmits<{ failed: [] }>();
const { dataState } = useWeb();

const canvas = ref<HTMLCanvasElement | null>(null);
const state = ref<'loading' | 'playing' | 'held'>('loading');
let demo: PreparedDemonstration | null = null;
let frame = 0;
let seconds = 0;
let last = 0;

function draw(): void {
  const el = canvas.value;
  const ctx = el?.getContext('2d');
  if (!el || !ctx || !demo) return;
  const edge = Math.round(el.clientWidth * devicePixelRatio);
  if (el.width !== edge) el.width = el.height = edge;
  ctx.clearRect(0, 0, edge, edge);
  drawDemonstration(ctx, demo, 0, 0, edge, seconds);
}

function step(now: number): void {
  if (!demo) return;
  seconds += (now - last) / 1000;
  last = now;
  draw();
  if (seconds < demo.seconds) frame = requestAnimationFrame(step);
  else state.value = 'held';
}

/** Continues from `seconds`; does nothing once the end is reached. */
function run(): void {
  cancelAnimationFrame(frame);
  if (!demo) return;
  if (prefersReducedMotion(dataState.value.settings.shared.reducedMotion)) seconds = demo.seconds;
  draw();
  state.value = seconds < demo.seconds ? 'playing' : 'held';
  if (props.paused || state.value === 'held') return;
  last = performance.now();
  frame = requestAnimationFrame(step);
}

watch(() => props.play, () => {
  seconds = 0;
  run();
});
watch(() => props.paused, run);

let mounted = true;
onMounted(async () => {
  try {
    const prepared = await loadDemonstration(props.url);
    if (!mounted) return;
    demo = prepared;
    run();
  } catch (error) {
    console.warn('[AVMT] demonstration unavailable', error);
    if (mounted) emit('failed');
  }
});
onBeforeUnmount(() => {
  mounted = false;
  cancelAnimationFrame(frame);
});
</script>

<template>
  <canvas ref="canvas" class="visual__demonstration" data-testid="demonstration" :data-state="state" />
</template>
