# AVMT authoring and adoption

This project copy is adapted from [osco-skills PR 9 at 1a44584](https://github.com/oscoDOTblog/osco-skills/tree/1a445847378b3747cc5099acda87bfc09a6442fd/skills/web-3d/build-avmt-objects). Keep its local curriculum and review guidance when updating. The three shared art tools are pinned in skills-lock.json.

## Choose the output

Read AGENTS.md, AGENT_CONTEXT.md, the applicable scoped instructions and the owning documents in docs/ before making changes. Check the current branch, active milestone and actual vocabulary and asset records under src/content/data/. The [lesson plan](../../../../docs/CONTENT_GUIDE.md) includes future work.

- **Concept art.** Follow [ADR 0019](../../../../docs/adr/0019-textbook-alignment.md) for scope. Create original scenes using the lesson order only. Keep textbook materials out of the repository. Preserve existing Week 1 pictures, count dots and writing data.
- **People, relationships and actions.** Introduce the speaker before relatives. Compare poses in context and avoid relying on clothing alone. For motion, follow [ADR 0017](../../../../docs/adr/0017-demonstrations.md). The last frame needs to work for reduced motion. Keep discovery scenes distinct from assessment options.
- **Concrete objects.** Follow [ADR 0015](../../../../docs/adr/0015-original-vocabulary-objects.md) and check [the inventory](../../../../docs/3D_MODELS.md). Use scripts/objects/build.py and ink.json for the starter family, studies.py and study-ink.json for the study collection. Use the repository recipes for regeneration. The bundled apple and book are standalone examples.
- **New content packs.** Consult [ADR 0018](../../../../docs/adr/0018-content-packs.md) and the current content guide before proposing IDs. Keep all authoring offline.

## When adoption is requested

1. Verify the study with `python3 scripts/objects/check_studies.py`. Review art/vocabulary/<key>/ and the matching model and card. Use `python3 scripts/objects/adopt.py <key>` for a selected study. Check public/assets/models/, public/assets/cards/, src/content/data/object-manifest.json and the matching vocabulary entry with `object: true`. Preserve provenance and review status. A study alone never creates a lesson.
2. Keep original dimensions and matching camera angles. Preserve lazy AR loading, flat memory grids and captioned cards, card flips and fallback pictures. Check 2D and AR with the model and card each unavailable. Never put review sheets in public/.
3. Follow docs/TESTING.md. Run `npm run check` and applicable activity, offline and device tests. Record unresolved visual confusions and independent language review. Report actual Quest checks separately from browser previews.
