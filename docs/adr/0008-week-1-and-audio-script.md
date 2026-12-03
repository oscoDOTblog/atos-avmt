# ADR 0008 — Week 1 from the dtp-manny cards: audio, pictures and lessons

- **Status:** Accepted (owner requests 2026-12-03); all content is draft until the owner reviews it
- **Milestone:** M2 (audio and picture pipeline); Days 4–7 are M5 content authored early at the owner's request

## Context

The owner's Android flashcard app, dtp-manny (commit 824ed93, read-only), has a V1 set of 53 cards:
- 40 radicals, several shown with a variant form (e.g. `人（亻）`);
- the numbers 一–十;
- 狗, 猫 and 鸟.

Every card has Mandarin audio and a picture:
- **Audio.** Amazon Polly Zhiyu, neural, `cmn-CN`, 24 kHz mono MP3, made by the Python generator in `tools/tts/`. All 53 clips and a provenance manifest are committed. Manny's own validator reports none missing, broken or stale.
- **Pictures.** Retro pixel art, 640 × 640 PNG, made by the owner with an AI image tool. The prompts are in `artwork/`.

The owner asked for three things:
- port the generator to AVMT;
- build the Week 1 material from all of the original dtp-manny characters;
- import the pictures for the 2D client.

## Decisions

### Audio: `npm run content:audio`

1. **The script.** `scripts/content-audio.ts` (logic in `scripts/audio/polly-audio.ts`) is a Node port of the dtp-manny generator, as ADR 0006 asked for.
   - **Source.** It reads the catalog's audio assets and sends only the Mandarin text, never pinyin or English. A concept's `spokenText` replaces the radical where Polly needs the full form: 饣 → 食 and 钅 → 金.
   - **Output.** Clips go to `public/assets/audio/zh/<key>.mp3`. Provenance goes to `src/content/data/audio-manifest.json`: text, voice settings, sample rate, request hash, file SHA-256 and size.
   - **Status.** An audio asset is present only while the manifest records a clip for its current text.
   - **Skips and regeneration.**
     - An unchanged clip is skipped.
     - A clip is regenerated when its text or voice settings change, or when its file is missing or altered.
     - A file with no manifest entry is not overwritten without `--force`.
   - **Writes.** Each clip is checked to be an MP3 at the requested rate. Files are written atomically.
   - **Requests.** At most 3 requests run at once; the AWS SDK retries throttling.
   - **Options.**
     - `--dry-run` writes nothing.
     - `--day N` and `--id a,b` select clips.
     - `--voice`, `--engine`, `--language` and `--region` (or `POLLY_*`) change the voice settings.
2. **Credentials.** `@aws-sdk/client-polly` 3.1169.0 is an exact dev dependency, imported only when a clip must be synthesized. Tests, dry runs and CI never touch AWS. Credentials come from the standard AWS chain on the owner's machine and never enter the repository or the client.
3. **Reusing dtp-manny clips.** `--reuse <manifest> --reuse-root <dir> --reuse-label <label> [--reuse-only]` copies a clip only when all of these hold:
   - the text is identical;
   - the voice, engine, language and format are identical;
   - the file is an MP3 at the same rate.

   **Reused (42):**
   - the numbers 一–十 (10);
   - 猫, 狗 and 鸟;
   - 29 single-character radicals: 力 又 口 囗 土 夕 大 女 子 寸 小 工 幺 弓 戈 日 月 木 田 目 耳 言 贝 走 足 门 隹 雨 马.

   **Not reused.** Manny's clips for these say the variant too (`人（亻）` is read verbatim), or AVMT speaks a different text:
   - 人 手 心 火 刀 水 衣 糸 示;
   - 饣 and 钅.

   **Need Polly (17):** the Days 1–3 words 你好 苹果 水 书 茶 香蕉 椅子, plus 人 手 心 火 刀 衣 糸 示 食 金. No Polly request has been made.
4. **Draft clips play.** A present clip is played instead of the browser placeholder voice, although it is still draft. Release validation still rejects unapproved clips.

### Pictures: `npm run content:images`

5. **The importer.** `scripts/content-images.ts --from <dtp-manny>` matches each AVMT concept with an `imageId` to the Manny card with the same Hanzi, ignoring bracketed variant forms. It reads the card's drawable from Manny's `FlashcardFace.kt` mapping; 人 uses `flashcard_person_retro.png`.
   - **Conversion.** Each PNG becomes a 320 px WebP (quality 0.85) in the preinstalled Playwright Chromium, as `generate-icons` already does. That shrinks 43 pictures from about 18 MB to 355 KB.
   - **Provenance.** `src/content/data/image-manifest.json` records origin, source path and hash, output hash and size. A picture whose source is unchanged is skipped.
   - **Licence.** Image assets use the provider `dtp-manny` and the licence `Owner-generated`: the owner's own artwork, made with an AI image tool. The validator accepts only that licence for that provider.
6. **What gets pictures.** All 40 radical concepts, 鸟, and the existing 猫, 狗 and 水 have imported pictures. Their emoji stand-ins are gone.
   - **Number cards are not imported.** They show 1–10 apples, which could be confused with 苹果 on Day 1; AVMT keeps its generated dots (owner decision).
   - **Models.** Days 1–3 objects keep their planned Poly Pizza models; a model, once present, does not remove the picture.
   - **Both clients.** 2D already showed `concept.image`. AR picture cards now draw the same picture on the card canvas, loaded once per page and repainted when ready (`card-art.ts`).
