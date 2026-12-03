# ADR 0005 — SAO default theme and 2D colour-scheme presets

- Status: Accepted (owner decision, 2026-12-02)
- Date: 2026-12-02
- Scope: 2D client only. The AR workstation panel keeps its M1 jade colours.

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
  SAO, Jade on a light OS setting and Jade on a dark OS setting.
- A user who picked Jade sees one SAO frame until IndexedDB settings load.
- On-device colour and legibility review (tablet, Quest Browser 2D) is still manual.
