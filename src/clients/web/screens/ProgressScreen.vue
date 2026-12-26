<script setup lang="ts">
// 学习进度 / Progress: every lesson with its saved state. Real facts only, no
// invented scores; completed steps are not mastery (M4).
import { computed } from 'vue';
import { contentRegistry, metConcepts } from '../../../app/lesson-runs.js';
import { answerTotals, skillsToReview } from '../../../core/curriculum/history.js';
import { conceptSkillKey } from '../../../core/learning.js';
import { bi, COPY, lessonSummaries, lessonTitle, startedLessons, TUTORIAL_STATUS } from '../../../app/screen-copy.js';
import { useWeb } from '../context.js';
import { TUTORIAL_STATUS_LABEL } from '../labels.js';

const { dataState } = useWeb();
const lessons = computed(() => lessonSummaries((id) => dataState.value.lessons[id]));
const started = computed(() => startedLessons((id) => dataState.value.lessons[id]).length > 0);
// Count each word once even if the learner met it in several activities.
const introduced = computed(() => {
  const met = metConcepts((id) => dataState.value.lessons[id]);
  return [...contentRegistry.vocabulary.values()].filter((word) =>
    word.skills.some((skill) => met.has(conceptSkillKey({ conceptId: word.id, skill })))).length;
});
const totals = computed(() => answerTotals(dataState.value.history));
/** Each word or character once, whichever skill was missed; content that was removed is left out. */
const review = computed(() => {
  const ids = [...new Set(skillsToReview(dataState.value.history).map((ref) => ref.conceptId))];
  return ids.filter((id) => contentRegistry.vocabulary.has(id)).map((id) => contentRegistry.exercise(id).hanzi);
});
const created = computed(() => {
  const iso = dataState.value.profile?.createdAt;
  return iso ? new Date(iso).toLocaleDateString('zh-CN') : '-';
});
</script>

<template>
  <section class="screen" data-testid="progress-screen">
    <h1 tabindex="-1">
      <span class="zh" lang="zh-Hans">学习进度</span>
      <span class="en" lang="en">Progress</span>
    </h1>
    <div class="card">
      <h2>{{ bi(COPY.foundations) }}</h2>
      <p v-if="introduced" data-testid="introduced-words">
        已学词语 / Words introduced · {{ introduced }} / {{ contentRegistry.vocabulary.size }}
      </p>
      <p v-if="!started && !introduced" data-testid="progress-empty">{{ bi(COPY.progressEmpty) }}</p>
      <dl class="facts" data-testid="progress-lessons">
        <template v-for="entry in lessons" :key="entry.lesson.id">
          <dt>{{ bi(lessonTitle(entry.lesson)) }}</dt>
          <dd :data-testid="`progress-lesson-${entry.lesson.day}`" :data-status="entry.status">
            {{ entry.done }} / {{ entry.total }} · {{ bi(TUTORIAL_STATUS[entry.status]) }}
          </dd>
        </template>
      </dl>
    </div>
    <div v-if="totals.answered" class="card" data-testid="answer-history">
      <h2><span class="zh">练习记录</span> / Practice so far</h2>
      <dl class="facts">
        <dt>练习天数 / Days practised</dt>
        <dd data-testid="history-days">{{ totals.days }}</dd>
        <dt>回答 / Answers</dt>
        <dd data-testid="history-answered">{{ totals.answered }}</dd>
        <dt>独立答对 / Correct without help</dt>
        <dd data-testid="history-correct">{{ totals.correct }}</dd>
        <template v-if="review.length">
          <dt>要复习 / To review</dt>
          <dd data-testid="history-review" lang="zh-Hans">{{ review.join('、') }}</dd>
        </template>
      </dl>
    </div>
    <div class="card">
      <h2><span class="zh">本设备</span> / This device</h2>
      <dl class="facts">
        <dt>开始日期 / Started</dt>
        <dd>{{ created }}</dd>
        <dt>二维教程 / 2D tutorial</dt>
        <dd>{{ TUTORIAL_STATUS_LABEL[dataState.onboarding['2d'].status] }}</dd>
        <dt>空间教程 / AR tutorial</dt>
        <dd>{{ TUTORIAL_STATUS_LABEL[dataState.onboarding.ar.status] }}</dd>
      </dl>
      <p class="muted">进度只保存在本浏览器中。 / Progress is stored only in this browser.</p>
    </div>
  </section>
</template>
