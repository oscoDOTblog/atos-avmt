// Foundations Weeks 1 and 2, Days 1–14 (docs/CONTENT_GUIDE.md §1.1–1.2; Days 4–7
// introduce all dtp-manny V1 cards, ten a day in two chunks of five, and Day 8
// reviews the whole week with no new items, ADR 0008):
// introduce →
// demonstrate → guided → independent practice, in chunks of 3–5 new items.
// A writable character is traced as its word is met (ADR 0022); the lesson's
// Stroke Master step then asks for it from memory (M3); the validator checks the order of
// introduction and that every scored step can generate questions.
import type { ConceptSkillRef, Skill } from '../../core/learning.js';
import type { Lesson, LessonStep } from '../schema.js';
import { ORDERS } from './orders.js';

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

const WRITABLE_WEEK2 = ['above', 'below', 'mountain', 'eating', 'piece', 'volume', 'me', 'you'];
const PLACES = ['above', 'below', 'left', 'right'];
const DAY9 = [...PLACES, 'table', 'mountain'];
const DAY10_A = ['eating', 'drinking', 'look', 'listen'];
const DAY10_B = ['take', 'put', 'open', 'close'];
const DAY11_A = ['red', 'blue', 'green'];
const DAY11_B = ['yellow', 'black', 'white'];
const COLOURS = [...DAY11_A, ...DAY11_B];
const FOOD = ['rice', 'bread', 'milk', 'egg', 'orange'];
const MEASURES = ['piece', 'cup', 'bottle', 'volume', 'pair'];
const DAY13_A = ['me', 'you', 'teacher', 'student'];
const FAMILY_HOME = ['family', 'father', 'mother'];
const SIBLINGS = ['brother', 'sister', 'little-brother', 'little-sister'];
const FAMILY = [...FAMILY_HOME, ...SIBLINGS];
const DAY13_B = ['want', 'like', 'thanks', 'goodbye'];

type StepDetails = Pick<LessonStep, 'durationTargetSeconds' | 'variant'> & Partial<Pick<LessonStep, 'difficulty' | 'questionCount' | 'contrast'>>;

/** Meet words, tracing the writable ones (ADR 0022). */
const meet = (id: string, words: string[], traced: string[], details: StepDetails): LessonStep => ({
  id,
  activityId: 'object-discovery',
  purpose: 'learn',
  introduces: [...each(OBJECT, ...words), ...refs('writing', ...traced)],
  practices: [],
  ...details,
});

/** Practise or review words in one activity, for the skill that activity tests. */
const practise = (id: string, activityId: 'sound-hunt' | 'character-smash' | 'memory-chamber' | 'stroke-master' | 'color-conflict', purpose: LessonStep['purpose'], words: string[], details: StepDetails): LessonStep => ({
  id,
  activityId,
  purpose,
  introduces: [],
  practices: refs(({ 'sound-hunt': 'listening', 'character-smash': 'reading', 'memory-chamber': 'visual-recall', 'stroke-master': 'writing', 'color-conflict': 'reading' } as const)[activityId], ...words),
  ...details,
});

/**
 * Hear words the learner knows and choose their tones (ADR 0025). The words in
 * `first` are shown with their tones before the questions, and asked too.
 */
const tones = (id: string, purpose: LessonStep['purpose'], first: string[], words: string[], details: StepDetails): LessonStep => ({
  id,
  activityId: 'tone-master',
  purpose,
  introduces: refs('tone', ...first),
  practices: refs('tone', ...words),
  ...details,
});

/**
 * Fill market orders (ADR 0027). A plain word is an order of one of that thing.
 * What the orders are made of is what the step practises.
 */
