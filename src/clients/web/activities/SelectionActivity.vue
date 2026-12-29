<script setup lang="ts">
// Sound Hunt, Character Smash, Number Rush, Tone Master, Color Conflict and Quick Reply in 2D. All rules, question
// order and evidence come from the shared core reducer; this component only
// presents state, plays prompts and turns taps/keys into semantic actions.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { conceptFacts, contentRegistry } from '../../../app/lesson-runs.js';
import type { ActivityResult } from '../../../core/activities/contract.js';
import {
  answerToSay,
  currentQuestion,
  reduceSelection,
  startSelection,
  type SelectionAction,
  type SelectionConfig,
  type SelectionState,
} from '../../../core/activities/selection.js';
import { optionTones } from '../../../core/activities/tones.js';
import { toneLabel } from '../../../shared/ui/tone-contour.js';
import { useWeb } from '../context.js';
import { vSpawn } from '../text-spawn.js';
import ActIcon from './ActIcon.vue';
import ActivityFrame from './ActivityFrame.vue';
import ColorPrompt from './ColorPrompt.vue';
import ConceptVisual from './ConceptVisual.vue';
import ToneShape from './ToneShape.vue';

const props = defineProps<{ config: SelectionConfig }>();
const emit = defineEmits<{ finished: [result: ActivityResult | null] }>();
const { prompts, audio, assetUrl, capabilities } = useWeb();

const now = () => performance.now();
const started = startSelection(props.config, conceptFacts(), now());
const state = shallowRef<SelectionState | null>(started.ok ? started.state : null);
const question = computed(() => (state.value ? currentQuestion(state.value) : undefined));
const phase = computed(() => state.value?.phase);
const paused = computed(() => Boolean(state.value?.clock.paused));
/** Pinyin stays hidden until the learner asks for it (ADR 0007). */
const showPinyin = computed(() => Boolean(state.value?.pinyinShown));
const speaking = ref(false);
const promptMissing = ref(false);
const continueButton = ref<HTMLButtonElement | null>(null);
let promptToken = 0;

const concept = (id: string) => contentRegistry.exercise(id);
const optionLabel = (id: string, index: number) => {
  const tones = optionTones(id);
  if (tones) return toneLabel(tones);
  return question.value?.optionKind === 'picture' ? `选项 ${index + 1} / Option ${index + 1}` : undefined;
};
/** Keyboard activation sends a click with detail 0. */
const inputKind = (event: MouseEvent) =>
  event.detail === 0 ? 'keyboard' : capabilities.penSeen ? 'pen' : capabilities.touch && !capabilities.finePointer ? 'touch' : 'mouse';

function dispatch(action: SelectionAction): void {
  if (!state.value) return;
  state.value = reduceSelection(state.value, action);
  if (state.value.phase === 'complete') {
    prompts.stop();
    emit('finished', state.value.result ?? null);
  }
}

/** Speaks a concept; resolves with whether the audio was unavailable. */
async function speak(conceptId: string): Promise<boolean | null> {
  const token = ++promptToken;
  const c = concept(conceptId);
  speaking.value = true;
  const outcome = await prompts.say({ url: c.audio ? assetUrl(c.audio) : undefined, text: c.spokenText ?? c.hanzi });
  if (token !== promptToken) return null;
  speaking.value = false;
  return outcome === 'unavailable';
}

async function present(): Promise<void> {
  const q = question.value;
  if (!q || !state.value || paused.value) return;
  promptMissing.value = false;
  if (q.prompt.kind !== 'audio') {
    if (phase.value === 'presenting') dispatch({ type: 'prompt-ready', atMs: now() });
    return;
  }
  const missing = await speak(q.prompt.conceptId);
  if (missing === null) return;
  promptMissing.value = missing;
  if (phase.value === 'presenting' && !paused.value) dispatch({ type: 'prompt-ready', atMs: now(), degraded: missing });
}

