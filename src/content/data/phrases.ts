// Phrase patterns (docs/CONTENT_GUIDE.md §1.4, ADR 0033). A phrase is shown as
// a scene and never taken apart: the small words in it (是、吗、不) are learned
// from the contrast between scenes. Its other words must have been introduced
// first. Draft until the owner's language review and a beginner has tried them.
import type { PhraseItem } from '../schema.js';

const DRAFT = { status: 'draft' } as const;

function phrase(key: string, model: string, lines: string[], pinyin: string, words: string[], gloss: string, more: Pick<PhraseItem, 'asks' | 'reply'> = {}): PhraseItem {
  return {
    id: `phrase.${key}`,
    hanzi: lines.join(''),
    lines,
    pinyin,
    audioId: `audio.phrase-${key}`,
    modelId: `model.${model}`,
    cardId: `image.card.${model}`,
    wordIds: words.map((word) => `vocab.${word}`),
    skills: ['listening', 'reading'],
    ...more,
    devGloss: gloss,
    review: DRAFT,
  };
}

export const PHRASES: readonly PhraseItem[] = [
  phrase('i-am-student', 'phrase-i-student', ['我是', '学生。'], 'wǒ shì xuésheng', ['me', 'student'], 'I am a student.'),
  phrase('i-am-teacher', 'phrase-i-teacher', ['我是', '老师。'], 'wǒ shì lǎoshī', ['me', 'teacher'], 'I am a teacher.'),
  phrase('are-you-student', 'phrase-you-student', ['你是', '学生吗？'], 'nǐ shì xuésheng ma', ['you', 'student'], 'Are you a student?', { asks: 'vocab.student' }),
  phrase('are-you-teacher', 'phrase-you-teacher', ['你是', '老师吗？'], 'nǐ shì lǎoshī ma', ['you', 'teacher'], 'Are you a teacher?', { asks: 'vocab.teacher' }),
  phrase('yes', 'reply-student-yes', ['是。'], 'shì', [], 'Yes (I am).', { reply: 'yes' }),
  // 不 is said with a rising tone before the falling 是.
  phrase('no', 'reply-student-no', ['不是。'], 'bú shì', [], 'No (I am not).', { reply: 'no' }),
];

/** The person asked, giving each answer: slugs of a model and its card. */
export const REPLY_PICTURES: Readonly<Record<string, Readonly<Record<'yes' | 'no', string>>>> = {
  'vocab.student': { yes: 'reply-student-yes', no: 'reply-student-no' },
  'vocab.teacher': { yes: 'reply-teacher-yes', no: 'reply-teacher-no' },
};
