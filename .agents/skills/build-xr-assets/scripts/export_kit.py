"""Run inside a fresh Blender process with --factory-startup. Executes a trusted recipe."""
import argparse, json, random, runpy, sys
from pathlib import Path
import bpy

def export(recipe, dest, seed, levels):
    if dest.exists() and any(dest.iterdir()):
        raise ValueError("Choose a fresh output folder")
    dest.mkdir(parents=True, exist_ok=True)
    sys.path.insert(0, str(recipe.parent))
    manifest = dict(recipe=recipe.name, seed=seed, blender=bpy.app.version_string,
                    coordinates="GLB meters, Y up", files=[])
    anchor_reference = None
    for level in range(levels):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.scene.unit_settings.system = 'METRIC'
        bpy.context.scene.unit_settings.scale_length = 1.0
        runpy.run_path(str(recipe))["build"](level, random.Random(seed))
        if bpy.context.object and bpy.context.object.mode != 'OBJECT':
            bpy.ops.object.mode_set(mode='OBJECT')
        objects = list(bpy.context.scene.objects)
        proxies = [o for o in objects if o.name.startswith('COL_')]
        if any(o.type != 'MESH' or o.parent for o in proxies):
            raise ValueError('COL_ objects must be unparented proxy meshes')
        visual = [o for o in objects if o not in proxies and o.type in {'EMPTY','MESH','ARMATURE'}]
        if not any(o.type=='MESH' for o in visual):
            raise ValueError("Recipe needs a visual mesh")
        bpy.context.view_layer.update()
        anchors = {o.name:[round(c,5) for row in o.matrix_world for c in row]
                   for o in visual if o.name.startswith('SOCKET_')}
        if level and anchors != anchor_reference:
            raise ValueError("Socket transforms changed between levels")
        anchor_reference = anchors
        if level == 0:
            manifest['sockets'] = sorted(anchors)
            bpy.ops.wm.save_as_mainfile(filepath=str(dest/'source.blend'),copy=True)
        def write(group, name):
            bpy.ops.object.select_all(action='DESELECT')
            for o in group:
                o.select_set(True)
                if not o.select_get():
                    raise ValueError('Unselectable export object '+o.name)
            bpy.context.view_layer.objects.active = group[0]
            file = dest/name
            result = bpy.ops.export_scene.gltf(filepath=str(file), export_format='GLB',
                use_selection=True, export_yup=True, export_extras=True,
                export_animations=any(o.animation_data for o in group) or
                any(o.type == 'ARMATURE' for o in group))
            if 'FINISHED' not in result or not file.is_file():
                raise ValueError('Export failed for '+name)
            manifest['files'].append(dict(name=name,bytes=file.stat().st_size))
        write(visual, f'lod{level}.glb')
        if level == 0 and proxies:
            write(proxies, 'collision.glb')
    (dest/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')

if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("recipe",type=Path)
    p.add_argument("dest",type=Path)
    p.add_argument("--seed",type=int,default=17)
    p.add_argument("--levels",type=int,choices=(1,2,3),default=2)
    a=p.parse_args(sys.argv[sys.argv.index('--')+1:])
    export(a.recipe.resolve(),a.dest.resolve(),a.seed,a.levels)
