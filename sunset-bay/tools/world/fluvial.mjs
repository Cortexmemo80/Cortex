// Stream-power landscape: dendritic ridge/valley networks from an uplift map.
// Steady state of dh/dt = U - K A^m S (n = 1), solved along a drainage forest that
// is recomputed from the current surface a few times (Cordonnier et al. 2016 style).
import { Grid, rng } from './util.mjs';

class Heap {
  constructor(n) {
    this.k = new Float64Array(n);
    this.v = new Int32Array(n);
    this.n = 0;
  }
  push(key, val) {
    let i = this.n++;
    const k = this.k, v = this.v;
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
    const key = k[--this.n], val = v[this.n];
    let i = 0;
    for (;;) {
      let c = 2 * i + 1;
      if (c >= this.n) break;
      if (c + 1 < this.n && k[c + 1] < k[c]) c++;
      if (k[c] >= key) break;
      k[i] = k[c];
      v[i] = v[c];
      i = c;
    }
    k[i] = key;
    v[i] = val;
    return top;
  }
}

const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
const DD = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];

// Priority-flood routing on a depression-filled surface. Receivers are the steepest
// lower neighbour, with a random weight per cell (stochastic D8) so planar slopes do
// not drain in combed parallel lines. Returns receivers and a topological order.
function route(h, land, w, hh, rnd) {
  const n = w * hh;
  const rec = new Int32Array(n).fill(-1);
  const dist = new Float32Array(n);
  const order = new Int32Array(n);
  const seen = new Uint8Array(n);
  const fill = new Float32Array(n);
  const heap = new Heap(n);
  let cnt = 0;
  for (let j = 0; j < hh; j++)
    for (let i = 0; i < w; i++) {
      const id = j * w + i;
      if (land[id]) continue;
      let edge = false;
      for (let k = 0; k < 4; k++) {
        const x = i + DX[k], y = j + DY[k];
        if (x >= 0 && y >= 0 && x < w && y < hh && land[y * w + x]) edge = true;
      }
      seen[id] = 1;
      fill[id] = -1;
      if (edge) heap.push(-1, id);
    }
  while (heap.n) {
    const id = heap.pop();
    order[cnt++] = id;
    const i = id % w, j = (id / w) | 0;
    for (let k = 0; k < 8; k++) {
      const x = i + DX[k], y = j + DY[k];
      if (x < 0 || y < 0 || x >= w || y >= hh) continue;
      const nid = y * w + x;
      if (seen[nid]) continue;
      seen[nid] = 1;
      fill[nid] = Math.max(h[nid], fill[id] + 1e-5);
      heap.push(fill[nid], nid);
    }
  }
  // Steepest descent on the filled surface (every land cell has a lower neighbour).
  for (let c = 0; c < cnt; c++) {
    const id = order[c];
    if (!land[id]) continue;
    const i = id % w, j = (id / w) | 0;
    let best = -1, bs = 0, bd = 1;
    for (let k = 0; k < 8; k++) {
      const x = i + DX[k], y = j + DY[k];
      if (x < 0 || y < 0 || x >= w || y >= hh) continue;
      const nid = y * w + x;
      const drop = fill[id] - fill[nid];
      if (drop <= 0) continue;
      const s = (drop / DD[k]) * (0.55 + rnd[(id * 8 + k) % rnd.length]);
      if (s > bs) {
        bs = s;
        best = nid;
        bd = DD[k];
      }
    }
    rec[id] = best;
    dist[id] = bd;
  }
  // Order must be receivers first: ascending fill already guarantees that.
  return { rec, dist, order: order.subarray(0, cnt) };
}

// uplift: Grid of relative uplift (0..1), land: Uint8Array. Returns heights in "uplift units".
export function streamPower(uplift, land, { iterations = 6, m = 0.45, seed = 3, init, hillArea = 6 } = {}) {
  const { w, h: hh } = uplift;
  const n = w * hh;
  const r = rng(seed);
  const rnd = new Float32Array(65521);
  for (let i = 0; i < rnd.length; i++) rnd[i] = r() * 0.9;
  let hgt = Float32Array.from(init ? init.a : uplift.a);
  const area = new Float32Array(n);
  for (let it = 0; it < iterations; it++) {
    const { rec, dist, order } = route(hgt, land, w, hh, rnd);
    area.fill(1);
    for (let k = order.length - 1; k >= 0; k--) {
      const id = order[k];
      const rc = rec[id];
      if (rc >= 0 && land[id]) area[rc] += area[id];
    }
    const next = new Float32Array(n);
    for (let k = 0; k < order.length; k++) {
      const id = order[k];
      if (!land[id]) {
        next[id] = 0;
        continue;
      }
      const rc = rec[id];
      const base = rc >= 0 ? next[rc] : 0;
      // Channels follow stream power; below hillArea cells the slope stops steepening
      // (hillslope diffusion), which keeps divides rounded instead of pixel-combed.
      next[id] = base + dist[id] * (uplift.a[id] + 0.002) / Math.pow(Math.max(area[id], hillArea), m);
    }
    hgt = next;
  }
  const out = new Grid(w, hh);
  out.a.set(hgt);
  return { height: out, area };
}
