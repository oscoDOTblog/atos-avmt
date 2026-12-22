# ADR 0012 — Memory grid: Memory Chamber and Number Order

- **Status:** Accepted for implementation, 2026-12-04. Decisions 6 and 7 are content decisions that need the owner's review.
- **Milestone:** M3

## Context

M3 asks for "Memory Chamber as a reusable memory-grid engine, and Number Order on it" ([ADR 0010](0010-brain-training-activities.md) decision on engine reuse). CONTENT_GUIDE §5 gives the two rows:

- `memory-chamber`: 2×2 for 5 s, then 3×2.
- `number-order`: 3, then 5, then 7 known numerals, recalled from smallest to largest.

Its §6 says spatial memory may measure game performance rather than vocabulary knowledge.

Day 2 already planned `d2-memory` (apple, book, cat, dog, 2×2, 5 s). No lesson used Number Order yet.

## Decisions

1. **One engine, two configurations.** `src/core/activities/memory-grid.ts` is a pure reducer used by both clients.
   - **Layouts.** A run has 3 rounds. The layouts are seeded from the run seed, so 2D and AR get the same grids.
   - **Phases** *(no demonstration since [ADR 0023](0023-no-demos-and-no-forced-corrections.md), and a miss no longer has to be tapped)*. Demonstration (first runs only) → study → recall → feedback, for each round.
   - **What differs per activity:** the level table, the study time and which concepts may be placed. Memory Chamber places pictures and asks for items in a seeded order. Number Order places numerals and asks for them in ascending quantity.

   | Activity | Level 0 | Level 1 | Level 2 | Study |
   |---|---|---|---|---|
   | Memory Chamber | 2×2, 3 items | 3×2, 4 items | 3×2, 5 items | 5 s |
   | Number Order | 3×2, 3 numerals | 3×3, 5 | 4×3, 7 | 5 s |

2. **Study.** The layout shows for the study time and then hides. The learner may hide it sooner (Ready). Pause stops the study time. Empty cells look the same as full ones once hidden.
3. **Recall and correction, like selection activities.**
   - A wrong first pick is wrong evidence. The missed place is marked and the right place is shown. The learner must then tap the right place to go on, which gives no further evidence.
   - A found place stays face up.
   - Skip shows the place and gives no evidence.
4. **Peek hint.** The hint shows the whole layout for 1.5 s (`PEEK_MS`). An answer after a peek is assisted. The hint is allowed once per item.
5. **Evidence and score.**
   - Each item's first pick is `visual-recall` evidence for that concept, independent unless a peek was used. The memory grid emits no listening or reading evidence (CONTENT_GUIDE §6).
   - The score is independent first picks out of the items asked: 9 per run at level 0 for both activities.
   - Memory Chamber names each item as it is asked for. Number Order asks by rule and stays silent, except to name a missed number while its place is shown.
6. **Numbers gain `visual-recall`** (`NUMBER_SKILLS`). Number Order's evidence is the place of a numeral, kept apart from reading. It needs a skill the numbers can carry, so the number items now list `visual-recall`. *Content decision; owner review.*
7. **Day 3 gains `d3-number-order`.**
   - Content: 3 numerals from 一 to 五, 3×2 grid, 5 s, level 0.
   - Position: after the number steps and before `d3-write`.
   - *Content decision (ADR 0010 put Number Order in M3 but on no day); owner review.*
8. **2D:** `MemoryActivity.vue`.
   - The grid is a set of buttons.
   - The prompt is the target picture, with a replay button, for Memory Chamber; for Number Order it is a row of the numbers found so far.
   - A countdown bar runs during study.
   - No English in the exercise area.
9. **AR:** `ActivitySystem` reuses the option cards.
   - 12 are kept for the largest level.
   - `gridSlots` lays the grid out row by row in the option area and shrinks grids taller than 2 rows or wider than 4 columns.
   - Hidden places show a card back.
   - The study time, the peek and Number Order's demonstration advance in `update()` without allocating.
   - The panel shows 记一记 with the seconds left, then 找一找.
   - Continue hides the layout early.
   - Every Week 1 step is now playable in both modes.

## Consequences

- Memory evidence for objects and numbers is recorded now. How (or whether) `visual-recall` feeds concept mastery and review scheduling is M4's decision. CONTENT_GUIDE §8 already keeps memory results separate from language progress.
- Levels 1 and 2 are implemented and laid out, but no lesson uses them yet. Choosing them is M4's (daily routine) or M5's decision.
- Not verified: Quest reach and readability of a shrunk 3-row grid, and whether novices understand the task without English.
