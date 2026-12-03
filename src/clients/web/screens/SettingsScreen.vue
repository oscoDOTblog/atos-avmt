<script setup lang="ts">
// 设置 / Settings (docs/ARCHITECTURE.md §5). Every change is validated by the
// local data service, saved after a short debounce and flushed on exit.
// Reset settings is separate from learning data and needs confirmation.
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
import { useWeb } from '../context.js';
import { COLOR_SCHEME_OPTIONS } from '../labels.js';

const APPEARANCE_OPTIONS = [
  { id: 'system', label: '跟随系统 / System' },
  { id: 'light', label: '浅色 / Light' },
  { id: 'dark', label: '深色 / Dark' },
  { id: 'classic', label: '经典 / Classic' },
] as const;

const { data, dataState, audio, audioState, assetUrl } = useWeb();
const AUDIO_LABEL = {
  idle: '待机 / Idle',
  loading: '加载中 / Loading',
  playing: '播放中 / Playing',
  error: '无法播放 / Playback failed',
} as const;
const settings = computed(() => dataState.value.settings);
const confirmingReset = ref(false);
const resetDone = ref(false);

const shared = <K extends keyof SharedSettings>(key: K, value: SharedSettings[K]) =>
  data.updateSettings('shared', { [key]: value } as Partial<SharedSettings>);
const web = <K extends keyof WebSettings>(key: K, value: WebSettings[K]) =>
  data.updateSettings('web', { [key]: value } as Partial<WebSettings>);
const ar = <K extends keyof ArSettings>(key: K, value: ArSettings[K]) =>
  data.updateSettings('ar', { [key]: value } as Partial<ArSettings>);

const num = (event: Event) => Number((event.target as HTMLInputElement).value);
const checked = (event: Event) => (event.target as HTMLInputElement).checked;
const percent = (value: number) => `${Math.round(value * 100)}%`;
const cm = (metres: number) => `${metres > 0 ? '+' : ''}${(metres * 100).toFixed(1)} cm`;

function test(channel: 'effect' | 'voice'): void {
  audio.play(assetUrl('audio/chime.mp3'), channel).catch((error) => console.error('[AVMT] audio failed', error));
}

async function confirmReset(): Promise<void> {
  confirmingReset.value = false;
  resetDone.value = await data.resetSettings();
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
      <label class="field">
        <input type="checkbox" data-testid="pinyin" :checked="settings.shared.pinyin" @change="shared('pinyin', checked($event))" />
        <span>拼音辅助 / Pinyin assistance <span class="pinyin" lang="zh-Latn-pinyin">pīn yīn</span></span>
      </label>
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
              :checked="settings.web.colorScheme === scheme.id" @change="web('colorScheme', scheme.id)"
            />
            <span><span class="zh">{{ scheme.zh }}</span> / {{ scheme.en }}</span>
          </label>
        </div>
        <p class="muted" data-testid="color-scheme-detail">
          {{ COLOR_SCHEME_OPTIONS.find((s) => s.id === settings.web.colorScheme)?.detail }}
        </p>
      </div>
      <div class="field field--stack" role="radiogroup" aria-labelledby="appearance-label">
        <span id="appearance-label">外观 / Appearance</span>
        <div class="row switcher">
          <label v-for="option in APPEARANCE_OPTIONS" :key="option.id" class="choice">
            <input
              type="radio" name="appearance" :value="option.id" :data-testid="`appearance-${option.id}`"
              :checked="settings.web.appearance === option.id" @change="web('appearance', option.id)"
            />
            <span>{{ option.label }}</span>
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
      <label class="field field--stack">
        <span>动画 / Motion</span>
        <select
          data-testid="reduced-motion" :value="settings.shared.reducedMotion"
          @change="shared('reducedMotion', ($event.target as HTMLSelectElement).value as SharedSettings['reducedMotion'])"
        >
          <option value="system">跟随系统 / Follow system</option>
          <option value="reduce">减少动画 / Reduce motion</option>
          <option value="no-preference">正常动画 / Full motion</option>
        </select>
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
      <dl v-if="dataState.profile" class="facts">
        <dt>档案 / Profile</dt>
        <dd data-testid="profile-id">{{ dataState.profile.id.slice(0, 8) }}</dd>
        <dt>创建 / Created</dt>
        <dd data-testid="profile-created">{{ dataState.profile.createdAt }}</dd>
      </dl>
      <p class="muted">数据只保存在本浏览器，不会自动同步到其他设备。 / Data stays in this browser and is not synced to other devices.</p>
    </section>

    <section class="card" aria-labelledby="reset-title">
      <h2 id="reset-title"><span class="zh">重置设置</span> / Reset settings</h2>
      <p>恢复默认设置。学习记录和教程状态会保留。 / Restore default settings. Learning records and tutorial status are kept.</p>
      <div v-if="!confirmingReset" class="row">
        <button type="button" data-testid="reset-settings" @click="confirmingReset = true; resetDone = false">
          重置设置 / Reset settings
        </button>
        <span v-if="resetDone" role="status" data-testid="reset-done">已重置 / Settings reset</span>
      </div>
      <div v-else class="row" role="alertdialog" aria-labelledby="reset-confirm-text">
        <span id="reset-confirm-text">确定要重置吗？ / Reset all settings?</span>
        <button type="button" class="primary" data-testid="reset-confirm" @click="confirmReset">确认 / Confirm</button>
        <button type="button" @click="confirmingReset = false">取消 / Cancel</button>
      </div>
    </section>
  </section>
</template>
