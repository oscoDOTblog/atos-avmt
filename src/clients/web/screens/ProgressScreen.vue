<script setup lang="ts">
// 学习进度 / Progress placeholder: real facts only, no invented scores.
import { computed } from 'vue';
import { useWeb } from '../context.js';
import { TUTORIAL_STATUS_LABEL } from '../labels.js';

const { dataState } = useWeb();
const created = computed(() => {
  const iso = dataState.value.profile?.createdAt;
  return iso ? new Date(iso).toLocaleDateString('zh-CN') : '-';
});
</script>

<template>
  <section class="screen" data-testid="progress-screen">
    <h1 tabindex="-1">
      <span class="zh" lang="zh-Hans">学习进度</span>
      <span class="en" lang="en">Progress</span>
    </h1>
    <div class="card">
      <p data-testid="progress-empty">
        还没有学习记录。完成第一课后，这里会显示进度。 / No learning records yet. Progress appears here
        after your first lesson.
      </p>
    </div>
    <div class="card">
      <h2><span class="zh">本设备</span> / This device</h2>
      <dl class="facts">
        <dt>开始日期 / Started</dt>
        <dd>{{ created }}</dd>
        <dt>二维教程 / 2D tutorial</dt>
        <dd>{{ TUTORIAL_STATUS_LABEL[dataState.onboarding['2d'].status] }}</dd>
        <dt>空间教程 / AR tutorial</dt>
        <dd>{{ TUTORIAL_STATUS_LABEL[dataState.onboarding.ar.status] }}</dd>
      </dl>
      <p class="muted">进度只保存在本浏览器中。 / Progress is stored only in this browser.</p>
    </div>
  </section>
</template>