function stopPrompt(): void {
  promptToken++;
  speaking.value = false;
  prompts.stop();
}

// Present each new question (and the demo) once, and again after a resume.
watch(
  () => `${phase.value}:${state.value?.index}:${paused.value}`,
  (key, previous) => {
    if (paused.value) return stopPrompt();
    if (phase.value === 'presenting' || (phase.value === 'demo' && key !== previous)) void present();
  },
);
onMounted(() => void present());

// Replaying never reveals an answer: prompts that are looked at only get
// sound once the question is resolved or being corrected.
const canReplay = computed(
  () => question.value?.prompt.kind === 'audio' || phase.value === 'correction' || phase.value === 'feedback',
);

function replay(): void {
  const q = question.value;
  if (!q || !canReplay.value) return;
  dispatch({ type: 'replay', atMs: now() });
  if (phase.value === 'presenting') void present();
  else void speak(q.targetConceptId);
}

async function select(conceptId: string, event: MouseEvent): Promise<void> {
  if (!optionsLive.value) return;
  const before = phase.value;
  dispatch({ type: 'select', conceptId, inputKind: inputKind(event), atMs: now() });
  const q = question.value;
  if (!q || phase.value === before) return;
  if (phase.value === 'feedback') {
    audio.play(assetUrl('audio/chime.mp3'), 'effect').catch(() => undefined);
  }
  // Right or wrong, the answer is named and Next is ready (ADR 0023).
  void speak(answerToSay(q));
  await nextTick();
  continueButton.value?.focus();
}

function skip(): void {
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
  stopPrompt();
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
  stopPrompt();
});

const optionState = (id: string) => {
  const s = state.value;
  const q = question.value;
  if (!s || !q) return {};
  const target = id === q.answer;
  return {
    'option--hidden': s.hiddenOptions.includes(id),
    'option--wrong': s.wrongOptions.includes(id),
    'option--correct': target && (s.phase === 'feedback' || s.phase === 'correction'),
    'option--demo': target && s.phase === 'demo',
  };
};
const optionsLive = computed(() => phase.value === 'answering');
</script>

