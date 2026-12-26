<script setup lang="ts">
// Memory Chamber and Number Order in 2D (ADR 0012). Rules, layouts and
// evidence come from the shared memory-grid reducer; this component shows
// the grid, runs the study timer (pausable; the learner may hide the layout
// sooner) and the peek, and plays the item's sound.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { conceptFacts, contentRegistry } from '../../../app/lesson-runs.js';
import type { ActivityResult } from '../../../core/activities/contract.js';
import {
  cellOf,
  missingCell,
  currentRound,
  currentTarget,
  MEMORY_GRID_RULES,
  PEEK_MS,
  reduceMemoryGrid,
  startMemoryGrid,
  type MemoryGridAction,
  type MemoryGridConfig,
  type MemoryGridState,
} from '../../../core/activities/memory-grid.js';
import { useWeb } from '../context.js';
import { vSpawn } from '../text-spawn.js';
import ActIcon from './ActIcon.vue';
import ActivityFrame from './ActivityFrame.vue';
import ConceptVisual from './ConceptVisual.vue';

const props = defineProps<{ config: MemoryGridConfig }>();
const emit = defineEmits<{ finished: [result: ActivityResult | null] }>();
const { prompts, audio, assetUrl, capabilities } = useWeb();

/** Number Order's demonstration steps through the numbers in order. */
const DEMO_STEP_MS = 900;

const now = () => performance.now();
const started = startMemoryGrid(props.config, conceptFacts(), now());
const state = shallowRef<MemoryGridState | null>(started.ok ? started.state : null);
const phase = computed(() => state.value?.phase);
const paused = computed(() => Boolean(state.value?.clock.paused));
const round = computed(() => (state.value ? currentRound(state.value) : undefined));
const target = computed(() => (state.value ? currentTarget(state.value) : undefined));
const missing = props.config.activityId === 'whats-missing';
const spoken = props.config.activityId === 'memory-chamber';
const ordering = props.config.activityId === 'number-order';
const studyMs = MEMORY_GRID_RULES[props.config.activityId].studyMs;
const perRound = computed(() => round.value?.targets.length ?? 0);
const total = computed(() => (state.value ? state.value.rounds.length * perRound.value : 0));
const current = computed(() => {
  const s = state.value;
  if (!s || s.phase === 'demo') return 0;
  return s.round * perRound.value + Math.min(s.step + 1, perRound.value);
});

const peeking = ref(false);
const demoIndex = ref(0);
const studyLeft = ref(studyMs);
const continueButton = ref<HTMLButtonElement | null>(null);
let studyTimer: ReturnType<typeof setTimeout> | undefined;
let studyStartedAt = 0;
let peekTimer: ReturnType<typeof setTimeout> | undefined;
let demoTimer: ReturnType<typeof setInterval> | undefined;
let promptToken = 0;

const concept = (id: string) => contentRegistry.exercise(id);
/** Keyboard activation sends a click with detail 0. */
const inputKind = (event: MouseEvent) =>
  event.detail === 0 ? 'keyboard' : capabilities.penSeen ? 'pen' : capabilities.touch && !capabilities.finePointer ? 'touch' : 'mouse';

function dispatch(action: MemoryGridAction): void {
  if (!state.value) return;
  state.value = reduceMemoryGrid(state.value, action);
  if (state.value.phase === 'complete') {
    stopAll();
    emit('finished', state.value.result ?? null);
  }
}

async function speak(conceptId: string): Promise<void> {
  const token = ++promptToken;
  const c = concept(conceptId);
  await prompts.say({ url: c.audio ? assetUrl(c.audio) : undefined, text: c.spokenText ?? c.hanzi });
  if (token !== promptToken) return;
}

function stopPrompt(): void {
  promptToken++;
  prompts.stop();
}

// ---- timers -------------------------------------------------------------------

function stopStudyTimer(): void {
  if (studyTimer === undefined) return;
  clearTimeout(studyTimer);
  studyTimer = undefined;
  studyLeft.value = Math.max(0, studyLeft.value - (now() - studyStartedAt));
}

function runStudyTimer(): void {
  stopStudyTimer();
  studyStartedAt = now();
  studyTimer = setTimeout(() => {
    studyTimer = undefined;
    dispatch({ type: 'hide', atMs: now() });
  }, studyLeft.value);
}

function stopPeek(): void {
  clearTimeout(peekTimer);
  peeking.value = false;
}

