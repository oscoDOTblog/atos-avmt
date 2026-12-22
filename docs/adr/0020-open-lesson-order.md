# ADR 0020 — Open lesson order: ask only what this learner has met

- **Status:** Accepted, 2026-12-22. Carries out the owner's decision that lessons are never hidden or locked ([ADR 0019](0019-textbook-alignment.md), decision 9). The details below are implementation choices.
- **Milestone:** M4 (first slice)
- **Replaces:** [ADR 0013](0013-lesson-sequencing-and-checkpoints.md) decisions 5 (locking still to be decided) and 6 (Home offers the earliest unfinished lesson)

## Context

Every lesson could already be opened, but two things assumed they were done in order. Home offered the earliest unfinished lesson. Activities treated every word from earlier days as known, so a learner who started at Day 5 was tested on Day 4 words they had never seen.

## Decisions

1. **Home resumes the lesson used last.** That is the lesson whose saved progress changed most recently. Once it is completed, Home offers the next unfinished lesson after it, then any that were skipped. Opening a lesson without finishing a step does not count as using it, and neither does replaying one.
2. **A word is known once this learner has been shown it.** That comes from the introducing steps they completed and from decision 3, not from the lesson plan. The plan stays the upper limit: a step never uses words from a later day.
3. **Unmet words are introduced first.** If a step asks about words the learner has not met, a short Object Discovery (认识新词) shows them, and the step follows at once.
   - At most five new words, plus one more if look-alikes would leave a question without a wrong answer to offer. The step then asks only about words that are known, with fewer questions.
   - A review with at least three known words asks only those and introduces nothing.
   - A writing review asks only for characters already traced. If there are none, it shows and traces up to five first.
4. **In lesson order nothing changes.** Each step is exactly the authored one; a test compares them.
5. **Saved with the lesson.** `lessonProgress` gains an optional `introduced` list of concept-skills met outside their own day. Older records stay valid, so the database version does not change. Leaving an introduction part-way saves nothing.
6. **Progress shows saved lessons.** 2D lists every lesson with its state. The AR panel lists the lessons that have been started.

The rules are in `planStep` (`src/app/lesson-runs.ts`) and are shared by both clients.

## Consequences

- A step can be completed after asking only some of its words. Completed still does not mean mastered; M4's skill progress will cover that.
- Someone who opened single steps out of order before this change may be shown a word again once.
- `prerequisiteLessonIds` gives the recommended order and offline pack contents. It never locks a lesson.