const market = (id: string, purpose: LessonStep['purpose'], orders: string[], details: StepDetails): LessonStep => {
  const ids = orders.map((key) => (ORDERS.some((o) => o.id === `order.${key}`) ? `order.${key}` : `vocab.${key}`));
  const lines = ids.flatMap((orderId) => [...(ORDERS.find((o) => o.id === orderId)?.lines ?? [{ item: orderId, noun: orderId, quantity: 1 }])]);
  const nouns = new Set(lines.map((l) => l.noun));
  const amounts = new Set(lines.flatMap((l) => [l.number, l.measure]).filter((word) => word !== undefined));
  return {
    id,
    activityId: 'mandarin-market',
    purpose,
    introduces: [],
    practices: [...[...nouns].map((conceptId) => ({ conceptId, skill: 'listening' as const })), ...[...amounts].map((conceptId) => ({ conceptId, skill: 'context' as const }))],
    orders: ids,
    ...details,
  };
};

/** Meet phrases, or practise them (ADR 0033). */
const phraseRefs = (skills: readonly Skill[], ...keys: string[]): ConceptSkillRef[] => keys.flatMap((key) => skills.map((skill) => ({ conceptId: `phrase.${key}`, skill })));
const meetPhrases = (id: string, phrases: string[], details: StepDetails): LessonStep => ({
  id, activityId: 'object-discovery', purpose: 'learn', introduces: phraseRefs(['listening', 'reading'], ...phrases), practices: [], ...details,
});
const practisePhrases = (id: string, activityId: 'sound-hunt' | 'character-smash' | 'quick-reply', phrases: string[], details: StepDetails): LessonStep => ({
  id, activityId, purpose: 'learn', introduces: [], practices: phraseRefs([activityId === 'character-smash' ? 'reading' : 'listening'], ...phrases), ...details,
});
const I_AM = ['i-am-student', 'i-am-teacher'];
const ARE_YOU = ['are-you-student', 'are-you-teacher'];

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
    version: 2,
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
      { id: 'd2-missing', activityId: 'whats-missing', purpose: 'practice', introduces: [], practices: refs('visual-recall', ...DAY2_OBJECTS), durationTargetSeconds: 75, variant: 'three pictures, one missing', difficulty: 0 },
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
  // Week 2 (ADR 0024), with tones on Days 10, 11, 13 and 14 (ADR 0025),
  // the market on Days 12 and 14 (ADR 0027) and Color Conflict on Day 11
  // (ADR 0028).
  {
    id: 'lesson.foundations-09',
    version: 1,
    day: 9,
    titleZh: '上下左右',
    prerequisiteLessonIds: ['lesson.foundations-08'],
    review: DRAFT,
    steps: [
      practise('d9-review', 'sound-hunt', 'review', ['chair', 'book', 'door', 'horse', 'water', 'fire'], { durationTargetSeconds: 75, variant: 'review Week 1', difficulty: 1, questionCount: 6 }),
      meet('d9-learn-a', PLACES, ['above', 'below'], { durationTargetSeconds: 130, variant: 'an apple on, under, left and right of a table; tracing 上、下' }),
      practise('d9-hunt-a', 'sound-hunt', 'learn', PLACES, { durationTargetSeconds: 120, variant: 'the four places against each other', difficulty: 1, questionCount: 8, contrast: true }),
      meet('d9-learn-b', ['table', 'mountain'], ['mountain'], { durationTargetSeconds: 70, variant: 'table, mountain; tracing 山 (竖折)' }),
      practise('d9-hunt-b', 'sound-hunt', 'learn', ['table', 'mountain'], { durationTargetSeconds: 60, variant: 'untimed, all earlier words as distractors', difficulty: 1, questionCount: 4 }),
      practise('d9-character-smash', 'character-smash', 'learn', DAY9, { durationTargetSeconds: 120, variant: 'untimed', difficulty: 1, questionCount: 8, contrast: true }),
      practise('d9-memory', 'memory-chamber', 'practice', ['table', 'mountain', 'chair', 'book', 'door'], { durationTargetSeconds: 120, variant: '3x2 grid, 5 s', difficulty: 1 }),
      practise('d9-write', 'stroke-master', 'practice', ['above', 'below', 'mountain'], { durationTargetSeconds: 120, variant: '上、下、山 from memory' }),
    ],
  },
  {
    id: 'lesson.foundations-10',
    version: 1,
    day: 10,
    titleZh: '吃和喝',
    prerequisiteLessonIds: ['lesson.foundations-09'],
    review: DRAFT,
    steps: [
      practise('d10-review', 'sound-hunt', 'review', DAY9, { durationTargetSeconds: 75, variant: 'review day 9', difficulty: 1, questionCount: 6 }),
      meet('d10-learn-a', DAY10_A, ['eating'], { durationTargetSeconds: 120, variant: 'eat, drink, look, listen; tracing 吃' }),
      practise('d10-hunt-a', 'sound-hunt', 'learn', DAY10_A, { durationTargetSeconds: 120, variant: 'the four actions against each other', difficulty: 1, questionCount: 8, contrast: true }),
      meet('d10-learn-b', DAY10_B, [], { durationTargetSeconds: 100, variant: 'take, put, open, close' }),
      practise('d10-hunt-b', 'sound-hunt', 'learn', [...DAY10_A, ...DAY10_B], { durationTargetSeconds: 120, variant: 'all eight actions against each other', difficulty: 1, questionCount: 8, contrast: true }),
      practise('d10-character-smash', 'character-smash', 'learn', [...DAY10_A, ...DAY10_B], { durationTargetSeconds: 150, variant: 'untimed', difficulty: 1, questionCount: 10, contrast: true }),
      practise('d10-write', 'stroke-master', 'practice', ['eating'], { durationTargetSeconds: 60, variant: '吃 from memory' }),
      tones('d10-tones', 'learn', ['cat', 'tea', 'horse', 'big'], ['eight', 'person', 'five', 'six'], { durationTargetSeconds: 120, variant: 'meet the four tones; high against falling, rising against low', difficulty: 0, questionCount: 8 }),
    ],
  },
  {
    id: 'lesson.foundations-11',
    version: 1,
    day: 11,
    titleZh: '颜色',
    prerequisiteLessonIds: ['lesson.foundations-10'],
    review: DRAFT,
    steps: [
      practise('d11-review', 'character-smash', 'review', [...DAY10_A, ...DAY10_B], { durationTargetSeconds: 90, variant: 'review day 10', difficulty: 1, questionCount: 6 }),
      meet('d11-learn-a', DAY11_A, [], { durationTargetSeconds: 75, variant: 'red, blue, green' }),
      practise('d11-hunt-a', 'sound-hunt', 'learn', DAY11_A, { durationTargetSeconds: 75, variant: 'three colours against each other', difficulty: 1, questionCount: 6, contrast: true }),
      meet('d11-learn-b', DAY11_B, [], { durationTargetSeconds: 75, variant: 'yellow, black, white' }),
      practise('d11-hunt-b', 'sound-hunt', 'learn', COLOURS, { durationTargetSeconds: 120, variant: 'six colours against each other', difficulty: 1, questionCount: 8, contrast: true }),
      practise('d11-character-smash', 'character-smash', 'learn', COLOURS, { durationTargetSeconds: 120, variant: 'the character before 色 tells them apart', difficulty: 1, questionCount: 8, contrast: true }),
      practise('d11-conflict', 'color-conflict', 'practice', COLOURS, { durationTargetSeconds: 120, variant: 'each rule alone, each with a conflict, then switching', difficulty: 1, questionCount: 12, contrast: true }),
      tones('d11-tones', 'practice', [], ['cat', 'tea', 'horse', 'big', 'seven', 'door', 'water', 'moon'], { durationTargetSeconds: 110, variant: 'all four tones', difficulty: 1, questionCount: 8 }),
    ],
  },
  {
    id: 'lesson.foundations-12',
    version: 1,
    day: 12,
    titleZh: '米饭和牛奶',
    prerequisiteLessonIds: ['lesson.foundations-11'],
    review: DRAFT,
    steps: [
      practise('d12-review', 'character-smash', 'review', COLOURS, { durationTargetSeconds: 75, variant: 'review day 11', difficulty: 1, questionCount: 6, contrast: true }),
      meet('d12-learn-a', FOOD, [], { durationTargetSeconds: 120, variant: 'rice, bread, milk, egg, orange' }),
      practise('d12-hunt-a', 'sound-hunt', 'learn', FOOD, { durationTargetSeconds: 120, variant: 'untimed, all earlier words as distractors', difficulty: 1, questionCount: 8 }),
      meet('d12-learn-b', MEASURES, ['piece', 'volume'], { durationTargetSeconds: 150, variant: 'measure words with what they count; tracing 个、本' }),
      practise('d12-hunt-b', 'sound-hunt', 'learn', MEASURES, { durationTargetSeconds: 120, variant: 'measure words against each other', difficulty: 1, questionCount: 8, contrast: true }),
      practise('d12-character-smash', 'character-smash', 'learn', [...FOOD, ...MEASURES], { durationTargetSeconds: 150, variant: 'untimed', difficulty: 1, questionCount: 10, contrast: true }),
      market('d12-market', 'practice', ['rice', 'milk', 'one-apple', 'two-eggs', 'three-oranges', 'four-bread', 'two-teas', 'one-cup-water', 'one-bottle-water', 'two-books'], { durationTargetSeconds: 180, variant: 'bare nouns, then one amount each', questionCount: 8 }),
      practise('d12-write', 'stroke-master', 'practice', ['piece', 'volume'], { durationTargetSeconds: 100, variant: '个、本 from memory' }),
    ],
  },
  {
    id: 'lesson.foundations-13',
    version: 1,
    day: 13,
    titleZh: '我和你',
    prerequisiteLessonIds: ['lesson.foundations-12'],
    review: DRAFT,
    steps: [
      practise('d13-review', 'sound-hunt', 'review', FOOD, { durationTargetSeconds: 75, variant: 'review day 12', difficulty: 1, questionCount: 5 }),
      meet('d13-learn-a', DAY13_A, ['me', 'you'], { durationTargetSeconds: 160, variant: 'me, you, teacher, student; tracing 我、你' }),
      practise('d13-hunt-a', 'sound-hunt', 'learn', DAY13_A, { durationTargetSeconds: 100, variant: 'four people against each other', difficulty: 1, questionCount: 6, contrast: true }),
      meet('d13-learn-b', DAY13_B, [], { durationTargetSeconds: 100, variant: 'want, like, thanks, goodbye' }),
      practise('d13-hunt-b', 'sound-hunt', 'learn', [...DAY13_A, ...DAY13_B], { durationTargetSeconds: 120, variant: 'people and wishes against each other', difficulty: 1, questionCount: 8, contrast: true }),
      practise('d13-character-smash', 'character-smash', 'learn', [...DAY13_A, ...DAY13_B], { durationTargetSeconds: 150, variant: 'untimed', difficulty: 1, questionCount: 10, contrast: true }),
      practise('d13-write', 'stroke-master', 'practice', ['me', 'you'], { durationTargetSeconds: 140, variant: '我、你 from memory' }),
      tones('d13-tones', 'learn', ['chair'], ['apple', 'banana', 'table', 'red', 'rice', 'egg', 'bread'], { durationTargetSeconds: 130, variant: 'words of two syllables; the neutral tone', difficulty: 1, questionCount: 8 }),
    ],
  },
  // Week 2 review: no new items; every Week 2 concept is asked exactly once.
  {
    id: 'lesson.foundations-14',
    version: 1,
    day: 14,
    titleZh: '第二周复习',
    prerequisiteLessonIds: ['lesson.foundations-13'],
    review: DRAFT,
    steps: [
      practise('d14-hunt-a', 'sound-hunt', 'review', [...DAY9, ...FOOD], { durationTargetSeconds: 140, variant: 'review days 9 and 12', difficulty: 1, questionCount: 11 }),
      practise('d14-smash-a', 'character-smash', 'review', [...DAY10_A, ...DAY10_B], { durationTargetSeconds: 110, variant: 'review day 10', difficulty: 1, questionCount: 8 }),
      practise('d14-hunt-b', 'sound-hunt', 'review', COLOURS, { durationTargetSeconds: 75, variant: 'review day 11', difficulty: 1, questionCount: 6, contrast: true }),
      practise('d14-smash-b', 'character-smash', 'review', MEASURES, { durationTargetSeconds: 75, variant: 'review measure words', difficulty: 1, questionCount: 5, contrast: true }),
      practise('d14-hunt-c', 'sound-hunt', 'review', [...DAY13_A, ...DAY13_B], { durationTargetSeconds: 110, variant: 'review day 13', difficulty: 1, questionCount: 8 }),
      tones('d14-tones', 'review', [], ['book', 'ten', 'dog', 'two', 'milk', 'green', 'teacher', 'goodbye'], { durationTargetSeconds: 110, variant: 'tones of one and two syllables', difficulty: 1, questionCount: 8 }),
      market('d14-market', 'review', ['two-teas', 'one-bottle-water', 'apple-teas', 'bread-water', 'eggs-water', 'book-oranges'], { durationTargetSeconds: 180, variant: 'one amount, then two in one order', questionCount: 6 }),
      practise('d14-write', 'stroke-master', 'review', WRITABLE_WEEK2, { durationTargetSeconds: 200, variant: 'writing review 上下山吃个本我你' }),
    ],
  },
  // The day field sorts packs after Foundations. This pack can be opened independently.
  {
    id: 'lesson.family',
    version: 1,
    day: 15,
    titleZh: '家人',
    prerequisiteLessonIds: [],
    review: DRAFT,
    steps: [
      meet('family-home', FAMILY_HOME, [], { durationTargetSeconds: 90, variant: 'family and parents' }),
      practise('family-parents', 'sound-hunt', 'learn', FAMILY_HOME, { durationTargetSeconds: 60, variant: 'family and parents', difficulty: 1, questionCount: 3, contrast: true }),
      meet('family-siblings', SIBLINGS, [], { durationTargetSeconds: 120, variant: 'older and younger siblings' }),
      practise('family-hunt', 'sound-hunt', 'learn', FAMILY, { durationTargetSeconds: 105, variant: 'relatives together', difficulty: 1, questionCount: 7, contrast: true }),
      practise('family-read', 'character-smash', 'learn', FAMILY, { durationTargetSeconds: 105, variant: 'untimed', difficulty: 1, questionCount: 7, contrast: true }),
    ],
  },
  // The first phrase patterns, 我是…。 and 你是…吗？ (ADR 0033). To be tried with a beginner before the others are written.
  {
    id: 'lesson.phrases-1',
    version: 1,
    day: 16,
    titleZh: '我是学生',
    prerequisiteLessonIds: ['lesson.foundations-13'],
    review: DRAFT,
    steps: [
      meetPhrases('phrases1-meet-a', I_AM, { durationTargetSeconds: 45, variant: 'who is speaking: 我是…' }),
      meetPhrases('phrases1-meet-b', [...ARE_YOU, 'yes', 'no'], { durationTargetSeconds: 75, variant: 'asking someone: 你是…吗？ and the two answers' }),
      practisePhrases('phrases1-hunt', 'sound-hunt', [...I_AM, ...ARE_YOU], { durationTargetSeconds: 120, variant: 'the four scenes against each other', difficulty: 1, questionCount: 8, contrast: true }),
      practisePhrases('phrases1-reply', 'quick-reply', [...ARE_YOU, 'yes', 'no'], { durationTargetSeconds: 120, variant: 'answer for the person who is asked', questionCount: 8 }),
      practisePhrases('phrases1-read', 'character-smash', [...I_AM, ...ARE_YOU], { durationTargetSeconds: 100, variant: 'untimed', difficulty: 1, questionCount: 6, contrast: true }),
    ],
  },
];
