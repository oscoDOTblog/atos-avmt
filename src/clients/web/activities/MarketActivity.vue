<script setup lang="ts">
// Mandarin Market in 2D (ADR 0027): hear an order, tap things on the stall to
// put them in the basket, tap them there to take them out, hand it over.
// Orders, stall and evidence come from the shared market reducer.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { conceptFacts, contentRegistry } from '../../../app/lesson-runs.js';
import type { ActivityResult } from '../../../core/activities/contract.js';
import { currentOrder, MAX_BASKET, orderUnits, reduceMarket, startMarket, type MarketAction, type MarketConfig, type MarketState } from '../../../core/activities/market.js';
import { useWeb } from '../context.js';
import { MOTIONS, motionPath } from '../../../content/data/motion.js';
import { prefersReducedMotion } from '../../../shared/ui/reduced-motion.js';
import ObjectView from '../viewer/ObjectView.vue';
import { vSpawn } from '../text-spawn.js';
import ActIcon from './ActIcon.vue';
import ActivityFrame from './ActivityFrame.vue';
import ConceptVisual from './ConceptVisual.vue';

const props = defineProps<{ config: MarketConfig }>();
const emit = defineEmits<{ finished: [result: ActivityResult | null] }>();
const { prompts, audio, assetUrl, capabilities, dataState } = useWeb();

const reduced = computed(() => prefersReducedMotion(dataState.value.settings.shared.reducedMotion));
const now = () => performance.now();
const started = startMarket(props.config, conceptFacts(), now());
const state = shallowRef<MarketState | null>(started.ok ? started.state : null);
const question = computed(() => (state.value ? currentOrder(state.value) : undefined));
const order = computed(() => (question.value ? contentRegistry.order(question.value.order.id) : undefined));
const phase = computed(() => state.value?.phase);
const paused = computed(() => Boolean(state.value?.clock.paused));
const open = computed(() => phase.value === 'answering');
const resolved = computed(() => phase.value === 'feedback' || phase.value === 'correction');
const full = computed(() => (state.value?.basket.length ?? 0) >= MAX_BASKET);
const wanted = computed(() => (question.value ? orderUnits(question.value.order) : []));
const speaking = ref(false);
const promptMissing = ref(false);
const continueButton = ref<HTMLButtonElement | null>(null);
let promptToken = 0;

const concept = (id: string) => contentRegistry.exercise(id);
const inBasket = (item: string) => state.value?.basket.filter((unit) => unit === item).length ?? 0;
/** Keyboard activation sends a click with detail 0. */
const inputKind = (event: MouseEvent) =>
  event.detail === 0 ? 'keyboard' : capabilities.penSeen ? 'pen' : capabilities.touch && !capabilities.finePointer ? 'touch' : 'mouse';

function dispatch(action: MarketAction): void {
  if (!state.value) return;
  state.value = reduceMarket(state.value, action);
  if (state.value.phase === 'complete') {
    stopPrompt();
    emit('finished', state.value.result ?? null);
  }
}

/** Speaks the order; resolves with whether it could not be heard, or null if something replaced it. */
async function speak(): Promise<boolean | null> {
  const spoken = order.value;
  if (!spoken) return null;
  const token = ++promptToken;
  speaking.value = true;
  const outcome = await prompts.say({ url: spoken.audio ? assetUrl(spoken.audio) : undefined, text: spoken.spokenText ?? spoken.hanzi });
  if (token !== promptToken) return null;
  speaking.value = false;
  return outcome === 'unavailable';
}

function stopPrompt(): void {
  promptToken++;
  speaking.value = false;
  prompts.stop();
}

async function present(): Promise<void> {
  promptMissing.value = false;
  const missing = await speak();
  if (missing === null) return;
  promptMissing.value = missing;
  dispatch({ type: 'prompt-ready', atMs: now(), degraded: missing });
}

// Speaks each new order once, and again if it was paused before it could be answered.
watch(
  () => `${phase.value}:${state.value?.index}:${paused.value}`,
  () => {
    if (paused.value) stopPrompt();
    else if (phase.value === 'presenting') void present();
  },
);
onMounted(() => void (state.value ? present() : emit('finished', null)));

/** Heard again while it is first spoken, the order starts over; the stall opens once it has been heard. */
const replay = () => void (phase.value === 'presenting' ? present() : speak());

async function handOver(event: MouseEvent): Promise<void> {
  dispatch({ type: 'submit', inputKind: inputKind(event), atMs: now() });
  if (!resolved.value) return;
  if (phase.value === 'feedback') audio.play(assetUrl('audio/chime.mp3'), 'effect').catch(() => undefined);
  void speak();
  await nextTick();
  continueButton.value?.focus();
}

