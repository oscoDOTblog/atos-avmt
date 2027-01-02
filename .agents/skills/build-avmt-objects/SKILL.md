---
name: build-avmt-objects
description: Create and refine original 3D vocabulary objects, people and phrase scenes with matching text-free 2D cards for A Very Mandarin Time (AVMT, atos-avmt), from word to concept art to a Quest-ready model. Use for Mandarin lesson props, character sheets and word sketches, scenes that show who is speaking, Chinese painting-inspired Blender recipes, GLB asset batches and checking whether a learner can distinguish similar concepts on web and Quest AR.
---

# Build AVMT Objects

This skill holds what only AVMT needs: its words, look, cards and app rules. The general steps come from the shared skills. Install them together:

```sh
npx skills add oscoDOTblog/osco-skills --skill build-avmt-objects model-from-concept-art direct-xr-art build-xr-assets audit-xr-glb
```

| Step | Skill |
| --- | --- |
| 1. Pick the words and their lookalikes | This one |
| 2. Draw the concepts and agree on them | model-from-concept-art |
| 3. Build and refine | model-from-concept-art with build-xr-assets |
| 4. Check colors, then merge and check the file | direct-xr-art, build-xr-assets, audit-xr-glb |
| 5. Make the cards and test the lookalikes | This one |
| 6. Hand over, or add to the app | This one |

**Sketches only, or anything with people in it?** Read [people-and-scenes.md](references/people-and-scenes.md) first. It covers character sheets, word sketches and scenes that stand for a phrase.

If one of the shared skills isn't installed, follow the same step by hand and say what couldn't be checked. Keep generation in the authoring environment. A skill can't switch models, so the caller picks the model.

## 1. Pick the words

- Resolve the words, the output wanted and the branch. Read [avmt.md](references/avmt.md) for catalog work or repository access. For a full batch, list the current model IDs. Offline, use the starter set in [direction.md](references/direction.md) and label the catalog unverified.
- Default to standalone draft assets. A request for a model alone leaves the app unchanged.
- For each word, note one outline cue, one identifying detail and its closest wrong answer, such as apple and tomato.

## 2. Draw the concepts

Use [project.json](references/project.json) as the project's settings. The first two objects get the full rounds and set the style. After that, draw six words per sheet with two options each, and let the user choose the whole sheet at once. Pick two very different shapes for the first two.

Follow [direction.md](references/direction.md), and add these to every prompt:

- One object on a plain background, with no writing, seals or scenery. All text stays in the app.
- **Draw the closest wrong answer beside it, in gray and at card size.** If they can be confused as pictures, change the concept now. A model won't fix it.

The [apple](assets/apple.png) and [book](assets/book.png) show the framing and level of detail. The direction, palette and pictures are proposals until the user approves a family.

## 3. Build and refine

- Build real geometry in Blender: metres, Z up in Blender and Y up in the GLB, origin at the center of the base unless the use needs another pivot. Use closed shapes, named opaque materials from [ink.json](references/ink.json), and an editable recipe.
- `apple` and `book` have finished recipes, with commands below. For any other word, write a new recipe with `build(level, rng)`, or adapt the examples in the work area. Leave the installed examples unchanged. If you run the examples through build-xr-assets' exporter, set `AVMT_KEY` and use `lod0.glb` for the card.
- Set `role` in each `target.json`: `word` for an object, `person` for one figure, `scene` for two people with props. Six word options and a prompt can be in view together, which is why that limit is low. A question with scenes shows at most four and a prompt. Add simpler versions or sockets only when they're useful.

## 4. Check, then get it ready for the headset

1. Run direct-xr-art's `style.py` with `--project AVMT --profile` and the chosen palette. Do this first, because merging replaces the material names.
2. If the object has textures, compress them to KTX2, before merging and not after.
3. Merge the draw calls with build-xr-assets' `merge-draws.mjs`. The apple goes from 3 to 1.
4. Run audit-xr-glb on the merged file for size, triangles, materials and a Three.js preview.

If Blender isn't available, deliver the recipe and say which files haven't been built.

## 5. Make the cards and test the lookalikes

1. Render text-free cards from the exported GLBs with the commands below. Check both views for clipping, seams, floating pieces and reversed faces.
2. Look at the small version on light and dark tiles, then compare each lookalike pair with the color removed. Fix unclear cues in the geometry and render again.
3. Mark anything uncertain for a learner to judge.

## 6. Hand over

Return one folder per word: the GLB, merged GLB, `.blend`, recipe and what it needs, the approved concept, transparent card, reverse view, and a short record. The record holds the concept ID, proposed status, dimensions, pivot, camera, palette revision, measured cost and checks still open. Keep authoring files out of `public/`. To add an object to the app, follow [avmt.md](references/avmt.md).

## Run the starters

Set S to this skill directory and OUT to a new working directory. Run in a shell with Blender 4.x or later and Cycles available. Use fresh destinations for each pass.

```sh
set -e
for key in apple book; do
  dir="$OUT/$key"
  blender -b --factory-startup --python-exit-code 1 -P "$S/scripts/examples.py" -- "$key" "$dir"
  elevation=23
  if [ "$key" = book ]; then elevation=42; fi
  for angle in 30 210; do
    blender -b --factory-startup --python-exit-code 1 -P "$S/scripts/card.py" -- \
      "$dir/$key.glb" "$dir/$angle.png" --azimuth "$angle" --elevation "$elevation"
  done
done
```

Use scripts/card.py independently on other static, self-contained visual GLBs. It frames the projected vertices at 82% of a transparent 256 px square and prints measurements in GLB axis order. Azimuth zero looks from +Z. Select the clearest angle for the card. A flat book usually benefits from greater elevation. Keep the opposite view for review. Preserve scripts/ and references/ relative paths when handing off the example recipe.
