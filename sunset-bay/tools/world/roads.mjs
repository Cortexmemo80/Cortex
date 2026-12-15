// Road network: routes found on the terrain with a grade-aware A*, smoothed, given a
// grade-limited vertical profile, graded into the terrain (cuts and embankments) and
// split into bridges wherever the deck leaves the ground or crosses water.
import { Grid, pointInPoly, distToSegment, smoothstep, clamp, lerp } from './util.mjs';
import * as L from './layout.mjs';

const { W, H } = L;
const toX = (u) => (u - 994) * 10, toZ = (v) => (v - 758) * 10;
// Road half widths in metres by engine type: 0 grid, 1 highway, 2 road, 3 runway, 4 track.
export const HALF = [9.68, 9.65, 6.51, 17.5, 4.6];

class Heap {
  constructor() {
    this.k = [];
    this.v = [];
  }
  get size() {
    return this.k.length;
  }
  push(key, val) {
    const k = this.k, v = this.v;
    let i = k.length;
    k.push(key);
    v.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (k[p] <= key) break;
      k[i] = k[p];
      v[i] = v[p];
      i = p;
    }
    k[i] = key;
    v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v;
    const top = v[0];
    const key = k.pop(), val = v.pop();
    if (k.length) {
      let i = 0;
      const n = k.length;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && k[c + 1] < k[c]) c++;
        if (k[c] >= key) break;
        k[i] = k[c];
        v[i] = v[c];
        i = c;
      }
      k[i] = key;
      v[i] = val;
    }
    return top;
  }
}

// 32 directions (all primitive steps up to 3 cells), so roads can follow contours on
// steep slopes instead of having to climb them.
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const MOVES = [];
for (let dy = -3; dy <= 3; dy++)
  for (let dx = -3; dx <= 3; dx++) if ((dx || dy) && gcd(Math.abs(dx), Math.abs(dy)) === 1) MOVES.push([dx, dy]);
const PROFILE = {
  1: { grade: 0.075, water: 7, slope: 3, river: 3 },
  2: { grade: 0.11, water: 12, slope: 1.6, river: 4 },
  4: { grade: 0.15, water: 40, slope: 0.8, river: 8 },
};

// Grade-aware A* on the height grid. Returns [[u, v], ...] cell centres.
function astar(h, wet, from, to, type, avoid) {
  const P = PROFILE[type];
  const n = W * H;
  const g = new Float32Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const s = Math.round(from[1]) * W + Math.round(from[0]);
  const t = Math.round(to[1]) * W + Math.round(to[0]);
  const tu = t % W, tv = (t / W) | 0;
  const heap = new Heap();
  g[s] = 0;
  heap.push(0, s);
  const a = h.a;
  while (heap.size) {
    const id = heap.pop();
    if (closed[id]) continue;
    closed[id] = 1;
    if (id === t) break;
    const u = id % W, v = (id / W) | 0;
    for (const [du, dv] of MOVES) {
      const x = u + du, y = v + dv;
      if (x < 3 || y < 3 || x >= W - 3 || y >= H - 3) continue;
      const nid = y * W + x;
      if (closed[nid]) continue;
      const len = Math.hypot(du, dv);
      // cells the step passes over
      let wNid = wet[nid], blocked = false;
      const steps = Math.max(Math.abs(du), Math.abs(dv));
      for (let k = 1; k < steps; k++) {
        const mid = Math.round(v + (dv * k) / steps) * W + Math.round(u + (du * k) / steps);
        wNid = Math.max(wNid, wet[mid]);
        if (avoid && avoid[mid]) blocked = true;
      }
      let c = len;
      if (wNid === 2) c *= P.water; // sea or lake: bridge
      else if (wNid === 1) c *= P.river;
      if (avoid && (avoid[nid] || blocked)) c *= 25;
      if (wNid !== 2) {
        const gr = Math.abs(a[nid] - a[id]) / (len * 10);
        const q = gr / P.grade;
        c *= 1 + 0.5 * q * q + (q > 1 ? 30 * (q - 1) * (q - 1) + 4 * (q - 1) : 0);
        // side slope: steep hillsides need deep cuts
        const sx = (a[nid + 1] - a[nid - 1]) / 20, sz = (a[nid + W] - a[nid - W]) / 20;
        c *= 1 + P.slope * Math.min(1.5, sx * sx + sz * sz);
      }
      const ng = g[id] + c;
      if (ng < g[nid]) {
        g[nid] = ng;
        prev[nid] = id;
        heap.push(ng + Math.hypot(x - tu, y - tv), nid);
      }
    }
  }
  if (prev[t] < 0 && t !== s) throw new Error('no route ' + from + ' -> ' + to);
  const out = [];
  for (let id = t; id >= 0; id = prev[id]) out.push([(id % W) + 0.5, ((id / W) | 0) + 0.5]);
  return out.reverse();
}

