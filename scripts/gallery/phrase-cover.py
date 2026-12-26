"""Render the First phrases slide of the New assets gallery: two phrase scenes on a hillside.

Usage: blender -b -P scripts/gallery/phrase-cover.py -- OUT.png [--samples N]
"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
argv = sys.argv[sys.argv.index("--") + 1:]
samples = int(argv[argv.index("--samples") + 1]) if "--samples" in argv else 160
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rng = random.Random(16)


def paint(name, colour):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    linear = [((c / 255 + .055) / 1.055) ** 2.4 for c in colour]
    shader.inputs["Base Color"].default_value = (*linear, 1)
    shader.inputs["Roughness"].default_value = .9
    return mat


GRASS, HILL, BUSH, LEAF, TRUNK = (paint(n, c) for n, c in [
    ("grass", (178, 226, 98)), ("hill", (140, 214, 88)), ("bush", (72, 166, 116)),
    ("leaf", (104, 184, 88)), ("trunk", (118, 66, 46))])


def blob(at, size, mat, detail=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=detail, radius=1, location=at)
    obj = bpy.context.object
    obj.scale = size
    obj.rotation_euler.z = rng.random() * 6
    obj.data.materials.append(mat)


def tree(x, y, height, width):
    bpy.ops.mesh.primitive_cylinder_add(vertices=7, radius=.05 * height, depth=height * .5, location=(x, y, height * .22))
    bpy.context.object.data.materials.append(TRUNK)
    blob((x, y, height * .72), (width, width, height * .36), LEAF)


def place(key, x, y, turn):
    """Stand a published scene on the grass, scaled so both are equally tall."""
    before = set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / f"art/characters/{key}/{key}.glb"))
    added = [o for o in scene.objects if o not in before]
    bpy.context.view_layer.update()
    points = [o.matrix_world @ v.co for o in added if o.type == 'MESH' for v in o.data.vertices]
    low, high = (Vector(f(a) for a in zip(*points)) for f in (min, max))
    size = 1.9 / (high.z - low.z)
    bpy.ops.object.empty_add()
    root = bpy.context.object
    for obj in added:
        if obj.parent is None:
            obj.parent = root
    root.scale = (size,) * 3
    root.rotation_euler.z = math.radians(turn)
    mid = (low + high) / 2
    mid.rotate(root.rotation_euler)
    root.location = (x - mid.x * size, y - mid.y * size, -low.z * size)


bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=1, depth=.3, location=(0, .6, -.15))
bpy.context.object.scale = (4.4, 2.9, 1)
bpy.context.object.data.materials.append(GRASS)
for x, y, w, h in [(-3.0, 2.2, 1.0, .8), (-1.4, 2.7, 1.2, 1.15), (.2, 2.8, 1.1, .85), (1.7, 2.7, 1.2, 1.1), (3.1, 2.1, .95, .7)]:
    blob((x, y, 0), (w, .7, h), HILL)
for x, y, w in [(-3.2, .9, .42), (-2.8, -.1, .26), (3.2, .9, .46), (2.9, -.1, .28), (.05, 1.4, .34)]:
    blob((x, y, 0), (w, w, w * .75), BUSH)
tree(-2.95, 1.5, 1.7, .38)
tree(-3.5, 1.3, 1.15, .28)
tree(3.0, 1.5, 1.85, .4)
tree(3.55, 1.3, 1.2, .28)
place("13-you-student", -1.25, .1, 0)
place("13-i-student", 1.25, .1, 0)

view = Vector((0, -math.cos(math.radians(11)), math.sin(math.radians(11))))
bpy.ops.object.camera_add(location=Vector((0, .3, .95)) + view * 20, rotation=(-view).to_track_quat('-Z', 'Y').to_euler())
scene.camera = bpy.context.object
scene.camera.data.type = 'ORTHO'
scene.camera.data.ortho_scale = 6.7
for direction, energy in [((-3, -4, 6), 2.6), ((3, 3, 4), 1.2)]:
    bpy.ops.object.light_add(type='SUN')
    lamp = bpy.context.object
    lamp.rotation_euler = (-Vector(direction)).to_track_quat('-Z', 'Y').to_euler()
    lamp.data.energy, lamp.data.angle = energy, .3
scene.world = bpy.data.worlds.new("Sky")
scene.world.color = (.42, .42, .42)
if scene.world.node_tree and "Background" in scene.world.node_tree.nodes:
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.42, .42, .42, 1)
scene.render.engine = 'CYCLES'
scene.cycles.samples, scene.cycles.seed, scene.cycles.use_denoising = samples, 17, False
scene.view_settings.view_transform = 'Standard'
scene.render.film_transparent = True
scene.render.image_settings.color_mode = 'RGBA'
scene.render.resolution_x, scene.render.resolution_y = 1960, 810
scene.render.resolution_percentage = 30 if samples < 40 else 100
scene.render.filepath = str(Path(argv[0]).resolve())
bpy.ops.render.render(write_still=True)
