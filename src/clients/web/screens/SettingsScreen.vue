<script setup lang="ts">
// 设置 / Settings (docs/ARCHITECTURE.md §5). Every change is validated by the
// local data service, saved after a short debounce and flushed on exit.
// Settings, learning progress and everything are reset separately, each after
// a confirmation.
import { computed, ref } from 'vue';
import {
  HEIGHT_LIMIT_M,
  HEIGHT_STEP_M,
  TEXT_SCALES,
  WORKSTATION_SCALES,
  type ArSettings,
  type SharedSettings,
  type WebSettings,
} from '../../../shared/storage/settings.js';
import BackupControls from '../components/BackupControls.vue';
import { useWeb } from '../context.js';
import { prefersReducedMotion } from '../../../shared/ui/reduced-motion.js';
import { APPEARANCE_OPTIONS, COLOR_SCHEME_OPTIONS } from '../../../shared/ui/schemes.js';


const { data, dataState, router, audio, audioState, assetUrl } = useWeb();
const AUDIO_LABEL = {
  idle: '待机 / Idle',
  loading: '加载中 / Loading',
  playing: '播放中 / Playing',
  error: '无法播放 / Playback failed',
} as const;
const settings = computed(() => dataState.value.settings);

interface Reset {
  id: 'settings' | 'progress' | 'all';
  label: string;
  about: string;
  question: string;
  run: () => Promise<boolean>;
}
const RESETS: readonly Reset[] = [
  {
    id: 'settings',
    label: '重置设置 / Reset settings',
    about: '恢复默认设置。学习记录和教程状态会保留。 / Restore default settings. Learning records and tutorial status are kept.',
    question: '确定要重置吗？ / Reset all settings?',
    run: () => data.resetSettings(),
  },
  {
    id: 'progress',
    label: '重置学习进度 / Reset learning progress',
    about: '清除所有课程的学习记录和回答，不能恢复。设置和教程状态会保留。 / Clear your progress and answers in every lesson. This cannot be undone. Settings and tutorial status are kept.',
    question: '清除所有学习进度？ / Clear all learning progress?',
    run: () => data.resetProgress(),
  },
  {
    id: 'all',
    label: '全部重置 / Factory reset',
    about: '清除学习进度、设置和教程状态，像第一次打开一样，不能恢复。 / Clear progress, settings and tutorial status, as if the app were new. This cannot be undone.',
    question: '清除全部数据，重新开始？ / Clear everything and start over?',
    run: () => data.factoryReset(),
  },
];
const confirming = ref<Reset['id'] | null>(null);
const outcome = ref<{ id: Reset['id']; ok: boolean } | null>(null);

const shared = <K extends keyof SharedSettings>(key: K, value: SharedSettings[K]) =>
  data.updateSettings('shared', { [key]: value } as Partial<SharedSettings>);
const web = <K extends keyof WebSettings>(key: K, value: WebSettings[K]) =>
  data.updateSettings('web', { [key]: value } as Partial<WebSettings>);
const ar = <K extends keyof ArSettings>(key: K, value: ArSettings[K]) =>
  data.updateSettings('ar', { [key]: value } as Partial<ArSettings>);

const animated = computed(() => !prefersReducedMotion(settings.value.shared.reducedMotion));
/** Stores a choice only where it differs from the device, which is followed otherwise. */
function setAnimated(on: boolean): void {
  const device = !prefersReducedMotion('system');
  shared('reducedMotion', on === device ? 'system' : on ? 'no-preference' : 'reduce');
}

const num = (event: Event) => Number((event.target as HTMLInputElement).value);
const checked = (event: Event) => (event.target as HTMLInputElement).checked;
const percent = (value: number) => `${Math.round(value * 100)}%`;
const cm = (metres: number) => `${metres > 0 ? '+' : ''}${(metres * 100).toFixed(1)} cm`;

function test(channel: 'effect' | 'voice'): void {
  audio.play(assetUrl('audio/chime.mp3'), channel).catch((error) => console.error('[AVMT] audio failed', error));
}

async function confirmReset(reset: Reset): Promise<void> {
  confirming.value = null;
  const ok = await reset.run();
  outcome.value = { id: reset.id, ok };
  // Home shows the welcome flow again, as on a first launch.
  if (ok && reset.id === 'all') router.navigate('home');
}

const storageLabel = computed(() => {
  switch (dataState.value.status) {
    case 'saved':
      return '已保存在本设备 / Saved on this device';
    case 'temporary':
      return '临时会话：关闭后不会保存 / Temporary session: nothing is saved';
    case 'invalid':
      return '本地数据无效，未做更改 / Stored data is invalid and was left untouched';
    case 'error':
      return '存储不可用 / Storage unavailable';
    default:
      return '加载中 / Loading';
  }
});
</script>

