<script setup lang="ts">
// M0 technical-validation shell. Not the M1 navigation/home screen: it hosts
// one probe per M0 capability (AR entry, Chinese glyphs, drawing, audio,
// local persistence). See docs/test-results/ for what has been verified.
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue';
import type { ArSessionController, ArSessionState } from '../../app/ar-session.js';
import type { AudioService, AudioState } from '../../shared/audio.js';
import type { LocalStore } from '../../shared/storage/local-store.js';
import {
  InvalidRecordError,
  loadOrCreateProfile,
  loadSettings,
  saveSettings,
  type Profile,
  type SharedSettings,
} from '../../shared/storage/profile.js';
import DrawingPad from './components/DrawingPad.vue';

const props = defineProps<{
  ar: ArSessionController;
  audio: AudioService;
  audioState: { value: AudioState };
  openStore: () => Promise<LocalStore>;
  chimeUrl: string;
  autoPreloadAr: boolean;
}>();

const GLYPH_SAMPLE = '欢迎 你好 汉字 一二三十 人大小口山木日月 书写 声音';
const PINYIN_SAMPLE = 'huān yíng · nǐ hǎo · lǜ · nǚ · Mǎ';

// ---- AR -------------------------------------------------------------------
const arState = shallowRef<Readonly<ArSessionState>>(props.ar.snapshot);
const sceneHost = ref<HTMLElement | null>(null);
const showScene = computed(() =>
  ['loading', 'ready', 'entering', 'active'].includes(arState.value.phase),
);
let unsubscribeAr: () => void = () => {};

function prepareAr(): void {
  if (sceneHost.value) void props.ar.preload(sceneHost.value);
}

// ---- Fonts ----------------------------------------------------------------
const fontStatus = ref('检查中 / checking');

async function probeFont(): Promise<void> {
  try {
    const faces = await document.fonts.load('24px "AVMT SC"', GLYPH_SAMPLE);
    fontStatus.value =
      faces.length > 0
        ? '已加载内置字体 / Bundled font loaded'
        : '使用系统字体 / System fallback';
  } catch {
    fontStatus.value = '字体检查失败 / Font check failed';
  }
}

// ---- Storage --------------------------------------------------------------
const storage = reactive({
  status: 'loading' as 'loading' | 'saved' | 'temporary' | 'invalid' | 'error',
  profile: null as Profile | null,
  settings: null as SharedSettings | null,
  saveError: false,
});
let store: LocalStore | null = null;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

async function initStorage(): Promise<void> {
  try {
    store = await props.openStore();
    storage.profile = await loadOrCreateProfile(store, {
      now: () => new Date(),
      uuid: () => crypto.randomUUID(),
    });
    storage.settings = await loadSettings(store);
    props.audio.setVolume(storage.settings.masterVolume);
    storage.status = store.persistent ? 'saved' : 'temporary';
  } catch (error) {
    console.error('[AVMT] storage init failed', error);
    storage.status = error instanceof InvalidRecordError ? 'invalid' : 'error';
  }
}

async function flushSettings(): Promise<void> {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  if (!store || !storage.settings) return;
  try {
    await saveSettings(store, { ...storage.settings });
    storage.saveError = false;
  } catch (error) {
    console.error('[AVMT] settings save failed', error);
    storage.saveError = true;
  }
}

watch(
  () => storage.settings && { ...storage.settings },
  (next, previous) => {
    if (!next || !previous) return;
    props.audio.setVolume(next.masterVolume);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void flushSettings(), 250);
  },
);

const storageLabel = computed(() => {
  switch (storage.status) {
    case 'loading':
      return '加载中 / Loading';
    case 'saved':
      return '已保存在本设备 / Saved on this device';
    case 'temporary':
      return '临时会话：关闭后不会保存 / Temporary session: nothing is saved';
    case 'invalid':
      return '本地数据无效，未做更改 / Stored data is invalid and was left untouched';
    default:
      return '存储不可用 / Storage unavailable';
  }
});

// ---- Audio ----------------------------------------------------------------
const audioLabel = computed(() => {
  switch (props.audioState.value) {
    case 'loading':
      return '加载中 / Loading';
    case 'playing':
      return '播放中 / Playing';
    case 'error':
      return '无法播放 / Playback failed';
    default:
      return '待机 / Idle';
  }
});

function playChime(): void {
  props.audio.play(props.chimeUrl).catch((error) => {
    console.error('[AVMT] audio failed', error);
  });
}

// ---- Lifecycle ------------------------------------------------------------
function onPageHide(): void {
  void flushSettings();
}

onMounted(async () => {
  unsubscribeAr = props.ar.subscribe((state) => (arState.value = state));
  window.addEventListener('pagehide', onPageHide);
  void probeFont();
  void initStorage();
  await props.ar.detect();
  if (props.autoPreloadAr && props.ar.snapshot.phase === 'available') {
    prepareAr();
  }
});

