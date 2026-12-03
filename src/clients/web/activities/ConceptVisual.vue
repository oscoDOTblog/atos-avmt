<script setup lang="ts">
// The referent of a concept: its picture when present, otherwise a temporary
// emoji placeholder (ADR 0006), or a counted set of dots for a quantity.
// Never text, so it can stand as a picture prompt or option.
import { computed } from 'vue';
import type { ExerciseConcept } from '../../../content/registry.js';

const props = defineProps<{ concept?: ExerciseConcept; quantity?: number; size?: 'option' | 'stage' }>();
const count = computed(() => props.quantity ?? (props.concept?.placeholder || props.concept?.image ? undefined : props.concept?.quantity));
</script>

<template>
  <span class="visual" :class="`visual--${size ?? 'option'}`" aria-hidden="true">
    <span v-if="count !== undefined" class="visual__dots" :data-count="count">
      <span v-for="n in count" :key="n" class="visual__dot" />
    </span>
    <img v-else-if="concept?.image" :src="concept.image" alt="" class="visual__image" />
    <span v-else-if="concept?.placeholder" class="visual__emoji" data-placeholder="true">{{ concept.placeholder }}</span>
  </span>
</template>