<template>
  <section class="screen" data-testid="settings-screen">
    <h1 tabindex="-1">
      <span class="zh" lang="zh-Hans">设置</span>
      <span class="en" lang="en">Settings</span>
    </h1>

    <fieldset class="card">
      <legend><span class="zh">声音</span> / Audio</legend>
      <label class="field field--stack">
        <span>总音量 / Master volume <output>{{ percent(settings.shared.masterVolume) }}</output></span>
        <input
          type="range" min="0" max="1" step="0.05" data-testid="volume"
          :value="settings.shared.masterVolume" @input="shared('masterVolume', num($event))"
        />
      </label>
      <label class="field field--stack">
        <span>音效 / Effects <output>{{ percent(settings.shared.effectsVolume) }}</output></span>
        <input
          type="range" min="0" max="1" step="0.05" data-testid="effects-volume"
          :value="settings.shared.effectsVolume" @input="shared('effectsVolume', num($event))"
        />
      </label>
      <label class="field field--stack">
        <span>语音 / Voice <output>{{ percent(settings.shared.voiceVolume) }}</output></span>
        <input
          type="range" min="0" max="1" step="0.05" data-testid="voice-volume"
          :value="settings.shared.voiceVolume" @input="shared('voiceVolume', num($event))"
        />
      </label>
      <div class="row">
        <button type="button" data-testid="audio-play" @click="test('effect')">试听音效 / Test effects</button>
        <button type="button" @click="test('voice')">试听语音 / Test voice</button>
        <button type="button" @click="audio.stop()">停止 / Stop</button>
        <span data-testid="audio-state" role="status">{{ AUDIO_LABEL[audioState] }}</span>
      </div>
    </fieldset>

    <fieldset class="card">
      <legend><span class="zh">学习辅助</span> / Learning aids</legend>
      <p class="muted" data-testid="pinyin-note">
        拼音提示：练习中按「拼」。用了提示的答案不算独立完成。 / Pinyin hint: press 拼 in an activity. Answers after a hint are not counted as independent.
      </p>
      <label class="field">
        <input
          type="checkbox" data-testid="timer-pressure"
          :checked="settings.shared.timerPressure" @change="shared('timerPressure', checked($event))"
        />
        <span>计时练习 / Timed practice <span class="muted">(学习时不计时 / never during learning)</span></span>
      </label>
    </fieldset>

    <fieldset class="card">
      <legend><span class="zh">显示与辅助功能</span> / Display and accessibility</legend>
      <div class="field field--stack" role="radiogroup" aria-labelledby="color-scheme-label">
        <span id="color-scheme-label">颜色主题 / Color scheme</span>
        <div class="scheme-grid">
          <label
            v-for="scheme in COLOR_SCHEME_OPTIONS" :key="scheme.id" class="scheme-option"
            :style="{ '--preview-primary': scheme.primary, '--preview-secondary': scheme.secondary }"
          >
            <input
              type="radio" name="color-scheme" :value="scheme.id" :data-testid="`color-scheme-${scheme.id}`"
              :checked="settings.shared.colorScheme === scheme.id" @change="shared('colorScheme', scheme.id)"
            />
            <span><span class="zh">{{ scheme.zh }}</span> / {{ scheme.en }}</span>
          </label>
        </div>
        <p class="muted" data-testid="color-scheme-detail">
          {{ COLOR_SCHEME_OPTIONS.find((s) => s.id === settings.shared.colorScheme)?.detail }}
        </p>
      </div>
      <div class="field field--stack" role="radiogroup" aria-labelledby="appearance-label">
        <span id="appearance-label">外观 / Appearance</span>
        <div class="row switcher">
          <label v-for="option in APPEARANCE_OPTIONS" :key="option.id" class="choice">
            <input
              type="radio" name="appearance" :value="option.id" :data-testid="`appearance-${option.id}`"
              :checked="settings.shared.appearance === option.id" @change="shared('appearance', option.id)"
            />
            <span>{{ option.zh }} / {{ option.en }}</span>
          </label>
        </div>
        <p class="muted">经典：深色背景上的浅色卡片。 / Classic: light cards on a dark backdrop.</p>
      </div>
      <div class="field field--stack" role="radiogroup" aria-label="文字大小 / Text size">
        <span>文字大小 / Text size</span>
        <div class="row switcher">
          <label v-for="scale in TEXT_SCALES" :key="scale" class="choice">
            <input
              type="radio" name="text-scale" :value="scale" :data-testid="`text-scale-${scale}`"
              :checked="settings.shared.textScale === scale" @change="shared('textScale', scale)"
            />
            <span>{{ Math.round(scale * 100) }}%</span>
          </label>
        </div>
      </div>
      <label class="field">
        <input type="checkbox" data-testid="animations" :checked="animated" @change="setAnimated(checked($event))" />
        <span>动画 / Animations</span>
      </label>
    </fieldset>

    <fieldset class="card">
      <legend><span class="zh">书写</span> / Writing (2D)</legend>
      <label class="field field--stack">
        <span>书写输入 / Writing input</span>
        <select
          data-testid="pen-preference" :value="settings.web.penPreference"
          @change="web('penPreference', ($event.target as HTMLSelectElement).value as WebSettings['penPreference'])"
        >
          <option value="auto">自动 / Auto</option>
          <option value="pen-only">仅限触控笔 / Pen only</option>
        </select>
      </label>
      <p class="muted">
        自动：检测到触控笔后，忽略手指触碰。 / Auto: once a pen is detected, finger contact is ignored.
      </p>
    </fieldset>

    <fieldset class="card">
      <legend><span class="zh">空间模式</span> / Spatial mode (AR)</legend>
      <label class="field field--stack">
        <span>惯用手 / Dominant hand</span>
        <select
          data-testid="dominant-hand" :value="settings.ar.dominantHand"
          @change="ar('dominantHand', ($event.target as HTMLSelectElement).value as ArSettings['dominantHand'])"
        >
          <option value="right">右手 / Right</option>
          <option value="left">左手 / Left</option>
        </select>
      </label>
      <p class="muted">两只手和两个控制器都始终可用。 / Both hands and both controllers always work.</p>
      <label class="field">
        <input type="checkbox" data-testid="haptics" :checked="settings.ar.haptics" @change="ar('haptics', checked($event))" />
        <span>震动反馈 / Haptics (when supported)</span>
      </label>
      <label class="field field--stack">
        <span>工作台高度 / Workstation height <output data-testid="height-value">{{ cm(settings.ar.heightOffset) }}</output></span>
        <input
          type="range" :min="-HEIGHT_LIMIT_M" :max="HEIGHT_LIMIT_M" :step="HEIGHT_STEP_M" data-testid="height-offset"
          :value="settings.ar.heightOffset" @input="ar('heightOffset', Math.round(num($event) / HEIGHT_STEP_M) * HEIGHT_STEP_M)"
        />
      </label>
      <label class="field field--stack">
        <span>工作台大小 / Workstation size</span>
        <select data-testid="workstation-scale" :value="settings.ar.scale" @change="ar('scale', num($event))">
          <option v-for="scale in WORKSTATION_SCALES" :key="scale" :value="scale">{{ Math.round(scale * 100) }}%</option>
        </select>
      </label>
    </fieldset>

    <section class="card" aria-labelledby="storage-title">
      <h2 id="storage-title"><span class="zh">本地存储</span> / Local storage</h2>
      <p data-testid="storage-status">{{ storageLabel }}</p>
      <BackupControls />
      <dl v-if="dataState.profile" class="facts">
        <dt>档案 / Profile</dt>
        <dd data-testid="profile-id">{{ dataState.profile.id.slice(0, 8) }}</dd>
        <dt>创建 / Created</dt>
        <dd data-testid="profile-created">{{ dataState.profile.createdAt }}</dd>
      </dl>
      <p class="muted">数据只保存在本浏览器，不会自动同步到其他设备。 / Data stays in this browser and is not synced to other devices.</p>
    </section>

    <section class="card" aria-labelledby="reset-title">
      <h2 id="reset-title"><span class="zh">重置</span> / Reset</h2>
      <div v-for="reset in RESETS" :key="reset.id" class="reset" :data-testid="`reset-card-${reset.id}`">
        <p>{{ reset.about }}</p>
        <div v-if="confirming !== reset.id" class="row">
          <button type="button" :data-testid="`reset-${reset.id}`" @click="confirming = reset.id; outcome = null">{{ reset.label }}</button>
          <span v-if="outcome?.id === reset.id && outcome.ok" role="status" data-testid="reset-done">已重置 / Reset</span>
          <span v-else-if="outcome?.id === reset.id" role="alert" data-testid="reset-failed">没有重置，请再试一次。 / Not reset. Please try again.</span>
        </div>
        <div v-else class="row" role="alertdialog" :aria-labelledby="`reset-confirm-${reset.id}`">
          <span :id="`reset-confirm-${reset.id}`">{{ reset.question }}</span>
          <button type="button" class="primary" data-testid="reset-confirm" @click="confirmReset(reset)">确认 / Confirm</button>
          <button type="button" @click="confirming = null">取消 / Cancel</button>
        </div>
      </div>
    </section>
  </section>
</template>

<style scoped>
.reset + .reset {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line, currentColor);
}
</style>
