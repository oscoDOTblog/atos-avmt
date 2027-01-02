---
name: model-from-concept-art
description: "Make a 3D object by settling on concept art first, then building it and refining it round after round against that picture, within a project's own Quest limits. Use when turning an idea, sketch, photo or concept image into a prop, vehicle, character or building for Three.js, IWSDK or WebXR, when the user points at something in a picture and says to make that, or when asked to keep improving a model in Persistent mode or with /goal. Not for small edits to an existing model, style rules for a whole set, or laying out scenes."
---

# Model From Concept Art

Agree on a picture, build it, then keep closing the gap. A picture settles the shape, color and wear that a written request leaves open, and it gives every later round something to be checked against.

This is the starting point whenever there's a picture or an idea. It uses the other skills if they're available: direct-xr-art for the project's style, build-xr-assets or build-xr-hero-assets for modeling, and audit-xr-glb for the final file.

[compare.py](scripts/compare.py) renders the model from the same angle as the concept and puts the two side by side. It needs Python Playwright, Pillow, Chrome or Chromium, and three (`npm i three`, in a scratch folder if the project doesn't use it). Set `SKILL` to this directory.

## 1. Read the project's settings

Each project keeps one `project.json` with its art files. If there isn't one, copy [the template](assets/project.json) and agree on the numbers with the user.

| Key | What it sets |
| --- | --- |
| `concepts.rounds` | How many pictures to show in each round. `[4, 3, 1]` is three rounds: 4 ideas, 3 versions of the winner, 1 clean picture. `[2, 1]` is a quick two |
| `concepts.fullRoundsFor` | Optional. Only this many objects get the full rounds, to set the style |
| `concepts.thenSheetOf`, `optionsEach` | After that, how many objects go on one sheet and how many options each gets. For big batches |
| `style` | The project's style rules from direct-xr-art, or `null` |
| `scene` | The whole scene's limits, counting both eyes |
| `roles` | Limits for one object by the part it plays, such as `hero`, `prop` or `crowd`, plus how close it's seen (`viewFrom`, in meters) and how many are in view (`copies`) |

If the user asks for more or fewer options on one object, do that without changing the file.

**For Quest, read [quest.md](references/quest.md) before drawing anything.** Some pictures can't run on a headset, and that's cheapest to fix while it's still a picture.

## 2. Settle the concept

Skip this if the user already has the picture.

| Round | Make | The user picks |
| --- | --- | --- |
| First | Ideas with clearly different outlines, not one idea in different colors | A direction |
| Middle | Versions of the chosen one. Repeat for each extra round | A winner, and what to change |
| Last | The object alone and whole, seen from a front corner, in even light on a plain background | Final approval |

- **Follow the project's style rules,** so an approved picture also fits the game.
- **Show each round and wait for the choice.** Picking the picture is the user's decision, and everything after it follows from it.
- **Ask for the hidden sides.** Once the picture is approved, use it as the reference for front, side and back views of the same object. Where they disagree with it, the approved picture wins.
- **Point out what can't be built,** such as parts that join nothing or lamps that don't match.
- **No image generator?** Write the prompts for the user to run, or ask for a sketch or photo.
- Use only pictures the user may use, and keep other people's art out of public repos.

If the picture is a whole scene, name the object you're about to make and confirm it. Give each object its own target.

## 3. Write the target

Save `target.json` beside the picture. Paths are relative to it.

```json
{
  "project": "../project.json",
  "role": "hero",
  "concept": "final.png",
  "crop": [0.25, 0.33, 0.75, 0.68],
  "view": { "azimuth": 46, "elevation": 7, "fov": 38 },
  "mustHave": [
    "Long hood, short cabin set back, roofline falling straight to the tail",
    "Wide grille with two round lamps each side, one smashed",
    "Hood crumpled and lifted at the front edge"
  ]
}
```

| Key | What to put |
| --- | --- |
| `role` | One of the project's roles. Its limits apply unless the target sets its own, such as `"maxTriangles": 60000` |
| `crop` | A tight box around the object, `[left, top, right, bottom]` from 0 to 1. The outline check depends on it touching the object on all four sides |
| `view` | The angle the picture was drawn from. Step 4 finds it |
| `mustHave` | 6 to 10 things people would miss, most important first |

Write each must-have so the answer is a plain yes or no. "Hood lifted at the front edge" works, and "looks damaged" doesn't. Also tell the user the real size you're assuming and how you'll fill in the sides the picture doesn't show.

## 4. Block it in and match the camera

Build the object from a few plain shapes at real size. For the recipe and export, use build-xr-assets for simple props or build-xr-hero-assets for detailed objects seen up close, if they're available. The front faces +Z in the GLB, which is -Y in Blender. Then find the angle:

```sh
python3 "$SKILL/scripts/compare.py" views blockout.glb --out views.png
python3 "$SKILL/scripts/compare.py" views blockout.glb --target target.json --around 45 --out near.png
```

The first shows the model from all round. The second draws its outline over the concept for angles near your best guess. Put the closest one in `view`. If the near side looks too big or too small next to the far side, change `fov`.

Fix the proportions until the outline follows the concept, before adding any detail. Moving a wheel later means redoing everything around it. **After this, leave `view` and `crop` alone,** or rounds can't be compared.

## 5. Refine in rounds

```sh
python3 "$SKILL/scripts/compare.py" round model.glb --target target.json --save recipe.py
```

Each round gets its own folder in `rounds/` with the comparison sheet, the GLB, its measurements and the source files passed to `--save`. Keep `rounds/` out of git. It also prints the object's share of the Quest scene, and fails when a limit is passed.

1. **Open the sheet and list what's different** before noting what's good.
2. **Fix the biggest difference.** Work in this order: outline, main parts, color, wear, small details.
3. **Run the next round and look again,** at the previous round as well as the concept. If it got worse, go back to the saved source.
4. **Check the five small views.** A fix that looks right from the concept's angle can leave something floating on the far side.
5. **Answer each must-have yes or no,** and add one line to `rounds/log.md`: what changed, and better or worse.
6. **Stop at the pixel.** The round prints the smallest detail a player can see from `viewFrom`. Don't model or paint anything smaller.

**Measure colors, don't guess them.** This prints the concept's color and the model's in the same spot:

```sh
python3 "$SKILL/scripts/compare.py" colors rounds --box 0.6,0.33,0.75,0.6
```

The concept's own lighting is part of its color, so aim for close, not identical.

**Over on draw calls?** Plain-colored parts can be merged at the end, so judge that limit on the final file from step 7. Fix triangles, textures and see-through parts right away.

**Model written as Three.js code?** Export it with GLTFExporter. If it can't be exported, pass `round` a screenshot taken from the concept's angle. That leaves out the outline, measurements and side views, so check those by hand.

## 6. Let it keep going

Start this once the block-in matches, so the long run isn't spent polishing the wrong shape. The user turns the mode on: Persistent mode in Codex, or `/goal` in Claude Code. See [keep-running.md](references/keep-running.md) for both. Give them this, with the limits filled in:

```text
Use the model-from-concept-art skill to keep refining this model against target.json.
Each round, fix the biggest visible difference, run compare.py round, open the sheet,
and write out the yes or no answers. Done when every must-have is yes, nothing floats
or pokes through in the other views, and it's within the project's Quest limits.
Stop after 20 rounds, or after 3 in a row with no visible improvement, and show me
the best round.
```

- **Be hard to please.** An agent grading its own work drifts toward yes. If you can, have a fresh agent answer the must-haves from the sheet alone, without saying what changed.
- **Stuck on the same difference for three rounds?** Try another method, such as geometry in place of texture, or ask the user.
- **Show progress** with `compare.py history rounds --target target.json`, which puts every round in one strip.

## 7. Finish

1. Pick the best round, which may not be the last.
2. **Get it ready for the headset:** compress the textures, then merge the draw calls, following [quest.md](references/quest.md#ready-for-the-headset). Then run one more `round` on the final file. It should look the same as the last one.
3. Check the file with audit-xr-glb. Then look at it in the app at real size, in the headset if it's for VR. A model can match its picture and still feel wrong up close.
4. **First object of a set?** Once the user approves it, save its colors and materials as the project's style rules with direct-xr-art, and point `style` at them. The next concepts start from there.
5. Hand over the GLB, its source, the concept, `target.json` and the history strip. Say which must-haves are still no, which sides were guessed and what wasn't tested.

For each accepted round preserve the editable source and exported model under a stable revision ID. Record the largest visible mismatch, what changed and which camera verifies it. Compare two rounds in build-xr-gallery at equal scale. Keep review-only references separate from publishable files.
