# AVMT — 3D Model Candidates & Asset Checklist

See the [character and scene drafts](art/character-sets/README.md) for the family pack, classroom, actions and writing bank. These illustrations are for review only.

Working reference of objects and props in AVMT that need or can use 3D models (`.glb` or procedural IWSDK scene assets).

> **Source of truth:** Authored asset records live in [src/content/data/vocabulary.ts](../src/content/data/vocabulary.ts) and [src/content/data/assets.ts](../src/content/data/assets.ts). Curriculum scope and rules live in [CONTENT_GUIDE.md](CONTENT_GUIDE.md) and [V1_IMPLEMENTATION.md](V1_IMPLEMENTATION.md) (release target: ~30 reusable object models/illustrations). This document summarizes what exists and what can be modeled without changing milestone scope.

**Status as of 2026-12-22.** All models are AVMT originals ([ADR 0015](adr/0015-original-vocabulary-objects.md)) and still draft until reviewed.

- `[x]` used in lessons: `public/assets/models/<key>.glb` with a matching card (30 objects and 21 people and scenes).
- `[~]` built as a study in [art/vocabulary](../art/vocabulary/README.md), waiting for a lesson that uses the word (8 models).
- `[ ]` not built.

---

## 1. Priority 1 — First Lesson Models (8 items, M2 gate) — built, review pending

These 8 concepts from Days 1–2 have a model and a card rendered from it. If the card cannot load, the 2D fallback below shows instead.

| Status | Model ID | Hanzi (Pinyin) | Gloss | Day | Expected Path (`public/`) | Fallback | Design / Disambiguation Notes |
|---|---|---|---|---|---|---|---|
| [x] | `model.apple` | 苹果 (`píngguǒ`) | apple | 1 | `assets/models/apple.glb` | 🍎 emoji | Keep shape/color distinct from Day 12 橙子 (orange). |
| [x] | `model.water` | 水 (`shuǐ`) | water | 1 | `assets/models/water.glb` | `water.webp` | **Important:** Must read as water (e.g., stylized splash/droplets/pool), **not** as a cup or glass. Must stay distinct from 茶 (tea) and 雨 (rain). |
| [x] | `model.book` | 书 (`shū`) | book | 1 | `assets/models/book.glb` | 📖 emoji | Also reusable for Day 10 开/关 (open/close) and Day 12 本 (measure word). |
| [x] | `model.cat` | 猫 (`māo`) | cat | 2 | `assets/models/cat.glb` | `cat.webp` | Clear silhouette distinct from 狗 (dog). |
| [x] | `model.dog` | 狗 (`gǒu`) | dog | 2 | `assets/models/dog.glb` | `dog.webp` | Clear silhouette distinct from 猫 (cat). |
| [x] | `model.tea` | 茶 (`chá`) | tea | 2 | `assets/models/tea.glb` | 🍵 emoji | **Important:** Must be clearly distinguishable from 水 (water) in both 2D and AR (e.g., traditional teacup with green/amber tea + tea leaf or teapot). |
| [x] | `model.banana` | 香蕉 (`xiāngjiāo`) | banana | 2 | `assets/models/banana.glb` | 🍌 emoji | Distinct curved silhouette. |
| [x] | `model.chair` | 椅子 (`yǐzi`) | chair | 2 | `assets/models/chair.glb` | 🪑 emoji | Keep distinct from Day 9 桌子 (table). |

---

## 2. Priority 2 — Days 9–12 Concrete Objects (7 core + 2 measure-word props)

All nine are used in Week 2 ([ADR 0024](adr/0024-week-2-lessons.md)), and later in Mandarin Market. The people and scenes of Days 9–13 (上下, the eight actions, 个本两, people and wishes) come from `art/characters/` in pull request #6. 左 and 右 use its cards only, because turning the model would swap them.

| Status | Suggested Key | Hanzi (Pinyin) | Gloss | Day | Used In / Design Notes |
|---|---|---|---|---|---|
| [x] | `table` | 桌子 (`zhuōzi`) | table / desk | 9 | Physical object + spatial contrasts (`…在桌子上`, 上/下/左/右). Distinct from 椅子 (chair). |
| [x] | `mountain` | 山 (`shān`) | mountain | 9 | Stylized multi-peak mountain prop. |
| [x] | `rice` | 米饭 (`mǐfàn`) | cooked rice | 12 | Bowl mounded with white rice; used in Mandarin Market. |
| [x] | `bread` | 面包 (`miànbāo`) | bread | 12 | Loaf or slice of bread; used in Mandarin Market. |
| [x] | `milk` | 牛奶 (`niúnǎi`) | milk | 12 | Milk carton or white bottle; clearly distinct from 水 (water) and 茶 (tea). |
| [x] | `egg` | 鸡蛋 (`jīdàn`) | egg | 12 | Single egg or small nest/carton; distinct silhouette. |
| [x] | `orange` | 橙子 (`chéngzi`) | orange | 12 | Textured orange citrus; distinct in color and silhouette from 苹果 (apple). |
| [x] | `cup` *(optional)* | 杯 (`bēi`) | cup / glass | 12 | Measure-word prop for `两杯…` in Mandarin Market (distinct from 水/茶 alone). |
| [x] | `bottle` *(optional)* | 瓶 (`píng`) | bottle | 12 | Measure-word prop for `一瓶…` in Mandarin Market. |

