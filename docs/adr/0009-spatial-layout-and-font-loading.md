# ADR 0009 — Spatial activities follow the 2D layout; Chinese text waits for its font

- **Status:** Accepted (owner requests 2026-12-03); verified in the IWER emulator only
- **Milestone:** M2 (AR activities)

## Context

The owner reported two problems in spatial (AR) mode:
- **Boxes instead of Chinese.** Squares showed while the Chinese characters were loading. The panel was laid out before its MSDF font atlas existed. UIKit's default font has no CJK glyphs, so every Hanzi drew as a box ("Missing glyph info" warnings: 191 in one emulator session). Cards could do the same before their canvas font loaded.
- **Layout.** The question cards hung below the panel, and the controls were in the middle of the view. The owner asked to copy the 2D mode's layout, placement and flow into spatial mode.

## Decisions

### Fonts (ADR 0003 follow-up)

1. **Prebuilt atlas.** `npm run font:msdf` (`scripts/generate-msdf-font.mjs`, also run by `font:subset`) generates the atlas once, in the preinstalled Playwright Chromium. It uses UIKit's own `TTFLoader` and the same charset and texture size as before.
   - **Output.** `public/fonts/avmt-sc-msdf.json` (UIKit `FontInfo`) and `avmt-sc-msdf.png` (1024², about 720 KiB).
   - **Runtime.** The AR client fetches the JSON, decodes the page image, and passes the result to the panel as `fontFamilies`. The runtime MSDF worker and WASM (about 456 kB) are no longer downloaded, and nothing is generated on the headset.
   - **Test.** `glyph-coverage.test.ts` fails when the atlas lacks a glyph of the AR charset ("run `npm run font:msdf`").
2. **Hidden until ready.** The panel's header and views stay hidden, with a plain "Loading..." line (Latin glyphs only), until the atlas is ready.
   - **Cards.** Cards draw their picture parts at once, but Hanzi and pinyin only once the canvas font has loaded; they are redrawn when it arrives.
   - **Failure.** If a font fails to load, text is shown anyway (boxes rather than nothing) and a notice appears.
3. **Loaded early.** Once the 2D app knows the device can enter AR, it loads both fonts in the background, in browser idle time (`src/clients/ar/preload.ts`, which does not import IWSDK). They are usually ready before the learner enters.

### Layout and flow (as in 2D)

4. **Exercise in the centre, controls underneath** (`card-layout.ts`).
   - **Exercise area.** The area is centred on the panel mount, just below eye level.
     - **Choice activities.** The prompt card is on top, with the options in centred rows of up to three below it (four make a 2 × 2 grid), as in 2D.
     - **Object Discovery.** The written card is under the picture, as in the 2D discovery card.
   - **Panel.** While an activity shows, the panel moves under the exercise area. It returns to the mount centre for the menu, lessons and tutorial. *Superseded by [ADR 0014](0014-ar-design-parity.md) decision 6: other screens hang from a top edge 0.25 m above the mount.*
     - **Fixed space.** Two option rows are always reserved, so the panel does not jump between questions.
   - **Card size.** Cards grew from 0.16/0.18 m to 0.20/0.22 m, because the exercise is now the focus.
   - **On a desk.** If the panel would sink below the desk plane, the cards and panel rise together until it clears the desk.
5. **Flow.**
   - **Exit.** Exit pauses and asks "退出这个练习? Leave?" with Keep going / Leave. Answers so far are kept either way.
   - **Result.** The result offers Play again (再来一次) beside Back to lessons (返回课程). A discovery result lists the words learned; a scored result shows correct / answered.
   - **Step list.** Steps completed in this page session show a check mark.

### Not changed

- **Toolbar position.** The 2D toolbar sits above the exercise. In AR the controls stay underneath, as the owner asked, so rays aimed at controls never cross a card.
- **Steps shown.** AR still lists only the steps playable in M2 (up to six per day). 2D also lists later-milestone steps, disabled.

## Consequences

- **Panel height.** During an activity the panel's bottom is about 0.9 m below the mount at text scale 1, roughly 28° below gaze at the default distance.
- **Seated at a desk.** The rise can lift the cards above eye level. Check comfort on the Quest.
- **Gate.** The M2 gate is unchanged; Quest legibility, comfort and input remain manual checks (A12).
- ADR 0006's placement note ("cards hang below the panel") is superseded by decision 4.
