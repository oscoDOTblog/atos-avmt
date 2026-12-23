<script setup lang="ts">
// 主页 / Home (docs/V1_IMPLEMENTATION.md §2.2). The primary action starts or
// resumes the Foundations lesson used last (ADR 0020); progress shows no
// invented numbers.
import { computed } from 'vue';
import { LESSONS } from '../../../app/lesson-runs.js';
import { bi, COPY, nextLesson as findNextLesson, resumeLabel as labelFor, startedLessons, tutorialAction as actionFor } from '../../../app/screen-copy.js';
import SpatialCard from '../components/SpatialCard.vue';
import { useWeb } from '../context.js';
import { TUTORIAL_STATUS_LABEL } from '../labels.js';
import { lessonRequest } from './lesson-intent.js';

const { router, dataState } = useWeb();
const tutorial = computed(() => dataState.value.onboarding['2d']);
/** The lesson used last, or the next unfinished one after it. */
const nextLesson = computed(() => findNextLesson(LESSONS, (id) => dataState.value.lessons[id]));
const resumeLabel = computed(() => (nextLesson.value ? bi(labelFor(nextLesson.value)) : ''));

function resume(): void {
  if (!nextLesson.value) return;
  lessonRequest.value = nextLesson.value.lesson.id;
  router.navigate('foundations');
}
const started = computed(() => startedLessons((id) => dataState.value.lessons[id]).length);
const tutorialAction = computed(() => bi(actionFor(tutorial.value.status)));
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
        <span lang="zh-Hans">{{ COPY.homeDraft.zh }}</span>
        <span lang="en"> {{ COPY.homeDraft.en }}</span>
      </p>
      <div class="row">
        <button v-if="nextLesson" type="button" class="primary" data-testid="home-resume" @click="resume">
          {{ resumeLabel }}
        </button>
        <button type="button" :class="{ primary: !nextLesson }" data-testid="home-foundations" @click="router.navigate('foundations')">
          {{ bi(COPY.allLessons) }}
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

    <section class="card" aria-labelledby="gallery-title">
      <h2 id="gallery-title"><span class="zh">三维图集</span> / 3D Gallery</h2>
      <p>浏览物品、人物和动作。 / Explore objects, characters and animated actions.</p>
      <a class="gallery-link" href="./gallery.html" data-testid="home-gallery">打开图集 / Open gallery →</a>
    </section>

    <section class="card" aria-labelledby="writing-title">
      <h2 id="writing-title"><span class="zh">书写练习</span> / Writing Practice</h2>
      <p>在格子里练习书写。 / Practise writing strokes in the grid.</p>
      <div class="row">
        <button type="button" @click="router.navigate('writing')">打开书写区 / Open writing pad</button>
      </div>
    </section>

    <section class="card" aria-labelledby="progress-title">
      <h2 id="progress-title"><span class="zh">学习进度</span> / Progress</h2>
      <p v-if="started === 0" data-testid="home-progress">还没有学习记录。 / No learning records yet.</p>
      <template v-else>
        <p data-testid="home-progress">已学习 {{ started }} 课 / Lessons started: {{ started }}</p>
        <div class="row">
          <button type="button" @click="router.navigate('progress')">查看进度 / View progress</button>
        </div>
      </template>
    </section>
  </section>
</template>

<style scoped>
.gallery-link {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  color: var(--text);
  text-underline-offset: 4px;
}
</style>
