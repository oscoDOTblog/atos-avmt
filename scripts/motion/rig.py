"""Blender 4.3. Bake rigid parts of the AVMT cast into portable, named glTF clips."""
from pathlib import Path
from math import radians, sqrt, sin, pi
import sys
import json
import struct
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

repo = Path(__file__).resolve().parents[2]
if not (repo/'scripts/cast/people.py').exists():
    raise SystemExit('Pass the atos-avmt checkout containing scripts/cast/')
sys.path.insert(0, str(repo/'scripts/cast'))
from people import lower, clothes, arm, UNIT
from faces import face
from scenes import apple, stand
from studio import mark, oval, shape

FPS, END = 24, 48
SHOULDER = Vector((.319, 0, 1.608))
REST = Vector((.50,-.166,.86))
TABLE = .864
LOW = Vector((1.109,-.257,TABLE))
HIGH = Vector((1.131,-.346,1.613))
GRIP = Vector((-.235,-.068,.20))
L1, L2 = .444, .466


def part(name, build, pivot=(0,0,0)):
    """Batch by rigid link in its local joint frame, retaining authored colours."""
    start = mark()
    build()
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    joined = bmesh.new()
    for ob in sorted(mark()-start,key=lambda ob:ob.name):
        bm = bmesh.new()
        bm.from_object(ob,deps)
        bm.transform(Matrix.Scale(UNIT,4) @ Matrix.Translation(-Vector(pivot)) @ ob.matrix_world)
        if any(not e.is_manifold for e in bm.edges):
            raise ValueError(ob.name)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        tmp = bpy.data.meshes.new('paint')
        bm.to_mesh(tmp)
        bm.free()
        colors = tmp.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
        colors.data.foreach_set('color',list(ob.active_material.diffuse_color)*len(tmp.loops))
        joined.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
        bpy.data.objects.remove(ob,do_unlink=True)
    mesh = bpy.data.meshes.new(name)
    joined.to_mesh(mesh)
    joined.free()
    mesh.color_attributes.active_color_index = 0
    mesh.color_attributes.render_color_index = 0
    mesh.materials.append(bpy.data.materials['Paint'])
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.rotation_mode = 'QUATERNION'
    return obj


def body():
    lower('speaker',0,'navy','gold')
    clothes('speaker','gold','navy')
    arm(-1,'speaker','gold','')


def upper():
    shape('Upper','gold',[(-.135,.037,.037),(-.087,.122,.122),(.02,.151,.151),
          (.18,.148,.148),(L1,.132,.132),(L1+.078,.102,.102),(L1+.123,.042,.042)])


def lower_arm():
    shape('Forearm','gold',[(-.121,.037,.037),(-.064,.115,.115),(.025,.137,.137),
          (.187,.141,.141),(.34,.118,.118),(.367,.108,.108)])
    shape('Cuff','amber',[(.309,.124,.124),(.381,.116,.116)])


def palm():
    oval('Hand','skin',(0,0,0),(.117,.105,.119))
    oval('Thumb','skin',(.074,-.072,.065),(.054,.056,.078),.71)
    for i in range(3):
        oval('Finger','skin',(.092,-.058,.017-i*.04),(.078,.045,.032),-.12,n=9)


def ease(t,a,b):
    x = min(1,max(0,(t-a)/(b-a)))
    return x*x*(3-2*x)


def solve(target, shoulder=SHOULDER, pole=None):
    """Two rigid segments, a fixed shoulder and a downward elbow pole."""
    delta = target-shoulder
    d = delta.length
    if not abs(L1-L2)<d<L1+L2:
        raise ValueError(f'Unreachable hand {target}, distance {d:.4f}')
    axis = delta.normalized()
    if pole is None:
        pole = Vector((.13,.14,-1))
    bend = (pole-axis*axis.dot(pole)).normalized()
    x = (L1**2-L2**2+d*d)/(2*d)
    return shoulder+axis*x+bend*sqrt(L1**2-x*x)


def key(obj, frame, xyz, rot):
    obj.location = xyz*UNIT
    if obj.rotation_quaternion.dot(rot)<0:
        rot.negate()
    obj.rotation_quaternion = rot
    for channel in ('location','rotation_quaternion'):
        obj.keyframe_insert(data_path=channel, frame=frame)


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end, sc.render.fps = 0, END, FPS
    paint = bpy.data.materials.new('Paint')
    paint.diffuse_color, paint.roughness = (1,1,1,1),.8


def apple_action(action):
    part('Speaker',body)
    part('Table',lambda: stand(1.129,TABLE,-.257))
    head = part('Head',lambda:face('speaker',''))
    humerus = part('UpperArm',upper)
    forearm = part('Forearm',lower_arm)
    hand = part('Hand',palm)
    fruit = part('Apple',lambda:apple((0,0,0),.47))
    for f in range(END+1):
        # The apple stays supported until contact. Release only after landing.
        if action=='pick-up':
            reach, lift = ease(f,3,16),ease(f,19,36)
        else:
            reach, lift = 1-ease(f,25,39),1-ease(f,4,22)
        pos = LOW.lerp(HIGH,lift)
        pos.x += .069*sin(pi*lift)
        goal = REST.lerp(pos+GRIP,reach)
        goal.z += .133*sin(pi*reach)
        goal.y -= .09*sin(pi*reach)
        elbow = solve(goal)
        assert pos.z>=TABLE-.00001 and (reach==1 or lift==0)
        if lift>0:
            assert (goal-pos-GRIP).length<1e-5
        key(head,f,Vector((0,0,2.388)),Euler((radians(15-13*lift),radians(5*reach),
                                              radians(15+7*reach))).to_quaternion())
        key(humerus,f,SHOULDER,(elbow-SHOULDER).to_track_quat('Z','Y'))
        key(forearm,f,elbow,(goal-elbow).to_track_quat('Z','Y'))
        key(hand,f,goal,Euler((0,radians(-60*(1-reach)),0)).to_quaternion())
        key(fruit,f,pos,Euler((0,0,0)).to_quaternion())


def export(action, dest):
    sc = bpy.context.scene
    sc.frame_set(0)
    # Keep a single playback command across exporter versions.
    sc.name = action
    bpy.ops.wm.save_as_mainfile(filepath=str(dest/(action+'.blend')),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(dest/(action+'.glb')),export_format='GLB',
        export_vertex_color='ACTIVE',export_animations=True,export_animation_mode='SCENE',
        export_frame_range=True,export_force_sampling=True,export_yup=True)
    combine(dest/(action+'.glb'),action)


def combine(path, name):
    # Blender can emit an action per object. They share the same time origin.
    raw = path.read_bytes()
    n, = struct.unpack_from('<I',raw,12)
    doc = json.loads(raw[20:20+n])
    clip = dict(name=name,channels=[],samplers=[])
    targets = set()
    for anim in doc['animations']:
        offset = len(clip['samplers'])
        clip['samplers'].extend(anim['samplers'])
        for channel in anim['channels']:
            target = channel['target']
            signature = (target['node'],target['path'])
            if signature in targets:
                raise ValueError('Conflicting action tracks')
            targets.add(signature)
            channel['sampler'] += offset
            clip['channels'].append(channel)
    doc['animations'] = [clip]
    data = json.dumps(doc,separators=(',',':')).encode()
    data += b' '*(-len(data)%4)
    remaining = raw[20+n:]
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,20+len(data)+len(remaining),
                                 len(data),b'JSON')+data+remaining)
