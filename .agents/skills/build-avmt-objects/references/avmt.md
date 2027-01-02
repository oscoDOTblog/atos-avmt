# Working in A Very Mandarin Time

Use [atos-avmt](https://github.com/oscoDOTblog/atos-avmt). Work goes to `dev` by pull request, and `main` is production. Written against `dev` at 0b9bb74 (2026-12-31), so check paths against the current code.

AVMT builds its own models. ADR 0015 replaced the earlier plan to use Poly Pizza.

## Before changing anything

Read AGENTS.md, AGENT_CONTEXT.md and the documents in `docs/` that own the topic. Then look at the real records in `src/content/data/`: `vocabulary.ts` for words and `phrases.ts` for phrases.

| Making | Follow | Source files |
| --- | --- | --- |
| Objects | ADR 0015, `docs/3D_MODELS.md` | `scripts/objects/`, `art/vocabulary/` |
| People and scenes | ADR 0019 and 0033, [people-and-scenes.md](people-and-scenes.md) | `scripts/cast/`, `art/characters/` |
| Movement | ADR 0017 and 0029. The last frame has to work alone for reduced motion | `scripts/motion/`, `art/motion/` |

- Keep the pictures, counted dots and written forms that Week 1 already uses.
- Never commit textbook pages, pictures or dialogue. Only the lesson order comes from the book.
- Generate everything offline. The app never makes art at runtime.
- A finished model doesn't create a lesson. Adding one is a separate request.

## Add a model to the app

Only when the user asks for it.

1. **Check the files.** `python3 scripts/objects/check_studies.py` for objects, `python3 scripts/cast/verify.py` for people and scenes.
2. **Publish.** `python3 scripts/objects/adopt.py <key>` for an object. For people and scenes, add the key to `MODELS` in `scripts/objects/adopt_cast.py`, then run it with `art/characters`. AR accepts only lowercase letters and hyphens in a key, so `13-i-student` became `phrase-i-student`. Check that the scripts changed only the files you meant.
3. **Connect it.** An object needs `object: true` on its word. Leave the review as draft until someone has actually reviewed it.
4. **Add it to the gallery.** Objects go in `scripts/gallery/object-groups.json`, and people and scenes in `cast-labels.json`. To show one first under New assets, add it to `scripts/gallery/featured/selection.json`. Update the counts in GALLERY.md and `tests/e2e/gallery.spec.ts`.
5. **Update the fonts if there are new Chinese characters.** Run `npm run font:subset` for the app. The New assets page has its own small font, `scripts/gallery/featured/HZ.otf`, which also needs them. Use the Simplified Chinese face of Noto Sans CJK, because the Japanese one draws some characters differently.

## Keep working

- The card and the model use the same viewing angle, and the GLB keeps its real size in meters.
- AR loads models only when needed. Memory cards and pictures with captions stay flat.
- If a model or card can't load, a picture still shows. Test each one missing.
- A scene that loses its meaning when turned, such as 左 and 右, ships as a card only.
- No physics or moving shadows in V1.

## Before handing over

Run `npm run check`, then the browser, offline and AR tests that `docs/TESTING.md` asks for. Look at the result at phone width too. Report blank tiles, answers the picture gives away, and anything not tried. Emulator results don't count as a Quest test, and your own look doesn't count as a learner's.
