// Glyphs the AR client generates into its MSDF atlas. Kept SDK-free so tests
// can verify coverage without loading IWSDK.
import { ACTIVITY_LABELS, contentRegistry, LESSONS, stepConcepts } from '../../../app/lesson-runs.js';
import { ROUTES } from '../../../app/routes.js';
import { COPY, LESSON_ACTION, lessonComplete, lessonTitle, resumeLabel, TUTORIAL_STATUS, tutorialAction } from '../../../app/screen-copy.js';
import { APPEARANCE_OPTIONS, COLOR_SCHEME_OPTIONS } from '../../../shared/ui/schemes.js';
import { AR_COPY } from './ar-copy.js';

const LATIN =
  ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~·';
const PINYIN = 'āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü';
/** Every Hanzi shown by the workstation panel or the AR systems (tested). */
export const AR_HANZI =
  '空间学习漂浮教程居中放到桌面大小高度声音退出扳机或捏合选择抓取定位菜单好的跳过用射线指向按起立方体握持键金色圆环上工作台会移你前回主完成已操确认寻找消置不可保重新' +
  '零拼入门第天返开始示范请听对了再看暂停这个练习时用一二三四五六七八九十继续来次课描写记';

/**
 * Hanzi the panel takes from the app layer: activity names, lesson titles
 * and the concepts previewed on each step button.
 */
function navigationHanzi(): string {
  const parts: string[] = Object.values(ACTIVITY_LABELS).map((label) => label.zh);
  // Screen copy shared with 2D (ADR 0014).
  const texts = [
    ...Object.values(COPY),
    ...Object.values(LESSON_ACTION),
    ...Object.values(TUTORIAL_STATUS),
    ...Object.keys(TUTORIAL_STATUS).map((status) => tutorialAction(status as keyof typeof TUTORIAL_STATUS)),
    ...ROUTES.flatMap((route) => (route.locked ? [route.label, route.locked] : [route.label])),
    ...COLOR_SCHEME_OPTIONS.flatMap((option) => [option, { zh: option.detail, en: '' }]),
    ...APPEARANCE_OPTIONS,
    ...Object.values(AR_COPY).filter((value) => !(value instanceof Set)),
  ];
  for (const text of texts) parts.push((text as { zh: string }).zh);
  for (const lesson of LESSONS) {
    parts.push(lessonTitle(lesson).zh, lessonComplete(lesson.day).zh);
    parts.push(resumeLabel({ lesson, status: 'in-progress' }).zh, resumeLabel({ lesson, status: 'not-started' }).zh);
    parts.push(lesson.titleZh);
    for (const step of lesson.steps) parts.push(...stepConcepts(step).map((id) => contentRegistry.exercise(id).hanzi));
  }
  // Han only: the panel writes full-width punctuation as ASCII (panelText).
  return [...new Set(parts.join(''))].filter((ch) => /\p{Script=Han}/u.test(ch) && !AR_HANZI.includes(ch)).join('');
}

export const AR_CHARSET = LATIN + PINYIN + AR_HANZI + navigationHanzi();
