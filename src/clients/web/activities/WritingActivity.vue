<script setup lang="ts">
// Stroke Master in 2D (ADR 0011). Rules, order and evidence come from the
// shared core reducer; this component loads the stroke data, draws the grid,
// the stroke-order animation and the guides, and passes each finished stroke
// on. Ink is cleared after every stroke: an accepted stroke is redrawn from
// the reference outline, a rejected one is shown in red until the next try.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue';
import { contentRegistry, type WritingPlan } from '../../../app/lesson-runs.js';
import type { ExerciseConcept } from '../../../content/registry.js';
import type { ActivityResult } from '../../../core/activities/contract.js';
import {
  currentItem,
  reduceStrokeMaster,
  startStrokeMaster,
  strokeGuideShown,
  type StrokeMasterAction,
  type StrokeMasterState,
  type WritingItem,
} from '../../../core/activities/stroke-master.js';
import { GLYPH_INSET, GLYPH_SCALE, isCharacterStrokes, surfaceMedian, type Point } from '../../../core/writing/evaluate.js';
import type { Stroke } from '../../../core/writing/stroke.js';
import DrawingPad from '../components/DrawingPad.vue';
import { useWeb } from '../context.js';
import type { PointerKind } from '../input/pointer-arbiter.js';
import { vSpawn } from '../text-spawn.js';
import ActIcon from './ActIcon.vue';
import ActivityFrame from './ActivityFrame.vue';
import ConceptVisual from './ConceptVisual.vue';

/** `within`: this trace is part of another activity, whose progress it shows (ADR 0022). */
const props = defineProps<{ plan: WritingPlan; standalone?: ExerciseConcept; within?: { current: number; total: number } }>();
const emit = defineEmits<{ finished: [result: ActivityResult | null] }>();
const { prompts, audio, assetUrl, dataState } = useWeb();

const BOX = 1024;
/** Source outline units (1024 box, y up, top at 900) into the writing surface. */
const GLYPH_TRANSFORM = `translate(${GLYPH_INSET * BOX} ${GLYPH_INSET * BOX}) scale(${GLYPH_SCALE}) matrix(1 0 0 -1 0 900)`;
const STROKE_SECONDS = 0.6;
const REJECT_SHOW_MS = 1500;

const now = () => performance.now();
const id = useId();
const state = shallowRef<StrokeMasterState | null>(null);
const failed = ref(false);
const pad = ref<InstanceType<typeof DrawingPad> | null>(null);
const rejected = ref<string | null>(null);
const animation = ref(0);
const speaking = ref(false);
const audioMissing = ref(false);
let rejectTimer: ReturnType<typeof setTimeout> | undefined;
let token = 0;
let alive = true;

const penOnly = computed(() => dataState.value.settings.web.penPreference === 'pen-only');
const phase = computed(() => state.value?.phase);
const paused = computed(() => Boolean(state.value?.clock.paused));
const item = computed(() => (state.value ? currentItem(state.value) : undefined));
const concept = computed(() => (item.value ? props.standalone ?? contentRegistry.exercise(item.value.conceptId) : undefined));
const writing = computed(() => (phase.value === 'trace' || phase.value === 'recall') && !paused.value);
const strokes = computed(() => item.value?.template.strokes ?? []);
const accepted = computed(() => (phase.value === 'feedback' ? strokes.value.length : (state.value?.accepted ?? 0)));
const ghost = computed(() => phase.value === 'trace' || Boolean(phase.value === 'recall' && state.value?.hints.includes('outline')));
const guide = computed(() => {
  const s = state.value;
  if (!s || !strokeGuideShown(s) || s.accepted >= strokes.value.length) return null;
  const points = surfaceMedian(s.config.items[s.order[s.index]].template, s.accepted).map(([x, y]) => [x * BOX, y * BOX] as const);
  return { line: points.map((p) => p.join(',')).join(' '), start: points[0] };
});

/** A median in source outline units, for the animation masks. */
const sourceLine = (median: readonly Point[]) => median.map(([x, y]) => `${x * BOX},${900 - y * BOX}`).join(' ');

function dispatch(action: StrokeMasterAction): void {
  if (!state.value) return;
  state.value = reduceStrokeMaster(state.value, action);
  if (state.value.phase === 'complete') {
    stop();
    emit('finished', state.value.result ?? null);
  }
}

function stop(): void {
  token++;
  speaking.value = false;
  prompts.stop();
}

async function speak(): Promise<void> {
  const c = concept.value;
  if (!c || paused.value) return;
  const mine = ++token;
  speaking.value = true;
  const outcome = await prompts.say({ url: c.audio ? assetUrl(c.audio) : undefined, text: c.spokenText ?? c.hanzi });
  if (mine !== token) return;
  speaking.value = false;
  audioMissing.value = outcome === 'unavailable';
}

function clearRejected(): void {
  clearTimeout(rejectTimer);
  rejected.value = null;
}

