// Builds activity runs from the authored Foundations lessons for both
// clients. Eligibility comes from the lesson plan (what earlier steps and
// prerequisite lessons introduce) until learner progress is persisted in M4.
// Seeds derive from profile, step, local date and attempt, so a given run
// produces the same questions in 2D and AR.
import type { BilingualText } from './routes.js';
import { CONTENT } from '../content/catalog.js';
import { createRegistry } from '../content/registry.js';
import type { Lesson, LessonStep } from '../content/schema.js';
import { knownBeforeSteps, stepKey } from '../core/curriculum/introductions.js';
import { ACTIVITY_DEFINITIONS, type ActivityId } from '../core/activities/definitions.js';
import type { DiscoveryConfig } from '../core/activities/discovery.js';
import { SELECTION_ACTIVITIES, SELECTION_RULES, type SelectionActivityId, type SelectionConfig } from '../core/activities/selection.js';
import type { StrokeMasterConfig } from '../core/activities/stroke-master.js';
import { conceptSkillKey, type Mode } from '../core/learning.js';
import { hashSeed } from '../core/random.js';

export const contentRegistry = createRegistry(CONTENT);
export const LESSONS: readonly Lesson[] = [...CONTENT.lessons].sort((a, b) => a.day - b.day);
const KNOWN_BEFORE = knownBeforeSteps(LESSONS);
const FACTS = contentRegistry.conceptFacts();

/** Activity names for menus and step lists (navigation: Mandarin first). */
export const ACTIVITY_LABELS: Readonly<Record<ActivityId, BilingualText>> = {
  'object-discovery': { zh: '认识新词', en: 'Object Discovery' },
  'sound-hunt': { zh: '听音找物', en: 'Sound Hunt' },
  'character-smash': { zh: '汉字快选', en: 'Character Smash' },
  'number-rush': { zh: '数字快选', en: 'Number Rush' },
  'stroke-master': { zh: '笔画练习', en: 'Stroke Master' },
  'memory-chamber': { zh: '记忆宫格', en: 'Memory Chamber' },
  'tone-master': { zh: '声调练习', en: 'Tone Master' },
  'color-conflict': { zh: '颜色挑战', en: 'Color Conflict' },
  'whats-missing': { zh: '少了什么', en: "What's Missing" },
  'mandarin-market': { zh: '中文市场', en: 'Mandarin Market' },
};

export interface RunContext {
  profileId: string;
  /** Local calendar date, YYYY-MM-DD. */
  localDate: string;
  /** How many times this step was started before in this session. */
  attempt: number;
  mode: Mode;
}

/** A writing run before its stroke data is loaded: the client adds items and its surface. */
export interface WritingPlan {
  config: Omit<StrokeMasterConfig, 'items' | 'surface'>;
  /** Concepts in authored order with the path of their stroke data. */
  characters: { conceptId: string; strokes: string }[];
}

export type PlannedRun =
  | { kind: 'selection'; config: SelectionConfig }
  | { kind: 'discovery'; config: DiscoveryConfig }
  | ({ kind: 'writing' } & WritingPlan)
  | { kind: 'later'; milestone: string };

/** Activities both clients can run; other steps show as coming in a later update. */
export const isPlayable = (step: LessonStep): boolean =>
  ACTIVITY_DEFINITIONS[step.activityId].milestone === 'M2' || step.activityId === 'stroke-master';

const isSelection = (id: ActivityId): id is SelectionActivityId => (SELECTION_ACTIVITIES as readonly string[]).includes(id);

/** Concept IDs a step works with, in authored order, without repeats. */
export function stepConcepts(step: LessonStep): string[] {
  return [...new Set([...step.introduces, ...step.practices].map((r) => r.conceptId))];
}

export function findStep(lessonId: string, stepId: string): { lesson: Lesson; step: LessonStep } | undefined {
  const lesson = LESSONS.find((l) => l.id === lessonId);
  const step = lesson?.steps.find((s) => s.id === stepId);
  return lesson && step ? { lesson, step } : undefined;
}

export function planRun(lesson: Lesson, step: LessonStep, context: RunContext): PlannedRun {
  const runId = `${context.profileId}:${step.id}:${context.localDate}:${context.attempt}`;
  if (step.activityId === 'object-discovery') {
    return {
      kind: 'discovery',
      config: {
        runId,
        purpose: step.purpose,
        mode: context.mode,
        conceptIds: stepConcepts(step),
        introduces: [...new Set(step.introduces.map((r) => r.skill))],
      },
    };
  }
  if (step.activityId === 'stroke-master') {
    const characters = [...step.introduces, ...step.practices]
      .filter((r) => r.skill === 'writing')
      .map((r) => ({ conceptId: r.conceptId, strokes: contentRegistry.strokes(r.conceptId) }))
      .filter((c, i, all): c is { conceptId: string; strokes: string } => Boolean(c.strokes) && all.findIndex((o) => o.conceptId === c.conceptId) === i);
    if (characters.length === 0) return { kind: 'later', milestone: ACTIVITY_DEFINITIONS[step.activityId].milestone };
    return {
      kind: 'writing',
      characters,
      config: {
        runId,
        seed: hashSeed(context.profileId, step.id, context.localDate, context.attempt),
        purpose: step.purpose,
        mode: context.mode,
        guided: step.purpose === 'learn',
        introduces: [...new Set(step.introduces.filter((r) => r.skill === 'writing').map((r) => r.skill))],
      },
    };
  }
  if (!isSelection(step.activityId)) return { kind: 'later', milestone: ACTIVITY_DEFINITIONS[step.activityId].milestone };
  const skill = SELECTION_RULES[step.activityId].skill;
  const known = KNOWN_BEFORE.get(stepKey(lesson.id, step.id)) ?? new Set<string>();
  return {
    kind: 'selection',
    config: {
      runId,
      seed: hashSeed(context.profileId, step.id, context.localDate, context.attempt),
      activityId: step.activityId,
      purpose: step.purpose,
      mode: context.mode,
      eligibleConceptIds: FACTS.filter((f) => known.has(conceptSkillKey({ conceptId: f.id, skill }))).map((f) => f.id),
      targetConceptIds: step.practices.map((r) => r.conceptId),
      difficulty: step.difficulty ?? 0,
      questionCount: step.questionCount ?? 5,
      demo: step.purpose === 'learn',
    },
  };
}

export const conceptFacts = () => FACTS;

/** Local calendar date for seeds and daily records. */
export function localDate(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
