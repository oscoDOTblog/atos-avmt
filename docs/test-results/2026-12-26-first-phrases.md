# First phrases verification, 2026-12-26

[ADR 0033](../adr/0033-first-phrases.md).

- Device / OS / browser / input: none physical. Chromium with software WebGL and simulated input; IWER emulator (Quest 3 profile, right controller).
- `npm run check`: passes, 633 unit tests.
- Browser suite: 254 passed, 2 skipped, 4 failed in the full run. The four were two tests on both devices with old totals (72 cast models, 15 lessons). The totals are now 78 and 16, and those two files pass when run again. The full suite was not run again locally.

| Check | Result |
|---|---|
| 1. Who speaks and who is meant, without words | By the maker's eye only |
| 2. Scenes differ at button size, even in grey | By the maker's eye only |
| 3. No phrase before its words | Pass: validator and unit test |
| 4. No English in the activities | Pass: Sound Hunt, Quick Reply and Character Smash in the browser. The page title above them is bilingual, as everywhere |
| 5. The picture alone never gives the answer | Pass: 50 generated rounds |
| 6. Wrong answer, right one shown, one Next | Pass: unit, browser and IWER |
| 7. A new learner can open it first | Pass in unit and browser tests. In IWER the saved profile already knew the words |
| 8. A beginner gets 80% | NOT RUN ([trial sheet](../PHRASE_TRIAL.md)) |

Found and fixed: on a phone, Quick Reply ran past the right edge and long phrases broke in the wrong place; the reply pictures were small and dark.

## NOT RUN

- Voice: the six clips do not exist. Questions show pinyin instead and count as assisted.
- In AR: a right answer, a whole round to its result, left controller and hands.
- Phone, tablet and Quest; whether the bubbles can be read on a headset.
- Language review.
