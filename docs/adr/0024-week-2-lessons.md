# ADR 0024 — Week 2 from the activities already built

- **Status:** Proposed, 2026-12-22 (owner approved building Week 2). Merging the pull request accepts it.
- **Changes:** [CONTENT_GUIDE §1.1](../CONTENT_GUIDE.md#11-foundations-content-plan) Days 9–14.

## Decisions

1. **Thirty-eight words, no new activity.** Days 9–13 teach the planned words with the activities learners already know: meet the words, hear them, read them, remember them, write them. Day 14 is review only and asks each word once.
2. **Left for M5.** Tone contrasts and Colour Conflict on Day 11, Mandarin Market orders on Day 12 and the phrases of Day 13 need activities that do not exist yet. They join these days when built.
3. **Pictures.** Twenty-one people and scene models and the 左 and 右 cards are copied unchanged from the owner's draft pull request #6 (commit `5d3ba93`, `art/characters/`) by `scripts/objects/adopt_cast.py`. Nine objects come from `art/vocabulary/`. Six paint splashes for the colours are drawn by `scripts/objects/swatches.py`.
4. **左 and 右 do not turn.** Seen from behind, left becomes right. They, and the colours, are cards without a model in both clients. Their hashes are in `card-manifest.json`.
5. **Close words are asked against each other.** A step marked `contrast` takes its wrong answers only from its own words: 左 against 右, one colour against another.
6. **Pictures that could both fit are never offered together.** A child holding an apple is not a wrong answer for 苹果. These pairs are listed as `confusableWith`. The same rule keeps 我 from 你 and 拿 from 放 in questions, because their still pictures are too alike.
7. **Eight characters to write:** 上下山吃个本我你, traced with their word and written from memory at the end of the day ([ADR 0022](0022-trace-words-as-they-are-met.md)).

## Consequences

- Actions are still pictures, not short animations. 拿 and 放 are the weakest; 个 is shown as one apple, which a beginner may read as 苹果. A beginner should try both.
- The new clips are missing until `npm run content:audio` runs on the owner's machine. Until then the browser's voice speaks, or pinyin shows.
- `art/characters/` itself stays in pull request #6.
