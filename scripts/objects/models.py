"""AVMT Foundations. Editable Blender 4.x recipes, in metres."""
import json
import math
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from forms import banana, chair, pet, tea, water
from pathlib import Path

import bpy
from mathutils import Vector

KEY = os.environ.get("AVMT_KEY", "apple")
PROFILE = Path(__file__).with_name("ink.json")


def mesh(name, vertices, faces, material, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    for polygon in data.polygons:
        polygon.use_smooth = smooth
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(material)
    return obj


def rod(name, a, b, radius, mat, sides=8):
    delta = Vector(b) - Vector(a)
    bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=radius,
        depth=delta.length, location=(Vector(a) + Vector(b)) / 2)
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = delta.to_track_quat('Z', 'Y').to_euler()
    obj.data.materials.append(mat)


def apple(level, m):
    # Meridional profile curls back into both dimples. Five shallow lobes.
    rings = [(0, .005), (.011, 0), (.021, .002), (.030, .011),
             (.039, .029), (.042, .045), (.040, .058), (.035, .067),
             (.026, .072), (.016, .073), (.008, .069), (0, .063)]
    n = (32, 18, 10)[level]
    verts, faces = [(0, 0, rings[0][1])], []
    for r, z in rings[1:-1]:
        for i in range(n):
            angle = math.tau * i / n
            wave = math.cos(5 * angle + .35)
            radius = r * (1 + .025 * wave + .018 * math.sin(angle))
            verts.append((radius * math.cos(angle), radius * math.sin(angle),
                          z + max(z - .055, 0) * .063 * wave))
    verts.append((0, 0, rings[-1][1]))
    last = len(verts) - 1
    for i in range(n):
        j = (i + 1) % n
        faces.extend([(0, 1+j, 1+i), (last, last-n+i, last-n+j)])
        for k in range(1, last-n, n):
            faces.append((k+i, k+j, k+n+j, k+n+i))
    mesh("Apple", verts, faces, m("Cinnabar"), True)
    rod("Stem", (0, 0, .061), (-.006, .001, .089), .0021, m("Umber"))
    # A folded, tapered leaf with a raised midrib and a closed underside.
    verts, faces = [], []
    for x, y, z, w in [(-4, 0, 79, .8), (8, 2, 86, 7), (20, 5, 88, 9),
                       (30, 8, 88, 6), (43, 10, 84, .3)]:
        verts.extend([(x/1000, (y+dy)/1000, (z+dz)/1000)
                      for dy, dz in [(0, 1), (-w, -w*.65), (0, -.7), (w, w*.28)]])
    for k in range(0, 16, 4):
        for i in range(4):
            j = (i+1) % 4
            faces.append((k+i, k+j, k+4+j, k+4+i))
    faces.extend([(3, 2, 1, 0), (16, 17, 18, 19)])
    mesh("Leaf", verts, faces, m("Jade"))


def book(level, m):
    def slab(name, size, centre, role, bevel):
        bpy.ops.mesh.primitive_cube_add(size=1, location=centre)
        obj = bpy.context.object
        obj.name = name
        obj.dimensions = size
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        obj.data.materials.append(m(role))
        edge = obj.modifiers.new("Rounded edges", 'BEVEL')
        edge.width, edge.segments = bevel, (3, 2, 1)[level]
        bpy.ops.object.modifier_apply(modifier=edge.name)

    slab("Pages", (.140, .203, .021), (.003, 0, .0135), "Paper", .0018)
    for name, z in [("Back", .0015), ("Cover", .0255)]:
        slab(name, (.144, .21, .003), (.004, 0, z), "Indigo", .0012)
    slab("Spine", (.012, .2104, .0273), (-.071, 0, .01365), "Indigo", .002)
    # Thread binding and an unmarked paper slip. Keep learner hints off the mesh.
    slab("Slip", (.024, .088, .0006), (.046, .043, .0272), "Paper", .00025)
    if level < 2:
        thread = m("Paper")
        rod("Binding", (-.059, -.088, .0272), (-.059, .088, .0272), .001, thread)
        for y in [-.087, -.029, .029, .087]:
            rod("Stitch", (-.078, y, .02765), (-.059, y, .0272), .001, thread)
            rod("Wrap", (-.0775, y, .001), (-.0775, y, .02765), .001, thread)


def build(level, rng):
    profile = json.loads(PROFILE.read_text())["materials"]
    palette = {}

    def material(name):
        if name not in palette:
            spec = profile[name]
            mat = bpy.data.materials.new(name)
            mat.diffuse_color = (*spec["linearRGB"], 1)
            mat.metallic, mat.roughness = spec["metallic"], spec["roughness"]
            palette[name] = mat
        return palette[name]

    if KEY in ("cat", "dog"):
        pet(level, material, KEY == "dog")
    else:
        {"apple": apple, "book": book, "chair": chair, "banana": banana,
         "water": water, "tea": tea}[KEY](level, material)
    bpy.context.view_layer.update()

    points = [o.matrix_world @ v.co for o in bpy.context.scene.objects for v in o.data.vertices]
    floor = min(p.z for p in points)
    for o in bpy.context.scene.objects:
        o.location.z -= floor
    bpy.context.view_layer.update()
    # Consolidate static parts by surface to keep repeated card draws cheap.
    for mat in palette.values():
        bpy.ops.object.select_all(action='DESELECT')
        parts = [o for o in bpy.context.scene.objects if o.active_material == mat]
        for o in parts:
            o.select_set(True)
        bpy.context.view_layer.objects.active = parts[0]
        if len(parts) > 1:
            bpy.ops.object.join()
        bpy.ops.object.origin_set(type='ORIGIN_CURSOR')


if __name__ == "__main__":
    import random
    key, directory = sys.argv[sys.argv.index("--")+1:]
    KEY = key
    out = Path(directory).resolve()
    out.mkdir(parents=True, exist_ok=False)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    build(0, random.Random(17))
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "source.blend"))
    result = bpy.ops.export_scene.gltf(filepath=str(out / (key + ".glb")),
        export_format="GLB", export_yup=True, export_animations=False)
    if "FINISHED" not in result:
        raise RuntimeError("GLB export failed")
