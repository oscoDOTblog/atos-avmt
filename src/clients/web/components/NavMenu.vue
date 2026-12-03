<script setup lang="ts">
// Bilingual primary navigation (docs/V1_IMPLEMENTATION.md §2.2). Real links,
// so keyboard, screen readers and "open in new tab" work; locked routes stay
// reachable and explain why they are locked.
import { ROUTES, type RouteDef } from '../../../app/routes.js';
import { useWeb } from '../context.js';
import Bi from './Bi.vue';

const emit = defineEmits<{ navigate: [] }>();
const { router } = useWeb();

function go(event: MouseEvent, route: RouteDef): void {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
  event.preventDefault();
  router.navigate(route.id);
  emit('navigate');
}
</script>

<template>
  <nav class="nav" aria-label="主菜单 / Main menu">
    <ul>
      <li v-for="route in ROUTES" :key="route.id">
        <a
          :href="route.path"
          :aria-current="router.current.value.id === route.id ? 'page' : undefined"
          :data-testid="`nav-${route.id}`"
          :class="{ 'nav__link--locked': route.locked }"
          @click="go($event, route)"
        >
          <Bi :text="route.label" stacked />
          <span v-if="route.locked" class="nav__lock">
            <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14">
              <path fill="currentColor" d="M4 7V5a4 4 0 1 1 8 0v2h1v8H3V7h1zm2 0h4V5a2 2 0 1 0-4 0v2z" />
            </svg>
            <span class="visually-hidden">, 未开放 / Locked</span>
          </span>
        </a>
      </li>
    </ul>
  </nav>
</template>
