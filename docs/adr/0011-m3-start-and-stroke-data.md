# ADR 0011 — M3 starts with M2 open; stroke data and evaluator

- **Status:** Accepted (owner decision 2026-12-03 to start M3). The owner approved the Arphic Public License for the stroke data on 2026-12-03. All stroke data is draft until the owner reviews the glyphs.
- **Milestone:** M3

## Context

M2's code is in place in both clients: the content contracts and validator, the activity engine, the four first activities, the pinyin hint and Week 1 (Days 1–8). Its gate is not met: assets are missing, nothing is reviewed and there is no Quest or novice evidence. The owner asked to start M3 and to record the missing M2 items to revisit later.

The first M3 item is "Import reviewed strokes, normalized input contract and deterministic evaluator fixtures". CONTENT_GUIDE §4.1 names Hanzi Writer Data / Make Me a Hanzi as the candidate source. The version must be pinned and the data licence verified separately from the animation library.

## Decisions

### M2 paused with its gate open

1. **M3 is the active milestone. The M2 gate stays open**, as M1's did (ADR 0006). M2 checkboxes are unchanged. These items are deferred, to revisit before the M2 gate:

   | Item | What is missing |
   |---|---|
   | Speech clips | **Done 2026-12-04:** the 17 missing clips were generated with Polly (Zhiyu neural) at the owner's request: 你好 苹果 水 书 茶 香蕉 椅子 人 手 心 火 刀 衣 金 糸 食 示. All 59 still need owner review |
   | Object models | **Done 2026-12-20** with original models instead ([ADR 0015](0015-original-vocabulary-objects.md)); owner review pending |
   | Demonstration | **Done 2026-12-22** ([ADR 0017](0017-demonstrations.md)); owner review and a novice check pending |
   | Owner review | Every clip, picture, character and word is draft; ADR 0008 §10 lists the review notes |
   | Pack build | **Done 2026-12-22** ([ADR 0018](0018-content-packs.md)); draft content only |
   | Spatial audio report | **Closed 2026-12-22.** The owner had reported no sound in AR Sound Hunt while 17 words had no clip. All 59 words have had clips since 2026-12-04, and Sound Hunt played its clip in the emulator without errors. Sound on a Quest is still acceptance case A21 |
   | Gate evidence | Quest run of the AR activities; an absolute beginner learning the first three words |

### Stroke data: `npm run content:strokes`

2. **Source: `hanzi-writer-data` 2.0.1**, pinned by its npm integrity (`sha512-nbQwM+Mar…`). It is the Make Me a Hanzi data, derived from Arphic's AR PL fonts, and is licensed under the **Arphic Public License**. Hanzi Writer, the animation library, is MIT and is not used.
   - **Not a dependency.** The package unpacks to 32 MB of about 9,500 files. Instead, the script fetches the tarball with `npm pack`, checks the integrity, and reads only the writable characters. `--from <dir>` uses an extracted copy.
   - **Licence check.** The package's `ARPHICPL.TXT` must match a pinned SHA-256.
3. **Licence obligations**, as the Arphic PL sets them for modified copies:
   - `public/assets/strokes/ARPHICPL.TXT` is the unaltered licence text.
   - Every stroke file carries a `notice` saying what was changed, how, and on which date (`CONVERSION_DATE`, bumped with any change to the conversion).
   - The modified files stay freely available in this repository.
   - Asset records credit Arphic, Make Me a Hanzi and hanzi-writer-data. The validator accepts only `Arphic-PL` for this provider.
   - **Approved by the owner on 2026-12-03.** It is new to the project, and its copyleft terms are wider than the CC licences ADR 0006 approved.
4. **Format.** There is one file per character, named by code point (`assets/strokes/4e00.json` for 一, asset `strokes.4e00`). Each file holds the stroke order and, for each stroke:
   - **median:** rescaled from the 1024-unit, y-up source box to the unit square with y down, rounded to 4 decimals;
   - **outline:** the SVG path, unchanged.

   Provenance goes to `src/content/data/stroke-manifest.json`: source hash, output hash, size and stroke count. The import fails if a character's stroke count differs from the catalog. All 11 writable characters match.
5. **The glyph sits inside the writing surface** with a 6% margin per side (`GLYPH_INSET`). The medians reach 7–96% of the source box, and 人's last stroke ends at 96%. Without a margin, small overshoots left the square and were rejected (7 of 12,400 simulated attempts). Drawing and evaluation share the constant.

### Evaluator: `src/core/writing/evaluate.ts`

6. **Method (ARCHITECTURE §3.2).** Each stroke is compared, in order, with its expected median:
   - both are resampled to 32 points by arc length;
   - the checks are mean point deviation, start and end displacement, length ratio, and coverage;
   - positions are absolute, so there is no per-stroke translation or scaling;
   - **tolerances** are the provisional values: 0.12/0.20 on screen and 0.18/0.28 in AR (floating or physical), length ratio 0.5–1.8, coverage 70%;
   - **dots** (expected strokes shorter than 0.1) are judged by position and size only;
   - **rejected without measuring:** taps and strokes that leave the surface.