function onStroke(stroke: Stroke, kind: PointerKind): void {
  pad.value?.clear();
  if (!writing.value) return;
  const before = state.value;
  dispatch({ type: 'stroke', stroke, inputKind: kind, atMs: now() });
  const after = state.value;
  if (!before || !after || after === before) return;
  clearRejected();
  if (after.lastAttempt && !after.lastAttempt.check.ok) {
    rejected.value = stroke.points.map((p) => `${p.x * BOX},${p.y * BOX}`).join(' ');
    rejectTimer = setTimeout(clearRejected, REJECT_SHOW_MS);
  }
  if (after.phase === 'feedback') {
    audio.play(assetUrl('audio/chime.mp3'), 'effect').catch(() => undefined);
    void speak();
  }
}

function hint(): void {
  const hints = state.value?.hints ?? [];
  dispatch({ type: 'hint', kind: hints.includes('stroke') ? 'outline' : 'stroke', atMs: now() });
}

function pause(): void {
  pad.value?.cancel();
  stop();
  dispatch({ type: 'pause', atMs: now() });
}
function resume(): void {
  dispatch({ type: 'resume', atMs: now() });
}
function exit(): void {
  stop();
  dispatch({ type: 'cancel', atMs: now() });
}
function skip(): void {
  stop();
  clearRejected();
  dispatch({ type: 'skip', atMs: now() });
}
function replay(): void {
  dispatch({ type: 'replay', atMs: now() });
  void speak();
}

// Each new character (and the recall of a traced one) is spoken once.
watch(
  () => (state.value ? `${state.value.index}:${state.value.stage}` : ''),
  (key, previous) => {
    if (!key || key === previous) return;
    clearRejected();
    pad.value?.clear();
    animation.value++;
    void speak();
  },
);

async function load(): Promise<WritingItem[]> {
  return Promise.all(
    props.plan.characters.map(async ({ conceptId, strokes: path }) => {
      const response = await fetch(assetUrl(path));
      if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
      const template: unknown = await response.json();
      if (!isCharacterStrokes(template)) throw new Error(`${path}: not stroke data`);
      return { conceptId, template };
    }),
  );
}

onMounted(async () => {
  try {
    const items = await load();
    if (!alive) return;
    state.value = startStrokeMaster({ ...props.plan.config, surface: 'screen', items }, now());
  } catch (error) {
    console.error('[AVMT] stroke data', error);
    // Inside another activity the learner simply moves on.
    if (props.within) emit('finished', null);
    else failed.value = true;
  }
});

const onVisibility = () => {
  if (document.visibilityState === 'hidden' && state.value && !paused.value) pause();
};
document.addEventListener('visibilitychange', onVisibility);
onBeforeUnmount(() => {
  // Leaving the screen mid-run keeps the answers given so far (ADR 0032).
  if (!props.within && state.value && state.value.phase !== 'complete') dispatch({ type: 'cancel', atMs: now() });
  alive = false;
  document.removeEventListener('visibilitychange', onVisibility);
  clearTimeout(rejectTimer);
  stop();
});
</script>