function skip(): void {
  stopPrompt();
  dispatch({ type: 'skip', atMs: now() });
}

function exit(): void {
  stopPrompt();
  dispatch({ type: 'cancel', atMs: now() });
}

const onVisibility = () => {
  if (document.visibilityState === 'hidden' && state.value && !paused.value) dispatch({ type: 'pause', atMs: now() });
};
document.addEventListener('visibilitychange', onVisibility);
onBeforeUnmount(() => {
  // Leaving the screen mid-run keeps the answers given so far (ADR 0032).
  if (state.value && state.value.phase !== 'complete') dispatch({ type: 'cancel', atMs: now() });
  document.removeEventListener('visibilitychange', onVisibility);
  stopPrompt();
});

const itemState = (item: string) => ({
  'option--hidden': state.value?.hiddenItems.includes(item),
  'option--correct': resolved.value && wanted.value.includes(item),
  'option--wrong': phase.value === 'correction' && inBasket(item) > 0 && !wanted.value.includes(item),
});
</script>

<template>
  <p v-if="!state" class="card" role="alert" data-testid="activity-unavailable">
    这个练习暂时不可用。 / This activity is not available right now.
  </p>
  <ActivityFrame
    v-else-if="question && order"
    :current="state.index + 1"
    :total="state.questions.length"
    :paused="paused"
    can-replay
    :can-pinyin="!state.pinyinShown"
    :can-hint="open && !state.hints.includes('visual') && question.stall.length > question.order.lines.length + 1"
    :can-skip="!resolved"
    @replay="replay"
    @pinyin="dispatch({ type: 'hint', kind: 'pinyin', atMs: now() })"
    @hint="dispatch({ type: 'hint', kind: 'visual', atMs: now() })"
    @skip="skip"
    @pause="dispatch({ type: 'pause', atMs: now() })"
    @resume="dispatch({ type: 'resume', atMs: now() })"
    @exit="exit"
  >
    <div class="market" :class="{ 'market--still': reduced }" :data-phase="phase" :data-order="question.order.id" data-testid="market-activity">
      <div class="prompt market__prompt" data-testid="activity-prompt">
        <div class="market__vendor" aria-hidden="true">
          <ObjectView v-if="phase === 'feedback'" :model="'/' + motionPath(MOTIONS.market.key)" :motion-azimuth="MOTIONS.market.azimuth" :paused="paused" tile>
            <img :src="assetUrl('/assets/market/vendor.png')" alt="">
          </ObjectView>
          <img v-else :src="assetUrl('/assets/market/stall.png')" alt="">
        </div>
        <button
          type="button"
          class="prompt__sound"
          :class="{ 'prompt__sound--speaking': speaking }"
          aria-label="重播 / Replay sound"
          :disabled="paused"
          @click="replay"
        >
          <ActIcon :name="promptMissing ? 'mute' : 'sound'" :size="56" />
        </button>
        <p v-if="resolved" v-spawn="0" class="market__order hanzi" lang="zh-Hans" data-testid="market-order">{{ order.hanzi }}</p>
        <!-- Its line is kept free, so the stall does not move. -->
        <p v-else class="market__order" aria-hidden="true">&nbsp;</p>
        <p v-if="promptMissing || state.pinyinShown" v-spawn="1" class="prompt__fallback pinyin" lang="zh-Latn-pinyin" data-testid="prompt-fallback">{{ order.pinyin }}</p>
      </div>

      <div class="options market__stall" :data-count="question.stall.length">
        <button
          v-for="(item, i) in question.stall"
          :key="`${question.id}-${item}`"
          type="button"
          class="option"
          :class="itemState(item)"
          :data-concept="item"
          data-testid="market-item"
          :aria-label="`放进篮子：${i + 1} / Put item ${i + 1} in the basket`"
          :aria-disabled="!open || full || undefined"
          :disabled="state.hiddenItems.includes(item)"
          @click="dispatch({ type: 'add', item, atMs: now() })"
        >
          <ConceptVisual turnable :concept="concept(item)" />
          <span v-if="inBasket(item) > 0 && !resolved" class="market__count" data-testid="market-count">{{ inBasket(item) }}</span>
          <span v-if="itemState(item)['option--correct']" class="option__mark option__mark--ok"><ActIcon name="check" /></span>
          <span v-else-if="itemState(item)['option--wrong']" class="option__mark option__mark--no"><ActIcon name="cross" /></span>
        </button>
      </div>

      <div class="market__counter">
        <div
          class="market__basket"
          :class="{ 'market__basket--wrong': phase === 'correction', 'market__basket--right': phase === 'feedback' }"
          role="group"
          :aria-label="`篮子：${state.basket.length} / Basket: ${state.basket.length}`"
          data-testid="market-basket"
        >
          <img v-if="state.basket.length === 0" :src="assetUrl('/assets/market/basket.png')" class="market__empty" alt="">
          <button
            v-for="(item, i) in state.basket"
            :key="i"
            type="button"
            class="market__unit"
            :data-concept="item"
            data-testid="market-unit"
            :aria-label="`拿出来：${i + 1} / Take out ${i + 1}`"
            :aria-disabled="!open || undefined"
            @click="dispatch({ type: 'remove', at: i, atMs: now() })"
          >
            <ConceptVisual :concept="concept(item)" />
          </button>
        </div>
        <button
          v-if="!resolved"
          type="button"
          class="primary icon-button icon-button--wide"
          data-testid="market-submit"
          aria-label="好了 / Done"
          :disabled="!open || state.basket.length === 0"
          @click="handOver"
        >
          <ActIcon name="check" :size="28" />
        </button>
      </div>

      <div v-if="resolved" class="selection__feedback" data-testid="activity-feedback">
        <span v-if="phase === 'feedback'" class="selection__ok"><ActIcon name="check" :size="40" /></span>
        <!-- After a wrong basket: the right one. -->
        <div v-else class="market__basket market__basket--right" role="group" aria-label="正确的篮子 / The right basket" data-testid="market-right">
          <span v-for="(item, i) in wanted" :key="i" class="market__unit" :data-concept="item"><ConceptVisual :concept="concept(item)" /></span>
        </div>
        <button ref="continueButton" type="button" class="primary icon-button icon-button--wide" data-testid="activity-continue" aria-label="继续 / Continue" @click="dispatch({ type: 'continue', atMs: now() })">
          <ActIcon name="next" :size="28" />
        </button>
      </div>
    </div>
  </ActivityFrame>
