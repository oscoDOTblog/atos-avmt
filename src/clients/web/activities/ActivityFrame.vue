<script setup lang="ts">
// Shared activity chrome: icon toolbar (replay, pinyin hint, hint, skip,
// pause, exit),
// progress pips, pause overlay and exit confirmation. Controls carry
// bilingual accessible names; the exercise area stays free of English.
import { nextTick, ref } from 'vue';
import ActIcon from './ActIcon.vue';

const props = defineProps<{
  current: number;
  total: number;
  paused: boolean;
  canReplay?: boolean;
  canHint?: boolean;
  /** Pinyin is hidden until asked for (ADR 0007). */
  canPinyin?: boolean;
  canSkip?: boolean;
}>();
const emit = defineEmits<{ replay: []; pinyin: []; hint: []; skip: []; pause: []; resume: []; exit: [] }>();

const confirming = ref(false);
const resumeButton = ref<HTMLButtonElement | null>(null);
const stayButton = ref<HTMLButtonElement | null>(null);

async function askExit(): Promise<void> {
  if (!props.paused) emit('pause');
  confirming.value = true;
  await nextTick();
  stayButton.value?.focus();
}

function stay(): void {
  confirming.value = false;
  emit('resume');
}

async function pause(): Promise<void> {
  emit('pause');
  await nextTick();
  resumeButton.value?.focus();
}
</script>

<template>
  <div class="card activity" :class="{ 'activity--paused': paused }">
    <div class="activity__bar" role="toolbar" aria-label="练习控制 / Activity controls">
      <ol class="activity__pips" :aria-label="`第 ${current} 题，共 ${total} 题 / Item ${current} of ${total}`" data-testid="activity-progress">
        <li v-for="n in total" :key="n" :class="{ done: n < current, now: n === current }" />
      </ol>
      <div class="activity__tools">
        <button v-if="canReplay" type="button" class="icon-button" data-testid="activity-replay" aria-label="重播 / Replay sound" :disabled="paused" @click="emit('replay')">
          <ActIcon name="sound" />
        </button>
        <button v-if="canPinyin" type="button" class="icon-button" data-testid="activity-pinyin" aria-label="拼音提示 / Pinyin hint" :disabled="paused" @click="emit('pinyin')">
          <span class="activity__pinyin-glyph" lang="zh-Hans" aria-hidden="true">拼</span>
        </button>
        <button v-if="canHint" type="button" class="icon-button" data-testid="activity-hint" aria-label="提示 / Hint" :disabled="paused" @click="emit('hint')">
          <ActIcon name="hint" />
        </button>
        <button v-if="canSkip" type="button" class="icon-button" data-testid="activity-skip" aria-label="跳过 / Skip" :disabled="paused" @click="emit('skip')">
          <ActIcon name="skip" />
        </button>
        <button type="button" class="icon-button" data-testid="activity-pause" aria-label="暂停 / Pause" :disabled="paused" @click="pause">
          <ActIcon name="pause" />
        </button>
        <button type="button" class="icon-button" data-testid="activity-exit" aria-label="退出 / Exit" @click="askExit">
          <ActIcon name="close" />
        </button>
      </div>
    </div>

    <div class="activity__body" :inert="paused || undefined">
      <slot />
    </div>

    <div v-if="confirming" class="activity__overlay" role="alertdialog" aria-modal="true" aria-labelledby="exit-title" data-testid="exit-confirm">
      <p id="exit-title"><span class="zh">退出这个练习？</span><br /><span class="en">Leave this activity?</span></p>
      <p class="muted">已完成的题目会保留。 / Answers so far are kept.</p>
      <div class="row">
        <button ref="stayButton" type="button" class="primary" data-testid="exit-stay" @click="stay">继续练习 / Keep going</button>
        <button type="button" data-testid="exit-leave" @click="emit('exit')">退出 / Leave</button>
      </div>
    </div>
    <div v-else-if="paused" class="activity__overlay" role="dialog" aria-modal="true" aria-labelledby="pause-title" data-testid="pause-overlay">
      <p id="pause-title"><span class="zh">已暂停</span> / Paused</p>
      <button ref="resumeButton" type="button" class="primary" data-testid="activity-resume" @click="emit('resume')">
        <ActIcon name="play" /> 继续 / Resume
      </button>
    </div>
  </div>
</template>
