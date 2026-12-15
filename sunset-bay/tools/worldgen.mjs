#!/usr/bin/env node
// Offline world generator for Sunset Bay. Produces the height field, surface maps,
// road network, rivers, lakes and places that the game streams at runtime.
//
//   node tools/worldgen.mjs [--preview dir] [--fast]
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import { Grid, writePNG, clamp, smoothstep, lerp, blur } from './world/util.mjs';
import * as L from './world/layout.mjs';
import { landMask, coastDistance, baseRelief, erode, thermal, carveWater, flattenTowns } from './world/terrain.mjs';
import { buildRoads } from './world/roads.mjs';
import { surfaceMaps } from './world/surface.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);
const fast = args.includes('--fast');
const previewDir = opt('--preview', null);
const SEED = 20261215;
const { W, H } = L;
const t0 = Date.now();
const log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6) + 's', ...a);

// 1. land, coast distance and base relief
const land = landMask(SEED);
const coast = coastDistance(land);
log('land mask');
const h = baseRelief(SEED, land, coast);
log('base relief');
// 2. erosion
erode(h, land, { droplets: fast ? 150000 : 1100000, seed: SEED + 3 });
log('hydraulic erosion');
thermal(h, land, 14, 0.85);
log('thermal erosion');
// 3. water: rivers, canyon, lakes; towns
const water = carveWater(h, land, SEED);
log('rivers, canyon, lakes');
flattenTowns(h);
log('towns');
// Engine frame: the downtown block, marina and the barrier beach are at sea level.
for (let v = 0; v < H; v++)
  for (let u = 0; u < W; u++) {
    const x = (u + 0.5 - 994) * 10, z = (v + 0.5 - 758) * 10, id = v * W + u;
    if (x >= -40 && x <= 505 && Math.abs(z) <= 520) h.a[id] = land[id] ? 0 : Math.min(h.a[id], -2);
    if (x < -22 && x >= -236 && z >= -416 && z <= 55) h.a[id] = 0;
    if (!land[id] && h.a[id] > -0.6) h.a[id] = -0.6;
    if (land[id] && h.a[id] < 0.3 && !(x >= -40 && x <= 505 && Math.abs(z) <= 520)) h.a[id] = 0.3;
  }
// 4. roads (routes, grading, bridges)
const roads = buildRoads(h, land, water, { fast, verbose: true });
log('roads');
// 5. surface: moisture, forest, zones, ambient occlusion, sun visibility, masks
const surf = surfaceMaps(h, land, coast, water, roads);
log('surface maps');

// ---------------------------------------------------------------- outputs
const outDir = path.join(root, 'assets/world');
fs.mkdirSync(outDir, { recursive: true });
const deflate = (buf) => zlib.deflateSync(buf, { level: 9 });
// Heights: Int16, 5 cm units, predicted from the left/up neighbours (LOCO-I median) for compression.
const q = new Int16Array(W * H);
for (let i = 0; i < q.length; i++) q[i] = clamp(Math.round(h.a[i] * 20), -32768, 32767);
const res = new Int16Array(W * H);
for (let j = 0; j < H; j++)
  for (let i = 0; i < W; i++) {
    const a = i ? q[j * W + i - 1] : 0, b = j ? q[(j - 1) * W + i] : 0, c = i && j ? q[(j - 1) * W + i - 1] : 0;
    const p = c >= Math.max(a, b) ? Math.min(a, b) : c <= Math.min(a, b) ? Math.max(a, b) : a + b - c;
    res[j * W + i] = q[j * W + i] - p;
  }