---

## 3. Optional — Week 1 `dtp-manny` Concrete Objects & Nature (Days 4–7)

Thirteen Day 5–6 words now use 3D models, with their imported picture as the fallback. The other Days 4–7 words use imported 2D pixel-art cards (`imageId` in [vocabulary.ts](../src/content/data/vocabulary.ts), [ADR 0008](adr/0008-week-1-and-audio-script.md)) and have no model. Per [CONTENT_GUIDE.md §4.1](CONTENT_GUIDE.md#41-content-generation-tooling), AR may keep image cards where a 3D model adds no benefit, or we can promote more concrete objects to 3D models.

### 3.1 Strong 3D Prop Candidates (20 items, 13 built)

| Status | Concept Key | Hanzi (Pinyin) | Gloss | Day | Category | Confusable / Design Notes |
|---|---|---|---|---|---|---|
| [x] | `sun` | 日 (`rì`) | sun | 5 | nature | Distinct from 夕 (sunset). |
| [x] | `moon` | 月 (`yuè`) | moon | 5 | nature | Crescent moon reads cleanly in 3D. Marked confusable with 香蕉 (both yellow crescents). |
| [x] | `fire` | 火 (`huǒ`) | fire | 5 | nature | Stylized campfire / flame cluster. |
| [x] | `tree` | 木 (`mù`) | wood / logs | 5 | nature | Shows cut wood; homophone of 目 (`mù`). |
| [x] | `rain` | 雨 (`yǔ`) | rain | 5 | nature | Cloud + falling drops; must stay distinct from 水 (water). |
| [ ] | `earth` | 土 (`tǔ`) | earth / soil | 5 | nature | Soil mound / clod; distinct from 田 (field). |
| [ ] | `field` | 田 (`tián`) | field | 5 | nature | Divided 2×2 farm plot tile; distinct from 土 (earth). |
| [ ] | `sunset` | 夕 (`xī`) | sunset | 5 | nature | Half-sun setting behind horizon ridge; distinct from 日 (sun). |
| [x] | `horse` | 马 (`mǎ`) | horse | 5 | animal | Full animal silhouette. |
| [x] | `bird` | 鸟 (`niǎo`) | bird | 5 | animal | Long-tailed songbird; distinct from 隹 (short-tailed bird). |
| [x] | `door` | 门 (`mén`) | door | 6 | object | Framed double or single door; also reusable for Day 10 开/关. |
| [x] | `knife` | 刀 (`dāo`) | knife | 6 | object | Kitchen or utility knife; distinct from 戈 (dagger-axe). |
| [x] | `bow` | 弓 (`gōng`) | bow | 6 | object | Curved wooden bow with string. |
| [ ] | `dagger-axe` | 戈 (`gē`) | dagger-axe | 6 | object | Historical Chinese halberd/ge; distinct from 刀 (knife). |
| [x] | `clothing` | 衣 (`yī`) | clothing | 6 | object | Shirt/robe garment; distinct from 糸 (silk). |
| [x] | `shell` | 贝 (`bèi`) | cowrie shell | 6 | object | Cowrie seashell; distinct from 钅 (gold) and 示 (show). |
| [ ] | `gold` | 钅 (`jīn`) | gold / metal | 6 | object | Gold bar / yuanbao ingot; distinct from 贝 (shell) and 示 (show). |
| [x] | `silk` | 糸 (`mì`) | fine silk | 6 | object | Spool / twisted skein of silk thread; distinct from 衣 (clothing). |
| [ ] | `eat` | 饣 (`shí`) | eat / food | 6 | food | Covered food bowl / rice dish (radical form of 食). |
| [ ] | `short-tailed-bird` | 隹 (`zhuī`) | short-tailed bird | 6 | animal | Plump short-tailed bird (e.g., sparrow/quail); distinct from 鸟. |

### 3.2 Stylized Character / Body Part Candidates (9 items, Day 4)

Viable as simplified low-poly sculptures if desired, though 2D cards already cover them:

- **People (3):** `person` 人, `woman` 女, `child` 子 *(keep silhouettes clearly distinct from one another)*
- **Body parts (6):** `mouth` 口, `hand` 手, `eye` 目, `ear` 耳, `heart` 心, `foot` 足 *(keep 手 distinct from 又; 足 distinct from 走)*

### 3.3 Better Kept as 2D Cards or Multi-Object Vignettes (11 items, Days 4 & 7)

Abstract, relational, or radical-only concepts where a single standalone 3D prop is ambiguous:
- `power` 力, `walk` 走, `speech` 言, `work` 工, `right-hand` 又, `show` 示, `big` 大 *(needs large-vs-small contrast)*, `small` 小 *(needs contrast)*, `tiny` 幺, `inch` 寸 *(ruler span)*, `enclosure` 囗.

*(Note: Numbers 一–十 use generated counted dots and should **not** use countable object models like apples to avoid confusion with 苹果; see [ADR 0008 §6](adr/0008-week-1-and-audio-script.md).)*

---

## 4. AR Activity & Workstation Scene Props (Non-Vocabulary)

3D props needed by specific minigames, demonstrations, or the AR workstation itself ([CONTENT_GUIDE.md §2](CONTENT_GUIDE.md#2-v1-minigames), [ADR 0010](adr/0010-brain-training-activities.md), [main.iwsdk.scene.json](../public/scenes/main.iwsdk.scene.json)):

| Status | Prop | Where Used | Milestone | Notes |
|---|---|---|---|---|
| [ ] | **Market serving tray** | `mandarin-market` (AR) | M5 | Grab-and-place drop zone where the learner places ordered items. Not needed while things are put in by ray press (ADR 0027). |
| [~] | **Market basket / counter accent** *(optional)* | `mandarin-market` (AR) | M5 | Visual framing for the order zone (no rigid-body physics). `basket` is built as a study. |
| [ ] | **House (`房子`)** | `number-rush` Head Count mode | M5 | Simple open-door house that figures/objects enter and exit (`ADR 0010`). |
| [ ] | **Counting figure / token** | `number-rush` Head Count mode | M5 | Simple neutral figure (or reuses `person` / animal models) for counting in/out. |
| [x] | **Greeting demo (`demo.hello`)** | Day 1 `你好` discovery | M2 | Built as a 2D vector scene, not a 3D prop: `public/assets/demos/hello.json` ([ADR 0017](adr/0017-demonstrations.md)). Owner and novice review pending. |
| [ ] | **Tutorial grab props** *(optional replacement)* | AR Controls Tutorial | M1 / polish | Currently use starter procedural `graphite-cube` and `graphite-gem` from [studio.scene-asset.ts](../src/scene-assets/studio.scene-asset.ts); can be swapped for AVMT-themed props (e.g., jade seal / carved wooden block). |
| [ ] | **Virtual calligraphy brush tip** *(optional)* | `stroke-master` (AR) | M3+ (post-Quest test) | Deferred until Quest testing ([ADR 0011 §14](adr/0011-m3-start-and-stroke-data.md)). |

Studies with no word planned in this list: `lantern` 灯笼, `dumpling` 饺子, `noodles` 面条, `peach` 桃子, `bowl` 碗, `chopsticks` 筷子, `teapot` 茶壶.

---

## 5. Technical & Content Requirements for AVMT 3D Models

When creating or sourcing models, follow the constraints enforced by [validate.ts](../src/content/validate.ts), [CONTENT_GUIDE.md](CONTENT_GUIDE.md), and [TESTING.md](TESTING.md):

1. **Format & location:** Binary glTF (`.glb`) at `public/assets/models/<key>.glb` for catalog `model` assets (or parentless procedural `Object3D` prototypes in `src/scene-assets/*.scene-asset.ts` registered via `defineAssets()` in [src/assets.ts](../src/assets.ts) for workstation/scene props).
2. **Licensing & provenance:**
   - Vocabulary objects are original, per [ADR 0015](adr/0015-original-vocabulary-objects.md): `provider: 'avmt'` with `licenseId: 'AVMT-original'`.
   - Any external model: `CC0-1.0`, `CC-BY-3.0`, or `CC-BY-4.0` only; record `source.url` and `source.author` (required for CC-BY) in `assets.ts`.
3. **Performance budgets (Quest 3, 72–90 Hz target):**
   - Textures ≤ 512–1024 px; avoid unnecessary material splits.
   - No real-time dynamic shadows (`shadows: false` in `main.iwsdk.scene.json`).
   - Keep active scene ≤ 100k visible triangles and ≤ 100 draw calls across all simultaneously visible props (e.g., up to 6–7 props in `sound-hunt`, `whats-missing`, or `mandarin-market`).
   - AR initial additional assets budget: ≤ 25 MB compressed.
4. **Scale & presentation:**
   - Meters, Y-up, front facing `+Z` (toward viewer), centered pivot near bottom/center so props fit cleanly on workstation spawn points (`LeftSpawnPoint`, `CenterSpawnPoint`, `RightSpawnPoint` in `main.iwsdk.scene.json`).
   - No embedded English text or labels on textures.
   - 2D and AR must show the same referent (either render 2D thumbnails from the `.glb` models or match silhouettes closely).
5. **Runtime status note:** 2D shows the live model wherever a picture stands alone, to turn by dragging, with the rendered card as its fallback ([ADR 0021](adr/0021-2d-object-viewer.md)). AR loads the matching `.glb` lazily for picture prompts and choices, and keeps memory grids and captioned pictures flat ([ADR 0015](adr/0015-original-vocabulary-objects.md)). This is checked in the emulator only; Quest checks are still open.
