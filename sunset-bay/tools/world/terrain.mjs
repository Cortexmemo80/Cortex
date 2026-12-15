// Land mask, base relief, erosion and carving of rivers, the canyon and lakes.
import { Grid, makeNoise, rng, blur, distToSegment, pointInPoly, smoothLine, smoothstep, clamp, lerp } from './util.mjs';
import * as L from './layout.mjs';
import { streamPower } from './fluvial.mjs';

const { W, H } = L;
const inRect = (u, v, a, b, c, d) => u >= a && u <= b && v >= c && v <= d;

// Exact Euclidean distance transform (Felzenszwalb & Huttenlocher), returns distances in cells.
export function edt(mask /* Uint8Array, 1 = feature */, w, h) {
  const INF = 1e20;
  const f = new Float64Array(Math.max(w, h));
  const d = new Float64Array(Math.max(w, h));
  const v = new Int32Array(Math.max(w, h));
  const z = new Float64Array(Math.max(w, h) + 1);
  const out = new Float32Array(w * h);
  const dt1 = (n) => {
    let k = 0;
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k--;
        s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
  };
  for (let i = 0; i < w; i++) {
    for (let j = 0; j < h; j++) f[j] = mask[j * w + i] ? 0 : INF;
    dt1(h);
    for (let j = 0; j < h; j++) out[j * w + i] = d[j];
  }
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) f[i] = out[j * w + i];
    dt1(w);
    for (let i = 0; i < w; i++) out[j * w + i] = Math.sqrt(d[i]);
  }
  return out;
}

export function landMask(seed) {
  const N = makeNoise(seed);
  const land = new Uint8Array(W * H);
  const small = [L.barrier, ...L.islands];
  for (let v = 0; v < H; v++)
    for (let u = 0; u < W; u++) {
      const x = u + 0.5, y = v + 0.5;
      // Natural coastline: warp the lookup, but keep the engine's downtown frame exact.
      const keep = x > 940 && x < 1080 && y > 640 && y < 880;
      const a = keep ? 0 : 1;
      const sx = N.fbm(x * 0.018, y * 0.018, 5) * 15 + N.fbm(x * 0.07, y * 0.07, 3) * 4;
      const sy = N.fbm(x * 0.018 + 40, y * 0.018 - 13, 5) * 15 + N.fbm(x * 0.07 + 9, y * 0.07, 3) * 4;
      // The mainland also gets large bays and headlands.
      const bx = N.fbm(x * 0.0055 + 71, y * 0.0055 + 3, 4) * 58, by = N.fbm(x * 0.0055 - 12, y * 0.0055 + 90, 4) * 58;
      const fade = smoothstep(60, 140, Math.hypot(Math.max(0, Math.abs(x - 1000) - 60), Math.max(0, Math.abs(y - 760) - 110)));
      let inside = pointInPoly(x + a * (sx + bx * fade), y + a * (sy + by * fade), L.mainland);
      if (!inside) for (const p of small) if (pointInPoly(x + a * sx, y + a * sy, p)) inside = true;
      land[v * W + u] = inside ? 1 : 0;
    }
  // Engine fixed frame: downtown block land, bay water along the promenade, marina land.
  for (let v = 0; v < H; v++)
    for (let u = 0; u < W; u++) {
      const x = (u + 0.5 - 994) * 10, z = (v + 0.5 - 758) * 10;
      if (x >= -22 && x <= 487 && Math.abs(z) <= 503) land[v * W + u] = 1;
      else if (x < -22 && x > -335 && z > 55 && z < 530) land[v * W + u] = 0;
      else if (x < -22 && x > -335 && z < -416 && z > -560) land[v * W + u] = 0;
      else if (x < -22 && x >= -236 && z >= -416 && z <= 55) land[v * W + u] = 1;
    }
  return land;
}

