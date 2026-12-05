# ADR 0014 — AR design parity with 2D

- **Status:** Accepted, 2026-12-04 (owner decision, 2026-12-04).
- **Milestone:** M3 (cross-cutting UI work, asked for now by the owner).
- **Supersedes:**
  - ADR 0005's scope line ("2D client only. The AR workstation panel keeps its M1 jade colours").
  - The V1_IMPLEMENTATION §2.3 note that the AR panel keeps the jade palette.
  - ADR 0009 decision 4's "returns to the mount centre" for non-activity screens (see decision 6).

## Context

The owner found the 2D and AR clients too far apart. They asked for the 2D app to be implemented in AR so the design choices stay the same, "minus some of the XR interactions". The owner answered three questions on 2026-12-04:

1. **Match one-for-one,** even though the web page cannot be imported literally.
2. **Do it now.**
3. **Give AR a Settings view like 2D's,** so normal (jade) or SAO presets can be chosen.

The two clients had drifted for four reasons:

- **No DOM in immersive WebXR.** A Vue/DOM page cannot be drawn into an immersive session, so AR uses UIKit (UIKitML), a separate renderer.
- **2D-only theming.** ADR 0005 scoped the SAO theme to 2D.
- **AR layout choices.** The AR panel favoured a small, low panel with 11 cm targets.
- **Duplicated copy and labels.** No shared view layer existed, so each client wrote its own copy.

## Decisions

1. **One set of design tokens.**
   - `src/shared/ui/theme-tokens.ts` is a pure TypeScript copy of the presets in `theme.css`. It covers:
     - the six HUD presets;
     - Jade, the classic look;
     - the light, dark and classic modes, with `color-mix` reproduced in sRGB.
   - A unit test reads `theme.css` and fails if any preset value differs.
   - The scheme list and appearance labels moved to `src/shared/ui/schemes.ts`; 2D re-exports them.
2. **Display settings are shared.**
   - `colorScheme` and `appearance` moved from `settings/2d` to `settings/shared`, so choosing a theme in either mode changes both.
   - A saved `settings/2d` record that still holds them is migrated on load (`withMovedDisplaySettings`).
   - The default stays SAO, dark.
3. **One copy source.**
   - `src/app/screen-copy.ts` holds the screen labels, lesson actions, resume and result copy, and tutorial status. Both clients render from it.
   - `src/clients/ar/ui/ar-copy.ts` holds only AR-specific copy: workstation controls, placement and the AR tutorial.
   - AR text goes through `panelText()`, which turns full-width punctuation into ASCII. The MSDF atlas is Han plus Latin only (ADR 0009).
4. **The AR panel mirrors the 2D narrow layout.** It has:
   - a top bar with the brand, the light/dark toggle and MENU;
   - a drop-down menu over the screen, with the active route highlighted and later-milestone routes locked;
   - diamond page titles and cards with an accent top edge;
   - primary and secondary buttons, with Latin text uppercased in the HUD look.

   It has the same screens:
   - Home;
   - Foundations (day card, Start / Resume / Replay, steps with checks);
   - the activity frame (pips, tools, status, pause, exit confirmation, result with Next step);
   - Settings: the scheme tiles with swatches, the appearance switcher, and the AR-only size and height steppers;
   - Progress;
   - a locked screen for routes not built yet.

   Themes are applied at runtime. `src/clients/ar/ui/panel-theme.ts` maps each class name to a style computed from the tokens and adds it through UIKit's class list. State layers mark:
   - the active menu item;
   - the chosen tile;
   - completed steps;
   - the current pip.
5. **Allowed differences (XR input, size, distance).** These are the only intended differences:
   - **Workstation controls:** recenter, desk placement, sound and Exit AR on Home and in the menu; size and height in Settings.
   - **AR tutorial:** select, grab, position and menu.
   - **Exercise surfaces:** the exercise is drawn on 3D cards and the floating writing board. They use the theme colours; the writing board keeps 2D's fixed paper colours, as in 2D.
   - **Writing Practice:** the route is locked as "Available in 2D mode" until AR has a practice screen.
   - **Menu:** the open menu replaces the screen (no overlay depth in a single panel).
   - **Size adaptations:**
     - steps are two to a row, schemes three to a row and menu items two to a row;
     - step tiles show the label above the preview Hanzi.

     2D uses one column. Without these changes the panel would be about 1.5 m tall.
6. **Size and placement.**
   - **Scale:** the panel is 550 units wide at scale 0.2, which is 1.1 m (ARCHITECTURE §2).
   - **Targets:** every selectable class is at least 45 units tall, which is 9 cm and meets the ARCHITECTURE §2 minimum. This mirrors 2D's 44 px minimum. A unit test (`tests/unit/ar-panel.test.ts`) enforces both values.
   - **Placement:** screens are placed from their measured height (`screenLayout`). The top edge sits 0.25 m above the mount, so the top bar is near eye level wherever the screen ends.
   - **Activities:** during an activity, the panel still hangs under the cards (`activityLayout`, ADR 0009).
   - **Desk:** on a desk, both layouts lift the panel to clear the desk plane.

## Consequences

- **Panel heights (IWER, text scale 1).** Measured in the emulator:

  | View | Height |
  |---|---|
  | Home | about 1.13 m |
  | Foundations | 1.20 m |
  | Settings | 1.32 m |
  | Open menu | 0.94 m |
  | Activity panel | 0.74 m |

  With the default mount, the top bar is at about 1.71 m, and the bottom of Settings is about 37° below gaze at 1.55 m.
  - This is larger than the previous panel and works against "avoid oversized opaque panels" (ARCHITECTURE §2.3).
  - The size setting shrinks the panel, but targets then fall below 9 cm.
  - Comfort, legibility and reach need a Quest check before the M3 gate.
- **Previous targets.** The M1 panel's 11–12 cm targets became 9 cm.
- **One design.** A colour or copy change in 2D now has to be made through the shared tokens or copy, or the unit tests fail.
- **Not verified on hardware.** Verified in the IWER emulator only, with real controller presses through Home, the menu, Foundations, Settings (scheme and appearance switching), an activity, pause, exit and a lesson run. No Quest testing.
