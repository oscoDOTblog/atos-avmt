"""Compare a 3D model with its concept art, round by round.

  views    a grid of angles, for finding the one the concept was drawn from
  round    concept, outline check, this round, last round and four other sides on one sheet
  colors   the concept's color and the latest round's in the same spot
  history  every round so far in one strip

Needs Python Playwright, Pillow, Chromium or Chrome, and a local three package.
"""
import argparse, base64, io, json, math, shutil, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont, ImageOps, ImageStat

HERE = Path(__file__).parent
PAPER, INK, OUTLINE = (52, 58, 70), (236, 238, 242), (255, 45, 149)
PICTURES = {".png", ".jpg", ".jpeg", ".webp"}
SERVED = {".js": "text/javascript", ".wasm": "application/wasm"}
SCENE = dict(maxTriangles=750_000, maxDrawCalls=200)  # Quest, both eyes, from web-3d-perf-budget
LIMITS = dict(maxTriangles=("triangles", "triangles"), maxDrawCalls=("drawCalls", "draw calls"),
              maxTextureMB=("textureMB", "MB of textures as KTX2"), maxSeeThrough=("seeThroughCount", "see-through materials"))
QUEST_3_PIXEL = math.radians(1 / 25)  # about 25 pixels per degree


class Problem(Exception):
    pass


def render(glb, shots, three, browser):
    """Return transparent pictures of a GLB and its measurements."""
    with open(glb, "rb") as f:
        if f.read(4) != b"glTF":
            raise Problem(f"{glb} is not a GLB file")
    three = three.resolve()
    if not (three / "build/three.module.js").is_file():
        raise Problem(f"No three package at {three}. Run `npm i three` and pass --three node_modules/three")
    from playwright.sync_api import sync_playwright, Error
    root, errors = "https://preview.invalid/", []
    page_html = ('<!doctype html><script type="importmap">{"imports":{"three":"/build/three.module.js",'
                 '"three/addons/":"/examples/jsm/"}}</script>')

    def serve(route):
        path = route.request.url.removeprefix(root)
        file = (three / path).resolve()
        if path == "":
            route.fulfill(body=page_html, content_type="text/html")
        elif path == "model.glb":
            route.fulfill(path=str(glb), content_type="model/gltf-binary")
        elif file.is_relative_to(three) and file.suffix in SERVED and file.is_file():
            route.fulfill(path=str(file), content_type=SERVED[file.suffix])
        else:
            route.abort()

    with sync_playwright() as pw:
        options = [dict(executable_path=browser)] if browser else [{}, dict(channel="chrome")]
        for i, option in enumerate(options):
            try:
                chrome = pw.chromium.launch(headless=True, args=["--enable-unsafe-swiftshader"], **option)
                break
            except Error as e:
                if i == len(options) - 1:
                    raise Problem("No browser found. Run `playwright install chromium` or pass --browser") from e
        page = chrome.new_page(service_workers="block")
        page.route("**/*", serve)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(root)
        try:
            data = page.evaluate((HERE / "render.js").read_text(), dict(url="model.glb", shots=shots))
        except Error as e:
            raise Problem(f"Could not draw {glb}: {e.message.splitlines()[0]}") from e
        finally:
            chrome.close()
    if errors:
        raise Problem("; ".join(errors))
    data["images"] = [Image.open(io.BytesIO(base64.b64decode(s))).convert("RGBA") for s in data["images"]]
    return data


def shot(azimuth, elevation, fov, width, height, pad=0.0):
    return dict(azimuth=azimuth, elevation=elevation, fov=fov, width=width, height=height, pad=pad)