// River centre lines: the designed course, smoothed, with meanders that grow as the
// valley flattens (the canyon reach keeps its designed course).
const riverCache = new Map();
export function riverLine(river, seed = 11) {
  if (riverCache.has(river)) return riverCache.get(river);
  const N = makeNoise(seed + river.pts.length * 7 + Math.round(river.pts[0][0]));
  const base = smoothLine(river.pts, 1);
  const out = [];
  let s = 0;
  for (let i = 0; i < base.length; i++) {
    const [u, v] = base[i];
    if (i) s += Math.hypot(u - base[i - 1][0], v - base[i - 1][1]);
    const a = base[Math.max(0, i - 3)], b = base[Math.min(base.length - 1, i + 3)];
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    let amp = river.meander ?? 6;
    if (river.canyon) {
      const dc = Math.min(Math.hypot(u - river.canyon.from[0], v - river.canyon.from[1]), Math.hypot(u - river.canyon.to[0], v - river.canyon.to[1]));
      const inside = distToSegment(u, v, ...river.canyon.from, ...river.canyon.to)[0] < 40 && (u - river.canyon.from[0]) * (river.canyon.to[0] - river.canyon.from[0]) + (v - river.canyon.from[1]) * (river.canyon.to[1] - river.canyon.from[1]) > 0 && (u - river.canyon.to[0]) * (river.canyon.from[0] - river.canyon.to[0]) + (v - river.canyon.to[1]) * (river.canyon.from[1] - river.canyon.to[1]) > 0;
      if (inside) amp *= 1.5;
      else amp *= smoothstep(0, 30, dc) * 0.6 + 0.4;
    }
    const ramp = smoothstep(0, 40, s) * smoothstep(0, 30, base.length - i);
    const off = amp * ramp * (Math.sin(s / 23 + N.noise(s * 0.01, 0.5) * 3) * 0.75 + N.fbm(s * 0.03, 3.3, 3) * 0.6);
    out.push([u - ty * off, v + tx * off]);
  }
  // resample to ~2 px spacing
  const res = [out[0]];
  let acc = 0;
  for (let i = 1; i < out.length; i++) {
    acc += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]);
    if (acc >= 2 || i === out.length - 1) {
      res.push(out[i]);
      acc = 0;
    }
  }
  riverCache.set(river, res);
  return res;
}

// Height of designed ridges: max over ridge lines of a peaked profile.
function ridgeField(u, v, widen = 1) {
  let best = 0, crest = 0;
  for (const r of L.ranges) {
    for (let k = 0; k < r.pts.length - 1; k++) {
      const [ax, ay, ah] = r.pts[k], [bx, by, bh] = r.pts[k + 1];
      const [d, t] = distToSegment(u, v, ax, ay, bx, by);
      const t2 = d / (r.width * widen);
      if (t2 >= 1) continue;
      const h = lerp(ah, bh, t);
      const prof = Math.pow(1 - t2, 1.6) * (1 - 0.25 * t2);
      if (h * prof > best) {
        best = h * prof;
        crest = Math.max(crest, 1 - t2);
      }
    }
  }
  return [best, crest];
}
function hillField(u, v) {
  let best = 0;
  for (const [x, y, r, h] of L.hills) {
    const d = Math.hypot(u - x, v - y) / r;
    if (d < 1) best = Math.max(best, h * (1 - d * d) * (1 - d * d));
  }
  return best;
}

// Catmull-Rom sample of a grid in cell coordinates (cell centres at integers).
function cubicSample(g, x, y) {
  const i = Math.floor(x), j = Math.floor(y), tx = x - i, ty = y - j;
  const wts = (t) => [((-t + 2) * t - 1) * t * 0.5, ((3 * t - 5) * t * t + 2) * 0.5, ((-3 * t + 4) * t + 1) * t * 0.5, (t - 1) * t * t * 0.5];
  const wx = wts(tx), wy = wts(ty);
  let r = 0;
  for (let b = 0; b < 4; b++) {
    const jj = clamp(j - 1 + b, 0, g.h - 1) * g.w;
    let row = 0;
    for (let a = 0; a < 4; a++) row += wx[a] * g.a[jj + clamp(i - 1 + a, 0, g.w - 1)];
    r += wy[b] * row;
  }
  return r;
}

