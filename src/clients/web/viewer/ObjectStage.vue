<script setup lang="ts">
// A vocabulary object the learner can turn and zoom (ADR 0021): drag or
// arrow keys to turn, pinch, wheel or +/- to zoom. The picture in the slot
// shows until the model is ready, and stays if it cannot be shown.
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import objects from '../../../content/data/object-manifest.json';
import { prefersReducedMotion } from '../../../shared/ui/reduced-motion.js';
import ActIcon from '../activities/ActIcon.vue';
import { useWeb } from '../context.js';
import type { ObjectViewer, ViewerPose } from './object-viewer.js';

const props = defineProps<{ model: string; paused?: boolean }>();
/** `tap`: pressed without dragging. `failed`: no model can be shown here. */
const emit = defineEmits<{ tap: []; failed: [] }>();
const { assetUrl, dataState } = useWeb();

const host = ref<HTMLElement | null>(null);
const viewer = shallowRef<ObjectViewer | null>(null);
const ready = ref(false);
const pose = ref<ViewerPose | null>(null);
/** The learner has turned or zoomed an object, so the turning cue is no longer needed. */
const used = ref(false);
let gone = false;

async function show(): Promise<void> {
  ready.value = false;
  const key = props.model.match(/([a-z-]+)\.glb$/)?.[1] as keyof typeof objects;
  const { azimuth, elevation } = objects[key];
  if (await viewer.value?.show({ url: assetUrl(props.model), azimuth, elevation })) ready.value = true;
}

function fail(error: unknown): void {
  if (gone) return;
  console.warn('[AVMT] 3D object not shown', error);
  emit('failed');
}

onMounted(async () => {
  try {
    const { ObjectViewer: Viewer } = await import('./object-viewer.js');
    if (gone || !host.value) return;
    viewer.value = new Viewer(host.value, {
      reducedMotion: prefersReducedMotion(dataState.value.settings.shared.reducedMotion),
      onPose: (next) => (pose.value = next),
      onLost: () => fail('WebGL context lost'),
    });
    await show();
  } catch (error) {
    fail(error);
  }
});
watch(
  () => props.model,
  () => void (viewer.value && show().catch(fail)),
);
onBeforeUnmount(() => {
  gone = true;
  viewer.value?.dispose();
});

const KEYS: Readonly<Record<string, (v: ObjectViewer) => void>> = {
  ArrowLeft: (v) => v.turn(-15, 0),
  ArrowRight: (v) => v.turn(15, 0),
  ArrowUp: (v) => v.turn(0, 15),
  ArrowDown: (v) => v.turn(0, -15),
  '+': (v) => v.zoom('in'),
  '=': (v) => v.zoom('in'),
  '-': (v) => v.zoom('out'),
  '0': (v) => v.reset(),
};
function onKey(event: KeyboardEvent): void {
  const action = KEYS[event.key];
  if (!action || !viewer.value || props.paused || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  used.value = true;
  action(viewer.value);
}

// A press that never moves plays the word again, as pressing a picture does.
const TAP_SLOP_PX = 6;
let press: { id: number; x: number; y: number } | null = null;
function onDown(event: PointerEvent): void {
  press = event.isPrimary && event.button === 0 ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
}
function onMove(event: PointerEvent): void {
  if (press?.id === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > TAP_SLOP_PX) {
    press = null;
    used.value = true;
  }
}
function onUp(event: PointerEvent): void {
  if (press?.id === event.pointerId && !props.paused) emit('tap');
  press = null;
}
</script>

<template>
  <div class="object-stage" :class="{ 'object-stage--ready': ready }" data-testid="object-stage" :data-ready="ready" :data-azimuth="pose?.azimuth" :data-elevation="pose?.elevation" :data-zoom="pose?.zoom">
    <div
      ref="host"
      class="object-stage__view"
      role="group"
      tabindex="0"
      aria-label="转动和缩放：方向键、加号、减号 / Turn and zoom: arrow keys, plus, minus"
      data-testid="object-view"
      @keydown="onKey"
      @pointerdown.capture="onDown"
      @pointermove.capture="onMove"
      @pointerup.capture="onUp"
      @pointercancel.capture="press = null"
    >
      <div class="object-stage__picture"><slot /></div>
      <span v-if="ready && !used" class="object-stage__cue" data-testid="object-cue"><ActIcon name="turn" :size="32" /></span>
    </div>
    <div class="object-stage__tools" :class="{ 'object-stage__tools--off': !ready }">
      <button type="button" class="icon-button" data-testid="object-zoom-out" aria-label="缩小 / Zoom out" :disabled="!ready || paused" @click="viewer?.zoom('out')">
        <ActIcon name="zoom-out" />
      </button>
      <button type="button" class="icon-button" data-testid="object-reset" aria-label="复位 / Reset view" :disabled="!ready || paused" @click="viewer?.reset()">
        <ActIcon name="again" />
      </button>
      <button type="button" class="icon-button" data-testid="object-zoom-in" aria-label="放大 / Zoom in" :disabled="!ready || paused" @click="viewer?.zoom('in')">
        <ActIcon name="zoom-in" />
      </button>
    </div>
  </div>
</template>
