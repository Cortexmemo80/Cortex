// Vegetation of Sunset Bay: instanced trees generated per 96 m cell from the forest
// density, the zones and the slope of the terrain. Detailed trees near the camera and
// simple ones far away, crossfaded with a dither; trunks near the player collide.

const VEG_CELL = 96;
const cortexTreePosts = []; // [x, z, radius] near the player, for the physics
const cortexMirrorHide = []; // objects left out of the reflection and probe passes
function cortexMirrorPass(on) {
  for (const o of cortexMirrorHide) o.visible = !on;
}
const VEG = { CONIFER: 0, BROADLEAF: 1, SHRUB: 2, PALM: 3 };

// ---------------------------------------------------------------- tree models
// Unit-height models. Attributes: position, normal, and colour with a sway weight.
function cortexTreeModel(kind, far) {
  const pos = [], nor = [], col = [], idx = [];
  const rand = cortexSeed(kind * 13 + (far ? 7 : 0), 5, 991);
  const vert = (p, n, c, sway) => {
    pos.push(...p);
    const l = Math.hypot(...n) || 1;
    nor.push(n[0] / l, n[1] / l, n[2] / l);
    col.push(c[0], c[1], c[2], sway);
    return pos.length / 3 - 1;
  };
  const tube = (y0, y1, r0, r1, sides, c, bend = [0, 0]) => {
    const base = pos.length / 3;
    for (let k = 0; k <= 1; k++)
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2, r = k ? r1 : r0, y = k ? y1 : y0;
        vert([Math.cos(a) * r + bend[0] * k, y, Math.sin(a) * r + bend[1] * k], [Math.cos(a), 0.15, Math.sin(a)], c, k * y1);
      }
    for (let i = 0; i < sides; i++) idx.push(base + i, base + i + sides + 1, base + i + 1, base + i + 1, base + i + sides + 1, base + i + sides + 2);
  };
  const cone = (yb, yt, r, sides, c, droop = 0.04, under = true) => {
    const base = pos.length / 3;
    const tip = vert([0, yt, 0], [0, 1, 0], c.map((v) => v * 1.12), yt);
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2 + rand() * 0.2, rr = r * (0.88 + 0.24 * rand());
      vert([Math.cos(a) * rr, yb - droop * rand(), Math.sin(a) * rr], [Math.cos(a), 0.55, Math.sin(a)], c.map((v) => v * 0.72), yb);
    }
    for (let i = 0; i < sides; i++) idx.push(tip, base + 2 + i, base + 1 + i);
    // a shallow underside so crowns are not hollow from below
    if (under) {
      const ctr = vert([0, yb + (yt - yb) * 0.18, 0], [0, -1, 0], c.map((v) => v * 0.45), yb);
      for (let i = 0; i < sides; i++) idx.push(ctr, base + 1 + i, base + 2 + i);
    }
  };
  const blob = (cx, cy, cz, r, c, detail) => {
    // a lumpy, low-poly sphere: an octahedron subdivided once or not at all
    let V = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    let F = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
    if (detail) {
      const mid = new Map();
      const m = (a, b) => {
        const k = a < b ? a + "," + b : b + "," + a;
        if (!mid.has(k)) {
          const p = V[a].map((v, i) => v + V[b][i]), l = Math.hypot(...p);
          V.push(p.map((v) => v / l));
          mid.set(k, V.length - 1);
        }
        return mid.get(k);
      };
      const G = [];
      for (const [a, b, c] of F) {
        const ab = m(a, b), bc = m(b, c), ca = m(c, a);
        G.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
      }
      F = G;
    }
    const base = pos.length / 3;
    for (const v of V) {
      const k = 0.82 + 0.3 * rand();
      const p = [cx + v[0] * r * k, cy + v[1] * r * k * 0.82, cz + v[2] * r * k];
      const shade = 0.62 + 0.38 * (v[1] * 0.5 + 0.5);
      vert(p, [v[0], v[1] * 0.8 + 0.25, v[2]], c.map((q) => q * shade * (0.9 + 0.2 * rand())), p[1]);
    }
    for (const [a, b, c] of F) idx.push(base + a, base + c, base + b);
  };
  const bark = [0.33, 0.24, 0.17];
  if (kind === VEG.CONIFER) {
    const green = [0.13, 0.24, 0.13];
    if (far) cone(0.12, 1, 0.27, 6, green, 0, false);
    else {
      tube(0, 0.42, 0.024, 0.012, 5, bark);
      const tiers = 5;
      for (let k = 0; k < tiers; k++) {
        const yb = 0.14 + k * 0.16, r = 0.28 * (1 - k * 0.16);
        cone(yb, Math.min(1, yb + 0.34), r, 7, green.map((v) => v * (0.85 + 0.06 * k)), 0.04, k === 0);
      }
    }
  } else if (kind === VEG.BROADLEAF) {
    const leaf = [0.2, 0.31, 0.12];
    if (far) blob(0, 0.62, 0, 0.36, leaf, false);
    else {
      tube(0, 0.5, 0.032, 0.02, 6, bark);
      tube(0.32, 0.62, 0.016, 0.008, 4, bark, [0.14, 0.05]);
      tube(0.36, 0.66, 0.014, 0.007, 4, bark, [-0.1, -0.12]);
      blob(0, 0.68, 0, 0.3, leaf, true);
      blob(0.16, 0.6, 0.06, 0.22, leaf.map((v) => v * 1.05), true);
      blob(-0.13, 0.63, -0.12, 0.23, leaf.map((v) => v * 0.95), false);
      blob(0.02, 0.84, -0.03, 0.19, leaf.map((v) => v * 1.12), false);
    }
  } else if (kind === VEG.SHRUB) {
    const leaf = [0.22, 0.29, 0.13];
    blob(0, 0.42, 0, 0.5, leaf, !far);
    if (!far) blob(0.3, 0.3, 0.12, 0.34, leaf.map((v) => v * 0.92), false);
  } else {
    // palm: a leaning, tapering trunk and a crown of drooping fronds
    const lean = 0.12;
    const segs = 6;
    let prev = null;
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, y = t * 0.86, x = lean * t * t, r = 0.032 - 0.012 * t;
      const ring = [];
      for (let i = 0; i <= 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ring.push(vert([x + Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a), 0.1, Math.sin(a)], [0.47, 0.38, 0.27].map((v) => v * (0.85 + 0.15 * (k % 2))), y * 0.3));
      }
      if (prev) for (let i = 0; i < 6; i++) idx.push(prev[i], ring[i], prev[i + 1], prev[i + 1], ring[i], ring[i + 1]);
      prev = ring;
    }
    const top = [lean, 0.86, 0];
    for (let f = 0; f < 8; f++) {
      const a = (f / 8) * Math.PI * 2 + rand() * 0.3, len = 0.42 + 0.1 * rand();
      const ca = Math.cos(a), sa = Math.sin(a);
      const pts = [0, 0.35, 0.7, 1].map((t) => [top[0] + ca * len * t, top[1] + 0.12 * t - 0.36 * t * t, top[2] + sa * len * t]);
      const wd = [0.02, 0.085, 0.07, 0.005];
      let pl = null, pr = null;
      for (let k = 0; k < pts.length; k++) {
        const p = pts[k], w = wd[k];
        const l = vert([p[0] - sa * w, p[1], p[2] + ca * w], [0, 1, 0], [0.24, 0.36, 0.13], 1);
        const r = vert([p[0] + sa * w, p[1], p[2] - ca * w], [0, 1, 0], [0.2, 0.31, 0.11], 1);
        if (pl !== null) idx.push(pl, l, pr, pr, l, r);
        pl = l;
        pr = r;
      }
    }
  }
  return { pos, nor, col, idx };
}