function stopDemo(): void {
  clearInterval(demoTimer);
  demoTimer = undefined;
}

function stopAll(): void {
  stopStudyTimer();
  stopPeek();
  stopDemo();
  stopPrompt();
}

watch(
  () => `${phase.value}:${state.value?.round}:${paused.value}`,
  (key, previous) => {
    const s = state.value;
    if (!s) return;
    if (paused.value) {
      stopStudyTimer();
      stopPeek();
      stopPrompt();
      return;
    }
    const [prevPhase, prevRound] = (previous ?? '').split(':');
    if (s.phase === 'study') {
      if (prevPhase !== 'study' || prevRound !== String(s.round)) studyLeft.value = studyMs;
      runStudyTimer();
    } else {
      stopStudyTimer();
    }
    if (s.phase === 'demo' && ordering && !demoTimer) {
      demoTimer = setInterval(() => {
        demoIndex.value = (demoIndex.value + 1) % perRound.value;
      }, DEMO_STEP_MS);
    } else if (s.phase !== 'demo') {
      stopDemo();
    }
    if (s.phase === 'feedback' && prevPhase !== 'feedback') {
      audio.play(assetUrl('audio/chime.mp3'), 'effect').catch(() => undefined);
      void nextTick(() => continueButton.value?.focus());
    }
    void key;
  },
  { immediate: true },
);

// Memory Chamber names each item when it is asked for (Number Order asks by rule).
watch(
  () => (phase.value === 'recall' || phase.value === 'demo' ? `${state.value?.round}:${state.value?.step}:${phase.value}` : ''),
  (key) => {
    if (key && spoken && target.value && !paused.value) void speak(target.value);
  },
);

onMounted(() => {
  if (!state.value) emit('finished', null);
});

// ---- actions ------------------------------------------------------------------

function pick(cell: number, event: MouseEvent): void {
  const s = state.value;
  if (!s || paused.value || s.phase !== 'recall') return;
  const asked = currentTarget(s);
  dispatch({ type: 'select', cell, inputKind: inputKind(event), atMs: now() });
  const after = state.value;
  if (!after || after === s || !asked) return;
  stopPeek();
  // After a miss, name the item while its place is shown (the next item is named when asked).
  if (after.phase !== 'correction') return;
  void speak(asked);
  void nextTick(() => continueButton.value?.focus());
}

function peek(): void {
  const s = state.value;
  if (!s || s.phase !== 'recall' || peeking.value) return;
  dispatch({ type: 'hint', kind: 'peek', atMs: now() });
  if (state.value === s) return;
  peeking.value = true;
  peekTimer = setTimeout(() => (peeking.value = false), PEEK_MS);
}

function replay(): void {
  if (target.value && spoken) void speak(target.value);
}
function skip(): void {
  stopPeek();
  stopPrompt();
  dispatch({ type: 'skip', atMs: now() });
}
function pause(): void {
  dispatch({ type: 'pause', atMs: now() });
}
function resume(): void {
  dispatch({ type: 'resume', atMs: now() });
}
function exit(): void {
  stopAll();
  dispatch({ type: 'cancel', atMs: now() });
}

const onVisibility = () => {
  if (document.visibilityState === 'hidden' && state.value && !paused.value) pause();
};
document.addEventListener('visibilitychange', onVisibility);
onBeforeUnmount(() => {
  // Leaving the screen mid-run keeps the answers given so far (ADR 0032).
  if (state.value && state.value.phase !== 'complete') dispatch({ type: 'cancel', atMs: now() });
  document.removeEventListener('visibilitychange', onVisibility);
  stopAll();
});

// ---- view ---------------------------------------------------------------------

const faceUp = computed(() => phase.value === 'study' || phase.value === 'demo' || phase.value === 'feedback' || peeking.value);

/** The cell the demonstration points at. */
const demoCell = computed(() => {
  const s = state.value;
  if (!s || s.phase !== 'demo') return -1;
  const targets = currentRound(s).targets;
  return cellOf(s, targets[ordering ? demoIndex.value % targets.length : 0]);
});

function cellState(cell: number) {
  const s = state.value;
  const r = round.value;
  if (!s || !r) return {};
  const id = r.cells[cell];
  const found = s.found.includes(cell);
  const correcting = s.phase === 'correction' && target.value !== undefined && cellOf(s, target.value) === cell;
  return {
    'cell--empty': id === null,
    'cell--up': id !== null && (faceUp.value || found || correcting),
    'option--correct': correcting || (found && s.phase !== 'feedback'),
    'option--wrong': s.phase === 'correction' && s.wrongCell === cell,
    'option--demo': demoCell.value === cell,
  };
}

