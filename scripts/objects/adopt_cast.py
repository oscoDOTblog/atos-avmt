"""Copy people and scene models into the app from a checkout of art/characters. Needs only Python.

    python3 scripts/objects/adopt_cast.py path/to/art/characters

Each file is checked against its metadata.json first. 左 and 右 bring only their
card: turning the model would swap left and right (ADR 0024).
"""
import hashlib
import json
import pathlib
import shutil
import sys

APP = pathlib.Path(__file__).resolve().parents[2]
DATA = APP / "src/content/data"
MODELS = {
    "big": "11-big",
    "small": "11-small",
    "tiny": "11-tiny",
    "inch": "11-inch",
    "enclosure": "11-enclosure",
    "family": "01-family",
    "father": "02-father",
    "mother": "02-mother",
    "brother": "02-brother",
    "sister": "02-sister",
    "little-brother": "02-little-brother",
    "little-sister": "02-little-sister",
    "sunset": "08-sunset",
    "dagger-axe": "08-dagger-axe",
    "gold": "08-gold",
    "eat": "08-eat",
    "short-tailed-bird": "08-short-tailed-bird",
    "person": "09-person",
    "woman": "09-woman",
    "child": "09-child",
    "mouth": "09-mouth",
    "hand": "09-hand",
    "eye": "09-eye",
    "ear": "09-ear",
    "heart": "09-heart",
    "foot": "09-foot",
    "cup": "10-cup",
    "bottle": "10-bottle",
    "earth": "06-soil",
    "field": "06-field",
    "above": "06-above", "below": "06-below",
    "eating": "05-eat", "drinking": "05-drink", "look": "03-look", "listen": "03-listen",
    "take": "05-lift", "put": "05-place", "open": "05-open", "close": "05-close",
    "piece": "07-apple", "volume": "07-book", "pair": "07-tea",
    "me": "03-self", "you": "03-you", "teacher": "03-teacher", "student": "03-student",
    "want": "04-want", "like": "04-like", "thanks": "04-thanks", "goodbye": "04-bye",
    # Phrases and replies (ADR 0033)
    "phrase-i-student": "13-i-student", "phrase-i-teacher": "13-i-teacher",
    "phrase-you-student": "13-you-student", "phrase-you-teacher": "13-you-teacher",
    "reply-student-yes": "04-good", "reply-student-no": "04-no",
    "reply-teacher-yes": "13-teacher-yes", "reply-teacher-no": "13-teacher-no",
}
CARDS = {"left": "06-left", "right": "06-right"}


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    source = pathlib.Path(sys.argv[1])
    objects = json.loads((DATA / "object-manifest.json").read_text())
    cards = json.loads((DATA / "card-manifest.json").read_text())
    for key, name in (MODELS | CARDS).items():
        folder = source / name
        info = json.loads((folder / "metadata.json").read_text())
        for file, digest in info["sha256"].items():
            if sha256(folder / file) != digest:
                raise SystemExit(f"{file} does not match its metadata")
        card = APP / f"public/assets/cards/{key}.png"
        shutil.copyfile(folder / f"{name}.png", card)
        if key in CARDS:
            cards[key] = dict(cardSha256=sha256(card), origin=f"art/characters/{name}")
            continue
        model = APP / f"public/assets/models/{key}.glb"
        shutil.copyfile(folder / f"{name}.glb", model)
        objects[key] = dict(azimuth=info["azimuth"], elevation=info["elevation"], triangles=info["triangles"],
                            modelSha256=sha256(model), cardSha256=sha256(card))
    market = APP / "public/assets/market"
    market.mkdir(exist_ok=True)
    for key in ("vendor", "stall", "basket"):
        if key == "basket":
            folder = source.parent / "vocabulary" / "basket"
            picture = folder / "basket.png"
            digest = json.loads((folder / "metadata.json").read_text())["pngSha256"]
        else:
            folder = source / f"10-{key}"
            picture = folder / f"10-{key}.png"
            digest = json.loads((folder / "metadata.json").read_text())["sha256"][picture.name]
        if sha256(picture) != digest:
            raise SystemExit(f"{picture} does not match its metadata")
        shutil.copyfile(picture, market / f"{key}.png")
    for name, records in [("object-manifest", objects), ("card-manifest", cards)]:
        (DATA / f"{name}.json").write_text(json.dumps(records, indent=2, sort_keys=True) + "\n")


if __name__ == "__main__":
    main()
