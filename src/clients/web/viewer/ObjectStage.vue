<script setup lang="ts">
// A large object to turn and zoom (ADR 0021): drag or arrow keys to turn,
// pinch, wheel, +/- or the buttons to zoom.
import { ref } from 'vue';
import ActIcon from '../activities/ActIcon.vue';
import type { ObjectViewer } from './object-viewer.js';
import ObjectView from './ObjectView.vue';

const props = defineProps<{ model: string; paused?: boolean; play?: number; motionAzimuth?: number }>();
const emit = defineEmits<{ tap: []; failed: [] }>();

const view = ref<InstanceType<typeof ObjectView> | null>(null);
const ready = ref(false);
/** The learner has turned or zoomed an object, so the turning cue is no longer needed. */
const used = ref(false);
const act = (action: (v: ObjectViewer) => void) => {
  const viewer = view.value?.viewer;
  if (viewer && !props.paused) action(viewer);
};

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
  if (!action || !ready.value || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  used.value = true;
  act(action);
}
</script>

<template>
  <div class="object-stage" data-testid="object-stage">
    <div class="object-stage__view" role="group" tabindex="0" aria-label="转动和缩放：方向键、加号、减号 / Turn and zoom: arrow keys, plus, minus" data-testid="object-keys" @keydown="onKey">
      <ObjectView ref="view" :model="model" :paused="paused" :play="play" :motion-azimuth="motionAzimuth" @ready="ready = $event" @used="used = true" @tap="!paused && emit('tap')" @failed="emit('failed')"><slot /></ObjectView>
      <span v-if="ready && !used" class="object-stage__cue" data-testid="object-cue"><ActIcon name="turn" :size="32" /></span>
    </div>
    <div class="object-stage__tools" :class="{ 'object-stage__tools--off': !ready }">
      <button type="button" class="icon-button" data-testid="object-zoom-out" aria-label="缩小 / Zoom out" :disabled="!ready || paused" @click="act((v) => v.zoom('out'))">
        <ActIcon name="zoom-out" />
      </button>
      <button type="button" class="icon-button" data-testid="object-reset" aria-label="复位 / Reset view" :disabled="!ready || paused" @click="act((v) => v.reset())">
        <ActIcon name="again" />
      </button>
      <button type="button" class="icon-button" data-testid="object-zoom-in" aria-label="放大 / Zoom in" :disabled="!ready || paused" @click="act((v) => v.zoom('in'))">
        <ActIcon name="zoom-in" />
      </button>
    </div>
  </div>
</template>
