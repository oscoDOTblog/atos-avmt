<script setup lang="ts">
// Object Discovery in 2D: each new concept is shown with its referent,
// written form and Mandarin audio. Hearing and seeing an item marks it
// inspected (introduction, not mastery); moving on needs the item shown.
// A word with a writable character is traced right after it (ADR 0022).
// Words with an original model can be turned and zoomed (ADR 0021).
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { contentRegistry, planTrace, type WritingPlan } from '../../../app/lesson-runs.js';
import type { ActivityResult } from '../../../core/activities/contract.js';
import { reduceDiscovery, startDiscovery, type DiscoveryAction, type DiscoveryConfig } from '../../../core/activities/discovery.js';
import { MOTIONS, motionPath } from '../../../content/data/motion.js';
import { toneLabel } from '../../../shared/ui/tone-contour.js';
import { useWeb } from '../context.js';
import { vSpawn } from '../text-spawn.js';
import ActIcon from './ActIcon.vue';
import ActivityFrame from './ActivityFrame.vue';
import ObjectStage from '../viewer/ObjectStage.vue';
import ConceptVisual from './ConceptVisual.vue';
import ToneShape from './ToneShape.vue';
import WritingActivity from './WritingActivity.vue';

const props = defineProps<{ config: DiscoveryConfig; traces?: WritingPlan['characters'] }>();
const emit = defineEmits<{ finished: [result: ActivityResult | null] }>();
const { prompts, assetUrl } = useWeb();

const now = () => performance.now();
const state = shallowRef(startDiscovery(props.config, now()));
const conceptId = computed(() => state.value.config.conceptIds[state.value.index]);
const concept = computed(() => contentRegistry.exercise(conceptId.value));
const inspected = computed(() => state.value.inspected.includes(conceptId.value));
const paused = computed(() => state.value.clock.paused);
/** Set once a model cannot be shown here: the rest of the run keeps to pictures. */
const flat = ref(false);
const failedMotion = ref('');
const motion = computed(() => failedMotion.value === conceptId.value ? undefined : MOTIONS[conceptId.value]);
const model = computed(() => {
  if (flat.value) return undefined;
  return motion.value ? '/' + motionPath(motion.value.key) : concept.value.model;
});
function fallback(): void {
  if (motion.value) failedMotion.value = conceptId.value;
  else flat.value = true;
}
/** The word's tones, when it is shown to teach them (ADR 0025). */
const tones = computed(() => (props.config.introduces.includes('tone') ? concept.value.tones : undefined));
const trace = computed(() => (state.value.tracing ? planTrace(props.config, props.traces ?? [], conceptId.value) : null));
/** The next button traces this word before moving on. */
const traceNext = computed(() => Boolean(props.config.traces?.includes(conceptId.value)) && !state.value.traced.includes(conceptId.value));
const last = computed(() => state.value.index === state.value.config.conceptIds.length - 1 && !traceNext.value);
/** Hidden until asked for, per item; free here because discovery is not scored (ADR 0007). */
const showPinyin = ref(false);
const speaking = ref(false);
const audioMissing = ref(false);
/** Counts presentations, so a demonstration starts again with its audio. */
const plays = ref(0);
let token = 0;

function dispatch(action: DiscoveryAction): void {
  state.value = reduceDiscovery(state.value, action);
  if (state.value.complete) {
    stop();
    emit('finished', state.value.result ?? null);
  }
}

function stop(): void {
  token++;
  speaking.value = false;
  prompts.stop();
}

/** Plays the item; it counts as shown once the audio attempt is over. */
async function present(): Promise<void> {
  if (paused.value) return;
  const mine = ++token;
  plays.value++;
  const c = concept.value;
  speaking.value = true;
  const outcome = await prompts.say({ url: c.audio ? assetUrl(c.audio) : undefined, text: c.spokenText ?? c.hanzi });
  if (mine !== token) return;
  speaking.value = false;
  audioMissing.value = outcome === 'unavailable';
  dispatch({ type: 'inspect', atMs: now() });
}

