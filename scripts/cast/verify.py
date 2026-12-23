"""Check the review pack without starting Blender or modifying the lesson catalog."""
from hashlib import sha256
import json
from pathlib import Path
import struct
import sys

HERE = Path(__file__).resolve().parent
GALLERY = HERE.parents[1]/'art/characters'
CATALOG = json.loads((HERE/'catalog.json').read_text())


def check(directory, key):
    record = json.loads((directory/'metadata.json').read_text())
    glb = (directory/(key+'.glb')).read_bytes()
    png = (directory/(key+'.png')).read_bytes()
    if record['sha256'] != {key+'.glb':sha256(glb).hexdigest(), key+'.png':sha256(png).hexdigest()}:
        raise ValueError(f'{key} has a mismatched model or card')
    magic, version, size, length, tag = struct.unpack_from('<4sIII4s',glb)
    if (magic, version, size, tag) != (b'glTF',2,len(glb),b'JSON'):
        raise ValueError(f'{key} has an invalid GLB header')
    doc = json.loads(glb[20:20+length])
    mesh, = doc['meshes']
    primitive, = mesh['primitives']
    material, = doc['materials']
    if ('COLOR_0' not in primitive['attributes'] or material['name']!='Paint'
            or doc.get('textures') or doc.get('animations') or doc.get('skins')
            or 'uri' in doc['buffers'][0] or primitive.get('mode',4)!=4):
        raise ValueError(f'{key} must be a self-contained static vertex-colour mesh')
    positions = doc['accessors'][primitive['attributes']['POSITION']]
    triangles = doc['accessors'][primitive['indices']]['count']/3
    bounds = [b-a for a,b in zip(positions['min'],positions['max'])]
    if (triangles!=record['triangles'] or triangles<=0 or abs(positions['min'][1])>1e-5
            or min(bounds)<=0 or any(abs(a-b)>1e-5 for a,b in zip(bounds,record['glbXYZmetres'],strict=True))):
        raise ValueError(f'{key} has incorrect dimensions, pivot or triangle count')
    if png[:8]!=b'\x89PNG\r\n\x1a\n' or struct.unpack_from('>IIBB',png,16)!=(256,256,8,6):
        raise ValueError(f'{key} expected a 256 px RGBA card')


if __name__=='__main__':
    root = Path(sys.argv[1]) if len(sys.argv)>1 else GALLERY
    for name in CATALOG:
        check(root/name,name)
    print(f'{len(CATALOG)} GLBs and matching cards verified')
