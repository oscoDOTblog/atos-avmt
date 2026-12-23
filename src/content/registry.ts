// Read-only lookups over a validated catalog, plus the two projections the
// rest of the app may use: `ConceptFacts` for the core rules and
// `ExerciseConcept` for activity views. Neither carries developer glosses.
import type { ConceptFacts } from '../core/activities/contract.js';
import { PLACEHOLDER_EMOJI } from './data/placeholders.js';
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
  /** Text the placeholder voice speaks when it differs from `hanzi`. */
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
  /** Path of the stroke data of a one-character, writable concept, once present. */
  strokes(conceptId: string): string | undefined;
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
  return {
    vocabulary,
    characters,
    assets,
    lessons: byId(source.lessons),
    conceptFacts: () =>
      source.vocabulary.map((v) => ({
        id: v.id,
        category: v.category,
        ...(v.quantity !== undefined ? { quantity: v.quantity } : {}),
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
    strokes(conceptId) {
      const v = vocabulary.get(conceptId);
      const character = v?.characterIds.length === 1 ? characters.get(v.characterIds[0]) : undefined;
      return character?.writingEnabled ? present(character.strokeAssetId) : undefined;
    },
  };
}
