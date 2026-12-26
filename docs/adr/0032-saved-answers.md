# ADR 0032 — Saved answers

- **Status:** Proposed, 2026-12-26 (owner request). Merging the pull request accepts it.
- **Milestone:** M4, first part

## Decisions

1. **One record per run.** Database schema 4 adds the store `sessions`. A run that asked something leaves one record under its run ID: step, activity, mode, date, score and every answer (word, skill, right or wrong, help used, time, input). The planned separate `attempts` store is not needed: a run and its answers are written together, and saving a run again changes nothing.
2. **Unique runs.** The attempt number in the run ID used to count from zero on each page load, separately in 2D and AR, so a second game on a day could have had the ID of the first. Both clients now ask one counter that continues after the saved runs.
3. **When it is saved.** At the end of a run, and when the learner leaves it for another screen or out of AR. Closing the tab in the middle of a game loses that game's answers, not the earlier ones.
4. **What to review is worked out, not stored.** A skill of a word is up for review after a wrong answer without help, until it has been right twice in a row without help. Answers with help change nothing. Memory games do not count, because remembering a place is not knowing the word.
5. **Today's review** ([ADR 0031](0031-daily-suggestions-and-backups.md)) puts completed steps that ask those words first and names the words. The step then asks them, each about twice where it has room. The market and the memory games choose their own words, so they never name any.
6. **Progress** shows days practised, answers, answers right without help and the words to review. It makes no estimate of what is known.
7. **Backups** use format 2 and include the answers. A format 1 backup still restores, with no answers. A restore empties the store first, in the same transaction, so nothing of the replaced profile stays. The size limit is 32 MB, room for more than 10,000 runs.
8. **Resets.** Resetting learning progress and the factory reset also clear the answers.

## Not included

Mastery stages, due dates and Daily Training (CONTENT_GUIDE §3); Today's review and the practice record in AR, where answers are saved too; merging two histories.

## Consequences

- An older copy of the app cannot open an upgraded database. It then runs without saving and says so, until it updates.
- Two tabs playing the same step on the same day can still make the same run ID. The later one replaces the earlier.
- All records are read when the app starts. This is small for years of practice, but should be measured on a tablet.