watch(
  () => state.value.index,
  () => (showPinyin.value = false),
);
watch(
  () => `${state.value.index}:${paused.value}:${state.value.tracing}`,
  () => (paused.value || state.value.tracing ? stop() : void present()),
  // After the finished trace has left the page, so its clean-up does not stop the next word.
  { flush: 'post' },
);
onMounted(() => void present());

function replay(): void {
  dispatch({ type: 'replay', atMs: now() });
  void present();
}

const onVisibility = () => {
  if (document.visibilityState === 'hidden' && !paused.value) dispatch({ type: 'pause', atMs: now() });
};
document.addEventListener('visibilitychange', onVisibility);
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibility);
  stop();
});
</script>

<template>
  <WritingActivity
    v-if="trace"
    :key="conceptId"
    :plan="trace"
    :within="{ current: state.index + 1, total: config.conceptIds.length }"
    @finished="(result) => dispatch({ type: 'traced', result, atMs: now() })"
  />
  <ActivityFrame
    v-else
    :current="state.index + 1"
    :total="config.conceptIds.length"
    :paused="paused"
    :can-replay="true"
    :can-pinyin="!showPinyin"
    @pinyin="showPinyin = true"
    @replay="replay"
    @pause="dispatch({ type: 'pause', atMs: now() })"
    @resume="dispatch({ type: 'resume', atMs: now() })"
    @exit="stop(); dispatch({ type: 'cancel', atMs: now() })"
  >
    <div class="discovery" :data-concept="conceptId" data-testid="discovery-activity" :data-inspected="inspected">
      <ObjectStage
        v-if="model" :key="model" :model="model" :motion-azimuth="motion?.azimuth"
        :play="plays" :paused="paused" @tap="replay" @failed="fallback">
        <ConceptVisual v-if="!concept.demonstration" size="stage" :concept="concept" />
      </ObjectStage>
      <button
        type="button"
        class="discovery__card"
        :class="{ 'discovery__card--speaking': speaking }"
        aria-label="再听一遍 / Hear it again"
        :disabled="paused"
        @click="replay"
      >
        <ConceptVisual v-if="!model" size="stage" :concept="concept" :play="plays" :paused="paused" />
        <span v-spawn="0" class="discovery__hanzi hanzi" lang="zh-Hans" data-testid="discovery-hanzi"><span v-for="line in concept.lines ?? [concept.hanzi]" :key="line" class="option__line">{{ line }}</span></span>
        <span v-if="concept.variants" v-spawn="1" class="discovery__variants hanzi" lang="zh-Hans" data-testid="discovery-variants">{{ concept.variants.join(' ') }}</span>
        <span v-if="tones" class="discovery__tones" role="img" :aria-label="toneLabel(tones)" data-testid="discovery-tones"><ToneShape :tones="tones" /></span>
        <span v-if="showPinyin || audioMissing" v-spawn="0" class="pinyin" lang="zh-Latn-pinyin" data-testid="discovery-pinyin">{{ concept.pinyin }}</span>
        <span class="discovery__sound"><ActIcon :name="audioMissing ? 'mute' : 'sound'" :size="28" /></span>
      </button>
      <div class="discovery__nav">
        <button
          type="button"
          class="icon-button icon-button--wide"
          data-testid="discovery-previous"
          aria-label="上一个 / Previous"
          :disabled="state.index === 0 || paused"
          @click="dispatch({ type: 'previous', atMs: now() })"
        >
          <ActIcon name="previous" :size="28" />
        </button>
        <button
          type="button"
          class="primary icon-button icon-button--wide"
          data-testid="discovery-next"
          :aria-label="traceNext ? '写一写 / Write it' : last ? '完成 / Done' : '下一个 / Next'"
          :disabled="!inspected || paused"
          @click="dispatch({ type: 'next', atMs: now() })"
        >
          <ActIcon :name="traceNext ? 'write' : last ? 'check' : 'next'" :size="28" />
        </button>
      </div>
    </div>
  </ActivityFrame>
</template>
