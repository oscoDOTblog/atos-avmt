<script setup lang="ts">
// The pitch shape of one or more syllables (ADR 0025).
import { computed } from 'vue';
import type { Tone } from '../../../core/activities/tones.js';
import { drawTones } from '../../../shared/ui/tone-contour.js';

const props = defineProps<{ tones: readonly Tone[] }>();
const drawing = computed(() => drawTones(props.tones));
</script>

<template>
  <svg class="tone-shape" :viewBox="`0 0 ${drawing.width} ${drawing.height}`" :style="{ aspectRatio: `${drawing.width} / ${drawing.height}` }" aria-hidden="true">
    <line v-for="y in drawing.guides" :key="y" class="tone-shape__guide" x1="0" :x2="drawing.width" :y1="y" :y2="y" />
    <template v-for="(points, i) in drawing.shapes" :key="i">
      <circle v-if="points.length === 1" class="tone-shape__dot" :cx="points[0][0]" :cy="points[0][1]" r="7" />
      <polyline v-else class="tone-shape__line" :points="points.map((p) => p.join(',')).join(' ')" />
    </template>
  </svg>
</template>
