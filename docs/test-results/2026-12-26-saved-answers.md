# Saved answers verification, 2026-12-26

[ADR 0032](../adr/0032-saved-answers.md).

- Device / OS / browser / input: none physical. Chromium with simulated mouse and touch; IWER emulator (Quest 3 profile, right controller).
- `npm run check` and the browser suite: see the checks on the pull request.
- Unit tests: the upgrade from schema 3 with a learner's progress in it, saving a run once, a new run ID after a reload, a failed write, a damaged record, both backup formats, 10,000 runs in a backup, and every choice step asking the words it was given to review.
- Browser, desktop and tablet profiles: a missed word, leaving the game through the menu, a reload, Progress, the word on Today's review and among its questions; and the reset.
- IWER: Character Smash on Day 2, one right and two wrong answers, then Exit; twice, with an emulator restart in between. Progress in 2D showed all six answers and the missed words. The emulator's database was from 2026-12-22 and was upgraded in place.

## NOT RUN

- Tablet and Quest, and an upgrade of a real learner's data there.
- Closing the app in the middle of a game on a device; two tabs at once.
- The other games in AR: they save through the same code.
