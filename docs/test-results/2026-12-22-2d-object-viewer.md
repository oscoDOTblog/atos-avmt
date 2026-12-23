# 2D object viewer verification, 2026-12-22

- Device / OS / browser / input: none physical. Chromium with software WebGL, simulated mouse, wheel, keys and touch; IWER emulator.

## Results

- `npm run check` passes with 292 unit tests.
- `npm run test:e2e`: 166 passed, 2 skipped (the desktop-only keyboard case, and pinch on the desktop profile). Two of the 166 are one older test, run again after it was corrected: it had required discovery to load no models. New: `tests/e2e/object-viewer.spec.ts` covers drag, wheel, buttons, keys, zoom limits, reset, pinch (tablet profile), changing words, and the picture fallback. All 21 objects in the Week 1 lessons load.
- All 21 objects were compared by eye with their cards at the starting angle, and the layout was viewed at 390 × 844.
- The production build holds one copy of Three.js, shared by the viewer and the AR client.
- IWER: an object was opened in 2D, then spatial mode was entered on the same page and showed its first object.

## NOT RUN

- A real phone, tablet or Quest: touch feel, frame rate, battery.