export function baseRelief(seed, land, coast, opt = {}) {
  const { blend = 0.6, cap = 1.3, lift = 0.95, widen = 1.35, detail = 18, smoothSP = 1 } = opt;
  const N = makeNoise(seed + 7);
  const M = makeNoise(seed + 19);
  // Designed macro relief (smooth): ridges, hills, plains.
  const B = new Grid(W, H);
  const plainM = new Grid(W, H), wetM = new Grid(W, H);
  for (let v = 0; v < H; v++)
    for (let u = 0; u < W; u++) {
      const id = v * W + u;
      plainM.a[id] = pointInPoly(u, v, L.plain) ? 1 : 0;
      wetM.a[id] = pointInPoly(u, v, L.wetland) ? 1 : 0;
    }
  const plainS = blur(plainM, 22, 3), wetS = blur(wetM, 16, 3);
  for (let v = 0; v < H; v++)
    for (let u = 0; u < W; u++) {
      const id = v * W + u;
      const d = coast[id];
      if (d < 0) continue;
      const wu = u + N.fbm(u * 0.005, v * 0.005, 4) * 70, wv = v + N.fbm(u * 0.005 + 31, v * 0.005 - 7, 4) * 70;
      const [mount] = ridgeField(wu, wv, widen);
      const hill = hillField(wu, wv) * (0.75 + 0.5 * N.fbm(u * 0.01, v * 0.01, 4));
      let height = Math.max(mount * lift, hill) + 8 + 16 * smoothstep(0, 120, d);
      const flat = Math.max(plainS.a[id], wetS.a[id]);
      const plainH = 8 + 34 * smoothstep(860, 430, u) + 4 * N.fbm(u * 0.01, v * 0.01, 3) + 16 * Math.max(-0.3, N.fbm(u * 0.006 + 17, v * 0.006 - 4, 3)) * smoothstep(0, 60, d);
      const wetH = 1.4 + 1.2 * (0.5 + 0.5 * N.fbm(u * 0.02, v * 0.02, 3));
      height = lerp(height, lerp(plainH, wetH, wetS.a[id] / Math.max(1e-3, flat)), smoothstep(0, 1, flat));
      B.a[id] = height;
    }
  // Stream-power relief on a coarse grid (F px per cell), steered by the designed uplift.
  // The coarse grid spaces the main valleys about a kilometre apart; the droplet erosion
  // later cuts the gullies between them.
  const F = opt.F || 4, F2 = (F - 1) / 2;
  const w2 = Math.floor(W / F), h2 = Math.floor(H / F);
  const U = new Grid(w2, h2), land2 = new Uint8Array(w2 * h2), init = new Grid(w2, h2);
  const riverLines = L.rivers.map((r) => riverLine(r));
  const rmask = new Uint8Array(w2 * h2);
  for (const line of riverLines)
    for (const [u, v] of line.slice(Math.min(20, line.length >> 2))) {
      const i = Math.round((u - F2) / F), j = Math.round((v - F2) / F);
      if (i >= 0 && j >= 0 && i < w2 && j < h2) rmask[j * w2 + i] = 1;
    }
  const rdist = edt(rmask, w2, h2);
  const at = (i, j) => Math.min(H - 1, Math.round(j * F + F2)) * W + Math.min(W - 1, Math.round(i * F + F2));
  for (let j = 0; j < h2; j++)
    for (let i = 0; i < w2; i++) {
      const id = j * w2 + i, k = at(i, j), u = i * F + F2, v = j * F + F2;
      land2[id] = land[k] && coast[k] > 1 ? 1 : 0;
      const b = B.a[k];
      const rd = rdist[id] * F;
      const riverCut = 0.35 + 0.65 * smoothstep(4, 30, rd);
      const n1 = 0.65 + 0.7 * (0.5 + 0.5 * M.fbm(u * 0.02, v * 0.02, 5));
      U.a[id] = Math.pow(Math.max(0, b) / 1200, 1.15) * n1 * riverCut + 0.0004;
      init.a[id] = b + M.fbm(u * 0.05, v * 0.05, 4) * 30;
    }
  const { height: SP } = streamPower(U, land2, { iterations: 7, init });
  const Bh = new Grid(w2, h2);
  for (let j = 0; j < h2; j++) for (let i = 0; i < w2; i++) Bh.a[j * w2 + i] = B.a[at(i, j)];
  const br = Math.max(2, Math.round(40 / F));
  const Bs = blur(Bh, br, 2), Ss = blur(SP, br, 2);
  const Hh = new Grid(w2, h2);
  for (let i = 0; i < Hh.a.length; i++) {
    const ratio = Bs.a[i] / Math.max(1e-4, Ss.a[i]);
    // Keep the drainage pattern of the stream-power solution but not its knife-edge
    // contrast: blend with the designed relief and cap the peaks.
    const sp = lerp(Bh.a[i], SP.a[i] * ratio, blend);
    Hh.a[i] = land2[i] ? Math.min(sp, Bh.a[i] * cap + 40) : Bh.a[i];
  }
  if (smoothSP > 0) {
    // round the V-shaped coarse channels
    const Sm = blur(Hh, smoothSP, 1);
    for (let i = 0; i < Hh.a.length; i++) if (land2[i]) Hh.a[i] = Sm.a[i];
  }
  // Upsample and add fine detail scaled by local relief.
  const h = new Grid(W, H);
  for (let v = 0; v < H; v++)
    for (let u = 0; u < W; u++) {
      const id = v * W + u;
      const d = coast[id];
      if (d < 0) {
        h.a[id] = -Math.min(70, 1.2 + Math.pow(-d, 0.85) * 0.9) + N.fbm(u * 0.03, v * 0.03, 3) * 2;
        continue;
      }
      let y = cubicSample(Hh, (u - F2) / F, (v - F2) / F);
      const relief = smoothstep(60, 700, B.a[id]);
      const r = M.ridged(u * 0.045, v * 0.045, 5);
      y += relief * (r - 0.45) * detail + (1 - relief) * N.fbm(u * 0.04, v * 0.04, 4) * 3;
      const flat = Math.max(plainS.a[id], wetS.a[id]);
      y = lerp(y, B.a[id], smoothstep(0.3, 1, flat) * 0.85);
      // Beaches: low near the coast.
      const shore = smoothstep(0, 22, d);
      y = lerp(Math.min(y, 1.5 + d * 0.8), y, shore * shore);
      h.a[id] = Math.max(0.4, y);
    }
  return h;
}