// Smooth a cell path into a road centre line sampled every ~step px. Douglas-Peucker
// removes the grid staircase, Chaikin rounds the corners; hairpins stay hairpins, so
// the length that A* spent to keep the grade is not lost.
function smoothPath(pts, tol = 0.8, cuts = 3, step = 1.6) {
  let p = simplify(pts, tol);
  for (let it = 0; it < cuts; it++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, ay] = p[i], [bx, by] = p[i + 1];
      q.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return resample(p, step);
}
function simplify(pts, tol) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = distToSegment(pts[i][0], pts[i][1], pts[a][0], pts[a][1], pts[b][0], pts[b][1])[0];
      if (d > md) {
        md = d;
        mi = i;
      }
    }
    if (md > tol) {
      keep[mi] = 1;
      stack.push([a, mi], [mi, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}
function resample(p, step) {
  const out = [p[0].slice()];
  let carry = 0;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1], [bx, by] = p[i];
    const L0 = Math.hypot(bx - ax, by - ay);
    let d = step - carry;
    while (d <= L0) {
      out.push([ax + ((bx - ax) * d) / L0, ay + ((by - ay) * d) / L0]);
      d += step;
    }
    carry = L0 - (d - step);
  }
  const last = p[p.length - 1];
  const tail = out[out.length - 1];
  if (Math.hypot(tail[0] - last[0], tail[1] - last[1]) > step * 0.35) out.push(last.slice());
  else out[out.length - 1] = last.slice();
  return out;
}

const plen = (p) => {
  let s = 0;
  for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return s;
};

