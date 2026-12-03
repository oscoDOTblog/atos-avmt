<script setup lang="ts">
// 书写练习 / Writing Practice (M1: drawing surface only; character content and
// stroke evaluation arrive with the curriculum in M3).
import { computed } from 'vue';
import DrawingPad from '../components/DrawingPad.vue';
import { useWeb } from '../context.js';

const { dataState } = useWeb();
const penOnly = computed(() => dataState.value.settings.web.penPreference === 'pen-only');
</script>

<template>
  <section class="screen" data-testid="writing-screen">
    <h1 tabindex="-1">
      <span class="zh" lang="zh-Hans">书写练习</span>
      <span class="en" lang="en">Writing Practice</span>
    </h1>
    <div class="card">
      <p>用触控笔、手指或鼠标在格子里书写。 / Write in the grid with a stylus, finger or mouse.</p>
      <p v-if="penOnly" class="muted" data-testid="pen-only-note">
        仅限触控笔：手指触碰不会留下笔迹。 / Pen only: finger contact does not draw.
      </p>
      <p class="muted">汉字练习将在课程上线后加入。 / Character exercises arrive with the lessons.</p>
      <DrawingPad :pen-only="penOnly" show-stats />
    </div>
  </section>
</template>
