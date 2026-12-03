# ADR 0002 — M0 test tooling and dependencies

- Status: Accepted for M0
- Date: 2026-12-01

## Added dependencies

| Package | Kind | Why |
|---|---|---|
| `vue` | runtime | 2D client (ARCHITECTURE.md §1.1) |
| `@vitejs/plugin-vue`, `vue-tsc` | dev | SFC build and type checking (`npm run typecheck` now runs `vue-tsc`) |
| `vitest` 3.2.x | dev | Unit tests (`npm test`) |
| `fake-indexeddb` | dev | IndexedDB repository tests without a browser |
| `@playwright/test` 1.65.2 (exact) | dev | Production-build E2E; pinned to the preinstalled Chromium build |
| `harfbuzzjs` | dev | Font subsetting script (ADR 0003) |

No UI library, state library, schema library or router was added; M0 does not need them.

## M1 update (2026-12-02)

- Added dev dependencies `eslint` 9, `@eslint/js`, `typescript-eslint`, `eslint-plugin-vue` and
  `globals` for `npm run lint` (flat config `eslint.config.js`). `npm run check` is now
  typecheck + lint + unit tests + build. Import-boundary rules are enforced by both lint and
  `tests/unit/boundaries.test.ts`.
- E2E now serves `dist/` with `scripts/serve-static.mjs` over HTTP on 127.0.0.1:4180 instead of
  `vite preview` (HTTPS with the self-signed dev certificate blocks service-worker
  registration). See ADR 0004.
- `.github/workflows/ci.yml` runs `npm ci`, `npm run check` and `npm run test:e2e`.

## Deviations from TESTING.md

- **Vitest 3.2 instead of 4.x.** `npm install -D vitest@^4.1.12` crashes npm 10.9.2's
  arborist (`Cannot read properties of null (reading 'edgesOut')` in `#loadPeerSet`).
  Vitest 3.2.7 supports Vite 7 and installs cleanly. Revisit with a newer npm.
- **No `npm run lint` at M0** (added in M1, see above). Adding ESLint and its plugins was deferred to M1 (CI). The
  import-boundary rules that lint would enforce are covered by
  `tests/unit/boundaries.test.ts` (core has no DOM/framework/SDK imports; the web client
  never imports the AR client or IWSDK; the composition root loads AR only dynamically).
- **No `content:validate`.** No content exists yet (TESTING.md allows skipping before content).
- At M0 `npm run check` = typecheck + unit tests + build. `npm run test:e2e` runs separately and
  needs a fresh `npm run build`.
- Unit tests use `vitest.config.ts` (no plugins) so they never load the IWSDK dev plugin.
