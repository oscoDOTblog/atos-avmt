// Foundations Week 1, Days 1–8 (docs/CONTENT_GUIDE.md §1.1–1.2; Days 4–7
// introduce all dtp-manny V1 cards, ten a day in two chunks of five, and Day 8
// reviews the whole week with no new items, ADR 0008):
// introduce →
// demonstrate → guided → independent practice, in chunks of 3–5 new items.
// A writable character is traced as its word is met (ADR 0022); the lesson's
// Stroke Master step then asks for it from memory (M3); the validator checks the order of
// introduction and that every scored step can generate questions.
import type { ConceptSkillRef, Skill } from '../../core/learning.js';
import type { Lesson } from '../schema.js';

const DRAFT = { status: 'draft' } as const;
const refs = (skill: Skill, ...keys: string[]): ConceptSkillRef[] => keys.map((k) => ({ conceptId: `vocab.${k}`, skill }));
const each = (skills: Skill[], ...keys: string[]): ConceptSkillRef[] => skills.flatMap((s) => refs(s, ...keys));

const OBJECT = ['listening', 'reading', 'visual-recall'] as Skill[];
const NUMBER = ['listening', 'reading', 'visual-recall'] as Skill[];
const DAY1_OBJECTS = ['apple', 'water', 'book'];
const DAY2_OBJECTS = ['cat', 'dog', 'tea', 'banana', 'chair'];
const DAY4_A = ['person', 'mouth', 'hand', 'eye', 'ear'];
const DAY4_B = ['woman', 'child', 'heart', 'foot', 'power'];
const DAY5_A = ['sun', 'moon', 'fire', 'tree', 'rain'];
const DAY5_B = ['earth', 'field', 'sunset', 'horse', 'bird'];
const DAY6_A = ['door', 'knife', 'bow', 'dagger-axe', 'clothing'];
const DAY6_B = ['shell', 'gold', 'silk', 'eat', 'short-tailed-bird'];
const DAY7_A = ['walk', 'speech', 'work', 'right-hand', 'show'];
const DAY7_B = ['big', 'small', 'tiny', 'inch', 'enclosure'];
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const WRITABLE = ['one', 'two', 'three', 'ten', 'person', 'mouth', 'sun', 'moon', 'tree', 'big', 'small'];

