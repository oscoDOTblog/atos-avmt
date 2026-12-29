// Builds activity runs from the authored Foundations lessons for both
// clients. The lesson plan says what a step may use (what earlier steps and
// prerequisite lessons introduce); the learner's saved progress says what they
// have met. Lessons are open in any order, so `planStep` introduces words the
// learner has not met before asking about them (ADR 0020).
// Seeds derive from profile, step, local date and attempt, so a given run
// produces the same questions in 2D and AR.
import type { BilingualText } from './routes.js';
import { CONTENT } from '../content/catalog.js';
import { createRegistry } from '../content/registry.js';
import type { Lesson, LessonStep } from '../content/schema.js';
import { knownBeforeSteps, metByLearner, stepKey } from '../core/curriculum/introductions.js';
import type { LessonProgress } from '../core/curriculum/lesson-progress.js';
import { ACTIVITY_DEFINITIONS, type ActivityId } from '../core/activities/definitions.js';
import type { DiscoveryConfig } from '../core/activities/discovery.js';
import type { MarketConfig } from '../core/activities/market.js';
import { isMemoryGrid, type MemoryDifficulty, type MemoryGridConfig } from '../core/activities/memory-grid.js';
import { generateSelectionQuestions, SELECTION_RULES, type SelectionConfig } from '../core/activities/selection.js';
import type { StrokeMasterConfig } from '../core/activities/stroke-master.js';
import { conceptSkillKey, type ConceptSkillRef, type Mode, type Skill } from '../core/learning.js';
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
  'number-order': { zh: '数字排序', en: 'Number Order' },
  'quick-reply': { zh: '一问一答', en: 'Quick Reply' },
};

export interface RunContext {
  profileId: string;
  /** Local calendar date, YYYY-MM-DD. */
  localDate: string;
  /** Attempts at this step before on this date (LocalData.beginRun). */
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
  | { kind: 'discovery'; config: DiscoveryConfig; traces?: WritingPlan['characters'] }
  | ({ kind: 'writing' } & WritingPlan)
  | { kind: 'memory'; config: MemoryGridConfig }
  | { kind: 'market'; config: MarketConfig }
  | { kind: 'later'; milestone: string };

/**
 * Activities each client can run; other steps show as coming in a later
 * update. The sets differ only while an activity is built one client at a time.
 */
const PLAYABLE: Readonly<Record<Mode, ReadonlySet<ActivityId>>> = {
  '2d': new Set(['object-discovery', 'sound-hunt', 'character-smash', 'number-rush', 'stroke-master', 'memory-chamber', 'number-order', 'whats-missing', 'tone-master', 'mandarin-market', 'color-conflict', 'quick-reply']),
  ar: new Set(['object-discovery', 'sound-hunt', 'character-smash', 'number-rush', 'stroke-master', 'memory-chamber', 'number-order', 'whats-missing', 'tone-master', 'mandarin-market', 'color-conflict', 'quick-reply']),
};
export const isPlayable = (step: LessonStep, mode: Mode): boolean => PLAYABLE[mode].has(step.activityId);

/** Concept IDs a step works with, in authored order, without repeats. */
export function stepConcepts(step: LessonStep): string[] {
  return [...new Set([...step.introduces, ...step.practices].map((r) => r.conceptId))];
}

export function findStep(lessonId: string, stepId: string): { lesson: Lesson; step: LessonStep } | undefined {
  const lesson = LESSONS.find((l) => l.id === lessonId);
  const step = lesson?.steps.find((s) => s.id === stepId);
  return lesson && step ? { lesson, step } : undefined;
}

/** Stroke data for each concept to write, in order, without repeats. */
function strokePaths(refs: readonly ConceptSkillRef[]): WritingPlan['characters'] {
  return refs
    .filter((r) => r.skill === 'writing')
    .map((r) => ({ conceptId: r.conceptId, strokes: contentRegistry.strokes(r.conceptId) }))
    .filter((c, i, all): c is { conceptId: string; strokes: string } => Boolean(c.strokes) && all.findIndex((o) => o.conceptId === c.conceptId) === i);
}

/** The trace of the word just shown in Object Discovery: watch, then follow (ADR 0022). */
export function planTrace(discovery: DiscoveryConfig, traces: WritingPlan['characters'], conceptId: string): WritingPlan {
  const runId = `${discovery.runId}:trace:${conceptId}`;
  return {
    characters: traces.filter((t) => t.conceptId === conceptId),
    config: { runId, seed: hashSeed(runId), purpose: 'learn', mode: discovery.mode, guided: true, traceOnly: true, introduces: ['writing'] },
  };
}

const marketOrder = (id: string) => {
  const { lines } = contentRegistry.order(id);
  return { id, lines };
};

/** Start of the IDs of every run of a step on a date; the attempt follows. */
export const runPrefix = (profileId: string, stepId: string, date: string): string => `${profileId}:${stepId}:${date}:`;

export function planRun(lesson: Lesson, step: LessonStep, context: RunContext): PlannedRun {
  const runId = `${runPrefix(context.profileId, step.id, context.localDate)}${context.attempt}`;
  if (step.activityId === 'object-discovery') {
    const traces = strokePaths(step.introduces);
    return {
      kind: 'discovery',
      ...(traces.length > 0 ? { traces } : {}),
      config: {
        runId,
        purpose: step.purpose,
        mode: context.mode,
        conceptIds: stepConcepts(step),
        introduces: [...new Set(step.introduces.map((r) => r.skill))].filter((skill) => skill !== 'writing'),
        ...(traces.length > 0 ? { traces: traces.map((t) => t.conceptId) } : {}),
      },
    };
  }
  if (step.activityId === 'stroke-master') {
    const characters = strokePaths([...step.introduces, ...step.practices]);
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
  if (isMemoryGrid(step.activityId)) {
    return {
      kind: 'memory',
      config: {
        runId,
        seed: hashSeed(context.profileId, step.id, context.localDate, context.attempt),
        activityId: step.activityId,
        purpose: step.purpose,
        mode: context.mode,
        conceptIds: step.practices.filter((r) => r.skill === 'visual-recall').map((r) => r.conceptId),
        difficulty: (step.difficulty ?? 0) as MemoryDifficulty,
        demo: false,
      },
    };
  }
  if (step.activityId === 'mandarin-market') {
    const known = KNOWN_BEFORE.get(stepKey(lesson.id, step.id)) ?? new Set<string>();
    return {
      kind: 'market',
      config: {
        runId,
        seed: hashSeed(context.profileId, step.id, context.localDate, context.attempt),
        activityId: step.activityId,
        purpose: step.purpose,
        mode: context.mode,
        orders: (step.orders ?? []).map((id) => marketOrder(id)),
        stock: CONTENT.stock.filter((s) => [s.item, s.noun].every((conceptId) => known.has(conceptSkillKey({ conceptId, skill: 'listening' })))),
        questionCount: step.questionCount ?? 6,
      },
    };
  }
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
      eligibleConceptIds: skill === 'tone' ? stepConcepts(step) : FACTS.filter(
        (f) => known.has(conceptSkillKey({ conceptId: f.id, skill })) && (!step.contrast || step.practices.some((r) => r.conceptId === f.id)),
      ).map((f) => f.id),
      targetConceptIds: skill === 'tone' ? stepConcepts(step) : step.practices.map((r) => r.conceptId),
      difficulty: step.difficulty ?? 0,
      questionCount: step.questionCount ?? 5,
      // Every activity starts with its first real question (ADR 0023).
      demo: false,
    },
  };
}

