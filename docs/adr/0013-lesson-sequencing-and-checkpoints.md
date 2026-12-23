# ADR 0013 — Lesson sequencing and checkpoints

- **Status:** Accepted, 2026-12-04. Decision 5 (no locks yet) is the owner's decision of 2026-12-04.
- **Milestone:** M3
- **Changed by:** [ADR 0020](0020-open-lesson-order.md), which replaces decisions 5 and 6

## Context

M3 asks for "lesson sequencing, checkpoint/resume". The owning documents say:

- CONTENT_GUIDE §3: each lesson can be interrupted, resumed or replayed. Completion and mastery are separate.
- V1_IMPLEMENTATION §2.2:
  - Home: "Resume lesson".
  - Foundations: "Ordered lessons, locked prerequisites, resume/replay".
- ARCHITECTURE §4.1:
  - a `lessonProgress` store (visited steps, completion, last session);
  - reload resumes at a completed-question boundary.
- M4 owns "Persist unique attempts/checkpoints and materialized progress".

Until now, each step was played on its own and results lasted only for the page session.

## Decisions

1. **A lesson is played as its steps, in authored order.**
   - Start plays the steps not yet completed. For a lesson in progress this button is Resume.
   - Replay plays every step of a completed lesson.
   - After each completed step, the result offers Next step, as well as Play again and Back.
   - Each step can still be played on its own from the step list.
2. **The checkpoint is the set of completed steps.**
   - A step counts once its activity is **completed**, whatever the score. A step left part-way counts for nothing.
   - The lesson is complete when every step is. `completedAt` is set once and kept on replays.
   - Pure rules: `src/core/curriculum/lesson-progress.ts`.
   - A step completed on its own counts toward its lesson too.
3. **Resume works at step boundaries in M3.**
   - An activity interrupted part-way (exit, reload, leaving AR) starts again from its beginning. Nothing from that partial run is saved.
   - Resuming inside an activity at a completed-question boundary needs the `attempts` and `sessions` stores, so it moves to M4 with them.
4. **Saved locally at once, shared by both modes.**
   - New store `lessonProgress` (database version 3, added by the migration ladder), keyed by lesson ID.
   - Each record holds `completedStepIds`, `completedAt` and `updatedAt`. Records are validated on load.
   - An invalid record is left untouched and not written over, as for the other stores.
   - `LocalData.completeStep` updates state and writes immediately. The AR client reaches it through `ArClientContext.lessonProgress` and `completeStep`.
   - Steps stored for a lesson that no longer has them (content edits) are ignored, not deleted.
5. **No locked prerequisites yet** (owner decision, 2026-12-04). Every day stays open while the content is draft, so it can be reviewed directly. Locking is deferred, to be decided before the M5 content gate.
6. **Home's primary action** is "Start/Resume Day N": the first lesson, in day order, that is not completed. It opens Foundations and starts that lesson. "All lessons" opens the list.
7. **AR.** The lessons view gains a row with the day's progress (`n / m`) and a Start / Resume / Replay button.
   - On a step's result inside a lesson run, Continue starts the next step.
   - Finishing the lesson shows 第N天完成.

## Consequences

- Progress is local to one browser origin, not synced (ARCHITECTURE §4.1). Backup and restore are M4.
- Attempts, skill progress and mastery are still not stored (M4). The step check marks mean "completed", not "learned".
- Activity results (scores) are still not stored.
