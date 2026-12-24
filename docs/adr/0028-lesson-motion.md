# ADR 0028 — Demonstrations and market feedback

Proposed on 2026-12-24 for the Foundations art expansion. Merging the pull request accepts this decision.

## Decisions

- Give 16 more concepts a turnable model and a card rendered from it. Reuse the soil and field studies. Keep the imported illustrations as fallbacks. Replace the lesson cup and bottle with versions showing water so learners can identify the container in [Mandarin Market](0027-mandarin-market.md).
- Play 23 short demonstrations in Object Discovery. A separate [manifest](../../src/content/data/motion-manifest.json) maps concept IDs to clips. In particular, 吃 uses the eat clip while 饣 keeps its own illustration, model and pronunciation. Family introductions remain gallery studies.
- Use one playback clock per instance. Frame the full movement, play once and hold. Pause with the activity and restart on replay. Reduced motion shows the end pose immediately. On load failure retain the underlying visual. The web greeting can still use the [vector demonstration](0017-demonstrations.md).
- Keep answers still. The 24th clip shows the vendor receiving a basket only after a correct submission. A wrong basket still shows the correction. Feedback never gates Next. Orders, progress, hints, speech and scoring are unchanged.
- Keep the GLBs lazy. Lesson packs group motion with 3D assets and include the market pictures with shared assets. Generate the self-contained gallery separately from the app shell.

## Review before release

Check with Mandarin speakers and first-time learners, especially the repeated right-hand gesture for 又, the abstract 示 and the contrast between 钅 and 金. Verify that the held poses make sense with motion off. On physical Quest, check frame time, card legibility, hand and controller input, audio timing, pause and replay, and advancing during the handoff. Browser playback and geometry counts alone cannot establish headset performance.
