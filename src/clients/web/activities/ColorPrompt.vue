<script setup lang="ts">
// A Color Conflict question (ADR 0028): the sign of the rule, and a colour
// word in some paint or a patch of paint. No text animation here: the word
// must be readable at once.
import { computed } from 'vue';
import type { SelectionQuestion } from '../../../core/activities/selection.js';
import { contentRegistry } from '../../../app/lesson-runs.js';
import { COLOR_RULES, COLOR_SHEET as SHEET, RULE_LABELS, RULE_SIGN_CHARACTER, RULE_SIGN_DROP } from '../../../shared/ui/color-word.js';

const props = defineProps<{ question: SelectionQuestion; pinyin: boolean }>();
const word = computed(() => contentRegistry.exercise(props.question.prompt.conceptId));
const paint = computed(() => {
  const { ink, kind, conceptId } = props.question.prompt;
  const id = kind === 'paint' ? conceptId : ink;
  return (id && contentRegistry.exercise(id).ink?.color) || SHEET.plain;
});
</script>

<template>
  <div class="color-prompt" data-testid="color-prompt" :data-rule="question.rule" :data-ink="question.prompt.ink" :style="{ background: SHEET.sheet, color: SHEET.signOn }">
    <div class="color-prompt__rule" role="img" :aria-label="RULE_LABELS[question.rule ?? 'word']">
      <span
        v-for="rule in COLOR_RULES"
        :key="rule"
        class="color-prompt__sign"
        :style="rule === question.rule ? { background: SHEET.signOn, color: SHEET.onSign, borderColor: SHEET.signOn } : { color: SHEET.signOff, borderColor: SHEET.signOff }"
      >
        <span v-if="rule === 'word'" lang="zh-Hans">{{ RULE_SIGN_CHARACTER }}</span>
        <svg v-else width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" :d="RULE_SIGN_DROP" /></svg>
      </span>
    </div>
    <svg class="color-prompt__art" viewBox="0 0 240 130" :fill="paint" :stroke="SHEET.edge" aria-hidden="true">
      <circle v-if="question.prompt.kind === 'paint'" cx="120" cy="65" r="56" stroke-width="5" />
      <!-- 色 is pale in the plain word: from here on the character before it stands alone. -->
      <text v-else-if="!question.prompt.ink" y="106" font-size="112" stroke="none"><tspan x="8">{{ word.ink?.hanzi }}</tspan><tspan x="120" opacity="0.4">{{ [...word.hanzi][1] }}</tspan></text>
      <text v-else x="120" y="108" text-anchor="middle" font-size="120" stroke-width="7" stroke-linejoin="round" paint-order="stroke">{{ word.ink?.hanzi }}</text>
    </svg>
    <span v-if="question.prompt.kind === 'word'" class="visually-hidden" lang="zh-Hans">{{ word.ink?.hanzi }}</span>
    <span v-if="pinyin && question.rule === 'word'" class="pinyin" lang="zh-Latn-pinyin" data-testid="prompt-pinyin">{{ question.prompt.ink ? word.ink?.pinyin : word.pinyin }}</span>
  </div>
</template>
