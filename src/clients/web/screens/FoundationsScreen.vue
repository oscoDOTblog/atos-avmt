<script setup lang="ts">
// 入门学习 / Foundations (docs/V1_IMPLEMENTATION.md §2.2). The draft Week 1
// (Days 1–8) lessons as a step list; each M2 activity step and each Stroke
// Master step (M3) can be played on its own. Lesson sequencing, checkpoints
// and resume are later in M3; results stay in this page session until
// progress storage (M4).
import { computed, nextTick, ref, shallowRef } from 'vue';
import {
  ACTIVITY_LABELS,
  LESSONS,
  contentRegistry,
  isPlayable,
  localDate,
  planRun,
  stepConcepts,
  type PlannedRun,
} from '../../../app/lesson-runs.js';
import type { ActivityResult } from '../../../core/activities/contract.js';
import { stepKey } from '../../../core/curriculum/introductions.js';
import type { Lesson, LessonStep } from '../../../content/schema.js';
import ActIcon from '../activities/ActIcon.vue';
import DiscoveryActivity from '../activities/DiscoveryActivity.vue';
import MemoryActivity from '../activities/MemoryActivity.vue';
import SelectionActivity from '../activities/SelectionActivity.vue';
import WritingActivity from '../activities/WritingActivity.vue';
import { recordResult, recordStart, sessionLog } from '../activities/session-log.js';
import Bi from '../components/Bi.vue';
import { useWeb } from '../context.js';

const { dataState } = useWeb();
const DAY_ZH = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

interface Active {
  lesson: Lesson;
  step: LessonStep;
  run: PlannedRun;
  key: string;
}
const active = shallowRef<Active | null>(null);
const result = shallowRef<ActivityResult | null>(null);
const heading = ref<HTMLElement | null>(null);
const runNumber = ref(0);

/** M2 activities and Stroke Master (M3) are built; other M3 and M5 activities are not yet. */
const playable = (step: LessonStep) => isPlayable(step, '2d');
const preview = (step: LessonStep) => stepConcepts(step).map((id) => contentRegistry.exercise(id).hanzi).join(' ');

async function focusHeading(): Promise<void> {
  await nextTick();
  heading.value?.focus();
}

function start(lesson: Lesson, step: LessonStep): void {
  const key = stepKey(lesson.id, step.id);
  const attempt = recordStart(key);
  const run = planRun(lesson, step, {
    profileId: dataState.value.profile?.id ?? 'temporary',
    localDate: localDate(new Date()),
    attempt,
    mode: '2d',
  });
  result.value = null;
  runNumber.value++;
  active.value = { lesson, step, run, key };
  void focusHeading();
}

function finished(outcome: ActivityResult | null): void {
  const current = active.value;
  if (!current) return;
  if (outcome) recordResult(current.key, outcome);
  if (outcome?.status === 'completed') {
    result.value = outcome;
  } else {
    active.value = null;
  }
  void focusHeading();
}

function back(): void {
  active.value = null;
  result.value = null;
  void focusHeading();
}

const independent = computed(() => result.value?.score);
</script>

<template>
  <section class="screen" data-testid="foundations-screen">
    <template v-if="!active">
      <h1 ref="heading" tabindex="-1">
        <span class="zh" lang="zh-Hans">入门学习</span>
        <span class="en" lang="en">Foundations</span>
      </h1>
      <p class="banner banner--warn" data-testid="draft-notice">
        <span>
          <span lang="zh-Hans">草稿内容：尚未审核。图片是临时的；没有录音的词用临时语音。</span>
          <span lang="en"> Draft content: not yet reviewed. Pictures are placeholders; words without a clip use a placeholder voice.</span>
        </span>
      </p>

      <section v-for="lesson in LESSONS" :key="lesson.id" class="card lesson" :aria-labelledby="`${lesson.id}-title`" :data-testid="`lesson-${lesson.day}`">
        <h2 :id="`${lesson.id}-title`">
          <span class="zh" lang="zh-Hans">第{{ DAY_ZH[lesson.day] ?? lesson.day }}天 · {{ lesson.titleZh }}</span>
          <span class="en" lang="en"> / Day {{ lesson.day }}</span>
        </h2>
        <ol class="lesson__steps">
          <li v-for="step in lesson.steps" :key="step.id" class="lesson__step">
            <button
              type="button"
              class="lesson__start"
              :class="{ 'lesson__start--done': sessionLog.get(`${lesson.id}/${step.id}`)?.completed }"
              :disabled="!playable(step)"
              :data-testid="`step-${step.id}`"
              :aria-describedby="playable(step) ? undefined : `${step.id}-later`"
              @click="start(lesson, step)"
            >
              <span class="lesson__label"><Bi :text="ACTIVITY_LABELS[step.activityId]" /></span>
              <span class="lesson__preview" lang="zh-Hans">{{ preview(step) }}</span>
              <span v-if="sessionLog.get(`${lesson.id}/${step.id}`)?.completed" class="lesson__check">
                <ActIcon name="check" :size="20" /><span class="visually-hidden">已完成 / Done</span>
              </span>
            </button>
            <span v-if="!playable(step)" :id="`${step.id}-later`" class="muted lesson__later">
              之后开放 / Coming in a later update
            </span>
          </li>
        </ol>
      </section>
    </template>

    <template v-else>
      <h1 ref="heading" tabindex="-1" class="activity-title">
        <Bi :text="ACTIVITY_LABELS[active.step.activityId]" />
      </h1>

      <div v-if="result" class="card result" data-testid="activity-result" :data-status="result.status">
        <span class="result__mark"><ActIcon name="check" :size="48" /></span>
        <p v-if="independent" class="result__score" data-testid="result-score">
          <span class="visually-hidden">独立答对 / Correct without help: </span>{{ independent.correct }} / {{ independent.answered }}
        </p>
        <p v-else class="result__learned hanzi" lang="zh-Hans" data-testid="result-learned">
          {{ [...new Set(result.introduced.map((r) => contentRegistry.exercise(r.conceptId).hanzi))].join(' ') }}
        </p>
        <div class="row">
          <button type="button" class="primary" data-testid="result-again" @click="start(active.lesson, active.step)">
            <ActIcon name="again" /> 再来一次 / Play again
          </button>
          <button type="button" data-testid="result-back" @click="back">返回课程 / Back to lessons</button>
        </div>
      </div>

      <template v-else>
        <SelectionActivity v-if="active.run.kind === 'selection'" :key="`s${runNumber}`" :config="active.run.config" @finished="finished" />
        <DiscoveryActivity v-else-if="active.run.kind === 'discovery'" :key="`d${runNumber}`" :config="active.run.config" @finished="finished" />
        <WritingActivity v-else-if="active.run.kind === 'writing'" :key="`w${runNumber}`" :plan="active.run" @finished="finished" />
        <MemoryActivity v-else-if="active.run.kind === 'memory'" :key="`m${runNumber}`" :config="active.run.config" @finished="finished" />
      </template>
    </template>
  </section>
</template>
