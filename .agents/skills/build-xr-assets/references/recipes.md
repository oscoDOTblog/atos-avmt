# Authoring recipes

Use Blender 4.x or later. Copy the following pattern into the editable project recipe and adapt scale, shape, style and behavior to the actual request. Keep dimensions and anchors outside the level-specific mesh construction.

```python
import bpy
def build(level, rng):
    def segment(name,z0,z1,r0,r1,mat):
        bpy.ops.mesh.primitive_cone_add(vertices=(12,7,5)[level],
            radius1=r0,radius2=r1,depth=z1-z0,location=(0,0,(z1+z0)/2))
        obj=bpy.context.object
        obj.name=name
        if mat:
            obj.data.materials.append(mat)
    def surface(name,color):
        m=bpy.data.materials.new(name)
        m.use_nodes=True
        shader=m.node_tree.nodes['Principled BSDF']
        shader.inputs['Base Color'].default_value=(*color,1)
        return m
    wood=surface('walnut',(.16,.052,.021))
    brass=surface('brass',(.83,.41,.075))
    segment('shaft',-.08,.27,.019,.011,wood)
    segment('crown',.27,.32,.029,.002,brass)
    if level==0:
        segment('band',.065,.08,.022,.022,brass)
    segment('COL_wand',-.08,.32,.02,.02,None)
    for name,z in [('grip',0),('tip',.32)]:
        bpy.ops.object.empty_add(type='PLAIN_AXES',location=(0,0,z))
        bpy.context.object.name='SOCKET_'+name
```

Set colors on the Principled BSDF node as above. Blender 5 ignores `diffuse_color` when it exports, so the model comes out gray.

This is a small interface example. Refine silhouettes, material response, rings, bevels, wear placement, asymmetric details and palm clearance to suit the brief. Hide the proxy collection for authoring previews. The saved Blender source includes proxies. Each export separates them.

## Adapt to the use case

- Hand tools • Locate the grip in the palm, record the working axis in runtime coordinates, leave room for fingers, and test both hands. Keep the contact surface or effect origin stable when changing shape. A capsule often suffices for physics.
- Buildings and street kits • Align the floor to zero. Snap wall widths, heights and corner caps to one documented grid. Fit a straight, a corner and two repeats together before expanding. Preserve the traversal or cover envelope. Keep rails as separate authored paths with explicit entry and exit tangents.
- Characters • Keep the rest pose and bone naming consistent. Fit garments to one reusable rig with a consistent attachment grid. Test shoulders, elbows, hips and the most extreme pose. Inspect clips, morph targets and bone weights after export. Use a dedicated export configuration for special action or shape-key workflows. The helper only auto-enables animation for armatures or object animation data.
- Foliage • Share trunk and leaf materials, vary crown silhouettes, pin the base for wind, and author a simple far silhouette. Test the transition against a contrasting sky. Consider alpha-cut cards only after estimating overdraw.
- Variants • Use the same structural dimensions, anchors and palette roles. Derive random choices for structural features before any optional detail. Compare all variants from one camera. Change shape at gameplay distance before adding surface detail.

## Fewer draw calls for a headset

Each material on each object is a draw call, once per eye. Give moving parts their own parent (an empty at the hinge), then merge the rest after export:

```sh
npm i -D @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
node "$SKILL/scripts/merge-draws.mjs" lod0.glb lod0-merged.glb
```

It puts the plain colors into one small texture, joins meshes that share a material, and keeps `SOCKET_` nodes and parts with their own parent. Run direct-xr-art's material check first, because merging replaces the material names. If the model has textures, compress them to KTX2 before merging, not after, or the small palette texture loses its colors. Keep the unmerged file for editing. Compare a picture of both, since a merge can go wrong in ways the numbers don't show.
