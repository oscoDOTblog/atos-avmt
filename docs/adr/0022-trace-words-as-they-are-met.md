# ADR 0022 — Trace a word as it is met; write it from memory later

- **Status:** Proposed, 2026-12-22 (owner request: learn the word and its writing around the same time). Merging the pull request accepts it.
- **Milestone:** M3

## Context

A lesson showed its words in Object Discovery and taught their writing in a separate Stroke Master step at the end. By then the learner had done several other activities, and that one step had to demonstrate, guide and test the character.

## Decisions

1. **Tracing joins Object Discovery (认识新词).** After a word with a writable character is shown and heard, Next opens the writing board for that character: watch the strokes, trace once, then on to the next word. Words without stroke data are unchanged.
2. **The end-of-lesson Stroke Master step (笔画练习) asks from memory.** It no longer demonstrates or traces first. Hints work as before.

   | Day | Traced with the word | From memory at the end |
   |---|---|---|
   | 1 | 一 二 三 | 一 二 三 |
   | 3 | 十 | 十 |
   | 4 | 人 口 | 人 口 |
   | 5 | 日 月 木 | 日 月 木 |
   | 7 | 大 小 | 大 小 |

3. **A trace can be skipped**, and missing stroke data never blocks the words. Leaving during a trace leaves the step.
4. **Evidence.** Tracing introduces the writing skill and is always assisted. Only writing from memory can count as independent.
5. **Shared rules.** The Object Discovery reducer holds the trace stage, and the existing Stroke Master reducer runs it with `traceOnly`. 2D and AR reuse their writing screens.
6. **Opening a writing step first** still shows and traces its characters ([ADR 0020](0020-open-lesson-order.md)). A word shown early, outside its own lesson, is not traced there.

## Consequences

- At most three characters are traced in one step, to keep it short. Check this with a beginner.
- A learner who had finished a word step but not its writing step before this change goes straight to writing from memory there. The stroke guide appears after two misses.
- Later days follow the same pattern once their characters have stroke data.
