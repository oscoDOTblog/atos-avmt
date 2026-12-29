# AVMT — Content and Learning Guide

**Baseline:** V1 · documentation revision 1.1 · 2026-12-01  
**Status:** Requirements baseline. Implementation status: [V1_IMPLEMENTATION.md §3](V1_IMPLEMENTATION.md#3-implementation-milestones-and-dependency-gates). Evidence: [test-results/](test-results/).

**Owns:** Mandarin immersion rules, beginner curriculum, minigame behavior, mastery and scheduling, content schemas, generation and language QA.

Product scope and milestone order: [V1_IMPLEMENTATION.md](V1_IMPLEMENTATION.md). Runtime contracts and handwriting capture/evaluation: [ARCHITECTURE.md](ARCHITECTURE.md). Verification: [TESTING.md](TESTING.md). The curriculum is an authoring blueprint, not an approved Mandarin corpus. Do not invent learning evidence or ship unreviewed language assets.

## 1. Curriculum and immersion

The learning unit is a concept with skill-specific introduction state: a spoken word can be known before its written form or handwriting. Never equate seeing a word with being able to write it. Each lesson step follows introduce → demonstrate → guided interaction → independent practice → recall → later review. New concepts show object/action/quantity with Mandarin audio and written form; pinyin is not shown first, the learner reveals it with the pinyin hint ([ADR 0007](adr/0007-pinyin-hint.md)). No translation prompts. Teach actions through short animations or demonstrations, abstract meanings through contrasting examples. Do not use an English fallback to hide unclear content; improve demonstration or defer concept. Basic tones are heard from the first lesson; formal discrimination appears later. Introduce neutral tone and natural tone variation with reviewed examples, not rigid pitch-curve matching.

### 1.1 Foundations content plan

The following is a seed authoring plan, not a production-complete, language-reviewed corpus. Exact item counts and readings must be validated against authored manifests. Review days introduce no mandatory new items. Use short chunks of 3–5 new items; if a lesson is long or the learner struggles, split into repeatable substeps.

| Day | New/featured concepts (examples) | Writing / exercise | Exit evidence |
|---|---|---|---|
| 01 | 你好、苹果、水、书、一、二、三 | Observe/trace 横; write 一二三; object discovery/sound hunt | Match three objects by audio; quantities 1–3; guided writing |
| 02 | 猫、狗、茶、香蕉、椅子 | Review 一二三; memory grid, [What’s Missing](adr/0030-guided-family-and-practice.md) and object/word association | Independent matching on introduced items |
| 03 | 零、四、五 / 六、七、八、九、十 | 竖; write 十; count and Number Rush (untimed until eligible) | Recognize counts 0–10 in small chunks; trace 十 |
| 04 | 人口手目耳 / 女子心足力 | 撇、捺; write 人、口 | Match people and body parts by audio and Hanzi |
| 05 | 日月火木雨 / 土田夕马鸟 | 横折; write 日、月、木 | Match nature items and animals; 雨 distinct from 水 |
| 06 | 门刀弓戈衣 / 贝钅糸饣隹 | Review writing 人口日月木 | Match objects; variant forms seen in discovery |
| 07 | 走言工又示 / 大小幺寸囗 | Write 大、小; writing checkpoint | Match actions and size contrasts on introduced items |
| 08 | Week 1 review only: every Week 1 concept asked once | Sound Hunt, Character Smash and Number Rush over Days 1–7; writing review 一二三十人口日月木大小 | Recognize Week 1 items by sound and Hanzi; weak items queued for review |
| 09 | 上、下、左、右、桌子、山 | Write 上、下、山; visual location contrasts; memory grid | Match spatial meanings; no unseen sentence test |
| 10 | 吃、喝、看、听 / 拿、放、开、关 | Write 吃; Tone Master, two tones apart; [animated introductions](adr/0029-lesson-motion.md) and still action choices | Identify actions in multiple contexts |
| 11 | 红色、蓝色、绿色、黄色、黑色、白色; tone contrasts | Color matching against the other colors; Color Conflict, with the short forms 红、蓝… ([ADR 0028](adr/0028-color-conflict.md)). Tone Master, all four tones | Match colors with unambiguous swatches; distinguish reviewed sounds, no speaking grade |
| 12 | 米饭、面包、牛奶、鸡蛋、橙子 / 个、杯、瓶、本; 两 in quantity context | Write 个、本; food discovery; measure words shown with what they count; Mandarin Market, plain nouns then one amount ([ADR 0027](adr/0027-mandarin-market.md)) | Identify food/drink without translation; fulfill reviewed one- and two-item orders |
| 13 | 我、你、老师、学生 / 要、喜欢、谢谢、再见 | Write 我、你; scene/audio matching; Tone Master, two syllables and the neutral tone. Phrases follow in their own packs (§1.4) | Understand introduced phrases in context |
| 14 | Review only | Sound Hunt and Character Smash ask every Week 2 word once; writing review 上下山吃个本我你; Tone Master review; Mandarin Market, up to two amounts. Workout and benchmark with M4/M6 | Completion summary, targeted review plan |

Days 4–7 introduce every card of the owner's dtp-manny V1 set (39 radicals and 鸟; the numbers, 猫, 狗, 水 and 子 come earlier), ten a day in two chunks of five, with Manny's pictures and the radical variant forms shown in discovery ([ADR 0008](adr/0008-week-1-and-audio-script.md)). Many are taught as characters rather than everyday words (e.g. 目 rather than 眼睛); confusable pictures and homophones (手/又, 木/目, 大/小/幺/寸) are never each other's options. Day 8 is a review-only day for Week 1 (the first of the two review checkpoints, with Day 14); the food pack moves to Day 12, where the market orders use it with measure words.

Days 9–14 are built from the activities that exist; the parts marked M5 join them later ([ADR 0024](adr/0024-week-2-lessons.md)).

Foundations teach 98 words. A guided family pack adds seven: 家、爸爸、妈妈、哥哥、姐姐、弟弟、妹妹. Textbook packs follow in book order with no limit on words (V1_IMPLEMENTATION §1.3, [ADR 0019](adr/0019-textbook-alignment.md)).

The day order is a recommendation. Learners can open any lesson at any time ([ADR 0019](adr/0019-textbook-alignment.md)). Opening a later lesson does not mark earlier ones as done. A lesson that uses a word from an earlier day introduces it first to a learner who has not met it ([ADR 0020](adr/0020-open-lesson-order.md)). The 50-character writing bank must have guided introductions accessible in writing practice; do not unlock independent recall for unintroduced writing skills. Sentence Builder and other full productive grammar activities are deferred; phrase comprehension is supported by existing selection/market activities. The 20 phrase patterns are in §1.4. Do not generate arbitrary combinations that are grammatically invalid or unintroduced.

### 1.2 First three days vertical slice

The first playable milestone implements Days 1–3 in both clients with identical lesson structure and evidence. Day 1 uses three real-world objects and quantity visualization, then horizontal strokes; Day 2 reviews before introducing five objects and a 2×2 memory grid; Day 3 introduces counts in two chunks, vertical stroke and 十. Each lesson can be interrupted, resumed or replayed. Test on at least three complete beginners per early usability round where feasible; ask whether they understand a task without English explanation. Initial independent target: at least 80% correct across a minimum of five unassisted recall prompts per relevant skill pool, with repeat option and no penalty. Do not require all 10 numbers to be mastered on Day 3. Completion and mastery are separate; allow a lesson to be marked practiced with weak concepts queued for review. Never unlock a timed variant purely because a lesson completed.

A writable character is traced once as its word is met, then written from memory in the lesson's last step ([ADR 0022](adr/0022-trace-words-as-they-are-met.md)).

### 1.3 Textbook alignment

The order of words and patterns after Week 1 follows *Integrated Chinese* ([ADR 0019](adr/0019-textbook-alignment.md)). Use it for order and to check readings. Do not copy its dialogues, example sentences, exercises, pictures or recordings.

| AVMT | Book |
|---|---|
| Days 1–3, numbers 1–10 | Basics: numerals |
| Days 4–8, radicals | Basics: the 40 radicals |
| Day 11, tones | Basics: tones |
| Day 13, people and wishes | Lessons 1, 3 and 5 |
| Family pack | Lesson 2 |
| Days 9–12, objects, actions, colours, food | AVMT's own choice, with words from Lessons 2–5, 9 and 10 |

### 1.4 Phrase patterns

Twenty patterns, grouped by book lesson. Draft until the owner's language review. A pattern appears only after every word in it has been introduced. The exception is small words such as 是、不、吗、也、叫、这、谁、什么、有、没、在 and 哪儿: the pattern itself introduces them, through two contrasting scenes. Patterns use 哪儿 (owner decision 2026-12-22).

| Book lesson | Patterns |
|---|---|
| 1 | 我是…。 · 你是…吗？ · 我不是…。 · 我也是…。 · 我叫…。 |
| 2 | 这是…。 · 这是什么？ · 这是谁？ · 我有…。 · 我没有…。 · 我家有…口人。 |
| 2, 5 (quantities) | 一个… · 两杯… |
| 3 | 我喜欢…。 · 你喜欢…还是…？ |
| 5 | 我要…。 · 请给我…。 · 你喝什么？ · …在桌子上。 · …在哪儿？ |

The first pair, 我是…。 and 你是…吗？, is built as the pack 我是学生 (First phrases), with the answers 是。 and 不是。 ([ADR 0033](adr/0033-first-phrases.md)). The others wait until a beginner has tried it ([trial sheet](PHRASE_TRIAL.md)). A scene has no writing, except the question mark in the bubble of someone who asks.

不 and 一 change tone in speech: 不是 is bú shì and 一个 is yí gè. As in the book, pinyin shows the spoken tone for these two words, while two third tones keep their written marks (nǐ hǎo). The reviewer checks each clip.

### 1.5 Writing characters

Fifty characters, 1–10 strokes each. The 11 in Week 1 come first, then 上下山吃个本我你 in Week 2. Together the fifty use all 11 basic strokes in the book's chart; 我, 你 and 山 supply the ones Week 1 lacks. Stroke counts come from hanzi-writer-data 2.0.1.

| Group | Characters |
|---|---|
| Numbers | 一二三四五六七八九十 |
| Radicals from Week 1 | 人口日月木大小女子手心水火土田目门力工 |
| Places | 上下山左右 |
| People and patterns | 你好我是不爸妈家 |
| Everyday | 书茶吃个两本要有 |

In 2D, **Writing Practice → Guided tracing** offers all 50 characters in stroke-count order. These optional traces award no introductions, checkpoints or mastery. The 19 scheduled characters still use the existing trace and recall steps in both clients.

## 2. V1 minigames

Thirteen configurations, not thirteen unrelated engines ([ADR 0010](adr/0010-brain-training-activities.md), [ADR 0033](adr/0033-first-phrases.md)): Number Order reuses the memory grid, Radical Finder the selection generator and Head Count is a Number Rush mode. Implement reusable discovery, selection, memory, writing and placement patterns only when a second real consumer exists. No mandatory timer during discovery/guided learning. Initial benchmark variants 60–120 seconds; correctness first, speed only for familiar content. Audio replay always available in learning; assessment uses standardized replay policy. Each game must be playable without a demonstration, and after a wrong answer show the right one and let the learner go on ([ADR 0023](adr/0023-no-demos-and-no-forced-corrections.md)), keyboard/tap alternative in 2D as appropriate, and both-controller support in AR.

| ID / activity | Shared rule | 2D | AR | Initial difficulty / scoring |
|---|---|---|---|---|
| `object-discovery` | Inspect item; associate sound + written form; trace a writable character once ([ADR 0022](adr/0022-trace-words-as-they-are-met.md)) | Turn and zoom the object; trace on the pad | Select/inspect model; trace on the board | Untimed; introduction and assisted writing evidence only; no score |
| `sound-hunt` | Hear word, choose referent | Image tiles | Select 3D prop | 2→4→6 options; correct/attempts |
| `character-smash` | Audio or picture → matching Hanzi | Tap tile | Point/select target | 2→4→6 options; confusable distractors only when known |
| `number-rush` | Audio or quantity → written number | Tap number | Select number panel | 1–3, 1–5, 1–10; accuracy then speed |
| `stroke-master` | Follow or independently write target | Stylus canvas | Floating/desk plane brush | 1–4 strokes initially; order/direction/shape; assisted flag |
| `memory-chamber` | Memorize positions; hide; recall target location | Grid | Spatial arrangement in reach | 2×2 for 5s → 3×2; correct locations; separate memory benchmark |
| `tone-master` | Listen; select tone/contrast | Contour buttons | Floating contours | 2→4 options, then neutral/word context; quality-reviewed audio |
| `color-conflict` | Read a color word and pick its paint, or look at the paint and pick its word; a sign shows which ([ADR 0028](adr/0028-color-conflict.md)) | Colored tiles | Spatial tiles | Each rule alone, then with a conflict, then switching; following the other rule counts against the score but is no evidence about the word |
| `whats-missing` | Observe set; hide one; choose missing item/word | Image grid | Object set | 3→5→7 objects; recall accuracy |
| `mandarin-market` | Fulfill spoken quantity/item order | Tap into basket (dragging later) | Ray press into basket (grabbing later) | One item, then multiple; item/quantity correctness, not physics |
| `number-order` | Numerals flash in a grid, then hide; tap their places from smallest to largest | Grid | Spatial grid in reach | 3 → 5 → 7 known numerals; order accuracy; memory performance separate from numeral reading ([ADR 0010](adr/0010-brain-training-activities.md), [ADR 0012](adr/0012-memory-grid.md)) |
| `radical-finder` | Choose the characters that contain an introduced radical (or its variant form) | Character tiles | Spatial tiles | 1 of 4 → 2 of 6; look-alike components only at higher levels; evidence on the radical only ([ADR 0010](adr/0010-brain-training-activities.md)) |
| `quick-reply` | Hear a question put to a person; choose that person's answer ([ADR 0033](adr/0033-first-phrases.md)) | Person and two answers | Person and two answers | 是。 or 不是。, equally often; listening evidence for the question only |

`number-rush` also has a **Head Count** mode: people or things go in and out of a house, then the learner chooses how many are inside. It starts untimed with 1–5, and uses measure words (三个人) after Day 12.

### 2.1 Eligibility and evidence rules

- A question has stable prompt concept, target skill, correct answer(s) and distractors; no duplicate option IDs or ambiguous visuals. Randomize order with seed, avoid position biases, keep all options understandable. If content pool cannot meet requirements, reduce option count or skip activity, never pull unknown distractors without teaching them. **Exception: Radical Finder** ([ADR 0010](adr/0010-brain-training-activities.md)). It may show characters that have not been introduced, as shapes that carry (or lack) an introduced radical. They come from a reviewed list of common simplified characters, are never asked for meaning or sound, and receive no evidence.
- Independent correct response updates the explicitly tested skill. Object Discovery unlocks introduction, not mastery. Spatial memory and conflict accuracy may measure game performance rather than vocabulary knowledge; only emit language evidence for actual language-dependent trials.
- Market evidence distinguishes item identification from quantity/measure-word comprehension. In a multi-part order, do not mark all concepts correct if only one succeeds. A visual hint, pinyin hint or answer reveal marks evidence assisted, and evidence records which hint kinds were used; repeat prompted attempts are not independent first attempts. Revealing pinyin is free in discovery, demonstrations and after a question is resolved. A sound prompt that cannot play shows its pinyin instead, and that answer is assisted.
- User may pause, replay, retry or skip. Skips/technical cancellations are distinct from wrong answers. Timing begins only when prompt becomes actionable (after audio where appropriate), excludes pause/background and uses a monotonic clock. No time bonuses for novice learning.
- For assessment, record fixed protocol version, seed, mode, input type, content cohort and difficulty. Compare like with like; AR vs 2D and pen vs controller are not equivalent reaction-time or handwriting benchmarks.

### 2.2 Tone Master order

Order from [ADR 0019](adr/0019-textbook-alignment.md). Each level uses words the learner already knows, and AVMT's own clips. Levels 1–4 are built (Days 10, 11 and 13, reviewed on Day 14, [ADR 0025](adr/0025-tone-master.md)); 5 and 6 are not.

1. Two tones apart: high and level against falling, then rising against low.
2. All four tones, starting from words with the same vowel (猫 茶 马 大).
3. Neutral tone in known words (椅子, 桌子).
4. Tone pairs in known two-syllable words (苹果, 香蕉).
5. Third-tone sandhi (你好 spoken ní hǎo).
6. Sound pairs that beginners confuse: b/p, d/t, j/q, zh/z, sh/s/x, an/ang.

## 3. Learning progress and daily scheduling

### 3.1 Skill mastery

Per `(conceptId, skill)` store `introducedAt`, stage 0–5, `lastReviewedAt`, `dueAt`, `intervalIndex`, `independentCorrectStreak`, `lastOutcome` and evidence counts. Stages: 0 unknown, 1 introduced, 2 guided/familiar, 3 independently recognized, 4 retained, 5 maintained/contextually applied. Stage 5 does not mean fluency. Proposed deterministic V1 rules:

- Introduction sets stage 1 and due now; guided success sets at most stage 2 and schedules same-session practice. Do not promote independent mastery through repeated assisted answers.
- A concept/skill can reach stage 3 after two independent correct trials; schedule next-day review. Subsequent successful due reviews advance interval index across 1, 3, 7, 14, 30 days, each interval measured from current successful review. Stage 4 requires success on a later day; stage 5 requires at least two later-day successes including a ≥7-day interval plus a relevant contextual trial where supported (otherwise label retained, not context-mastered).
- Incorrect independent answer resets streak, reduces stage at most one but not below introduced, resets interval to 1 day and queues an optional same-session correction after at least two other prompts. Assisted/abandoned attempts do not advance the interval. Early practice may reinforce familiarity but does not repeatedly advance future review intervals.
- Dates calculated via injected clock; due timestamps UTC, daily streak by chosen local calendar date (persist date/time zone at session completion). No penalty for missing days. Never update unrelated skills. Rebuild derived state from deduplicated evidence history in chronological order if importing a backup.

These rules are heuristics to tune with playtesting. Keep a versioned scheduler and tests for early practice, missed days, same-day repeats, clock changes and imported attempts.

### 3.2 Daily training generator

Quick 5 min: ~1 min review, 1 writing, 1 listening, 1 rotating challenge, 1 recall. Full 15 min: ~3 review, 3 writing, 3 listening/tones, 4 rotating challenge, 2 recall. Durations are targets, not forced timeouts for novices; finish the active prompt, allow early exit and do not insert unavailable activity types.

Select known, skill-eligible content with deterministic seed (profile + date + mode + generator version), avoid duplicating question IDs in a session. Target allocation: 40% due reviews, 25% weak/recent mistakes, 20% newly introduced, 15% maintenance. Buckets mutually exclusive by priority (due > weak > recent > maintenance); fill missing quota from remaining eligible content. Do not over-practice to hit exact percentages. Prioritize weak skill dimensions and variety, cap consecutive same-concept questions, then select activity types compatible with mode/capabilities and content. If no eligible writing/tones, reallocate. New words come via Foundations/discovery packs, never a surprise test. Persist generated plan and checkpoint each completed question; daily completion counts once per local day if a planned session or Foundations lesson is finished, separately from partial practice totals.

### 3.3 Assessment and progress

Separate three indicators: introduced/retained concept skills, game performance, consistency. Display counts and stage distributions, not pseudo-precise fluency percentages. Weekly benchmark uses stable difficulty and known fixed cohort; first eligible benchmark sets baseline. New cohort/protocol starts a new comparison series. Minimum 10 valid trials for timed score (provisional). Report accuracy and median correct response time; for leaderboard/personal best, use correct answers as primary sort and median time as tie-breaker. Memory reports correct positions at comparable grid/duration. Writing reports independent completed characters and order accuracy, separate by input mode. No universal cognitive score required; if a composite is later used, label it game-specific and publish calculation. Display no clinical brain age. Practice history is local and no microphone recording is required.

## 4. Content contracts and production pipeline

Use versioned, stable IDs independent of English display text, file paths and platform. Author in JSON (or validated TypeScript records if preferred by the starter), compile into immutable packs. Separate lexical entry, character, stroke and contextual phrase. Vocabulary can reference characters not in the writable bank; those references must resolve to character metadata without requiring stroke assets unless writing is enabled. Developer-only English glosses may exist in source, but strip them from exercise view models. Use licensed assets, document provenance, avoid any runtime AI requirement.

```ts
interface AssetRef { id: string; path: string; sha256: string; licenseId: string }
interface VocabularyItem {
  id: string; hanzi: string; pinyin: string; category: string;
  characterIds: string[]; audioId: string;
  imageId?: string; cardId?: string; modelId?: string; demonstrationId?: string;
  skills: Skill[]; tags: string[];
}
interface CharacterItem {
  id: string; hanzi: string; pinyin: string[];
  strokeCount?: number; strokeAssetId?: string; audioId?: string;
  writingEnabled: boolean; componentIds?: string[];
}
interface PhraseItem {
  id: string; hanzi: string; audioId: string;
  prerequisiteConceptIds: string[]; sceneId: string;
  targetConceptIds: string[];
}
interface ConceptSkillRef { conceptId: string; skill: Skill }
interface LessonStep {
  id: string; activityId: string; purpose: Purpose;
  introduces: ConceptSkillRef[]; practices: ConceptSkillRef[];
  durationTargetSeconds: number; variant: string;
}
interface Lesson {
  id: string; version: number; titleZh: string;
  prerequisiteLessonIds: string[]; steps: LessonStep[];
}
interface ContentPack {
  id: string; version: string; schemaVersion: number;
  lessons: string[]; assetIds: string[]; dependencies: string[];
  modes: Mode[]; bytes: number;
}
```

Implemented contracts: `src/content/schema.ts`; deviations from this sketch are listed in [ADR 0006](adr/0006-m2-content-sources.md).

Example vocabulary record (illustrative IDs; validator must require actual catalog entries):

```json
{
  "id": "vocab.apple",
  "hanzi": "苹果",
  "pinyin": "píngguǒ",
  "category": "food",
  "characterIds": ["char.苹", "char.果"],
  "audioId": "audio.apple",
  "cardId": "image.card.apple",
  "modelId": "model.apple",
  "skills": ["listening", "reading", "visual-recall"],
  "tags": ["countable", "physical-object"]
}
```

### 4.1 Content generation tooling

| Command (proposed) | Behavior |
|---|---|
| `npm run content:validate` | Validate schemas, IDs, references, prerequisites, lesson ordering, allowed modes and asset availability; fail build on missing required data |
| `npm run content:audio` | Implemented ([ADR 0008](adr/0008-week-1-and-audio-script.md)): generate missing/changed speech clips with Polly from the local AWS credential chain, request hash, bounded concurrency; `--dry-run`, `--day N`, `--id`, `--force`, `--reuse` (dtp-manny clips with identical text and voice) |
| `npm run content:objects` | Generate the original GLB and matching 256 px transparent PNG for every object with Python 3 and Blender 4.x on PATH. Append `-- cat dog` to rebuild selected keys ([ADR 0015](adr/0015-original-vocabulary-objects.md)). |
| `npm run content:images -- --from <dtp-manny>` | Implemented ([ADR 0008](adr/0008-week-1-and-audio-script.md)): import the owner's dtp-manny card pictures for concepts with an `imageId`, as 320 px WebP with provenance in `image-manifest.json`; numbers excluded |
| `npm run content:strokes` | Implemented ([ADR 0011](adr/0011-m3-start-and-stroke-data.md)): fetch the pinned hanzi-writer-data 2.0.1 tarball (`npm pack`, integrity checked) or `--from <dir>`, convert medians to the unit square (y down), keep outlines, check stroke counts against the catalog, write `public/assets/strokes/<code point>.json` with the Arphic PL modification notice, the unaltered `ARPHICPL.TXT` and `stroke-manifest.json`; `--dry-run` |
| `npm run content:build` | Implemented ([ADR 0018](adr/0018-content-packs.md)): after `npm run build`, write a versioned manifest and a shared and an AR pack per lesson to `dist/content/`, with hashes, sizes and licences; `-- --release` refuses draft or missing content, `-- --out <dir>` changes the folder |
| `npm run content:report` | Report item/character/pattern counts, coverage by skill/mode, missing review and license status |

Audio: Amazon Polly `cmn-CN`, Zhiyu neural when available in selected region, configurable engine [R10]. Generate complete words and contextual sentences separately; use vetted SSML only as needed. Keep generation in Node script, AWS credentials outside source/client, never expose an AWS secret in static app. Request hash includes text, SSML, engine, voice, language and format. Retry transient failures with bounded backoff; write temp file then atomically rename. Do not re-synthesize unchanged files. For tones, polyphonic characters, natural pronunciation and context-sensitive readings, a fluent speaker reviews every launch-critical sample; replace incorrect synthetic clips with reviewed alternatives or recordings. Keep consistent loudness, trim excess silence without clipping phonemes. Runtime voice channel permits one prompt at a time, replay restarts prompt; effects may overlap within a cap. Initialize audio from user gesture; handle interruptions and offline missing assets without penalizing answer.

Strokes: evaluate Hanzi Writer Data / Make Me a Hanzi as a candidate, pin version and verify its data license separately from animation library [R11]. Keep required notices and redistribution obligations. Normalize median coordinates including original y-axis orientation and preserve stroke order. Store outlines for animation/tracing and medians for evaluation. Review samples against standard simplified forms. Reuse existing flashcard audio/stroke data only after verifying IDs, rights, pronunciation and coordinate conventions.

**Authoring a vocabulary object**

1. Give the vocabulary entry a unique key and `visual: true`. This creates `model.<key>` and `image.card.<key>`. Keep `imageId` for an imported picture when one exists.
2. Add the shape in `scripts/objects/models.py` or `forms.py`, use the shared `ink.json` palette and register the view in `build.py` under `CAMERAS`. Pick an angle that makes the word recognizable without a label.
3. Run `npm run content:objects -- tea` with the relevant key. The script exports the GLB, reopens it in Blender and renders the card. Inspect the PNG at lesson size and the reverse view in `artifacts/objects/<key>/`. The local `source.blend` is also there. Edit the recipe to make changes survive regeneration.
4. Commit the recipes, `public/assets/models/<key>.glb`, `public/assets/cards/<key>.png` and `src/content/data/object-manifest.json` together. The manifest records angles, triangles and both SHA-256 hashes. Run `npm run check` to catch missing files and mismatched hashes. Keep both records draft until reviewed.

**Adopting a study.** For an object already in `art/vocabulary/`, run `python3 scripts/objects/adopt.py <key>` (no Blender needed), then set `object: true` on the vocabulary entry with that key. Run it again without keys after rebuilding studies. Compare the new card with the other pictures in its lesson, and mark look-alikes as confusable.

**Authoring a demonstration** ([ADR 0017](adr/0017-demonstrations.md)). Use one when no picture can show the meaning. Write `public/assets/demos/<key>.json` in the format of `src/content/demonstration.ts`, and add its ID to `AUTHORED_DEMONSTRATIONS` in `src/content/data/assets.ts`. Use no text, and make the last frame show the meaning by itself.

Store source attribution/license, author and source URL for each external asset. No externally hosted required resources at runtime. Each vocabulary concept needs at least one unambiguous visual/demonstration and approved audio. AR may use image cards when a model adds no benefit, provided the exercise remains understandable. Asset budgets: shared audio compressed mono where suitable; typical model texture ≤512–1024 px, no dynamic shadows initially. Validate audio, images and models in both modes.

### 4.2 Authoring and language QA gates

- Every assessed concept/skill must be introduced by a reachable prior step (or current guided step); validate dependency graph and reject cycles. Include mode-specific coverage and alternatives for all required lesson steps.
- Every scored activity has eligible distractors, distinct correct option, valid approved prompt audio and visual assets. Review ambiguous referents (e.g., cup vs water), quantity/measure words, sentence order, tone sandhi and script consistency.
- Every writable character has stroke count/order/path consistency and reviewed glyph. Preserve license notices for fonts and stroke assets.
- All required navigation labels contain Mandarin and English; no developer gloss rendered in learning views. UI tests check known exercise text rather than banning all Latin characters (pinyin is permitted once the learner reveals it, or as the missing-audio fallback).
- Maintain content review status (`draft`, `reviewed`, `approved`) and reviewer/date metadata; production build includes approved items only. Report any shortages against the release library targets, do not silently pad with invalid content.

## 5. Technical references

References retained from the previous V1 specification (dated 2026-12-01). Verify the installed SDK version, feature support and licensing before implementation. These links are candidate technical references, not evidence that AVMT has been implemented or tested.

- [R10] Amazon Polly available voices: https://docs.aws.amazon.com/polly/latest/dg/available-voices.html
- [R11] Hanzi Writer and data repository (candidate; review separate licenses): https://github.com/chanind/hanzi-writer and https://github.com/chanind/hanzi-writer-data
