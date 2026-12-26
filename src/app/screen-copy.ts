// What the screens say, decided once for both clients (ADR 0014). The 2D
// screens and the AR panel render the same labels, lesson actions and
// result copy from here, so the two cannot drift apart. Mandarin first,
// English second; no English inside an activity's exercise area.

import type { Lesson, LessonStep } from '../content/schema.js';
import { contentRegistry, LESSONS, stepConcepts } from './lesson-runs.js';
import type { BilingualText } from './routes.js';
import { completedSteps, emptyLessonProgress, type LessonProgress, type LessonStatus, lessonStatus } from '../core/curriculum/lesson-progress.js';
import type { OnboardingStatus } from '../shared/storage/onboarding.js';

const DAY_ZH = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三', '十四'];

/** "第一天" for day 1 (Arabic numerals past fourteen). */
export const dayZh = (day: number): string => `第${DAY_ZH[day] ?? day}天`;

/** Packs that follow the days and are not numbered. */
const PACKS: Readonly<Record<string, string>> = { 'lesson.family': 'Family pack', 'lesson.phrases-1': 'First phrases' };

/** A lesson's card title: 第一天 · 你好 / Day 1. */
export const lessonTitle = (lesson: Lesson): BilingualText => PACKS[lesson.id]
  ? { zh: lesson.titleZh, en: PACKS[lesson.id] }
  : ({ zh: `${dayZh(lesson.day)} · ${lesson.titleZh}`, en: `Day ${lesson.day}` });

/** The lesson button: Start, Resume, or Replay a completed lesson (ADR 0013). */
export const LESSON_ACTION: Readonly<Record<LessonStatus, BilingualText>> = {
  'not-started': { zh: '开始', en: 'Start' },
  'in-progress': { zh: '继续', en: 'Resume' },
  completed: { zh: '再学一次', en: 'Replay' },
};

/** The concepts a step practises, as Hanzi (the step button's preview); for the market, the things ordered. */
export const stepPreview = (step: LessonStep): string =>
  (step.orders ? step.practices.filter((r) => r.skill === 'listening').map((r) => r.conceptId) : stepConcepts(step))
    .map((id) => contentRegistry.exercise(id).hanzi)
    .join(' ');

/**
 * Home's primary action (ADR 0020): the lesson the learner used last, or the
 * next unfinished one after it once that is completed. A new learner starts at
 * the first lesson. Null when every lesson is completed.
 */
export function nextLesson(
  lessons: readonly Lesson[],
  progressOf: (lessonId: string) => LessonProgress | undefined,
): { lesson: Lesson; status: LessonStatus } | null {
  let last = 0;
  let lastUsed = -Infinity;
  const entries = lessons.map((lesson, i) => {
    const progress = progressOf(lesson.id) ?? emptyLessonProgress(lesson.id);
    const used = progress.updatedAt === null ? -Infinity : Date.parse(progress.updatedAt);
    if (used > lastUsed) [last, lastUsed] = [i, used];
    return { lesson, status: lessonStatus(lesson, progress) };
  });
  return [...entries.slice(last), ...entries.slice(0, last)].find((entry) => entry.status !== 'completed') ?? null;
}

export interface LessonSummary {
  lesson: Lesson;
  status: LessonStatus;
  done: number;
  total: number;
}

/** Every lesson with its saved state, in day order (Progress). */
export const lessonSummaries = (progressOf: (lessonId: string) => LessonProgress | undefined): LessonSummary[] =>
  LESSONS.map((lesson) => {
    const progress = progressOf(lesson.id) ?? emptyLessonProgress(lesson.id);
    return { lesson, status: lessonStatus(lesson, progress), done: completedSteps(lesson, progress), total: lesson.steps.length };
  });

export const startedLessons = (progressOf: (lessonId: string) => LessonProgress | undefined): LessonSummary[] =>
  lessonSummaries(progressOf).filter((entry) => entry.status !== 'not-started');

