# Making objects for Meta Quest

The scene limits in `project.json` come from web-3d-perf-budget: 200 draw calls and 750,000 triangles, counting both eyes. They leave room for Quest 2. [Meta's own ranges](https://developers.meta.com/vr/documentation/unreal/unreal-debug-android/) for a busy scene are 80 to 200 draw calls on Quest 2, and 200 to 300 on Quest 3 and 3S. Raise them only if the project drops Quest 2 and has been measured on a headset.

The limits per role in the template are starting points, not Meta's numbers. Adjust them so everything in view adds up to less than the scene.

**Draw calls usually run out before triangles.** The rusty car used to test this skill took 24% of a scene's draw calls and only 8% of its triangles.

## In the concept art

Say this in the image prompt, and check for it before showing the picture.

| In the picture | On the headset | Do this |
| --- | --- | --- |
| Glass, smoke, holograms | See-through surfaces make the headset draw the same pixels again | One small see-through part at most. Make other windows dark and solid |
| Hair, chain, wire mesh, thin cables | They shimmer, and see-through textures are slow | Solid shapes, or paint them on |
| Glow, haze, light beams, wet reflections | They need full-screen effects or extra passes | Treat them as mood, not part of the object. Bright paint can stand in for glow |
| Many different materials | Each one is at least one draw call per eye | One textured material for the main surface, plain colors for the rest |
| Fine scratches, rivets, small print | Smaller than a pixel from where the player stands | Fewer, larger marks |
| Dramatic light and shadow | Scenes have one light and few live shadows | Ask for even light, so the shape reads without it |

## While modeling

- Give every moving part its own parent: an empty at its hinge or axle. It can then turn, and merging won't fuse it to the body.
- Use the same settings for plain materials. A single-sided and a double-sided one can't be merged.
- Keep see-through parts single-sided. Three.js draws double-sided ones twice.
- Share one texture set across the object. 1024 px is enough for most props.
- For a crowd of the same object, such as traffic, aim for one material. Copies can then be drawn together with instancing, which saves draw calls but not triangles.

## Ready for the headset

Keep this order. Compressing after the merge muddies the small palette texture, which turned the test car's black tires green.

1. **Check the style rules first,** with direct-xr-art, because merging replaces the material names.

2. **Compress the textures to KTX2.** They then take about a quarter of the memory. Skip this for a model without textures. It needs the KTX-Software `ktx` program.

   ```sh
   npx @gltf-transform/cli uastc model.glb step.glb --slots "normalTexture"
   npx @gltf-transform/cli etc1s step.glb packed.glb --slots "!normalTexture"
   ```

   Do this before the file goes into the app. IWSDK [copies files in `public/` as they are](https://developers.meta.com/horizon/documentation/iwsdk/guides/08-build-deploy/). Older projects may have a build plugin for it, which skips KTX2 with only a warning if `ktx` is missing.

3. **Merge the draw calls** with `merge-draws.mjs` from build-xr-assets:

   ```sh
   npm i -D @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
   node path/to/build-xr-assets/scripts/merge-draws.mjs packed.glb final.glb
   ```

   It puts plain colors into one small texture and joins what shares a material. In testing, the car went from 24 draw calls to 9 with its wheels still separate, and a three-part apple went from 3 to 1.

   Don't use glTF Transform's own `palette` and `join` commands on these models. They delete empty nodes, including `SOCKET_` attachment points.

4. **Run one more `compare.py round` on the final file.** It should look the same as the last round. If a texture looks blurry or blocky, use `uastc` for it too.

5. **Look at it on the headset,** from `viewFrom`, with as many copies as the game shows. Desktop renders hide shimmer and slow frames.
