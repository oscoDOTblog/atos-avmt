<script setup lang="ts">
// Development diagnostics (docs/ARCHITECTURE.md §5). Shown in development or
// with ?debug=1; local display only, nothing is uploaded.
import { onMounted, ref } from 'vue';
import { useWeb } from '../context.js';

const { router, arState, dataState, audioState, capabilities } = useWeb();
const fontStatus = ref('检查中 / checking');
const serviceWorker = ref('-');

onMounted(async () => {
  serviceWorker.value =
    'serviceWorker' in navigator
      ? navigator.serviceWorker.controller
        ? 'controlling'
        : 'not controlling'
      : 'unsupported';
  try {
    const faces = await document.fonts.load('24px "AVMT SC"', '汉字');
    fontStatus.value = faces.length > 0 ? 'Bundled font loaded' : 'System fallback';
  } catch {
    fontStatus.value = 'Font check failed';
  }
});
</script>

<template>
  <details class="debug" data-testid="debug-panel">
    <summary>诊断 / Diagnostics</summary>
    <dl class="facts">
      <dt>Route</dt>
      <dd data-testid="debug-route">{{ router.current.value.path }}</dd>
      <dt>AR</dt>
      <dd data-testid="debug-ar">{{ arState.phase }} · cycles {{ arState.completedCycles }}</dd>
      <dt>Storage</dt>
      <dd data-testid="debug-storage">
        {{ dataState.status }}{{ dataState.dirty ? ' · dirty' : '' }}{{ dataState.saveFailed ? ' · save failed' : '' }}
      </dd>
      <dt>Tutorials</dt>
      <dd>2D {{ dataState.onboarding['2d'].status }} · AR {{ dataState.onboarding.ar.status }}</dd>
      <dt>Audio</dt>
      <dd>{{ audioState }}</dd>
      <dt>Input</dt>
      <dd>
        touch {{ capabilities.touch }} · fine {{ capabilities.finePointer }} · pen {{ capabilities.penSeen }}
      </dd>
      <dt>Font</dt>
      <dd data-testid="font-status">{{ fontStatus }}</dd>
      <dt>Service worker</dt>
      <dd>{{ serviceWorker }}</dd>
    </dl>
  </details>
</template>
