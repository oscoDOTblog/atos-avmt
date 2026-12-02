# ADR 0001 — M0 starter integration: Vue 2D shell and lazy IWSDK AR client

- Status: Accepted for M0 (hardware validation pending)
- Date: 2026-12-01
- Milestone: M0 (docs/V1_IMPLEMENTATION.md §3)

## Recorded versions

| Item | Version |
|---|---|
| `@iwsdk/core`, `@iwsdk/cli`, `@iwsdk/vite-plugin-dev`, `@iwsdk/reference` | 1.1.0 (exact pins, unchanged) |
| Three.js | `super-three@0.185.0` (r185, IWSDK re-export) |
| EliCS | 3.4.2 |
| `@pmndrs/uikit` / horizon / lucide | ^1.0.74 |
| IWER emulator (injected in dev) | 2.7.0, device `metaQuest3`, environment `sunlit_living_room` |
| Vite | 7.3.8 |
| Vue / `@vitejs/plugin-vue` / `vue-tsc` | 3.5.46 / 6.1.0 / 3.3.14 |
| TypeScript | 5.9.3 |
| Node / npm (dev machine) | 22.14.0 / 10.9.2 (`.nvmrc` 22.12.0) |
| Playwright / Chromium | 1.65.2 / 159.0.8154.6 |

## Decisions

1. **`src/index.ts` stays the entry and becomes the composition root.** It mounts the
   Vue client into `#app` and passes the AR loader as `() => import('./clients/ar/mount.js')`.
   It never imports `@iwsdk/core` or `virtual:iwsdk-project`. The build emits the AR
   client (IWSDK, Three.js, UIKit, workers) as separate lazy chunks; the 2D entry is
   ~88 kB JS (35 kB gzip) + 2.6 kB CSS. `tests/e2e` asserts none of the lazy files is
   requested at 2D startup (A01).
2. **Two explicit user actions for AR.** "准备空间模式 / Prepare spatial mode" loads the chunk
   and creates the `World` (no session). "进入增强现实 / Enter AR" then calls
   `world.launchXR()`, which calls `navigator.xr.requestSession` synchronously in the click
   handler (verified in `@iwsdk/core` 1.1.0 `init/xr.js`), so no asynchronous import can
   consume the activation. `ArSessionController` enforces this order and is unit-tested.
3. **`iwsdk.config.json` `world.xr.offer: "always" → "none"`.** With `always`, IWSDK calls
   `navigator.xr.offerSession` after init and again after every session end. That bypasses
   the explicit Enter AR step and would re-offer into a world we destroy on exit. All other
   manifest fields are unchanged: `mode: "ar"` (no immersive VR), `locomotion`, `physics`,
   `sceneUnderstanding` false; `handTracking` and `hitTest` requested as optional
   (`true` = optional in `buildSessionInit`); `grabbing` and `environmentRaycast` kept for
   the grab and placement probes.
4. **Dispose the world on every AR exit.** On session end the client calls
   `world.destroy()`, `renderer.dispose()`, `renderer.forceContextLoss()` and removes the
   canvas; the next entry creates a fresh world. Teardown is deferred one task after the
   visibility change so IWSDK finishes its own session-end work first.
5. **Starter demo content replaced in place.** The scene keeps its path and the
   `IBLGradient`/environment/lights, but its stations are replaced by an M0 workstation
   (`workstation` → `probe-panel`, `grab-near`, `grab-distance`, `probe-audio`). The robot
   (remote jsDelivr glTF, `Robot` component and `RobotSystem`) and `PanelSystem` were
   removed; the starter remains available in the baseline commit `d7dd236`. All local
   catalog entries (studio/decor procedural assets, label/welcome UIKitML) are kept so the
   editor catalog is unchanged apart from the robot. Real-time shadows were disabled per the
   TESTING.md budget ("no real-time shadows by default").
6. **Placement probe uses raw WebXR hit testing via `World` helpers.**
   `world.requestHitTestSource({ space: viewer })` + `world.getHitTestResults()`; the
   workstation root is moved, never the tracked camera. Floating placement is computed from
   the head pose on session start and on "漂浮 Float"; it does not depend on hit testing.
7. **`?ar=preload` query parameter** prepares (never enters) AR automatically. It exists
   for the managed emulator and MCP tools, which need a `World` to inspect; ordinary visits
   never load the AR chunk.

## Editor / tooling limitations found

- The UIKitML editor preview and the first runtime frame render the probe panel with UIKit's
  default Inter atlas, so Chinese glyphs are missing there and the console logs
  "Missing glyph info" warnings until `ProbeSystem` applies the CJK atlas. The build logs a
  matching IWSDK "font coverage" warning for `avmt-probe.uikitml`. See ADR 0003.
- `npx @iwsdk/cli` browser/ECS tools need a live `World`; with lazy AR they only work after
  Prepare (or `?ar=preload`).
- In the IWER emulator the emulator's own canvas covers the page during a session, so the 2D
  overlay "退出 / Exit AR" button cannot be clicked there. Exiting through the in-AR panel
  button or the system/emulator exit works. On Quest the page is not visible in-session.
- `vite preview` serves HTTPS with the IWSDK local certificate (the plugin applies to preview).
