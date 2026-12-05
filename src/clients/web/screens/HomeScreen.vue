<script setup lang="ts">
// 主页 / Home (docs/V1_IMPLEMENTATION.md §2.2). The primary action starts or
// resumes the next unfinished Foundations lesson (ADR 0013); progress shows
// no invented numbers.
import { computed } from 'vue';
import { LESSONS } from '../../../app/lesson-runs.js';
import { emptyLessonProgress, lessonStatus } from '../../../core/curriculum/lesson-progress.js';
import SpatialCard from '../components/SpatialCard.vue';
import { useWeb } from '../context.js';
import { TUTORIAL_STATUS_LABEL } from '../labels.js';
import { lessonRequest } from './lesson-intent.js';

const { router, dataState } = useWeb();
const tutorial = computed(() => dataState.value.onboarding['2d']);
const DAY_ZH = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
/** The first lesson, in day order, that is not completed. */
const nextLesson = computed(() => {
  for (const lesson of LESSONS) {
    const status = lessonStatus(lesson, dataState.value.lessons[lesson.id] ?? emptyLessonProgress(lesson.id));
    if (status !== 'completed') return { lesson, status };
  }
  return null;
});
const resumeLabel = computed(() => {
  const next = nextLesson.value;
  if (!next) return '';
  const day = next.lesson.day;
  return next.status === 'in-progress' ? `继续第${DAY_ZH[day] ?? day}天 / Resume Day ${day}` : `开始第${DAY_ZH[day] ?? day}天 / Start Day ${day}`;
});

function resume(): void {
  if (!nextLesson.value) return;
  lessonRequest.value = nextLesson.value.lesson.id;
  router.navigate('foundations');
}
const tutorialAction = computed(() => {
  switch (tutorial.value.status) {
    case 'in-progress':
      return '继续教程 / Continue tutorial';
    case 'completed':
      return '重看教程 / Replay tutorial';
    default:
      return '开始教程 / Start tutorial';
  }
});
</script>

<template>
  <section class="screen" data-testid="home-screen">
    <h1 tabindex="-1">
      <span class="zh" lang="zh-Hans">主页</span>
      <span class="en" lang="en">Home</span>
    </h1>

    <section class="card card--primary" aria-labelledby="foundations-title">
      <h2 id="foundations-title"><span class="zh">入门学习</span> / Foundations</h2>
      <p data-testid="foundations-draft">
        <span lang="zh-Hans">第一周，第一到八天（草稿，临时图片，部分临时语音）。</span>
        <span lang="en"> Week 1, Days 1–8 (draft, placeholder pictures, some placeholder voice).</span>
      </p>
      <div class="row">
        <button v-if="nextLesson" type="button" class="primary" data-testid="home-resume" @click="resume">
          {{ resumeLabel }}
        </button>
        <button type="button" :class="{ primary: !nextLesson }" data-testid="home-foundations" @click="router.navigate('foundations')">
          所有课程 / All lessons
        </button>
      </div>
    </section>

    <section class="card" aria-labelledby="tutorial-title">
      <h2 id="tutorial-title"><span class="zh">操作教程</span> / Controls Tutorial</h2>
      <p>
        状态 / Status:
        <span data-testid="web-tutorial-status">{{ TUTORIAL_STATUS_LABEL[tutorial.status] }}</span>
      </p>
      <div class="row">
        <button type="button" data-testid="home-tutorial" @click="router.navigate('tutorial')">
          {{ tutorialAction }}
        </button>
      </div>
    </section>

    <SpatialCard />

    <section class="card" aria-labelledby="writing-title">
      <h2 id="writing-title"><span class="zh">书写练习</span> / Writing Practice</h2>
      <p>在格子里练习书写。 / Practise writing strokes in the grid.</p>
      <div class="row">
        <button type="button" @click="router.navigate('writing')">打开书写区 / Open writing pad</button>
      </div>
    </section>

    <section class="card" aria-labelledby="progress-title">
      <h2 id="progress-title"><span class="zh">学习进度</span> / Progress</h2>
      <p data-testid="home-progress">还没有学习记录。 / No learning records yet.</p>
    </section>
  </section>
</template>
