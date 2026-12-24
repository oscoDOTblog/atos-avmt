# ADR 0021 — Turn and zoom 3D objects in 2D

- **Status:** Accepted, 2026-12-22 (owner request: rotate and zoom the 3D objects in the 2D app)

## Decisions

1. **Where.** Everywhere a picture of a word with an original model stands alone in 2D: Object Discovery (认识新词), question prompts and answers, memory games and the writing prompt. In a question or memory game the object is a tile inside the answer:
   - dragging turns it and never answers; pressing without dragging answers;
   - a vertical swipe or the wheel still scrolls the page; pinching zooms;
   - a hidden memory cell holds no object.

   *(First version, the same day: Object Discovery only. Extended at the owner's request.)*
2. **How, in Object Discovery.** Drag to turn. Pinch, wheel or the buttons to zoom, from 0.6× to 3×. A reset button returns to the card's angle. Arrow keys, `+`, `-` and `0` do the same. Pressing without dragging plays the word again, as pressing a picture does. It starts at the card's angle from `object-manifest.json`, so both views match.
3. **The picture is the fallback.** It shows while the model loads, and stays if WebGL or the model is unavailable.
4. **Three.js without the XR engine.** `src/clients/web/viewer/object-viewer.ts` is the only web file that may import `three`. This is an exception to "import Three.js from `@iwsdk/core`", which would load the whole XR engine in 2D. `@iwsdk/core` re-exports the same `three` package, so the build shares one copy with spatial mode. With no IWSDK world in 2D, it uses `GLTFLoader` directly.
5. **Loaded on demand.** The viewer is a dynamic import, so 2D still starts without Three.js or models, and the service worker does not precache them. Lint and `tests/unit/boundaries.test.ts` enforce decisions 4 and 5.
6. **Drawn on demand, by one renderer.** Browsers allow only a few WebGL contexts, so one draws every object and copies each frame to that object's own canvas. It is released five seconds after the last object leaves. Frames render only while something moves. Reduced motion turns off the easing after a drag.
7. **A coloured layer marks the area.** The part that turns the object has its own background, mixed from the scheme's fill colour, so it stands apart from the card or answer around it. A picture that cannot be turned has none. *(Added 2026-12-24 at the owner's request.)*

## Consequences

- The first object a learner opens downloads about 180 KB of compressed code, plus 13–306 KB per model.
- Offline, discovery shows pictures unless the browser already holds the files.
- `content:build` still lists models only in AR packs ([ADR 0018](0018-content-packs.md)). When packs become downloadable, 2D packs need a decision about including them.
- In Object Discovery, a drag that starts on the object turns it instead of scrolling the page.
- AR is unchanged: memory grids and captioned pictures stay flat there ([ADR 0015](0015-original-vocabulary-objects.md)).
