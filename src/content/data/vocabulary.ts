// Vocabulary of Weeks 1 and 2, Days 1–14 (docs/CONTENT_GUIDE.md §1.1–1.2; Days 4–7 use
// characters from the owner's dtp-manny V1 set, ADR 0008). Draft until the
// owner's language review. `devGloss` is developer-only and stripped from
// every exercise view.
import type { Skill } from '../../core/learning.js';
import type { Category, VocabularyItem } from '../schema.js';

const DRAFT = { status: 'draft' } as const;
const OBJECT_SKILLS: Skill[] = ['listening', 'reading', 'visual-recall'];
// Visual recall of a numeral's place is Number Order's evidence, kept apart from reading (ADR 0012).
const NUMBER_SKILLS: Skill[] = ['listening', 'reading', 'visual-recall'];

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
  /** Also has a dtp-manny picture (fallback for the rendered card). */
  image?: boolean;
  confusable?: string[];
}

interface MannyEntry {
  key: string;
  hanzi: string;
  pinyin: string;
  category: Category;
  gloss: string;
  writable?: boolean;
  /** Keys of confusable concepts. */
  confusable?: string[];
  /** Also has an original model and rendered card, shown instead of the picture (ADR 0015). */
  object?: boolean;
  /** Text the clip speaks when it differs from the radical. */
  spoken?: string;
  note?: string;
}

/** A dtp-manny card. Its picture is the visual, or the fallback for an original object. */
function manny(e: MannyEntry): VocabularyItem {
  const skills: Skill[] = [...OBJECT_SKILLS];
  if (e.writable) skills.push('writing');
  return {
    id: `vocab.${e.key}`,
    hanzi: e.hanzi,
    pinyin: e.pinyin,
    category: e.category,
    characterIds: [`char.${e.hanzi}`],
    audioId: `audio.${e.key}`,
    ...(e.object ? { modelId: `model.${e.key}`, cardId: `image.card.${e.key}` } : {}),
    imageId: `image.${e.key}`,
    ...(e.spoken ? { spokenText: e.spoken } : {}),
    ...(e.confusable ? { confusableWith: e.confusable.map((k) => `vocab.${k}`) } : {}),
    skills,
    tags: ['dtp-manny'],
    devGloss: e.gloss,
    review: e.note ? { ...DRAFT, notes: e.note } : DRAFT,
  };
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
    ...(e.visual ? { modelId: `model.${e.key}`, cardId: `image.card.${e.key}` } : {}),
    ...(e.image ? { imageId: `image.${e.key}` } : {}),
    ...(e.confusable ? { confusableWith: e.confusable.map((k) => `vocab.${k}`) } : {}),
    ...(e.category === 'greeting' ? { demonstrationId: `demo.${e.key}` } : {}),
    ...(e.quantity !== undefined ? { quantity: e.quantity } : {}),
    skills,
    tags: e.tags ?? [],
    devGloss: e.gloss,
    review: e.note ? { ...DRAFT, notes: e.note } : DRAFT,
  };
}

interface SceneEntry {
  key: string;
  hanzi: string;
  pinyin: string;
  category: Category;
  gloss: string;
  writable?: boolean;
  confusable?: string[];
  /** A card alone, with no model to turn: colours, and left against right. */
  flat?: boolean;
  /** Colours: the paint on the card. */
  ink?: string;
  note?: string;
}

/** A Week 2 word: an original model with its card, or a card alone (ADR 0024). */
function scene(e: SceneEntry): VocabularyItem {
  const skills: Skill[] = [...OBJECT_SKILLS];
  if (e.writable) skills.push('writing');
  return {
    id: `vocab.${e.key}`,
    hanzi: e.hanzi,
    pinyin: e.pinyin,
    category: e.category,
    characterIds: [...e.hanzi].map((c) => `char.${c}`),
    audioId: `audio.${e.key}`,
    ...(e.flat ? {} : { modelId: `model.${e.key}` }),
    cardId: `image.card.${e.key}`,
    ...(e.confusable ? { confusableWith: e.confusable.map((k) => `vocab.${k}`) } : {}),
    ...(e.ink ? { ink: e.ink } : {}),
    skills,
    tags: ['week-2'],
    devGloss: e.gloss,
    review: e.note ? { ...DRAFT, notes: e.note } : DRAFT,
  };
}