def cell(picture, size, label):
    """Fit a picture on the background with its label underneath."""
    out = Image.new("RGB", (size[0], size[1] + 26), PAPER)
    if picture is None:
        ImageDraw.Draw(out).rectangle((0, 0, size[0] - 1, size[1] - 1), outline=(84, 92, 108))
    else:
        fitted = ImageOps.contain(picture.convert("RGBA"), size, Image.LANCZOS)
        out.paste(fitted, ((size[0] - fitted.width) // 2, (size[1] - fitted.height) // 2), fitted)
    ImageDraw.Draw(out).text((4, size[1] + 5), label, INK, ImageFont.load_default(14))
    return out


def grid(cells, columns, gap=10):
    rows = [cells[i:i + columns] for i in range(0, len(cells), columns)]
    width = max(sum(c.width + gap for c in r) for r in rows) + gap
    out = Image.new("RGB", (width, sum(max(c.height for c in r) + gap for r in rows) + gap), PAPER)
    y = gap
    for r in rows:
        x = gap
        for c in r:
            out.paste(c, (x, y))
            x += c.width + gap
        y += max(c.height for c in r) + gap
    return out


def read_json(path):
    try:
        data = json.loads(path.read_text())
    except (OSError, json.JSONDecodeError) as e:
        raise Problem(f"Could not read {path}: {e}")
    if not isinstance(data, dict):
        raise Problem(f"{path} should hold one JSON object")
    return data


def with_project(t, path):
    """Fill in what the target leaves out from the project's settings for this role."""
    if not t.get("project"):
        t["scene"] = {**SCENE, **t.get("scene", {})}
        return t
    file = path.parent / t["project"]
    project = read_json(file)
    rounds = project.get("concepts", {}).get("rounds", [1])
    if not rounds or not all(type(n) is int and n > 0 for n in rounds):
        raise Problem(f"concepts.rounds in {file.name} should list the pictures per round, such as [4, 3, 1]")
    roles = project.get("roles", {})
    if roles and t.get("role") not in roles:
        raise Problem(f"Set role in {path.name} to one of: {', '.join(roles)}")
    return {**roles.get(t.get("role"), {}), **t, "scene": {**SCENE, **project.get("scene", {})}}


def load_target(path):
    t = with_project(read_json(path), path)
    image = path.parent / t.get("concept", "")
    if not image.is_file():
        raise Problem(f"The concept image {image} doesn't exist. The path is relative to {path.name}")
    art = ImageOps.exif_transpose(Image.open(image)).convert("RGBA")
    art = Image.alpha_composite(Image.new("RGBA", art.size, PAPER + (255,)), art).convert("RGB")
    crop = t.get("crop", [0, 0, 1, 1])
    if len(crop) != 4 or not (0 <= crop[0] < crop[2] <= 1 and 0 <= crop[1] < crop[3] <= 1):
        raise Problem("crop must be [left, top, right, bottom] as fractions from 0 to 1")
    t["art"] = art.crop([round(c * s) for c, s in zip(crop, art.size * 2)])
    view = t.get("view", {})
    t["view"] = {k: float(view.get(k, d)) for k, d in dict(azimuth=35, elevation=12, fov=35).items()}
    if not 5 <= t["view"]["fov"] <= 100:
        raise Problem("view.fov must be between 5 and 100")
    return t


def past_rounds(folder):
    return sorted((p for p in folder.glob("*") if p.name.isdigit() and (p / "report.json").is_file()),
                  key=lambda p: int(p.name))


def outline_on(art, picture):
    """Draw the model's outline over the concept, in the same frame."""
    base = Image.blend(art.convert("RGB"), Image.new("RGB", art.size, PAPER), 0.25)
    alpha = ImageOps.contain(picture.getchannel("A"), art.size, Image.LANCZOS)
    mask = Image.new("L", art.size)
    mask.paste(alpha, ((art.width - alpha.width) // 2, (art.height - alpha.height) // 2))
    mask = mask.point(lambda a: 255 * (a > 16))  # low, so see-through glass counts as solid
    edge = ImageChops.subtract(mask.filter(ImageFilter.MaxFilter(5)), mask.filter(ImageFilter.MinFilter(3)))
    base.paste(OUTLINE, mask=edge)
    return base


def cmd_views(a):
    t = load_target(a.target) if a.target else None
    fov = a.fov or (t["view"]["fov"] if t else 35)
    if a.around is None:
        angles, columns, size = [(z, e) for e in (5, 25) for z in range(0, 360, 45)], 4, (300, 220)
    else:
        angles, columns, size = [(a.around + d, e) for e in (2, 7, 12, 20) for d in (-12, -6, 0, 6, 12)], 5, (300, 220)
    if t:
        size = (300, max(1, round(300 * t["art"].height / t["art"].width)))
    data = render(a.model, [shot(z, e, fov, *size, 0 if t else 0.05) for z, e in angles], a.three, a.browser)
    pictures = data["images"]
    if t:
        art = t["art"].resize(size, Image.LANCZOS)
        pictures = [outline_on(art, p) for p in pictures]
    cells = [cell(p, size, f"azimuth {z:g}   elevation {e:g}") for p, (z, e) in zip(pictures, angles)]
    a.out.parent.mkdir(parents=True, exist_ok=True)
    grid(cells, columns).save(a.out)
    print(f"{a.out}: {len(cells)} views at fov {fov:g}")


def cmd_round(a):
    t = load_target(a.target)
    art, view = t["art"], t["view"]
    scale = min(620 / art.width, 420 / art.height)
    size = (max(1, round(art.width * scale)), max(1, round(art.height * scale)))
    art = art.resize(size, Image.LANCZOS)
    room = (max(size[0], 300), size[1])  # labels need some width beside a tall object
    done = past_rounds(a.out)
    last = json.loads((done[-1] / "report.json").read_text()) if done else None
    number = int(done[-1].name) + 1 if done else 1
    report = dict(round=number, view=view)
    sides = []
    if a.model.suffix.lower() in PICTURES:
        here = ImageOps.exif_transpose(Image.open(a.model)).convert("RGBA")
        outlined = None
    else:
        around = [("front", 0, 5), ("left side", 90, 5), ("back", 180, 5), ("right side", 270, 5), ("top", 90, 90)]
        width = (room[0] * 2 + 10 - 40) // 5
        shots = [shot(view["azimuth"], view["elevation"], view["fov"], size[0] * 2, size[1] * 2)]
        shots += [shot(z, e, 20, width, 150, 0.05) for _, z, e in around]
        data = render(a.model, shots, a.three, a.browser)
        pictures = data.pop("images")
        here = pictures[0]
        outlined = outline_on(art, here)
        sides = [cell(p, (width, 150), n) for p, (n, _, _) in zip(pictures[1:], around)]
        report.update(data)
    folder = a.out / f"{number:02d}"
    folder.mkdir(parents=True)
    here.save(folder / "view.png")
    shutil.copy2(a.model, folder / ("model" + a.model.suffix.lower()))
    for extra in a.save:
        shutil.copy2(extra, folder / extra.name)
    before = Image.open(done[-1] / "view.png") if done else None
    top = grid([
        cell(art, room, "concept"),
        cell(here, room, f"round {number}"),
        cell(outlined, room, "model outline on the concept" if outlined else "no outline for a screenshot"),
        cell(before, room, f"round {number - 1}" if done else "no earlier round")], 2)
    below = grid(sides, 5) if sides else None
    sheet = Image.new("RGB", (top.width, top.height + (below.height - 10 if below else 0)), PAPER)
    if below:
        sheet.paste(below, (0, top.height - 10))
    sheet.paste(top, (0, 0))
    sheet.save(folder / "sheet.png")
    if "texels" in report:
        # Mipmaps add a third. KTX2 takes about 1 byte per pixel on the GPU, PNG and JPEG take 4.
        report["textureMB"] = round(report["texels"] * 4 / 3 / 2**20, 1)
        report["seeThroughCount"] = len(report["seeThrough"])
    over = [f"{report[k]} {label}, limit {t[limit]}" for limit, (k, label) in LIMITS.items()
            if t.get(limit) is not None and report.get(k, 0) > t[limit]]
    (folder / "report.json").write_text(json.dumps(report, indent=2) + "\n")
    print(f"Round {number}: open {folder / 'sheet.png'}")
    if "triangles" in report:
        change = f" ({report['triangles'] - last['triangles']:+d})" if last and "triangles" in last else ""
        print(f"{report['triangles']} triangles{change}, {report['drawCalls']} draw calls, "
              f"{report['materials']} materials, {' x '.join(map(str, report['metres']))} m (width x height x depth)")
        print_quest(t, report)
    if t.get("mustHave"):
        print("Answer yes or no for each, from the sheet:")
        for i, line in enumerate(t["mustHave"], 1):
            print(f"  {i}. {line}")
    if over:
        print("OVER THE LIMIT: " + "; ".join(over), file=sys.stderr)
    return int(bool(over))


def print_quest(t, report):
    copies, scene = t.get("copies", 1), t["scene"]
    calls = report["drawCalls"] * 2 * (1 if t.get("instanced") else copies)
    triangles = report["triangles"] * 2 * copies
    print(f"Quest, {copies} in view, both eyes: {calls} of {scene['maxDrawCalls']} draw calls "
          f"({calls / scene['maxDrawCalls']:.0%}), {triangles} of {scene['maxTriangles']} triangles "
          f"({triangles / scene['maxTriangles']:.0%})")
    if report["textures"]:
        print(f"{report['textures']} textures: {report['textureMB']} MB in memory as KTX2, "
              f"{report['textureMB'] * 4:.1f} MB if left as PNG or JPEG")
    if report["seeThrough"]:
        print(f"See-through, so slow on a headset: {', '.join(report['seeThrough'])}")
    if t.get("viewFrom"):
        print(f"From {t['viewFrom']} m, one Quest 3 pixel covers {t['viewFrom'] * QUEST_3_PIXEL * 1000:.1f} mm. "
              "Smaller details won't show")


def cmd_colors(a):
    art, done = load_target(a.target)["art"], past_rounds(a.rounds)
    if not done:
        raise Problem(f"No rounds in {a.rounds}")
    view = Image.open(done[-1] / "view.png").convert("RGBA")
    fitted = ImageOps.pad(view, art.size, Image.LANCZOS, color=(0, 0, 0, 0))
    for box in a.box:
        try:
            l, t, r, b = [float(n) for n in box.split(",")]
        except ValueError:
            raise Problem(f"{box} should be left,top,right,bottom")
        if not (0 <= l < r <= 1 and 0 <= t < b <= 1):
            raise Problem(f"{box} should be fractions from 0 to 1, with left before right and top before bottom")
        spot = [round(l * art.width), round(t * art.height), round(r * art.width), round(b * art.height)]
        spot[2], spot[3] = max(spot[2], spot[0] + 1), max(spot[3], spot[1] + 1)
        made, mask = fitted.crop(spot), fitted.crop(spot).getchannel("A").point(lambda x: 255 * (x > 16))
        ours = "nothing there" if not mask.getbbox() else hexcode(ImageStat.Stat(made.convert("RGB"), mask).median)
        print(f"{box}   concept {hexcode(ImageStat.Stat(art.crop(spot)).median)}   round {int(done[-1].name)} {ours}")


def hexcode(rgb):
    return "#" + "".join(f"{int(c):02x}" for c in rgb)


def cmd_history(a):
    done = past_rounds(a.rounds)
    if not done:
        raise Problem(f"No rounds in {a.rounds}")
    views = [Image.open(p / "view.png") for p in done]
    size = (360, max(60, min(360, max(round(360 * v.height / v.width) for v in views))))
    cells = [cell(load_target(a.target)["art"], size, "concept")] if a.target else []
    cells += [cell(v, size, f"round {int(p.name)}") for p, v in zip(done, views)]
    out = a.out or a.rounds / "history.png"
    grid(cells, min(4, len(cells))).save(out)
    print(out)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(required=True)
    tools = argparse.ArgumentParser(add_help=False)
    tools.add_argument("--three", type=Path, default=Path("node_modules/three"))
    tools.add_argument("--browser", help="Path to a Chromium or Chrome program")
    s = sub.add_parser("views", parents=[tools], help="find the angle the concept was drawn from")
    s.add_argument("model", type=Path)
    s.add_argument("--out", type=Path, default=Path("views.png"))
    s.add_argument("--fov", type=float, help="lens angle, default from the target or 35")
    s.add_argument("--target", type=Path, help="draw each outline over this target's concept")
    s.add_argument("--around", type=float, metavar="AZIMUTH", help="a closer look near one angle")
    s.set_defaults(run=cmd_views)
    s = sub.add_parser("round", parents=[tools], help="save a round and its comparison sheet")
    s.add_argument("model", type=Path, help="a GLB, or a screenshot taken from the concept's angle")
    s.add_argument("--target", type=Path, default=Path("target.json"))
    s.add_argument("--out", type=Path, default=Path("rounds"))
    s.add_argument("--save", type=Path, nargs="*", default=[], help="source files to keep with this round")
    s.set_defaults(run=cmd_round)
    s = sub.add_parser("colors", help="compare colors in the same spot")
    s.add_argument("rounds", type=Path)
    s.add_argument("--target", type=Path, default=Path("target.json"))
    s.add_argument("--box", action="append", required=True, metavar="L,T,R,B", help="spot inside the crop, as fractions")
    s.set_defaults(run=cmd_colors)
    s = sub.add_parser("history", help="show every round in one strip")
    s.add_argument("rounds", type=Path)
    s.add_argument("--target", type=Path)
    s.add_argument("--out", type=Path)
    s.set_defaults(run=cmd_history)
    a = p.parse_args()
    for file in [getattr(a, "model", None), *getattr(a, "save", [])]:
        if file and not file.is_file():
            raise Problem(f"{file} doesn't exist")
    return a.run(a) or 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Problem as e:
        print(f"Error: {e}", file=sys.stderr)
        sys.exit(2)
