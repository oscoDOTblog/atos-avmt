# ADR 0005 — SAO default theme and 2D colour-scheme presets

- Status: Accepted (owner decision, 2026-12-02)
- Date: 2026-12-02
- Scope: 2D client only. The AR workstation panel keeps its M1 jade colours. *Superseded 2026-12-04 by [ADR 0014](0014-ar-design-parity.md): both clients use these presets, and the scheme and appearance are shared settings.*

## Context

The owner added the `sao-ux-web` design skill (`npx skills add oscoDOTblog/skills
--skill sao-ux-web`; files in `.agents/skills/sao-ux-web/`, linked from
`.claude/skills/` and `skills/`, pinned by `skills-lock.json`). The owner asked
for a colour setter in Settings and chose:

- **Preset schemes**, not free colour pickers.
- **SAO as the new default**, which replaces jade/ivory as the default 2D visual
  identity (V1_IMPLEMENTATION.md §2.3 and the §4 decision table).

## Decision

1. `WebSettings.colorScheme` (`settings/2d`) is `'sao' | 'jade'`, defaulting to `'sao'`.
   Records saved before this field existed load with the default; an unknown
   value makes the record invalid, as for every other field.
2. Settings → 显示与辅助功能 / Display has a 颜色主题 / Color scheme switcher with
   two presets, each shown with its primary and secondary swatch:
   - 琥珀 / Amber (SAO): primary amber `#f5a800`, secondary charcoal `#2f2f33`.
   - 玉绿 / Jade: primary jade `#4e7258`, secondary bronze `#8a6232`.
   - Five more HUD presets were added later; see the update below.
3. The scheme is applied as `<html data-scheme>`. `index.html` starts with `sao`,
   so first paint matches the default. `theme.css` keeps the jade rules as the
   base and adds the SAO look in a separate section:
   - charcoal page with an amber glow and side rail;
   - light panels with amber top edges and corner cuts;
   - amber diamonds before titles;
   - condensed uppercase Latin labels;
   - clipped buttons with an inset focus ring;
   - round dial switchers;
   - a skewed loading bar.
   Pinyin is never uppercased.
4. The browser `theme-color` follows the scheme. The PWA manifest and icons use
   the SAO default: charcoal with an amber 中.

## Update (2026-12-02): five more presets

At the owner's request, five presets were added. They use the SAO (HUD) shape
language with different colours; Jade keeps the classic rounded layout.

- `data-look` (`hud` | `classic`) now selects the shapes, and `data-scheme`
  selects only the colours. Hard-coded amber in the HUD rules became tokens:
  `--accent-fill`, `--panel-accent`, `--hud-rail-end`, `--hud-glow` and `--hud-strip`.
- The scheme picker is now a grid of preview tiles. Each tile has the preset's
  backdrop, a primary bar and a visible radio, so the choice is not shown by
  colour alone.

| Preset | Fill (primary) | Backdrop (secondary) | Panel accent | Ink on fill |
|---|---|---|---|---|
| 琥珀 Amber (SAO, default) | `#f5a800` | `#2f2f33` | `#8a5a00` | 7.7:1 |
| 樱花 Sakura | `#ff7aa8` | `#2e2730` | `#a8285a` | 6.3:1 |
| 天青 Azure | `#5cb8ff` | `#232a36` | `#1a5f99` | 7.1:1 |
| 翡翠 Emerald | `#34d399` | `#222c29` | `#0f6b4c` | 8.0:1 |
| 朱红 Vermilion | `#ff7448` | `#2e2624` | `#a8381a` | 5.7:1 |
| 紫罗兰 Violet | `#b794ff` | `#29263a` | `#6a3fc4` | 6.4:1 |
| 玉绿 Jade (classic) | `#4e7258` | `#8a6232` (bronze) | — | ivory on jade 4.8:1 |

Every panel accent is at least 5.4:1 on the light panel (`#f4f4f5`) and 4.6:1 on
the panel control fill (`#e3e3e7`). Page text is at least 12:1 and muted text
at least 6.0:1 on every backdrop. The skill's "never cyan"
rule applies to the SAO preset itself; Azure is a separate, owner-requested preset.

## Update (2026-12-02): light/dark mode

- `WebSettings.appearance` is `'system' | 'light' | 'dark'`, defaulting to `'dark'`
  so the SAO identity stays charcoal. A header button flips light and dark;
  Settings → 外观 / Appearance also offers System, which follows
  `prefers-color-scheme` live.
- The app writes the resolved mode to `<html data-mode>`. CSS no longer uses the
  OS media query: Jade's dark palette applies under `[data-mode='dark']`.
- HUD light mode uses a pale page (`#e7e8ec`), white panels (`#fbfbfc`) and ink
  text. Fills stay bright, with ink text on them. Page lines, focus rings and
  highlight text use each preset's deep `--panel-accent` (≥ 4.8:1 on the page).
- `theme.spec.ts` checks contrast for all 7 presets × 2 modes. It also checks the
  header toggle, persistence, and that System follows an OS change.
- Behaviour change: Jade previously followed the OS. Like every preset, it now
  defaults to dark until the user picks Light or System.

## Update (2026-12-02): true dark mode and Classic

- Owner feedback: in dark mode the cards stayed bright, so the toggle seemed
  to change only the background. **Dark** now means dark cards with the SAO
  shapes: cuts, coloured top edges, diamonds, the rail and HUD type.
  - The page darkens to 65% of the preset backdrop.
  - Cards are the backdrop mixed with 7% white; controls on cards with 14%.
  - Text is light and accents use the bright fill colour.
- The original split (light cards on the dark backdrop) is kept as a fourth
  appearance, **经典 / Classic**. The header button treats Classic as dark.
  Jade has no split look, so its Classic is the same as its Dark.
- The writing sheet stays light in every theme (`--sheet`) so dark ink shows.
- `theme.spec.ts` covers 7 presets × Dark/Light/Classic and checks that dark
  cards really are dark.

## Deviations from the skill (accessibility)

- Text on amber fills is ink `#232529` (7.7:1), not white (2.0:1).
- Amber used as text, lines or focus rings on light panels is `#8a5a00` (5.4:1).
- The skill's glow on hover and focus (`drop-shadow` on clipped elements) is
  clipped away by `clip-path` itself. Focus is an inset 3px ring instead.
- The LinkStartLoader's "LINK START" wording is not used. The bilingual
  加载中 / Loading text keeps the skewed sweep bar only.

## Consequences

- Jade's primary was darkened from `#54795e` to `#4e7258`. Ivory on the old value
  measured 4.35:1, below AA. Locked nav items are no longer dimmed (3.5:1).
- `tests/e2e/theme.spec.ts` checks the default scheme and persistence of the
  choice. It also measures rendered text contrast (≥ 4.5:1) on every screen for
  all seven presets, plus Jade on a dark OS setting.
- A user who picked Jade sees one SAO frame until IndexedDB settings load.
- On-device colour and legibility review (tablet, Quest Browser 2D) is still manual.