// Network specification. Waypoints in map px. `bridge: [i, j]` marks a straight span
// between waypoints i and j. `snap` ends join the nearest vertex of an earlier road.
const SPEC = [
  // --- highways
  { id: 'kordon', name: 'Kordon Otoyolu', type: 1, pts: [[994, 794], [966, 794], [930, 794], [884, 794], [846, 792], [760, 800], [680, 806], [600, 812], [520, 800], [450, 790], [380, 780], [300, 772], [220, 760], [150, 748]], straight: [[0, 3]] },
  { id: 'kuzey', name: 'Kuzey Köprüsü', type: 1, pts: [[994, 710], [966, 710], [930, 712], [886, 716], [846, 708], [780, 672], [722, 626], [690, 590], [652, 556], [626, 520], 'A'], straight: [[0, 3]] },
  { id: 'dag', name: 'Kanyon Dağ Yolu', type: 1, pts: ['B', [780, 672]], snap: [1] },
  { id: 'guney', name: 'Havalimanı Yolu', type: 1, pts: [[600, 812], [608, 880], [640, 950], [720, 962], [820, 966], [880, 990], [900, 1000]], snap: [0] },
  // --- barrier island and the bays
  { id: 'adakuzey', name: 'Ada Caddesi', type: 2, pts: [[994, 710], [993, 680], [990, 640], [992, 590], [1002, 530], [1012, 492]] },
  { id: 'adadogu', name: 'Doğu Marina Yolu', type: 2, pts: [[1040.4, 710], [1044, 660], [1048, 610], [1042, 560], [1028, 520], [1012, 492]], snap: [5] },
  { id: 'kumkopru', name: 'Kum Adası Köprüsü', type: 2, pts: [[1012, 492], [1014, 470], [1018, 446], [1022, 420], [1016, 395]], straight: [[0, 3]], snap: [0] },
  { id: 'adaguney', name: 'Sahil Bulvarı', type: 2, pts: [[1005.6, 806], [1007, 840], [1010, 900], [1008, 960], [1004, 1004], [1006, 1036]] },
  { id: 'adaguney2', name: 'Palmiye Yolu', type: 2, pts: [[1040.4, 806], [1042, 850], [1038, 900], [1010, 900]], snap: [3] },
  { id: 'limankopru', name: 'Liman Köprüsü', type: 1, pts: [[1004, 1004], [970, 1004], [940, 1002], [908, 1000], [900, 1000]], straight: [[0, 4]], snap: [0, 4] },
  // --- coast road (clockwise from the north bay)
  { id: 'kuzeysahil', name: 'Kuzey Sahil Yolu', type: 2, pts: [[652, 92], [560, 66], [460, 82], [360, 122], [270, 186], [196, 270], [146, 360], [122, 450], [130, 520], [160, 580]], snap: [0] },
  { id: 'batisahil', name: 'Batı Sahil Yolu', type: 2, pts: [[160, 580], [112, 640], [94, 700], [150, 748], [118, 820], [122, 900], [146, 1000], [176, 1100], [236, 1196], [340, 1252], [450, 1286], [560, 1300], [680, 1290], [790, 1236], [870, 1160], [906, 1080], [900, 1000]], snap: [0, 3, 16] },
  { id: 'dogusahil', name: 'Lagün Yolu', type: 2, pts: [[900, 1000], [882, 930], [866, 860], [846, 792]], snap: [0, 3] },
  // --- mountains
  { id: 'gol', name: 'Mavi Göl Yolu', type: 2, pts: [[626, 520], [596, 440], [580, 370], [566, 300], [540, 286]], snap: [0] },
  { id: 'gecit', name: 'Kartal Geçidi', type: 2, pts: [[540, 286], [652, 92]], snap: [0, 1] },
  { id: 'camlitepe', name: 'Çamlıtepe Yolu', type: 2, pts: [[450, 790], [430, 660], [404, 540], [386, 474], [420, 400], [480, 330], [540, 286]], snap: [0, 6] },
  { id: 'batitepe', name: 'Tepe Yolu', type: 2, pts: [[160, 580], [240, 600], [320, 632], [420, 640]], snap: [0, 3] },
  { id: 'kizil', name: 'Kızıl Tepeler Yolu', type: 2, pts: [[300, 772], [290, 880], [286, 980], [300, 1080], [340, 1180], [340, 1252]], snap: [0, 5] },
  { id: 'kanyontaban', name: 'Kanyon Tabanı', type: 4, pts: [[722, 626], [700, 596], [684, 548], [666, 500], [646, 458], [624, 420], [604, 382], [586, 340], [570, 296]], snap: [0], canyonFloor: true },
  // --- plain and the south
  { id: 'ova1', name: 'Ova Yolu', type: 2, pts: [[520, 800], [520, 700], [560, 640], [652, 556]], snap: [0, 3] },
  { id: 'ova2', name: 'Bağ Yolu', type: 4, pts: [[680, 806], [690, 880], [720, 962]], snap: [0, 2] },
  { id: 'ova3', name: 'Tarla Yolu', type: 4, pts: [[450, 790], [480, 900], [560, 960], [640, 950]], snap: [0, 3] },
  { id: 'sulak', name: 'Sulak Alan Yolu', type: 4, pts: [[640, 950], [610, 1060], [600, 1150], [620, 1230], [680, 1290]], snap: [0, 4] },
  { id: 'mercan', name: 'Güney Köprüsü', type: 2, pts: [[450, 1286], [446, 1310], [436, 1340], [420, 1368], [390, 1390], [330, 1400], [270, 1400]], straight: [[1, 3]], snap: [0] },
];