// Signed coast distance (px): + inland, - offshore.
export function coastDistance(land) {
  const sea = new Uint8Array(W * H);
  for (let i = 0; i < sea.length; i++) sea[i] = land[i] ? 0 : 1;
  const din = edt(sea, W, H); // inside land: distance to nearest sea
  const dout = edt(land, W, H); // in sea: distance to nearest land
  const out = new Float32Array(W * H);
  for (let i = 0; i < out.length; i++) out[i] = land[i] ? din[i] - 0.5 : -(dout[i] - 0.5);
  return out;
}

// Droplet hydraulic erosion (heights in metres, cell = 10 m).
export function erode(h, land, { droplets = 800000, seed = 5, radius = 3, maxSteps = 64 } = {}) {
  const r = rng(seed);
  const { w, a } = h;
  const hh = h.h;
  const inertia = 0.06, capacityF = 7, minCap = 0.01, erodeS = 0.35, depositS = 0.25, evap = 0.018, gravity = 9;
  // Erosion brush weights.
  const bOff = [], bW = [];
  let sum = 0;
  for (let y = -radius; y <= radius; y++)
    for (let x = -radius; x <= radius; x++) {
      const d = Math.hypot(x, y);
      if (d <= radius) {
        bOff.push([x, y]);
        bW.push(1 - d / radius);
        sum += 1 - d / radius;
      }
    }
  for (let i = 0; i < bW.length; i++) bW[i] /= sum;
  const S = 0.01; // metres -> erosion units
  for (let k = 0; k < droplets; k++) {
    let x = r() * (w - 2) + 1, y = r() * (hh - 2) + 1;
    if (!land[Math.floor(y) * w + Math.floor(x)]) continue;
    let dx = 0, dy = 0, speed = 1, water = 1, sed = 0;
    for (let step = 0; step < maxSteps; step++) {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const id = iy * w + ix;
      const h00 = a[id] * S, h10 = a[id + 1] * S, h01 = a[id + w] * S, h11 = a[id + w + 1] * S;
      const gx = (h10 - h00) * (1 - fy) + (h11 - h01) * fy;
      const gy = (h01 - h00) * (1 - fx) + (h11 - h10) * fx;
      const height = h00 * (1 - fx) * (1 - fy) + h10 * fx * (1 - fy) + h01 * (1 - fx) * fy + h11 * fx * fy;
      dx = dx * inertia - gx * (1 - inertia);
      dy = dy * inertia - gy * (1 - inertia);
      const len = Math.hypot(dx, dy);
      if (len < 1e-9) break;
      dx /= len;
      dy /= len;
      x += dx;
      y += dy;
      if (x < 1 || y < 1 || x >= w - 2 || y >= hh - 2) break;
      const nx = Math.floor(x), ny = Math.floor(y), nfx = x - nx, nfy = y - ny, nid = ny * w + nx;
      if (a[nid] < 0) break; // reached the sea
      const nh = (a[nid] * (1 - nfx) * (1 - nfy) + a[nid + 1] * nfx * (1 - nfy) + a[nid + w] * (1 - nfx) * nfy + a[nid + w + 1] * nfx * nfy) * S;
      const dh = nh - height;
      const cap = Math.max(-dh * speed * water * capacityF, minCap);
      if (sed > cap || dh > 0) {
        const dep = dh > 0 ? Math.min(dh, sed) : (sed - cap) * depositS;
        sed -= dep;
        a[id] += (dep * (1 - fx) * (1 - fy)) / S;
        a[id + 1] += (dep * fx * (1 - fy)) / S;
        a[id + w] += (dep * (1 - fx) * fy) / S;
        a[id + w + 1] += (dep * fx * fy) / S;
      } else {
        const ero = Math.min((cap - sed) * erodeS, -dh);
        for (let b = 0; b < bOff.length; b++) {
          const bx = ix + bOff[b][0], by = iy + bOff[b][1];
          if (bx < 0 || by < 0 || bx >= w || by >= hh) continue;
          const bid = by * w + bx;
          const take = Math.min(a[bid] * S, ero * bW[b]);
          if (a[bid] <= 0.5) continue;
          a[bid] -= take / S;
          sed += take;
        }
      }
      speed = Math.sqrt(Math.max(0, speed * speed + dh * gravity));
      water *= 1 - evap;
    }
  }
}

