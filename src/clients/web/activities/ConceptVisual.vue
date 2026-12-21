<script setup lang="ts">
// The referent of a concept: its picture when present, otherwise a temporary
// emoji placeholder (ADR 0006), or a counted set of dots for a quantity.
// Never text, so it can stand as a picture prompt or option.
import { computed, ref, watch } from 'vue';
import type { ExerciseConcept } from '../../../content/registry.js';

import { PLACEHOLDER_EMOJI } from '../../../content/data/placeholders.js';

const props = defineProps<{ concept?: ExerciseConcept; quantity?: number; size?: 'option' | 'stage' }>();
const count = computed(() => props.quantity ?? (props.concept?.placeholder || props.concept?.image ? undefined : props.concept?.quantity));
const failed = ref(0);
watch(() => props.concept?.id, () => { failed.value = 0; });
const picture = computed(() => {
  const path = failed.value === 0 ? props.concept?.image : failed.value === 1 ? props.concept?.fallbackImage : undefined;
  return path && import.meta.env.BASE_URL + path.replace(/^\//, '');
});
const emoji = computed(() => props.concept?.placeholder ?? PLACEHOLDER_EMOJI[props.concept?.id ?? '']);
</script>

<template>
  <span class="visual" :class="`visual--${size ?? 'option'}`" aria-hidden="true">
    <span v-if="count !== undefined" class="visual__dots" :data-count="count">
      <span v-for="n in count" :key="n" class="visual__dot" />
    </span>
    <img v-else-if="picture" :key="picture" :src="picture" @error="failed++" alt="" class="visual__image" />
    <span v-else-if="emoji" class="visual__emoji" data-placeholder="true">{{ emoji }}</span>
  </span>
</template>
