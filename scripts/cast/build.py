"""Build original AVMT studies with Blender 4.3. Run with Python from the repo root."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from types import SimpleNamespace

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = ROOT/'artifacts/cast'


def export(key, fast):
    import bpy
    import bmesh
    from mathutils import Matrix, Vector
    sys.path.insert(0,str(HERE))
    from people import CAST, UNIT, person
    from studio import mark
    import card
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.preferences.filepaths.save_version = 0
    directory = (OUT.parent/'cast-preview' if fast else OUT)/key
    directory.mkdir(parents=True, exist_ok=True)
    if key in CAST:
        lean = dict(mother=-6, sister=5, teacher=-3, **{'little-brother': -7,'little-sister': 5})
        person(key,tilt=lean.get(key,0),mood='happy' if key in ('speaker','little-brother') else '')
        az,el = 12,5
    elif key.startswith(('11-', '12-')):
        from contrast import build
        az,el = build(key)
    elif key.startswith(('08-', '09-', '10-')):
        from expansion import build
        az,el = build(key)
    else:
        from scenes import scene
        az,el = scene(key)
    bpy.context.view_layer.update()
    parts = sorted(mark(),key=lambda o:o.name)
    deps = bpy.context.evaluated_depsgraph_get()
    points = [ob.matrix_world @ v.co for ob in parts for v in ob.evaluated_get(deps).data.vertices]
    lo,hi = (Vector(f(axis) for axis in zip(*points)) for f in (min,max))
    origin = (lo+hi)*.5
    if key in CAST:
        origin.x = origin.y = 0
    origin.z = lo.z
    frame = Matrix.Scale(UNIT,4) @ Matrix.Translation(-origin)
    for ob in parts:
        ob.matrix_world = frame @ ob.matrix_world
    bpy.context.view_layer.update()
    if not fast:
        bpy.ops.wm.save_as_mainfile(filepath=str(directory/'source.blend'),compress=True)
    # Preserve the separate pieces in the source. Bake opaque colours into
    # a single mesh so the whole illustration can be drawn in one call.
    merged = bmesh.new()
    for ob in parts:
        bm = bmesh.new()
        bm.from_object(ob,deps)
        bm.transform(ob.matrix_world)
        if any(not e.is_manifold for e in bm.edges):
            raise ValueError(ob.name)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        mesh = bpy.data.meshes.new('Part')
        bm.to_mesh(mesh)
        bm.free()
        col = mesh.color_attributes.new(name='Color', type='BYTE_COLOR',domain='CORNER')
        col.data.foreach_set('color',list(ob.active_material.diffuse_color)*len(mesh.loops))
        merged.from_mesh(mesh)
        bpy.data.meshes.remove(mesh)
        bpy.data.objects.remove(ob,do_unlink=True)
    data = bpy.data.meshes.new(key)
    merged.to_mesh(data)
    merged.free()
    data.color_attributes.active_color_index = 0
    data.color_attributes.render_color_index = 0
    m = bpy.data.materials.new('Paint')
    m.diffuse_color = (1,1,1,1)
    m.roughness = .8
    data.materials.append(m)
    obj = bpy.data.objects.new(key,data)
    bpy.context.collection.objects.link(obj)
    glb = directory/(key+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(glb),export_format='GLB',export_yup=True,
                              export_animations=False,export_vertex_color='ACTIVE')
    for angle,name in [(az,key),(az+180,'reverse')]:
        if fast and name=='reverse':
            continue
        png = directory/(name+'.png')
        png.unlink(missing_ok=True)
        card.render(SimpleNamespace(glb=glb,png=png,azimuth=angle,elevation=el))


def run(key, fast):
    result = subprocess.run(['blender','-b','--factory-startup','-t','2','--python-exit-code','1',
                             '-P',__file__,'--',key,str(int(fast))],capture_output=True,text=True)
    if result.returncode:
        raise RuntimeError(key+'\n'+result.stdout[-1800:]+result.stderr[-500:])
    info = [json.loads(l) for l in result.stdout.splitlines() if l.startswith('{"file":')]
    assert len(info)==(1 if fast else 2) and abs(info[0]['floorMetres'])<1e-5
    d = (OUT.parent/'cast-preview' if fast else OUT)/key
    measurements = info[0]
    measurements['card'] = key+'.png'
    measurements['status'] = 'draft'
    measurements['sha256'] = {f.name:hashlib.sha256(f.read_bytes()).hexdigest()
                              for f in [d/(key+'.glb'),d/(key+'.png')]}
    (d/'metadata.json').write_text(json.dumps(measurements,indent=2)+'\n')
    print(key,measurements['triangles'],flush=True)


if __name__=='__main__':
    if 'bpy' in sys.modules:
        key,fast = sys.argv[sys.argv.index('--')+1:]
        if key not in json.loads((HERE/'catalog.json').read_text()):
            raise ValueError('Unknown cast key')
        export(key,bool(int(fast)))
    else:
        parser = argparse.ArgumentParser(description=__doc__)
        parser.add_argument('keys',nargs='*')
        parser.add_argument('--fast',action='store_true',help='Front preview only, omit editable sources')
        args = parser.parse_args()
        catalog = json.loads((HERE/'catalog.json').read_text())
        keys = list(dict.fromkeys(args.keys)) or list(catalog)
        if not set(keys) <= catalog.keys():
            parser.error('Use keys from catalog.json')
        with ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(lambda k: run(k,args.fast),keys))
