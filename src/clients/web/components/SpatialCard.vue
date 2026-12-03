<script setup lang="ts">
// 空间学习 / Spatial Training entry (docs/V1_IMPLEMENTATION.md §2.1 step 4):
// first click prepares AR code and assets, a second explicit click enters.
import { computed, inject } from 'vue';
import { PREPARE_AR, useWeb } from '../context.js';
import { TUTORIAL_STATUS_LABEL } from '../labels.js';

const { arState, dataState } = useWeb();
const prepareAr = inject(PREPARE_AR, () => {});
const arTutorial = computed(() => TUTORIAL_STATUS_LABEL[dataState.value.onboarding.ar.status]);
</script>

<template>
  <section class="card" aria-labelledby="ar-title" data-testid="ar-card">
    <h2 id="ar-title"><span class="zh">空间学习</span> / Spatial Training</h2>
    <p v-if="arState.phase === 'checking'">检查设备 / Checking device…</p>
    <p v-else-if="arState.phase === 'unsupported'" data-testid="ar-unsupported">
      此浏览器不支持增强现实，可继续使用二维模式。 / AR is not available in this browser; 2D practice
      still works.
    </p>
    <template v-else>
      <p>先准备空间模式，再进入增强现实。 / Prepare spatial mode first, then enter AR.</p>
      <p class="muted">
        请清理周围空间，坐着或站着都可以。 / Clear the space around you; sitting or standing both work.
      </p>
      <div class="row">
        <button
          type="button"
          class="primary"
          data-testid="ar-prepare"
          :disabled="arState.phase !== 'available' && arState.phase !== 'error'"
          @click="prepareAr"
        >
          准备空间模式 / Prepare spatial mode
        </button>
      </div>
      <p v-if="arState.error" class="error" role="alert">{{ arState.error }}</p>
    </template>
    <p class="muted">
      空间教程 / AR tutorial: <span data-testid="ar-tutorial-status">{{ arTutorial }}</span>
    </p>
  </section>
</template>
