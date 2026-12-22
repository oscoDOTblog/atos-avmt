"""Capture or compare GLB material factors. No third-party dependencies."""
import argparse
import json
import math
from pathlib import Path
import struct
import sys

def glb(path):
    with path.open("rb") as f:
        magic, version, size, length, tag = struct.unpack("<4sIII4s", f.read(20))
        if (magic, version, tag) != (b"glTF", 2, b"JSON") or size != path.stat().st_size or length > size-20:
            raise ValueError(f"{path} must be a complete GLB 2.0 file")
        return json.loads(f.read(length))

def unit(v):
    if type(v) not in (float,int) or not math.isfinite(v) or not 0 <= v <= 1:
        raise ValueError(f"Expected a finite number in [0,1], found {v}")
    return v

def factors(m):
    rgb=m["linearRGB"]
    if len(rgb)!=3:
        raise ValueError("Expected three linear RGB values")
    return [unit(v) for v in [*rgb,m["metallic"],m["roughness"]]]

def swatch(rgb):
    def encode(c):
        return 12.92*c if c<=.0031308 else 1.055*c**(1/2.4)-.055
    return "#"+"".join(f"{round(255*encode(c)):02X}" for c in rgb)

def scan(path):
    doc=glb(path)
    mats=doc.get("materials",[])
    used={}
    for mesh in doc.get("meshes",[]):
        for prim in mesh["primitives"]:
            i=prim.get("material")
            if i is not None and (type(i)!=int or not 0<=i<len(mats)):
                raise ValueError(f"Invalid material index {i}")
            m=mats[i] if i is not None else {}
            p=m.get("pbrMetallicRoughness",{})
            rgba=p.get("baseColorFactor",[1]*4)
            rec=dict(name=m.get("name") or f"unnamed-{i}",linearRGB=rgba[:3],
                     metallic=p.get("metallicFactor",1),roughness=p.get("roughnessFactor",1))
            factors(rec)
            rec["sRGB"]=swatch(rec["linearRGB"])
            flags=[]
            if i is None or not m.get("name"): flags.append("missing material name")
            if any("Texture" in k for k in [*p,*m]): flags.append("texture")
            if "COLOR_0" in prim["attributes"]: flags.append("vertex color")
            if m.get("alphaMode","OPAQUE")!="OPAQUE" or rgba[3]!=1: flags.append("alpha")
            if any(m.get("emissiveFactor",[])): flags.append("emission")
            if m.get("extensions") or prim.get("extensions",{}).get("KHR_materials_variants"):
                flags.append("extension")
            old=used.get(i,{})
            rec["review"]=sorted(set(flags+old.get("review",[])))
            used[i]=rec
    if not used: raise ValueError(f"No mesh primitives in {path}")
    return list(used.values())

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("assets",type=Path,nargs="+")
    parser.add_argument("--profile",type=Path)
    parser.add_argument("--project",required=True)
    parser.add_argument("--draft",type=Path)
    args=parser.parse_args()
    if args.draft and (args.profile or len(args.assets)!=1):
        parser.error("Create a draft from exactly one reference without --profile")
    profile=json.loads(args.profile.read_text()) if args.profile else None
    if profile is not None:
        if profile["project"]!=args.project:
            raise ValueError("Project mismatch. Select the matching art profile.")
        limits=profile["limits"]
        tolerances=[unit(limits["linearRGB"])]*3+[unit(limits["metallic"]),unit(limits["roughness"])]
        roles=profile["materials"]
        if not roles: raise ValueError("Empty profile")
        for target in roles.values(): factors(target)
    reports=[]
    has_drift=needs_review=False
    for path in args.assets:
        materials=scan(path)
        if args.draft:
            palette={m["name"]:{k:m[k] for k in ("linearRGB","metallic","roughness")} for m in materials}
            if len(palette)!=len(materials): raise ValueError("Give distinct materials unique names first")
            draft=dict(project=args.project,revision=1,status="proposed",reference=path.name,
                       limits=dict(linearRGB=.03,metallic=.08,roughness=.08),materials=palette)
            with args.draft.open("x") as f: json.dump(draft,f,indent=2)
        for m in materials:
            issues=[]
            if profile is not None:
                target=roles.get(m["name"])
                if target is None:
                    issues.append("unmapped material")
                else:
                    for key,x,y,tol in zip(("R","G","B","metallic","roughness"),factors(m),factors(target),tolerances):
                        if abs(x-y)>tol+1e-6:
                            issues.append(f"{key} {x:.4f} vs {y:.4f} (allowed difference {tol})")
            m["deviations"]=issues
            has_drift |= bool(issues)
            needs_review |= bool(m["review"])
        reports.append(dict(asset=str(path),materials=materials))
    print(json.dumps(dict(project=args.project,profile=str(args.profile) if args.profile else None,
                          assets=reports,drift=has_drift,manual_review=needs_review),indent=2))
    return 1 if has_drift else 3 if needs_review else 0

if __name__=="__main__":
    try:
        sys.exit(main())
    except (ValueError,KeyError,TypeError,IndexError,struct.error,OSError) as e:
        print(f"Cannot evaluate style: {e}",file=sys.stderr)
        sys.exit(2)
