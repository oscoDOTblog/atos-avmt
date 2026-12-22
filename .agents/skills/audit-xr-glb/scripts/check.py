"""Offline GLB smoke test. Requires Python Playwright, Chromium and a local Three.js package."""
import argparse, json
from pathlib import Path
from playwright.sync_api import sync_playwright

def main():
    p = argparse.ArgumentParser()
    p.add_argument("files", nargs="+", type=Path)
    p.add_argument("--three", type=Path, default=Path("node_modules/three"))
    p.add_argument("--browser", help="Path to an installed Chromium executable")
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--require", action="append", default=[])
    p.add_argument("--max-triangles", type=int)
    p.add_argument("--height", type=float, help="Expected Y extent in meters")
    p.add_argument("--tolerance", type=float, default=.002)
    p.add_argument("--lods", action="store_true", help="Ordered high to low versions of one asset")
    a = p.parse_args()
    a.out.mkdir(parents=True,exist_ok=True)
    if any(a.out.iterdir()):
        p.error('Choose an empty output folder')
    root = "https://preview.invalid/"
    modules = ["build/three.module.js","build/three.core.js",
               "examples/jsm/loaders/GLTFLoader.js","examples/jsm/utils/BufferGeometryUtils.js",
               "examples/jsm/utils/SkeletonUtils.js"]  # GLTFLoader imports this since three r183
    resources = {root+m:(a.three/m) for m in modules if (a.three/m).is_file()}
    if root+modules[0] not in resources:
        p.error("Pass --three pointing to the installed three package")
    html = """<!doctype html><style>body{margin:0}canvas{display:block}</style>
    <script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script>"""
    errors, reports = [], []
    def route(r):
        url=r.request.url
        if url==root:
            r.fulfill(body=html,content_type="text/html")
        elif url in resources:
            r.fulfill(path=str(resources[url]),content_type="text/javascript" if url.endswith(".js") else "model/gltf-binary")
        else:
            r.abort()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=a.browser,headless=True)
        page = browser.new_page(viewport={"width":960,"height":480},service_workers="block")
        page.route("**/*",route)
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("console",lambda e:errors.append(e.text) if e.type=="error" else None)
        for i,file in enumerate(a.files):
            with file.open("rb") as src:
                magic=src.read(4)
            if file.suffix.lower()!=".glb" or magic!=b"glTF":
                p.error(f"Expected a GLB file at {file}")
            name=f"model{i}.glb"
            resources[root+name]=file
            page.goto(root)
            data = page.evaluate(Path(__file__).with_name('render.js').read_text(),name)
            page.screenshot(path=str(a.out/f'{i:02d}.png'))
            data.update(file=str(file),bytes=file.stat().st_size)
            for node in a.require:
                if node not in data['names']:
                    errors.append(f'{file} missing {node}')
            if a.max_triangles is not None and data['triangles']>a.max_triangles:
                errors.append(f'{file} exceeds triangle target')
            if a.height is not None and abs(data['size'][1]-a.height)>a.tolerance:
                errors.append(f'{file} height outside tolerance')
            if i and a.lods:
                if data['triangles']>=reports[-1]['triangles']:
                    errors.append(f'{file} triangle count did not decrease')
                first=reports[0]['sockets']
                if first.keys()!=data['sockets'].keys() or any(
                    abs(x-y)>1e-4 for key in first for x,y in zip(first[key],data['sockets'][key])):
                    errors.append(f'{file} changed socket set or transforms')
            reports.append(data)
        browser.close()
    result=json.dumps(dict(models=reports,errors=errors),indent=2,allow_nan=False)
    (a.out/'report.json').write_text(result+'\n')
    print(result)
    return int(bool(errors))
if __name__=="__main__":
    raise SystemExit(main())