7. **Variant forms.** Characters record Manny's variant forms:
   - 人亻, 刀刂, 心忄, 手扌, 水氵 and 火灬;
   - 示礻, 糸纟 and 衣衤;
   - 饣 with 食.

   Object Discovery shows them next to the character in 2D and on the written card in AR. Scored activities do not show them.

### Week 1 lessons

8. **All dtp-manny cards in Week 1.** Days 1–3 are unchanged; they already cover the numbers, 猫, 狗, 水 and the 子 of 椅子. Days 4–7 introduce the other 39 radicals and 鸟: ten new items a day, in two discovery chunks of five, each followed by a Sound Hunt.

   | Day | Chunk A | Chunk B | Writing |
   |---|---|---|---|
   | 4 人和手 | 人 口 手 目 耳 | 女 子 心 足 力 | 人 口 |
   | 5 日月 | 日 月 火 木 雨 | 土 田 夕 马 鸟 | 日 月 木 |
   | 6 门和刀 | 门 刀 弓 戈 衣 | 贝 钅 糸 饣 隹 | review |
   | 7 大和小 | 走 言 工 又 示 | 大 小 幺 寸 囗 | 大 小 |

   - **Step order.** Each day opens with a review of the previous day and ends with Character Smash over all ten. That makes six M2 steps per lesson, which fits the AR step list.
   - **Review day (amended 2026-12-03, owner request).** Day 8 (第一周复习) is a review-only day for the whole week; see decision 11. The earlier draft of this decision had no review-only day and opened Day 8 with a short review before the food pack.
   - **Earlier plan.** The previous draft of this ADR chose a 13-character subset. The owner replaced it with the full set.
9. **Confusable concepts.** Several Manny pictures or sounds could be taken for each other. They are authored as `confusableWith`, and the shared generator never offers them as each other's options, in either direction. The option count shrinks instead. This is a core rule, so 2D and AR stay identical for the same seed.

   | Kind | Groups |
   |---|---|
   | Look alike | 手/又/力, 日/夕, 鸟/隹, 足/走, 人/女/子/工/言, 口/言/囗, 土/田, 刀/戈, 贝/钅/示, 糸/衣, 水/雨 |
   | Big-and-small pictures | 大/小/幺/寸 |
   | Same sound | 木/目 (mù), 弓/工 (gōng) |

   A unit test generates every Week 1 step with five seeds and checks that no question ever offers a confusable option. The validator rejects unknown confusable IDs.
10. **Review notes.** These are on the records for the owner. Many radicals are taught as characters rather than everyday words:
    - 口, 日, 月, 目 and 耳 (everyday words 嘴, 太阳, 月亮, 眼睛, 耳朵);
    - 木 (树), 女 (女人), 子 (孩子) and 足 (脚);
    - literary or radical-only forms: 夕, 言, 戈, 隹, 幺 and 囗.

    Pictures and clips to check:
    - 小's picture is dominated by a large flowerpot.
    - 大 needs its pebble-and-boulder contrast to read.
    - Check how Polly reads 囗 (wéi) and 糸 (mì).

### Week 1 review day (amendment, 2026-12-03)

11. **Day 8 reviews the whole week and introduces nothing.** The owner asked for a review day covering everything learned in Week 1. Every Week 1 concept is asked exactly once. The shared generator asks each target once before repeating, so each step's question count equals its target count.

    | Step | Activity | Asks |
    |---|---|---|
    | d8-objects | Sound Hunt | the 8 Days 1–2 objects |
    | d8-numbers | Number Rush | 一–十 |
    | d8-hunt-a | Sound Hunt | Day 4 chunk A, Day 5 chunk B |
    | d8-smash-a | Character Smash | 你好, Day 4 chunk B, Day 5 chunk A |
    | d8-hunt-b | Sound Hunt | Day 6 chunk A, Day 7 chunk B |
    | d8-smash-b | Character Smash | Day 6 chunk B, Day 7 chunk A |
    | d8-write | Stroke Master (M3) | the 11 writable characters |

    - **Skills.** Days 4–7 chunks alternate between hearing and reading, so both skills are reviewed across every day while each concept is asked once.
    - **Options.** Options come from everything introduced so far, with the confusable rule still applied.
    - **Size.** 59 questions, about 12 minutes without writing. The six scored steps fit the AR step list. Each step can be played on its own.
    - **Later plan.** This makes Day 8 the first of V1's two review checkpoints (with Day 14), keeping 14 Foundations lessons. The food pack (米饭、面包、牛奶、鸡蛋、橙子) moves from Day 8 to Day 12, where the market orders use it with the measure words. Days 9–14 are not authored yet.

## Consequences

- The M2 gate is unchanged. Days 4–7 do not complete M5, and nothing here is reviewed.
- Ten new items a day is within the 3–5 chunk rule, but heavy for absolute beginners; the planned novice playtests (M3) should check it.
- The repository gains 42 MP3s (about 150 KB) and 43 WebP pictures (355 KB) under `public/assets/`. They are served with the app and are not precached.
- The font subset grows to 628 code points, for the radicals and variant forms.
- CONTENT_GUIDE §1.1 changes accordingly:
  - Colours and tone contrasts move to Day 11.
  - 大 and 小 are already in Week 1, so Day 9 keeps 山 with positions.
  - Character components are taught in Week 1 as Manny teaches them.
