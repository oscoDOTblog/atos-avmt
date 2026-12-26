"""Reimport a static, self-contained GLB and render a transparent card in Blender 4.x."""
import argparse
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector


def bounds(points):
    return [Vector(f(axis) for axis in zip(*points)) for f in (min, max)]


def render(args):
    src, dst = args.glb.resolve(), args.png.resolve()
    if dst.suffix.lower() != ".png" or dst.exists():
        raise ValueError("Choose a fresh .png path")
    dst.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(src))
    scene = bpy.context.scene
    bpy.context.view_layer.update()
    meshes = [obj for obj in scene.objects if obj.type == 'MESH']
    if any(obj.name.startswith('COL_') for obj in meshes):
        raise ValueError("Separate collision geometry before rendering")
    points = [obj.matrix_world @ v.co for obj in meshes for v in obj.data.vertices]
    if not points or not all(math.isfinite(c) for p in points for c in p):
        raise ValueError("Expected finite mesh vertices")
    low, high = bounds(points)
    centre = (low + high) * .5
    size = (high - low).length
    if size < 1e-6:
        raise ValueError("Empty bounds")
    az, el = map(math.radians, (args.azimuth, args.elevation))
    view = Vector((math.sin(az)*math.cos(el), -math.cos(az)*math.cos(el), math.sin(el)))
    rotation = (-view).to_track_quat('-Z', 'Y')
    left, right = bounds([rotation.inverted() @ (p-centre) for p in points])
    mid = (left + right) * .5
    bpy.ops.object.camera_add(location=centre + rotation @ Vector((mid.x, mid.y, 4*size)))
    cam = scene.camera = bpy.context.object
    cam.rotation_euler = rotation.to_euler()
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max((right-left).xy) / .82
    cam.data.clip_start, cam.data.clip_end = size*.01, size*10
    for obj in list(scene.objects):
        if obj.type == 'LIGHT':
            bpy.data.objects.remove(obj, do_unlink=True)
    for direction, energy in [((-3, -4, 6), 2.25), ((3, 3, 4), 1.35)]:
        bpy.ops.object.light_add(type='SUN')
        lamp = bpy.context.object
        lamp.rotation_euler = (-Vector(direction)).to_track_quat('-Z', 'Y').to_euler()
        lamp.data.energy, lamp.data.angle = energy, .45
    scene.world = bpy.data.worlds.new("Soft fill")
    scene.world.color = (.34, .34, .34)
    # Blender 5 lights the scene from the world nodes and ignores the plain colour.
    if scene.world.node_tree and "Background" in scene.world.node_tree.nodes:
        scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.34, .34, .34, 1)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 80
    scene.cycles.seed = 17
    scene.cycles.use_denoising = False
    scene.view_settings.view_transform = 'Standard'
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.resolution_x = scene.render.resolution_y = 256
    scene.render.resolution_percentage = 100
    scene.render.filepath = str(dst)
    bpy.ops.render.render(write_still=True)
    if not dst.is_file():
        raise RuntimeError("Missing card")
    print(json.dumps(dict(file=src.name, bytes=src.stat().st_size,
        glbXYZmetres=list((high-low).xzy), floorMetres=low.z,
        triangles=sum(len(o.data.loop_triangles) for o in meshes),
        materials=len({m.name for o in meshes for m in o.data.materials if m}),
        azimuth=args.azimuth, elevation=args.elevation, card=str(dst))))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("glb", type=Path)
    parser.add_argument("png", type=Path)
    parser.add_argument("--azimuth", type=float, default=30)
    parser.add_argument("--elevation", type=float, default=25)
    render(parser.parse_args(sys.argv[sys.argv.index("--")+1:]))
