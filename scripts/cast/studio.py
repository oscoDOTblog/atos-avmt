"""Small closed volumes in illustrator units, +Z up, looking towards -Y."""
import sys
from math import cos, sin, radians
from pathlib import Path

import bpy
from mathutils import Matrix, Euler

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "objects"))
from forms import loft, make, sweep

SWATCHES = dict(
    skin='ffb979', ear='e5784a', blush='ff9566', ink='28191c', hair='392830',
    cocoa='4b3435', locks='453036', lip='853832', vanilla='fff1d2', white='fffbed',
    gold='ffb01b', amber='dd7016', light='ffda66', navy='343752', blue='385593',
    red='bd4232', coral='e96143', green='808e59', sage='b0bb86', teal='305559',
    aqua='73999a', denim='567da3', plum='6b3a51', violet='b58bc6', lilac='e3c3de',
    cream='e4bf8e', mocha='734537', coffee='4b3634', tan='c97b42', wood='99512b',
    oak='e7a357', chalk='264e42', leaf='78a043', jade='77a888', tea='a44214',
    earth='844225', soil='b46836', cherry='df3524', pink='f66e78', sky='4694dc')


def mat(color):
    if color not in bpy.data.materials:
        m = bpy.data.materials.new(color)
        v = bytes.fromhex(SWATCHES[color])
        m.diffuse_color = (*[((c/255+.055)/1.055)**2.4 for c in v], 1)
        m.roughness = .8
    return bpy.data.materials[color]


def shape(name, c, rows, n=14, smooth=True):
    return loft(name, rows, mat(c), n, smooth)


def oval(name, c, pos, size, tilt=0, n=12, smooth=True):
    a, b, h = size
    obj = shape(name, c, [(h*sin(t), a*cos(t), b*cos(t)) for t in
                           (-1.43, -1.04, -.54, 0, .54, 1.04, 1.43)], n, smooth)
    obj.location = pos
    obj.rotation_euler.y = tilt
    return obj


def tube(name, c, points, n=8, smooth=True):
    return sweep(name, points, mat(c), n, smooth)


def line(name, c, r, *points, n=8):
    return tube(name, c, [(*p, r) for p in points], n)


def box(name, c, pos, size, bevel=.025, tilt=0):
    x, y, z = (d*.5 for d in size)
    verts = [(i*x,j*y,k*z) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
    faces = [(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]
    ob = make(name, verts, faces, mat(c), False)
    ob.location = pos
    ob.rotation_euler.y = tilt
    if bevel:
        mod = ob.modifiers.new('Rounded edge', 'BEVEL')
        mod.width = min(bevel, x*.9, y*.9, z*.9)
        mod.segments = 2
    return ob


def mark():
    return set(bpy.context.scene.objects)


def place(start, name, pos=(0,0,0), scale=1, angles=(0,0,0)):
    """Bake the local frame into the parts. Keep named pieces editable in Blender."""
    rot = Euler(tuple(map(radians, angles))).to_matrix().to_4x4()
    frame = Matrix.Translation(pos) @ rot @ Matrix.Scale(scale, 4)
    bpy.context.view_layer.update()
    for ob in bpy.context.scene.objects:
        if ob not in start:
            ob.matrix_world = frame @ ob.matrix_world
            if name:
                ob.name = name + '.' + ob.name