/** Number Order: the numbers found so far, then a place for the next one. */
const sequence = computed(() => {
  const s = state.value;
  const r = round.value;
  if (!s || !r || !ordering) return [];
  return r.targets.map((id, i) => {
    const shown = s.phase === 'demo' ? i <= demoIndex.value : s.phase === 'feedback' || s.found.includes(cellOf(s, id));
    return { id, shown, next: (s.phase === 'recall' || s.phase === 'correction') && i === s.step };
  });
});

const board = computed(() => {
  const s = state.value;
  if (!s || !missing) return [];
  return currentRound(s).cells.map((_, index) => missingCell(s, index, peeking.value));
});

const live = computed(() => !paused.value && phase.value === 'recall');
</script>

<template>
  <p v-if="!state" class="card" role="alert" data-testid="activity-unavailable">
    这个练习暂时不可用。 / This activity is not available right now.
  </p>
  <ActivityFrame
    v-else-if="round"
    :current="current"
    :total="total"
    :paused="paused"
    :can-replay="spoken && (phase === 'recall' || phase === 'correction' || phase === 'demo')"
    :can-hint="phase === 'recall' && !peeking && state.hints.length === 0"
    :can-skip="phase === 'recall'"
    @replay="replay"
    @hint="peek"
    @skip="skip"
    @pause="pause"
    @resume="resume"
    @exit="exit"
  >
    <div class="memory" :data-phase="phase" :data-activity="config.activityId" :data-round="state.round + 1" :data-target="phase === 'recall' || phase === 'correction' ? target : undefined" :data-found="state.found.length" :data-peek="peeking || undefined" data-testid="memory-activity">
      <div v-if="phase === 'demo'" class="selection__demo-badge" data-testid="activity-demo">
        <ActIcon name="play" /> <span class="zh" lang="zh-Hans">示范</span>
      </div>

      <div class="memory__prompt" data-testid="memory-prompt">
        <template v-if="ordering">
          <ol class="memory__sequence" data-testid="memory-sequence">
            <li v-for="item in sequence" :key="item.id" :class="{ 'memory__slot--next': item.next }" lang="zh-Hans">
              <span v-if="item.shown" v-spawn="0">{{ concept(item.id).hanzi }}</span>
            </li>
          </ol>
        </template>
        <span v-else-if="missing && phase === 'recall'" class="zh" lang="zh-Hans">少了什么？</span>
        <ConceptVisual v-else-if="!missing && target && phase !== 'study'" size="stage" turnable :concept="concept(target)" />
        <div v-if="phase === 'study'" class="memory__timer" data-testid="memory-timer">
          <span :key="`${state.round}`" class="memory__timer-bar" :style="{ animationDuration: `${studyLeft}ms`, animationPlayState: paused ? 'paused' : 'running' }" />
        </div>
      </div>

      <div v-if="missing" class="memory__grid" :style="{ gridTemplateColumns: `repeat(${round.columns}, minmax(0, 1fr))` }" data-testid="missing-grid">
        <template v-for="(item, index) in board" :key="`${state.round}-${index}`">
          <button
            v-if="item?.choice && item.id" type="button" class="option memory__cell cell--up"
            :class="{ 'option--correct': state.found.includes(index) || (phase === 'correction' && item.id === target), 'option--wrong': state.wrongCell === index }"
            :data-concept="item.id" data-testid="missing-option" :aria-label="`选择 ${index - (round.choicesFrom ?? 0) + 1}`"
            :aria-disabled="!item.live || undefined" @click="pick(index, $event)">
            <ConceptVisual turnable :concept="concept(item.id)" />
            <span v-if="state.wrongCell === index" class="option__mark option__mark--no"><ActIcon name="cross" /></span>
          </button>
          <div v-else class="missing-picture" :class="{ gap: item?.gap }" :data-concept="item?.id ?? undefined" data-testid="missing-study">
            <ConceptVisual v-if="item?.id" turnable :concept="concept(item.id)" />
            <span v-if="item?.gap">?</span>
          </div>
        </template>
      </div>
      <div v-else class="memory__grid" :style="{ gridTemplateColumns: `repeat(${round.columns}, minmax(0, 1fr))` }" data-testid="memory-grid">
        <button
          v-for="(id, cell) in round.cells"
          :key="`${state.round}-${cell}`"
          type="button"
          class="option memory__cell"
          :class="cellState(cell)"
          :data-cell="cell"
          :data-concept="id ?? undefined"
          data-testid="memory-cell"
          :aria-label="`位置 ${cell + 1} / Place ${cell + 1}`"
          :aria-disabled="!live || undefined"
          @click="pick(cell, $event)"
        >
          <template v-if="id && cellState(cell)['cell--up']">
            <span v-if="ordering" class="option__hanzi" lang="zh-Hans">{{ concept(id).hanzi }}</span>
            <ConceptVisual v-else turnable :concept="concept(id)" />
          </template>
          <span v-if="cellState(cell)['option--wrong']" class="option__mark option__mark--no"><ActIcon name="cross" /></span>
          <span v-if="cellState(cell)['option--demo']" class="option__pointer" />
        </button>
      </div>

      <div v-if="phase === 'demo'" class="selection__next">
        <button type="button" class="primary icon-button icon-button--wide" data-testid="activity-start" aria-label="开始 / Start" @click="dispatch({ type: 'start', atMs: now() })">
          <ActIcon name="play" :size="28" />
        </button>
      </div>
      <div v-else-if="phase === 'study'" class="selection__next">
        <button type="button" class="icon-button icon-button--wide" data-testid="memory-ready" aria-label="记好了 / Ready" :disabled="paused" @click="dispatch({ type: 'hide', atMs: now() })">
          <ActIcon name="next" :size="28" />
        </button>
      </div>
      <div v-else-if="phase === 'feedback' || phase === 'correction'" class="selection__feedback" data-testid="activity-feedback">
        <span v-if="phase === 'feedback'" class="selection__ok"><ActIcon name="check" :size="40" /></span>
        <button ref="continueButton" type="button" class="primary icon-button icon-button--wide" data-testid="activity-continue" aria-label="继续 / Continue" @click="dispatch({ type: 'continue', atMs: now() })">
          <ActIcon name="next" :size="28" />
        </button>
      </div>
    </div>
  </ActivityFrame>
