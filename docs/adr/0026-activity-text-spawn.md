# ADR 0026 — Activity text decodes into place

- **Status:** Proposed, 2026-12-24 (owner request: animate text into the activities like the menu of the atos.to site). Merging the pull request accepts it.

## Decisions

1. **The effect.** Text slides in from the left out of a blur while random letters settle into it from left to right. The timing follows `decodeMenu()` and `.site-menu` in `atos-to-web`: 460 ms per text, 80 ms between texts in a group.
2. **Where.** The activity's title; the word, its variants and pinyin in Object Discovery; written answers, their pinyin and the named answer in questions; the numbers found in Number Order; pinyin in writing.
3. **Not in memory cells.** Study and peek time is limited, so the layout must be readable at once.
4. **Random letters are Latin letters and digits.** A wrong Chinese character is never shown to a beginner, even briefly.
5. **The real text stays in the page.** `v-spawn` (`src/clients/web/text-spawn.ts`) only writes a `data-spawn` attribute, which CSS draws over the hidden text. Layout, Vue and screen readers see the final text from the start.
6. **It never blocks.** Answers can be pressed while they settle. Reduced motion, from the setting or the device, shows the text at once.
7. **One on/off toggle in Settings.** 动画 / Animations replaces the three-way Motion list and controls every animation, not only this one. The stored field is still `reducedMotion`: it follows the device until the toggle says otherwise, and setting the toggle back to what the device asks for follows the device again.

## Consequences

- When the prompt is a picture, the response clock starts as the answers appear, so up to about half a second of a first response time can be the animation. Spoken prompts are not affected in the same way: the answers settle while the word plays. Decide whether to correct for this before response times are compared (M4).
- AR is unchanged. Its panel text is drawn by UIKit, not CSS, so it needs its own version.
