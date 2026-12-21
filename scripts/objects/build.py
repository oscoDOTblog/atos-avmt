"""Regenerate original GLB and card pairs offline. Requires Blender 4.x."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CAMERAS = {"apple": (30, 23), "water": (12, 19), "book": (30, 42),
           "cat": (21, 12), "dog": (25, 12), "tea": (25, 39),
           "banana": (18, 23), "chair": (32, 21)}


def run(script, *args):
    command = ["blender", "-b", "--factory-startup", "-t", "3",
               "--python-exit-code", "1", "-P", HERE / script, "--", *args]
    result = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    if result.returncode:
        raise RuntimeError(result.stdout)
    return result.stdout


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("keys", nargs="*", help="Optional object keys. Default: all.")
    keys = parser.parse_args().keys or list(CAMERAS)
    if not set(keys) <= CAMERAS.keys():
        parser.error(f"Choose from {list(CAMERAS)}")
    manifest = ROOT / "src/content/data/object-manifest.json"
    records = json.loads(manifest.read_text()) if manifest.exists() else {}
    for key in dict.fromkeys(keys):
        az, el = CAMERAS[key]
        with TemporaryDirectory() as temp:
            work = Path(temp) / key
            run("models.py", key, work)
            glb, png = work / f"{key}.glb", work / f"{key}.png"
            for angle, target in [(az, png), (az+180, work / "reverse.png")]:
                log = run("card.py", glb, target, "--azimuth", str(angle), "--elevation", str(el))
                info = json.loads(next(line for line in log.splitlines() if line.startswith("{")))
                if abs(info["floorMetres"]) > .0001 or not info["triangles"]:
                    raise ValueError(info)
            for source, folder in [(glb, "models"), (png, "cards")]:
                dest = ROOT / "public/assets" / folder / source.name
                dest.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(source, dest)
            records[key] = dict(azimuth=az, elevation=el, triangles=info["triangles"],
                                modelSha256=digest(glb), cardSha256=digest(png))
            shutil.copytree(work, ROOT / "artifacts/objects" / key, dirs_exist_ok=True)
            print(key, info["triangles"], "triangles", flush=True)
    manifest.write_text(json.dumps(records, indent=2, sort_keys=True)+"\n")


if __name__ == "__main__":
    main()
