<script setup lang="ts">
// Bilingual label: Mandarin first (larger), English second.
import type { BilingualText } from '../../../app/routes.js';

defineProps<{ text: BilingualText; stacked?: boolean }>();
</script>

<template>
  <span class="bi" :class="{ 'bi--stacked': stacked }">
    <span class="zh" lang="zh-Hans">{{ text.zh }}</span>
    <span class="bi__sep" aria-hidden="true"> / </span>
    <span class="en" lang="en">{{ text.en }}</span>
  </span>
</template>
