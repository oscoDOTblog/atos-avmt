# ADR 0015 — Original vocabulary objects and matching cards

Accepted by the owner on 2026-12-20 for AVMT object sourcing. Supersedes decision 3 of [ADR 0006](0006-m2-content-sources.md) and the related Poly Pizza backlog item in ADRs 0008 and 0011. The milestone gates remain open.

## Decision

Build original objects from editable, Astra-assisted Blender recipes. Each 2D picture comes from reimporting its exported GLB. This lets a beginner recognize the same object across screens and gives us control over cues such as the leaves in 茶 and the ripples under 水. The proposed palette in `scripts/objects/ink.json` pairs dark ink and warm paper with selective pigment colours. Use broad silhouettes and reserve precise detail for recognition, such as a thread binding on 书.

The first eight pairs cover 苹果、水、书、猫、狗、茶、香蕉、椅子. The [content guide](../CONTENT_GUIDE.md#41-content-generation-tooling) describes regeneration. Keep the recipes, GLBs, PNGs and their manifest in version control. Blender and generation tools run only at authoring time. The local AVMT-original records stay draft pending review.

**Amendment, 2026-12-22 (owner request).** Thirteen of the 30 studies in `art/vocabulary/` replace the dtp-manny pictures of words already in Week 1:

- Day 5: 日、月、火、木、雨、马、鸟
- Day 6: 门、刀、弓、衣、贝、糸

`scripts/objects/adopt.py` copies a study into `public/assets/` and the manifest; `art/vocabulary/` stays the source. The old picture remains the fallback. 月 and 香蕉 are now marked confusable, because both are yellow crescents, so they never share a question. The other 17 studies wait for lessons that use their words. Body parts, people, actions and abstract words keep their pictures.

## Runtime and review

- The 2D client draws a transparent card; Object Discovery shows the model itself, to turn and zoom ([ADR 0021](0021-2d-object-viewer.md)). AR loads the matching model lazily for eligible picture prompts and choices. Preserve the frame as the selection target and use the same viewing angles as the card.
- Keep memory grids and captioned pictures flat. Hide a model when its card turns over, disappears or changes. Ignore late loads for a different object. Preserve counted dots for quantities.
- Keep the picture during model loading or failure. An unavailable PNG falls back to the existing dtp-manny image where available, then the temporary emoji. Other imported pictures keep their existing source and attribution.
- Before approval, compare each pair at lesson size, check tea versus water and cat versus dog with a beginner, and test on Quest with each controller. Check visibility, selection, card flips and exit/re-entry on the headset. Browser tests alone cannot close these gates.