// Town street grids (straight type-2 streets), [u0, u1, v0, v1, spacing]
const GRIDS = [
  { name: 'Batı Yakası', rect: [808, 866, 640, 900], step: [12, 12] },
  { name: 'Kıyı Kasabası', rect: [140, 196, 548, 616], step: [14, 14] },
  { name: 'Çamlıtepe', rect: [370, 402, 456, 488], step: [11, 11] },
  { name: 'Altınköy', rect: [548, 580, 820, 846], step: [11, 9] },
  { name: 'Serbest Liman', rect: [880, 912, 968, 1020], step: [11, 13] },
];

export function buildRoads(h, land, water, opts = {}) {
  // wet: 2 = sea or lake, 1 = river channel
  const wet = new Uint8Array(W * H);
  for (let i = 0; i < wet.length; i++) if (!land[i] || h.a[i] < 0) wet[i] = 2;
  for (const lake of water.lakes)
    for (let v = 0; v < H; v++)
      for (let u = 0; u < W; u++) if (!wet[v * W + u] && pointInPoly(u + 0.5, v + 0.5, lake.poly)) wet[v * W + u] = 2;
  for (const r of water.rivers)
    for (const [u, v] of r.line)
      for (let j = -3; j <= 3; j++)
        for (let i = -3; i <= 3; i++) {
          const x = Math.round(u + i), y = Math.round(v + j);
          if (x >= 0 && y >= 0 && x < W && y < H && Math.hypot(i, j) <= r.width / 10 + 0.8 && !wet[y * W + x]) wet[y * W + x] = 1;
        }

  // Canyon arch bridge: abutments where the walls reach the deck height, on a line
  // across the gorge through the chosen river point.
  const gum = water.rivers.find((r) => r.canyon);
  const ci = gum.line.reduce((b, q, i) => (Math.hypot(q[0] - 650, q[1] - 470) < Math.hypot(gum.line[b][0] - 650, gum.line[b][1] - 470) ? i : b), 0);
  const cp = gum.line[ci], cq = gum.line[Math.min(gum.line.length - 1, ci + 4)], cr = gum.line[Math.max(0, ci - 4)];
  let ax = cq[0] - cr[0], ay = cq[1] - cr[1];
  const al = Math.hypot(ax, ay);
  ax /= al;
  ay /= al;
  const px = ay, py = -ax; // across the canyon (towards the north-east side)
  const deck = 172;
  const walk = (sgn) => {
    for (let d = 2; d < 120; d += 0.25) {
      const u = cp[0] + px * d * sgn, v = cp[1] + py * d * sgn;
      if (h.sample(u - 0.5, v - 0.5) >= deck) return [u + px * 2 * sgn, v + py * 2 * sgn];
    }
    throw new Error('canyon wall not found');
  };
  const B = walk(1), A = walk(-1);
  const arch = { A, B, deck, river: water.rivers.indexOf(gum), riverPoint: cp, riverLevel: gum.level[ci] };

  const roads = [];
  const avoid = new Uint8Array(W * H);
  const byId = {};
  for (const spec of SPEC) {
    const pts = spec.pts.map((p) => {
      if (p === 'A') return A.slice();
      if (p === 'B') return B.slice();
      if (p.near) {
        const q = byId[p.near].pts;
        return q[nearestIndex(q, p.to)].slice();
      }
      return p.slice();
    });
    // waypoints that ended up in the sea (the coast is noise-warped) move to the nearest land
    for (let k = 0; k < pts.length; k++) {
      const straightEnd = (spec.straight || []).some(([i, j]) => k >= i && k <= j);
      if (straightEnd) continue;
      const [u, v] = pts[k];
      if (wet[Math.round(v - 0.5) * W + Math.round(u - 0.5)] !== 2) continue;
      let best = null, bd = 1e9;
      for (let j = -40; j <= 40; j++)
        for (let i = -40; i <= 40; i++) {
          const x = Math.round(u - 0.5) + i, y = Math.round(v - 0.5) + j;
          if (x < 0 || y < 0 || x >= W || y >= H || wet[y * W + x]) continue;
          // a few cells inland, so the road does not run on the beach
          if (Math.hypot(i, j) < bd && x > 3 && y > 3 && !wet[y * W + x + 3] && !wet[y * W + x - 3] && !wet[(y + 3) * W + x] && !wet[(y - 3) * W + x]) {
            bd = Math.hypot(i, j);
            best = [x + 0.5, y + 0.5];
          }
        }
      if (best) pts[k] = best;
    }
    // snap ends to earlier roads
    for (const k of spec.snap || []) {
      let best = null, bd = 1e9;
      for (const r of roads)
        for (const q of r.pts) {
          const d = Math.hypot(q[0] - pts[k][0], q[1] - pts[k][1]);
          if (d < bd) {
            bd = d;
            best = q;
          }
        }
      if (best && bd < 14) pts[k] = best.slice();
    }
    let line = [pts[0]];
    for (let k = 0; k < pts.length - 1; k++) {
      const straight = (spec.straight || []).some(([i, j]) => k >= i && k < j);
      let seg;
      if (straight) seg = [pts[k], pts[k + 1]];
      else if (spec.canyonFloor) seg = canyonFloorPath(gum, pts[k], pts[k + 1]);
      else seg = astar(h, wet, pts[k], pts[k + 1], spec.type, spec.type === 4 ? null : avoid);
      seg = seg.slice(1);
      if (!straight && !spec.canyonFloor) seg = seg.slice(0, -1).concat([pts[k + 1]]);
      line = line.concat(seg);
    }
    // keep pinned waypoints exact while smoothing everything else
    let sm = spec.canyonFloor ? resample(line, 1.6) : smoothPath(line, spec.type === 1 ? 1.1 : 0.8, 3);
    sm[0] = pts[0].slice();
    sm[sm.length - 1] = pts[pts.length - 1].slice();
    // the straight spans: replace with exact straight lines between their waypoints
    if (spec.straight)
      for (const [i, j] of spec.straight) {
        const a = pts[i], b = pts[j];
        const ia = nearestIndex(sm, a), ib = nearestIndex(sm, b);
        const seg = resample([a, b], 1.6);
        sm = sm.slice(0, ia).concat(seg, sm.slice(ib + 1));
      }
    const road = { id: spec.id, name: spec.name, type: spec.type, pts: sm, spec };
    roads.push(road);
    byId[spec.id] = road;
    // later roads avoid running on top of this one (they may cross it)
    for (const [u, v] of sm)
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) avoid[(Math.round(v) + j) * W + Math.round(u) + i] = 1;
  }
  // arch bridge span between kuzey (ends at A) and dag (starts at B)
  const archRoad = { id: 'kemer', name: 'Kızıl Kanyon Köprüsü', type: 1, pts: resample([A, B], 1.6), spec: { straight: [[0, 1]] }, arch: true };
  roads.splice(roads.indexOf(byId.dag), 0, archRoad);

  // town grids
  for (const g of GRIDS) {
    const [u0, u1, v0, v1] = g.rect;
    for (let u = u0; u <= u1 + 0.01; u += g.step[0]) roads.push({ id: 'grid', name: g.name, type: 2, pts: resample([[u, v0], [u, v1]], 1.6), grid: true });
    for (let v = v0; v <= v1 + 0.01; v += g.step[1]) roads.push({ id: 'grid', name: g.name, type: 2, pts: resample([[u0, v], [u1, v]], 1.6), grid: true });
  }
  // runway and taxiway at the airport
  roads.push({ id: 'runway', name: 'Pist', type: 3, pts: resample([[566, 1022], [790, 1022]], 2), flat: 8, straight: true });
  roads.push({ id: 'taxi', name: 'Apron', type: 2, pts: resample([[580, 1004], [770, 1004]], 1.6), grid: true });
  roads.push({ id: 'taxi', name: 'Apron', type: 2, pts: resample([[600, 1004], [600, 1022]], 1.6), grid: true });
  roads.push({ id: 'taxi', name: 'Apron', type: 2, pts: resample([[760, 1004], [760, 1022]], 1.6), grid: true });
  roads.push({ id: 'taxi', name: 'Apron', type: 2, pts: resample([[680, 962], [680, 1004]], 1.6), grid: true });

  // ---------------------------------------------------------------- profiles
  const bridges = [];
  const done = [];
  const segHash = new SpatialHash(6);
  const separated = [];
  for (const r of roads) {
    const p = r.pts;
    const n = p.length;
    const ground = p.map(([u, v]) => h.sample(u - 0.5, v - 0.5));
    const isWet = p.map(([u, v]) => wet[clamp(Math.round(v - 0.5), 0, H - 1) * W + clamp(Math.round(u - 0.5), 0, W - 1)]);
    const P = PROFILE[r.type] || PROFILE[2];
    const grade = r.type === 3 ? 0.01 : r.arch ? 0.02 : P.grade * 0.92;
    // pins: crossings with already profiled roads, the arch deck, downtown streets
    const pin = new Float32Array(n).fill(NaN);
    for (let i = 0; i < n - 1; i++) {
      const [ax, ay] = p[i], [bx, by] = p[i + 1];
      for (const [q, k] of segHash.near((ax + bx) / 2, (ay + by) / 2)) {
        const [cx, cy] = q.pts[k], [dx, dy] = q.pts[k + 1];
        const hit = segX(ax, ay, bx, by, cx, cy, dx, dy);
        if (hit) {
          const yq = lerp(q.y[k], q.y[k + 1], hit[1]);
          const mine = lerp(ground[i], ground[i + 1], hit[0]);
          // passing under a bridge: grade separated, no junction
          if ((q.span[k] || q.span[k + 1]) && yq - mine > 5) {
            separated.push([toX(lerp(ax, bx, hit[0])), toZ(lerp(ay, by, hit[0]))]);
            continue;
          }
          pin[hit[0] < 0.5 ? i : i + 1] = yq;
        }
      }
      for (const e of [0, 1]) {
        const [ex, ey] = p[i + e];
        for (const [q, k] of segHash.near(ex, ey))
          for (const kk of [k, k + 1]) if (Math.hypot(q.pts[kk][0] - ex, q.pts[kk][1] - ey) < 0.05) pin[i + e] = q.y[kk];
      }
    }
    if (r.arch) pin.fill(deck);
    for (let i = 0; i < n; i++) {
      const [u, v] = p[i];
      if (u >= 990 && u <= 1044 && v >= 706 && v <= 810) pin[i] = 0; // downtown is at sea level
    }
    if (r.id === 'kuzey') pin[n - 1] = deck;
    if (r.id === 'dag') pin[0] = deck;
    // target: terrain, lifted over water (bridge clearance) and rivers
    let y = ground.map((g, i) => (isWet[i] === 2 ? Math.max(g, 7.5) : isWet[i] === 1 ? g + 3 : g));
    if (r.spec && r.spec.canyonFloor)
      y = p.map((q) => {
        const k = nearestIndex(gum.line, q);
        return gum.level[k] + 1.6;
      });
    const target = y.slice();
    y = movingAverage(y, 2);
    if (r.type === 3 || r.flat) {
      y.fill(y.reduce((s, q) => s + q, 0) / n);
      target.fill(y[0]);
    }
    // Follow the terrain as closely as the grade limit and gentle vertical curves allow.
    for (let it = 0; it < 60; it++) {
      if (it < 45) {
        const sm = movingAverage(y, r.type === 1 ? 3 : 2);
        for (let i = 0; i < n; i++) y[i] = sm[i] * 0.65 + target[i] * 0.35;
      }
      for (let i = 0; i < n; i++) if (!Number.isNaN(pin[i])) y[i] = pin[i];
      for (let i = 1; i < n; i++) {
        const ds = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) * 10;
        y[i] = clamp(y[i], y[i - 1] - grade * ds, y[i - 1] + grade * ds);
      }
      for (let i = n - 2; i >= 0; i--) {
        const ds = Math.hypot(p[i][0] - p[i + 1][0], p[i][1] - p[i + 1][1]) * 10;
        y[i] = clamp(y[i], y[i + 1] - grade * ds, y[i + 1] + grade * ds);
      }
    }
    for (let i = 0; i < n; i++) if (!Number.isNaN(pin[i])) y[i] = pin[i];
    r.y = y;
    r.ground = ground;
    // bridge spans: deck well above the ground or over water
    const lift = y.map((q, i) => q - ground[i]);
    const span = new Uint8Array(n);
    for (let i = 0; i < n; i++) span[i] = isWet[i] || lift[i] > 9 || r.arch ? 1 : 0;
    if (r.spec && r.spec.canyonFloor) span.fill(0);
    if (!(r.spec && r.spec.canyonFloor)) for (let i = 0; i < n; i++) if (isWet[i] === 1 && !r.arch) for (let k = -2; k <= 2; k++) span[clamp(i + k, 0, n - 1)] = 1;
    // close small gaps, drop tiny spans
    runs(span, 0).forEach(([a, b]) => {
      if (b - a < 3 && a > 0 && b < n - 1) span.fill(1, a, b + 1);
    });
    // short dry spans become embankments
    runs(span, 1).forEach(([a, b]) => {
      if (b - a < 3 && !r.arch && !isWet.slice(a, b + 1).some((w) => w)) span.fill(0, a, b + 1);
    });
    r.span = span;
    if (opts.verbose && !r.grid) {
      let cut = 0, fill = 0, br = 0, len = 0;
      for (let i = 0; i < n; i++) {
        if (!span[i]) {
          cut = Math.max(cut, ground[i] - y[i]);
          fill = Math.max(fill, y[i] - ground[i]);
        } else br++;
      }
      len = plen(p) * 10;
      console.log(`    ${r.id.padEnd(12)} ${(len / 1000).toFixed(1).padStart(5)} km  cut ${cut.toFixed(0).padStart(4)} m  fill ${fill.toFixed(0).padStart(3)} m  bridge ${(br * 16).toString().padStart(5)} m  top ${Math.max(...y).toFixed(0)} m`);
    }
    for (const [a, b] of runs(span, 1)) {
      const a0 = Math.max(0, a - 1), b0 = Math.min(n - 1, b + 1);
      const pts = [];
      for (let i = a0; i <= b0; i++) pts.push([toX(p[i][0]), toZ(p[i][1]), y[i]]);
      const overSea = isWet.slice(a0, b0 + 1).some((w) => w === 2);
      bridges.push({ kind: r.arch ? 'arch' : overSea ? 'sea' : 'beam', road: r.name, type: r.type, pts, width: HALF[r.type] * 2 + 1.2 });
    }
    done.push(r);
    for (let i = 0; i < n - 1; i++) segHash.add((p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2, [r, i]);
  }

  // ---------------------------------------------------------------- grading
  const roadMask = new Uint8Array(W * H);
  const slope = 0.9; // metres per metre for cuts and fills
  const core = new Float32Array(W * H).fill(Infinity); // distance to the nearest road core
  for (const r of roads) {
    const half = HALF[r.type] / 10 + 0.9; // px
    const reach = half + 16;
    const p = r.pts;
    for (let i = 0; i < p.length - 1; i++) {
      if (r.span[i] && r.span[i + 1]) continue;
      const [ax, ay] = p[i], [bx, by] = p[i + 1];
      const ya = r.y[i], yb = r.y[i + 1];
      const x0 = Math.max(1, Math.floor(Math.min(ax, bx) - reach)), x1 = Math.min(W - 2, Math.ceil(Math.max(ax, bx) + reach));
      const y0 = Math.max(1, Math.floor(Math.min(ay, by) - reach)), y1 = Math.min(H - 2, Math.ceil(Math.max(ay, by) + reach));
      for (let jj = y0; jj <= y1; jj++)
        for (let ii = x0; ii <= x1; ii++) {
          const [d, t] = distToSegment(ii + 0.5, jj + 0.5, ax, ay, bx, by);
          if (d > reach) continue;
          const id = jj * W + ii;
          const ry = lerp(ya, yb, t);
          if (d <= half) {
            if (d < core[id]) {
              core[id] = d;
              h.a[id] = ry;
            } else if (Math.abs(d - core[id]) < 0.3) h.a[id] = Math.min(h.a[id], ry);
            roadMask[id] = Math.max(roadMask[id], r.type === 4 ? 2 : 1);
          } else if (core[id] > half || core[id] === Infinity) {
            const cur = h.a[id];
            if (cur < 0 && !land[id]) continue; // leave the sea alone
            // rock cuts stand steeper than earth embankments
            h.a[id] = clamp(cur, ry - (d - half) * 10 * 0.75, ry + (d - half) * 10 * 1.3);
          }
        }
    }
  }

  // ---------------------------------------------------------------- outputs
  const list = roads.map((r) => ({ id: r.id, type: r.type, name: r.name, pts: r.pts.map(([u, v]) => [u, v]), y: r.y, smooth: !r.grid && !r.straight && !r.arch }));
  const landmarks = [
    { kind: 'archBridge', a: [toX(A[0]), toZ(A[1])], b: [toX(B[0]), toZ(B[1])], deck, river: arch.riverLevel },
    { kind: 'tower', at: [toX(524), toZ(190)] },
    { kind: 'lighthouse', at: [toX(92), toZ(700)] },
    { kind: 'lighthouse', at: [toX(1018), toZ(398)] },
  ];
  return { list, bridges, landmarks, roadMask, arch, roads, separated };
}

