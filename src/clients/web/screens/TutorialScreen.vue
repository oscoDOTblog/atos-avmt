<script setup lang="ts">
// 操作教程 / Controls Tutorial, 2D (docs/V1_IMPLEMENTATION.md §2.1 step 5).
// Steps: select, move (drag or tap-then-tap, keyboard works too), draw one
// stroke. Uses neutral shapes, not learning content. Progress is stored per
// mode; skipped is not completed. Replaying a completed tutorial runs locally
// and never downgrades the stored status.
import { computed, onMounted, ref } from 'vue';
import {
  completeStep,
  skipTutorial,
  startTutorial,
  WEB_TUTORIAL_STEPS,
} from '../../../app/tutorial.js';
import type { OnboardingRecord } from '../../../shared/storage/onboarding.js';
import DrawingPad from '../components/DrawingPad.vue';
import { useWeb } from '../context.js';
import { TUTORIAL_STATUS_LABEL } from '../labels.js';

const STEP_COUNT = WEB_TUTORIAL_STEPS.length;
const STEP_TITLES = [
  { zh: '点选', en: 'Select' },
  { zh: '移动', en: 'Move' },
  { zh: '书写', en: 'Draw' },
];

const { data, dataState, capabilities, router, arState } = useWeb();
const stored = computed(() => dataState.value.onboarding['2d']);

/** Run state: persisted runs write each step; replays stay local. */
const run = ref<OnboardingRecord | null>(null);
const persisted = ref(false);
const phase = computed<'intro' | 'running' | 'done' | 'skipped'>(() => {
  if (run.value?.status === 'in-progress') return 'running';
  if (run.value?.status === 'completed') return 'done';
  if (run.value?.status === 'skipped') return 'skipped';
  return 'intro';
});
const step = computed(() => run.value?.step ?? 0);
const stepName = computed(() => WEB_TUTORIAL_STEPS[step.value]);

onMounted(() => {
  const record = stored.value;
  if (record.status === 'in-progress') {
    run.value = { ...record };
    persisted.value = true;
  } else if (record.status === 'not-started') {
    begin();
  }
});

function begin(): void {
  // A completed tutorial is replayed locally; anything else is (re)started
  // and saved so it can be resumed.
  persisted.value = stored.value.status !== 'completed';
  run.value = startTutorial(new Date());
  if (persisted.value) void data.setOnboarding('2d', run.value);
  resetStepState();
}

function finishStep(index: number): void {
  if (!run.value) return;
  const next = completeStep(run.value, index, STEP_COUNT, new Date());
  if (next === run.value) return;
  run.value = next;
  if (persisted.value || next.status === 'completed') void data.setOnboarding('2d', next);
  resetStepState();
}

function skip(): void {
  if (!run.value) return;
  const next = skipTutorial(run.value, new Date());
  run.value = next;
  if (persisted.value) void data.setOnboarding('2d', next);
}

// ---- Hints adapted to the device ------------------------------------------
const selectHint = computed(() =>
  capabilities.touch && !capabilities.finePointer
    ? '用手指点一下圆形。 / Tap the circle with your finger.'
    : '点击圆形。 / Click the circle.',
);

// ---- Step 2: move -----------------------------------------------------------
const tileEl = ref<HTMLElement | null>(null);
const zoneEl = ref<HTMLElement | null>(null);
const selected = ref(false);
const offset = ref({ x: 0, y: 0 });
let dragId: number | null = null;
let dragStart = { x: 0, y: 0 };
let dragged = false;

function resetStepState(): void {
  selected.value = false;
  offset.value = { x: 0, y: 0 };
  dragId = null;
  dragged = false;
}

function onTileDown(event: PointerEvent): void {
  if (dragId !== null || event.button !== 0) return;
  dragId = event.pointerId;
  dragStart = { x: event.clientX, y: event.clientY };
  dragged = false;
  tileEl.value?.setPointerCapture(event.pointerId);
}

function onTileMove(event: PointerEvent): void {
  if (event.pointerId !== dragId) return;
  const x = event.clientX - dragStart.x;
  const y = event.clientY - dragStart.y;
  if (Math.hypot(x, y) > 8) dragged = true;
  if (dragged) offset.value = { x, y };
}

function onTileUp(event: PointerEvent): void {
  if (event.pointerId !== dragId) return;
  dragId = null;
  if (!dragged) return;
  const zone = zoneEl.value?.getBoundingClientRect();
  const inside =
    zone &&
    event.clientX >= zone.left &&
    event.clientX <= zone.right &&
    event.clientY >= zone.top &&
    event.clientY <= zone.bottom;
  if (inside) finishStep(1);
  else offset.value = { x: 0, y: 0 }; // invalid drop: back to its place
}

function onTileCancel(event: PointerEvent): void {
  if (event.pointerId !== dragId) return;
  dragId = null;
  offset.value = { x: 0, y: 0 };
}

function onTileClick(): void {
  // Click after a drag is the drag's own pointerup; ignore it.
  if (dragged) {
    dragged = false;
    return;
  }
  selected.value = !selected.value;
}

