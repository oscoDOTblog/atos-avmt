---
name: direct-xr-art
description: Decide or check how a family of 3D assets should look in a Three.js or WebXR project. Use for style guides, reference matching, palettes, material values, proportions, shape language, or reviewing GLBs for visual drift. Not for modeling, file checks or performance.
---

# Direct XR Art

1. Identify the game, asset family, gameplay distance and task. For a review inspect and report. For production carry the chosen rules into the actual models or scene. Keep scope to what was requested.
2. Find the latest project style guide, material library, references and previously accepted assets. Prefer the user's current instructions. Retain the project identity and revision across batches. Never apply a previous game's palette by default.
3. Read references/workflow.md for capture commands, profile fields, Blender integration and visual checks. For GateBoss checkpoint tools consult references/gateboss-tools.json, measured from the example stamp with proposed usage rules. For Tideline coastal street props consult references/tideline-street.json, a proposed direction. Use these only when appropriate. For other families create a distinct profile from available evidence. Keep unconfirmed choices labeled as proposals and proceed when practical.
4. Define visual constants and controlled variations. Record palette roles, finish, silhouette, proportion anchors, motif frequency, architectural rhythm where relevant and camera conditions. Distinguish gameplay signals by shape as well as color. Preserve hand, collision and traversal constraints. Avoid applying one tool's overall dimensions to unrelated objects.
5. For new work build a representative item first, then a deliberately different sibling. To settle that first item from pictures, use model-from-concept-art if available, then draft the profile from the approved model. Use build-xr-assets for modeling rules, editable sources and exports, or build-xr-worlds for placement when appropriate. Share profile values across recipes. If the other skills are unavailable apply the same rules directly.
6. Run scripts/style.py against actual GLBs for material comparisons. Inspect the rendered family in a consistent view and its intended gameplay context. Use audit-xr-glb when available for bounds, sockets, draw costs and previews. Its auto-framed views require a separate same-scale comparison. Correct unintended drift at the source when authorized, re-export and retest. Preserve intentional exceptions. Never claim visual acceptance from numbers alone.
7. Return the profile revision and evidence, key constants, allowed variation, any deviations with concrete fixes, and checks actually run. Keep durable project rules beside the assets when producing a kit. Change the shared baseline only when the user requests a direction change. Keep new proposals distinct from approved decisions.

For a revision series keep one reference framing, lighting preset and neutral finish. In build-xr-gallery fit both models once and switch revisions without refitting. Record differences in silhouette before reviewing paint or exposure.