<template>
  <p v-if="failed" class="card" role="alert" data-testid="activity-unavailable">
    这个练习暂时不可用。 / This activity is not available right now.
  </p>
  <p v-else-if="!state" class="card muted" data-testid="writing-loading">加载中… / Loading…</p>
  <ActivityFrame
    v-else-if="item && concept"
    :current="within?.current ?? state.index + 1"
    :total="within?.total ?? state.order.length"
    :paused="paused"
    can-replay
    :can-hint="phase === 'recall' && !state.hints.includes('outline')"
    :can-pinyin="phase !== 'complete' && !state.pinyinShown"
    :can-skip="phase !== 'feedback'"
    @replay="replay"
    @hint="hint"
    @pinyin="dispatch({ type: 'hint', kind: 'pinyin', atMs: now() })"
    @skip="skip"
    @pause="pause"
    @resume="resume"
    @exit="exit"
  >
    <div class="writing" :data-phase="phase" :data-accepted="accepted" :data-concept="item.conceptId" :data-character="item.template.character" data-testid="writing-activity">
      <div class="writing__prompt" data-testid="writing-prompt">
        <span v-if="standalone" class="hanzi sample" lang="zh-Hans">{{ concept.hanzi }}</span>
        <ConceptVisual v-else turnable :concept="concept" />
        <button
          type="button"
          class="prompt__sound writing__sound"
          :class="{ 'prompt__sound--speaking': speaking }"
          aria-label="重播 / Replay sound"
          :disabled="paused"
          @click="replay"
        >
          <ActIcon :name="audioMissing ? 'mute' : 'sound'" :size="36" />
        </button>
        <p v-if="state.pinyinShown" v-spawn="0" class="prompt__fallback pinyin" lang="zh-Latn-pinyin" data-testid="writing-pinyin">{{ concept.pinyin }}</p>
        <span v-if="phase === 'observe'" class="selection__demo-badge" data-testid="writing-demo"><ActIcon name="play" /> <span lang="zh-Hans">示范</span></span>
      </div>

      <DrawingPad ref="pad" bare :pen-only="penOnly" :disabled="!writing" @stroke-end="onStroke">
        <svg viewBox="0 0 1024 1024" aria-hidden="true" class="writing__sheet">
          <g class="writing__grid">
            <path d="M512 0V1024M0 512H1024" />
            <path d="M0 0L1024 1024M1024 0L0 1024" class="writing__grid-diagonal" />
          </g>
          <g :transform="GLYPH_TRANSFORM">
            <template v-if="phase === 'observe'">
              <defs>
                <mask v-for="(s, i) in strokes" :id="`${id}-m${i}`" :key="`${animation}-${i}`" maskUnits="userSpaceOnUse">
                  <polyline
                    :points="sourceLine(s.median)"
                    pathLength="1"
                    class="writing__sweep"
                    :style="{ animationDelay: `${i * (STROKE_SECONDS + 0.15)}s`, animationDuration: `${STROKE_SECONDS}s` }"
                  />
                </mask>
              </defs>
              <path v-for="(s, i) in strokes" :key="`g${i}`" :d="s.outline" class="writing__ghost" />
              <path v-for="(s, i) in strokes" :key="`a${animation}-${i}`" :d="s.outline" class="writing__ink" :mask="`url(#${id}-m${i})`" data-testid="writing-animated" />
            </template>
            <template v-else>
              <template v-if="ghost">
                <path v-for="(s, i) in strokes" :key="`g${i}`" :d="s.outline" class="writing__ghost" data-testid="writing-ghost" />
              </template>
              <path v-for="(s, i) in strokes.slice(0, accepted)" :key="`k${i}`" :d="s.outline" class="writing__ink" />
            </template>
          </g>
          <g v-if="guide" class="writing__guide" data-testid="writing-guide">
            <polyline :points="guide.line" />
            <circle :cx="guide.start[0]" :cy="guide.start[1]" r="34" />
          </g>
          <polyline v-if="rejected" :points="rejected" class="writing__rejected" data-testid="writing-rejected" />
        </svg>
      </DrawingPad>

      <div v-if="phase === 'observe'" class="selection__next">
        <button type="button" class="icon-button icon-button--wide" data-testid="writing-watch-again" aria-label="再看一次 / Watch again" @click="animation++">
          <ActIcon name="again" :size="28" />
        </button>
        <button type="button" class="primary icon-button icon-button--wide" data-testid="writing-start" aria-label="开始写 / Start writing" @click="dispatch({ type: 'watched', atMs: now() })">
          <ActIcon name="play" :size="28" />
        </button>
      </div>
      <div v-else-if="phase === 'feedback'" class="selection__feedback" data-testid="writing-feedback">
        <span class="selection__ok"><ActIcon name="check" :size="40" /></span>
        <button type="button" class="primary icon-button icon-button--wide" data-testid="writing-continue" aria-label="继续 / Continue" @click="dispatch({ type: 'continue', atMs: now() })">
          <ActIcon name="next" :size="28" />
        </button>
      </div>
      <div v-else class="writing__tools">
        <button type="button" class="icon-button" data-testid="writing-undo" aria-label="撤销 / Undo" :disabled="!writing || state.accepted === 0" @click="dispatch({ type: 'undo', atMs: now() })">
          <ActIcon name="undo" />
        </button>
        <button type="button" class="icon-button" data-testid="writing-clear" aria-label="清除 / Clear" :disabled="!writing || state.accepted === 0" @click="dispatch({ type: 'clear', atMs: now() })">
          <ActIcon name="clear" />
        </button>
      </div>
    </div>
  </ActivityFrame>
</template>

<style scoped>
.sample { font-size: 4rem; }
.writing {
  display: grid;
  gap: 16px;
  justify-items: center;
}

.writing__prompt {
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 96px;
}

.writing__sound {
  flex: none;
  width: 72px;
  height: 72px;
}

/* A row fits its content, so an object needs its own width here. */
.writing__prompt :deep(.visual--turnable) {
  flex: none;
  width: 132px;
}

.writing :deep(.pad) {
  width: min(100%, 420px);
}

/* The sheet is light in every theme, so these colours are fixed. */
.writing__grid {
  fill: none;
  stroke: rgba(84, 121, 94, 0.35);
  stroke-width: 4;
  stroke-dasharray: 18 18;
}

.writing__grid-diagonal {
  stroke-dasharray: 8 20;
}

.writing__ghost {
  fill: rgba(34, 58, 48, 0.14);
}

.writing__ink {
  fill: #223a30;
}

.writing__sweep {
  fill: none;
  stroke: #fff;
  stroke-width: 150;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1 1;
  stroke-dashoffset: 0;
  animation-name: writing-sweep;
  animation-timing-function: ease-in-out;
  animation-fill-mode: backwards;
}

@keyframes writing-sweep {
  from {
    stroke-dashoffset: 1;
  }
}

.writing__guide {
  fill: none;
  stroke: #b2541f;
  stroke-width: 14;
  stroke-linecap: round;
  stroke-dasharray: 2 26;
}

.writing__guide circle {
  fill: rgba(178, 84, 31, 0.85);
  stroke: none;
}

.writing__rejected {
  fill: none;
  stroke: #b3261e;
  stroke-width: 22;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.85;
}

.writing__tools {
  display: flex;
  gap: 12px;
}
</style>
