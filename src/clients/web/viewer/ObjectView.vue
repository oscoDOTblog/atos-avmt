<script setup lang="ts">
// One vocabulary object the learner can turn by dragging (ADR 0021). The
// picture in the slot shows until the model is ready, and stays if it cannot
// be shown. As a tile (in a question or a memory game) it sits inside an
// answer button: a drag turns the object and never answers, a press without
// dragging answers as usual, and the page can still be scrolled over it.
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import objects from '../../../content/data/object-manifest.json';
import { prefersReducedMotion } from '../../../shared/ui/reduced-motion.js';
import { useWeb } from '../context.js';
import type { ObjectViewer, ViewerPose } from './object-viewer.js';

const props = defineProps<{ model: string; tile?: boolean; paused?: boolean; play?: number; motionAzimuth?: number }>();
/** `tap`: pressed without dragging. `used`: dragged. `failed`: no model can be shown here. */
const emit = defineEmits<{ tap: []; used: []; failed: []; pose: [pose: ViewerPose]; ready: [ready: boolean] }>();
const { assetUrl, dataState } = useWeb();

const host = ref<HTMLElement | null>(null);
const viewer = shallowRef<ObjectViewer | null>(null);
const ready = ref(false);
const pose = ref<ViewerPose | null>(null);
let gone = false;

defineExpose({ viewer });
watch(ready, (value) => emit('ready', value));

async function show(): Promise<void> {
  ready.value = false;
  const key = props.model.match(/([a-z-]+)\.glb$/)?.[1] as keyof typeof objects;
  const { azimuth, elevation } = props.motionAzimuth === undefined
    ? objects[key] : { azimuth: props.motionAzimuth, elevation: 6 };
  if (await viewer.value?.show({ url: assetUrl(props.model), azimuth, elevation })) ready.value = true;
}

function fail(error: unknown): void {
  if (gone) return;
  console.warn('[AVMT] 3D object not shown', error);
  ready.value = false;
  emit('failed');
}

onMounted(async () => {
  try {
    const { ObjectViewer: Viewer } = await import('./object-viewer.js');
    if (gone || !host.value) return;
    viewer.value = new Viewer(host.value, {
      reducedMotion: prefersReducedMotion(dataState.value.settings.shared.reducedMotion),
      scrollable: props.tile,
      onPose: (next) => {
        pose.value = next;
        emit('pose', next);
      },
      onLost: () => fail('WebGL context lost'),
    });
    viewer.value.playback(Boolean(props.paused), false);
    await show();
  } catch (error) {
    fail(error);
  }
});
watch(() => props.paused, (paused) => viewer.value?.playback(Boolean(paused), false));
watch(() => props.play, () => viewer.value?.playback(Boolean(props.paused), true));
watch(
  () => props.model,
  () => void (viewer.value && show().catch(fail)),
);
onBeforeUnmount(() => {
  gone = true;
  viewer.value?.dispose();
});

const TAP_SLOP_PX = 6;
let press: { id: number; x: number; y: number; moved: boolean } | null = null;
function onDown(event: PointerEvent): void {
  press = event.isPrimary && event.button === 0 ? { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false } : press && { ...press, moved: true };
}
function onMove(event: PointerEvent): void {
  if (!press || press.moved || press.id !== event.pointerId) return;
  if (Math.hypot(event.clientX - press.x, event.clientY - press.y) <= TAP_SLOP_PX) return;
  press.moved = true;
  emit('used');
}
function onUp(event: PointerEvent): void {
  if (press?.id !== event.pointerId) return;
  if (press.moved) swallowClick();
  else emit('tap');
  press = null;
}

/** The click that ends a drag must not press the button around the object. */
function swallowClick(): void {
  const swallow = (event: MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
  };
  window.addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 50);
}

/** Over a tile the wheel scrolls the page; a trackpad pinch (wheel with Ctrl) still zooms. */
function onWheel(event: WheelEvent): void {
  if (props.tile && !event.ctrlKey) event.stopPropagation();
}
</script>

<template>
  <span
    ref="host"
    class="object-view"
    :class="{ 'object-view--ready': ready, 'object-view--tile': tile }"
    :data-ready="ready"
    :data-azimuth="pose?.azimuth"
    :data-elevation="pose?.elevation"
    :data-zoom="pose?.zoom"
    data-testid="object-view"
    @pointerdown.capture="onDown"
    @pointermove.capture="onMove"
    @pointerup.capture="onUp"
    @pointercancel.capture="press = null"
    @wheel.capture="onWheel"
  >
    <span class="object-view__picture"><slot /></span>
  </span>
</template>
