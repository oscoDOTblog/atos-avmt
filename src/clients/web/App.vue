<script setup lang="ts">
// 2D application shell: header, bilingual navigation, route screens, storage
// and update banners, the spatial-mode overlay and dev diagnostics.
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch, watchEffect, type Component } from 'vue';
import type { RouteId } from '../../app/routes.js';
import type { AppUpdate } from '../../pwa/register.js';
import DebugPanel from './components/DebugPanel.vue';
import NavMenu from './components/NavMenu.vue';
import StorageBanner from './components/StorageBanner.vue';
import { COLOR_SCHEME_OPTIONS, LIGHT_CHROME } from './labels.js';
import { PREPARE_AR, useWeb } from './context.js';
import HomeScreen from './screens/HomeScreen.vue';
import FoundationsScreen from './screens/FoundationsScreen.vue';
import LockedScreen from './screens/LockedScreen.vue';
import ProgressScreen from './screens/ProgressScreen.vue';
import SettingsScreen from './screens/SettingsScreen.vue';
import TutorialScreen from './screens/TutorialScreen.vue';
import WelcomeScreen from './screens/WelcomeScreen.vue';
import WritingScreen from './screens/WritingScreen.vue';

const props = defineProps<{ updates: AppUpdate; autoPreloadAr: boolean }>();
const { ar, arState, data, dataState, prompts, router, debug } = useWeb();

const SCREENS: Record<RouteId, Component> = {
  home: HomeScreen,
  foundations: FoundationsScreen,
  training: LockedScreen,
  practice: LockedScreen,
  writing: WritingScreen,
  assessment: LockedScreen,
  progress: ProgressScreen,
  settings: SettingsScreen,
  tutorial: TutorialScreen,
};

const route = router.current;
const menuOpen = ref(false);
const updateReady = ref(false);
const mainEl = ref<HTMLElement | null>(null);

// First launch: the home route shows the welcome flow until the 2D
// onboarding has been started or skipped.
const showWelcome = computed(
  () =>
    route.value.id === 'home' &&
    dataState.value.status !== 'loading' &&
    dataState.value.onboarding['2d'].status === 'not-started',
);
const screen = computed(() => (showWelcome.value ? WelcomeScreen : SCREENS[route.value.id]));

// ---- Display settings -----------------------------------------------------
// Light/dark: an explicit setting wins; `system` follows the OS and updates
// live. The resolved mode is always written to <html data-mode>.
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const systemDark = ref(darkQuery.matches);
const onSystemChange = (event: MediaQueryListEvent) => (systemDark.value = event.matches);
darkQuery.addEventListener('change', onSystemChange);
const mode = computed<'light' | 'dark' | 'classic'>(() => {
  const appearance = dataState.value.settings.shared.appearance;
  if (appearance === 'system') return systemDark.value ? 'dark' : 'light';
  return appearance;
});
// The header button flips between light and dark (classic counts as dark).
function toggleMode(): void {
  data.updateSettings('shared', { appearance: mode.value === 'light' ? 'dark' : 'light' });
}

watchEffect(() => {
  const shared = dataState.value.settings.shared;
  const root = document.documentElement;
  root.style.setProperty('--text-scale', String(shared.textScale));
  const scheme = dataState.value.settings.shared.colorScheme;
  const option = COLOR_SCHEME_OPTIONS.find((candidate) => candidate.id === scheme) ?? COLOR_SCHEME_OPTIONS[0];
  root.dataset.scheme = option.id;
  root.dataset.look = option.look;
  root.dataset.mode = mode.value;
  const chrome = mode.value === 'light' ? LIGHT_CHROME[option.look] : option.chrome;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', chrome);
  if (shared.reducedMotion === 'system') delete root.dataset.motion;
  else root.dataset.motion = shared.reducedMotion;
});

// ---- Route lifecycle --------------------------------------------------------
watch(
  () => route.value.id,
  async () => {
    menuOpen.value = false;
    prompts.stop();
    void data.flush();
    await nextTick();
    mainEl.value?.querySelector<HTMLElement>('h1')?.focus();
  },
);

// ---- Spatial mode -----------------------------------------------------------
const sceneHost = ref<HTMLElement | null>(null);
const showScene = computed(() =>
  ['loading', 'ready', 'entering', 'active'].includes(arState.value.phase),
);

function prepareAr(): void {
  if (sceneHost.value) void ar.preload(sceneHost.value);
}
provide(PREPARE_AR, prepareAr);