/** Most new words shown before one step (CONTENT_GUIDE §1.1: chunks of 3–5). */
export const MAX_NEW_BEFORE_STEP = 5;
/** A review with at least this many known words asks only those. */
export const MIN_REVIEW_WORDS = 3;

export interface StepPlan {
  /** Object Discovery of words the learner has not met, played before `run`. */
  introduction: DiscoveryConfig | null;
  /** The step itself. It assumes the introduction was completed. */
  run: PlannedRun;
}

/** What this learner has met, from their saved lesson progress. */
export const metConcepts = (progressOf: (lessonId: string) => Readonly<LessonProgress> | undefined): ReadonlySet<string> =>
  metByLearner(LESSONS, progressOf);

/** Skills each concept's own Object Discovery step introduces. */
const DISCOVERED = new Map<string, Set<Skill>>();
for (const step of LESSONS.flatMap((l) => l.steps)) {
  if (step.activityId !== 'object-discovery') continue;
  // Not writing: an early introduction shows the word and leaves tracing to its own lesson.
  for (const { conceptId, skill } of step.introduces.filter((r) => r.skill !== 'writing')) DISCOVERED.set(conceptId, (DISCOVERED.get(conceptId) ?? new Set()).add(skill));
}

function introductionFor(step: LessonStep, context: RunContext, conceptIds: readonly string[]): DiscoveryConfig | null {
  if (conceptIds.length === 0) return null;
  const [first, ...rest] = conceptIds.map((id) => DISCOVERED.get(id) ?? new Set<Skill>());
  return {
    runId: `${context.profileId}:${step.id}:${context.localDate}:${context.attempt}:introduction`,
    purpose: 'learn',
    mode: context.mode,
    conceptIds,
    // One list serves every item, so it holds only what they all introduce.
    introduces: [...first].filter((skill) => rest.every((skills) => skills.has(skill))),
  };
}

