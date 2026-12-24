# Color Conflict verification, 2026-12-24

[ADR 0028](../adr/0028-color-conflict.md).

- Device / OS / browser / input: none physical. Chromium with software WebGL and simulated input; IWER emulator (Quest 3 profile, right controller).
- `npm run check` and the browser suite: see the checks on the pull request.
- 2D, looked at on tablet and phone sizes in the dark amber theme: both rules, plain and in conflict, a slip and pinyin.
- IWER, Day 11: both rules, plain and in conflict; two wrong answers, each shown beside the right one, then the next question; pinyin; the question cards close up.
- Found and fixed: the text animation flashed amber on the word options; on the first, paler sheet a white character almost disappeared in AR, and the plain word and the rule signs were faint.

## NOT RUN

- In AR: a right answer, the switching questions to the end, the left controller and hands.
- Phone, tablet and Quest; whether the rule signs can be read on a headset.
- Light and other colour themes, by eye (the sheet does not change with the theme).
- Language review, a beginner trial, and a trial with a learner who has a colour vision deficiency.
