// Grid, noise and image helpers for the offline world generator.
import fs from 'fs';
import zlib from 'zlib';

// ---------------------------------------------------------------- random
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// ---------------------------------------------------------------- noise
// 2D gradient noise (Perlin style) with a seeded permutation table.
export function makeNoise(seed) {
  const r = rng(seed);
  const perm = new Uint16Array(512);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const gx = new Float32Array(256), gy = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const a = r() * Math.PI * 2;
    gx[i] = Math.cos(a);
    gy[i] = Math.sin(a);
  }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const X = xi & 255, Y = yi & 255;
    const g = (ix, iy, dx, dy) => {
      const h = perm[ix + perm[iy]];
      return gx[h] * dx + gy[h] * dy;
    };
    const n00 = g(X, Y, xf, yf), n10 = g(X + 1, Y, xf - 1, yf);
    const n01 = g(X, Y + 1, xf, yf - 1), n11 = g(X + 1, Y + 1, xf - 1, yf - 1);
    const u = fade(xf), v = fade(yf);
    return (n00 + (n10 - n00) * u + (n01 - n00) * v + (n00 - n10 - n01 + n11) * u * v) * 1.414;
  }
  function fbm(x, y, oct = 5, lac = 2.03, gain = 0.5) {
    let a = 1, f = 1, s = 0, n = 0;
    for (let i = 0; i < oct; i++) {
      s += a * noise(x * f + i * 17.3, y * f - i * 9.1);
      n += a;
      a *= gain;
      f *= lac;
    }
    return s / n;
  }
  // Ridged multifractal: sharp crests, the classic eroded-mountain look.
  function ridged(x, y, oct = 6, lac = 2.07, gain = 0.52) {
    let a = 0.5, f = 1, s = 0, w = 1, n = 0;
    for (let i = 0; i < oct; i++) {
      let v = 1 - Math.abs(noise(x * f + i * 31.7, y * f + i * 11.3));
      v *= v;
      v *= w;
      w = Math.min(1, Math.max(0, v * 2));
      s += v * a;
      n += a;
      a *= gain;
      f *= lac;
    }
    return s / n;
  }
  return { noise, fbm, ridged };
}

// ---------------------------------------------------------------- grids
export class Grid {
  constructor(w, h, Type = Float32Array) {
    this.w = w;
    this.h = h;
    this.a = new Type(w * h);
  }
  idx(i, j) {
    return j * this.w + i;
  }
  get(i, j) {
    i = i < 0 ? 0 : i >= this.w ? this.w - 1 : i;
    j = j < 0 ? 0 : j >= this.h ? this.h - 1 : j;
    return this.a[j * this.w + i];
  }
  // bilinear sample in cell coordinates (cell centres at integers)
  sample(x, y) {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const a = this.get(i, j), b = this.get(i + 1, j), c = this.get(i, j + 1), d = this.get(i + 1, j + 1);
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  }
  map(fn) {
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) this.a[j * this.w + i] = fn(i, j, this.a[j * this.w + i]);
    return this;
  }
  clone() {
    const g = new Grid(this.w, this.h, this.a.constructor);
    g.a.set(this.a);
    return g;
  }
}

// Separable box blur (repeat for a gaussian-ish blur).
export function blur(grid, radius, passes = 2) {
  const { w, h } = grid;
  let src = Float32Array.from(grid.a), tmp = new Float32Array(w * h);
  const r = Math.max(1, Math.round(radius));
  for (let p = 0; p < passes; p++) {
    for (let j = 0; j < h; j++) {
      let acc = 0;
      const row = j * w;
      for (let i = -r; i <= r; i++) acc += src[row + Math.min(w - 1, Math.max(0, i))];
      for (let i = 0; i < w; i++) {
        tmp[row + i] = acc / (2 * r + 1);
        acc += src[row + Math.min(w - 1, i + r + 1)] - src[row + Math.max(0, i - r)];
      }
    }
    for (let i = 0; i < w; i++) {
      let acc = 0;
      for (let j = -r; j <= r; j++) acc += tmp[Math.min(h - 1, Math.max(0, j)) * w + i];
      for (let j = 0; j < h; j++) {
        src[j * w + i] = acc / (2 * r + 1);
        acc += tmp[Math.min(h - 1, j + r + 1) * w + i] - tmp[Math.max(0, j - r) * w + i];
      }
    }
  }
  const out = new Grid(w, h);
  out.a.set(src);
  return out;
}

// ---------------------------------------------------------------- geometry
export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const L = dx * dx + dy * dy;
  let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + dx * t - px, y = ay + dy * t - py;
  return [Math.sqrt(x * x + y * y), t];
}
export function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
// Catmull-Rom resample of a polyline into points spaced ~step apart.
export function smoothLine(pts, step = 1, closed = false) {
  const P = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  const out = [];
  for (let k = 1; k < P.length - 2; k++) {
    const [p0, p1, p2, p3] = [P[k - 1], P[k], P[k + 1], P[k + 2]];
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(1, Math.ceil(L / step));
    for (let s = 0; s < n; s++) {
      const t = s / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push(p1.map((_, i) => f(p0[i], p1[i], p2[i], p3[i])));
    }
  }
  if (!closed) out.push(pts[pts.length - 1].slice());
  return out;
}
// Distance field (in cells) from a set of polylines rasterised on a grid, by brute force within a band.
export function polylineField(w, h, lines, band) {
  const d = new Grid(w, h).map(() => 1e9);
  const t = new Grid(w, h).map(() => -1);
  const which = new Grid(w, h, Int32Array).map(() => -1);
  lines.forEach((pts, li) => {
    for (let k = 0; k < pts.length - 1; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - band)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + band));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by) - band)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + band));
      for (let j = y0; j <= y1; j++)
        for (let i = x0; i <= x1; i++) {
          const [dd, tt] = distToSegment(i, j, ax, ay, bx, by);
          const id = j * w + i;
          if (dd < d.a[id]) {
            d.a[id] = dd;
            t.a[id] = k + tt;
            which.a[id] = li;
          }
        }
    }
  });
  return { d, t, which };
}

// ---------------------------------------------------------------- PNG
const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
export function writePNG(file, w, h, rgb /* Uint8Array w*h*3 */) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let j = 0; j < h; j++) {
    raw[j * (w * 3 + 1)] = 0;
    Buffer.from(rgb.buffer, rgb.byteOffset + j * w * 3, w * 3).copy(raw, j * (w * 3 + 1) + 1);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  fs.writeFileSync(
    file,
    Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]),
  );
}

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const lerp = (a, b, t) => a + (b - a) * t;
