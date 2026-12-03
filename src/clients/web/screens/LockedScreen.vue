<script setup lang="ts">
// Locked learning route: explains why, never shows placeholder scores.
import Bi from '../components/Bi.vue';
import { useWeb } from '../context.js';

const { router } = useWeb();
const route = router.current;
</script>

<template>
  <section class="screen" data-testid="locked-screen">
    <h1 tabindex="-1"><Bi :text="route.label" stacked /></h1>
    <div class="card">
      <p class="locked-note">
        <svg aria-hidden="true" viewBox="0 0 16 16" width="20" height="20">
          <path fill="currentColor" d="M4 7V5a4 4 0 1 1 8 0v2h1v8H3V7h1zm2 0h4V5a2 2 0 1 0-4 0v2z" />
        </svg>
        <span data-testid="locked-reason">
          <span lang="zh-Hans" class="zh">{{ route.locked?.zh }}</span>
          <span lang="en" class="en">{{ route.locked?.en }}</span>
        </span>
      </p>
      <div class="row">
        <button type="button" @click="router.navigate('home')">返回主页 / Back to Home</button>
      </div>
    </div>
  </section>
</template>