// ---------------------------------------------------------------- placement
function cortexForestAt(x, z) {
  const gx = x / 10 + 993.5, gz = z / 10 + 757.5;
  const i = Math.floor(gx), j = Math.floor(gz), tx = gx - i, tz = gz - j;
  const S = cortexWorld.surface;
  const f = (a, b) => (a < 0 || b < 0 || a >= CW || b >= CH ? 0 : S[(b * CW + a) * 4]);
  return ((f(i, j) * (1 - tx) + f(i + 1, j) * tx) * (1 - tz) + (f(i, j + 1) * (1 - tx) + f(i + 1, j + 1) * tx) * tz) / 255;
}
// trees of one cell: [x, y, z, height, kind, rotation, width, tint, farRank] * n
function cortexVegCell(ci, cj) {
  const out = [];
  const rand = cortexSeed(ci * 11.3 + 0.7, cj * 7.9 + 0.3, 5179);
  const step = 6.4, n = VEG_CELL / step;
  const x0 = ci * VEG_CELL, z0 = cj * VEG_CELL;
  for (let a = 0; a < n; a++)
    for (let b = 0; b < n; b++) {
      const x = x0 + (a + 0.1 + 0.8 * rand()) * step, z = z0 + (b + 0.1 + 0.8 * rand()) * step;
      const r1 = rand(), r2 = rand(), r3 = rand(), r4 = rand();
      if (x > -60 && x < 530 && Math.abs(z) < 545) continue; // the city
      const i = Math.floor(x / 10 + 994), j = Math.floor(z / 10 + 758);
      if (i < 1 || j < 1 || i >= CW - 1 || j >= CH - 1) continue;
      const id = j * CW + i, zone = cortexWorld.zone[id];
      if (zone === 0 || zone === 12 || zone === 9 || zone === 3) continue;
      if (cortexWorld.roadBit[id] || cortexWorld.roadBit[id - 1] * 0.5 + cortexWorld.roadBit[id + 1] * 0.5 + cortexWorld.roadBit[id - CW] * 0.5 + cortexWorld.roadBit[id + CW] * 0.5 > 0.9) continue;
      const forest = cortexForestAt(x, z);
      const y = cortexTerrainH(x, z);
      if (y < 0.6) continue;
      const slope = cortexSlope(x, z);
      if (slope > 1.75) continue;
      let p = forest * 0.92, kind = VEG.BROADLEAF;
      const moist = cortexWorld.surface[id * 4 + 1] / 255;
      switch (zone) {
        case 6: kind = r2 < 0.86 ? VEG.CONIFER : VEG.BROADLEAF; break;
        case 5: kind = r2 < 0.2 || y > 520 ? VEG.CONIFER : VEG.BROADLEAF; break;
        case 7: kind = VEG.CONIFER; p = Math.max(p * 0.5, 0.05); break;
        case 8: p += 0.025; kind = r2 < 0.45 ? VEG.SHRUB : VEG.BROADLEAF; break;
        case 10: p += 0.16; kind = r2 < 0.7 ? VEG.SHRUB : y > 300 ? VEG.CONIFER : VEG.BROADLEAF; break;
        case 2: p += 0.07; kind = r2 < 0.6 ? VEG.SHRUB : VEG.BROADLEAF; break;
        case 1: p = p * 0.4 + 0.006; kind = VEG.BROADLEAF; break;
        case 11: p = p * 0.3 + (slope < 0.6 ? 0.16 : slope < 1.0 ? 0.07 : 0.015); kind = r2 < 0.62 ? VEG.SHRUB : VEG.CONIFER; break;
        case 13: p = p * 0.25 + 0.006; kind = VEG.CONIFER; break;
        case 4: p = y > 1.5 && slope < 0.25 ? 0.035 : 0; kind = VEG.PALM; break;
      }
      if (y > 1250) p *= Math.max(0, 1 - (y - 1250) / 250);
      if (slope > 0.9) p *= 1 - 0.75 * Math.min(1, (slope - 0.9) / 0.7);
      if (r1 >= p) continue;
      let h;
      if (kind === VEG.CONIFER) h = (11 + 15 * r3) * (0.65 + 0.35 * forest) * (y > 900 ? 0.75 : 1);
      else if (kind === VEG.BROADLEAF) h = (8 + 9 * r3) * (0.7 + 0.3 * forest) * (0.85 + 0.3 * moist);
      else if (kind === VEG.SHRUB) h = 1.1 + 1.9 * r3;
      else h = 7 + 6 * r3;
      out.push(x, y - 0.15, z, h, kind, r4 * Math.PI * 2, 0.85 + 0.35 * rand(), rand(), rand());
    }
  return new Float32Array(out);
}

