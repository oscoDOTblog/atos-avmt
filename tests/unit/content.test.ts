import { createHash } from 'node:crypto';
import catalog from '../../scripts/motion/catalog.json';
import { MOTIONS, motionPath } from '../../src/content/data/motion';
import cards from '../../src/content/data/card-manifest.json';
import objects from '../../src/content/data/object-manifest.json';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/content/catalog';
import { REPLY_PICTURES } from '../../src/content/data/phrases';
import { createRegistry } from '../../src/content/registry';
import type { AssetRecord, ContentSource, Lesson, VocabularyItem } from '../../src/content/schema';
import { validateContent } from '../../src/content/validate';
import { generateSelectionQuestions, SELECTION_ACTIVITIES, SELECTION_RULES, type SelectionActivityId } from '../../src/core/activities/selection';
import { knownBeforeSteps, stepKey } from '../../src/core/curriculum/introductions';
import { conceptSkillKey } from '../../src/core/learning';

const clone = (): ContentSource => structuredClone(CONTENT) as ContentSource;
const errors = (source: ContentSource, opts = {}) => validateContent(source, opts).filter((i) => i.level === 'error');
const codes = (source: ContentSource, opts = {}) => errors(source, opts).map((i) => i.code);
const vocab = (s: ContentSource, id: string) => s.vocabulary.find((v) => v.id === id) as VocabularyItem;
const asset = (s: ContentSource, id: string) => s.assets.find((a) => a.id === id) as AssetRecord;
const lesson = (s: ContentSource, day: number) => s.lessons.find((l) => l.day === day) as Lesson;

const WEEK2 = CONTENT.vocabulary.filter((v) => v.tags.includes('week-2')).map((v) => v.id.slice('vocab.'.length));
const inPublic = (path: string) => existsSync(join(process.cwd(), 'public', path));

