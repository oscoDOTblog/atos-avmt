"""Copy reviewed studies from art/vocabulary into the app. Needs only Python.

    python3 scripts/objects/adopt.py horse bird   # these studies
    python3 scripts/objects/adopt.py              # refresh the adopted ones

The vocabulary entry with the same key needs `object: true` (ADR 0015).
"""
import argparse
import json
import shutil

from check_studies import HERE, ROOT, verify

APP = HERE.parents[1]
MANIFEST = APP / "src/content/data/object-manifest.json"


def main():
    studies = {row["key"]: row for row in json.loads((HERE / "studies.json").read_text())}
    records = json.loads(MANIFEST.read_text())
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("keys", nargs="*")
    keys = parser.parse_args().keys or [k for k in studies if k in records and k not in ("cup", "bottle")]
    if {"cup", "bottle"}.intersection(keys):
        parser.error("Water containers now come from adopt_cast.py")
    if not set(keys) <= studies.keys():
        parser.error("Unknown key. See studies.json.")
    for key in dict.fromkeys(keys):
        verify(studies[key])
        info = json.loads((ROOT / key / "metadata.json").read_text())
        for ext, folder in [("glb", "models"), ("png", "cards")]:
            shutil.copyfile(ROOT / key / f"{key}.{ext}", APP / "public/assets" / folder / f"{key}.{ext}")
        records[key] = dict(azimuth=info["azimuth"], elevation=info["elevation"], triangles=info["triangles"],
                            modelSha256=info["glbSha256"], cardSha256=info["pngSha256"])
        print(key, info["triangles"], "triangles")
    MANIFEST.write_text(json.dumps(records, indent=2, sort_keys=True) + "\n")


if __name__ == "__main__":
    main()
