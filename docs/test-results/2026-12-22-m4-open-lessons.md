# M4 verification (in progress) — open lesson order, 2026-12-22

- Commit / build: branch `feat/open-lesson-order`, based on `dev` eafc1f1
- Device / OS / browser / input: none physical. Desktop Chromium with simulated input; IWER emulator (Quest 3 profile, right controller)

## Automated checks

- `npm run check` passes with 291 unit tests. New: `tests/unit/open-lessons.test.ts` plays every lesson as a new learner's first lesson, opens every step first, and plays the week backwards. Every question used only words already shown. In lesson order, every plan equals the authored one.
- `npm run test:e2e`: 157 passed, 1 skipped (the existing desktop-only keyboard case). New: `tests/e2e/open-lessons.spec.ts`. Specs that open single steps now start with a learner who has met the Week 1 words.

## IWER

A new learner opened Day 5 in AR. 认识新词 showed five words, then 汉字快选 started and offered only those. Its questions were skipped to reach the result. The lesson then showed 1 / 7, Home offered Resume Day 5, and Progress listed Day 5.

## NOT RUN

- Quest and physical tablet.
- The AR Progress text with all eight lessons started.
- A beginner trying a later lesson first.