/** Which of a step's words to ask, and which of them to introduce first. */
function chooseWords(step: LessonStep, skill: Skill, met: ReadonlySet<string>): { ask: string[]; introduce: string[]; dropped: boolean } {
  const words = [...new Set(step.practices.filter((r) => r.skill === skill).map((r) => r.conceptId))];
  const known = words.filter((conceptId) => met.has(conceptSkillKey({ conceptId, skill })));
  const enough = step.purpose === 'review' && known.length >= MIN_REVIEW_WORDS;
  const introduce = enough ? [] : words.filter((id) => !known.includes(id)).slice(0, MAX_NEW_BEFORE_STEP);
  const ask = words.filter((id) => known.includes(id) || introduce.includes(id));
  return { ask, introduce, dropped: ask.length < words.length };
}

/** Fewest orders worth opening the stall for. */
const MIN_ORDERS = 3;

/**
 * Mandarin Market uses only words this learner has met (ADR 0027): the orders
 * they know, then those that need the fewest new words. Someone who opens it
 * early gets orders of the things just introduced, by their names alone.
 */
function planMarket(step: LessonStep, context: RunContext, met: ReadonlySet<string>, config: MarketConfig): StepPlan {
  const introduce: string[] = [];
  const has = (id: string) => introduce.includes(id) || met.has(conceptSkillKey({ conceptId: id, skill: 'listening' }));
  const missing = (order: MarketConfig['orders'][number]) =>
    [...new Set(order.lines.flatMap((l) => [l.noun, l.item, l.number, l.measure]))].filter((id): id is string => id !== undefined && !has(id));
  let orders = config.orders.filter((order) => missing(order).length === 0);
  if (orders.length < config.orders.length && !(step.purpose === 'review' && orders.length >= MIN_ORDERS)) {
    for (const order of config.orders) {
      const words = missing(order);
      if (introduce.length + words.length <= MAX_NEW_BEFORE_STEP) introduce.push(...words);
    }
    orders = config.orders.filter((order) => missing(order).length === 0);
  }
  const plain = CONTENT.stock.filter((s) => s.item === s.noun);
  for (const { item } of plain) {
    if (plain.filter((s) => has(s.item)).length >= MIN_ORDERS || introduce.length >= MAX_NEW_BEFORE_STEP) break;
    if (!has(item)) introduce.push(item);
  }
  for (const { item } of plain) {
    if (orders.length >= MIN_ORDERS) break;
    if (has(item) && !orders.some((o) => o.id === item)) orders = [...orders, marketOrder(item)];
  }
  const stock = CONTENT.stock.filter((s) => has(s.item) && has(s.noun) && (config.stock.some((c) => c.item === s.item) || introduce.includes(s.item)));
  const questionCount = Math.min(config.questionCount, orders.length);
  return { introduction: introductionFor(step, context, introduce), run: { kind: 'market', config: { ...config, orders, stock, questionCount } } };
}

/** The words that show the four tones, one each: the first Tone Master step's own. */
const TONE_EXAMPLES: readonly string[] = LESSONS.flatMap((l) => l.steps).find((s) => s.activityId === 'tone-master')?.introduces.map((r) => r.conceptId) ?? [];

/**
 * Tone Master asks words the learner can already hear (ADR 0025). First it
 * shows the words the step introduces, and the four tones to a learner who has
 * not seen them, each with its tones drawn beside it.
 */
function planTones(step: LessonStep, context: RunContext, met: ReadonlySet<string>, config: SelectionConfig): StepPlan {
  const has = (conceptId: string, skill: Skill) => met.has(conceptSkillKey({ conceptId, skill }));
  const examples = TONE_EXAMPLES.every((id) => has(id, 'tone')) ? [] : TONE_EXAMPLES;
  const show = [...new Set([...examples, ...step.introduces.map((r) => r.conceptId).filter((id) => !has(id, 'tone'))])];
  const words = stepConcepts(step);
  const heard = words.filter((id) => has(id, 'listening'));
  if (!(step.purpose === 'review' && heard.length >= MIN_REVIEW_WORDS)) {
    show.push(...words.filter((id) => !heard.includes(id) && !show.includes(id)).slice(0, Math.max(0, MAX_NEW_BEFORE_STEP - show.length)));
  }
  // The examples are asked too when the step has too few words this learner knows.
  const known = words.filter((id) => heard.includes(id) || show.includes(id));
  const ask = known.length >= MIN_REVIEW_WORDS ? known : [...new Set([...known, ...examples])];
  const introduction = introductionFor(step, context, show);
  if (introduction) introduction.introduces = show.every((id) => has(id, 'listening')) ? ['tone'] : [...introduction.introduces, 'tone'];
  const questionCount = ask.length < words.length ? Math.min(config.questionCount, ask.length * (step.purpose === 'review' ? 1 : 2)) : config.questionCount;
  return { introduction, run: { kind: 'selection', config: { ...config, eligibleConceptIds: ask, targetConceptIds: ask, questionCount } } };
}

