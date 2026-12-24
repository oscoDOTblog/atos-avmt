<script setup lang="ts">
import { computed, nextTick, shallowRef } from 'vue';
import { contentRegistry, type WritingPlan } from '../../../app/lesson-runs.js';
import type { ExerciseConcept } from '../../../content/registry.js';
import WritingActivity from '../activities/WritingActivity.vue';
import DrawingPad from '../components/DrawingPad.vue';
import { useWeb } from '../context.js';

const { dataState } = useWeb();
const penOnly = computed(() => dataState.value.settings.web.penPreference === 'pen-only');
// Character practice includes single glyphs without a corresponding word.
const characters = [...contentRegistry.characters.values()].flatMap((c) => {
  const asset = c.strokeAssetId && contentRegistry.assets.get(c.strokeAssetId);
  if (!c.writingEnabled || !asset || asset.status !== 'present') return [];
  const concept: ExerciseConcept = { id: c.id, hanzi: c.hanzi, pinyin: c.pinyin[0] };
  const plan: WritingPlan = {
    config: { runId: 'trace-' + c.id, seed: 0, purpose: 'learn', mode: '2d', guided: true, traceOnly: true, introduces: [] },
    characters: [{ conceptId: c.id, strokes: '/' + asset.path }],
  };
  return [{ concept, plan, count: c.strokeCount }];
}).sort((a, b) => (a.count ?? 0) - (b.count ?? 0));

const practice = shallowRef<(typeof characters)[number]>();
let opener: HTMLButtonElement | null = null;
function start(item: (typeof characters)[number], event: MouseEvent) {
  opener = event.currentTarget as HTMLButtonElement;
  practice.value = item;
  window.scrollTo(0, 0);
}
// Standalone traces never award introductions, scores or checkpoints.
async function closePractice() {
  practice.value = undefined;
  await nextTick();
  opener?.focus();
}
</script>

<template>
  <section class="screen" data-testid="writing-screen">
    <h1 tabindex="-1">
      <span class="zh" lang="zh-Hans">书写练习</span>
      <span class="en" lang="en">Writing Practice</span>
    </h1>
    <WritingActivity v-if="practice" :standalone="practice.concept" :plan="practice.plan" @finished="closePractice" />
    <div v-show="!practice" class="card">
      <details data-testid="trace-picker">
        <summary>描写汉字 / Guided tracing ({{ characters.length }})</summary>
        <div class="glyphs" lang="zh-Hans">
          <button
            v-for="item in characters" :key="item.concept.id" type="button" class="hanzi"
            @click="start(item, $event)">{{ item.concept.hanzi }}</button>
        </div>
      </details>
      <p>用触控笔、手指或鼠标在格子里书写。 / Write in the grid with a stylus, finger or mouse.</p>
      <p v-if="penOnly" class="muted" data-testid="pen-only-note">
        仅限触控笔：手指触碰不会留下笔迹。 / Pen only: finger contact does not draw.
      </p>
      <DrawingPad :pen-only="penOnly" show-stats />
    </div>
  </section>
</template>

<style scoped>
summary { cursor: pointer; padding: 0.75rem 0; font-weight: 600; }
.glyphs { display: grid; grid-template-columns: repeat(auto-fit, minmax(3.5rem, 1fr)); gap: 0.4rem; }
.glyphs button { font-size: 1.55rem; padding: 0.4rem; }
</style>
