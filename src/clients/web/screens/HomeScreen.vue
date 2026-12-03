<script setup lang="ts">
// 主页 / Home (docs/V1_IMPLEMENTATION.md §2.2). M1 has no curriculum: the
// primary Foundations action is shown but disabled with an explanation, and
// progress shows no invented numbers.
import { computed } from 'vue';
import { routeById } from '../../../app/routes.js';
import SpatialCard from '../components/SpatialCard.vue';
import { useWeb } from '../context.js';
import { TUTORIAL_STATUS_LABEL } from '../labels.js';

const { router, dataState } = useWeb();
const foundations = routeById('foundations');
const tutorial = computed(() => dataState.value.onboarding['2d']);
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
      <p data-testid="foundations-locked">
        <span lang="zh-Hans">{{ foundations.locked?.zh }}</span>
        <span lang="en"> {{ foundations.locked?.en }}</span>
      </p>
      <div class="row">
        <button type="button" class="primary" disabled aria-describedby="foundations-title">
          开始第一课 / Start lesson 1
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
