---
name: build-xr-assets
description: Create or edit individual low-poly 3D models with Blender Python and export GLBs with sockets, collision meshes and LODs for Three.js, IWSDK and WebXR. Use for props, characters, plants, modular building pieces and variants. Not for placing models in a scene or choosing an art style.
---

# Build XR Assets

1. Inspect project examples, units, loader, naming, art references, and the closest gameplay camera. Preserve supplied conventions. For a standalone model default to meters, Blender Z up, GLB Y up, origin at ground center or grip. State inferred dimensions. Use original geometry and authorized sources. Keep a source record for external inputs. To match a specific picture, use model-from-concept-art if available. It covers the concept art and the rounds of comparison, and this skill covers the modeling.
2. Define the smallest useful asset family. Choose a silhouette, a few named palette roles, scale reference, interaction points and view distances. Use existing budgets. Otherwise estimate cost from simultaneous copies and measure the export before setting targets. For GateBoss prioritize hand readability. For Tideline or To//Flow preserve approach lines and align ledges with gameplay paths.
3. Write an editable parameterized Blender recipe. Read references/recipes.md for the interface and adaptation examples. Keep the recipe, parameters, dependencies and invocation alongside the source. Reuse meshes and materials. Apply static modifiers intentionally, preserve rig transforms and avoid hidden duplicate geometry.
4. Run the bundled helper on a trusted recipe only. Supply a new output folder. Use one level for a unique close-up item when extra levels add no value. Use the project exporter instead for incompatible hierarchies or animation constraints.

```sh
blender --background --factory-startup --python-exit-code 1 --python "$SKILL/scripts/export_kit.py" -- "$RECIPE" "$OUT" --seed 17 --levels 2
```

Set SKILL to this skill directory, RECIPE to the project Python file, and OUT to the desired output directory. Each build(level, rng) gets an empty scene and a repeatable random stream. Use level 0 for highest detail. Name stable attachment empties SOCKET_* and unparented physics meshes COL_*. Keep all export objects selectable. Export proxies separately. Never render collision.glb as decor. Use the lod0 source scene for editing and regenerate lower levels from the recipe.

5. Inspect the actual GLBs in a compatible viewer. Use audit-xr-glb if available. Check scale, silhouettes from opposing sides, normals, material colors, grip or seam alignment, and the worst pose. Compare levels at a fixed framing. Fix defects at the source and re-export to a fresh directory. Check that simpler versions actually reduce cost. For Quest, merge draw calls with scripts/merge-draws.mjs, as described in references/recipes.md. Check in-engine if requested and available.
6. Deliver requested files, generation command, dimensions, attachment names and axes, measured per-level costs, integration notes and untested conditions. If Blender is unavailable, provide the recipe and clearly mark exports unbuilt. Keep project-specific decisions in the project for future batches.
