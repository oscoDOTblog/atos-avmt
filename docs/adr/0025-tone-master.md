# ADR 0025 — Tone Master

- **Status:** Proposed, 2026-12-24 (owner approved starting Tone Master). Merging the pull request accepts it.
- **Milestone:** M5 (first activity)
- **Implements:** levels 1–4 of [CONTENT_GUIDE §2.2](../CONTENT_GUIDE.md#22-tone-master-order)

## Decisions

1. **Hear a word, choose its shape.** The learner hears a word they already know and picks how its pitch moves: high, rising, low, falling, or a dot for the neutral tone. After the answer, its Hanzi appears. There is no speaking and no speaking score.
2. **Same engine as Sound Hunt.** Tone Master is one more setting of the choose-one engine. Its options are tones instead of words, and keep the usual order 1 to 4, so each shape has a fixed place. Which one is right varies with the word.
3. **Known words, existing clips.** Lessons start with 猫 茶 马 大: one word per tone, all with an *a* sound, all already recorded. The classic mā má mǎ mà would need new clips and words the learner does not know.
4. **Tones are shown before they are asked.** A step that brings something new first shows its words as in Object Discovery, with the shape drawn under the Hanzi. This is teaching, not a demonstration of the game (ADR 0023). A learner who opens a later tone step first sees the four tones there.
5. **Where it sits.** Day 10: two tones apart (high or falling, rising or low). Day 11: all four. Day 13: words of two syllables, with the neutral tone. Day 14: review. The plan had put tones on Day 11 only; four short steps follow the order in §2.2 better, and Day 12 is full.
6. **Evidence** goes to the `tone` skill of the word that was heard. A word needs to be known by ear, not introduced for tone separately.
7. **A rounded low tone.** Drawn with straight lines it looked like the tick that marks a right answer.
8. **Left out for now.** 你好 is written with two low tones but spoken rising then low, so it waits for level 5. 一 and 不 change tone in speech. Level 6 (b/p, j/q and other sounds) is a separate exercise.

## Consequences

- The pinyin hint shows the tone mark, so it nearly gives the answer. It counts as help, as everywhere (ADR 0007). The same happens when a word has no clip and no Mandarin voice: pinyin appears and the answer is not scored.
- Until the Week 2 clips exist, that affects 5 of the 8 words on Day 13 and 4 of 8 on Day 14. Days 10 and 11 use recorded clips only.
- The owner needs to listen to each clip used here: a flat or clipped tone would teach the wrong thing.
