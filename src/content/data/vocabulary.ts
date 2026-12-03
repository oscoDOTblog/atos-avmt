// Days 1–3 vocabulary (docs/CONTENT_GUIDE.md §1.1–1.2). Draft until the
// owner's language review. `devGloss` is developer-only and stripped from
// every exercise view.
import type { Skill } from '../../core/learning.js';
import type { Category, VocabularyItem } from '../schema.js';

const DRAFT = { status: 'draft' } as const;
const OBJECT_SKILLS: Skill[] = ['listening', 'reading', 'visual-recall'];
const NUMBER_SKILLS: Skill[] = ['listening', 'reading'];

interface Entry {
  key: string;
  hanzi: string;
  pinyin: string;
  category: Category;
  gloss: string;
  quantity?: number;
  writable?: boolean;
  /** Has a referent model/picture (objects); greetings use a demonstration. */
  visual?: boolean;
  tags?: string[];
  /** Review note for the language/asset reviewer. */
  note?: string;
}

function vocab(e: Entry): VocabularyItem {
  const skills: Skill[] = e.quantity !== undefined ? [...NUMBER_SKILLS] : e.visual ? [...OBJECT_SKILLS] : ['listening', 'reading'];
  if (e.writable) skills.push('writing');
  return {
    id: `vocab.${e.key}`,
    hanzi: e.hanzi,
    pinyin: e.pinyin,
    category: e.category,
    characterIds: [...e.hanzi].map((c) => `char.${c}`),
    audioId: `audio.${e.key}`,
    ...(e.visual ? { modelId: `model.${e.key}` } : {}),
    ...(e.category === 'greeting' ? { demonstrationId: `demo.${e.key}` } : {}),
    ...(e.quantity !== undefined ? { quantity: e.quantity } : {}),
    skills,
    tags: e.tags ?? [],
    devGloss: e.gloss,
    review: e.note ? { ...DRAFT, notes: e.note } : DRAFT,
  };
}

const NUMBERS: [string, string, string, number][] = [
  ['one', '一', 'yī', 1],
  ['two', '二', 'èr', 2],
  ['three', '三', 'sān', 3],
  ['four', '四', 'sì', 4],
  ['five', '五', 'wǔ', 5],
  ['six', '六', 'liù', 6],
  ['seven', '七', 'qī', 7],
  ['eight', '八', 'bā', 8],
  ['nine', '九', 'jiǔ', 9],
  ['ten', '十', 'shí', 10],
];
const WRITABLE_NUMBERS = new Set(['一', '二', '三', '十']);

export const VOCABULARY: readonly VocabularyItem[] = [
  // Day 1. 你好 is read nǐ hǎo; spoken with third-tone sandhi (ní hǎo).
  vocab({ key: 'hello', hanzi: '你好', pinyin: 'nǐ hǎo', category: 'greeting', gloss: 'hello', tags: ['social'] }),
  vocab({ key: 'apple', hanzi: '苹果', pinyin: 'píngguǒ', category: 'food', gloss: 'apple', visual: true, tags: ['countable', 'physical-object'] }),
  vocab({ key: 'water', hanzi: '水', pinyin: 'shuǐ', category: 'drink', gloss: 'water', visual: true, tags: ['mass', 'physical-object'], note: 'Ambiguous referent: the visual must read as water, not as a cup or glass.' }),
  vocab({ key: 'book', hanzi: '书', pinyin: 'shū', category: 'object', gloss: 'book', visual: true, tags: ['countable', 'physical-object'] }),
  // Day 2
  vocab({ key: 'cat', hanzi: '猫', pinyin: 'māo', category: 'animal', gloss: 'cat', visual: true, tags: ['countable'] }),
  vocab({ key: 'dog', hanzi: '狗', pinyin: 'gǒu', category: 'animal', gloss: 'dog', visual: true, tags: ['countable'] }),
  vocab({ key: 'tea', hanzi: '茶', pinyin: 'chá', category: 'drink', gloss: 'tea', visual: true, tags: ['mass', 'physical-object'], note: 'Must be distinguishable from 水 in both modes.' }),
  vocab({ key: 'banana', hanzi: '香蕉', pinyin: 'xiāngjiāo', category: 'food', gloss: 'banana', visual: true, tags: ['countable', 'physical-object'] }),
  vocab({ key: 'chair', hanzi: '椅子', pinyin: 'yǐzi', category: 'furniture', gloss: 'chair', visual: true, tags: ['countable', 'physical-object'] }),
  // Numbers: 一二三 on Day 1, 四–十 on Day 3.
  ...NUMBERS.map(([key, hanzi, pinyin, quantity]) =>
    vocab({ key, hanzi, pinyin, category: 'number', gloss: key, quantity, writable: WRITABLE_NUMBERS.has(hanzi), tags: ['number'] }),
  ),
];
