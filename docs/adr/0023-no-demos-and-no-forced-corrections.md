# ADR 0023 — Activities start at once, and a wrong answer never blocks

- **Status:** Proposed, 2026-12-22 (owner request). Merging the pull request accepts it.
- **Changes:** the demonstration and correction rules of the choose-one activities and [ADR 0012](0012-memory-grid.md), in 2D and AR.

## Decisions

1. **No demonstrations of how to play.** Every activity starts with its first real question or round. The owner found the 示范 rounds confusing and wants activities that need no explanation. A new activity that does need one should be simplified first.
2. **What stays.** The stroke order shown before tracing, and the 你好 scene, teach Mandarin rather than how to play. The Controls Tutorial is separate and optional.
3. **A wrong answer shows the right one, and Next moves on.** The learner no longer has to press the right answer. This covers Sound Hunt, Character Smash, Number Rush, Memory Chamber and Number Order.
4. **Evidence.** Each question records one answer. The second, assisted answer that followed a miss is gone. Scores do not change: they always counted first answers only.
5. **Writing is unchanged.** A stroke that does not match is tried again, with Skip always available.

## Consequences

- The reducers can still play a demonstration, but no lesson asks for one.
- In Memory Chamber and Number Order the study time starts as soon as the activity opens.
