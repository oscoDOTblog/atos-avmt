#!/usr/bin/env node
// Report size, estimated draw calls, triangles, and texture formats for .glb/.gltf files,
// and exit non-zero when a budget is exceeded. No dependencies.
//
// Usage: node glb-budget.mjs <file...> [--max-mb N] [--max-draws N] [--max-tris N] [--per-file] [--json]
//
// Limits apply to the total of all files, for models that load together. With --per-file they
// apply to each file separately, for LOD levels or unrelated models.

import { readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";

const args = process.argv.slice(2);
const files = [];
const limits = {};
let asJson = false;
let perFile = false;
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--json") asJson = true;
  else if (a === "--per-file") perFile = true;
  else if (a === "--max-mb" || a === "--max-draws" || a === "--max-tris") {
    const v = Number(args[++i]);
    if (!Number.isFinite(v)) fail(`${a} needs a number`);
    limits[a.slice(6)] = v;
  } else if (a === "-h" || a === "--help") {
    console.log("Usage: node glb-budget.mjs <file...> [--max-mb N] [--max-draws N] [--max-tris N] [--per-file] [--json]");
    console.log("Limits apply to the total of all files, or to each file with --per-file.");
    process.exit(0);
  } else files.push(a);
}
if (!files.length) fail("No input files. Run with --help for usage.");

function fail(msg) {
  console.error(`glb-budget: ${msg}`);
  process.exit(2);
}

function readGltf(path) {
  const buf = readFileSync(path);
  if (buf.readUInt32LE(0) === 0x46546c67) {
    // GLB: 12-byte header, then chunks. First chunk is JSON.
    const jsonLen = buf.readUInt32LE(12);
    if (buf.readUInt32LE(16) !== 0x4e4f534a) throw new Error("first GLB chunk is not JSON");
    return JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  }
  return JSON.parse(buf.toString("utf8"));
}

function externalBytes(gltf, path) {
  // Sum referenced external buffers/images for .gltf files (not data: URIs).
  let total = 0;
  for (const item of [...(gltf.buffers || []), ...(gltf.images || [])]) {
    if (item.uri && !item.uri.startsWith("data:")) {
      try {
        total += statSync(resolve(dirname(path), decodeURIComponent(item.uri))).size;
      } catch {
        /* missing file: ignore here */
      }
    }
  }
  return total;
}

function primitiveTriangles(gltf, prim) {
  const mode = prim.mode ?? 4;
  const acc = prim.indices !== undefined ? gltf.accessors?.[prim.indices] : gltf.accessors?.[prim.attributes?.POSITION];
  const n = acc?.count ?? 0;
  if (mode === 4) return Math.floor(n / 3); // TRIANGLES
  if (mode === 5 || mode === 6) return Math.max(0, n - 2); // STRIP / FAN
  return 0; // points and lines
}

function analyze(path) {
  const gltf = readGltf(path);
  const bytes = statSync(path).size + externalBytes(gltf, path);
  const meshes = gltf.meshes || [];
  const nodes = gltf.nodes || [];

  // Walk the default scene (or all scenes) to count each placed mesh.
  const sceneIdx = gltf.scene ?? 0;
  const roots = gltf.scenes?.[sceneIdx]?.nodes ?? nodes.map((_, i) => i);
  let draws = 0;
  let tris = 0;
  let instancedNodes = 0;
  const seen = new Set();
  const stack = [...roots];
  while (stack.length) {
    const ni = stack.pop();
    if (seen.has(ni)) continue;
    seen.add(ni);
    const node = nodes[ni];
    if (!node) continue;
    if (node.mesh !== undefined && meshes[node.mesh]) {
      const inst = node.extensions?.EXT_mesh_gpu_instancing;
      let copies = 1;
      if (inst) {
        instancedNodes++;
        const attr = Object.values(inst.attributes || {})[0];
        copies = gltf.accessors?.[attr]?.count ?? 1;
      }
      for (const prim of meshes[node.mesh].primitives || []) {
        draws += 1; // one call per primitive; GPU instancing draws all copies at once
        tris += primitiveTriangles(gltf, prim) * copies;
      }
    }
    for (const c of node.children || []) stack.push(c);
  }

  const textures = (gltf.textures || []).map((t, i) => {
    const ext = t.extensions || {};
    const src = ext.KHR_texture_basisu?.source ?? ext.EXT_texture_webp?.source ?? ext.EXT_texture_avif?.source ?? t.source;
    const img = gltf.images?.[src] || {};
    let type = img.mimeType || (img.uri?.match(/\.(\w+)$/)?.[1] ?? "unknown").toLowerCase();
    if (ext.KHR_texture_basisu) type = "image/ktx2";
    type = type.replace(/^image\//, "").replace("jpg", "jpeg");
    return { index: i, name: img.name || t.name || `texture_${i}`, type };
  });
  const uncompressed = textures.filter((t) => t.type !== "ktx2");

  return {
    file: path,
    bytes,
    mb: +(bytes / 1048576).toFixed(3),
    drawCalls: draws,
    triangles: tris,
    meshes: meshes.length,
    materials: (gltf.materials || []).length,
    instancedNodes,
    textures: textures.length,
    uncompressedTextures: uncompressed.map((t) => `${t.name} (${t.type})`),
    extensions: gltf.extensionsUsed || [],
  };
}

const reports = [];
for (const f of files) {
  try {
    reports.push(analyze(f));
  } catch (e) {
    fail(`${f}: ${e.message}`);
  }
}

const total = reports.reduce(
  (a, r) => ({ bytes: a.bytes + r.bytes, draws: a.draws + r.drawCalls, tris: a.tris + r.triangles }),
  { bytes: 0, draws: 0, tris: 0 },
);
total.mb = +(total.bytes / 1048576).toFixed(3);
const fmt = (b) => (b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`);
const over = [];
function check({ bytes, draws, tris }, label = "") {
  if (limits.mb !== undefined && bytes / 1048576 > limits.mb) over.push(`${label}size ${fmt(bytes)} > ${limits.mb} MB`);
  if (limits.draws !== undefined && draws > limits.draws) over.push(`${label}draw calls ${draws} > ${limits.draws}`);
  if (limits.tris !== undefined && tris > limits.tris) over.push(`${label}triangles ${tris} > ${limits.tris}`);
}
if (perFile) for (const r of reports) check({ bytes: r.bytes, draws: r.drawCalls, tris: r.triangles }, `${r.file}: `);
else check(total);

if (asJson) {
  console.log(JSON.stringify({ reports, total, limits, perFile, over }, null, 2));
} else {
  for (const r of reports) {
    console.log(`\n${r.file}`);
    console.log(`  size        ${fmt(r.bytes)}`);
    console.log(`  draw calls  ~${r.drawCalls} (before shadow passes)`);
    console.log(`  triangles   ${r.triangles.toLocaleString("en-US")}`);
    console.log(`  meshes ${r.meshes}, materials ${r.materials}, instanced nodes ${r.instancedNodes}`);
    console.log(`  textures    ${r.textures} (${r.uncompressedTextures.length} not KTX2)`);
    for (const t of r.uncompressedTextures) console.log(`    ! ${t}`);
    if (r.extensions.length) console.log(`  extensions  ${r.extensions.join(", ")}`);
  }
  if (reports.length > 1 && !perFile) {
    console.log(`\nTotal: ${fmt(total.bytes)}, ~${total.draws} draw calls, ${total.tris.toLocaleString("en-US")} triangles`);
  }
  console.log(over.length ? `\nOVER BUDGET: ${over.join("; ")}` : "\nWithin budget.");
}
process.exit(over.length ? 1 : 0);
