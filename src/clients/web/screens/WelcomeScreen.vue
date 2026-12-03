<script setup lang="ts">
// 欢迎 / Welcome: first launch (docs/V1_IMPLEMENTATION.md §2.1 step 2).
// Beginner path, pinyin and audio preferences, then the controls tutorial.
import { useWeb } from '../context.js';
import { skipTutorial, startTutorial } from '../../../app/tutorial.js';

const { data, dataState, audio, router, assetUrl } = useWeb();

function setVolume(event: Event): void {
  data.updateSettings('shared', { masterVolume: Number((event.target as HTMLInputElement).value) });
}

function setPinyin(event: Event): void {
  data.updateSettings('shared', { pinyin: (event.target as HTMLInputElement).checked });
}

function testSound(): void {
  audio.play(assetUrl('audio/chime.mp3')).catch((error) => console.error('[AVMT] audio failed', error));
}

async function start(): Promise<void> {
  await data.setOnboarding('2d', startTutorial(new Date()));
  router.navigate('tutorial');
}

function skip(): void {
  void data.setOnboarding('2d', skipTutorial(dataState.value.onboarding['2d'], new Date()));
}
</script>

<template>
  <section class="screen" data-testid="welcome-screen">
    <h1 tabindex="-1">
      <span class="zh" lang="zh-Hans">欢迎</span>
      <span class="en" lang="en">Welcome</span>
    </h1>
    <p class="lead">
      <span lang="zh-Hans">每天轻松学一点中文。</span>
      <span lang="en"> Learn a little Mandarin every day.</span>
    </p>

    <fieldset class="card">
      <legend><span class="zh">学习起点</span> / Starting point</legend>
      <label class="choice">
        <input type="radio" name="path" value="beginner" checked />
        <span>零基础 / Absolute beginner</span>
      </label>
      <label class="choice choice--disabled">
        <input type="radio" name="path" value="known" disabled aria-describedby="path-later" />
        <span>已学过一些 / I already know some</span>
      </label>
      <p id="path-later" class="muted">
        复习已学内容的功能将在课程上线后提供。 / Reviewing content you already know becomes available
        once lessons are added.
      </p>
    </fieldset>

    <fieldset class="card">
      <legend><span class="zh">偏好</span> / Preferences</legend>
      <label class="field">
        <input
          type="checkbox"
          data-testid="welcome-pinyin"
          :checked="dataState.settings.shared.pinyin"
          @change="setPinyin"
        />
        <span>显示拼音 / Show pinyin <span class="pinyin" lang="zh-Latn-pinyin">nǐ hǎo</span></span>
      </label>
      <label class="field field--stack">
        <span>音量 / Volume</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          data-testid="welcome-volume"
          :value="dataState.settings.shared.masterVolume"
          @input="setVolume"
        />
      </label>
      <div class="row">
        <button type="button" @click="testSound">试听 / Test sound</button>
      </div>
    </fieldset>

    <div class="row">
      <button type="button" class="primary" data-testid="welcome-start" @click="start">
        开始操作教程 / Start controls tutorial
      </button>
      <button type="button" data-testid="welcome-skip" @click="skip">跳过 / Skip</button>
    </div>
  </section>
</template>