<template>
  <p v-if="!state" class="card" role="alert" data-testid="activity-unavailable">
    这个练习暂时不可用。 / This activity is not available right now.
  </p>
  <ActivityFrame
    v-else-if="question"
    :current="phase === 'demo' ? 0 : state.index + 1"
    :total="state.questions.length"
    :paused="paused"
    :can-replay="canReplay"
    :can-pinyin="!state.pinyinShown"
    :can-hint="phase === 'answering' && !state.hints.includes('visual') && question.options.length > 2"
    :can-skip="phase === 'presenting' || phase === 'answering'"
    @replay="replay"
    @pinyin="dispatch({ type: 'hint', kind: 'pinyin', atMs: now() })"
    @hint="dispatch({ type: 'hint', kind: 'visual', atMs: now() })"
    @skip="skip"
    @pause="pause"
    @resume="resume"
    @exit="exit"
  >
    <div class="selection" :data-phase="phase" :data-activity="config.activityId" data-testid="selection-activity">
      <div v-if="phase === 'demo'" class="selection__demo-badge" data-testid="activity-demo">
        <ActIcon name="play" /> <span class="zh" lang="zh-Hans">示范</span>
      </div>

      <div class="prompt" :class="{ 'prompt--person': question.prompt.person }" :data-kind="question.prompt.kind" :data-concept="question.prompt.conceptId" :data-person="question.prompt.person" data-testid="activity-prompt">
        <!-- Quick Reply: the person who is asked. -->
        <ConceptVisual v-if="question.prompt.person" :key="question.id" size="stage" turnable :concept="concept(question.prompt.person)" />
        <button
          v-if="question.prompt.kind === 'audio'"
          type="button"
          class="prompt__sound"
          :class="{ 'prompt__sound--speaking': speaking }"
          aria-label="重播 / Replay sound"
          :disabled="paused"
          @click="replay"
        >
          <ActIcon :name="promptMissing ? 'mute' : 'sound'" :size="56" />
        </button>
        <p v-if="question.prompt.kind === 'audio' && (promptMissing || showPinyin)" v-spawn="0" class="prompt__fallback pinyin" lang="zh-Latn-pinyin" data-testid="prompt-fallback">
          {{ concept(question.prompt.conceptId).pinyin }}
        </p>
        <ColorPrompt v-else-if="question.rule" :question="question" :pinyin="showPinyin" />
        <ConceptVisual
          v-else-if="question.prompt.kind !== 'audio'"
          size="stage"
          turnable
          :concept="concept(question.prompt.conceptId)"
          :quantity="question.prompt.quantity"
        />
      </div>

      <div class="options" :class="`options--${question.optionKind}`" :data-count="question.options.length">
        <button
          v-for="(id, i) in question.options"
          :key="`${question.id}-${id}`"
          type="button"
          class="option"
          :class="optionState(id)"
          :data-concept="id"
          data-testid="activity-option"
          :aria-label="optionLabel(id, i)"
          :aria-disabled="!optionsLive || undefined"
          :disabled="state.hiddenOptions.includes(id)"
          @click="select(id, $event)"
        >
          <ConceptVisual v-if="question.optionKind === 'picture'" turnable :concept="concept(id)" />
          <ConceptVisual v-if="question.optionKind === 'reply' && question.prompt.person" turnable :concept="contentRegistry.reply(id, question.prompt.person)" />
          <ToneShape v-if="question.optionKind === 'tone'" :tones="optionTones(id) ?? []" />
          <!-- Color Conflict words appear at once: the animation has a colour of its own (ADR 0028). -->
          <span v-if="question.optionKind === 'hanzi' || question.optionKind === 'reply'" class="option__text">
            <span v-spawn="question.rule ? undefined : i" class="option__hanzi" lang="zh-Hans"><span v-for="line in concept(id).lines ?? [concept(id).hanzi]" :key="line" class="option__line">{{ line }}</span></span>
            <span v-if="showPinyin" v-spawn="i" class="option__pinyin pinyin" lang="zh-Latn-pinyin" data-testid="option-pinyin">{{ concept(id).pinyin }}</span>
          </span>
          <span v-if="optionState(id)['option--correct']" class="option__mark option__mark--ok"><ActIcon name="check" /></span>
          <span v-else-if="optionState(id)['option--wrong']" class="option__mark option__mark--no"><ActIcon name="cross" /></span>
          <span v-if="optionState(id)['option--demo']" class="option__pointer" />
        </button>
      </div>

      <div v-if="phase === 'demo'" class="selection__next">
        <button type="button" class="primary icon-button icon-button--wide" data-testid="activity-start" aria-label="开始 / Start" @click="dispatch({ type: 'start', atMs: now() })">
          <ActIcon name="play" :size="28" />
        </button>
      </div>
      <div v-else-if="phase === 'feedback' || phase === 'correction'" class="selection__feedback" data-testid="activity-feedback">
        <span v-if="phase === 'feedback'" class="selection__ok"><ActIcon name="check" :size="40" /></span>
        <span v-spawn="0" class="hanzi" lang="zh-Hans">{{ concept(question.targetConceptId).hanzi }}{{ question.optionKind === 'reply' ? concept(question.answer).hanzi : '' }}</span>
        <span v-if="showPinyin" v-spawn="1" class="pinyin" lang="zh-Latn-pinyin">{{ concept(question.targetConceptId).pinyin }}</span>
        <button ref="continueButton" type="button" class="primary icon-button icon-button--wide" data-testid="activity-continue" aria-label="继续 / Continue" @click="dispatch({ type: 'continue', atMs: now() })">
          <ActIcon name="next" :size="28" />
        </button>
      </div>
    </div>
  </ActivityFrame>
</template>
