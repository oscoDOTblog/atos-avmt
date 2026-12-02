# IWSDK App

This project uses `iwsdk.config.json` for declarative scene, asset, component,
XR, and emulator configuration. Application systems remain explicit in
`src/index.ts`.

```sh
npm install
npm run dev
```

Use the Runtime and Editor controls in the managed browser to switch between
the running experience and its authored scene.

## A Very Mandarin Time (AVMT)

Product scope, milestones and status live in
[docs/V1_IMPLEMENTATION.md](docs/V1_IMPLEMENTATION.md) (current milestone: M0,
blocked on physical-device checks). `src/index.ts` mounts the Vue 2D client;
the IWSDK AR client in `src/clients/ar/` is loaded only after the user selects
准备空间模式 / Prepare spatial mode, then entered with a second click.

```sh
npm run typecheck   # vue-tsc
npm test            # Vitest unit tests
npm run build       # production build (dist/)
npm run check       # typecheck + unit tests + build
npm run test:e2e    # Playwright against dist/ (run npm run build first)
npm run font:subset # rebuild public/fonts/avmt-sc-subset.otf after adding Chinese text
```

In the managed browser the app starts in 2D. Open `/?ar=preload` (or press
Prepare spatial mode) so the IWSDK world exists before using runtime, ECS or XR
CLI/MCP tools. The scene `public/scenes/main.iwsdk.scene.json` holds the M0
workstation probe (panel `public/ui/avmt-probe.uikitml`, two grab probes and an
audio node). Decisions: [docs/adr/](docs/adr/); test evidence:
[docs/test-results/](docs/test-results/).

## IWSDK references

- Minimal scene walkthrough: https://iwsdk.dev/guides/01b-minimal-scene.html
- XR-enabled projects — IWER emulator controls: https://iwsdk.dev/guides/02-testing-experience.html#iwer-controls
