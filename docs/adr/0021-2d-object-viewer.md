# ADR 0021 — Turn and zoom 3D objects in 2D

- **Status:** Accepted, 2026-12-22 (owner request: rotate and zoom the 3D objects in the 2D app)

## Decisions

1. **Where.** Object Discovery (认识新词), for every word with an original model. The live object replaces the rendered card there. Questions, options and memory grids keep the flat card: a drag there would compete with choosing an answer.
2. **How.** Drag to turn. Pinch, wheel or the buttons to zoom, from 0.6× to 3×. A reset button returns to the card's angle. Arrow keys, `+`, `-` and `0` do the same. Pressing without dragging plays the word again, as pressing a picture does. It starts at the card's angle from `object-manifest.json`, so both views match.
3. **The picture is the fallback.** It shows while the model loads, and stays if WebGL or the model is unavailable.
4. **Three.js without the XR engine.** `src/clients/web/viewer/object-viewer.ts` is the only web file that may import `three`. This is an exception to "import Three.js from `@iwsdk/core`", which would load the whole XR engine in 2D. `@iwsdk/core` re-exports the same `three` package, so the build shares one copy with spatial mode. With no IWSDK world in 2D, it uses `GLTFLoader` directly.
5. **Loaded on demand.** The viewer is a dynamic import, so 2D still starts without Three.js or models, and the service worker does not precache them. Lint and `tests/unit/boundaries.test.ts` enforce decisions 4 and 5.
6. **Drawn on demand.** Frames render only while something moves. Reduced motion turns off the easing after a drag.

## Consequences

- The first object a learner opens downloads about 180 KB of compressed code, plus 13–306 KB per model.
- Offline, discovery shows pictures unless the browser already holds the files.
- `content:build` still lists models only in AR packs ([ADR 0018](0018-content-packs.md)). When packs become downloadable, 2D packs need a decision about including them.
- A drag that starts on the object turns it instead of scrolling the page.
