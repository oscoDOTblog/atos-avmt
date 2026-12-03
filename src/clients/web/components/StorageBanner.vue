<script setup lang="ts">
// Explicit storage status (docs/ARCHITECTURE.md §4.1, §5): never imply that
// temporary or failed data is saved.
import { computed } from 'vue';
import { useWeb } from '../context.js';

const { data, dataState } = useWeb();

const message = computed(() => {
  const state = dataState.value;
  if (state.status === 'temporary') {
    return '临时会话：关闭后不会保存 / Temporary session: nothing is saved after closing';
  }
  if (state.status === 'invalid') {
    return '部分本地数据无效，已保留原样，未做更改 / Some stored data is invalid and was left untouched';
  }
  if (state.status === 'error') return '存储不可用，不会保存 / Storage unavailable: nothing is saved';
  if (state.saveFailed) return '保存失败 / Saving failed';
  return null;
});
</script>

<template>
  <div v-if="message" class="banner banner--warn" role="status" data-testid="storage-banner">
    <span>{{ message }}</span>
    <button v-if="dataState.saveFailed" type="button" @click="data.flush()">
      重试 / Retry
    </button>
  </div>
</template>
