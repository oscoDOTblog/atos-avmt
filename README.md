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

**[三维图集 / 3D Gallery](GALLERY.md)** · Open **Home → 3D Gallery** or visit
`/gallery.html` on the running site to explore the objects, cast and motion studies.
Each collection can be saved as a standalone offline HTML viewer.

Product scope, milestones and status live in
[docs/V1_IMPLEMENTATION.md](docs/V1_IMPLEMENTATION.md) (current milestone: M3,
writing and the three-day slice; the M1, M2 and M3 gates are open pending
physical-device checks, owner review and novice playtests). `src/index.ts` mounts the Vue 2D client;
the IWSDK AR client in `src/clients/ar/` is loaded only after the user selects
准备空间模式 / Prepare spatial mode, then entered with a second click.

```sh
npm run typecheck   # vue-tsc
npm test            # Vitest unit tests
npm run build       # production build (dist/)
npm run lint        # ESLint (includes client/core import boundaries)
npm run check       # typecheck + lint + unit tests + content checks + build + content packs
npm run content:validate  # check the lesson catalog
npm run content:build     # write content packs into dist/ (build first; -- --release refuses drafts)
npm run test:e2e    # Playwright against dist/ served on http://127.0.0.1:4180 (build first)
npm run serve:dist  # serve dist/ the same way, to try the PWA/offline shell
npm run icons       # regenerate public/icons/ PNGs
npm run font:subset # rebuild public/fonts/avmt-sc-subset.otf after adding Chinese text
```

In the managed browser the app starts in 2D. Open `/?ar=preload` (or press
Prepare spatial mode) so the IWSDK world exists before using runtime, ECS or XR
CLI/MCP tools. The scene `public/scenes/main.iwsdk.scene.json` holds the AR
workstation (navigation panel `public/ui/avmt-workstation.uikitml`, activity
mount with a tutorial target ring and two grab objects, writing and feedback
mounts). Routes: `/`, `/foundations`, `/settings`, `/progress`, `/tutorial`,
`/writing` and the locked learning routes. Add `?debug=1` to show the diagnostics panel in a
production build. The 2D default theme follows the `sao-ux-web` design skill
(Settings → Color scheme switches to Jade; ADR 0005). The service worker is registered only in production builds and
must be served from the origin root. Decisions: [docs/adr/](docs/adr/); test evidence:
[docs/test-results/](docs/test-results/).

## Deployment

Pushes to `main` deploy to https://avmt.atos.to, and pushes to `dev` to
https://avmt-dev.atos.to. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## IWSDK references

- Minimal scene walkthrough: https://iwsdk.dev/guides/01b-minimal-scene.html
- XR-enabled projects — IWER emulator controls: https://iwsdk.dev/guides/02-testing-experience.html#iwer-controls