describe('authored catalog (Weeks 1 and 2, draft)', () => {
  // 零, the Week 2 words, the market orders and the phrases wait for their clips (`npm run content:audio` on the owner's machine). Once they are there, empty this list.
  const MISSING = [...['zero', ...WEEK2, ...CONTENT.vocabulary.filter((v) => v.tags.includes('family')).map((v) => v.id.slice(6))].map((key) => `audio.${key}`), ...[...CONTENT.orders, ...CONTENT.phrases].map((o) => o.audioId)];

  it('has no errors and only the known missing assets; draft items are pending', () => {
    const issues = validateContent(CONTENT, { fileExists: inPublic });
    expect(issues.filter((i) => i.level === 'error')).toEqual([]);
    const pending = issues.filter((i) => i.level === 'pending');
    expect(pending.filter((i) => i.code !== 'NOT_APPROVED').map((i) => i.id).sort()).toEqual([...MISSING].sort());
  });

  it('fails release validation while content is unreviewed', () => {
    expect(codes(CONTENT, { release: true })).toContain('NOT_APPROVED');
  });

  it('covers the Week 1 plan', () => {
    const hanzi = CONTENT.vocabulary.map((v) => v.hanzi);
    for (const word of ['你好', '苹果', '水', '书', '一', '二', '三', '猫', '狗', '茶', '香蕉', '椅子', '四', '五', '六', '七', '八', '九', '十']) expect(hanzi).toContain(word);
    expect(CONTENT.lessons.map((l) => l.day).sort()).toEqual(expect.arrayContaining([1, 2, 3, 4, 5, 6, 7, 8]));
    const writable = CONTENT.characters.filter((c) => c.writingEnabled).map((c) => c.hanzi);
    expect(writable).toEqual(expect.arrayContaining(['一', '二', '三', '十', '人', '口', '日', '月', '木', '大', '小']));
    expect(writable.sort()).toEqual([...'一二三四五六七八九十人口日月木大小女子手心水火土田目门力工上下山左右你好我是不爸妈家书茶吃个两本要有'].sort());
  });

  it('includes every dtp-manny V1 card with its picture and variant forms', () => {
    const manny = [...'人刀力又口囗土夕大女子寸小工幺弓心戈手日月木水火田目示糸耳衣言贝走足钅门隹雨饣马', '狗', '猫', '鸟'];
    for (const hanzi of manny) {
      const v = CONTENT.vocabulary.find((w) => w.hanzi === hanzi);
      expect(v?.imageId, hanzi).toBeDefined();
      expect(CONTENT.assets.find((a) => a.id === v?.imageId)?.status, hanzi).toBe('present');
    }
    const variants = Object.fromEntries(CONTENT.characters.filter((c) => c.variants).map((c) => [c.hanzi, c.variants?.join('')]));
    expect(variants).toEqual({ 水: '氵', 人: '亻', 手: '扌', 心: '忄', 火: '灬', 刀: '刂', 衣: '衤', 糸: '纟', 饣: '食', 示: '礻', 言: '讠', 足: '⻊' });
  });

  it('introduces ten concepts a day on Days 4–7, in chunks of five', () => {
    for (const day of [4, 5, 6, 7]) {
      const lesson = CONTENT.lessons.find((l) => l.day === day) as Lesson;
      const chunks = lesson.steps.filter((s) => s.activityId === 'object-discovery').map((s) => new Set(s.introduces.map((r) => r.conceptId)).size);
      expect(chunks, `day ${day}`).toEqual([5, 5]);
    }
  });

  it('reviews every Week 1 concept on Day 8, once each, and introduces nothing', () => {
    const review = CONTENT.lessons.find((l) => l.day === 8) as Lesson;
    expect(review.steps.every((s) => s.introduces.length === 0 && s.purpose === 'review')).toBe(true);
    const scored = review.steps.filter((s) => (SELECTION_ACTIVITIES as readonly string[]).includes(s.activityId));
    for (const step of scored) expect(step.questionCount, step.id).toBe(step.practices.length);
    const asked = scored.flatMap((s) => s.practices.map((r) => r.conceptId));
    expect(new Set(asked).size).toBe(asked.length);
    const week1 = CONTENT.lessons.filter((l) => l.day <= 7).flatMap((l) => l.steps.flatMap((s) => s.introduces.map((r) => r.conceptId)));
    expect(new Set(asked)).toEqual(new Set(week1));
    const writing = review.steps.find((s) => s.activityId === 'stroke-master');
    expect(writing?.practices.map((r) => r.conceptId).sort()).toEqual(
      CONTENT.vocabulary.filter((v) => v.skills.includes('writing') && !v.tags.includes('week-2')).map((v) => v.id).sort(),
    );
  });

  it('covers the Week 2 plan, and Day 14 reviews each of its concepts once (ADR 0024)', () => {
    expect(CONTENT.lessons.filter((l) => l.id.startsWith('lesson.foundations-')).map((l) => l.day)).toEqual([...Array(14).keys()].map((i) => i + 1));
    const words = CONTENT.vocabulary.filter((v) => v.tags.includes('week-2'));
    expect(words.map((v) => v.hanzi).join(' ')).toBe(
      '上 下 左 右 桌子 山 吃 喝 看 听 拿 放 开 关 红色 蓝色 绿色 黄色 黑色 白色 米饭 面包 牛奶 鸡蛋 橙子 个 杯 瓶 本 两 我 你 老师 学生 要 喜欢 谢谢 再见',
    );
    const introduced = CONTENT.lessons.filter((l) => l.day >= 9 && l.day <= 14).flatMap((l) => l.steps.flatMap((s) => s.introduces.filter((r) => r.skill === 'listening').map((r) => r.conceptId)));
    expect([...introduced].sort()).toEqual(words.map((v) => v.id).sort());
    const review = lesson(CONTENT as ContentSource, 14);
    expect(review.steps.every((s) => s.introduces.length === 0 && s.purpose === 'review')).toBe(true);
    // The tone and market reviews use words of both weeks again.
    const scored = review.steps.filter((s) => !['stroke-master', 'tone-master', 'mandarin-market'].includes(s.activityId));
    for (const step of scored) expect(step.questionCount, step.id).toBe(step.practices.length);
    expect(scored.flatMap((s) => s.practices.map((r) => r.conceptId)).sort()).toEqual(words.map((v) => v.id).sort());
    const writing = review.steps.find((s) => s.activityId === 'stroke-master');
    expect(writing?.practices.map((r) => r.conceptId).sort()).toEqual(words.filter((v) => v.skills.includes('writing')).map((v) => v.id).sort());
  });

  it('keeps left and right, and the colours, as cards that cannot be turned', () => {
    const view = createRegistry(CONTENT);
    for (const key of ['left', 'right', 'red', 'blue', 'green', 'yellow', 'black', 'white']) {
      expect(view.exercise(`vocab.${key}`)).toMatchObject({ image: `/assets/cards/${key}.png` });
      expect(view.exercise(`vocab.${key}`).model, key).toBeUndefined();
      const bytes = readFileSync(join(process.cwd(), 'public/assets/cards', `${key}.png`));
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(cards[key as keyof typeof cards].cardSha256);
    }
  });

  it('gives every new word a step at most eight long, which the AR panel can show', () => {
    for (const l of CONTENT.lessons) expect(l.steps.length, l.id).toBeLessThanOrEqual(8);
  });

  it('never offers confusable concepts as each other\'s options', () => {
    const facts = createRegistry(CONTENT).conceptFacts();
    const byId = new Map(facts.map((f) => [f.id, f]));
    const known = knownBeforeSteps(CONTENT.lessons);
    let checked = 0;
    for (const lesson of CONTENT.lessons) {
      for (const step of lesson.steps) {
        // Tone Master offers tones, not words: tone-master.test.ts.
        if (!(SELECTION_ACTIVITIES as readonly string[]).includes(step.activityId) || step.activityId === 'tone-master') continue;
        const activityId = step.activityId as SelectionActivityId;
        const skill = SELECTION_RULES[activityId].skill;
        const eligible = facts
          .filter((f) => known.get(stepKey(lesson.id, step.id))?.has(conceptSkillKey({ conceptId: f.id, skill })) && (!step.contrast || step.practices.some((r) => r.conceptId === f.id)))
          .map((f) => f.id);
        for (const seed of [1, 2, 3, 4, 5]) {
          const run = generateSelectionQuestions(
            { runId: 't', seed, activityId, purpose: step.purpose, mode: '2d', eligibleConceptIds: eligible, targetConceptIds: step.practices.map((r) => r.conceptId), difficulty: step.difficulty ?? 0, questionCount: step.questionCount ?? 5, demo: true },
            facts,
          );
          expect(run.ok, step.id).toBe(true);
          if (!run.ok) continue;
          for (const q of [...run.questions, ...(run.demo ? [run.demo] : [])]) {
            const confusable = byId.get(q.targetConceptId)?.confusable ?? [];
            for (const option of q.options) expect(confusable, `${step.id} ${q.id}`).not.toContain(option);
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(500);
  });

  it('marks an audio asset present only while its recorded clip exists for the current text', () => {
    const present = CONTENT.assets.filter((a) => a.kind === 'audio' && a.status === 'present');
    for (const a of present) expect(inPublic(a.path), a.path).toBe(true);
    expect(present.every((a) => a.review.status === 'draft')).toBe(true);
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
    delete vocab(s, 'vocab.cat').imageId;
    delete vocab(s, 'vocab.cat').cardId;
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
    Object.assign(asset(s, 'model.cat'), { source: { provider: 'poly-pizza' }, status: 'present', licenseId: 'CC-BY-4.0' });
    Object.assign(asset(s, 'audio.cat'), { status: 'present', licenseId: 'CC0-1.0' });
    expect(codes(s, { fileExists: () => false })).toEqual(
      expect.arrayContaining(['SOURCE_URL', 'ATTRIBUTION', 'MISSING_FILE', 'LICENSE_MISMATCH']),
    );
    Object.assign(asset(s, 'model.cat'), { source: { provider: 'poly-pizza', url: 'https://poly.pizza/m/example', author: 'Someone' } });
    Object.assign(asset(s, 'audio.cat'), { licenseId: 'AWS-Polly-output' });
    expect(errors(s, { fileExists: () => true }).filter((i) => i.id.endsWith('.cat'))).toEqual([]);
  });

  it('requires stroke data that matches each writable character (ADR 0011)', () => {
    const s = clone();
    const ten = s.characters.find((c) => c.hanzi === '十')!;
    Object.assign(asset(s, ten.strokeAssetId!), { strokeCount: 3 });
    expect(codes(s)).toContain('STROKE_COUNT_MISMATCH');
    Object.assign(asset(s, ten.strokeAssetId!), { kind: 'image' });
    expect(codes(s)).toContain('ASSET_KIND');
    delete ten.strokeAssetId;
    expect(codes(s)).toContain('STROKES_MISSING');
    Object.assign(asset(s, 'strokes.4e00'), { licenseId: 'CC0-1.0' });
    expect(codes(s)).toContain('LICENSE_MISMATCH');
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
      const present = (id?: string) => CONTENT.assets.find((a) => a.id === id)?.status === 'present';
      const extra = v.quantity !== undefined ? ['quantity'] : present(v.cardId) || present(v.imageId) ? ['image'] : present(v.demonstrationId) ? ['demonstration'] : ['placeholder'];
      if (present(v.cardId) && present(v.imageId)) extra.push('fallbackImage');
      if (present(v.modelId)) extra.push('model');
      if (present(v.audioId)) extra.push('audio');
      if (v.characterIds.length === 1 && CONTENT.characters.find((c) => c.id === v.characterIds[0])?.variants) extra.push('variants');
      if (v.spokenText) extra.push('spokenText');
      if (v.skills.includes('tone')) extra.push('tones');
      if (v.ink) extra.push('ink');
      expect(Object.keys(view).sort()).toEqual(['hanzi', 'id', 'pinyin', ...extra].sort());
      expect(view).not.toHaveProperty('devGloss');
      expect(view.hanzi).toMatch(/^\p{Script=Han}+$/u);
    }
  });

  it('pairs every original with the exact card and GLB generated together', () => {
    // The phrase scenes and the answering people (ADR 0033) are published the same way.
    const scenes = [...CONTENT.phrases.map((p) => p.modelId), ...Object.values(REPLY_PICTURES).flatMap((r) => [`model.${r.yes}`, `model.${r.no}`])];
    const keys = [...new Set([...CONTENT.vocabulary.map((v) => v.modelId), ...scenes].flatMap((id) => (id ? [id.slice(6)] : [])))];
    expect(Object.keys(objects).sort()).toEqual(keys.sort());
    for (const [key, spec] of Object.entries(objects)) {
      const view = { image: `/${registry.assets.get(`image.card.${key}`)?.path}`, model: `/${registry.assets.get(`model.${key}`)?.path}` };
      expect(view.image).toBe(`/assets/cards/${key}.png`);
      expect(view.model).toBe(`/assets/models/${key}.glb`);
      for (const [path, digest] of [[view.image, spec.cardSha256], [view.model, spec.modelSha256]]) {
        const bytes = readFileSync(join(process.cwd(), 'public', path));
        expect(createHash('sha256').update(bytes).digest('hex'), path).toBe(digest);
        if (path.endsWith('.png')) {
          expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20), bytes[25]]).toEqual([256, 256, 6]);
        } else {
          expect(bytes.toString('ascii', 0, 4)).toBe('glTF');
          expect(bytes.readUInt32LE(8)).toBe(bytes.length);
        }
      }
    }
  });

  it('ships the reviewed clips with their intended concepts and only one action per GLB', () => {
    expect(Object.keys(MOTIONS)).toHaveLength(31);
    expect(MOTIONS['vocab.eat']).toBeUndefined(); // 饣 is a component, 吃 is the action.
    for (const [id, { key }] of Object.entries(MOTIONS)) {
      if (id === 'market') expect(key).toBe('handover');
      else expect(registry.exercise(id).hanzi, id).toBe(catalog[key as keyof typeof catalog][0]);
      const bytes = readFileSync(join('public', motionPath(key)));
      expect(bytes.equals(readFileSync(join('art/motion', key + '.glb'))), id).toBe(true);
      const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
      expect(gltf.animations, key).toHaveLength(1);
    }
  });

  it('ships adopted studies unchanged from art/vocabulary, with the old picture as fallback', () => {
    const adopted = ['sun', 'moon', 'fire', 'tree', 'rain', 'horse', 'bird', 'door', 'knife', 'bow', 'clothing', 'shell', 'silk'];
    const week2 = ['table', 'mountain', 'rice', 'bread', 'milk', 'egg', 'orange'];
    const read = (path: string) => readFileSync(join(process.cwd(), path));
    for (const key of [...adopted, ...week2]) {
      const view = registry.exercise(`vocab.${key}`);
      expect(view.fallbackImage).toBe(adopted.includes(key) ? `/assets/images/${key}.webp` : undefined);
      expect(read(`public${view.model}`).equals(read(`art/vocabulary/${key}/${key}.glb`)), key).toBe(true);
      expect(read(`public${view.image}`).equals(read(`art/vocabulary/${key}/${key}.png`)), key).toBe(true);
    }
  });

  it('keeps picture alternatives if a card is unavailable', () => {
    const s = clone();
    expect(registry.exercise('vocab.water').fallbackImage).toBe('/assets/images/water.webp');
    for (const key of ['water', 'book']) asset(s, `image.card.${key}`).status = 'planned';
    const partial = createRegistry(s);
    expect(partial.exercise('vocab.water').image).toBe('/assets/images/water.webp');
    expect(partial.exercise('vocab.book').placeholder).toBe('📖');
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
    expect(facts.find((f) => f.id === 'vocab.apple')).toEqual({ id: 'vocab.apple', category: 'food', visual: true, audio: true, tones: [2, 3] });
    expect(facts.find((f) => f.id === 'vocab.three')).toMatchObject({ quantity: 3, visual: false });
    expect(facts.every((f) => !('devGloss' in f) && !('hanzi' in f))).toBe(true);
  });
});
