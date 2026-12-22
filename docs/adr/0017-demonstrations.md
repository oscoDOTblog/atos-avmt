# ADR 0017 — Demonstrations: short vector scenes for words without a picture

- **Status:** Implemented 2026-12-22 at the owner's request. The decisions and the 你好 scene need the owner's review.
- **Milestone:** M2 (deferred item in [ADR 0011](0011-m3-start-and-stroke-data.md) decision 1).

## Context

你好 is the first thing a learner meets, and no object stands for it. The catalog planned `demo.hello`, a JSON file, and both clients showed the 👋 emoji meanwhile. A waving hand alone can also mean goodbye.

## Decisions

1. **Format.** A demonstration is a data file: SVG paths in a square scene, grouped into nodes that move, turn and fade along keyframes. `src/content/demonstration.ts` defines, checks and samples it. A file that fails the check is not shown.
2. **One renderer.** `src/shared/ui/demonstration-art.ts` draws a scene at a time on a 2D canvas. 2D puts that canvas on the discovery card. AR draws it on the referent card.
3. **Plays once, then holds.** The motion starts with the spoken word, and again on replay. Pausing freezes it; resuming starts the word and the motion again. It never loops.
4. **The last frame must carry the meaning.** Reduced motion shows that frame at once, from the shared setting or the device's.
5. **你好 scene.** Two people come towards each other. One waves and speaks, then the other does the same. Coming together sets a greeting apart from a goodbye. The speech bubbles hold a sound wave, never text.
6. **Fallback.** If the file cannot load, the emoji shows, as for pictures.

## Consequences

- Questions do not change. `conceptFacts` still treats 你好 as having no picture, so it is never a picture prompt or option and existing seeds give the same questions.
- 再见 (Day 13) can use the same format with two people parting.
- **Open:** a novice check that the scene reads as a greeting, and a Quest check of its size and smoothness.