onBeforeUnmount(() => {
  unsubscribeAr();
  window.removeEventListener('pagehide', onPageHide);
  void flushSettings();
});
</script>

<template>
  <main class="shell" :aria-hidden="showScene ? 'true' : undefined">
    <header class="shell__header">
      <p class="eyebrow">M0 技术验证 / Technical validation</p>
      <h1>
        <span class="zh">轻松学中文</span>
        <span class="en">A Very Mandarin Time</span>
      </h1>
    </header>

    <section class="card" aria-labelledby="ar-title" data-testid="ar-card">
      <h2 id="ar-title"><span class="zh">空间学习</span> / Spatial Training</h2>
      <p v-if="arState.phase === 'checking'">检查设备 / Checking device…</p>
      <p v-else-if="arState.phase === 'unsupported'" data-testid="ar-unsupported">
        此浏览器不支持增强现实，可继续使用二维模式。 / AR is not available in this
        browser; 2D practice still works.
      </p>
      <template v-else>
        <p>
          先准备空间模式，再进入增强现实。 / Prepare spatial mode first, then
          enter AR.
        </p>
        <button
          type="button"
          class="primary"
          data-testid="ar-prepare"
          :disabled="arState.phase !== 'available' && arState.phase !== 'error'"
          @click="prepareAr"
        >
          准备空间模式 / Prepare spatial mode
        </button>
        <p v-if="arState.error" class="error" role="alert">{{ arState.error }}</p>
      </template>
      <p class="muted">
        完成次数 / Completed AR sessions:
        <span data-testid="ar-cycles">{{ arState.completedCycles }}</span>
      </p>
    </section>

    <section class="card" aria-labelledby="glyph-title">
      <h2 id="glyph-title"><span class="zh">中文字形</span> / Chinese glyphs</h2>
      <p class="hanzi" lang="zh-Hans" data-testid="glyph-sample">{{ GLYPH_SAMPLE }}</p>
      <p v-if="storage.settings?.pinyin ?? true" class="pinyin" lang="zh-Latn-pinyin">
        {{ PINYIN_SAMPLE }}
      </p>
      <p class="muted" data-testid="font-status">{{ fontStatus }}</p>
    </section>

    <section class="card" aria-labelledby="draw-title">
      <h2 id="draw-title"><span class="zh">书写</span> / Drawing</h2>
      <p>用触控笔、手指或鼠标书写。 / Write with a stylus, finger or mouse.</p>
      <DrawingPad />
    </section>

    <section class="card" aria-labelledby="audio-title">
      <h2 id="audio-title"><span class="zh">声音</span> / Audio</h2>
      <div class="row">
        <button type="button" data-testid="audio-play" @click="playChime">
          播放 / Play
        </button>
        <button type="button" @click="audio.stop()">停止 / Stop</button>
        <span data-testid="audio-state">{{ audioLabel }}</span>
      </div>
      <label v-if="storage.settings" class="field">
        <span>音量 / Volume</span>
        <input
          v-model.number="storage.settings.masterVolume"
          data-testid="volume"
          type="range"
          min="0"
          max="1"
          step="0.05"
        />
        <output>{{ Math.round(storage.settings.masterVolume * 100) }}%</output>
      </label>
    </section>

    <section class="card" aria-labelledby="storage-title">
      <h2 id="storage-title"><span class="zh">本地存储</span> / Local storage</h2>
      <p data-testid="storage-status" :class="{ error: storage.status !== 'saved' && storage.status !== 'loading' }">
        {{ storageLabel }}
      </p>
      <p v-if="storage.saveError" class="error" role="alert">
        保存失败，请重试 / Save failed, please retry
      </p>
      <label v-if="storage.settings" class="field">
        <input v-model="storage.settings.pinyin" data-testid="pinyin" type="checkbox" />
        <span>拼音辅助 / Pinyin assistance</span>
      </label>
      <dl v-if="storage.profile" class="facts">
        <dt>档案 / Profile</dt>
        <dd data-testid="profile-id">{{ storage.profile.id.slice(0, 8) }}</dd>
        <dt>创建 / Created</dt>
        <dd data-testid="profile-created">{{ storage.profile.createdAt }}</dd>
      </dl>
    </section>
  </main>

  <div v-show="showScene" class="scene">
    <div ref="sceneHost" class="scene__host" />
    <div class="scene__bar" role="toolbar" aria-label="空间模式 / Spatial mode">
      <span class="scene__status" data-testid="ar-phase">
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
        @click="ar.enter()"
      >
        进入增强现实 / Enter AR
      </button>
      <button v-if="arState.phase === 'active'" type="button" data-testid="ar-exit" @click="ar.exit()">
        退出 / Exit AR
      </button>
      <button v-if="arState.phase === 'ready'" type="button" data-testid="ar-back" @click="ar.cancel()">
        返回 / Back
      </button>
      <p v-if="arState.error" class="error" role="alert">{{ arState.error }}</p>
    </div>
  </div>
</template>
