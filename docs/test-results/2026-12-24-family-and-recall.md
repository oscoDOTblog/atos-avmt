# Family and recall verification, 2026-12-24

[Decision and scope](../adr/0030-guided-family-and-practice.md)

- Blender 4.3.2 exported eight new models and corresponding cards. The cast verifier passed all 72 entries. The GLB browser audit returned no errors for the eight additions. The classroom motion passed the Three.js playback and grip checks. The final pose and intermediate frames were inspected from two views.
- The content validator reported zero errors or warnings. There are 105 draft words, 50 writing templates, 79 lesson models and 31 runtime clips. The dry audio run left 58 planned recordings. The build generated 30 draft packs.
- The 597 unit checks include seeded grid parity, inadequate pools, hidden study cards, correction and hint evidence, and 306 synthetic handwriting checks. The two Progress assertions in the first full browser run expected only the 14 Foundations days. After updating them to include the separate family row, all 82 checks in the activity, gallery, memory, writing and open-lesson browser suites passed on desktop Chromium and emulated tablet touch.
- No physical Quest, pen or tablet, AR end-to-end run, native-speaker signoff or first-time learner trial. Check the family relationships, size cues, classroom interpretation, handwriting tolerance, and AR layout with both controllers before release.

## What's Missing follow-up, 2026-12-25

- Fixed: a wrong or skipped answer ended with the check mark, the chime and a second Next; the pictures could not be turned in 2D; the same picture could go missing more than once in a run; the right choice was faded after a mistake.
- `npm run check` and the memory browser tests passed. Looked at in Chromium at tablet and phone sizes: dragging turns an object without choosing it.
- Fixed in AR: the pictures to remember were dimmer than the choices.
- IWER (Quest 3 profile, right controller), Day 2: one right and two wrong answers to the result, with one Next after each. Not run in AR: peek, skip, the left controller and hands. No physical device.
