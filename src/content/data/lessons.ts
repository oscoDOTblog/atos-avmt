// Foundations Days 1–3 (docs/CONTENT_GUIDE.md §1.1–1.2): introduce →
// demonstrate → guided → independent practice, in chunks of 3–5 new items.
// Writing steps use Stroke Master (M3); the validator checks the order of
// introduction and that every scored step can generate questions.
import type { ConceptSkillRef, Skill } from '../../core/learning.js';
import type { Lesson } from '../schema.js';

const DRAFT = { status: 'draft' } as const;
const refs = (skill: Skill, ...keys: string[]): ConceptSkillRef[] => keys.map((k) => ({ conceptId: `vocab.${k}`, skill }));
const each = (skills: Skill[], ...keys: string[]): ConceptSkillRef[] => skills.flatMap((s) => refs(s, ...keys));

const OBJECT = ['listening', 'reading', 'visual-recall'] as Skill[];
const NUMBER = ['listening', 'reading'] as Skill[];
const DAY1_OBJECTS = ['apple', 'water', 'book'];
const DAY2_OBJECTS = ['cat', 'dog', 'tea', 'banana', 'chair'];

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
      { id: 'd1-numbers', activityId: 'object-discovery', purpose: 'learn', introduces: each(NUMBER, 'one', 'two', 'three'), practices: [], durationTargetSeconds: 60, variant: 'quantity visualization 1-3' },
      { id: 'd1-number-rush', activityId: 'number-rush', purpose: 'learn', introduces: [], practices: refs('reading', 'one', 'two', 'three'), durationTargetSeconds: 90, variant: 'untimed 1-3', difficulty: 0, questionCount: 6 },
      { id: 'd1-character-smash', activityId: 'character-smash', purpose: 'learn', introduces: [], practices: refs('reading', ...DAY1_OBJECTS), durationTargetSeconds: 90, variant: 'untimed', difficulty: 0, questionCount: 6 },
      { id: 'd1-write', activityId: 'stroke-master', purpose: 'learn', introduces: refs('writing', 'one', 'two', 'three'), practices: [], durationTargetSeconds: 180, variant: 'observe/trace 横, guided 一二三' },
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
      { id: 'd3-numbers-a', activityId: 'object-discovery', purpose: 'learn', introduces: each(NUMBER, 'four', 'five'), practices: [], durationTargetSeconds: 45, variant: 'chunk 4-5' },
      { id: 'd3-number-rush-a', activityId: 'number-rush', purpose: 'learn', introduces: [], practices: refs('reading', 'one', 'two', 'three', 'four', 'five'), durationTargetSeconds: 90, variant: 'untimed 1-5', difficulty: 1, questionCount: 6 },
      { id: 'd3-numbers-b', activityId: 'object-discovery', purpose: 'learn', introduces: each(NUMBER, 'six', 'seven', 'eight', 'nine', 'ten'), practices: [], durationTargetSeconds: 90, variant: 'chunk 6-10' },
      { id: 'd3-number-rush-b', activityId: 'number-rush', purpose: 'learn', introduces: [], practices: refs('reading', 'six', 'seven', 'eight', 'nine', 'ten'), durationTargetSeconds: 120, variant: 'untimed 1-10, all 1-10 as distractors', difficulty: 2, questionCount: 8 },
      { id: 'd3-write', activityId: 'stroke-master', purpose: 'learn', introduces: refs('writing', 'ten'), practices: [], durationTargetSeconds: 120, variant: 'observe/trace 竖, guided 十' },
    ],
  },
];
