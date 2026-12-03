// Characters used by Days 1–3 (docs/CONTENT_GUIDE.md §1.1). Draft: readings
// and stroke counts await the owner's language review; stroke data (M3) will
// come from a pinned, licence-checked dataset and must match these counts.
import type { CharacterItem } from '../schema.js';

const DRAFT = { status: 'draft' } as const;

function char(hanzi: string, pinyin: string[], writable?: { strokes: number }): CharacterItem {
  return {
    id: `char.${hanzi}`,
    hanzi,
    pinyin,
    writingEnabled: writable !== undefined,
    ...(writable ? { strokeCount: writable.strokes } : {}),
    review: DRAFT,
  };
}

export const CHARACTERS: readonly CharacterItem[] = [
  // Day 1
  char('你', ['nǐ']),
  char('好', ['hǎo', 'hào']),
  char('苹', ['píng']),
  char('果', ['guǒ']),
  char('水', ['shuǐ']),
  char('书', ['shū']),
  char('一', ['yī'], { strokes: 1 }),
  char('二', ['èr'], { strokes: 2 }),
  char('三', ['sān'], { strokes: 3 }),
  // Day 2
  char('猫', ['māo']),
  char('狗', ['gǒu']),
  char('茶', ['chá']),
  char('香', ['xiāng']),
  char('蕉', ['jiāo']),
  char('椅', ['yǐ']),
  char('子', ['zǐ', 'zi']),
  // Day 3
  char('四', ['sì']),
  char('五', ['wǔ']),
  char('六', ['liù']),
  char('七', ['qī']),
  char('八', ['bā']),
  char('九', ['jiǔ']),
  char('十', ['shí'], { strokes: 2 }),
];
