# ADR 0003 — Bundled Simplified Chinese font for DOM and spatial UI

- Status: Accepted for M0 probe; production atlas strategy due in M1
- Date: 2026-12-01

## Context

UIKit's default MSDF font (Inter) has no CJK glyphs, and UIKitML does not fall back to
system fonts. In `@drawcall/uikitml` as shipped with IWSDK 1.1.0, a UIKitML `@font-face`
must point at a `.ttf` and is generated with `TTFLoader`'s default charset (basic Latin
only), so it cannot supply Chinese glyphs.

## Decision

- Bundle one font for both clients: `public/fonts/avmt-sc-subset.otf`, a subset of
  **Noto Sans CJK SC Regular** (SIL OFL 1.1, notice in `public/fonts/LICENSE-NotoSansCJK.txt`).
  The `.ttc` face index **2** is SC; face 0 is JP and draws several Hanzi with Japanese
  forms, so it must not be used.
- `npm run font:subset` (`scripts/subset-cjk-font.mjs`, harfbuzzjs) rebuilds the subset from
  every CJK character in `docs/`, `src/` and `public/ui/` plus Latin, pinyin tone marks and
  CJK punctuation (404 code points, 108 KiB at M0). Re-run after adding Chinese strings;
  `tests/unit/glyph-coverage.test.ts` fails when a used character is missing.
- 2D: CSS `@font-face 'AVMT SC'` first in the font stack, system CJK fonts after it.
- AR: `ProbeSystem` calls `UIKit.TTFLoader.loadAsync([{ url, charset: AR_CHARSET }])` once
  per page and applies the resulting family to `#probe-root` via `setProperties`. The CFF
  `.otf` worked with the bundled MSDF generator in the emulator.

## M1 update (2026-12-02)

- The probe panel was replaced by `public/ui/avmt-workstation.uikitml`. `PanelSystem` loads the
  font through `src/clients/ar/ui/spatial-font.ts` (once per page, reused across AR sessions)
  and applies it to `#ws-root`.
- `AR_HANZI` in `src/clients/ar/ui/ar-charset.ts` is the set of Hanzi used by the workstation
  panel and AR sources (81 characters); `glyph-coverage.test.ts` fails when a new one is
  missing from it or from the subset.
- The subset now has 517 code points (150.5 KiB). The atlas is still generated at runtime;
  build-time pre-generation remains open (no supported UIKitML path found in IWSDK 1.1.0).

## Consequences / follow-up

- Runtime MSDF generation downloads a ~456 kB worker + WASM and costs startup time on Quest
  (not measured). **Resolved 2026-12-03 ([ADR 0009](0009-spatial-layout-and-font-loading.md)):**
  `npm run font:msdf` pre-generates the atlas (`public/fonts/avmt-sc-msdf.json` + `.png`).
- The atlas has a fixed size, and the generator does not complain when glyphs no longer fit: it lists
  them past the edge, and they draw as blank blocks. Week 2 did this to 53 glyphs. **Resolved
  2026-12-23:** the atlas is 1024×2048, and `font:msdf` and `glyph-coverage.test.ts` fail when a glyph
  lies outside it.
- First panel layout happens before the atlas exists (editor preview never gets it), which
  logs "Missing glyph info" warnings. **Resolved at runtime (ADR 0009):** Chinese text stays
  hidden until the atlas is ready. The editor preview still lacks the glyphs, and the build's
  UIKitML font-coverage warning remains.
- Glyph presence is proven by `cmap` checks and emulator rendering only; legibility on Quest
  spatial UI and real 2D devices is a manual gate (A12).
