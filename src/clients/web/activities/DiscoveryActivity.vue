<script setup lang="ts">
// Object Discovery in 2D: each new concept is shown with its referent,
// written form and Mandarin audio. Hearing and seeing an item marks it
// inspected (introduction, not mastery); moving on needs the item shown.
// Words with an original model can be turned and zoomed (ADR 0021).
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { contentRegistry } from '../../../app/lesson-runs.js';
import type { ActivityResult } from '../../../core/activities/contract.js';
import { reduceDiscovery, startDiscovery, type DiscoveryAction, type DiscoveryConfig } from '../../../core/activities/discovery.js';
import { useWeb } from '../context.js';
import ActIcon from './ActIcon.vue';
import ActivityFrame from './ActivityFrame.vue';
import ObjectStage from '../viewer/ObjectStage.vue';
import ConceptVisual from './ConceptVisual.vue';

const props = defineProps<{ config: DiscoveryConfig }>();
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
const model = computed(() => (flat.value ? undefined : concept.value.model));
const last = computed(() => state.value.index === state.value.config.conceptIds.length - 1);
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
  () => `${state.value.index}:${paused.value}`,
  () => (paused.value ? stop() : void present()),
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
  <ActivityFrame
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
      <ObjectStage v-if="model" :model="model" :paused="paused" @tap="replay" @failed="flat = true">
        <ConceptVisual size="stage" :concept="concept" />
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
        <span class="discovery__hanzi hanzi" lang="zh-Hans" data-testid="discovery-hanzi">{{ concept.hanzi }}</span>
        <span v-if="concept.variants" class="discovery__variants hanzi" lang="zh-Hans" data-testid="discovery-variants">{{ concept.variants.join(' ') }}</span>
        <span v-if="showPinyin || audioMissing" class="pinyin" lang="zh-Latn-pinyin" data-testid="discovery-pinyin">{{ concept.pinyin }}</span>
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
          :aria-label="last ? '完成 / Done' : '下一个 / Next'"
          :disabled="!inspected || paused"
          @click="dispatch({ type: 'next', atMs: now() })"
        >
          <ActIcon :name="last ? 'check' : 'next'" :size="28" />
        </button>
      </div>
    </div>
  </ActivityFrame>
</template>