/**
 * Plans a step for one learner. In lesson order everything a step uses has
 * been met, and the plan is the authored one.
 */
export function planStep(lesson: Lesson, step: LessonStep, context: RunContext, met: ReadonlySet<string>): StepPlan {
  const plan = planKnown(lesson, step, context, met);
  // A phrase comes after the words in it (ADR 0033), so those the learner has not met lead the introduction.
  const words = [...new Set(stepConcepts(step).flatMap((id) => contentRegistry.phrases.get(id)?.wordIds ?? []))];
  const unmet = words.filter((conceptId) => !met.has(conceptSkillKey({ conceptId, skill: 'listening' })));
  if (unmet.length === 0) return plan;
  return { ...plan, introduction: introductionFor(step, context, [...unmet, ...(plan.introduction?.conceptIds ?? [])]) };
}

function planKnown(lesson: Lesson, step: LessonStep, context: RunContext, met: ReadonlySet<string>): StepPlan {
  const run = planRun(lesson, step, context);
  if (run.kind === 'memory') {
    const { ask, introduce } = chooseWords(step, 'visual-recall', met);
    return { introduction: introductionFor(step, context, introduce), run: { ...run, config: { ...run.config, conceptIds: ask } } };
  }
  if (run.kind === 'writing' && !run.config.guided) {
    // Writing from memory needs the character traced once first.
    const known = run.characters.filter(({ conceptId }) => met.has(conceptSkillKey({ conceptId, skill: 'writing' })));
    if (known.length > 0) return { introduction: null, run: { ...run, characters: known } };
    return {
      introduction: null,
      run: { ...run, characters: run.characters.slice(0, MAX_NEW_BEFORE_STEP), config: { ...run.config, purpose: 'learn', guided: true, introduces: ['writing'] } },
    };
  }
  if (run.kind === 'market') return planMarket(step, context, met, run.config);
  if (run.kind !== 'selection') return { introduction: null, run };
  if (run.config.activityId === 'tone-master') return planTones(step, context, met, run.config);

  const { skill } = SELECTION_RULES[run.config.activityId];
  const { ask, introduce, dropped } = chooseWords(step, skill, met);
  const planned = run.config.eligibleConceptIds;
  const pool = new Set([...ask, ...planned.filter((conceptId) => met.has(conceptSkillKey({ conceptId, skill })))]);
  const configFor = (extra: readonly string[]): SelectionConfig => ({
    ...run.config,
    eligibleConceptIds: FACTS.filter((f) => pool.has(f.id) || extra.includes(f.id)).map((f) => f.id),
    targetConceptIds: ask,
    // Fewer words, fewer questions: a review asks each once, practice up to twice.
    questionCount: dropped ? Math.min(run.config.questionCount, ask.length * (step.purpose === 'review' ? 1 : 2)) : run.config.questionCount,
  });
  let config = configFor([]);
  if (!generateSelectionQuestions(config, FACTS).ok) {
    // Look-alikes can leave a word with no wrong answer to offer: introduce one more word.
    const extra = [...planned].reverse().find((id) => !pool.has(id) && generateSelectionQuestions(configFor([id]), FACTS).ok);
    if (extra) {
      introduce.push(extra);
      config = configFor([extra]);
    }
  }
  return { introduction: introductionFor(step, context, introduce), run: { kind: 'selection', config } };
}

/**
 * The same plan, asking `focus` first: the words to review, with enough other
 * words of the step between them, so that each comes up about twice.
 */
export function focusPlan(plan: StepPlan, focus: readonly string[]): StepPlan {
  if (plan.run.kind !== 'selection') return plan;
  const { config } = plan.run;
  const targets = config.targetConceptIds ?? config.eligibleConceptIds;
  const first = targets.filter((id) => focus.includes(id));
  if (first.length === 0) return plan;
  const size = Math.min(config.questionCount, Math.max(first.length, Math.ceil(config.questionCount / 2), MIN_REVIEW_WORDS));
  const focused = { ...config, targetConceptIds: [...first, ...targets.filter((id) => !first.includes(id))].slice(0, size) };
  return generateSelectionQuestions(focused, FACTS).ok ? { ...plan, run: { kind: 'selection', config: focused } } : plan;
}

/** Concept-skills a run introduced that its step does not introduce by itself, to be saved with it. */
export function earlyIntroductions(step: LessonStep, introduced: readonly ConceptSkillRef[]): string[] {
  const own = new Set(step.introduces.map(conceptSkillKey));
  return introduced.map(conceptSkillKey).filter((key) => !own.has(key));
}

export const conceptFacts = () => FACTS;

/** Local calendar date for seeds and daily records. */
export function localDate(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