function nearestIndex(pts, q) {
  let b = 0, bd = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const d = (pts[i][0] - q[0]) ** 2 + (pts[i][1] - q[1]) ** 2;
    if (d < bd) {
      bd = d;
      b = i;
    }
  }
  return b;
}
function movingAverage(a, r) {
  const out = new Array(a.length);
  for (let i = 0; i < a.length; i++) {
    let s = 0, n = 0;
    for (let k = -r; k <= r; k++) {
      const j = clamp(i + k, 0, a.length - 1);
      s += a[j];
      n++;
    }
    out[i] = s / n;
  }
  return out;
}
function runs(mask, val) {
  const out = [];
  let s = -1;
  for (let i = 0; i <= mask.length; i++) {
    const on = i < mask.length && mask[i] === val;
    if (on && s < 0) s = i;
    if (!on && s >= 0) {
      out.push([s, i - 1]);
      s = -1;
    }
  }
  return out;
}
// The canyon floor track follows the river at a small offset on its west bank.
function canyonFloorPath(river, a, b) {
  const line = river.line;
  const ia = nearestIndex(line, a), ib = nearestIndex(line, b);
  const step = ia <= ib ? 1 : -1;
  const out = [a];
  for (let i = ia; i !== ib; i += step) {
    const p = line[i], q = line[clamp(i + step, 0, line.length - 1)];
    let tx = q[0] - p[0], ty = q[1] - p[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl;
    ty /= tl;
    const off = 3.3 * step; // px from the river centre
    out.push([p[0] - ty * off, p[1] + tx * off]);
  }
  out.push(b);
  return out;
}

class SpatialHash {
  constructor(cell) {
    this.cell = cell;
    this.m = new Map();
  }
  key(i, j) {
    return i * 4096 + j;
  }
  add(x, y, item) {
    const k = this.key(Math.floor(x / this.cell), Math.floor(y / this.cell));
    if (!this.m.has(k)) this.m.set(k, []);
    this.m.get(k).push(item);
  }
  *near(x, y) {
    const i = Math.floor(x / this.cell), j = Math.floor(y / this.cell);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const l = this.m.get(this.key(i + a, j + b));
        if (l) yield* l;
      }
  }
}
// Segment intersection: returns [t on the first, s on the second] or null.
function segX(ax, ay, bx, by, cx, cy, dx, dy) {
  const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((cx - ax) * sy - (cy - ay) * sx) / den, u = ((cx - ax) * ry - (cy - ay) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}