// ---------------------------------------------------------------- renderer
function cortexForest(scene) {
  const uni = scene.uni;
  const STRIDE = 9;
  const NEAR = 200, FADE0 = 165, FAR = 1000, FARFADE = 860;
  const vertex = `
attribute vec4 inst,inst2,tint;
uniform float clock;
varying vec3 W,N,C;
void main(){
 float c=cos(inst2.x),s=sin(inst2.x);
 vec3 p=position;p.xz*=inst2.y;
 float sway=tint.a*sin(clock*1.1+inst.x*.21+inst.z*.17)*.012;
 p.x+=sway*p.y;p.z+=sway*.6*p.y;
 p=vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z)*inst.w;
 W=inst.xyz+p;
 vec3 n=normal;n.xz/=inst2.y;
 N=vec3(c*n.x-s*n.z,n.y,s*n.x+c*n.z);
 C=tint.rgb*(.8+.4*inst2.z);
 gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
}`;
  const fragment =
    wo +
    cortexFogGLSL +
    `
uniform vec4 band;
uniform float nearSet;
varying vec3 W,N,C;
void main(){
 vec3 dir=W-cameraPosition;float dist=length(dir);dir/=dist;
 float h=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);
 float f=smoothstep(band.x,band.y,dist);
 if(nearSet>.5){if(h<f)discard;}
 else{if(h>f||h>1.-smoothstep(band.z,band.w,dist))discard;}
 vec3 n=normalize(N);if(dot(n,dir)>0.)n=-n;
 float wrap=max(dot(n,sunD)*.65+.35,0.);
 vec3 light=vec3(.74,.82,.95)*(.5+.3*n.y)+vec3(.66,.58,.42)*wrap;
 light=mix(light,light*vec3(.42,.455,.7),night);
 vec3 c=C*light*(.86+.28*texture2D(grain,W.xz*.37+W.y*.29).r);
 c+=vec3(.06,.07,.01)*pow(max(0.,dot(dir,sunD)),6.)*(1.-night);
 c=mix(c,mix(haze(dir),skyColor(dir),.6),aerial(cameraPosition,W,night));
 gl_FragColor=vec4(c,1.);
}`;
  const sets = [];
  function make(kind, far, capacity) {
    const m = cortexTreeModel(kind, far);
    const g = new tn();
    g.setAttribute("position", new Ft(m.pos, 3));
    g.setAttribute("normal", new Ft(m.nor, 3));
    g.setAttribute("tint", new Ft(m.col, 4));
    g.setIndex(m.idx);
    const a = new Float32Array(capacity * 4), b = new Float32Array(capacity * 4);
    const A = new hn(a, 4), B = new hn(b, 4);
    for (const at of [A, B]) {
      at.isInstancedBufferAttribute = true;
      at.meshPerAttribute = 1;
      at.setUsage(35048);
    }
    g.setAttribute("inst", A);
    g.setAttribute("inst2", B);
    g.isInstancedBufferGeometry = true;
    g.instanceCount = 0;
    const mat = new Ot({
      vertexShader: vertex,
      fragmentShader: fragment,
      side: Qt,
      uniforms: { ...uni, band: { value: [FADE0, NEAR, FARFADE, FAR] }, nearSet: { value: far ? 0 : 1 } },
    });
    const mesh = new lt(g, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    scene.world.add(mesh);
    cortexMirrorHide.push(mesh);
    const set = { kind, far, capacity, a, b, A, B, g, n: 0 };
    sets.push(set);
    return set;
  }
  const near = [make(VEG.CONIFER, false, 4500), make(VEG.BROADLEAF, false, 4500), make(VEG.SHRUB, false, 3000), make(VEG.PALM, false, 1200)];
  const far = [make(VEG.CONIFER, true, 14000), make(VEG.BROADLEAF, true, 14000), make(VEG.SHRUB, true, 5000)];
  // cell offsets sorted by distance: the nearest trees always fit in the buffers
  const RC = Math.ceil((FAR + 40) / VEG_CELL) + 2;
  const offsets = [];
  for (let a = -RC; a <= RC; a++) for (let b = -RC; b <= RC; b++) offsets.push([a, b, a * a + b * b]);
  offsets.sort((p, q) => p[2] - q[2]);
  const cells = new Map();
  const cellAt = (a, b) => {
    const key = a * 100000 + b;
    let t = cells.get(key);
    if (!t) cells.set(key, (t = cortexVegCell(a, b)));
    return t;
  };
  let nearX = Infinity, nearZ = Infinity, farX = Infinity, farZ = Infinity;
  const add = (set, t, k, widen) => {
    if (set.n >= set.capacity) return;
    const o = set.n * 4;
    set.a[o] = t[k];
    set.a[o + 1] = t[k + 1];
    set.a[o + 2] = t[k + 2];
    set.a[o + 3] = t[k + 3];
    set.b[o] = t[k + 5];
    set.b[o + 1] = t[k + 6] * widen;
    set.b[o + 2] = t[k + 7];
    set.b[o + 3] = 0;
    set.n++;
  };
  // Near trees are rebuilt every 8 m, far ones every 40 m (with a margin, so the
  // dithered bands stay filled between rebuilds).
  function update(x, z, force) {
    const doNear = force || (x - nearX) ** 2 + (z - nearZ) ** 2 >= 64;
    const doFar = force || (x - farX) ** 2 + (z - farZ) ** 2 >= 1600;
    if (!doNear && !doFar) return false;
    const ci = Math.floor(x / VEG_CELL), cj = Math.floor(z / VEG_CELL);
    if (doNear) {
      nearX = x;
      nearZ = z;
      for (const s of near) s.n = 0;
      cortexTreePosts.length = 0;
      const lim = (NEAR / VEG_CELL + 1.5) ** 2;
      for (const [da, db, o2] of offsets) {
        if (o2 > lim) break;
        const t = cellAt(ci + da, cj + db);
        for (let k = 0; k < t.length; k += STRIDE) {
          const dx = t[k] - x, dz = t[k + 2] - z, d2 = dx * dx + dz * dz;
          if (d2 >= NEAR * NEAR) continue;
          const kind = t[k + 4];
          add(near[kind], t, k, 1);
          if (d2 < 3600 && kind !== VEG.SHRUB) cortexTreePosts.push([t[k], t[k + 2], kind === VEG.PALM ? 0.28 : t[k + 3] * (kind === VEG.CONIFER ? 0.026 : 0.034) + 0.12]);
        }
      }
      for (const s of near) {
        s.g.instanceCount = s.n;
        s.A.needsUpdate = s.B.needsUpdate = true;
      }
    }
    if (doFar) {
      farX = x;
      farZ = z;
      for (const s of far) s.n = 0;
      const lim = ((FAR + 40) / VEG_CELL + 1.5) ** 2;
      const r0 = (FADE0 - 40) ** 2, r1 = (FAR + 40) ** 2, rs = 420 * 420;
      // the share of trees kept far away follows the graphics detail level
      const detail = (uni.cortexDetail && uni.cortexDetail.value) || 1;
      const keep = 0.27 * (detail < 0.7 ? 0.6 : detail < 0.9 ? 0.82 : 1);
      for (const [da, db, o2] of offsets) {
        if (o2 > lim) break;
        const t = cellAt(ci + da, cj + db);
        for (let k = 0; k < t.length; k += STRIDE) {
          if (t[k + 8] > keep) continue;
          const dx = t[k] - x, dz = t[k + 2] - z, d2 = dx * dx + dz * dz;
          if (d2 < r0 || d2 > r1) continue;
          const kind = t[k + 4];
          if (kind === VEG.PALM) continue;
          if (kind === VEG.SHRUB) {
            if (d2 < rs) add(far[2], t, k, 1.2);
          } else add(far[kind], t, k, 1.45);
        }
      }
      for (const s of far) {
        s.g.instanceCount = s.n;
        s.A.needsUpdate = s.B.needsUpdate = true;
      }
      // forget far cells
      for (const [key] of cells) {
        const a = Math.floor(key / 100000 + 0.5), b = key - a * 100000;
        const cx = (a + 0.5) * VEG_CELL - x, cz = (b + 0.5) * VEG_CELL - z;
        if (cx * cx + cz * cz > (FAR + 600) ** 2) cells.delete(key);
      }
    }
    return true;
  }
  // trees for the canopy shadow map: [x, z, radius, height]
  function near2(x, z, r) {
    const out = [];
    for (const s of near) {
      if (s.kind === VEG.SHRUB) continue;
      for (let k = 0; k < s.n; k++) {
        const o = k * 4, tx = s.a[o], tz = s.a[o + 2];
        if (Math.abs(tx - x) < r && Math.abs(tz - z) < r) out.push([tx, tz, 0.3, s.a[o + 3] * (s.kind === VEG.CONIFER ? 0.75 : 1)]);
      }
    }
    return out;
  }
  return { update, near: near2 };
}