const NUMBERS: [string, string, string, number][] = [
  ['zero', '零', 'líng', 0],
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

/**
 * Words whose tones Tone Master asks (ADR 0025). Left out: 一 and 不, whose tone
 * changes in speech, and 你好, which is written with two low tones and spoken
 * rising then low.
 */
const TONE_WORDS = new Set(
  ['cat', 'tea', 'horse', 'big', 'eight', 'person', 'five', 'six', 'seven', 'door', 'water', 'moon', 'book', 'ten', 'dog', 'two']
    .concat(['chair', 'apple', 'banana', 'table', 'red', 'rice', 'egg', 'bread', 'milk', 'green', 'teacher', 'goodbye'])
    .map((key) => `vocab.${key}`),
);
/** Amounts and measure words, understood inside a market order (ADR 0027). */
const ORDER_WORDS = new Set(['one', 'pair', 'three', 'four', 'piece', 'cup', 'bottle', 'volume'].map((key) => `vocab.${key}`));

const withExtraSkills = (v: VocabularyItem): VocabularyItem => {
  const extra: Skill[] = [...(TONE_WORDS.has(v.id) ? (['tone'] as const) : []), ...(ORDER_WORDS.has(v.id) ? (['context'] as const) : [])];
  return extra.length > 0 ? { ...v, skills: [...v.skills, ...extra] } : v;
};

const WORDS: VocabularyItem[] = [
  // Day 1. 你好 is read nǐ hǎo; spoken with third-tone sandhi (ní hǎo).
  vocab({ key: 'hello', hanzi: '你好', pinyin: 'nǐ hǎo', category: 'greeting', gloss: 'hello', tags: ['social'] }),
  vocab({ key: 'apple', hanzi: '苹果', pinyin: 'píngguǒ', category: 'food', gloss: 'apple', visual: true, tags: ['countable', 'physical-object'] }),
  vocab({ key: 'water', hanzi: '水', pinyin: 'shuǐ', category: 'drink', gloss: 'water', visual: true, tags: ['mass', 'physical-object'], note: 'Ambiguous referent: the visual must read as water, not as a cup or glass.', image: true, confusable: ['rain'] }),
  vocab({ key: 'book', hanzi: '书', pinyin: 'shū', category: 'object', gloss: 'book', visual: true, tags: ['countable', 'physical-object'] }),
  // Day 2
  vocab({ key: 'cat', hanzi: '猫', pinyin: 'māo', category: 'animal', gloss: 'cat', visual: true, tags: ['countable'], image: true }),
  vocab({ key: 'dog', hanzi: '狗', pinyin: 'gǒu', category: 'animal', gloss: 'dog', visual: true, tags: ['countable'], image: true }),
  vocab({ key: 'tea', hanzi: '茶', pinyin: 'chá', category: 'drink', gloss: 'tea', visual: true, tags: ['mass', 'physical-object'], note: 'Must be distinguishable from 水 in both modes.' }),
  vocab({ key: 'banana', hanzi: '香蕉', pinyin: 'xiāngjiāo', category: 'food', gloss: 'banana', visual: true, tags: ['countable', 'physical-object'] }),
  vocab({ key: 'chair', hanzi: '椅子', pinyin: 'yǐzi', category: 'furniture', gloss: 'chair', visual: true, tags: ['countable', 'physical-object'] }),
  // Days 4–7: the dtp-manny V1 radicals and 鸟 (ADR 0008), with Manny's
  // pictures, or an original object where one exists (ADR 0015). Several are taught as characters rather than everyday words;
  // the review notes say which. Confusable pictures or sounds are never each
  // other's distractors.
  // Day 4: people and the body
  manny({ key: 'person', object: true, hanzi: '人', pinyin: 'rén', category: 'person', gloss: 'person', writable: true, confusable: ['woman', 'child', 'work', 'speech'] }),
  manny({ key: 'mouth', object: true, hanzi: '口', pinyin: 'kǒu', category: 'body', gloss: 'mouth', writable: true, confusable: ['speech', 'enclosure'], note: 'Everyday word for mouth is 嘴; 口 is taught as the character.' }),
  manny({ key: 'hand', object: true, hanzi: '手', pinyin: 'shǒu', category: 'body', gloss: 'hand', confusable: ['right-hand', 'power'] }),
  manny({ key: 'eye', object: true, hanzi: '目', pinyin: 'mù', category: 'body', gloss: 'eye', confusable: ['tree'], note: 'Everyday word is 眼睛. Homophone of 木 (mù); they are never offered together.' }),
  manny({ key: 'ear', object: true, hanzi: '耳', pinyin: 'ěr', category: 'body', gloss: 'ear', note: 'Everyday word is 耳朵.' }),
  manny({ key: 'woman', object: true, hanzi: '女', pinyin: 'nǚ', category: 'person', gloss: 'woman', confusable: ['person', 'child'], note: 'Bound form; the everyday word is 女人.' }),
  manny({ key: 'child', object: true, hanzi: '子', pinyin: 'zǐ', category: 'person', gloss: 'child, son', confusable: ['person', 'woman'], note: 'Picture is a young boy; 子 alone is literary (孩子, 儿子). Also the neutral-tone suffix in 椅子.' }),
  manny({ key: 'heart', object: true, hanzi: '心', pinyin: 'xīn', category: 'body', gloss: 'heart', note: 'The picture is an anatomical heart.' }),
  manny({ key: 'foot', object: true, hanzi: '足', pinyin: 'zú', category: 'body', gloss: 'foot', confusable: ['walk'], note: 'Everyday word is 脚.' }),
  manny({ key: 'power', hanzi: '力', pinyin: 'lì', category: 'descriptor', gloss: 'power, strength', confusable: ['hand'] }),
  // Day 5: nature and animals
  manny({ key: 'sun', hanzi: '日', pinyin: 'rì', category: 'nature', gloss: 'sun', object: true, writable: true, confusable: ['sunset'], note: 'Everyday word for the sun is 太阳; 日 is taught as the character.' }),
  manny({ key: 'moon', hanzi: '月', pinyin: 'yuè', category: 'nature', gloss: 'moon', object: true, writable: true, confusable: ['banana'], note: 'The yellow crescent resembles the banana. Everyday word for the moon is 月亮; 月 is taught as the character.' }),
  manny({ key: 'fire', hanzi: '火', pinyin: 'huǒ', category: 'nature', gloss: 'fire', object: true }),
  manny({ key: 'tree', hanzi: '木', pinyin: 'mù', category: 'nature', gloss: 'wood', object: true, writable: true, confusable: ['eye'], note: 'The object is a cut log (wood); the everyday word for a tree is 树.' }),
  manny({ key: 'rain', hanzi: '雨', pinyin: 'yǔ', category: 'nature', gloss: 'rain', object: true, confusable: ['water'] }),
  manny({ key: 'earth', object: true, hanzi: '土', pinyin: 'tǔ', category: 'nature', gloss: 'earth, soil', confusable: ['field'] }),
  manny({ key: 'field', object: true, hanzi: '田', pinyin: 'tián', category: 'nature', gloss: 'field', confusable: ['earth'] }),
  manny({ key: 'sunset', object: true, hanzi: '夕', pinyin: 'xī', category: 'nature', gloss: 'sunset, evening', confusable: ['sun'], note: 'Literary; picture is the sun at the horizon.' }),
  manny({ key: 'horse', hanzi: '马', pinyin: 'mǎ', category: 'animal', gloss: 'horse', object: true }),
  manny({ key: 'bird', hanzi: '鸟', pinyin: 'niǎo', category: 'animal', gloss: 'bird', object: true, confusable: ['short-tailed-bird'] }),
  // Day 6: things
  manny({ key: 'door', hanzi: '门', pinyin: 'mén', category: 'object', gloss: 'door', object: true }),
  manny({ key: 'knife', hanzi: '刀', pinyin: 'dāo', category: 'object', gloss: 'knife', object: true, confusable: ['dagger-axe'] }),
  manny({ key: 'bow', hanzi: '弓', pinyin: 'gōng', category: 'object', gloss: 'bow', object: true, confusable: ['work'], note: 'Homophone of 工 (gōng); they are never offered together.' }),
  manny({ key: 'dagger-axe', object: true, hanzi: '戈', pinyin: 'gē', category: 'object', gloss: 'dagger-axe', confusable: ['knife'], note: 'Historical weapon; radical only.' }),
  manny({ key: 'clothing', hanzi: '衣', pinyin: 'yī', category: 'object', gloss: 'clothing', object: true, confusable: ['silk'], note: 'Everyday word is 衣服. Homophone of 一 (numbers never share a question with it).' }),
  manny({ key: 'shell', hanzi: '贝', pinyin: 'bèi', category: 'object', gloss: 'cowrie shell', object: true, confusable: ['gold', 'show'], note: 'Everyday word is 贝壳.' }),
  manny({ key: 'gold', object: true, hanzi: '钅', pinyin: 'jīn', category: 'object', gloss: 'gold, metal', spoken: '金', confusable: ['shell', 'show'], note: 'Radical form only; the clip speaks 金.' }),
  manny({ key: 'silk', hanzi: '糸', pinyin: 'mì', category: 'object', gloss: 'fine silk', object: true, confusable: ['clothing'], note: 'Radical; mì is the dictionary reading, often called 绞丝旁. Check the clip.' }),
  manny({ key: 'eat', object: true, hanzi: '饣', pinyin: 'shí', category: 'food', gloss: 'eat, food', spoken: '食', note: 'Radical form of 食; the clip speaks 食.' }),
  manny({ key: 'short-tailed-bird', object: true, hanzi: '隹', pinyin: 'zhuī', category: 'animal', gloss: 'short-tailed bird', confusable: ['bird'], note: 'Radical only.' }),
  // Day 7: actions and sizes
  manny({ key: 'walk', hanzi: '走', pinyin: 'zǒu', category: 'action', gloss: 'walk', confusable: ['foot'] }),
  manny({ key: 'speech', hanzi: '言', pinyin: 'yán', category: 'action', gloss: 'speech', confusable: ['mouth', 'person'], note: 'Literary; picture is two people with speech bubbles.' }),
  manny({ key: 'work', hanzi: '工', pinyin: 'gōng', category: 'action', gloss: 'work', confusable: ['bow', 'person'], note: 'Picture is a carpenter at a workbench. Homophone of 弓.' }),
  manny({ key: 'right-hand', hanzi: '又', pinyin: 'yòu', category: 'action', gloss: 'right hand; again', confusable: ['hand'], note: 'Means "again" in modern use; the picture shows a repeating hand gesture.' }),
  manny({ key: 'show', hanzi: '示', pinyin: 'shì', category: 'action', gloss: 'show', confusable: ['gold', 'shell'], note: 'Abstract; picture is a gem on a pedestal.' }),
  manny({ key: 'big', object: true, hanzi: '大', pinyin: 'dà', category: 'descriptor', gloss: 'big', writable: true, confusable: ['small', 'tiny', 'inch'], note: 'The gold ring selects the larger acorn.' }),
  manny({ key: 'small', object: true, hanzi: '小', pinyin: 'xiǎo', category: 'descriptor', gloss: 'small', writable: true, confusable: ['big', 'tiny', 'inch'], note: 'The gold ring selects the smaller acorn.' }),
  manny({ key: 'tiny', object: true, hanzi: '幺', pinyin: 'yāo', category: 'descriptor', gloss: 'tiny', confusable: ['big', 'small', 'inch'], note: 'Radical only.' }),
  manny({ key: 'inch', object: true, hanzi: '寸', pinyin: 'cùn', category: 'descriptor', gloss: 'inch', confusable: ['big', 'small', 'tiny'], note: 'Picture is a ruler showing a short span.' }),
  manny({ key: 'enclosure', object: true, hanzi: '囗', pinyin: 'wéi', category: 'place', gloss: 'enclosure', confusable: ['mouth'], note: 'Radical only; looks like 口. Check how the clip reads 囗.' }),
  // Numbers: 一二三 on Day 1, 零 and 四–十 on Day 3.
  ...NUMBERS.map(([key, hanzi, pinyin, quantity]) =>
    vocab({ key, hanzi, pinyin, category: 'number', gloss: key, quantity, writable: WRITABLE_NUMBERS.has(hanzi), tags: ['number'] }),
  ),
  // Week 2. A scene that shows an apple, a table or a door is never offered
  // against that object: hearing 苹果, a child holding an apple would also fit.
  // Day 9: places
  scene({ key: 'above', hanzi: '上', pinyin: 'shàng', category: 'place', gloss: 'above, on', writable: true, confusable: ['apple', 'table'] }),
  scene({ key: 'below', hanzi: '下', pinyin: 'xià', category: 'place', gloss: 'below, under', writable: true, confusable: ['apple', 'table'] }),
  scene({ key: 'left', hanzi: '左', pinyin: 'zuǒ', category: 'place', gloss: 'left', flat: true, confusable: ['apple', 'table'], note: "Left and right are the learner's own; the card must not be mirrored." }),
  scene({ key: 'right', hanzi: '右', pinyin: 'yòu', category: 'place', gloss: 'right', flat: true, confusable: ['apple', 'table', 'right-hand'], note: 'Homophone of 又 (yòu); they are never offered together.' }),
  scene({ key: 'table', hanzi: '桌子', pinyin: 'zhuōzi', category: 'furniture', gloss: 'table' }),
  scene({ key: 'mountain', hanzi: '山', pinyin: 'shān', category: 'nature', gloss: 'mountain', writable: true }),
  // Day 10: actions
  scene({ key: 'eating', hanzi: '吃', pinyin: 'chī', category: 'action', gloss: 'eat', writable: true, confusable: ['bread', 'eat'], note: 'The boy eats bread.' }),
  scene({ key: 'drinking', hanzi: '喝', pinyin: 'hē', category: 'action', gloss: 'drink', confusable: ['cup', 'tea', 'water'] }),
  scene({ key: 'look', hanzi: '看', pinyin: 'kàn', category: 'action', gloss: 'look', confusable: ['eye'] }),
  scene({ key: 'listen', hanzi: '听', pinyin: 'tīng', category: 'action', gloss: 'listen', confusable: ['ear'] }),
  scene({ key: 'take', hanzi: '拿', pinyin: 'ná', category: 'action', gloss: 'take, hold', confusable: ['put', 'apple', 'hand'], note: 'The still choices for 拿 and 放 look alike and are never offered together.' }),
  scene({ key: 'put', hanzi: '放', pinyin: 'fàng', category: 'action', gloss: 'put', confusable: ['take', 'apple', 'hand'] }),
  scene({ key: 'open', hanzi: '开', pinyin: 'kāi', category: 'action', gloss: 'open', confusable: ['door'] }),
  scene({ key: 'close', hanzi: '关', pinyin: 'guān', category: 'action', gloss: 'close', confusable: ['door'] }),
  // Day 11: colours, each a splash of paint. `ink` is the paint on the card.
  scene({ key: 'red', hanzi: '红色', pinyin: 'hóngsè', category: 'color', gloss: 'red', flat: true, ink: '#d8322b' }),
  scene({ key: 'blue', hanzi: '蓝色', pinyin: 'lánsè', category: 'color', gloss: 'blue', flat: true, ink: '#2563c9' }),
  scene({ key: 'green', hanzi: '绿色', pinyin: 'lǜsè', category: 'color', gloss: 'green', flat: true, ink: '#2f9e44' }),
  scene({ key: 'yellow', hanzi: '黄色', pinyin: 'huángsè', category: 'color', gloss: 'yellow', flat: true, ink: '#f7c61e' }),
  scene({ key: 'black', hanzi: '黑色', pinyin: 'hēisè', category: 'color', gloss: 'black', flat: true, ink: '#17181a' }),
  scene({ key: 'white', hanzi: '白色', pinyin: 'báisè', category: 'color', gloss: 'white', flat: true, ink: '#ffffff' }),
  // Day 12: food, then measure words shown with what they count
  scene({ key: 'rice', hanzi: '米饭', pinyin: 'mǐfàn', category: 'food', gloss: 'cooked rice', confusable: ['white'] }),
  scene({ key: 'bread', hanzi: '面包', pinyin: 'miànbāo', category: 'food', gloss: 'bread' }),
  scene({ key: 'milk', hanzi: '牛奶', pinyin: 'niúnǎi', category: 'drink', gloss: 'milk', confusable: ['white'] }),
  scene({ key: 'egg', hanzi: '鸡蛋', pinyin: 'jīdàn', category: 'food', gloss: 'egg' }),
  scene({ key: 'orange', hanzi: '橙子', pinyin: 'chéngzi', category: 'food', gloss: 'orange (fruit)' }),
  scene({ key: 'piece', hanzi: '个', pinyin: 'gè', category: 'measure', gloss: 'measure word: one item', writable: true, confusable: ['apple', 'red'], note: 'Shown as one apple. A single picture cannot carry the grammar: check with a beginner.' }),
  scene({ key: 'cup', hanzi: '杯', pinyin: 'bēi', category: 'measure', gloss: 'measure word: cup of', confusable: ['tea', 'pair', 'shell', 'white'], note: 'Near-homophone of 贝 (bèi).' }),
  scene({ key: 'bottle', hanzi: '瓶', pinyin: 'píng', category: 'measure', gloss: 'measure word: bottle of', confusable: ['green'] }),
  scene({ key: 'volume', hanzi: '本', pinyin: 'běn', category: 'measure', gloss: 'measure word: book', writable: true, confusable: ['book', 'blue'] }),
  scene({ key: 'pair', hanzi: '两', pinyin: 'liǎng', category: 'measure', gloss: 'two (of something)', confusable: ['tea', 'cup', 'two'], note: 'Two before a measure word (两杯); 二 is the counting number.' }),
  // Day 13: people and wishes
  scene({ key: 'me', hanzi: '我', pinyin: 'wǒ', category: 'person', gloss: 'I, me', writable: true, confusable: ['you', 'child', 'person'], note: 'The boy points to himself. 我 and 你 look alike and are never offered together.' }),
  scene({ key: 'you', hanzi: '你', pinyin: 'nǐ', category: 'person', gloss: 'you', writable: true, confusable: ['me', 'child', 'person', 'woman'], note: 'The boy gestures to the girl.' }),
  scene({ key: 'teacher', hanzi: '老师', pinyin: 'lǎoshī', category: 'person', gloss: 'teacher', confusable: ['person', 'woman'] }),
  scene({ key: 'student', hanzi: '学生', pinyin: 'xuésheng', category: 'person', gloss: 'student', confusable: ['person', 'child', 'book'] }),
  scene({ key: 'want', hanzi: '要', pinyin: 'yào', category: 'action', gloss: 'want', confusable: ['apple', 'take', 'like'] }),
  scene({ key: 'like', hanzi: '喜欢', pinyin: 'xǐhuan', category: 'action', gloss: 'like', confusable: ['apple', 'take', 'want', 'heart'] }),
  scene({ key: 'thanks', hanzi: '谢谢', pinyin: 'xièxie', category: 'social', gloss: 'thank you', note: 'Could also read as giving a present.' }),
  scene({ key: 'goodbye', hanzi: '再见', pinyin: 'zàijiàn', category: 'social', gloss: 'goodbye', confusable: ['hello'], note: 'Must read as leaving, not greeting.' }),
  vocab({ key: 'family', hanzi: '家', pinyin: 'jiā', category: 'social', gloss: 'family', visual: true, tags: ['family'] }),
  vocab({ key: 'father', hanzi: '爸爸', pinyin: 'bàba', category: 'person', gloss: 'father', visual: true, tags: ['family'] }),
  vocab({ key: 'mother', hanzi: '妈妈', pinyin: 'māma', category: 'person', gloss: 'mother', visual: true, tags: ['family'] }),
  vocab({ key: 'brother', hanzi: '哥哥', pinyin: 'gēge', category: 'person', gloss: 'older brother', visual: true, tags: ['family'] }),
  vocab({ key: 'sister', hanzi: '姐姐', pinyin: 'jiějie', category: 'person', gloss: 'older sister', visual: true, tags: ['family'] }),
  vocab({ key: 'little-brother', hanzi: '弟弟', pinyin: 'dìdi', category: 'person', gloss: 'younger brother', visual: true, tags: ['family'] }),
  vocab({ key: 'little-sister', hanzi: '妹妹', pinyin: 'mèimei', category: 'person', gloss: 'younger sister', visual: true, tags: ['family'] }),
];

export const VOCABULARY: readonly VocabularyItem[] = WORDS.map(withExtraSkills);
