// Surface maps: biomes (zones), forest cover, moisture, baked ambient occlusion and
// mountain shadows, plus the engine's land/urban/sand/greenness mask.
import { Grid, makeNoise, blur, pointInPoly, distToSegment, smoothstep, clamp, lerp } from './util.mjs';
import { edt } from './terrain.mjs';
import * as L from './layout.mjs';

export const ZONE = {
  sea: 0, farm: 1, wetland: 2, urban: 3, beach: 4, broadleaf: 5, conifer: 6, alpine: 7,
  meadow: 8, airport: 9, scrub: 10, canyon: 11, water: 12, rock: 13,
};

export function surfaceMaps(h, land, coast, water, roads, seed = 77) {
  const W = h.w, H = h.h, n = W * H;
  const N = makeNoise(seed);
  const a = h.a;
  const surface = new Uint8Array(n * 4), mask = new Uint8Array(n * 4), zone = new Uint8Array(n), wat = new Uint8Array(n);

  // water bodies: lakes and river channels
  for (const lake of water.lakes) {
    let minU = 1e9, maxU = -1e9, minV = 1e9, maxV = -1e9;
    for (const [u, v] of lake.poly) {
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
    for (let v = Math.floor(minV); v <= Math.ceil(maxV); v++)
      for (let u = Math.floor(minU); u <= Math.ceil(maxU); u++)
        if (pointInPoly(u + 0.5, v + 0.5, lake.poly) && a[v * W + u] < lake.level) wat[v * W + u] = 1;
  }
  const riverMask = new Uint8Array(n);
  for (const r of water.rivers)
    for (let k = 0; k < r.line.length; k++) {
      const [u, v] = r.line[k];
      const hw = r.width / 10;
      for (let j = -4; j <= 4; j++)
        for (let i = -4; i <= 4; i++) {
          const x = Math.round(u - 0.5 + i), y = Math.round(v - 0.5 + j);
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const d = Math.hypot(x + 0.5 - u, y + 0.5 - v);
          if (d <= hw + 0.3) wat[y * W + x] = 2;
          if (d <= hw + 1.5) riverMask[y * W + x] = 1;
        }
    }
  const riverDist = edt(riverMask, W, H);

  // slope (m/m) and curvature
  const slope = new Float32Array(n);
  for (let v = 1; v < H - 1; v++)
    for (let u = 1; u < W - 1; u++) {
      const id = v * W + u;
      slope[id] = Math.hypot(a[id + 1] - a[id - 1], a[id + W] - a[id - W]) / 20;
    }
  // regional masks
  const plain = new Grid(W, H), wet = new Grid(W, H), urban = new Uint8Array(n), airport = new Uint8Array(n);
  for (let v = 0; v < H; v++)
    for (let u = 0; u < W; u++) {
      const id = v * W + u;
      if (pointInPoly(u + 0.5, v + 0.5, L.plain)) plain.a[id] = 1;
      if (pointInPoly(u + 0.5, v + 0.5, L.wetland)) wet.a[id] = 1;
      for (const t of L.towns)
        if (pointInPoly(u + 0.5, v + 0.5, t.poly)) {
          if (t.airport) airport[id] = 1;
          else urban[id] = 1;
        }
    }
  const plainS = blur(plain, 10, 2), wetS = blur(wet, 8, 2);
  // the canyon corridor (red rock)
  const canyon = new Float32Array(n);
  const gum = water.rivers.find((r) => r.canyon);
  if (gum) {
    const [c0, c1] = gum.canyon;
    for (let k = c0; k <= c1; k++) {
      const [u, v] = gum.line[k];
      for (let j = -45; j <= 45; j += 1)
        for (let i = -45; i <= 45; i += 1) {
          const x = Math.round(u + i), y = Math.round(v + j);
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const d = Math.hypot(i, j);
          const f = 1 - smoothstep(20, 45, d);
          const id = y * W + x;
          if (f > canyon[id]) canyon[id] = f;
        }
    }
  }

  // baked lighting: sky visibility (8 directions) and the sun's shadow
  const sun = [-0.53, 0.72, -0.448];
  const sh = Math.hypot(sun[0], sun[2]);
  const sunTan = sun[1] / sh, sdx = sun[0] / sh, sdz = sun[2] / sh;
  const ao = new Float32Array(n), lit = new Float32Array(n);
  const dirs = [];
  for (let k = 0; k < 8; k++) dirs.push([Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]);
  const samp = (x, y) => {
    const i = clamp(Math.floor(x), 0, W - 2), j = clamp(Math.floor(y), 0, H - 2);
    const fx = x - i, fy = y - j, id = j * W + i;
    return (a[id] * (1 - fx) + a[id + 1] * fx) * (1 - fy) + (a[id + W] * (1 - fx) + a[id + W + 1] * fx) * fy;
  };
  for (let v = 0; v < H; v++)
    for (let u = 0; u < W; u++) {
      const id = v * W + u;
      const y0 = Math.max(0, a[id]);
      if (!land[id]) {
        ao[id] = 1;
        lit[id] = 1;
        continue;
      }
      let occ = 0;
      for (const [dx, dz] of dirs) {
        let m = 0;
        for (let s = 1.5; s < 40; s *= 1.35) {
          const t = (Math.max(0, samp(u + dx * s, v + dz * s)) - y0) / (s * 10);
          if (t > m) m = t;
        }
        occ += Math.atan(m) / (Math.PI / 2);
      }
      ao[id] = 1 - occ / 8;
      // shadow ray toward the sun
      let sv = 1;
      for (let s = 1; s < 220; s += s < 20 ? 1 : 3) {
        const hy = samp(u + sdx * s, v + sdz * s);
        const ray = y0 + 1.5 + s * 10 * sunTan;
        if (hy > ray) {
          sv = 0;
          break;
        }
        sv = Math.min(sv, clamp((ray - hy) / 30 + 0.2, 0, 1));
      }
      lit[id] = sv;
    }

  // zones, forest and moisture
  const forestRaw = new Grid(W, H), moistG = new Grid(W, H);
  for (let v = 0; v < H; v++)
    for (let u = 0; u < W; u++) {
      const id = v * W + u;
      if (!land[id]) continue;
      const y = a[id], s = slope[id], d = coast[id];
      const nz = N.fbm(u * 0.02, v * 0.02, 4), nz2 = N.fbm(u * 0.06 + 9, v * 0.06, 3);
      const north = v < 620 ? 1 : 0;
      // moisture: rivers, lakes, altitude, north-facing slopes; dry south and lee coasts
      const ny = (a[Math.min(n - 1, id + W)] - a[Math.max(0, id - W)]) / 20; // + facing south
      let m = 0.38 + 0.4 * Math.exp(-riverDist[id] / 22) + 0.22 * smoothstep(80, 700, y) + 0.12 * clamp(ny * 2, -1, 1) + 0.25 * nz;
      m += 0.25 * wetS.a[id] - 0.14 * smoothstep(900, 1300, v) * (1 - wetS.a[id]);
      m = clamp(m, 0, 1);
      moistG.a[id] = m;
      let z;
      let f = 0;
      if (airport[id]) z = ZONE.airport;
      else if (urban[id]) z = ZONE.urban;
      else if (d < 3.5 + 2.5 * nz2 && y < 4.5 && s < 0.25) z = ZONE.beach;
      else if (canyon[id] > 0.4 && (s > 0.9 || (canyon[id] > 0.55 && s > 0.35))) z = ZONE.canyon;
      else if (s > 1.6 || (y > 1000 + 60 * nz && s > 1.15) || y > 1260 + 60 * nz) z = ZONE.rock;
      else if (y > 1080 + 80 * nz) z = ZONE.alpine;
      else if (wetS.a[id] > 0.5 && y < 4) z = ZONE.wetland;
      else if (plainS.a[id] > 0.55 && s < 0.12 && riverDist[id] > 6) z = ZONE.farm;
      else if (y > 380 + 120 * nz || (north && y > 240 + 100 * nz && ny < 0)) z = ZONE.conifer;
      else if (m < 0.4 && (d < 60 || v > 1000)) z = ZONE.scrub;
      else if (m < 0.47 && s < 0.25) z = ZONE.meadow;
      else z = ZONE.broadleaf;
      // forest cover
      if (z === ZONE.conifer) f = 0.62 + 0.38 * smoothstep(-0.2, 0.4, nz2);
      else if (z === ZONE.broadleaf) f = 0.45 + 0.5 * smoothstep(-0.3, 0.4, nz + 0.3 * nz2);
      else if (z === ZONE.scrub) f = 0.25 + 0.3 * smoothstep(-0.2, 0.5, nz2);
      else if (z === ZONE.meadow) f = 0.08 + 0.15 * smoothstep(0.2, 0.6, nz2);
      else if (z === ZONE.farm) f = riverDist[id] < 10 ? 0.6 : smoothstep(0.45, 0.7, nz2) * 0.4; // riparian strips and woodlots
      else if (z === ZONE.wetland) f = 0.15;
      else if (z === ZONE.alpine) f = 0.04 * smoothstep(0.3, 0.6, nz2);
      else if (z === ZONE.canyon) f = 0.05;
      if (riverDist[id] < 1.6) f *= 0.2;
      f *= 1 - smoothstep(1.2, 1.75, s);
      zone[id] = z;
      forestRaw.a[id] = f;
    }
  for (let i = 0; i < n; i++) if (wat[i] && land[i]) zone[i] = ZONE.water;
  const forest = blur(forestRaw, 2, 1);
  // roads clear the forest
  if (roads.roadMask)
    for (let i = 0; i < n; i++) if (roads.roadMask[i]) forest.a[i] = 0;
  const forestClear = blur(forest, 1, 1);

  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const isLand = land[i] && !wat[i];
    const q4 = (v) => clamp(Math.round(v * 15), 0, 15) * 17; // 16 levels compress far better
    surface[o] = q4(forestClear.a[i]);
    surface[o + 1] = q4(moistG.a[i]);
    surface[o + 2] = q4(ao[i]);
    surface[o + 3] = q4(lit[i]);
    // engine mask: R land, G urban, B sand, A greenness
    mask[o] = isLand ? 255 : 0;
    mask[o + 1] = isLand && (zone[i] === ZONE.urban || zone[i] === ZONE.airport) ? 255 : 0;
    mask[o + 2] = isLand && zone[i] === ZONE.beach ? 255 : 0;
    mask[o + 3] = isLand ? clamp(Math.round(40 + moistG.a[i] * 160 + forestClear.a[i] * 55), 0, 255) : 0;
  }
  return { surface, mask, zone, water: wat };
}