/** "继续第一天 / Resume Day 1" or "开始第一天 / Start Day 1". */
export function resumeLabel(next: { lesson: Lesson; status: LessonStatus }): BilingualText {
  const pack = PACKS[next.lesson.id];
  if (pack) return next.status === 'in-progress'
    ? { zh: `继续${next.lesson.titleZh}`, en: `Resume ${pack}` }
    : { zh: `开始${next.lesson.titleZh}`, en: `Start ${pack}` };
  const day = next.lesson.day;
  return next.status === 'in-progress'
    ? { zh: `继续${dayZh(day)}`, en: `Resume Day ${day}` }
    : { zh: `开始${dayZh(day)}`, en: `Start Day ${day}` };
}

export function lessonComplete(day: number): BilingualText {
  const pack = LESSONS.find((lesson) => lesson.day === day && PACKS[lesson.id]);
  return pack ? { zh: `${pack.titleZh}完成`, en: `${PACKS[pack.id]} complete` } : { zh: `${dayZh(day)}完成`, en: `Day ${day} complete` };
}

export const TUTORIAL_STATUS: Readonly<Record<OnboardingStatus, BilingualText>> = {
  'not-started': { zh: '未开始', en: 'Not started' },
  'in-progress': { zh: '进行中', en: 'In progress' },
  skipped: { zh: '已跳过', en: 'Skipped' },
  completed: { zh: '已完成', en: 'Completed' },
};

export function tutorialAction(status: OnboardingStatus): BilingualText {
  if (status === 'in-progress') return { zh: '继续教程', en: 'Continue tutorial' };
  if (status === 'completed') return { zh: '重看教程', en: 'Replay tutorial' };
  return { zh: '开始教程', en: 'Start tutorial' };
}

/** Fixed labels used by both clients. */
export const COPY = {
  brand: { zh: '轻松学中文', en: 'A Very Mandarin Time' },
  menu: { zh: '菜单', en: 'Menu' },
  foundations: { zh: '入门学习', en: 'Foundations' },
  allLessons: { zh: '所有课程', en: 'All lessons' },
  homeDraft: { zh: '第一周和第二周，第一到十四天，家人和句子（草稿）。', en: 'Weeks 1 and 2, Days 1-14, Family pack and First phrases (draft).' },
  draftNotice: { zh: '草稿内容：尚未审核。', en: 'Draft content: not yet reviewed.' },
  spatial: { zh: '空间学习', en: 'Spatial Training' },
  arTutorial: { zh: '空间教程', en: 'AR tutorial' },
  controlsTutorial: { zh: '操作教程', en: 'Controls Tutorial' },
  status: { zh: '状态', en: 'Status' },
  nextStep: { zh: '下一步', en: 'Next step' },
  playAgain: { zh: '再来一次', en: 'Play again' },
  backToLessons: { zh: '返回课程', en: 'Back to lessons' },
  backHome: { zh: '返回主页', en: 'Back to Home' },
  leaveTitle: { zh: '退出这个练习？', en: 'Leave this activity?' },
  leaveNote: { zh: '已完成的题目会保留。', en: 'Answers so far are kept.' },
  keepGoing: { zh: '继续练习', en: 'Keep going' },
  leave: { zh: '退出', en: 'Leave' },
  paused: { zh: '已暂停', en: 'Paused' },
  resume: { zh: '继续', en: 'Resume' },
  settings: { zh: '设置', en: 'Settings' },
  display: { zh: '显示与辅助功能', en: 'Display and accessibility' },
  colorScheme: { zh: '颜色主题', en: 'Color scheme' },
  appearance: { zh: '外观', en: 'Appearance' },
  classicNote: { zh: '经典：深色背景上的浅色卡片。', en: 'Classic: light cards on a dark backdrop.' },
  spatialMode: { zh: '空间模式', en: 'Spatial mode (AR)' },
  progressEmpty: { zh: '还没有学习记录。完成第一课后，这里会显示进度。', en: 'No learning records yet. Progress appears here after your first lesson.' },
  progressLocal: { zh: '进度只保存在本浏览器中。', en: 'Progress is stored only in this browser.' },
} as const satisfies Record<string, BilingualText>;

/** Joins a label as both clients show it: "主页 / Home". */
export const bi = (text: BilingualText): string => `${text.zh} / ${text.en}`;