// Thermal erosion: material slides where the slope exceeds the talus angle.
export function thermal(h, land, iterations = 6, talus = 0.95 /* m per m */) {
  const { w, a } = h;
  const hh = h.h;
  const lim = talus * 10;
  const nb = [1, -1, w, -w];
  for (let it = 0; it < iterations; it++) {
    for (let j = 1; j < hh - 1; j++)
      for (let i = 1; i < w - 1; i++) {
        const id = j * w + i;
        if (!land[id]) continue;
        let maxd = 0, tot = 0;
        for (const o of nb) {
          const d = a[id] - a[id + o];
          if (d > lim) {
            tot += d - lim;
            if (d > maxd) maxd = d;
          }
        }
        if (!tot) continue;
        const move = (maxd - lim) * 0.5;
        for (const o of nb) {
          const d = a[id] - a[id + o];
          if (d > lim) a[id + o] += (move * (d - lim)) / tot;
        }
        a[id] -= move;
      }
  }
}

// River beds, the canyon and the lakes. Returns river descriptors with water levels.
export function carveWater(h, land, seed) {
  const N = makeNoise(seed + 101);
  // Lakes: dig a basin under the water level, smooth shore.
  const lakes = [];
  for (const lake of L.lakes) {
    const poly = smoothLine(lake.pts, 2, true);
    let minU = 1e9, maxU = -1e9, minV = 1e9, maxV = -1e9;
    for (const [u, v] of poly) {
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
    const pad = 22;
    let level = 1e9;
    for (const [u, v] of poly) level = Math.min(level, h.sample(u - 0.5, v - 0.5));
    level = Math.max(0.6, level - 0.8);
    lake.level = Math.round(level * 10) / 10;
    for (let j = Math.floor(minV - pad); j <= Math.ceil(maxV + pad); j++)
      for (let i = Math.floor(minU - pad); i <= Math.ceil(maxU + pad); i++) {
        const x = i + 0.5, y = j + 0.5;
        const inside = pointInPoly(x, y, poly);
        let d = 1e9;
        for (let k = 0; k < poly.length; k++) {
          const [ax, ay] = poly[k], [bx, by] = poly[(k + 1) % poly.length];
          d = Math.min(d, distToSegment(x, y, ax, ay, bx, by)[0]);
        }
        const id = j * W + i;
        if (inside) h.a[id] = Math.min(h.a[id], level - 1.5 - Math.min(18, d * 1.4));
        else if (d < pad) h.a[id] = lerp(Math.min(h.a[id], level + 0.6 + d * 0.8), h.a[id], smoothstep(2, pad, d));
      }
    lakes.push({ name: lake.name, level: lake.level, poly });
  }
  const out = [];
  for (const river of L.rivers) {
    const line = riverLine(river);
    // Water surface: follow the terrain but never rise downstream, and stay above the sea.
    const surf = line.map(([u, v]) => h.sample(u - 0.5, v - 0.5));
    // Low-pass then enforce monotonic descent.
    const sm = surf.map((_, i) => {
      let s = 0, n = 0;
      for (let k = -6; k <= 6; k++) {
        const q = surf[Math.max(0, Math.min(surf.length - 1, i + k))];
        s += q;
        n++;
      }
      return s / n;
    });
    let level = [];
    for (let i = 0; i < sm.length; i++) level[i] = i ? Math.min(level[i - 1] - 0.02, sm[i] - 2.4) : sm[i] - 2.4;
    for (let i = 0; i < level.length; i++) level[i] = Math.max(level[i], 0.15);
    // Canyon: replace the level by a steady gradient through the gorge.
    let c0 = -1, c1 = -1;
    if (river.canyon) {
      const near = (p) => line.reduce((b, q, i) => (Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(line[b][0] - p[0], line[b][1] - p[1]) ? i : b), 0);
      c0 = near(river.canyon.from);
      c1 = near(river.canyon.to);
      const top = level[c0], bot = Math.min(level[c1], 62);
      for (let i = c0; i <= c1; i++) level[i] = lerp(top, bot, Math.pow((i - c0) / (c1 - c0), 0.85));
      for (let i = c1 + 1; i < level.length; i++) level[i] = Math.min(level[i], level[i - 1] - 0.02);
    }
    // Carve: channel + banks; in the canyon, terraced walls.
    const halfW = river.width; // px (metres / 10)
    const band = river.canyon ? river.canyon.top + 40 : halfW + 14;
    const { w } = h;
    for (let k = 0; k < line.length - 1; k++) {
      const [ax, ay] = line[k], [bx, by] = line[k + 1];
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - band)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + band));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by) - band)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + band));
      for (let j = y0; j <= y1; j++)
        for (let i = x0; i <= x1; i++) {
          const [d, t] = distToSegment(i + 0.5, j + 0.5, ax, ay, bx, by);
          const lv = lerp(level[k], level[k + 1], t);
          const id = j * w + i;
          const inCanyon = c0 >= 0 && k >= c0 && k <= c1;
          let target;
          if (inCanyon) {
            const cy = river.canyon;
            const fade = Math.min(1, Math.min(k - c0, c1 - k) / 12);
            const floor = cy.floor + 1.2 * N.fbm(i * 0.05, j * 0.05, 3);
            const topW = cy.top * (0.8 + 0.2 * fade) * (1 + 0.18 * N.fbm(i * 0.02, j * 0.02, 3));
            if (d <= halfW) target = lv - 2.2 * (1 - (d / halfW) ** 2);
            else if (d <= floor) target = lv + 0.4 + (d - halfW) * 0.3;
            else {
              // Steep walls that keep rising until they meet the mountain surface,
              // with irregular strata ledges.
              const s = (d - floor) / Math.max(1, topW - floor);
              let rise = (s < 1 ? Math.pow(s, 0.8) : 1 + (s - 1) * 0.85) * cy.depth * (0.5 + 0.5 * fade);
              const step = 30 + 12 * N.fbm(i * 0.03, j * 0.03, 2);
              const q = rise / step;
              const stepped = (Math.floor(q) + smoothstep(0.25, 1, q - Math.floor(q))) * step;
              rise = lerp(rise, stepped, 0.35 + 0.2 * N.fbm(i * 0.08, j * 0.08, 2));
              // side gullies cut back into the walls
              const g = Math.pow(1 - Math.abs(N.noise(k * 0.11 + d * 0.015, 7.7 + (d > 0 ? 0 : 3))), 5);
              rise *= 1 - 0.32 * g * smoothstep(0, 4, d - floor);
              target = lv + 1 + 0.4 * (d - halfW) + rise;
            }
            h.a[id] = Math.min(h.a[id], target);
          } else {
            if (d <= halfW) target = lv - 1.6 * (1 - (d / halfW) ** 2);
            else target = lv + 0.4 + (d - halfW) * 1.6 + Math.pow((d - halfW) / 6, 1.6) * 4;
            if (d < band) h.a[id] = Math.min(h.a[id], lerp(target, h.a[id], smoothstep(halfW + 4, band, d)));
          }
        }
    }
    out.push({ name: river.name, width: river.width * 10, line, level, canyon: c0 >= 0 ? [c0, c1] : null });
  }
  return { rivers: out, lakes };
}

