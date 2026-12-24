<script setup lang="ts">
// Activity control icons. Inside activities, controls are shown as icons
// (with bilingual accessible names on the buttons), never English text.
export type IconName =
  | 'sound' | 'pause' | 'play' | 'hint' | 'skip' | 'close' | 'next' | 'previous' | 'check' | 'cross' | 'again' | 'mute'
  | 'undo' | 'clear' | 'zoom-in' | 'zoom-out' | 'turn' | 'write' | 'basket';

defineProps<{ name: IconName; size?: number }>();
</script>

<template>
  <svg class="act-icon" :width="size ?? 24" :height="size ?? 24" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <template v-if="name === 'sound'">
      <path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z" />
      <path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />
    </template>
    <template v-else-if="name === 'mute'">
      <path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z" />
      <path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M16 9l5 6M21 9l-5 6" />
    </template>
    <path v-else-if="name === 'pause'" fill="currentColor" d="M6 5h4v14H6zM14 5h4v14h-4z" />
    <path v-else-if="name === 'play'" fill="currentColor" d="M7 4l13 8-13 8z" />
    <template v-else-if="name === 'hint'">
      <path fill="currentColor" d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z" />
      <path fill="currentColor" d="M9 19h6v2H9z" />
    </template>
    <path v-else-if="name === 'skip'" fill="currentColor" d="M5 5l9 7-9 7zM16 5h3v14h-3z" />
    <path v-else-if="name === 'close'" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" d="M6 6l12 12M18 6L6 18" />
    <path v-else-if="name === 'next'" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="M5 12h13M13 6l6 6-6 6" />
    <path v-else-if="name === 'previous'" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="M19 12H6M11 6l-6 6 6 6" />
    <path v-else-if="name === 'check'" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="M4 12.5l5 5L20 6.5" />
    <path v-else-if="name === 'cross'" stroke="currentColor" stroke-width="3" stroke-linecap="round" d="M6 6l12 12M18 6L6 18" />
    <path v-else-if="name === 'undo'" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
    <template v-else-if="name === 'clear'">
      <path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />
    </template>
    <path v-else-if="name === 'zoom-in'" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 1 0 0-13M15.5 15.5L21 21M10.5 7.5v6M7.5 10.5h6" />
    <path v-else-if="name === 'zoom-out'" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 1 0 0-13M15.5 15.5L21 21M7.5 10.5h6" />
    <path v-else-if="name === 'write'" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="M4 20l1-5L16 4l4 4L9 19zM13.5 6.5l4 4" />
    <path v-else-if="name === 'turn'" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="M8 15.5c-3-.6-5-1.9-5-3.5C3 9.8 7 8 12 8s9 1.8 9 4-4 4-9 4M15 12.5L11.5 16l3.5 3.5" />
    <path v-else-if="name === 'basket'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M3 10h18l-2 10H5zM7 10a5 6 0 0 1 10 0M9 13.5v3M12 13.5v3M15 13.5v3" />
    <path v-else-if="name === 'again'" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" />
  </svg>
</template>
