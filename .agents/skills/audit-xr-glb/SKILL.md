---
name: audit-xr-glb
description: Check exported GLB files for Three.js, WebXR, IWSDK and Meta Quest. Use to inspect or troubleshoot a model's file size, dimensions, orientation, sockets, LOD levels, triangles, draw calls, textures or browser preview, or to fail CI when a model is over its limit. Not for a slow running scene or whole-app performance.
---

# Audit XR GLB

This skill covers individual model files. For frame time, whole-scene limits or load time use web-3d-perf-budget if available.

1. Identify the exported files, intended use, dimensions, required named nodes, target device, and project-specific limits. Separate visual models from collision meshes. Preserve originals. For a review, report findings before modifying project assets. Set SKILL to this directory.
2. Start with the static check. It needs only Node and reads compressed models, including Meshopt, Draco and KTX2. It reports file size, estimated draw calls, triangles, materials and textures that are not KTX2.

```sh
node "$SKILL/scripts/glb-budget.mjs" lod0.glb lod1.glb --per-file --max-tris 5000 --max-draws 4
```

Use --per-file for LOD levels or unrelated models. Omit it when the files load together and share one limit. Take limits from the project. The numbers above are examples. Counts are for one eye, so double them before comparing with web-3d-perf-budget's Quest limits. Exit 1 means over a limit and 2 means unreadable input. For CI, copy the script into the project and run it there.

3. For ordinary self-contained GLBs run the browser preview, scripts/check.py with scripts/render.js in the same directory. Use a trusted local Three.js installation, Python Playwright and Chromium with WebGL. Pass --browser with a Chromium executable if Playwright has no bundled browser. If needed use a disposable environment with the project's pinned Three.js version. Keep project dependencies unchanged during standalone inspection.

```sh
python3 "$SKILL/scripts/check.py" lod0.glb lod1.glb --three ./node_modules/three --out ./review-01 --lods --height 0.40 --require SOCKET_grip --require SOCKET_tip
```

4. Adapt or omit example constraints. Use an empty output directory. With --lods supply levels of one asset ordered high to low. The script compares SOCKET_ world transforms at 0.0001 component tolerance and requires decreasing submitted triangles. Use --require for exact loaded names, --height for Y extent in meters, --tolerance for height tolerance in meters (default 0.002), and --max-triangles only for a known cap. Run a separate check for proxies. A failed load or check exits nonzero.
5. Read report.json and inspect both views of each numbered PNG. Check dimensions, orientation, visible holes, normals, palette, scale, attachment positions, draw calls and material splits. Views auto-fit each GLB. Compare numeric bounds for scale and use a shared camera in-engine to judge transitions. Counts describe a single static preview render. Inspect joints, deforming bounds, loaded clip names and representative animated poses separately. Texture counts reflect material references, not memory.
6. The browser preview does not load Draco, Meshopt or KTX2 models, external resources or custom shaders. For those use the project's configured loader and asset paths. The preview blocks requests outside the provided files. For format errors use an available glTF validator. Report missing checks if runtime tools are unavailable.
7. Read references/runtime.md when checking the model inside the app. Distinguish model inspection, desktop simulation and on-device results. Report findings in order of gameplay impact, measurements, fixes applied or recommended and outstanding device tests.

For the build-xr-vehicles sedan, run its scripts/check.py with the same dimensions on each revision, then scripts/clearance.py on all levels. Compare named paint slots and the parent of each wheel. Record static steering, orbit review and headset results separately.
