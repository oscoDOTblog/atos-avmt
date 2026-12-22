---
name: build-avmt-objects
description: Draft character sheets and word illustrations, or create and refine original 3D vocabulary objects and matching text-free 2D cards for A Very Mandarin Time (AVMT, atos-avmt). Use for Mandarin lesson props, Chinese painting-inspired Blender recipes, GLB asset batches and checking whether a learner can distinguish similar concepts on web and Quest AR.
---

# Build AVMT Objects

Use Astra 6.3 High when selected by the caller. Keep generation in the authoring environment. A skill invocation does not switch models.

## Image drafts

For a request for sketches, character sets or concept images, stop after this section.

1. Read [the project guidance](references/avmt.md) and compare the requested set to the current lesson plan. Distinguish people, written characters and words. Identify which already have a picture or demonstration.
2. Use [the character sheets](../../../docs/art/character-sets/README.md) for cast continuity and [the object studies](../../../docs/art/vocabulary-concepts/README.md) for props. Generate original, text-free images. Keep one clear gesture per panel, consistent proportions, broad shapes and a warm paper background. For contrasts, keep the cast and framing steady and vary the teaching cue.
3. Inspect each panel for identity, hand contact, relative age, counts and direction at card size. Pair abstract words with context. Flag anything that needs audio or motion to read clearly.
4. Put numbered sheets and a reading key under docs/art/ for review. Record the proposed word, existing fallback, review questions and provenance. Keep the runtime catalog and production art untouched.

## Models and rendered cards


1. Resolve the requested concept, desired output and branch. Read [AVMT integration](references/avmt.md) for catalog work or repository access. Default to standalone draft assets. A request for a model alone leaves the application unchanged. For a full batch enumerate current model IDs. When offline, use [the proposed direction](references/direction.md) for the known starter set and label the catalog unverified.
2. Read [direction.md](references/direction.md). Pick one silhouette cue, one identifying detail and the nearest possible confusion for each concept. Start with [ink.json](references/ink.json) unless the user or an approved family overrides it. Compare the [apple](assets/apple.png) and [book](assets/book.png) for framing and level of detail. Treat these as proposals. For a batch, inspect two different shapes first, fix shared issues, then finish all requested items.
3. Build real geometry in Blender 4.x. Use metres, Z up in Blender, Y up in GLB and a stable base-centred origin unless the use requires a different pivot. Keep named opaque materials, closed volumes, an editable recipe and reproducible settings. Prefer a single lightweight mesh set for a small card. Add LODs or sockets only when useful. Keep all writing in the UI.
4. For the included examples run the commands below. For any other key write a new recipe in the work area. Adapt the example's geometry, function dispatch and palette path, or use build-xr-assets with build(level, rng). Keep the installed examples unchanged. For a recipe using the shared exporter, pass AVMT_KEY explicitly for these examples, use its lod0.glb as the card input and name the delivery copy after the key.
5. Render text-free cards from the exported GLBs. Inspect both views for clipping, seams, floating pieces, reversed faces and recognizability. Check the small silhouette on light and dark tiles and compare confusable pairs with color removed. Correct ambiguous cues in the geometry and rerender. Report uncertainty pending learner review.
6. Use direct-xr-art's style.py with --project AVMT and --profile pointing at the chosen JSON. Use audit-xr-glb for Three.js previews, dimensions, triangle counts, materials and draw calls when available. Inspect the actual runtime for integration work. Record missing checks precisely. If Blender is absent, deliver the recipe and identify which files remain unbuilt.
7. Return a folder per key with the GLB, editable .blend, recipe and its dependencies, transparent card, reverse preview and a short record of concept ID, proposed status, inputs, dimensions, pivot, camera, palette revision, measured cost and outstanding checks. Keep authoring files out of public/. Follow [AVMT integration](references/avmt.md) for requested adoption.

## Run the starters

Set S to this skill directory and OUT to a new working directory. Run in a shell with Blender 4.x and Cycles available. Use fresh destinations for each pass.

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
