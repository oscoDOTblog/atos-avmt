// Characters used by Foundations and guided practice (docs/CONTENT_GUIDE.md §1.1, ADR 0008). Draft: readings
// and stroke counts await the owner's language review. Stroke data comes from
// `npm run content:strokes` (pinned hanzi-writer-data, ADR 0011) and must match
// these counts.
import type { CharacterItem } from '../schema.js';

/** Stroke asset of a writable character, keyed by code point: 一 → strokes.4e00. */
export const strokeAssetId = (hanzi: string): string => `strokes.${(hanzi.codePointAt(0) as number).toString(16)}`;

const DRAFT = { status: 'draft' } as const;

function char(hanzi: string, pinyin: string[], writable?: { strokes: number }, variants?: string[]): CharacterItem {
  return {
    id: `char.${hanzi}`,
    hanzi,
    pinyin,
    writingEnabled: writable !== undefined,
    ...(writable ? { strokeCount: writable.strokes, strokeAssetId: strokeAssetId(hanzi) } : {}),
    ...(variants ? { variants } : {}),
    review: DRAFT,
  };
}

/** A dtp-manny radical card, with the variant forms the card shows. */
const radical = (hanzi: string, pinyin: string, variants?: string[], writable?: { strokes: number }) => char(hanzi, [pinyin], writable, variants);

export const CHARACTERS: readonly CharacterItem[] = [
  // Day 1
  char('你', ['nǐ'], { strokes: 7 }), // written on Day 13
  char('好', ['hǎo', 'hào'], { strokes: 6 }),
  char('苹', ['píng']),
  char('果', ['guǒ']),
  char('水', ['shuǐ'], { strokes: 4 }, ['氵']),
  char('书', ['shū'], { strokes: 4 }),
  char('一', ['yī'], { strokes: 1 }),
  char('二', ['èr'], { strokes: 2 }),
  char('三', ['sān'], { strokes: 3 }),
  // Day 2
  char('猫', ['māo']),
  char('狗', ['gǒu']),
  char('茶', ['chá'], { strokes: 9 }),
  char('香', ['xiāng']),
  char('蕉', ['jiāo']),
  char('椅', ['yǐ']),
  char('子', ['zǐ', 'zi'], { strokes: 3 }),
  // Day 3
  char('四', ['sì'], { strokes: 5 }),
  char('五', ['wǔ'], { strokes: 4 }),
  char('六', ['liù'], { strokes: 4 }),
  char('七', ['qī'], { strokes: 2 }),
  char('八', ['bā'], { strokes: 2 }),
  char('九', ['jiǔ'], { strokes: 2 }),
  char('十', ['shí'], { strokes: 2 }),
  char('零', ['líng']),
  // Days 4–7: dtp-manny V1 radicals (子 and 水 are above).
  radical('人', 'rén', ['亻'], { strokes: 2 }),
  radical('口', 'kǒu', undefined, { strokes: 3 }),
  radical('手', 'shǒu', ['扌'], { strokes: 4 }),
  radical('目', 'mù', undefined, { strokes: 5 }),
  radical('耳', 'ěr'),
  radical('女', 'nǚ', undefined, { strokes: 3 }),
  radical('心', 'xīn', ['忄'], { strokes: 4 }),
  radical('足', 'zú', ['⻊']),
  radical('力', 'lì', undefined, { strokes: 2 }),
  radical('日', 'rì', undefined, { strokes: 4 }),
  radical('月', 'yuè', undefined, { strokes: 4 }),
  radical('火', 'huǒ', ['灬'], { strokes: 4 }),
  radical('木', 'mù', undefined, { strokes: 4 }),
  radical('雨', 'yǔ'),
  radical('土', 'tǔ', undefined, { strokes: 3 }),
  radical('田', 'tián', undefined, { strokes: 5 }),
  radical('夕', 'xī'),
  radical('马', 'mǎ'),
  radical('鸟', 'niǎo'),
  radical('门', 'mén', undefined, { strokes: 3 }),
  radical('刀', 'dāo', ['刂']),
  radical('弓', 'gōng'),
  radical('戈', 'gē'),
  radical('衣', 'yī', ['衤']),
  radical('贝', 'bèi'),
  radical('钅', 'jīn'),
  radical('糸', 'mì', ['纟']),
  radical('饣', 'shí', ['食']),
  radical('隹', 'zhuī'),
  radical('走', 'zǒu'),
  radical('言', 'yán', ['讠']),
  radical('工', 'gōng', undefined, { strokes: 3 }),
  radical('又', 'yòu'),
  radical('示', 'shì', ['礻']),
  radical('大', 'dà', undefined, { strokes: 3 }),
  radical('小', 'xiǎo', undefined, { strokes: 3 }),
  radical('幺', 'yāo'),
  radical('寸', 'cùn'),
  radical('囗', 'wéi'),
  // Day 9
  char('上', ['shàng'], { strokes: 3 }),
  char('下', ['xià'], { strokes: 3 }),
  char('左', ['zuǒ'], { strokes: 5 }),
  char('右', ['yòu'], { strokes: 5 }),
  char('桌', ['zhuō']),
  char('山', ['shān'], { strokes: 3 }),
  // Day 10
  char('吃', ['chī'], { strokes: 6 }),
  char('喝', ['hē']),
  char('看', ['kàn']),
  char('听', ['tīng']),
  char('拿', ['ná']),
  char('放', ['fàng']),
  char('开', ['kāi']),
  char('关', ['guān']),
  // Day 11
  char('红', ['hóng']),
  char('蓝', ['lán']),
  char('绿', ['lǜ']),
  char('黄', ['huáng']),
  char('黑', ['hēi']),
  char('白', ['bái']),
  char('色', ['sè']),
  // Day 12
  char('米', ['mǐ']),
  char('饭', ['fàn']),
  char('面', ['miàn']),
  char('包', ['bāo']),
  char('牛', ['niú']),
  char('奶', ['nǎi']),
  char('鸡', ['jī']),
  char('蛋', ['dàn']),
  char('橙', ['chéng']),
  char('个', ['gè', 'ge'], { strokes: 3 }),
  char('杯', ['bēi']),
  char('瓶', ['píng']),
  char('本', ['běn'], { strokes: 5 }),
  char('两', ['liǎng'], { strokes: 7 }),
  // Day 13 (你 is above)
  char('我', ['wǒ'], { strokes: 7 }),
  char('老', ['lǎo']),
  char('师', ['shī']),
  char('学', ['xué']),
  char('生', ['shēng', 'sheng']),
  char('要', ['yào'], { strokes: 9 }),
  char('喜', ['xǐ']),
  char('欢', ['huān', 'huan']),
  char('谢', ['xiè', 'xie']),
  char('再', ['zài']),
  char('见', ['jiàn']),
  // Family pack and standalone handwriting.
  char('家', ['jiā'], { strokes: 10 }),
  char('爸', ['bà', 'ba'], { strokes: 8 }),
  char('妈', ['mā', 'ma'], { strokes: 6 }),
  char('哥', ['gē', 'ge']),
  char('姐', ['jiě', 'jie']),
  char('弟', ['dì', 'di']),
  char('妹', ['mèi', 'mei']),
  char('是', ['shì'], { strokes: 9 }),
  char('不', ['bù', 'bú'], { strokes: 4 }),
  char('有', ['yǒu'], { strokes: 6 }),
];