7. **Direction is compared both ways.** A short stroke drawn backwards stays within the deviation tolerance (for example 日's third stroke, or 小's second), so a stroke is `reversed` whenever it fits better backwards.
8. **Order.** In the AR tolerance, 月's two short inner strokes each pass as the other. A stroke is therefore `out of order` when a later stroke of the character fits it better, even if it also passes as the expected stroke.
9. **API.**
   - `checkNextStroke` gives per-stroke feedback for guided writing; a failed stroke is not accepted and the learner retries it.
   - `checkCharacter` checks a whole character for independent recall: every stroke, in order, and the expected stroke count.
   - Assisted versus independent evidence belongs to the Stroke Master activity (next slice).

### Stroke Master activity (slice 2, 2026-12-03)

10. **One core reducer for both clients** (`src/core/activities/stroke-master.ts`).
    - **Learn steps** (`purpose: learn`) take each character through three phases:
      - **observe:** the stroke order is animated; there is no input;
      - **trace:** the whole character is shown faintly, with the next stroke's path and start point;
      - **recall:** the learner writes from the picture and the sound, with no guide.
    - **Review steps** ask recall only, in an order seeded by profile, step, date and attempt. The same seed gives the same order in 2D and AR.
11. **Strokes are checked one at a time** with `checkNextStroke`.
    - A rejected stroke is not accepted. It is shown in red, and the learner tries it again. A finished character therefore always has every stroke, in order.
    - Undo and Clear remove accepted strokes. They do not change the verdict.
12. **Evidence.**
    - **Trace:** assisted evidence. Finishing the trace introduces the step's writing skill.
    - **Recall:** `correct` means no stroke was rejected. `assisted` means a hint was used:
      - the first hint press shows the next stroke's path;
      - the second shows the whole character;
      - after 2 misses on one stroke, the stroke guide appears on its own.
    - **Score:** counts recall only.
    - **Not kept:** raw strokes, in state or in results.
    - `HintKind` gains `stroke` and `outline`. Selection activities keep their own narrower hint type.
13. **2D presentation** (`WritingActivity.vue`).
    - **Drawing:** the M1 drawing pad, in a new `bare` mode that emits each finished stroke.
    - **The grid:** an SVG 田字格 with the reference outlines in the glyph frame.
    - **The animation:** each outline revealed by a mask that sweeps along its median. With reduced motion, the finished character is shown instead.
    - **Prompt audio:** the same placeholder voice and clip handling as the other activities.
    - **Wording:** no English inside the activity.
    - **Not playable yet:** in AR the panel still lists M2 steps only (AR writing is slice 3).

### Writing in AR (slice 3, 2026-12-04)

14. **Floating writing board, written with the target ray** (`ActivitySystem`, `writing-board.ts`, `writing-art.ts`).
    - **Input.** The trigger, or a hand pinch, starts and ends a stroke. Each point is where that input's target ray meets the board.
      - Only one input draws at a time; a stroke must start on the board.
      - Points off the board are kept, so the evaluator rejects the stroke (ARCHITECTURE §3.1).
      - Pause, skip, exit, session end, or the drawing input disappearing cancels an unfinished stroke. A cancelled stroke is not an answer.
      - Nothing touches a real surface; desk writing (the "physical" surface) is not offered.
    - **Tolerance.** The shared reducer checks strokes with the floating-AR tolerance (0.18 / 0.28).
    - **Placement: a 0.56 m board in the exercise area,** right of the prompt card and above the panel, in the panel's plane at about 1.55 m. **This departs from ARCHITECTURE §2** (a 0.30 m square within reach, 0.20–0.50 m), for two reasons:
      - With ray input, precision depends on the board's angular size, not its distance. 0.56 m at 1.55 m is about the angle of 0.30 m at 0.8 m.
      - A board within reach and below the eyes covered the panel's controls. In the default floating pose, the panel sits below and behind the near zone.
      - The value is provisional until Quest testing. Owner confirmation needed.
    - **Presentation** follows 2D:
      - the 田字格 grid;
      - the stroke-order animation (each outline revealed along its median);
      - the faint whole character while tracing, or after the outline hint;
      - the dashed next-stroke guide with its start dot;
      - live ink;
      - a rejected stroke in red, with the board's frame turning red, for 1.5 s.
      - The board is a 512 px canvas texture. Drawing adds segments without a full redraw; the texture uploads only on frames that change.
    - **Panel.**
      - Undo (Lucide `Undo2`) and Clear (`Eraser`) buttons.
      - Statuses 示范, 描一描 and 写一写; 描 and 写 were added to the AR font atlas.
      - Day steps now come from the shared `isPlayable` rule, with 8 step slots (Days 1 and 3–8 have 7 steps).
    - **Not done:** writing with a virtual brush tip close to the board, and a resizable board. Both wait for Quest testing.

## Consequences

- **Fixtures (A06, synthetic only).** Every stroke of the 11 characters is drawn with simulated hand wobble and digitizer noise. These are accepted on both surfaces. The bad variants are rejected: reversed, shifted, partial, swapped, missing and extra strokes.
- **Robustness sweep.** 200 seeded attempts per stroke on each surface gave no false rejections.
- **Open validation.**
  - The tolerances still need validating with real handwriting on a tablet and on Quest.
  - The glyphs need review against standard simplified forms.
- **Next M3 slices:**
  1. the Memory Chamber grid and Number Order;
  2. lesson sequencing and checkpoint/resume.
- **Stroke forms are not taught as separate drills.** Steps such as "observe/trace 横" use the character itself: 一 is the 横. Separate stroke-form demonstrations remain an option if playtests show the need.
- **Day 7's "writing checkpoint 一二三十人口日月木"** is only an authoring note. That step introduces 大 and 小; the full checkpoint is Day 8's review.