export function flattenTowns(h) {
  for (const t of L.towns) {
    let s = 0, n = 0;
    for (const [u, v] of t.poly) {
      s += h.sample(u - 0.5, v - 0.5);
      n++;
    }
    let minU = 1e9, maxU = -1e9, minV = 1e9, maxV = -1e9;
    for (const [u, v] of t.poly) {
      minU = Math.min(minU, u);
      maxU = Math.max(maxU, u);
      minV = Math.min(minV, v);
      maxV = Math.max(maxV, v);
    }
    const pad = 18;
    const src = h.clone();
    const sm = blur(src, 12, 2);
    for (let j = Math.floor(minV - pad); j <= Math.ceil(maxV + pad); j++)
      for (let i = Math.floor(minU - pad); i <= Math.ceil(maxU + pad); i++) {
        const x = i + 0.5, y = j + 0.5, id = j * W + i;
        let d = 1e9;
        for (let k = 0; k < t.poly.length; k++) {
          const [ax, ay] = t.poly[k], [bx, by] = t.poly[(k + 1) % t.poly.length];
          d = Math.min(d, distToSegment(x, y, ax, ay, bx, by)[0]);
        }
        const inside = pointInPoly(x, y, t.poly);
        const k = inside ? 1 : 1 - smoothstep(0, pad, d);
        const avg = t.level ?? s / n;
        const flat = t.airport || t.strong ? avg : sm.a[id] * 0.75 + avg * 0.25;
        if (h.a[id] > 0) h.a[id] = lerp(h.a[id], Math.max(0.8, flat), k * (t.airport || t.strong ? 1 : 0.85));
      }
  }
}
