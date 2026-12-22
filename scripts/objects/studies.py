"""Run with Python to build study GLBs and cards in a separate authoring area."""
import argparse
import hashlib
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from types import SimpleNamespace

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
STUDIES = {row['key']: row for row in json.loads((HERE/'studies.json').read_text())}
OUTPUT = ROOT/'art/vocabulary'


def export(key):
    import bpy
    import bmesh
    from mathutils import Vector
    sys.path.insert(0, str(HERE))
    import nature, market, craft, food, card
    spec = STUDIES[key]
    work = ROOT/'artifacts/objects'/key
    work.mkdir(parents=True, exist_ok=True)
    output = OUTPUT/key
    output.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    next(getattr(mod,key) for mod in (nature,market,craft,food) if hasattr(mod,key))()
    bpy.context.view_layer.update()
    parts = list(bpy.context.scene.objects)
    coords = [obj.matrix_world @ v.co for obj in parts for v in obj.data.vertices]
    low, high = (Vector(f(col) for col in zip(*coords)) for f in (min,max))
    origin = (high+low)*.5
    origin.z = low.z
    scale = spec['extent']/max(high-low)
    for obj in parts:
        obj.location = (obj.location-origin)*scale
        obj.scale *= scale
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        if any(not e.is_manifold for e in bm.edges):
            raise ValueError(f'Open surface in {obj.name}')
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(obj.data)
        bm.free()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(work/'source.blend'),compress=True)
    # Keep the source in named parts, batch the runtime meshes by material.
    for material in {o.active_material.name for o in parts}:
        selected = [o for o in bpy.context.scene.objects if o.active_material.name == material]
        bpy.ops.object.select_all(action='DESELECT')
        for o in selected:
            o.select_set(True)
        bpy.context.view_layer.objects.active = selected[0]
        if len(selected)>1:
            bpy.ops.object.join()
        bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
        selected[0].name = key+'-'+material
    glb = output/(key+'.glb')
    result = bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,export_animations=False)
    if 'FINISHED' not in result:
        raise ValueError(key)
    for angle, file in [(0,output/(key+'.png')),(180,work/'reverse.png')]:
        file.unlink(missing_ok=True)
        card.render(SimpleNamespace(glb=glb,png=file,azimuth=spec['azimuth']+angle,elevation=spec['elevation']))


def build(key):
    p = subprocess.run(['blender','-b','--factory-startup','-t','2','--python-exit-code','1',
                        '-P',__file__,'--',key],stdout=subprocess.PIPE, stderr=subprocess.STDOUT,text=True)
    if p.returncode:
        raise RuntimeError(key+'\n'+p.stdout[-1800:])
    views = [json.loads(line) for line in p.stdout.splitlines() if line.startswith('{"file":')]
    if len(views)!=2 or any(abs(v['floorMetres'])>.0001 or not v['triangles'] for v in views):
        raise ValueError(key)
    view = views[0]
    dest = OUTPUT/key
    meta = dict(STUDIES[key], status='draft',pivot='floor center',paletteRevision=2,
                dimensionsXYZm=[round(n,6) for n in view['glbXYZmetres']],
                triangles=view['triangles'],materials=view['materials'])
    for ext in ['glb','png']:
        meta[ext+'Sha256'] = hashlib.sha256((dest/(key+'.'+ext)).read_bytes()).hexdigest()
    (dest/'metadata.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
    print(key,meta['triangles'],flush=True)


if __name__=='__main__':
    if 'bpy' in sys.modules:
        export(sys.argv[sys.argv.index('--')+1])
    else:
        parser = argparse.ArgumentParser(description=__doc__)
        parser.add_argument('keys',nargs='*')
        parser.add_argument('--jobs',type=int,default=2)
        args = parser.parse_args()
        if not set(args.keys)<=STUDIES.keys():
            parser.error('Unknown key. See studies.json.')
        with ThreadPoolExecutor(max_workers=args.jobs) as pool:
            list(pool.map(build,dict.fromkeys(args.keys or STUDIES)))
