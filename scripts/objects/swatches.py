"""Draw the six colour cards of Day 11: one splash of paint each. Needs Pillow.

    python3 scripts/objects/swatches.py

A mid-grey edge keeps white and black visible on light and dark themes.
"""
import hashlib
import json
import math
import pathlib

from PIL import Image, ImageDraw

APP = pathlib.Path(__file__).resolve().parents[2]
MANIFEST = APP / "src/content/data/card-manifest.json"
COLOURS = {"red": "#d8322b", "blue": "#2563c9", "green": "#2f9e44", "yellow": "#f7c61e", "black": "#17181a", "white": "#ffffff"}
SIZE, SCALE = 256, 4


def splash(grow):
    """The outline of a paint splash, `grow` units larger all round."""
    points = []
    for step in range(720):
        a = step / 720 * 2 * math.pi
        radius = 80 + 9 * math.sin(3 * a + 0.6) + 7 * math.sin(5 * a + 1.9) + 5 * math.sin(8 * a) + grow
        points.append(((128 + radius * math.cos(a)) * SCALE, (128 + radius * math.sin(a)) * SCALE))
    return points


def main():
    records = json.loads(MANIFEST.read_text())
    for key, colour in COLOURS.items():
        card = Image.new("RGBA", (SIZE * SCALE, SIZE * SCALE), (138, 138, 142, 0))
        draw = ImageDraw.Draw(card)
        draw.polygon(splash(5), fill="#8a8a8e")
        draw.polygon(splash(0), fill=colour)
        path = APP / f"public/assets/cards/{key}.png"
        card.resize((SIZE, SIZE), Image.LANCZOS).save(path)
        records[key] = dict(cardSha256=hashlib.sha256(path.read_bytes()).hexdigest(), origin="scripts/objects/swatches.py")
    MANIFEST.write_text(json.dumps(records, indent=2, sort_keys=True) + "\n")


if __name__ == "__main__":
    main()
