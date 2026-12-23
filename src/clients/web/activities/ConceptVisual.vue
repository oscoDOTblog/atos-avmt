<script setup lang="ts">
// The referent of a concept: its picture or demonstration (ADR 0017) when
// present, otherwise a temporary emoji placeholder (ADR 0006), or a counted
// set of dots for a quantity (an empty ring for zero).
// With `turnable`, a word with an original model shows the object itself, to
// turn by dragging (ADR 0021).
// Never text, so it can stand as a picture prompt or option.
import { computed, ref, watch } from 'vue';
import type { ExerciseConcept } from '../../../content/registry.js';
import { useWeb } from '../context.js';
import ObjectView from '../viewer/ObjectView.vue';
import ConceptDemonstration from './ConceptDemonstration.vue';

import { PLACEHOLDER_EMOJI } from '../../../content/data/placeholders.js';

const props = defineProps<{ concept?: ExerciseConcept; quantity?: number; size?: 'option' | 'stage'; /** Starts a demonstration again when it changes. */ play?: number; paused?: boolean; turnable?: boolean }>();
const { assetUrl } = useWeb();
const count = computed(() => props.quantity ?? (props.concept?.placeholder || props.concept?.image ? undefined : props.concept?.quantity));
const flat = ref(false);
const model = computed(() => (props.turnable && !flat.value && count.value === undefined ? props.concept?.model : undefined));
const failed = ref(0);
const demonstrationFailed = ref(false);
watch(() => props.concept?.id, () => { failed.value = 0; demonstrationFailed.value = false; });
const demonstration = computed(() => {
  const path = demonstrationFailed.value ? undefined : props.concept?.demonstration;
  return path && assetUrl(path);
});
const picture = computed(() => {
  const path = failed.value === 0 ? props.concept?.image : failed.value === 1 ? props.concept?.fallbackImage : undefined;
  return path && import.meta.env.BASE_URL + path.replace(/^\//, '');
});
const emoji = computed(() => props.concept?.placeholder ?? PLACEHOLDER_EMOJI[props.concept?.id ?? '']);
</script>

<template>
  <span class="visual" :class="[`visual--${size ?? 'option'}`, { 'visual--turnable': model }]" aria-hidden="true">
    <span v-if="count !== undefined" class="visual__dots" :data-count="count">
      <span v-if="count === 0" class="visual__zero" />
      <span v-for="n in count" :key="n" class="visual__dot" />
    </span>
    <ObjectView v-else-if="model" :model="model" tile @failed="flat = true">
      <img v-if="picture" :key="picture" :src="picture" @error="failed++" alt="" class="visual__image" />
      <span v-else-if="emoji" class="visual__emoji" data-placeholder="true">{{ emoji }}</span>
    </ObjectView>
    <img v-else-if="picture" :key="picture" :src="picture" @error="failed++" alt="" class="visual__image" />
    <ConceptDemonstration v-else-if="demonstration" :key="demonstration" :url="demonstration" :play="play" :paused="paused" @failed="demonstrationFailed = true" />
    <span v-else-if="emoji" class="visual__emoji" data-placeholder="true">{{ emoji }}</span>
  </span>
</template>
