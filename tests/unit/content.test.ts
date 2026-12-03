import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content/catalog';
import { createRegistry } from '../../src/content/registry';
import type { AssetRecord, ContentSource, Lesson, VocabularyItem } from '../../src/content/schema';
import { validateContent } from '../../src/content/validate';

const clone = (): ContentSource => structuredClone(CONTENT) as ContentSource;
const errors = (source: ContentSource, opts = {}) => validateContent(source, opts).filter((i) => i.level === 'error');
const codes = (source: ContentSource, opts = {}) => errors(source, opts).map((i) => i.code);
const vocab = (s: ContentSource, id: string) => s.vocabulary.find((v) => v.id === id) as VocabularyItem;
const asset = (s: ContentSource, id: string) => s.assets.find((a) => a.id === id) as AssetRecord;
const lesson = (s: ContentSource, day: number) => s.lessons.find((l) => l.day === day) as Lesson;

describe('authored catalog (Days 1–3 draft)', () => {
  it('has no errors; draft items and planned assets are pending', () => {
    const issues = validateContent(CONTENT, { fileExists: () => false });
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    expect(new Set(issues.filter((i) => i.level === 'pending').map((i) => i.code))).toEqual(
      new Set(['ASSET_PLANNED', 'NOT_APPROVED', 'STROKES_MISSING']),
    );
  });

  it('fails release validation while content is unreviewed', () => {
    expect(codes(CONTENT, { release: true })).toContain('NOT_APPROVED');
  });

  it('covers the Day 1–3 plan', () => {
    const hanzi = CONTENT.vocabulary.map((v) => v.hanzi);
    for (const word of ['你好', '苹果', '水', '书', '一', '二', '三', '猫', '狗', '茶', '香蕉', '椅子', '四', '五', '六', '七', '八', '九', '十']) {
      expect(hanzi).toContain(word);
    }
    expect(CONTENT.characters.filter((c) => c.writingEnabled).map((c) => c.hanzi)).toEqual(['一', '二', '三', '十']);
  });
});

describe('validator rules', () => {
  it('rejects duplicate IDs', () => {
    const s = clone();
    s.vocabulary = [...s.vocabulary, vocab(s, 'vocab.apple')];
    expect(codes(s)).toContain('DUPLICATE_ID');
  });

  it('rejects unknown or mismatched characters and bad pinyin', () => {
    const s = clone();
    vocab(s, 'vocab.apple').characterIds = ['char.苹', 'char.水'];
    vocab(s, 'vocab.water').characterIds = ['char.氵'];
    vocab(s, 'vocab.book').pinyin = 'shu1';
    expect(codes(s)).toEqual(expect.arrayContaining(['CHARACTER_MISMATCH', 'UNKNOWN_CHARACTER', 'PINYIN']));
  });

  it('requires a visual, demonstration or quantity for every concept', () => {
    const s = clone();
    delete vocab(s, 'vocab.cat').modelId;
    expect(codes(s)).toContain('NO_VISUAL');
  });

  it('rejects practising a concept before it is introduced', () => {
    const s = clone();
    lesson(s, 1).steps.splice(1, 1); // drop the object discovery step
    expect(codes(s)).toContain('NOT_INTRODUCED');
  });

  it('does not let a lesson rely on introductions outside its prerequisites', () => {
    const s = clone();
    lesson(s, 2).prerequisiteLessonIds = [];
    expect(codes(s)).toContain('NOT_INTRODUCED');
  });

  it('rejects prerequisites that are not earlier days', () => {
    const s = clone();
    lesson(s, 1).prerequisiteLessonIds = ['lesson.foundations-03'];
    expect(codes(s)).toContain('PREREQUISITE_ORDER');
  });

  it('rejects scored steps that cannot generate questions or ask unsuitable concepts', () => {
    const s = clone();
    const day1 = lesson(s, 1);
    day1.steps[1].introduces = day1.steps[1].introduces.filter((r) => r.conceptId === 'vocab.apple');
    day1.steps[2].practices = [{ conceptId: 'vocab.apple', skill: 'listening' }];
    day1.steps[4].activityId = 'sound-hunt';
    day1.steps[4].practices = [{ conceptId: 'vocab.one', skill: 'listening' }];
    expect(codes(s)).toEqual(expect.arrayContaining(['STEP_UNPLAYABLE', 'NOT_A_CANDIDATE']));
  });

  it('checks licences, attribution and files for present assets', () => {
    const s = clone();
    Object.assign(asset(s, 'model.cat'), { status: 'present', licenseId: 'CC-BY-4.0' });
    Object.assign(asset(s, 'audio.cat'), { status: 'present', licenseId: 'CC0-1.0' });
    expect(codes(s, { fileExists: () => false })).toEqual(
      expect.arrayContaining(['SOURCE_URL', 'ATTRIBUTION', 'MISSING_FILE', 'LICENSE_MISMATCH']),
    );
    Object.assign(asset(s, 'model.cat'), { source: { provider: 'poly-pizza', url: 'https://poly.pizza/m/example', author: 'Someone' } });
    Object.assign(asset(s, 'audio.cat'), { licenseId: 'AWS-Polly-output' });
    expect(errors(s, { fileExists: () => true }).filter((i) => i.id.endsWith('.cat'))).toEqual([]);
  });

  it('does not let approved items depend on planned or unreviewed assets', () => {
    const s = clone();
    vocab(s, 'vocab.dog').review = { status: 'approved', reviewer: 'owner', date: '2026-12-02' };
    expect(codes(s)).toContain('APPROVED_DEPENDS_ON_UNAPPROVED');
    vocab(s, 'vocab.cat').review = { status: 'reviewed' };
    expect(codes(s)).toContain('REVIEW_INCOMPLETE');
  });
});

describe('content registry views', () => {
  const registry = createRegistry(CONTENT);

  it('exercise views carry only Mandarin, pinyin, quantity and present media', () => {
    for (const v of CONTENT.vocabulary) {
      const view = registry.exercise(v.id);
      const extra = v.quantity ? ['quantity'] : ['placeholder'];
      expect(Object.keys(view).sort()).toEqual(['hanzi', 'id', 'pinyin', ...extra].sort());
      expect(view).not.toHaveProperty('devGloss');
      expect(view.hanzi).toMatch(/^\p{Script=Han}+$/u);
    }
  });

  it('exposes media paths once an asset is present', () => {
    const s = clone();
    Object.assign(asset(s, 'audio.apple'), { status: 'present' });
    expect(createRegistry(s).exercise('vocab.apple').audio).toBe('/assets/audio/zh/apple.mp3');
    Object.assign(asset(s, 'model.apple'), { status: 'present' });
    const apple = createRegistry(s).exercise('vocab.apple');
    expect(apple.model).toBe('/assets/models/apple.glb');
    expect(apple.placeholder).toBeUndefined();
  });

  it('derives concept facts from authored references, not file presence', () => {
    const facts = registry.conceptFacts();
    expect(facts.find((f) => f.id === 'vocab.apple')).toEqual({ id: 'vocab.apple', category: 'food', visual: true, audio: true });
    expect(facts.find((f) => f.id === 'vocab.three')).toMatchObject({ quantity: 3, visual: false });
    expect(facts.every((f) => !('devGloss' in f) && !('hanzi' in f))).toBe(true);
  });
});