function onZoneClick(): void {
  if (selected.value) finishStep(1);
}
</script>

<template>
  <section class="screen" data-testid="tutorial-screen">
    <h1 tabindex="-1">
      <span class="zh" lang="zh-Hans">操作教程</span>
      <span class="en" lang="en">Controls Tutorial</span>
    </h1>

    <div v-if="phase === 'intro'" class="card">
      <p>
        状态 / Status:
        <span data-testid="tutorial-status">{{ TUTORIAL_STATUS_LABEL[stored.status] }}</span>
      </p>
      <div class="row">
        <button type="button" class="primary" data-testid="tutorial-begin" @click="begin">
          {{ stored.status === 'completed' ? '重看教程 / Replay tutorial' : '开始教程 / Start tutorial' }}
        </button>
      </div>
    </div>

    <template v-else-if="phase === 'running'">
      <ol class="steps" aria-label="步骤 / Steps">
        <li
          v-for="(title, index) in STEP_TITLES"
          :key="title.en"
          :class="{ 'steps__item--done': index < step, 'steps__item--current': index === step }"
          :aria-current="index === step ? 'step' : undefined"
        >
          <span class="steps__mark" aria-hidden="true">{{ index < step ? '✓' : index + 1 }}</span>
          {{ title.zh }} / {{ title.en }}
        </li>
      </ol>
      <p class="muted" data-testid="tutorial-step" :data-step="stepName">
        第 {{ step + 1 }} 步，共 {{ STEP_COUNT }} 步 / Step {{ step + 1 }} of {{ STEP_COUNT }}
      </p>

      <div v-if="stepName === 'select'" class="card tutorial-stage">
        <p>{{ selectHint }}</p>
        <p class="muted">键盘：按 Tab 选中，再按 Enter。 / Keyboard: Tab to it, then press Enter.</p>
        <div class="stage">
          <button type="button" class="tile" data-testid="tutorial-target" @click="finishStep(0)">
            <span class="tile__shape tile__shape--circle demo-pulse" aria-hidden="true" />
            <span class="visually-hidden">圆形 / Circle</span>
          </button>
        </div>
      </div>

      <div v-else-if="stepName === 'move'" class="card tutorial-stage">
        <p>
          把圆形拖进方框，或先点圆形再点方框。 / Drag the circle into the box, or tap the circle and then
          the box.
        </p>
        <div class="stage stage--move">
          <button
            ref="tileEl"
            type="button"
            class="tile tile--draggable"
            data-testid="tutorial-tile"
            :aria-pressed="selected"
            :style="{ transform: `translate(${offset.x}px, ${offset.y}px)` }"
            @pointerdown="onTileDown"
            @pointermove="onTileMove"
            @pointerup="onTileUp"
            @pointercancel="onTileCancel"
            @lostpointercapture="onTileCancel"
            @click="onTileClick"
          >
            <span class="tile__shape tile__shape--circle" aria-hidden="true" />
            <span class="visually-hidden">圆形 / Circle</span>
          </button>
          <span class="demo-path" aria-hidden="true" />
          <button
            ref="zoneEl"
            type="button"
            class="zone"
            :class="{ 'zone--ready': selected }"
            data-testid="tutorial-zone"
            @click="onZoneClick"
          >
            <span class="visually-hidden">方框 / Box</span>
          </button>
        </div>
        <p v-if="selected" class="muted" role="status">已选中圆形，现在点方框。 / Circle selected: now tap the box.</p>
      </div>

      <div v-else-if="stepName === 'draw'" class="card tutorial-stage">
        <p>在格子里画一笔。 / Draw one stroke in the grid.</p>
        <DrawingPad :pen-only="dataState.settings.web.penPreference === 'pen-only'" @stroke="finishStep(2)" />
      </div>

      <div class="row">
        <button type="button" data-testid="tutorial-skip" @click="skip">跳过教程 / Skip tutorial</button>
      </div>
    </template>

    <div v-else-if="phase === 'done'" class="card card--success" data-testid="tutorial-done">
      <p class="success-mark" aria-hidden="true">✓</p>
      <p><span class="zh">完成！</span> / Tutorial complete.</p>
      <p v-if="arState.phase !== 'unsupported'" class="muted">
        空间模式有单独的教程。 / Spatial mode has its own tutorial.
      </p>
      <div class="row">
        <button type="button" class="primary" @click="router.navigate('home')">返回主页 / Back to Home</button>
        <button type="button" @click="begin">再练一次 / Practise again</button>
      </div>
    </div>

    <div v-else class="card" data-testid="tutorial-skipped">
      <p>已跳过教程，可以随时回来。 / Tutorial skipped. You can come back any time.</p>
      <div class="row">
        <button type="button" class="primary" @click="router.navigate('home')">返回主页 / Back to Home</button>
        <button type="button" @click="begin">从头开始 / Start over</button>
      </div>
    </div>
  </section>
</template>
