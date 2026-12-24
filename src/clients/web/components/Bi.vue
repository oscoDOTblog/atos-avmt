<script setup lang="ts">
// Bilingual label: Mandarin first (larger), English second.
import type { BilingualText } from '../../../app/routes.js';
import { vSpawn } from '../text-spawn.js';

/** `spawn`: the text decodes into place (ADR 0026). */
defineProps<{ text: BilingualText; stacked?: boolean; spawn?: boolean }>();
</script>

<template>
  <span class="bi" :class="{ 'bi--stacked': stacked }">
    <span v-spawn="spawn ? 0 : undefined" class="zh" lang="zh-Hans">{{ text.zh }}</span>
    <span class="bi__sep" aria-hidden="true"> / </span>
    <span v-spawn="spawn ? 1 : undefined" class="en" lang="en">{{ text.en }}</span>
  </span>
</template>