function enterAr(): void {
  // requestSession runs synchronously inside enter(); checkpoint afterwards.
  void ar.enter();
  prompts.stop();
  void data.flush();
}

watch(
  () => arState.value.phase,
  async (phase, previous) => {
    if (phase === 'available' && previous !== 'checking') {
      // Back from spatial mode: the route is unchanged; restore focus.
      await nextTick();
      mainEl.value?.querySelector<HTMLElement>('h1')?.focus();
    }
  },
);

let stopUpdates: () => void = () => {};
onMounted(async () => {
  stopUpdates = props.updates.subscribe((ready) => (updateReady.value = ready));
  await ar.detect();
  if (props.autoPreloadAr && ar.snapshot.phase === 'available') prepareAr();
});
onBeforeUnmount(() => {
  stopUpdates();
  darkQuery.removeEventListener('change', onSystemChange);
});
</script>

<template>
  <div class="app" :aria-hidden="showScene ? 'true' : undefined" :inert="showScene || undefined">
    <a class="skip-link" href="#main">跳到内容 / Skip to content</a>
    <header class="topbar">
      <a href="/" class="brand" @click.prevent="router.navigate('home')">
        <span class="zh" lang="zh-Hans">轻松学中文</span>
        <span class="en" lang="en">A Very Mandarin Time</span>
      </a>
      <div class="topbar__actions">
        <button
          type="button"
          class="topbar__mode"
          :aria-pressed="mode !== 'light'"
          data-testid="mode-toggle"
          title="深色模式 / Dark mode"
          @click="toggleMode"
        >
          <svg v-if="mode !== 'light'" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path fill="currentColor" d="M21 14.5A9 9 0 0 1 9.5 3a9 9 0 1 0 11.5 11.5z" />
          </svg>
          <svg v-else viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <circle cx="12" cy="12" r="4.5" fill="currentColor" />
            <path
              stroke="currentColor" stroke-width="2" stroke-linecap="round"
              d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"
            />
          </svg>
          <span class="visually-hidden">深色模式 / Dark mode</span>
        </button>
        <button
          type="button"
          class="topbar__menu"
          aria-controls="main-menu"
          :aria-expanded="menuOpen"
          data-testid="menu-toggle"
          @click="menuOpen = !menuOpen"
        >
          菜单 / Menu
        </button>
      </div>
    </header>

    <div class="layout">
      <div id="main-menu" class="layout__nav" :class="{ 'layout__nav--open': menuOpen }">
        <NavMenu @navigate="menuOpen = false" />
      </div>
      <main id="main" ref="mainEl" class="layout__main">
        <StorageBanner />
        <div v-if="updateReady" class="banner" role="status" data-testid="update-banner">
          <span>有新版本 / An update is ready</span>
          <button type="button" @click="updates.apply()">重新加载 / Reload</button>
        </div>
        <div v-if="dataState.status === 'loading'" class="card" aria-busy="true">
          <span>加载中 / Loading…</span>
          <span class="loader" aria-hidden="true"><span class="loader__block" /></span>
        </div>
        <component :is="screen" v-else :key="showWelcome ? 'welcome' : route.id" />
        <DebugPanel v-if="debug" />
      </main>
    </div>
  </div>

  <div v-show="showScene" class="scene">
    <div ref="sceneHost" class="scene__host" />
    <div class="scene__bar" role="toolbar" aria-label="空间模式 / Spatial mode">
      <span class="scene__status" data-testid="ar-phase" role="status">
        <template v-if="arState.phase === 'loading'">加载中 / Loading…</template>
        <template v-else-if="arState.phase === 'ready'">已就绪 / Ready</template>
        <template v-else-if="arState.phase === 'entering'">进入中 / Entering…</template>
        <template v-else-if="arState.phase === 'active'">增强现实中 / In AR</template>
      </span>
      <button
        v-if="arState.phase === 'ready'"
        type="button"
        class="primary"
        data-testid="ar-enter"
        @click="enterAr"
      >
        进入增强现实 / Enter AR
      </button>
      <button v-if="arState.phase === 'active'" type="button" data-testid="ar-exit" @click="ar.exit()">
        退出 / Exit AR
      </button>
      <button v-if="arState.phase === 'ready'" type="button" data-testid="ar-back" @click="ar.cancel()">
        返回二维 / Back to 2D
      </button>
      <p v-if="arState.error" class="error" role="alert">{{ arState.error }}</p>
    </div>
  </div>
</template>
