"""Check exported vocabulary samples without installing Blender."""
from pathlib import Path
import hashlib
import json
import struct

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1] / "art/vocabulary"


def check(condition, path):
    if not condition:
        raise ValueError(f"Study mismatch in {path}")


def verify(spec):
    key = spec["key"]
    folder = ROOT / key
    info = json.loads((folder / "metadata.json").read_text())
    check(all(info[k] == value for k, value in spec.items()), folder)
    glb = (folder / (key + ".glb")).read_bytes()
    png = (folder / (key + ".png")).read_bytes()
    for ext, data in [("glb", glb), ("png", png)]:
        check(hashlib.sha256(data).hexdigest() == info[ext + "Sha256"], folder / ext)
    check(png.startswith(b"\x89PNG\r\n\x1a\n") and struct.unpack_from(">IIBB", png, 16)
          == (256, 256, 8, 6), folder)
    magic, version, size, length, kind = struct.unpack_from("<4sIII4s", glb)
    check((magic, version, size, kind) == (b"glTF", 2, len(glb), b"JSON"), folder)
    doc = json.loads(glb[20:20 + length])
    check(not doc.get("images") and all("uri" not in buf for buf in doc["buffers"]), folder)
    primitives = [p for mesh in doc["meshes"] for p in mesh["primitives"]]
    check(all(p.get("mode", 4) == 4 for p in primitives), folder)
    indices = sum(doc["accessors"][p["indices"]]["count"] for p in primitives)
    check(indices == info["triangles"] * 3 and indices > 0, folder)
    check(len(doc["materials"]) == info["materials"], folder)
    check(abs(max(info["dimensionsXYZm"]) - spec["extent"]) < 1e-5, folder)


if __name__ == "__main__":
    studies = json.loads((HERE / "studies.json").read_text())
    check(len({s["key"] for s in studies}) == len(studies) == 30, HERE / "studies.json")
    for study in studies:
        verify(study)
    print(f"{len(studies)} verified GLB and card pairs")