</template>

<style scoped>
.memory {
  display: grid;
  gap: 20px;
  justify-items: center;
}

.memory__prompt {
  min-height: 132px;
  display: grid;
  place-items: center;
  gap: 12px;
}

.memory__sequence {
  display: flex;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.memory__sequence li {
  width: 64px;
  height: 64px;
  display: grid;
  place-items: center;
  border: 2px solid var(--line, currentColor);
  border-radius: 12px;
  font-size: 2rem;
}

.memory__sequence li.memory__slot--next {
  border-style: dashed;
  border-color: var(--gold);
}

.memory__timer {
  width: min(320px, 80vw);
  height: 10px;
  border-radius: 999px;
  background: var(--bg);
  overflow: hidden;
}

.memory__timer-bar {
  display: block;
  height: 100%;
  background: var(--accent-fill);
  transform-origin: left;
  animation-name: memory-timer;
  animation-timing-function: linear;
  animation-fill-mode: forwards;
}

@keyframes memory-timer {
  from {
    transform: scaleX(1);
  }
  to {
    transform: scaleX(0);
  }
}

.memory__grid {
  width: 100%;
  max-width: 480px;
  display: grid;
  gap: 12px;
}

.missing-picture { display: grid; place-items: center; min-height: 104px; }
.missing-picture.gap { border: 2px dashed var(--gold); border-radius: 12px; font-size: 2rem; }

button.memory__cell {
  min-height: 104px;
}

/* Face down: a plain tile, the same for full and empty cells. */
button.memory__cell:not(.cell--up) {
  background: var(--accent-fill);
  opacity: 0.85;
}

/* A missed place stays hidden but is clearly marked. */
button.memory__cell.option--wrong:not(.cell--up) {
  background: var(--bg);
  opacity: 1;
  box-shadow: inset 0 0 0 3px var(--error);
}

button.memory__cell.cell--empty.cell--up,
.memory[data-phase='study'] button.memory__cell.cell--empty,
.memory[data-phase='demo'] button.memory__cell.cell--empty,
.memory[data-phase='feedback'] button.memory__cell.cell--empty,
.memory[data-peek] button.memory__cell.cell--empty {
  background: var(--bg);
  opacity: 0.5;
}
</style>
