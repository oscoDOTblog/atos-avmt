# Art direction in production

## Define the reference

Start with one trusted example plus a contrasting item. The first establishes finish, proportions and visual weight. The second reveals what may change. Check the actual asset and typical scene lighting. A screenshot alone supports approximate display colors. It cannot establish physical material parameters. Mark proposals clearly. Use one shared profile per project plus a family profile as needed. Resolve explicit user choices first, then current project rules, approved examples and lastly the bundled suggestions. Make shared dependencies explicit. Keep projects separate unless a shared kit is requested.

Keep the profile in the project's existing art location, for example art/styles/checkpoint-tools.json. Give it a project, family, revision, status, reference, materials and limits. Include shape, scale, review conditions, invariant features and allowed variation. For each material use the exact exported name and a use description. For family exceptions record the asset, rationale and scope. If only analyzing, return recommendations without writing to the project. For standalone work return a reusable profile with the batch when useful. Never overwrite accepted rules because of one outlier.

## Measure a reference or batch

Run with Python 3 and set SKILL to this skill directory. Use the first command for a new family, the second for an existing profile. Use a fresh path for a draft. Inspect the reported flags before adopting it.

```sh
python3 "$SKILL/scripts/style.py" --project MyGame --draft ./kit-proposed.json reference.glb
python3 "$SKILL/scripts/style.py" --project GateBoss --profile "$SKILL/references/gateboss-tools.json" stamp.glb scanner.glb
```

The draft captures GLB material factors only. Add role descriptions and visual guidance. The tool reads all mesh definitions, including inactive ones. Pass separate visual files and exclude collision exports. The project key is case-sensitive. Match names exactly, including spaces. Reconcile legitimate aliases in a local profile or the source recipe. Limits are absolute differences per channel or factor. They are suggested production tolerances, not perceptual distances. Revise them from rendered examples. Use independent profiles for distinct finish families.

Read the JSON report. Exit 0 means no numeric deviations or special material flags. Exit 1 flags unmapped names or numeric deviations, 2 indicates input problems, and 3 indicates materials needing visual inspection only. Check manual_review even if exit is 1. No profile means extraction only. The checker cannot infer intended role placement, silhouettes, missing accent usage, texture pixels, shader effects or in-game readability.

## Use the same values in Blender

Load the selected profile once per recipe. Copy the chosen file beside the project recipe and preserve its revision. Call the helper once per used material in each fresh Blender scene. Use exact names. Blender expects linear factors here. Use the reported sRGB hex values for design swatches.

```python
import bpy, json
from pathlib import Path
profile=json.loads(Path(__file__).with_name("kit.json").read_text())
def surface(name):
    spec=profile["materials"][name]
    material=bpy.data.materials.new(name)
    material.use_nodes=True
    shader=material.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value=(*spec["linearRGB"],1)
    shader.inputs["Metallic"].default_value=spec["metallic"]
    shader.inputs["Roughness"].default_value=spec["roughness"]
    return material
```

## Visual review

- Handheld props • Fix camera distance, hand size, exposure and lighting. Compare the grip, collar thickness, contact face and symbol placement. View the tool in either hand. Check that an approval stamp and rejection stamp differ even in grayscale and from above.
- Characters • Record body height in head units, eye line, shoulder width and hand size from the same pose. For GateBoss try short bodies and large heads. Keep face, hands and inspection evidence visible. Compare one extreme pose and the neutral pose with clothing equipped.
- Architecture • Record bevel width, facade rhythm and the proportion of openings to wall. Take module sizes from the project's grid. For a shared To//Flow and Last Sync kit, keep geometry common only where requested. Review separate surface treatments, route cues and cover sightlines from each gameplay camera.
- Foliage and crowds • Compare grouped silhouettes and spatial density. Keep distant contrast lower than that of interactables. Preserve important features across LOD changes. Judge readability at speed and during turns.
- Batch review • Compare at least a typical item, the largest silhouette, the smallest silhouette and flagged cases. Use a fixed camera for true scale and a second equal-framing pass for surface details. Check a neutral light setup and a representative in-game view. Record what was observed and what remains untested.
