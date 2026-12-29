// Content validator (docs/CONTENT_GUIDE.md §4, §4.2). Pure: file presence is
// injected so the same rules run in unit tests and in `npm run content:validate`.
//
// error   — the catalog is broken; the build fails.
// pending — allowed while content is in draft (unreviewed items, planned
//           assets, missing stroke data); fails a release validation.
// warning — worth a look, never fails.
import { ACTIVITY_DEFINITIONS, ACTIVITY_IDS, type ActivityId } from '../core/activities/definitions.js';
import { generateMarket, MAX_BASKET, orderUnits, type StockItem } from '../core/activities/market.js';
import { generateMemoryRounds, isMemoryGrid, type MemoryDifficulty } from '../core/activities/memory-grid.js';
import { generateSelectionQuestions, SELECTION_ACTIVITIES, SELECTION_RULES, type SelectionActivityId } from '../core/activities/selection.js';
import type { Tone } from '../core/activities/tones.js';
import { knownBeforeSteps, stepKey } from '../core/curriculum/introductions.js';
import { conceptSkillKey, type ConceptSkillRef, type Skill } from '../core/learning.js';
import { createRegistry, wordTones } from './registry.js';
import type { AssetKind, AssetRecord, ContentSource, Lesson, Review } from './schema.js';

export type IssueLevel = 'error' | 'pending' | 'warning';

export interface Issue {
  level: IssueLevel;
  code: string;
  id: string;
  message: string;
}

export interface ValidateOptions {
  /** Checks a path under `public/`. Omit to skip file checks. */
  fileExists?: (publicPath: string) => boolean;
  /** Release validation: pending issues become errors. */
  release?: boolean;
}