fs.writeFileSync(path.join(outDir, 'height.bin'), deflate(Buffer.from(res.buffer)));
fs.writeFileSync(path.join(outDir, 'surface.bin'), deflate(Buffer.from(surf.surface)));
const zoneOut = Buffer.alloc(W * H);
for (let i = 0; i < W * H; i++) zoneOut[i] = surf.zone[i] | (roads.roadMask[i] === 1 ? 128 : 0);
fs.writeFileSync(path.join(outDir, 'zone.bin'), deflate(zoneOut));
const r2 = (v) => Math.round(v * 100) / 100;
const r1 = (v) => Math.round(v * 10) / 10;
// Races: checkpoints every ~260 m along chains of roads.
function raceFrom(name, desc, chain, speed) {
  const pts = [];
  for (const [id, from, to] of chain) {
    const r = roads.list.find((q) => q.id === id);
    let p = r.pts.map(([u, v]) => [(u - 994) * 10, (v - 758) * 10]);
    const near = (q) => p.reduce((b, c, i) => (Math.hypot(c[0] - q[0], c[1] - q[1]) < Math.hypot(p[b][0] - q[0], p[b][1] - q[1]) ? i : b), 0);
    let a = from ? near([(from[0] - 994) * 10, (from[1] - 758) * 10]) : 0, b = to ? near([(to[0] - 994) * 10, (to[1] - 758) * 10]) : p.length - 1;
    p = a <= b ? p.slice(a, b + 1) : p.slice(b, a + 1).reverse();
    for (const q of p) pts.push(q);
  }
  const out = [pts[0]];
  let acc = 0, len = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    acc += d;
    len += d;
    if (acc >= 260) {
      out.push(pts[i]);
      acc = 0;
    }
  }
  if (acc > 60) out.push(pts[pts.length - 1]);
  return { name, desc, time: Math.round((len / speed) * 1.3 + 12), points: out.map(([x, z]) => [r1(x), r1(z)]) };
}
const races = [
  raceFrom('Kanyon Rallisi', 'Ovadan kanyona tırman, kemer köprüden geç ve vadiden geri dön.', [['kuzey', [846, 708], null], ['kemer'], ['dag']], 21),
  raceFrom('Kartal Geçidi', 'Mavi Göl kıyısından dağ geçidini aşıp Turkuaz Koyu’na in.', [['gecit']], 17),
  raceFrom('Sahil Turu', 'Batı sahilinin virajlarında Kıyı Kasabası’ndan güney sahiline uzan.', [['batisahil', [160, 580], [450, 1286]]], 22),
];
const data = {
  size: [W, H],
  roads: roads.list.map((r) => ({ id: r.id, type: r.type, name: r.name || '', pts: r.pts.map(([u, v]) => [r2(u), r2(v)]), y: r.y.map(r1), smooth: r.smooth !== false })),
  bridges: roads.bridges.map((b) => ({ kind: b.kind, road: b.road, type: b.type, pts: b.pts.map(([x, z, y]) => [r1(x), r1(z), r1(y)]), width: b.width })),
  rivers: water.rivers.map((r) => ({ name: r.name, width: r.width, pts: r.line.map(([u, v], i) => [r1((u - 994) * 10), r1((v - 758) * 10), r1(r.level[i])]), canyon: r.canyon })),
  lakes: water.lakes.map((l) => ({ name: l.name, level: l.level, pts: l.poly.map(([u, v]) => [r1((u - 994) * 10), r1((v - 758) * 10)]) })),
  places: L.places,
  landmarks: roads.landmarks,
  separated: roads.separated.map(([x, z]) => [r1(x), r1(z)]),
  races,
};
fs.writeFileSync(path.join(root, 'src/world/world-data.js'), '// Generated by tools/worldgen.mjs. Do not edit by hand.\nconst WORLD = ' + JSON.stringify(data) + ';\n');
for (const f of ['height.bin', 'surface.bin', 'zone.bin']) log(f, (fs.statSync(path.join(outDir, f)).size / 1024).toFixed(0) + ' KB');

// ---------------------------------------------------------------- previews
if (previewDir) {
  fs.mkdirSync(previewDir, { recursive: true });
  const rgb = new Uint8Array(W * H * 3);
  const sun = [-0.53, 0.72, -0.448];
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const id = j * W + i;
      const hx = (h.get(i + 1, j) - h.get(i - 1, j)) / 20, hz = (h.get(i, j + 1) - h.get(i, j - 1)) / 20;
      const n = [-hx, 1, -hz], nl = Math.hypot(...n);
      let lit = clamp((n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]) / nl, 0, 1);
      const aoV = surf.surface[id * 4 + 2] / 255, sunV = surf.surface[id * 4 + 3] / 255;
      lit = (0.3 + 0.7 * lit * sunV) * (0.55 + 0.45 * aoV);
      let c;
      const y = h.a[id];
      const zone = surf.zone[id];
      const forest = surf.surface[id * 4] / 255, moist = surf.surface[id * 4 + 1] / 255;
      if (y < 0 && !land[id]) c = y > -4 ? [90, 170, 180] : [40, 90, 150];
      else {
        const Z = {
          1: [196, 176, 104], 2: [104, 128, 84], 3: [170, 168, 165], 4: [226, 210, 166], 5: [96, 130, 62], 6: [70, 98, 60],
          7: [150, 150, 128], 8: [170, 168, 92], 9: [150, 150, 150], 10: [140, 136, 84], 11: [176, 96, 62], 12: [60, 110, 150], 13: [128, 120, 112],
        };
        c = (Z[zone] || [120, 140, 80]).slice();
        if (zone !== 12 && zone !== 3 && zone !== 9) c = c.map((v, k) => lerp(v, [lerp(180, 90, moist), lerp(170, 140, moist), lerp(100, 70, moist)][k], 0.25));
        if (zone !== 12) c = c.map((v, k) => lerp(v, (zone === 6 ? [36, 60, 40] : [44, 76, 36])[k], forest * 0.75));
      }
      rgb[id * 3] = clamp(c[0] * lit, 0, 255);
      rgb[id * 3 + 1] = clamp(c[1] * lit, 0, 255);
      rgb[id * 3 + 2] = clamp(c[2] * lit, 0, 255);
    }
  // roads, coloured by cut (magenta), bridge (red), track (brown), highway (cream)
  for (const r of roads.roads) {
    for (let k = 0; k < r.pts.length - 1; k++) {
      const [a, b] = [r.pts[k], r.pts[k + 1]];
      const cut = r.ground[k] - r.y[k];
      let col = r.type === 1 ? [255, 236, 180] : r.type === 4 ? [176, 132, 90] : [250, 250, 250];
      if (cut > 12) col = [255, 0, 255];
      if (r.span[k]) col = [255, 60, 40];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2);
      for (let s = 0; s <= n; s++) {
        const u = Math.round(lerp(a[0], b[0], s / n) - 0.5), v = Math.round(lerp(a[1], b[1], s / n) - 0.5);
        if (u >= 0 && v >= 0 && u < W && v < H) rgb.set(col, (v * W + u) * 3);
      }
    }
  }
  writePNG(path.join(previewDir, 'world.png'), W, H, rgb);
  log('preview written');
}