export const LESSONS: readonly Lesson[] = [
  {
    id: 'lesson.foundations-01',
    version: 1,
    day: 1,
    titleZh: '你好',
    prerequisiteLessonIds: [],
    review: DRAFT,
    steps: [
      { id: 'd1-greeting', activityId: 'object-discovery', purpose: 'learn', introduces: each(['listening', 'reading'], 'hello'), practices: [], durationTargetSeconds: 45, variant: 'greeting demonstration' },
      { id: 'd1-objects', activityId: 'object-discovery', purpose: 'learn', introduces: each(OBJECT, ...DAY1_OBJECTS), practices: [], durationTargetSeconds: 90, variant: 'three objects' },
      { id: 'd1-sound-hunt', activityId: 'sound-hunt', purpose: 'learn', introduces: [], practices: refs('listening', ...DAY1_OBJECTS), durationTargetSeconds: 90, variant: 'untimed', difficulty: 0, questionCount: 6 },
      { id: 'd1-numbers', activityId: 'object-discovery', purpose: 'learn', introduces: [...each(NUMBER, 'one', 'two', 'three'), ...refs('writing', 'one', 'two', 'three')], practices: [], durationTargetSeconds: 120, variant: 'quantity visualization 1-3, tracing each (横)' },
      { id: 'd1-number-rush', activityId: 'number-rush', purpose: 'learn', introduces: [], practices: refs('reading', 'one', 'two', 'three'), durationTargetSeconds: 90, variant: 'untimed 1-3', difficulty: 0, questionCount: 6 },
      { id: 'd1-character-smash', activityId: 'character-smash', purpose: 'learn', introduces: [], practices: refs('reading', ...DAY1_OBJECTS), durationTargetSeconds: 90, variant: 'untimed', difficulty: 0, questionCount: 6 },
      { id: 'd1-write', activityId: 'stroke-master', purpose: 'practice', introduces: [], practices: refs('writing', 'one', 'two', 'three'), durationTargetSeconds: 120, variant: '一二三 from memory' },
    ],
  },
  {
    id: 'lesson.foundations-02',
    version: 1,
    day: 2,
    titleZh: '猫和狗',
    prerequisiteLessonIds: ['lesson.foundations-01'],
    review: DRAFT,
    steps: [
      { id: 'd2-review-sound', activityId: 'sound-hunt', purpose: 'review', introduces: [], practices: refs('listening', ...DAY1_OBJECTS), durationTargetSeconds: 60, variant: 'review', difficulty: 0, questionCount: 3 },
      { id: 'd2-review-numbers', activityId: 'number-rush', purpose: 'review', introduces: [], practices: refs('reading', 'one', 'two', 'three'), durationTargetSeconds: 60, variant: 'review 1-3', difficulty: 0, questionCount: 3 },
      { id: 'd2-objects', activityId: 'object-discovery', purpose: 'learn', introduces: each(OBJECT, ...DAY2_OBJECTS), practices: [], durationTargetSeconds: 120, variant: 'five objects' },
      { id: 'd2-sound-hunt', activityId: 'sound-hunt', purpose: 'learn', introduces: [], practices: refs('listening', ...DAY2_OBJECTS), durationTargetSeconds: 120, variant: 'untimed, day 1 objects as distractors', difficulty: 1, questionCount: 8 },
      { id: 'd2-memory', activityId: 'memory-chamber', purpose: 'practice', introduces: [], practices: refs('visual-recall', 'apple', 'book', 'cat', 'dog'), durationTargetSeconds: 120, variant: '2x2 grid, 5 s' },
      { id: 'd2-character-smash', activityId: 'character-smash', purpose: 'learn', introduces: [], practices: refs('reading', ...DAY2_OBJECTS), durationTargetSeconds: 120, variant: 'untimed', difficulty: 1, questionCount: 8 },
    ],
  },
  {
    id: 'lesson.foundations-03',
    version: 1,
    day: 3,
    titleZh: '数字',
    prerequisiteLessonIds: ['lesson.foundations-02'],
    review: DRAFT,
    steps: [
      { id: 'd3-review', activityId: 'character-smash', purpose: 'review', introduces: [], practices: refs('reading', 'apple', 'water', 'cat', 'dog', 'banana'), durationTargetSeconds: 60, variant: 'review', difficulty: 1, questionCount: 5 },
      { id: 'd3-numbers-a', activityId: 'object-discovery', purpose: 'learn', introduces: each(NUMBER, 'zero', 'four', 'five'), practices: [], durationTargetSeconds: 60, variant: 'zero as an empty place, then 4-5' },
      { id: 'd3-number-rush-a', activityId: 'number-rush', purpose: 'learn', introduces: [], practices: refs('reading', 'zero', 'one', 'two', 'three', 'four', 'five'), durationTargetSeconds: 90, variant: 'untimed 0-5', difficulty: 1, questionCount: 6 },
      { id: 'd3-numbers-b', activityId: 'object-discovery', purpose: 'learn', introduces: [...each(NUMBER, 'six', 'seven', 'eight', 'nine', 'ten'), ...refs('writing', 'ten')], practices: [], durationTargetSeconds: 110, variant: 'chunk 6-10, tracing 十 (竖)' },
      { id: 'd3-number-rush-b', activityId: 'number-rush', purpose: 'learn', introduces: [], practices: refs('reading', 'six', 'seven', 'eight', 'nine', 'ten'), durationTargetSeconds: 120, variant: 'untimed 6-10, all 0-10 as distractors', difficulty: 2, questionCount: 8 },
      { id: 'd3-number-order', activityId: 'number-order', purpose: 'practice', introduces: [], practices: refs('visual-recall', 'zero', 'one', 'two', 'three', 'four', 'five'), durationTargetSeconds: 90, variant: '3 numerals from 0-5, 3x2 grid, 5 s', difficulty: 0 },
      { id: 'd3-write', activityId: 'stroke-master', purpose: 'practice', introduces: [], practices: refs('writing', 'ten'), durationTargetSeconds: 60, variant: '十 from memory' },
    ],
  },
  {
    id: 'lesson.foundations-04',
    version: 1,
    day: 4,
    titleZh: '人和手',
    prerequisiteLessonIds: ['lesson.foundations-03'],
    review: DRAFT,
    steps: [
      { id: 'd4-review', activityId: 'sound-hunt', purpose: 'review', introduces: [], practices: refs('listening', 'water', 'cat', 'dog', 'tea', 'chair'), durationTargetSeconds: 60, variant: 'review days 1-2', difficulty: 1, questionCount: 4 },
      { id: 'd4-learn-a', activityId: 'object-discovery', purpose: 'learn', introduces: [...each(OBJECT, ...DAY4_A), ...refs('writing', 'person', 'mouth')], practices: [], durationTargetSeconds: 160, variant: 'person, mouth, hand, eye, ear; tracing 人、口 (撇、捺)' },
      { id: 'd4-hunt-a', activityId: 'sound-hunt', purpose: 'learn', introduces: [], practices: refs('listening', ...DAY4_A), durationTargetSeconds: 120, variant: 'untimed', difficulty: 1, questionCount: 8 },
      { id: 'd4-learn-b', activityId: 'object-discovery', purpose: 'learn', introduces: each(OBJECT, ...DAY4_B), practices: [], durationTargetSeconds: 120, variant: 'woman, child, heart, foot, power' },
      { id: 'd4-hunt-b', activityId: 'sound-hunt', purpose: 'learn', introduces: [], practices: refs('listening', ...DAY4_B), durationTargetSeconds: 120, variant: 'untimed, chunk A as distractors', difficulty: 1, questionCount: 8 },
      { id: 'd4-character-smash', activityId: 'character-smash', purpose: 'learn', introduces: [], practices: refs('reading', ...DAY4_A, ...DAY4_B), durationTargetSeconds: 150, variant: 'untimed', difficulty: 1, questionCount: 10 },
      { id: 'd4-write', activityId: 'stroke-master', purpose: 'practice', introduces: [], practices: refs('writing', 'person', 'mouth'), durationTargetSeconds: 120, variant: '人、口 from memory' },
    ],
  },
  {
    id: 'lesson.foundations-05',
    version: 1,
    day: 5,
    titleZh: '日月',
    prerequisiteLessonIds: ['lesson.foundations-04'],
    review: DRAFT,
    steps: [
      { id: 'd5-review', activityId: 'character-smash', purpose: 'review', introduces: [], practices: refs('reading', ...DAY4_A, ...DAY4_B), durationTargetSeconds: 90, variant: 'review day 4', difficulty: 1, questionCount: 6 },
      { id: 'd5-learn-a', activityId: 'object-discovery', purpose: 'learn', introduces: [...each(OBJECT, ...DAY5_A), ...refs('writing', 'sun', 'moon', 'tree')], practices: [], durationTargetSeconds: 180, variant: 'sun, moon, fire, wood, rain; tracing 日、月、木 (横折)' },
      { id: 'd5-hunt-a', activityId: 'sound-hunt', purpose: 'learn', introduces: [], practices: refs('listening', ...DAY5_A), durationTargetSeconds: 120, variant: 'untimed', difficulty: 1, questionCount: 8 },
      { id: 'd5-learn-b', activityId: 'object-discovery', purpose: 'learn', introduces: each(OBJECT, ...DAY5_B), practices: [], durationTargetSeconds: 120, variant: 'earth, field, sunset, horse, bird' },
      { id: 'd5-hunt-b', activityId: 'sound-hunt', purpose: 'learn', introduces: [], practices: refs('listening', ...DAY5_B), durationTargetSeconds: 120, variant: 'untimed, chunk A as distractors', difficulty: 1, questionCount: 8 },
      { id: 'd5-character-smash', activityId: 'character-smash', purpose: 'learn', introduces: [], practices: refs('reading', ...DAY5_A, ...DAY5_B), durationTargetSeconds: 150, variant: 'untimed', difficulty: 1, questionCount: 10 },
      { id: 'd5-write', activityId: 'stroke-master', purpose: 'practice', introduces: [], practices: refs('writing', 'sun', 'moon', 'tree'), durationTargetSeconds: 120, variant: '日、月、木 from memory' },
    ],
  },
  {
    id: 'lesson.foundations-06',
    version: 1,
    day: 6,
    titleZh: '门和刀',
    prerequisiteLessonIds: ['lesson.foundations-05'],
    review: DRAFT,
    steps: [
      { id: 'd6-review', activityId: 'character-smash', purpose: 'review', introduces: [], practices: refs('reading', ...DAY5_A, ...DAY5_B), durationTargetSeconds: 90, variant: 'review day 5', difficulty: 1, questionCount: 6 },
      { id: 'd6-learn-a', activityId: 'object-discovery', purpose: 'learn', introduces: each(OBJECT, ...DAY6_A), practices: [], durationTargetSeconds: 120, variant: 'door, knife, bow, dagger-axe, clothing' },
      { id: 'd6-hunt-a', activityId: 'sound-hunt', purpose: 'learn', introduces: [], practices: refs('listening', ...DAY6_A), durationTargetSeconds: 120, variant: 'untimed', difficulty: 1, questionCount: 8 },
      { id: 'd6-learn-b', activityId: 'object-discovery', purpose: 'learn', introduces: each(OBJECT, ...DAY6_B), practices: [], durationTargetSeconds: 120, variant: 'shell, gold, silk, eat, short-tailed bird' },
      { id: 'd6-hunt-b', activityId: 'sound-hunt', purpose: 'learn', introduces: [], practices: refs('listening', ...DAY6_B), durationTargetSeconds: 120, variant: 'untimed, chunk A as distractors', difficulty: 1, questionCount: 8 },
      { id: 'd6-character-smash', activityId: 'character-smash', purpose: 'learn', introduces: [], practices: refs('reading', ...DAY6_A, ...DAY6_B), durationTargetSeconds: 150, variant: 'untimed', difficulty: 1, questionCount: 10 },
      { id: 'd6-write', activityId: 'stroke-master', purpose: 'review', introduces: [], practices: refs('writing', 'person', 'mouth', 'sun', 'moon', 'tree'), durationTargetSeconds: 180, variant: 'review 人、口、日、月、木' },
    ],
  },
  {
    id: 'lesson.foundations-07',
    version: 1,
    day: 7,
    titleZh: '大和小',
    prerequisiteLessonIds: ['lesson.foundations-06'],
    review: DRAFT,
    steps: [
      { id: 'd7-review', activityId: 'sound-hunt', purpose: 'review', introduces: [], practices: refs('listening', ...DAY6_A, ...DAY6_B), durationTargetSeconds: 90, variant: 'review day 6', difficulty: 2, questionCount: 6 },
      { id: 'd7-learn-a', activityId: 'object-discovery', purpose: 'learn', introduces: each(OBJECT, ...DAY7_A), practices: [], durationTargetSeconds: 120, variant: 'walk, speech, work, right hand, show' },
      { id: 'd7-hunt-a', activityId: 'sound-hunt', purpose: 'learn', introduces: [], practices: refs('listening', ...DAY7_A), durationTargetSeconds: 120, variant: 'untimed', difficulty: 1, questionCount: 8 },
      { id: 'd7-learn-b', activityId: 'object-discovery', purpose: 'learn', introduces: [...each(OBJECT, ...DAY7_B), ...refs('writing', 'big', 'small')], practices: [], durationTargetSeconds: 160, variant: 'big, small, tiny, inch, enclosure; tracing 大、小' },
      { id: 'd7-hunt-b', activityId: 'sound-hunt', purpose: 'learn', introduces: [], practices: refs('listening', ...DAY7_B), durationTargetSeconds: 120, variant: 'untimed, chunk A as distractors', difficulty: 1, questionCount: 8 },
      { id: 'd7-character-smash', activityId: 'character-smash', purpose: 'learn', introduces: [], practices: refs('reading', ...DAY7_A, ...DAY7_B), durationTargetSeconds: 150, variant: 'untimed', difficulty: 1, questionCount: 10 },
      { id: 'd7-write', activityId: 'stroke-master', purpose: 'practice', introduces: [], practices: refs('writing', 'big', 'small'), durationTargetSeconds: 120, variant: '大、小 from memory' },
    ],
  },
  {
    // Week 1 review: no new items. Every Week 1 concept is asked exactly once.
    // The generator asks each target once before repeating, so each step's
    // question count equals its target count. Days 4-7 chunks alternate
    // between hearing (Sound Hunt) and reading (Character Smash), so both
    // skills are reviewed across every day; options come from all of Week 1.
    id: 'lesson.foundations-08',
    version: 1,
    day: 8,
    titleZh: '第一周复习',
    prerequisiteLessonIds: ['lesson.foundations-07'],
    review: DRAFT,
    steps: [
      { id: 'd8-objects', activityId: 'sound-hunt', purpose: 'review', introduces: [], practices: refs('listening', ...DAY1_OBJECTS, ...DAY2_OBJECTS), durationTargetSeconds: 90, variant: 'review days 1-2 objects', difficulty: 1, questionCount: 8 },
      { id: 'd8-numbers', activityId: 'number-rush', purpose: 'review', introduces: [], practices: refs('reading', ...NUMBERS), durationTargetSeconds: 120, variant: 'review 0-10', difficulty: 2, questionCount: 11 },
      { id: 'd8-hunt-a', activityId: 'sound-hunt', purpose: 'review', introduces: [], practices: refs('listening', ...DAY4_A, ...DAY5_B), durationTargetSeconds: 120, variant: 'review day 4 chunk A, day 5 chunk B', difficulty: 1, questionCount: 10 },
      { id: 'd8-smash-a', activityId: 'character-smash', purpose: 'review', introduces: [], practices: refs('reading', 'hello', ...DAY4_B, ...DAY5_A), durationTargetSeconds: 150, variant: 'review 你好, day 4 chunk B, day 5 chunk A', difficulty: 1, questionCount: 11 },
      { id: 'd8-hunt-b', activityId: 'sound-hunt', purpose: 'review', introduces: [], practices: refs('listening', ...DAY6_A, ...DAY7_B), durationTargetSeconds: 120, variant: 'review day 6 chunk A, day 7 chunk B', difficulty: 1, questionCount: 10 },
      { id: 'd8-smash-b', activityId: 'character-smash', purpose: 'review', introduces: [], practices: refs('reading', ...DAY6_B, ...DAY7_A), durationTargetSeconds: 120, variant: 'review day 6 chunk B, day 7 chunk A', difficulty: 1, questionCount: 10 },
      { id: 'd8-write', activityId: 'stroke-master', purpose: 'review', introduces: [], practices: refs('writing', ...WRITABLE), durationTargetSeconds: 180, variant: 'writing review 一二三十人口日月木大小' },
    ],
  },
];