</template>

<style scoped>
.market {
  display: grid;
  gap: 16px;
  justify-items: center;
}

/* A long order settles on one line before it wraps. */
.market__prompt {
  position: relative;
  width: min(100%, 560px);
  min-width: 0;
  overflow-x: clip;
  text-align: center;
}

.market__order {
  margin: 0;
  line-height: 1.3;
  font-size: 2rem;
  text-align: center;
}

.market__count {
  position: absolute;
  top: 6px;
  right: 6px;
  min-width: 28px;
  padding: 2px 6px;
  border-radius: 999px;
  background: var(--accent-fill);
  color: var(--on-accent);
  font-weight: 700;
  line-height: 1.4;
}

.market__counter {
  width: 100%;
  max-width: 560px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.market__vendor {
  position: absolute;
  width: min(24%, 92px);
  top: 0;
  left: 0;
  pointer-events: none;
}
.market__vendor img { width: 100%; }
.market__empty { width: 54px; }
.market:not(.market--still) .market__unit { animation: enter-basket 260ms ease-out; }
@keyframes enter-basket {
  from { transform: translateY(-32px) scale(.72); opacity: .35; }
  to { transform: translateY(0) scale(1); opacity: 1; }
}

.market__basket {
  flex: 1;
  min-width: 0;
  min-height: 84px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px;
  border: 3px solid var(--line, currentColor);
  border-radius: 10px 10px 28px 28px;
  color: var(--muted);
}

.market__basket--right {
  border-color: var(--gold);
}

.market__basket--wrong {
  border-style: dashed;
  border-color: var(--error);
}

.market__unit {
  width: 60px;
  height: 60px;
  min-width: 0;
  min-height: 0;
  display: grid;
  place-items: center;
  padding: 4px;
}

.market__unit :deep(.visual),
.market__unit :deep(.visual__image) {
  width: 100%;
  height: 100%;
  min-height: 0;
  object-fit: contain;
}

@media (max-width: 480px) {
  .market__prompt .prompt__sound {
    width: 80px;
    height: 80px;
  }

  .market__order {
    font-size: 1.6rem;
  }

  .market__basket {
    min-height: 72px;
    gap: 3px;
    padding: 6px;
  }

  .market__unit {
    width: 44px;
    height: 44px;
    padding: 2px;
  }

  .market__counter > button {
    min-width: 64px;
    padding-inline: 12px;
  }
}
</style>