const HAN = /^\p{Script=Han}+$/u;
const PINYIN_SYLLABLES = /^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+(?:[ '][a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü]+)*$/;
const ID_PREFIX: Record<AssetKind, string> = { audio: 'audio.', image: 'image.', model: 'model.', demonstration: 'demo.', strokes: 'strokes.' };
const EXTENSIONS: Record<AssetKind, RegExp> = {
  audio: /\.(mp3|ogg|m4a)$/,
  image: /\.(png|webp|jpg|svg)$/,
  model: /\.glb$/,
  demonstration: /\.json$/,
  strokes: /\.json$/,
};
const PROVIDER_LICENSES: Record<AssetRecord['source']['provider'], readonly string[]> = {
  'amazon-polly': ['AWS-Polly-output'],
  'poly-pizza': ['CC0-1.0', 'CC-BY-3.0', 'CC-BY-4.0'],
  avmt: ['AVMT-original'],
  'dtp-manny': ['Owner-generated'],
  'hanzi-writer-data': ['Arphic-PL'],
};
const isSelection = (id: ActivityId): id is SelectionActivityId => (SELECTION_ACTIVITIES as readonly string[]).includes(id);

export function validateContent(source: ContentSource, options: ValidateOptions = {}): Issue[] {
  const issues: Issue[] = [];
  const add = (level: IssueLevel, code: string, id: string, message: string) => issues.push({ level, code, id, message });
  const registry = createRegistry(source);
  const licenses = new Map(source.licenses.map((l) => [l.id, l]));

  // ---- IDs ------------------------------------------------------------------
  const seen = new Set<string>();
  for (const { id } of [...source.assets, ...source.characters, ...source.vocabulary, ...source.phrases, ...source.orders, ...source.lessons]) {
    if (seen.has(id)) add('error', 'DUPLICATE_ID', id, 'ID is used more than once');
    seen.add(id);
  }

  const checkReview = (id: string, review: Review) => {
    if (review.status !== 'draft' && (!review.reviewer || !review.date)) {
      add('error', 'REVIEW_INCOMPLETE', id, `${review.status} needs a reviewer and a date`);
    }
    if (review.status !== 'approved') add('pending', 'NOT_APPROVED', id, `review status is ${review.status}`);
  };

  // ---- Assets ---------------------------------------------------------------
  for (const asset of source.assets) {
    if (!asset.id.startsWith(ID_PREFIX[asset.kind])) add('error', 'ID_FORMAT', asset.id, `${asset.kind} IDs start with ${ID_PREFIX[asset.kind]}`);
    if (asset.path.startsWith('/') || asset.path.includes('..') || !EXTENSIONS[asset.kind].test(asset.path)) {
      add('error', 'ASSET_PATH', asset.id, `invalid ${asset.kind} path ${asset.path}`);
    }
    const license = asset.licenseId ? licenses.get(asset.licenseId) : undefined;
    if (asset.licenseId && !license) add('error', 'UNKNOWN_LICENSE', asset.id, `unknown licence ${asset.licenseId}`);
    if (asset.licenseId && !PROVIDER_LICENSES[asset.source.provider].includes(asset.licenseId)) {
      add('error', 'LICENSE_MISMATCH', asset.id, `${asset.licenseId} is not accepted for ${asset.source.provider}`);
    }
    if (asset.kind === 'audio' && !asset.text) add('error', 'AUDIO_TEXT', asset.id, 'audio needs the Mandarin text it speaks');
    const exists = options.fileExists?.(asset.path);
    if (asset.status === 'present') {
      if (!license) add('error', 'LICENSE_REQUIRED', asset.id, 'a present asset needs a licence');
      if (asset.source.provider !== 'avmt' && asset.source.provider !== 'amazon-polly' && !asset.source.url) {
        add('error', 'SOURCE_URL', asset.id, 'external assets record their source URL');
      }
      if (license?.attribution && !asset.source.author) add('error', 'ATTRIBUTION', asset.id, `${license.id} needs the author's name`);
      if (exists === false) add('error', 'MISSING_FILE', asset.id, `public/${asset.path} does not exist`);
    } else {
      add('pending', 'ASSET_PLANNED', asset.id, `planned (${asset.source.provider})`);
      if (exists) add('warning', 'ASSET_UNMARKED', asset.id, `public/${asset.path} exists but the asset is still planned`);
    }
    checkReview(asset.id, asset.review);
  }

  const assetOfKind = (owner: string, id: string | undefined, kind: AssetKind, approved: boolean) => {
    if (!id) return;
    const asset = registry.assets.get(id);
    if (!asset) add('error', 'UNKNOWN_ASSET', owner, `${id} does not exist`);
    else if (asset.kind !== kind) add('error', 'ASSET_KIND', owner, `${id} is ${asset.kind}, expected ${kind}`);
    else if (approved && (asset.status !== 'present' || asset.review.status !== 'approved')) {
      add('error', 'APPROVED_DEPENDS_ON_UNAPPROVED', owner, `${id} is not a present, approved asset`);
    }
  };

  // ---- Characters -----------------------------------------------------------
  for (const c of source.characters) {
    if (!HAN.test(c.hanzi) || [...c.hanzi].length !== 1) add('error', 'HANZI', c.id, 'a character is exactly one Han character');
    if (c.id !== `char.${c.hanzi}`) add('error', 'ID_FORMAT', c.id, `expected char.${c.hanzi}`);
    if (c.pinyin.length === 0 || c.pinyin.some((p) => !PINYIN_SYLLABLES.test(p))) add('error', 'PINYIN', c.id, 'invalid pinyin');
    if (c.writingEnabled && !(c.strokeCount && c.strokeCount > 0)) add('error', 'STROKE_COUNT', c.id, 'writable characters need a stroke count');
    if (c.writingEnabled && !c.strokeAssetId) add('error', 'STROKES_MISSING', c.id, 'writable characters need a stroke asset');
    assetOfKind(c.id, c.strokeAssetId, 'strokes', c.review.status === 'approved');
    const strokes = c.strokeAssetId ? registry.assets.get(c.strokeAssetId) : undefined;
    if (strokes?.status === 'present' && strokes.strokeCount !== c.strokeCount) {
      add('error', 'STROKE_COUNT_MISMATCH', c.id, `stroke data has ${strokes.strokeCount} strokes, the character ${c.strokeCount}`);
    }
    for (const variant of c.variants ?? []) {
      if (!HAN.test(variant) || [...variant].length !== 1 || variant === c.hanzi) add('error', 'VARIANT', c.id, `invalid variant form ${variant}`);
    }
    checkReview(c.id, c.review);
  }

  // ---- Vocabulary -----------------------------------------------------------
  for (const v of source.vocabulary) {
    const approved = v.review.status === 'approved';
    if (!v.id.startsWith('vocab.')) add('error', 'ID_FORMAT', v.id, 'vocabulary IDs start with vocab.');
    if (!HAN.test(v.hanzi)) add('error', 'HANZI', v.id, 'hanzi must be Han characters only');
    if (!PINYIN_SYLLABLES.test(v.pinyin)) add('error', 'PINYIN', v.id, `invalid pinyin "${v.pinyin}"`);
    const chars = v.characterIds.map((id) => registry.characters.get(id));
    chars.forEach((c, i) => c || add('error', 'UNKNOWN_CHARACTER', v.id, `${v.characterIds[i]} does not exist`));
    if (chars.every(Boolean) && chars.map((c) => c?.hanzi).join('') !== v.hanzi) {
      add('error', 'CHARACTER_MISMATCH', v.id, 'characterIds do not spell the word');
    }
    if (new Set(v.skills).size !== v.skills.length) add('error', 'DUPLICATE_SKILL', v.id, 'skills repeat');
    if (v.skills.includes('tone') && !wordTones(v.pinyin, chars.map((c) => c?.pinyin ?? []))) {
      add('error', 'TONES', v.id, 'pinyin does not match the readings of its characters');
    }
    if (v.skills.includes('writing') && chars.some((c) => c && !c.writingEnabled)) {
      add('error', 'NOT_WRITABLE', v.id, 'writing skill needs every character writing-enabled');
    }
    if ((v.quantity !== undefined) !== (v.category === 'number') || (v.quantity !== undefined && !(Number.isInteger(v.quantity) && v.quantity >= 0))) {
      add('error', 'QUANTITY', v.id, 'number words, and only number words, have a whole-number quantity');
    }
    if ((v.ink !== undefined) !== (v.category === 'color') || (v.ink !== undefined && !(/^#[0-9a-f]{6}$/.test(v.ink) && /^.色$/u.test(v.hanzi)))) {
      add('error', 'INK', v.id, 'colour words, and only colour words, have a paint colour and end in 色');
    }
    if (!v.imageId && !v.cardId && !v.modelId && !v.demonstrationId && v.quantity === undefined) {
      add('error', 'NO_VISUAL', v.id, 'every concept needs a picture, model, demonstration or quantity');
    }
    if (HAN.test(v.devGloss) || /\p{Script=Han}/u.test(v.devGloss)) add('warning', 'GLOSS', v.id, 'devGloss should be developer English');
    for (const other of v.confusableWith ?? []) {
      if (other === v.id || !registry.vocabulary.has(other)) add('error', 'CONFUSABLE', v.id, `confusable concept ${other} does not exist`);
    }
    assetOfKind(v.id, v.audioId, 'audio', approved);
    assetOfKind(v.id, v.imageId, 'image', approved);
    assetOfKind(v.id, v.cardId, 'image', approved);
    assetOfKind(v.id, v.modelId, 'model', approved);
    assetOfKind(v.id, v.demonstrationId, 'demonstration', approved);
    if (approved && chars.some((c) => c && c.review.status !== 'approved')) {
      add('error', 'APPROVED_DEPENDS_ON_UNAPPROVED', v.id, 'all characters must be approved first');
    }
    checkReview(v.id, v.review);
  }

  // ---- Phrases (ADR 0033) ---------------------------------------------------------
  for (const p of source.phrases) {
    const approved = p.review.status === 'approved';
    if (!p.id.startsWith('phrase.')) add('error', 'ID_FORMAT', p.id, 'phrase IDs start with phrase.');
    if (!HAN.test(p.hanzi.replace(/[，。？！]/g, ''))) add('error', 'HANZI', p.id, 'a phrase is Han characters and Chinese punctuation');
    if (p.lines.join('') !== p.hanzi) add('error', 'PHRASE_LINES', p.id, 'the lines do not make up the phrase');
    if (!PINYIN_SYLLABLES.test(p.pinyin)) add('error', 'PINYIN', p.id, `invalid pinyin "${p.pinyin}"`);
    for (const id of [...p.wordIds, ...(p.asks ? [p.asks] : [])]) {
      const word = registry.vocabulary.get(id);
      if (!word) add('error', 'UNKNOWN_CONCEPT', p.id, `${id} does not exist`);
      else if (!p.hanzi.includes(word.hanzi)) add('error', 'PHRASE_WORDS', p.id, `${word.hanzi} is not in the phrase`);
    }
    if (p.asks && p.reply) add('error', 'PHRASE_KIND', p.id, 'a phrase asks or answers, not both');
    assetOfKind(p.id, p.audioId, 'audio', approved);
    assetOfKind(p.id, p.cardId, 'image', approved);
    assetOfKind(p.id, p.modelId, 'model', approved);
    checkReview(p.id, p.review);
  }

  // ---- Market orders (ADR 0027) ------------------------------------------------
  const sold = new Map(source.stock.map((s) => [s.item, s.noun]));
  for (const { item, noun } of source.stock) {
    const seen = registry.vocabulary.get(item);
    if (!seen || !registry.vocabulary.has(noun)) add('error', 'UNKNOWN_CONCEPT', item, `stock ${item} (${noun}) does not exist`);
    else if (!seen.imageId && !seen.cardId) add('error', 'NO_VISUAL', item, 'the stall needs a picture');
  }
  for (const o of source.orders) {
    if (!o.id.startsWith('order.')) add('error', 'ID_FORMAT', o.id, 'order IDs start with order.');
    if (orderUnits(o).length < 1 || orderUnits(o).length > MAX_BASKET) add('error', 'ORDER_SIZE', o.id, `an order has 1 to ${MAX_BASKET} things`);
    if (new Set(o.lines.map((l) => l.noun)).size !== o.lines.length) add('error', 'ORDER_REPEATS', o.id, 'each thing is ordered once');
    for (const line of o.lines) {
      if (sold.get(line.item) !== line.noun) add('error', 'NOT_IN_STOCK', o.id, `the stall has no ${line.noun} shown as ${line.item}`);
      for (const word of [line.number, line.measure]) {
        if (!word || !registry.vocabulary.get(word)?.skills.includes('context')) add('error', 'SKILL', o.id, `${word ?? 'a missing word'} cannot be used in an order`);
      }
    }
    assetOfKind(o.id, o.audioId, 'audio', o.review.status === 'approved');
    checkReview(o.id, o.review);
  }

  validateLessons(source.lessons, registry, new Set(source.orders.map((o) => o.id)), source.stock, add);

  // ---- Coverage -------------------------------------------------------------
  const used = new Set(source.lessons.flatMap((l) => l.steps.flatMap((s) => [...s.introduces, ...s.practices].map((r) => r.conceptId))));
  for (const v of [...source.vocabulary, ...source.phrases]) if (!used.has(v.id)) add('warning', 'UNUSED', v.id, 'not used by any lesson');

  return options.release ? issues.map((i) => (i.level === 'pending' ? { ...i, level: 'error' } : i)) : issues;
}

type Add = (level: IssueLevel, code: string, id: string, message: string) => void;

function validateLessons(lessons: readonly Lesson[], registry: ReturnType<typeof createRegistry>, orders: ReadonlySet<string>, stock: readonly StockItem[], add: Add): void {
  const byId = new Map(lessons.map((l) => [l.id, l]));
  const days = new Set<number>();
  const stepIds = new Set<string>();
  for (const lesson of lessons) {
    if (!lesson.id.startsWith('lesson.')) add('error', 'ID_FORMAT', lesson.id, 'lesson IDs start with lesson.');
    if (days.has(lesson.day)) add('error', 'DUPLICATE_DAY', lesson.id, `day ${lesson.day} is used twice`);
    days.add(lesson.day);
    if (!HAN.test(lesson.titleZh.replace(/[、，。！？\s]/g, ''))) add('error', 'TITLE', lesson.id, 'titleZh must be Mandarin');
    for (const pre of lesson.prerequisiteLessonIds) {
      const prerequisite = byId.get(pre);
      if (!prerequisite) add('error', 'UNKNOWN_LESSON', lesson.id, `prerequisite ${pre} does not exist`);
      else if (prerequisite.day >= lesson.day) add('error', 'PREREQUISITE_ORDER', lesson.id, `${pre} is not an earlier day`);
    }
    for (const step of lesson.steps) {
      if (stepIds.has(step.id)) add('error', 'DUPLICATE_ID', step.id, 'step ID is used more than once');
      stepIds.add(step.id);
    }
    if (lesson.review.status !== 'approved') add('pending', 'NOT_APPROVED', lesson.id, `review status is ${lesson.review.status}`);
  }

  const knownBefore = knownBeforeSteps(lessons);
  const facts = registry.conceptFacts();
  for (const lesson of lessons) {
    for (const step of lesson.steps) {
      const where = stepKey(lesson.id, step.id);
      const known = knownBefore.get(where) ?? new Set<string>();
      if (!(ACTIVITY_IDS as readonly string[]).includes(step.activityId)) {
        add('error', 'UNKNOWN_ACTIVITY', where, `${step.activityId} is not a V1 activity`);
        continue;
      }
      const definition = ACTIVITY_DEFINITIONS[step.activityId];
      const checkRef = (ref: ConceptSkillRef) => {
        const concept = registry.concept(ref.conceptId);
        if (!concept) add('error', 'UNKNOWN_CONCEPT', where, `${ref.conceptId} does not exist`);
        else if (!concept.skills.includes(ref.skill)) add('error', 'SKILL', where, `${ref.conceptId} has no ${ref.skill} skill`);
        if (!definition.skills.includes(ref.skill)) add('error', 'ACTIVITY_SKILL', where, `${step.activityId} cannot teach or test ${ref.skill}`);
      };
      step.introduces.forEach(checkRef);
      for (const conceptId of new Set(step.introduces.map((ref) => ref.conceptId))) {
        const unmet = (registry.phrases.get(conceptId)?.wordIds ?? []).filter((id) => !known.has(conceptSkillKey({ conceptId: id, skill: 'listening' })));
        if (unmet.length > 0) add('error', 'PHRASE_BEFORE_WORDS', where, `${conceptId} needs ${unmet.join(', ')} first`);
      }
      step.practices.forEach(checkRef);
      if (!definition.scored && (step.practices.length > 0 || step.introduces.length === 0)) {
        add('error', 'DISCOVERY_STEP', where, 'discovery introduces concepts and practises none');
      }
      if (definition.scored && step.practices.length === 0 && step.introduces.length === 0) {
        add('error', 'EMPTY_STEP', where, 'a scored step needs concepts');
      }
      for (const ref of step.practices) {
        // The tone of any word the learner can hear may be asked, once the tones have been shown (ADR 0025).
        // The words of an order likewise need only be known by ear (ADR 0027).
        const needed = ref.skill === 'tone' || ref.skill === 'context' ? { ...ref, skill: 'listening' as const } : ref;
        if (!known.has(conceptSkillKey(needed))) {
          add('error', 'NOT_INTRODUCED', where, `${conceptSkillKey(needed)} is practised before it is introduced`);
        }
      }
      if (isSelection(step.activityId)) checkPlayable(step.activityId, step, known, facts, where, add);
      if (step.activityId === 'mandarin-market') {
        const unknown = (step.orders ?? []).filter((id) => !orders.has(id) && !registry.vocabulary.has(id));
        if (unknown.length > 0 || !step.orders?.length) {
          add('error', 'UNKNOWN_ORDER', where, unknown.length > 0 ? `${unknown.join(', ')} does not exist` : 'a market step needs orders');
          continue;
        }
        const generated = generateMarket(
          { runId: 'validate', seed: 1, activityId: step.activityId, purpose: step.purpose, mode: '2d', orders: step.orders.map(registry.order), stock, questionCount: step.orders.length },
          facts,
        );
        if (!generated.ok) add('error', 'STEP_UNPLAYABLE', where, `cannot build orders (${generated.reason})`);
      }
      if (isMemoryGrid(step.activityId)) {
        const generated = generateMemoryRounds(
          {
            runId: 'validate',
            seed: 1,
            activityId: step.activityId,
            purpose: step.purpose,
            mode: '2d',
            conceptIds: step.practices.map((r) => r.conceptId),
            difficulty: (step.difficulty ?? 0) as MemoryDifficulty,
            demo: true,
          },
          facts,
        );
        if (!generated.ok) add('error', 'STEP_UNPLAYABLE', where, `cannot build memory rounds (${generated.reason})`);
      }
    }
  }
}

/** A scored selection step must generate questions from introduced concepts only. */
function checkPlayable(
  activityId: SelectionActivityId,
  step: Lesson['steps'][number],
  known: ReadonlySet<string>,
  facts: ReturnType<ReturnType<typeof createRegistry>['conceptFacts']>,
  where: string,
  add: Add,
): void {
  const skill: Skill = SELECTION_RULES[activityId].skill;
  const difficulty = step.difficulty ?? 0;
  const tone = skill === 'tone';
  const targets = [...(tone ? step.introduces : []), ...step.practices].map((r) => r.conceptId);
  if (tone) {
    const heard = (id: string) => facts.find((f) => f.id === id)?.tones ?? [];
    const shown = new Set([...known, ...step.introduces.map(conceptSkillKey)].filter((key) => key.endsWith('#tone')).flatMap((key) => heard(key.slice(0, -'#tone'.length))));
    for (const t of [1, 2, 3, 4, ...targets.flatMap(heard)]) {
      if (!shown.has(t as Tone)) add('error', 'TONE_NOT_SHOWN', where, `tone ${t} is asked before a word with it was shown`);
    }
  }
  const eligible = tone ? targets : facts
    .filter((f) => known.has(conceptSkillKey({ conceptId: f.id, skill })) && (!step.contrast || targets.includes(f.id)))
    .map((f) => f.id);
  for (const id of targets) {
    const fact = facts.find((f) => f.id === id);
    // The two answers of Quick Reply are practised, but never the question.
    if (fact?.reply) continue;
    if (fact && !SELECTION_RULES[activityId].candidate(fact, difficulty)) {
      add('error', 'NOT_A_CANDIDATE', where, `${id} cannot be asked in ${activityId} at difficulty ${difficulty}`);
    }
  }
  const generated = generateSelectionQuestions(
    {
      runId: 'validate',
      seed: 1,
      activityId,
      purpose: step.purpose,
      mode: '2d',
      eligibleConceptIds: eligible,
      targetConceptIds: targets,
      difficulty,
      questionCount: step.questionCount ?? 5,
      demo: true,
    },
    facts,
  );
  if (!generated.ok) add('error', 'STEP_UNPLAYABLE', where, `cannot generate questions (${generated.reason})`);
}
