// Read-only lookups over a validated catalog, plus the two projections the
// rest of the app may use: `ConceptFacts` for the core rules and
// `ExerciseConcept` for activity views. Neither carries developer glosses.
import type { ConceptFacts } from '../core/activities/contract.js';
import type { Tone } from '../core/activities/tones.js';
import { PLACEHOLDER_EMOJI } from './data/placeholders.js';
import type { MarketOrder } from '../core/activities/market.js';
import type { AssetRecord, CharacterItem, ContentSource, Lesson, VocabularyItem } from './schema.js';

/** What an activity view may show for a concept: Mandarin, pinyin and media. */
export interface ExerciseConcept {
  id: string;
  hanzi: string;
  pinyin: string;
  quantity?: number;
  /** Paths under the site root, only for assets that are present. */
  audio?: string;
  image?: string;
  fallbackImage?: string;
  model?: string;
  demonstration?: string;
  /** Temporary emoji stand-in while no picture, model or demonstration is present. */
  placeholder?: string;
  /** Radical forms of a one-character word, shown in Object Discovery. */
  variants?: string[];
  /** Tone of each syllable, for words whose tone can be asked. */
  tones?: readonly Tone[];
  /** Colour words: their paint, and the short form of the word (红 for 红色). */
  ink?: { color: string; hanzi: string; pinyin: string };
  /** Text the placeholder voice speaks when it differs from `hanzi`. */
  spokenText?: string;
}

/** A market order with what a view shows and plays for it. */
export interface OrderView extends MarketOrder {
  hanzi: string;
  pinyin: string;
  audio?: string;
  spokenText?: string;
}

export interface ContentRegistry {
  readonly vocabulary: ReadonlyMap<string, VocabularyItem>;
  readonly characters: ReadonlyMap<string, CharacterItem>;
  readonly assets: ReadonlyMap<string, AssetRecord>;
  readonly lessons: ReadonlyMap<string, Lesson>;
  /** Facts for the core rules. Depends on authored references, not on file presence, so seeds stay stable while assets are produced. */
  conceptFacts(): ConceptFacts[];
  exercise(conceptId: string): ExerciseConcept;
  /** A market order by ID; a concept ID is an order of one of that thing, by its noun alone. */
  order(id: string): OrderView;
  /** Path of the stroke data of a one-character, writable concept, once present. */
  strokes(conceptId: string): string | undefined;
}

const TONE_MARKS = ['āēīōūǖ', 'áéíóúǘ', 'ǎěǐǒǔǚ', 'àèìòùǜ'];

/** Tone of one pinyin syllable; neutral when it has no mark. */
const toneOf = (syllable: string): Tone => (TONE_MARKS.findIndex((marks) => [...marks].some((m) => syllable.includes(m))) + 1 || 5) as Tone;

/** The tones of a word, from the reading of each character that its pinyin spells; undefined if they do not. */
export function wordTones(pinyin: string, readings: readonly (readonly string[])[]): Tone[] | undefined {
  const spell = (rest: string, index: number): Tone[] | undefined => {
    if (index === readings.length) return rest === '' ? [] : undefined;
    for (const reading of readings[index]) {
      const tail = rest.startsWith(reading) ? spell(rest.slice(reading.length), index + 1) : undefined;
      if (tail) return [toneOf(reading), ...tail];
    }
    return undefined;
  };
  return spell(pinyin.replace(/[ ']/g, ''), 0);
}

const byId = <T extends { id: string }>(items: readonly T[]) => new Map(items.map((item) => [item.id, item]));

export function createRegistry(source: ContentSource): ContentRegistry {
  const vocabulary = byId(source.vocabulary);
  const characters = byId(source.characters);
  const assets = byId(source.assets);
  const present = (id?: string) => {
    const asset = id ? assets.get(id) : undefined;
    return asset?.status === 'present' ? `/${asset.path}` : undefined;
  };
  const tones = (v: VocabularyItem) =>
    v.skills.includes('tone') ? wordTones(v.pinyin, v.characterIds.map((id) => characters.get(id)?.pinyin ?? [])) : undefined;
  const orders = byId(source.orders);
  const registry: ContentRegistry = {
    vocabulary,
    characters,
    assets,
    lessons: byId(source.lessons),
    conceptFacts: () =>
      source.vocabulary.map((v) => ({
        id: v.id,
        ...(tones(v) ? { tones: tones(v) } : {}),
        category: v.category,
        ...(v.quantity !== undefined ? { quantity: v.quantity } : {}),
        ...(v.ink ? { ink: true as const } : {}),
        visual: Boolean(v.imageId || v.cardId || v.modelId),
        audio: assets.get(v.audioId)?.kind === 'audio',
        ...(v.confusableWith?.length ? { confusable: [...v.confusableWith] } : {}),
      })),
    exercise(conceptId) {
      const v = vocabulary.get(conceptId);
      if (!v) throw new RangeError(`Unknown concept ${conceptId}`);
      const view: ExerciseConcept = { id: v.id, hanzi: v.hanzi, pinyin: v.pinyin };
      if (v.quantity !== undefined) view.quantity = v.quantity;
      const variants = v.characterIds.length === 1 ? characters.get(v.characterIds[0])?.variants : undefined;
      if (variants?.length) view.variants = [...variants];
      if (v.spokenText) view.spokenText = v.spokenText;
      const [short] = v.characterIds;
      if (v.ink) view.ink = { color: v.ink, hanzi: [...v.hanzi][0], pinyin: characters.get(short)?.pinyin[0] ?? '' };
      const spoken = tones(v);
      if (spoken) view.tones = spoken;
      const media = {
        audio: present(v.audioId),
        image: present(v.cardId) ?? present(v.imageId),
        fallbackImage: present(v.cardId) ? present(v.imageId) : undefined,
        model: present(v.modelId),
        demonstration: present(v.demonstrationId),
      };
      for (const [key, path] of Object.entries(media)) if (path) view[key as keyof typeof media] = path;
      const placeholder = PLACEHOLDER_EMOJI[v.id];
      if (placeholder && !view.image && !view.demonstration) view.placeholder = placeholder;
      return view;
    },
    order(id) {
      const order = orders.get(id);
      if (order) {
        const audio = present(order.audioId);
        return { id, lines: order.lines, hanzi: order.hanzi, pinyin: order.pinyin, ...(audio ? { audio } : {}) };
      }
      const { hanzi, pinyin, audio, spokenText } = registry.exercise(id);
      return { id, lines: [{ item: id, noun: id, quantity: 1 }], hanzi, pinyin, ...(audio ? { audio } : {}), ...(spokenText ? { spokenText } : {}) };
    },
    strokes(conceptId) {
      const v = vocabulary.get(conceptId);
      const character = v?.characterIds.length === 1 ? characters.get(v.characterIds[0]) : undefined;
      return character?.writingEnabled ? present(character.strokeAssetId) : undefined;
    },
  };
  return registry;
}
