<script setup lang="ts">
// 入门学习 / Foundations (docs/V1_IMPLEMENTATION.md §2.2). The draft Week 1
// (Days 1–8) lessons. A lesson is played as its steps in order (Start,
// Resume or Replay); each step can also be played on its own. A completed
// step is saved as the lesson's checkpoint (ADR 0013). Lessons are not
// locked while the content is draft.
import { computed, nextTick, onMounted, ref, shallowRef } from 'vue';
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
import {
  completedSteps,
  emptyLessonProgress,
  lessonQueue,
  lessonStatus,
  type LessonProgress,
} from '../../../core/curriculum/lesson-progress.js';
import type { Lesson, LessonStep } from '../../../content/schema.js';
import ActIcon from '../activities/ActIcon.vue';
import DiscoveryActivity from '../activities/DiscoveryActivity.vue';
import MemoryActivity from '../activities/MemoryActivity.vue';
import SelectionActivity from '../activities/SelectionActivity.vue';
import WritingActivity from '../activities/WritingActivity.vue';
import { recordResult, recordStart } from '../activities/session-log.js';
import Bi from '../components/Bi.vue';
import { useWeb } from '../context.js';
import { lessonRequest } from './lesson-intent.js';

const { data, dataState } = useWeb();
const DAY_ZH = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

interface Active {
  lesson: Lesson;
  step: LessonStep;
  run: PlannedRun;
  key: string;
  /** In a lesson run: the steps still to play after this one. */
  queue: string[] | null;
}
const active = shallowRef<Active | null>(null);
/** The step just completed was the lesson's last unfinished one. */
const lessonFinished = ref(false);
const result = shallowRef<ActivityResult | null>(null);
const heading = ref<HTMLElement | null>(null);
const runNumber = ref(0);

/** Activities built so far (every Week 1 step since M3's memory grid). */
const playable = (step: LessonStep) => isPlayable(step, '2d');
const progressOf = (lesson: Lesson): LessonProgress => dataState.value.lessons[lesson.id] ?? emptyLessonProgress(lesson.id);
const stepDone = (lesson: Lesson, step: LessonStep) => progressOf(lesson).completedStepIds.includes(step.id);
const statusOf = (lesson: Lesson) => lessonStatus(lesson, progressOf(lesson));
const LESSON_ACTION = {
  'not-started': '开始 / Start',
  'in-progress': '继续 / Resume',
  completed: '再学一次 / Replay',
} as const;
const preview = (step: LessonStep) => stepConcepts(step).map((id) => contentRegistry.exercise(id).hanzi).join(' ');

async function focusHeading(): Promise<void> {
  await nextTick();
  heading.value?.focus();
}

/** Plays the lesson's unfinished steps in order, or every step of a completed lesson. */
function startLesson(lesson: Lesson): void {
  const queue = lessonQueue(lesson, progressOf(lesson)).filter((id) => playable(lesson.steps.find((s) => s.id === id)!));
  const first = lesson.steps.find((s) => s.id === queue[0]);
  if (first) start(lesson, first, queue.slice(1));
}

function nextStep(): void {
  const current = active.value;
  const [next, ...rest] = current?.queue ?? [];
  const step = current?.lesson.steps.find((s) => s.id === next);
  if (current && step) start(current.lesson, step, rest);
}

function start(lesson: Lesson, step: LessonStep, queue: string[] | null = null): void {
  const key = stepKey(lesson.id, step.id);
  const attempt = recordStart(key);
  const run = planRun(lesson, step, {
    profileId: dataState.value.profile?.id ?? 'temporary',
    localDate: localDate(new Date()),
    attempt,
    mode: '2d',
  });
  result.value = null;
  lessonFinished.value = false;
  runNumber.value++;
  active.value = { lesson, step, run, key, queue };
  void focusHeading();
}

function finished(outcome: ActivityResult | null): void {
  const current = active.value;
  if (!current) return;
  if (outcome) recordResult(current.key, outcome);
  if (outcome?.status === 'completed') {
    const before = statusOf(current.lesson);
    // Updates the checkpoint at once; the save itself finishes in the background.
    void data.completeStep(current.lesson, current.step.id);
    lessonFinished.value = before !== 'completed' && statusOf(current.lesson) === 'completed';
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

// Home's Resume action: start that lesson straight away.
onMounted(() => {
  const lesson = LESSONS.find((l) => l.id === lessonRequest.value);
  lessonRequest.value = null;
  if (lesson) startLesson(lesson);
});

const independent = computed(() => result.value?.score);
const hasNext = computed(() => (active.value?.queue?.length ?? 0) > 0);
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
        <div class="lesson__head">
          <h2 :id="`${lesson.id}-title`">
            <span class="zh" lang="zh-Hans">第{{ DAY_ZH[lesson.day] ?? lesson.day }}天 · {{ lesson.titleZh }}</span>
            <span class="en" lang="en"> / Day {{ lesson.day }}</span>
          </h2>
          <span class="lesson__progress muted" :data-testid="`lesson-progress-${lesson.day}`" :data-status="statusOf(lesson)">
            <span class="visually-hidden">已完成 / Completed: </span>{{ completedSteps(lesson, progressOf(lesson)) }} / {{ lesson.steps.length }}
          </span>
          <button
            type="button"
            :class="{ primary: statusOf(lesson) !== 'completed' }"
            :data-testid="`lesson-start-${lesson.day}`"
            :aria-describedby="`${lesson.id}-title`"
            @click="startLesson(lesson)"
          >
            <ActIcon :name="statusOf(lesson) === 'completed' ? 'again' : 'play'" /> {{ LESSON_ACTION[statusOf(lesson)] }}
          </button>
        </div>
        <ol class="lesson__steps">
          <li v-for="step in lesson.steps" :key="step.id" class="lesson__step">
            <button
              type="button"
              class="lesson__start"
              :class="{ 'lesson__start--done': stepDone(lesson, step) }"
              :disabled="!playable(step)"
              :data-testid="`step-${step.id}`"
              :aria-describedby="playable(step) ? undefined : `${step.id}-later`"
              @click="start(lesson, step)"
            >
              <span class="lesson__label"><Bi :text="ACTIVITY_LABELS[step.activityId]" /></span>
              <span class="lesson__preview" lang="zh-Hans">{{ preview(step) }}</span>
              <span v-if="stepDone(lesson, step)" class="lesson__check">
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
        <p v-if="lessonFinished" class="result__lesson" data-testid="lesson-complete">
          第{{ DAY_ZH[active.lesson.day] ?? active.lesson.day }}天完成 / Day {{ active.lesson.day }} complete
        </p>
        <p v-if="independent" class="result__score" data-testid="result-score">
          <span class="visually-hidden">独立答对 / Correct without help: </span>{{ independent.correct }} / {{ independent.answered }}
        </p>
        <p v-else class="result__learned hanzi" lang="zh-Hans" data-testid="result-learned">
          {{ [...new Set(result.introduced.map((r) => contentRegistry.exercise(r.conceptId).hanzi))].join(' ') }}
        </p>
        <div class="row">
          <button v-if="hasNext" type="button" class="primary" data-testid="result-next" @click="nextStep">
            <ActIcon name="next" /> 下一步 / Next step
          </button>
          <button type="button" :class="{ primary: !hasNext }" data-testid="result-again" @click="start(active.lesson, active.step, active.queue)">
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
