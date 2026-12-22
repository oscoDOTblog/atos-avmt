"""Small, closed volumes in authoring units. X right, -Y front, Z up."""
import json
from math import cos, sin, tau, pi
from pathlib import Path

import bpy
from mathutils import Vector
from forms import loft, make, sweep

PROFILE = json.loads(Path(__file__).with_name('study-ink.json').read_text())


def mat(key):
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    data = PROFILE['materials'][key]
    m = bpy.data.materials.new(key)
    m.diffuse_color = (*data['linearRGB'], 1)
    m.metallic, m.roughness = data['metallic'], data['roughness']
    return m


def ball(name, color, pos, radii, tilt=0, sides=14, rings=8):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=sides, ring_count=rings, location=pos)
    obj = bpy.context.object
    obj.scale = radii
    obj.name = name
    obj.rotation_euler.y = tilt
    obj.data.materials.append(mat(color))
    return obj


def tube(name, color, path, sides=9):
    return sweep(name, path, mat(color), sides, False)


def lathe(name, color, profile, sides=20):
    return loft(name, [(z,r,r) for z,r in profile], mat(color), sides, False)


def body(name, color, profile, sides=14):
    return loft(name, profile, mat(color), sides, False)


def ring(name, color, pos, radius, thickness, vertical=False, sides=24):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=thickness,
        major_segments=sides, minor_segments=6, location=pos)
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat(color))
    if vertical:
        obj.rotation_euler.x = pi/2
    return obj


def soften(obj, width):
    if width:
        bpy.context.view_layer.objects.active = obj
        mod = obj.modifiers.new('Rounded arris', 'BEVEL')
        mod.width, mod.segments = width, 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


def block(name, color, pos, size, edge=.06):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat(color))
    return soften(obj, edge)


def panel(name, color, outline, y, depth, edge=.04):
    """Extrude an XZ outline, independent of drawing order."""
    if sum(a[0]*b[1]-a[1]*b[0] for a,b in zip(outline,outline[1:]+outline[:1])) < 0:
        outline = outline[::-1]
    n = len(outline)
    verts = [(x, y+d, z) for d in [-depth/2,depth/2] for x,z in outline]
    faces = [list(range(n)),list(reversed(range(n,2*n)))]
    for i in range(n):
        j = (i+1)%n
        faces.append((i,i+n,j+n,j))
    return soften(make(name,verts,faces,mat(color),False),edge)
