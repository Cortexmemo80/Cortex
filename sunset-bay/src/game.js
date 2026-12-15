(() => {
/*@include world/world-data.js*/
  var Ln = (n, e) => ({ x: (n - 994) * 10, z: (e - 758) * 10 }),
    oa = ({ x: n, z: e }) => [994 + n / 10, 758 + e / 10],
    Xt = (n, e) => n >= -22 && n <= 487 && Math.abs(e) <= 503,
    un = (n, e) => Math.hypot(n.x - e.x, n.z - e.z),
    Yn = [],
    Cn = [],
    qs = [],
    Fi = WORLD.places.map(([n, e, t, i]) => ({ name: n, kind: i, u: e, v: t, ...Ln(e, t) })),
    Jo = {
      coast: "Sahil",
      city: "\u015Eehir",
      plane: "Havaliman\u0131",
      park: "Do\u011Fa",
      lake: "G\xF6l ve koy",
      port: "Liman",
      field: "K\u0131rsal",
      light: "Deniz feneri",
      bridge: "K\xF6pr\xFC",
    };
  function Zo(n, e) {
    let best = "Sunset Bay",
      bd = 2.6e3 ** 2;
    for (const p of Fi) {
      const d = (p.x - n) ** 2 + (p.z - e) ** 2;
      if (d < bd) ((bd = d), (best = p.name));
    }
    return best;
  }
  var bh = (n, e) => Math.floor(n / 144) * 1e3 + Math.floor(e / 144),
    Zs = new Map(),
    $o = new Map();
  function aa(n, e) {
    let t = Math.round(n * 32) + "/" + Math.round(e * 32),
      i = $o.get(t);
    return (i || ((i = { x: n, z: e, index: Cn.length, links: [] }), $o.set(t, i), Cn.push(i)), i);
  }
  function Mh(n, e) {
    if (n === e) return;
    let t = un(n, e);
    (n.links.push([e.index, t]), e.links.push([n.index, t]));
  }
  function yh(n, e, t, i) {
    let s = e.x - n.x,
      r = e.z - n.z,
      o = Math.hypot(s, r);
    if (o < 0.001) return;
    let a = { a: n, b: e, dx: s, dz: r, L: o, road: t, offset: i, id: qs.length, cut: [n, e] };
    qs.push(a);
    let l = new Set();
    for (let c = Math.floor((Math.min(n.x, e.x) - 65) / 144); c <= Math.floor((Math.max(n.x, e.x) + 65) / 144); c++)
      for (let h = Math.floor((Math.min(n.z, e.z) - 65) / 144); h <= Math.floor((Math.max(n.z, e.z) + 65) / 144); h++) {
        let d = c * 1e3 + h;
        Zs.has(d) || Zs.set(d, []);
        let u = Zs.get(d);
        for (let p of u) {
          if (l.has(p.id) || p.road === t) continue;
          l.add(p.id);
          let g = s * p.dz - r * p.dx;
          if (Math.abs(g) < 1e-7) continue;
          let v = p.a.x - n.x,
            m = p.a.z - n.z,
            f = (v * p.dz - m * p.dx) / g,
            y = (v * r - m * s) / g;
          if (f < -1e-5 || f > 1.00001 || y < -1e-5 || y > 1.00001) continue;
          if (WORLD.separated.some(([sx, sz]) => Math.abs(sx - n.x - f * s) < 4 && Math.abs(sz - n.z - f * r) < 4)) continue;
          let x = aa(n.x + f * s, n.z + f * r);
          (p.cut.push(x), a.cut.push(x));
        }
        u.push(a);
      }
  }
  function js(n, e, t = !0, ys = null) {
    let i = [],
      s = e.map(([a, l]) => Ln(a, l)),
      r = 0,
      yv = ys ? [] : null,
      src = [],
      o = { type: n, path: i, junctions: new Set(), width: [9.68, 9.65, 6.51, 17.5, 4.6][n], id: Yn.length };
    Yn.push(o);
    for (let a = 0; a < s.length - 1; a++) {
      let l = s[a],
        c = s[a + 1],
        h = s[a - 1] || l,
        d = s[a + 2] || c,
        u = Math.max(1, Math.ceil(un(l, c) / 19));
      src.push(i.length);
      for (let p = 0; p < u; p++) {
        let g = p / u,
          v = (m) => {
            if (!t) return l[m] + (c[m] - l[m]) * g;
            let f = (_, M) => Math.min(0.5, (un(l, c) / Math.max(1, un(_, M))) * 0.91),
              y = (c[m] - h[m]) * f(h, c),
              x = (d[m] - l[m]) * f(l, d);
            return l[m] + (c[m] - l[m]) * g * g * (3 - 2 * g) + g * (1 - g) * ((1 - g) * y - g * x);
          };
        i.push(aa(v("x"), v("z")));
        yv && yv.push(ys[a] + (ys[a + 1] - ys[a]) * g);
      }
    }
    i.push(aa(s[s.length - 1].x, s[s.length - 1].z));
    yv && yv.push(ys[ys.length - 1]);
    let cum = [0];
    for (let a = 1; a < i.length; a++) (yh(i[a - 1], i[a], o, r), (r += un(i[a - 1], i[a])), cum.push(r));
    src.push(i.length - 1);
    o.ys = yv;
    o.cum = cum;
    o.srcDist = src.map((k) => cum[k]);
    o.yAt = yv
      ? (d) => {
          let lo = 0,
            hi = cum.length - 1;
          if (d <= 0) return yv[0];
          if (d >= cum[hi]) return yv[hi];
          for (; hi - lo > 1;) {
            let m = (lo + hi) >> 1;
            cum[m] <= d ? (lo = m) : (hi = m);
          }
          let f = (d - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]);
          return yv[lo] + (yv[hi] - yv[lo]) * f;
        }
      : () => 0;
    return ((o.length = r), o);
  }
  var la = (n) =>
      n
        .trim()
        .split(/\s+/)
        .map((e) => e.split(",").map(Number)),
    dn = (n) => js(1, la(n)),
    we = (n) => js(2, la(n)),
    Ss = (n, e = 2) => js(e, la(n), !1),
    Gt = (n, e, t, i, s = 2) =>
      js(
        s,
        [
          [n, e],
          [t, i],
        ],
        !1,
      );
  for (let n = 0; n < 5; n++) Gt(994 + n * 11.6, 710, 994 + n * 11.6, 806, 0);
  for (let n = -4; n <= 4; n++) Gt(994, 758 + n * 12, 1040.4, 758 + n * 12, 0);
  for (const r of WORLD.roads) js(r.type, r.pts, r.smooth, r.y).world = r;
  for (let n of qs) {
    n.cut.sort((e, t) => (e.x - t.x) * n.dx + (e.z - t.z) * n.dz);
    for (let e = 1; e < n.cut.length; e++) Mh(n.cut[e - 1], n.cut[e]);
    (n.cut.length > 2 && n.road.junctions.add(n.b), delete n.cut);
  }
  function fn(n, e, t = !1) {
    let i = null,
      s = 1 / 0,
      r = 0,
      o = 0,
      a = 0;
    for (let l of t ? qs : Zs.get(bh(n, e)) || []) {
      let c = Math.max(0, Math.min(1, ((n - l.a.x) * l.dx + (e - l.a.z) * l.dz) / (l.L * l.L))),
        h = l.a.x + l.dx * c,
        d = l.a.z + l.dz * c,
        u = (n - h) ** 2 + (e - d) ** 2;
      u < s && ((s = u), (r = c), (i = l), (o = h), (a = d));
    }
    return i ? { x: o, z: a, h: Math.atan2(i.dx, -i.dz), d: Math.sqrt(s), seg: i, at: r } : null;
  }
  function Yo(n, e) {
    let t = -1,
      i = 1 / 0;
    for (let s of Cn) {
      let r = (s.x - n) ** 2 + (s.z - e) ** 2;
      r < i && ((t = s.index), (i = r));
    }
    return t;
  }
  function Ts(n, e) {
    let t = Yo(n.x, n.z),
      i = Yo(e.x, e.z),
      s = new Float64Array(Cn.length).fill(1 / 0),
      r = new Int32Array(Cn.length).fill(-1),
      o = [];
    function a(h, d) {
      let u = [h, d + un(Cn[h], Cn[i]), d],
        p = o.length;
      for (; p > 0;) {
        let g = (p - 1) >> 1;
        if (o[g][1] <= u[1]) break;
        ((o[p] = o[g]), (p = g));
      }
      o[p] = u;
    }
    function l() {
      let h = o[0],
        d = o.pop();
      if (o.length) {
        let u = 0;
        for (; 2 * u + 1 < o.length;) {
          let p = 2 * u + 1;
          if ((p + 1 < o.length && o[p + 1][1] < o[p][1] && p++, o[p][1] >= d[1])) break;
          ((o[u] = o[p]), (u = p));
        }
        o[u] = d;
      }
      return h;
    }
    for (s[t] = 0, a(t, 0); o.length;) {
      let [h, , d] = l();
      if (h === i) break;
      if (!(d > s[h])) for (let [u, p] of Cn[h].links) d + p < s[u] && ((s[u] = d + p), (r[u] = h), a(u, d + p));
    }
    if (!Number.isFinite(s[i])) return null;
    let c = [];
    for (let h = i; h !== -1; h = r[h]) c.push(Cn[h]);
    return (c.reverse(), { path: c, meters: s[i] + un(n, c[0]) + un(e, c[c.length - 1]), target: e });
  }
  var As = (n) => (n < 1e3 ? Math.round(n) + " m" : (n / 1e3).toFixed(1).replace(".", ",") + " km"),
    Pt = new Uint8Array(1202 * 1536 * 4),
    qo = !1;
  function on(n, e) {
    if (Xt(n, e)) return !0;
    if (!qo) return !1;
    let t = 994 + n / 10 - 0.5,
      i = 758 + e / 10 - 0.5,
      s = Math.floor(t),
      r = Math.floor(i);
    if (s < 0 || s >= 1201 || r < 0 || r >= 1535) return !1;
    let o = (r * 1202 + s) * 4;
    return (
      (t -= s),
      (i -= r),
      (Pt[o] * (1 - t) + Pt[o + 4] * t) * (1 - i) + (Pt[o + 1202 * 4] * (1 - t) + Pt[o + 1202 * 4 + 4] * t) * i >= 127.5
    );
  }
  function Es(n, e, t = 0) {
    if (Xt(n, e)) return !0;
    let i = fn(n, e);
    return i && i.d <= i.seg.road.width - t
      ? !0
      : on(n, e) && (!t || (on(n + t, e) && on(n - t, e) && on(n, e + t) && on(n, e - t)));
  }
  var Jn;
  async function Qo() {
    (await cortexLoadWorld(), (Jn = cortexMapCanvas()));
  }
  function Ko(n) {
    for (let e of Yn) {
      if (e.type !== 1) continue;
      let t = e.path,
        i = [0];
      for (let o = 1; o < t.length; o++) {
        let a = t[o - 1],
          l = t[o];
        i.push(i[o - 1] + Math.hypot(l.x - a.x, l.z - a.z));
      }
      let s = i[i.length - 1],
        r = Math.ceil(s / 663);
      for (let o = 0; o < r; o++) {
        let a = 14 + (o % 4) * 1.2,
          l = { regional: !0, len: 2 * s, s: ((o + 0.41) * s) / r + (o % 2 ? s : 0), v: a, speed: a, x: 0, z: 0, h: 0 };
        ((l.place = () => {
          let c = l.s <= s ? 1 : -1,
            h = c === 1 ? l.s : l.len - l.s,
            d = 0,
            u = i.length - 1;
          for (; u - d > 1;) {
            let y = (d + u) >> 1;
            i[y] < h ? (d = y) : (u = y);
          }
          let p = t[d],
            g = t[u],
            v = (h - i[d]) / (i[u] - i[d]),
            m = g.x - p.x,
            f = g.z - p.z;
          ((l.h = Math.atan2(m * c, -f * c)),
            (l.x = p.x + v * m + Math.cos(l.h) * 2.23),
            (l.z = p.z + v * f + Math.sin(l.h) * 2.23),
            (l.y = e.yAt(h)));
        }),
          l.place(),
          n.push(l));
      }
    }
  }
  /**
   * @license
   * Copyright 2010-2023 Three.js Authors
   * SPDX-License-Identifier: MIT
   */ var Sh = 0,
    el = 1,
    Th = 2;
  var Mc = 1,
    Ah = 2,
    Hn = 3,
    wn = 0,
    It = 1,
    Qt = 2;
  var ni = 0,
    ns = 1,
    rs = 2,
    tl = 3,
    nl = 4,
    Eh = 5,
    _i = 100,
    wh = 101,
    Uh = 102,
    il = 103,
    sl = 104,
    Ph = 200,
    Rh = 201,
    Ch = 202,
    Lh = 203,
    za = 204,
    Oa = 205,
    Dh = 206,
    Ih = 207,
    Bh = 208,
    Fh = 209,
    Nh = 210,
    Hh = 211,
    Vh = 212,
    zh = 213,
    Oh = 214,
    kh = 0,
    Wh = 1,
    Xh = 2,
    Mr = 3,
    Gh = 4,
    $h = 5,
    Yh = 6,
    Jh = 7,
    yc = 0,
    Zh = 1,
    qh = 2,
    ii = 0,
    jh = 1,
    Qh = 2,
    Kh = 3,
    eu = 4,
    tu = 5,
    nu = 6;
  var Sc = 300,
    as = 301,
    os = 302,
    ka = 303,
    Wa = 304,
    kr = 306,
    Ti = 1e3,
    vn = 1001,
    Xa = 1002,
    At = 1003,
    rl = 1004;
  var ca = 1005;
  var Lt = 1006,
    iu = 1007;
  var ri = 1008;
  var si = 1009,
    su = 1010,
    ru = 1011,
    _o = 1012,
    Tc = 1013,
    ei = 1014,
    ti = 1015,
    Is = 1016,
    Ac = 1017,
    Ec = 1018,
    Mi = 1020,
    au = 1021,
    _n = 1023,
    ou = 1024,
    lu = 1025,
    yi = 1026,
    ls = 1027,
    cu = 1028,
    wc = 1029,
    hu = 1030,
    Uc = 1031,
    Pc = 1033,
    ha = 33776,
    ua = 33777,
    da = 33778,
    fa = 33779,
    al = 35840,
    ol = 35841,
    ll = 35842,
    cl = 35843,
    Rc = 36196,
    hl = 37492,
    ul = 37496,
    dl = 37808,
    fl = 37809,
    pl = 37810,
    ml = 37811,
    gl = 37812,
    xl = 37813,
    vl = 37814,
    _l = 37815,
    bl = 37816,
    Ml = 37817,
    yl = 37818,
    Sl = 37819,
    Tl = 37820,
    Al = 37821,
    pa = 36492,
    El = 36494,
    wl = 36495,
    uu = 36283,
    Ul = 36284,
    Pl = 36285,
    Rl = 36286;
  var yr = 2300,
    Sr = 2301,
    ma = 2302,
    Cl = 2400,
    Ll = 2401,
    Dl = 2402;
  var Cc = 3e3,
    Si = 3001,
    du = 3200,
    fu = 3201,
    pu = 0,
    mu = 1,
    cn = "",
    Et = "srgb",
    On = "srgb-linear",
    bo = "display-p3",
    Wr = "display-p3-linear",
    Tr = "linear",
    st = "srgb",
    Ar = "rec709",
    Er = "p3";
  var Ni = 7680;
  var Il = 519,
    gu = 512,
    xu = 513,
    vu = 514,
    Lc = 515,
    _u = 516,
    bu = 517,
    Mu = 518,
    yu = 519,
    Bl = 35044;
  var Fl = "300 es",
    Ga = 1035,
    zn = 2e3,
    wr = 2001,
    ai = class {
      addEventListener(e, t) {
        this._listeners === void 0 && (this._listeners = {});
        let i = this._listeners;
        (i[e] === void 0 && (i[e] = []), i[e].indexOf(t) === -1 && i[e].push(t));
      }
      hasEventListener(e, t) {
        if (this._listeners === void 0) return !1;
        let i = this._listeners;
        return i[e] !== void 0 && i[e].indexOf(t) !== -1;
      }
      removeEventListener(e, t) {
        if (this._listeners === void 0) return;
        let s = this._listeners[e];
        if (s !== void 0) {
          let r = s.indexOf(t);
          r !== -1 && s.splice(r, 1);
        }
      }
      dispatchEvent(e) {
        if (this._listeners === void 0) return;
        let i = this._listeners[e.type];
        if (i !== void 0) {
          e.target = this;
          let s = i.slice(0);
          for (let r = 0, o = s.length; r < o; r++) s[r].call(this, e);
          e.target = null;
        }
      }
    },
    Rt = [
      "00",
      "01",
      "02",
      "03",
      "04",
      "05",
      "06",
      "07",
      "08",
      "09",
      "0a",
      "0b",
      "0c",
      "0d",
      "0e",
      "0f",
      "10",
      "11",
      "12",
      "13",
      "14",
      "15",
      "16",
      "17",
      "18",
      "19",
      "1a",
      "1b",
      "1c",
      "1d",
      "1e",
      "1f",
      "20",
      "21",
      "22",
      "23",
      "24",
      "25",
      "26",
      "27",
      "28",
      "29",
      "2a",
      "2b",
      "2c",
      "2d",
      "2e",
      "2f",
      "30",
      "31",
      "32",
      "33",
      "34",
      "35",
      "36",
      "37",
      "38",
      "39",
      "3a",
      "3b",
      "3c",
      "3d",
      "3e",
      "3f",
      "40",
      "41",
      "42",
      "43",
      "44",
      "45",
      "46",
      "47",
      "48",
      "49",
      "4a",
      "4b",
      "4c",
      "4d",
      "4e",
      "4f",
      "50",
      "51",
      "52",
      "53",
      "54",
      "55",
      "56",
      "57",
      "58",
      "59",
      "5a",
      "5b",
      "5c",
      "5d",
      "5e",
      "5f",
      "60",
      "61",
      "62",
      "63",
      "64",
      "65",
      "66",
      "67",
      "68",
      "69",
      "6a",
      "6b",
      "6c",
      "6d",
      "6e",
      "6f",
      "70",
      "71",
      "72",
      "73",
      "74",
      "75",
      "76",
      "77",
      "78",
      "79",
      "7a",
      "7b",
      "7c",
      "7d",
      "7e",
      "7f",
      "80",
      "81",
      "82",
      "83",
      "84",
      "85",
      "86",
      "87",
      "88",
      "89",
      "8a",
      "8b",
      "8c",
      "8d",
      "8e",
      "8f",
      "90",
      "91",
      "92",
      "93",
      "94",
      "95",
      "96",
      "97",
      "98",
      "99",
      "9a",
      "9b",
      "9c",
      "9d",
      "9e",
      "9f",
      "a0",
      "a1",
      "a2",
      "a3",
      "a4",
      "a5",
      "a6",
      "a7",
      "a8",
      "a9",
      "aa",
      "ab",
      "ac",
      "ad",
      "ae",
      "af",
      "b0",
      "b1",
      "b2",
      "b3",
      "b4",
      "b5",
      "b6",
      "b7",
      "b8",
      "b9",
      "ba",
      "bb",
      "bc",
      "bd",
      "be",
      "bf",
      "c0",
      "c1",
      "c2",
      "c3",
      "c4",
      "c5",
      "c6",
      "c7",
      "c8",
      "c9",
      "ca",
      "cb",
      "cc",
      "cd",
      "ce",
      "cf",
      "d0",
      "d1",
      "d2",
      "d3",
      "d4",
      "d5",
      "d6",
      "d7",
      "d8",
      "d9",
      "da",
      "db",
      "dc",
      "dd",
      "de",
      "df",
      "e0",
      "e1",
      "e2",
      "e3",
      "e4",
      "e5",
      "e6",
      "e7",
      "e8",
      "e9",
      "ea",
      "eb",
      "ec",
      "ed",
      "ee",
      "ef",
      "f0",
      "f1",
      "f2",
      "f3",
      "f4",
      "f5",
      "f6",
      "f7",
      "f8",
      "f9",
      "fa",
      "fb",
      "fc",
      "fd",
      "fe",
      "ff",
    ];
  var ga = Math.PI / 180,
    $a = 180 / Math.PI;
  function ks() {
    let n = (Math.random() * 4294967295) | 0,
      e = (Math.random() * 4294967295) | 0,
      t = (Math.random() * 4294967295) | 0,
      i = (Math.random() * 4294967295) | 0;
    return (
      Rt[n & 255] +
      Rt[(n >> 8) & 255] +
      Rt[(n >> 16) & 255] +
      Rt[(n >> 24) & 255] +
      "-" +
      Rt[e & 255] +
      Rt[(e >> 8) & 255] +
      "-" +
      Rt[((e >> 16) & 15) | 64] +
      Rt[(e >> 24) & 255] +
      "-" +
      Rt[(t & 63) | 128] +
      Rt[(t >> 8) & 255] +
      "-" +
      Rt[(t >> 16) & 255] +
      Rt[(t >> 24) & 255] +
      Rt[i & 255] +
      Rt[(i >> 8) & 255] +
      Rt[(i >> 16) & 255] +
      Rt[(i >> 24) & 255]
    ).toLowerCase();
  }
  function Yt(n, e, t) {
    return Math.max(e, Math.min(t, n));
  }
  function Su(n, e) {
    return ((n % e) + e) % e;
  }
  function xa(n, e, t) {
    return (1 - t) * n + t * e;
  }
  function Nl(n) {
    return (n & (n - 1)) === 0 && n !== 0;
  }
  function Ya(n) {
    return Math.pow(2, Math.floor(Math.log(n) / Math.LN2));
  }
  function ws(n, e) {
    switch (e.constructor) {
      case Float32Array:
        return n;
      case Uint32Array:
        return n / 4294967295;
      case Uint16Array:
        return n / 65535;
      case Uint8Array:
        return n / 255;
      case Int32Array:
        return Math.max(n / 2147483647, -1);
      case Int16Array:
        return Math.max(n / 32767, -1);
      case Int8Array:
        return Math.max(n / 127, -1);
      default:
        throw new Error("Invalid component type.");
    }
  }
  function $t(n, e) {
    switch (e.constructor) {
      case Float32Array:
        return n;
      case Uint32Array:
        return Math.round(n * 4294967295);
      case Uint16Array:
        return Math.round(n * 65535);
      case Uint8Array:
        return Math.round(n * 255);
      case Int32Array:
        return Math.round(n * 2147483647);
      case Int16Array:
        return Math.round(n * 32767);
      case Int8Array:
        return Math.round(n * 127);
      default:
        throw new Error("Invalid component type.");
    }
  }
  var Qe = class n {
      constructor(e = 0, t = 0) {
        ((n.prototype.isVector2 = !0), (this.x = e), (this.y = t));
      }
      get width() {
        return this.x;
      }
      set width(e) {
        this.x = e;
      }
      get height() {
        return this.y;
      }
      set height(e) {
        this.y = e;
      }
      set(e, t) {
        return ((this.x = e), (this.y = t), this);
      }
      setScalar(e) {
        return ((this.x = e), (this.y = e), this);
      }
      setX(e) {
        return ((this.x = e), this);
      }
      setY(e) {
        return ((this.y = e), this);
      }
      setComponent(e, t) {
        switch (e) {
          case 0:
            this.x = t;
            break;
          case 1:
            this.y = t;
            break;
          default:
            throw new Error("index is out of range: " + e);
        }
        return this;
      }
      getComponent(e) {
        switch (e) {
          case 0:
            return this.x;
          case 1:
            return this.y;
          default:
            throw new Error("index is out of range: " + e);
        }
      }
      clone() {
        return new this.constructor(this.x, this.y);
      }
      copy(e) {
        return ((this.x = e.x), (this.y = e.y), this);
      }
      add(e) {
        return ((this.x += e.x), (this.y += e.y), this);
      }
      addScalar(e) {
        return ((this.x += e), (this.y += e), this);
      }
      addVectors(e, t) {
        return ((this.x = e.x + t.x), (this.y = e.y + t.y), this);
      }
      addScaledVector(e, t) {
        return ((this.x += e.x * t), (this.y += e.y * t), this);
      }
      sub(e) {
        return ((this.x -= e.x), (this.y -= e.y), this);
      }
      subScalar(e) {
        return ((this.x -= e), (this.y -= e), this);
      }
      subVectors(e, t) {
        return ((this.x = e.x - t.x), (this.y = e.y - t.y), this);
      }
      multiply(e) {
        return ((this.x *= e.x), (this.y *= e.y), this);
      }
      multiplyScalar(e) {
        return ((this.x *= e), (this.y *= e), this);
      }
      divide(e) {
        return ((this.x /= e.x), (this.y /= e.y), this);
      }
      divideScalar(e) {
        return this.multiplyScalar(1 / e);
      }
      applyMatrix3(e) {
        let t = this.x,
          i = this.y,
          s = e.elements;
        return ((this.x = s[0] * t + s[3] * i + s[6]), (this.y = s[1] * t + s[4] * i + s[7]), this);
      }
      min(e) {
        return ((this.x = Math.min(this.x, e.x)), (this.y = Math.min(this.y, e.y)), this);
      }
      max(e) {
        return ((this.x = Math.max(this.x, e.x)), (this.y = Math.max(this.y, e.y)), this);
      }
      clamp(e, t) {
        return ((this.x = Math.max(e.x, Math.min(t.x, this.x))), (this.y = Math.max(e.y, Math.min(t.y, this.y))), this);
      }
      clampScalar(e, t) {
        return ((this.x = Math.max(e, Math.min(t, this.x))), (this.y = Math.max(e, Math.min(t, this.y))), this);
      }
      clampLength(e, t) {
        let i = this.length();
        return this.divideScalar(i || 1).multiplyScalar(Math.max(e, Math.min(t, i)));
      }
      floor() {
        return ((this.x = Math.floor(this.x)), (this.y = Math.floor(this.y)), this);
      }
      ceil() {
        return ((this.x = Math.ceil(this.x)), (this.y = Math.ceil(this.y)), this);
      }
      round() {
        return ((this.x = Math.round(this.x)), (this.y = Math.round(this.y)), this);
      }
      roundToZero() {
        return ((this.x = Math.trunc(this.x)), (this.y = Math.trunc(this.y)), this);
      }
      negate() {
        return ((this.x = -this.x), (this.y = -this.y), this);
      }
      dot(e) {
        return this.x * e.x + this.y * e.y;
      }
      cross(e) {
        return this.x * e.y - this.y * e.x;
      }
      lengthSq() {
        return this.x * this.x + this.y * this.y;
      }
      length() {
        return Math.sqrt(this.x * this.x + this.y * this.y);
      }
      manhattanLength() {
        return Math.abs(this.x) + Math.abs(this.y);
      }
      normalize() {
        return this.divideScalar(this.length() || 1);
      }
      angle() {
        return Math.atan2(-this.y, -this.x) + Math.PI;
      }
      angleTo(e) {
        let t = Math.sqrt(this.lengthSq() * e.lengthSq());
        if (t === 0) return Math.PI / 2;
        let i = this.dot(e) / t;
        return Math.acos(Yt(i, -1, 1));
      }
      distanceTo(e) {
        return Math.sqrt(this.distanceToSquared(e));
      }
      distanceToSquared(e) {
        let t = this.x - e.x,
          i = this.y - e.y;
        return t * t + i * i;
      }
      manhattanDistanceTo(e) {
        return Math.abs(this.x - e.x) + Math.abs(this.y - e.y);
      }
      setLength(e) {
        return this.normalize().multiplyScalar(e);
      }
      lerp(e, t) {
        return ((this.x += (e.x - this.x) * t), (this.y += (e.y - this.y) * t), this);
      }
      lerpVectors(e, t, i) {
        return ((this.x = e.x + (t.x - e.x) * i), (this.y = e.y + (t.y - e.y) * i), this);
      }
      equals(e) {
        return e.x === this.x && e.y === this.y;
      }
      fromArray(e, t = 0) {
        return ((this.x = e[t]), (this.y = e[t + 1]), this);
      }
      toArray(e = [], t = 0) {
        return ((e[t] = this.x), (e[t + 1] = this.y), e);
      }
      fromBufferAttribute(e, t) {
        return ((this.x = e.getX(t)), (this.y = e.getY(t)), this);
      }
      rotateAround(e, t) {
        let i = Math.cos(t),
          s = Math.sin(t),
          r = this.x - e.x,
          o = this.y - e.y;
        return ((this.x = r * i - o * s + e.x), (this.y = r * s + o * i + e.y), this);
      }
      random() {
        return ((this.x = Math.random()), (this.y = Math.random()), this);
      }
      *[Symbol.iterator]() {
        (yield this.x, yield this.y);
      }
    },
    Ge = class n {
      constructor(e, t, i, s, r, o, a, l, c) {
        ((n.prototype.isMatrix3 = !0),
          (this.elements = [1, 0, 0, 0, 1, 0, 0, 0, 1]),
          e !== void 0 && this.set(e, t, i, s, r, o, a, l, c));
      }
      set(e, t, i, s, r, o, a, l, c) {
        let h = this.elements;
        return (
          (h[0] = e),
          (h[1] = s),
          (h[2] = a),
          (h[3] = t),
          (h[4] = r),
          (h[5] = l),
          (h[6] = i),
          (h[7] = o),
          (h[8] = c),
          this
        );
      }
      identity() {
        return (this.set(1, 0, 0, 0, 1, 0, 0, 0, 1), this);
      }
      copy(e) {
        let t = this.elements,
          i = e.elements;
        return (
          (t[0] = i[0]),
          (t[1] = i[1]),
          (t[2] = i[2]),
          (t[3] = i[3]),
          (t[4] = i[4]),
          (t[5] = i[5]),
          (t[6] = i[6]),
          (t[7] = i[7]),
          (t[8] = i[8]),
          this
        );
      }
      extractBasis(e, t, i) {
        return (
          e.setFromMatrix3Column(this, 0),
          t.setFromMatrix3Column(this, 1),
          i.setFromMatrix3Column(this, 2),
          this
        );
      }
      setFromMatrix4(e) {
        let t = e.elements;
        return (this.set(t[0], t[4], t[8], t[1], t[5], t[9], t[2], t[6], t[10]), this);
      }
      multiply(e) {
        return this.multiplyMatrices(this, e);
      }
      premultiply(e) {
        return this.multiplyMatrices(e, this);
      }
      multiplyMatrices(e, t) {
        let i = e.elements,
          s = t.elements,
          r = this.elements,
          o = i[0],
          a = i[3],
          l = i[6],
          c = i[1],
          h = i[4],
          d = i[7],
          u = i[2],
          p = i[5],
          g = i[8],
          v = s[0],
          m = s[3],
          f = s[6],
          y = s[1],
          x = s[4],
          _ = s[7],
          M = s[2],
          E = s[5],
          S = s[8];
        return (
          (r[0] = o * v + a * y + l * M),
          (r[3] = o * m + a * x + l * E),
          (r[6] = o * f + a * _ + l * S),
          (r[1] = c * v + h * y + d * M),
          (r[4] = c * m + h * x + d * E),
          (r[7] = c * f + h * _ + d * S),
          (r[2] = u * v + p * y + g * M),
          (r[5] = u * m + p * x + g * E),
          (r[8] = u * f + p * _ + g * S),
          this
        );
      }
      multiplyScalar(e) {
        let t = this.elements;
        return (
          (t[0] *= e),
          (t[3] *= e),
          (t[6] *= e),
          (t[1] *= e),
          (t[4] *= e),
          (t[7] *= e),
          (t[2] *= e),
          (t[5] *= e),
          (t[8] *= e),
          this
        );
      }
      determinant() {
        let e = this.elements,
          t = e[0],
          i = e[1],
          s = e[2],
          r = e[3],
          o = e[4],
          a = e[5],
          l = e[6],
          c = e[7],
          h = e[8];
        return t * o * h - t * a * c - i * r * h + i * a * l + s * r * c - s * o * l;
      }
      invert() {
        let e = this.elements,
          t = e[0],
          i = e[1],
          s = e[2],
          r = e[3],
          o = e[4],
          a = e[5],
          l = e[6],
          c = e[7],
          h = e[8],
          d = h * o - a * c,
          u = a * l - h * r,
          p = c * r - o * l,
          g = t * d + i * u + s * p;
        if (g === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0);
        let v = 1 / g;
        return (
          (e[0] = d * v),
          (e[1] = (s * c - h * i) * v),
          (e[2] = (a * i - s * o) * v),
          (e[3] = u * v),
          (e[4] = (h * t - s * l) * v),
          (e[5] = (s * r - a * t) * v),
          (e[6] = p * v),
          (e[7] = (i * l - c * t) * v),
          (e[8] = (o * t - i * r) * v),
          this
        );
      }
      transpose() {
        let e,
          t = this.elements;
        return (
          (e = t[1]),
          (t[1] = t[3]),
          (t[3] = e),
          (e = t[2]),
          (t[2] = t[6]),
          (t[6] = e),
          (e = t[5]),
          (t[5] = t[7]),
          (t[7] = e),
          this
        );
      }
      getNormalMatrix(e) {
        return this.setFromMatrix4(e).invert().transpose();
      }
      transposeIntoArray(e) {
        let t = this.elements;
        return (
          (e[0] = t[0]),
          (e[1] = t[3]),
          (e[2] = t[6]),
          (e[3] = t[1]),
          (e[4] = t[4]),
          (e[5] = t[7]),
          (e[6] = t[2]),
          (e[7] = t[5]),
          (e[8] = t[8]),
          this
        );
      }
      setUvTransform(e, t, i, s, r, o, a) {
        let l = Math.cos(r),
          c = Math.sin(r);
        return (
          this.set(i * l, i * c, -i * (l * o + c * a) + o + e, -s * c, s * l, -s * (-c * o + l * a) + a + t, 0, 0, 1),
          this
        );
      }
      scale(e, t) {
        return (this.premultiply(va.makeScale(e, t)), this);
      }
      rotate(e) {
        return (this.premultiply(va.makeRotation(-e)), this);
      }
      translate(e, t) {
        return (this.premultiply(va.makeTranslation(e, t)), this);
      }
      makeTranslation(e, t) {
        return (e.isVector2 ? this.set(1, 0, e.x, 0, 1, e.y, 0, 0, 1) : this.set(1, 0, e, 0, 1, t, 0, 0, 1), this);
      }
      makeRotation(e) {
        let t = Math.cos(e),
          i = Math.sin(e);
        return (this.set(t, -i, 0, i, t, 0, 0, 0, 1), this);
      }
      makeScale(e, t) {
        return (this.set(e, 0, 0, 0, t, 0, 0, 0, 1), this);
      }
      equals(e) {
        let t = this.elements,
          i = e.elements;
        for (let s = 0; s < 9; s++) if (t[s] !== i[s]) return !1;
        return !0;
      }
      fromArray(e, t = 0) {
        for (let i = 0; i < 9; i++) this.elements[i] = e[i + t];
        return this;
      }
      toArray(e = [], t = 0) {
        let i = this.elements;
        return (
          (e[t] = i[0]),
          (e[t + 1] = i[1]),
          (e[t + 2] = i[2]),
          (e[t + 3] = i[3]),
          (e[t + 4] = i[4]),
          (e[t + 5] = i[5]),
          (e[t + 6] = i[6]),
          (e[t + 7] = i[7]),
          (e[t + 8] = i[8]),
          e
        );
      }
      clone() {
        return new this.constructor().fromArray(this.elements);
      }
    },
    va = new Ge();
  function Dc(n) {
    for (let e = n.length - 1; e >= 0; --e) if (n[e] >= 65535) return !0;
    return !1;
  }
  function Ur(n) {
    return document.createElementNS("http://www.w3.org/1999/xhtml", n);
  }
  function Tu() {
    let n = Ur("canvas");
    return ((n.style.display = "block"), n);
  }
  var Hl = {};
  function Ls(n) {
    n in Hl || ((Hl[n] = !0), console.warn(n));
  }
  var Vl = new Ge().set(0.8224621, 0.177538, 0, 0.0331941, 0.9668058, 0, 0.0170827, 0.0723974, 0.9105199),
    zl = new Ge().set(1.2249401, -0.2249404, 0, -0.0420569, 1.0420571, 0, -0.0196376, -0.0786361, 1.0982735),
    Qs = {
      [On]: { transfer: Tr, primaries: Ar, toReference: (n) => n, fromReference: (n) => n },
      [Et]: {
        transfer: st,
        primaries: Ar,
        toReference: (n) => n.convertSRGBToLinear(),
        fromReference: (n) => n.convertLinearToSRGB(),
      },
      [Wr]: {
        transfer: Tr,
        primaries: Er,
        toReference: (n) => n.applyMatrix3(zl),
        fromReference: (n) => n.applyMatrix3(Vl),
      },
      [bo]: {
        transfer: st,
        primaries: Er,
        toReference: (n) => n.convertSRGBToLinear().applyMatrix3(zl),
        fromReference: (n) => n.applyMatrix3(Vl).convertLinearToSRGB(),
      },
    },
    Au = new Set([On, Wr]),
    Ke = {
      enabled: !0,
      _workingColorSpace: On,
      get workingColorSpace() {
        return this._workingColorSpace;
      },
      set workingColorSpace(n) {
        if (!Au.has(n)) throw new Error(`Unsupported working color space, "${n}".`);
        this._workingColorSpace = n;
      },
      convert: function (n, e, t) {
        if (this.enabled === !1 || e === t || !e || !t) return n;
        let i = Qs[e].toReference,
          s = Qs[t].fromReference;
        return s(i(n));
      },
      fromWorkingColorSpace: function (n, e) {
        return this.convert(n, this._workingColorSpace, e);
      },
      toWorkingColorSpace: function (n, e) {
        return this.convert(n, e, this._workingColorSpace);
      },
      getPrimaries: function (n) {
        return Qs[n].primaries;
      },
      getTransfer: function (n) {
        return n === cn ? Tr : Qs[n].transfer;
      },
    };
  function is(n) {
    return n < 0.04045 ? n * 0.0773993808 : Math.pow(n * 0.9478672986 + 0.0521327014, 2.4);
  }
  function _a(n) {
    return n < 0.0031308 ? n * 12.92 : 1.055 * Math.pow(n, 0.41666) - 0.055;
  }
  var Hi,
    Pr = class {
      static getDataURL(e) {
        if (/^data:/i.test(e.src) || typeof HTMLCanvasElement > "u") return e.src;
        let t;
        if (e instanceof HTMLCanvasElement) t = e;
        else {
          (Hi === void 0 && (Hi = Ur("canvas")), (Hi.width = e.width), (Hi.height = e.height));
          let i = Hi.getContext("2d");
          (e instanceof ImageData ? i.putImageData(e, 0, 0) : i.drawImage(e, 0, 0, e.width, e.height), (t = Hi));
        }
        return t.width > 2048 || t.height > 2048
          ? (console.warn("THREE.ImageUtils.getDataURL: Image converted to jpg for performance reasons", e),
            t.toDataURL("image/jpeg", 0.6))
          : t.toDataURL("image/png");
      }
      static sRGBToLinear(e) {
        if (
          (typeof HTMLImageElement < "u" && e instanceof HTMLImageElement) ||
          (typeof HTMLCanvasElement < "u" && e instanceof HTMLCanvasElement) ||
          (typeof ImageBitmap < "u" && e instanceof ImageBitmap)
        ) {
          let t = Ur("canvas");
          ((t.width = e.width), (t.height = e.height));
          let i = t.getContext("2d");
          i.drawImage(e, 0, 0, e.width, e.height);
          let s = i.getImageData(0, 0, e.width, e.height),
            r = s.data;
          for (let o = 0; o < r.length; o++) r[o] = is(r[o] / 255) * 255;
          return (i.putImageData(s, 0, 0), t);
        } else if (e.data) {
          let t = e.data.slice(0);
          for (let i = 0; i < t.length; i++)
            t instanceof Uint8Array || t instanceof Uint8ClampedArray
              ? (t[i] = Math.floor(is(t[i] / 255) * 255))
              : (t[i] = is(t[i]));
          return { data: t, width: e.width, height: e.height };
        } else
          return (
            console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),
            e
          );
      }
    },
    Eu = 0,
    Rr = class {
      constructor(e = null) {
        ((this.isSource = !0),
          Object.defineProperty(this, "id", { value: Eu++ }),
          (this.uuid = ks()),
          (this.data = e),
          (this.version = 0));
      }
      set needsUpdate(e) {
        e === !0 && this.version++;
      }
      toJSON(e) {
        let t = e === void 0 || typeof e == "string";
        if (!t && e.images[this.uuid] !== void 0) return e.images[this.uuid];
        let i = { uuid: this.uuid, url: "" },
          s = this.data;
        if (s !== null) {
          let r;
          if (Array.isArray(s)) {
            r = [];
            for (let o = 0, a = s.length; o < a; o++) s[o].isDataTexture ? r.push(ba(s[o].image)) : r.push(ba(s[o]));
          } else r = ba(s);
          i.url = r;
        }
        return (t || (e.images[this.uuid] = i), i);
      }
    };
  function ba(n) {
    return (typeof HTMLImageElement < "u" && n instanceof HTMLImageElement) ||
      (typeof HTMLCanvasElement < "u" && n instanceof HTMLCanvasElement) ||
      (typeof ImageBitmap < "u" && n instanceof ImageBitmap)
      ? Pr.getDataURL(n)
      : n.data
        ? { data: Array.from(n.data), width: n.width, height: n.height, type: n.data.constructor.name }
        : (console.warn("THREE.Texture: Unable to serialize Texture."), {});
  }
  var wu = 0,
    Kt = class n extends ai {
      constructor(
        e = n.DEFAULT_IMAGE,
        t = n.DEFAULT_MAPPING,
        i = vn,
        s = vn,
        r = Lt,
        o = ri,
        a = _n,
        l = si,
        c = n.DEFAULT_ANISOTROPY,
        h = cn,
      ) {
        (super(),
          (this.isTexture = !0),
          Object.defineProperty(this, "id", { value: wu++ }),
          (this.uuid = ks()),
          (this.name = ""),
          (this.source = new Rr(e)),
          (this.mipmaps = []),
          (this.mapping = t),
          (this.channel = 0),
          (this.wrapS = i),
          (this.wrapT = s),
          (this.magFilter = r),
          (this.minFilter = o),
          (this.anisotropy = c),
          (this.format = a),
          (this.internalFormat = null),
          (this.type = l),
          (this.offset = new Qe(0, 0)),
          (this.repeat = new Qe(1, 1)),
          (this.center = new Qe(0, 0)),
          (this.rotation = 0),
          (this.matrixAutoUpdate = !0),
          (this.matrix = new Ge()),
          (this.generateMipmaps = !0),
          (this.premultiplyAlpha = !1),
          (this.flipY = !0),
          (this.unpackAlignment = 4),
          typeof h == "string"
            ? (this.colorSpace = h)
            : (Ls("THREE.Texture: Property .encoding has been replaced by .colorSpace."),
              (this.colorSpace = h === Si ? Et : cn)),
          (this.userData = {}),
          (this.version = 0),
          (this.onUpdate = null),
          (this.isRenderTargetTexture = !1),
          (this.needsPMREMUpdate = !1));
      }
      get image() {
        return this.source.data;
      }
      set image(e = null) {
        this.source.data = e;
      }
      updateMatrix() {
        this.matrix.setUvTransform(
          this.offset.x,
          this.offset.y,
          this.repeat.x,
          this.repeat.y,
          this.rotation,
          this.center.x,
          this.center.y,
        );
      }
      clone() {
        return new this.constructor().copy(this);
      }
      copy(e) {
        return (
          (this.name = e.name),
          (this.source = e.source),
          (this.mipmaps = e.mipmaps.slice(0)),
          (this.mapping = e.mapping),
          (this.channel = e.channel),
          (this.wrapS = e.wrapS),
          (this.wrapT = e.wrapT),
          (this.magFilter = e.magFilter),
          (this.minFilter = e.minFilter),
          (this.anisotropy = e.anisotropy),
          (this.format = e.format),
          (this.internalFormat = e.internalFormat),
          (this.type = e.type),
          this.offset.copy(e.offset),
          this.repeat.copy(e.repeat),
          this.center.copy(e.center),
          (this.rotation = e.rotation),
          (this.matrixAutoUpdate = e.matrixAutoUpdate),
          this.matrix.copy(e.matrix),
          (this.generateMipmaps = e.generateMipmaps),
          (this.premultiplyAlpha = e.premultiplyAlpha),
          (this.flipY = e.flipY),
          (this.unpackAlignment = e.unpackAlignment),
          (this.colorSpace = e.colorSpace),
          (this.userData = JSON.parse(JSON.stringify(e.userData))),
          (this.needsUpdate = !0),
          this
        );
      }
      toJSON(e) {
        let t = e === void 0 || typeof e == "string";
        if (!t && e.textures[this.uuid] !== void 0) return e.textures[this.uuid];
        let i = {
          metadata: { version: 4.6, type: "Texture", generator: "Texture.toJSON" },
          uuid: this.uuid,
          name: this.name,
          image: this.source.toJSON(e).uuid,
          mapping: this.mapping,
          channel: this.channel,
          repeat: [this.repeat.x, this.repeat.y],
          offset: [this.offset.x, this.offset.y],
          center: [this.center.x, this.center.y],
          rotation: this.rotation,
          wrap: [this.wrapS, this.wrapT],
          format: this.format,
          internalFormat: this.internalFormat,
          type: this.type,
          colorSpace: this.colorSpace,
          minFilter: this.minFilter,
          magFilter: this.magFilter,
          anisotropy: this.anisotropy,
          flipY: this.flipY,
          generateMipmaps: this.generateMipmaps,
          premultiplyAlpha: this.premultiplyAlpha,
          unpackAlignment: this.unpackAlignment,
        };
        return (
          Object.keys(this.userData).length > 0 && (i.userData = this.userData),
          t || (e.textures[this.uuid] = i),
          i
        );
      }
      dispose() {
        this.dispatchEvent({ type: "dispose" });
      }
      transformUv(e) {
        if (this.mapping !== Sc) return e;
        if ((e.applyMatrix3(this.matrix), e.x < 0 || e.x > 1))
          switch (this.wrapS) {
            case Ti:
              e.x = e.x - Math.floor(e.x);
              break;
            case vn:
              e.x = e.x < 0 ? 0 : 1;
              break;
            case Xa:
              Math.abs(Math.floor(e.x) % 2) === 1 ? (e.x = Math.ceil(e.x) - e.x) : (e.x = e.x - Math.floor(e.x));
              break;
          }
        if (e.y < 0 || e.y > 1)
          switch (this.wrapT) {
            case Ti:
              e.y = e.y - Math.floor(e.y);
              break;
            case vn:
              e.y = e.y < 0 ? 0 : 1;
              break;
            case Xa:
              Math.abs(Math.floor(e.y) % 2) === 1 ? (e.y = Math.ceil(e.y) - e.y) : (e.y = e.y - Math.floor(e.y));
              break;
          }
        return (this.flipY && (e.y = 1 - e.y), e);
      }
      set needsUpdate(e) {
        e === !0 && (this.version++, (this.source.needsUpdate = !0));
      }
      get encoding() {
        return (
          Ls("THREE.Texture: Property .encoding has been replaced by .colorSpace."),
          this.colorSpace === Et ? Si : Cc
        );
      }
      set encoding(e) {
        (Ls("THREE.Texture: Property .encoding has been replaced by .colorSpace."),
          (this.colorSpace = e === Si ? Et : cn));
      }
    };
  Kt.DEFAULT_IMAGE = null;
  Kt.DEFAULT_MAPPING = Sc;
  Kt.DEFAULT_ANISOTROPY = 1;
  var wt = class n {
      constructor(e = 0, t = 0, i = 0, s = 1) {
        ((n.prototype.isVector4 = !0), (this.x = e), (this.y = t), (this.z = i), (this.w = s));
      }
      get width() {
        return this.z;
      }
      set width(e) {
        this.z = e;
      }
      get height() {
        return this.w;
      }
      set height(e) {
        this.w = e;
      }
      set(e, t, i, s) {
        return ((this.x = e), (this.y = t), (this.z = i), (this.w = s), this);
      }
      setScalar(e) {
        return ((this.x = e), (this.y = e), (this.z = e), (this.w = e), this);
      }
      setX(e) {
        return ((this.x = e), this);
      }
      setY(e) {
        return ((this.y = e), this);
      }
      setZ(e) {
        return ((this.z = e), this);
      }
      setW(e) {
        return ((this.w = e), this);
      }
      setComponent(e, t) {
        switch (e) {
          case 0:
            this.x = t;
            break;
          case 1:
            this.y = t;
            break;
          case 2:
            this.z = t;
            break;
          case 3:
            this.w = t;
            break;
          default:
            throw new Error("index is out of range: " + e);
        }
        return this;
      }
      getComponent(e) {
        switch (e) {
          case 0:
            return this.x;
          case 1:
            return this.y;
          case 2:
            return this.z;
          case 3:
            return this.w;
          default:
            throw new Error("index is out of range: " + e);
        }
      }
      clone() {
        return new this.constructor(this.x, this.y, this.z, this.w);
      }
      copy(e) {
        return ((this.x = e.x), (this.y = e.y), (this.z = e.z), (this.w = e.w !== void 0 ? e.w : 1), this);
      }
      add(e) {
        return ((this.x += e.x), (this.y += e.y), (this.z += e.z), (this.w += e.w), this);
      }
      addScalar(e) {
        return ((this.x += e), (this.y += e), (this.z += e), (this.w += e), this);
      }
      addVectors(e, t) {
        return ((this.x = e.x + t.x), (this.y = e.y + t.y), (this.z = e.z + t.z), (this.w = e.w + t.w), this);
      }
      addScaledVector(e, t) {
        return ((this.x += e.x * t), (this.y += e.y * t), (this.z += e.z * t), (this.w += e.w * t), this);
      }
      sub(e) {
        return ((this.x -= e.x), (this.y -= e.y), (this.z -= e.z), (this.w -= e.w), this);
      }
      subScalar(e) {
        return ((this.x -= e), (this.y -= e), (this.z -= e), (this.w -= e), this);
      }
      subVectors(e, t) {
        return ((this.x = e.x - t.x), (this.y = e.y - t.y), (this.z = e.z - t.z), (this.w = e.w - t.w), this);
      }
      multiply(e) {
        return ((this.x *= e.x), (this.y *= e.y), (this.z *= e.z), (this.w *= e.w), this);
      }
      multiplyScalar(e) {
        return ((this.x *= e), (this.y *= e), (this.z *= e), (this.w *= e), this);
      }
      applyMatrix4(e) {
        let t = this.x,
          i = this.y,
          s = this.z,
          r = this.w,
          o = e.elements;
        return (
          (this.x = o[0] * t + o[4] * i + o[8] * s + o[12] * r),
          (this.y = o[1] * t + o[5] * i + o[9] * s + o[13] * r),
          (this.z = o[2] * t + o[6] * i + o[10] * s + o[14] * r),
          (this.w = o[3] * t + o[7] * i + o[11] * s + o[15] * r),
          this
        );
      }
      divideScalar(e) {
        return this.multiplyScalar(1 / e);
      }
      setAxisAngleFromQuaternion(e) {
        this.w = 2 * Math.acos(e.w);
        let t = Math.sqrt(1 - e.w * e.w);
        return (
          t < 1e-4
            ? ((this.x = 1), (this.y = 0), (this.z = 0))
            : ((this.x = e.x / t), (this.y = e.y / t), (this.z = e.z / t)),
          this
        );
      }
      setAxisAngleFromRotationMatrix(e) {
        let t,
          i,
          s,
          r,
          l = e.elements,
          c = l[0],
          h = l[4],
          d = l[8],
          u = l[1],
          p = l[5],
          g = l[9],
          v = l[2],
          m = l[6],
          f = l[10];
        if (Math.abs(h - u) < 0.01 && Math.abs(d - v) < 0.01 && Math.abs(g - m) < 0.01) {
          if (Math.abs(h + u) < 0.1 && Math.abs(d + v) < 0.1 && Math.abs(g + m) < 0.1 && Math.abs(c + p + f - 3) < 0.1)
            return (this.set(1, 0, 0, 0), this);
          t = Math.PI;
          let x = (c + 1) / 2,
            _ = (p + 1) / 2,
            M = (f + 1) / 2,
            E = (h + u) / 4,
            S = (d + v) / 4,
            L = (g + m) / 4;
          return (
            x > _ && x > M
              ? x < 0.01
                ? ((i = 0), (s = 0.707106781), (r = 0.707106781))
                : ((i = Math.sqrt(x)), (s = E / i), (r = S / i))
              : _ > M
                ? _ < 0.01
                  ? ((i = 0.707106781), (s = 0), (r = 0.707106781))
                  : ((s = Math.sqrt(_)), (i = E / s), (r = L / s))
                : M < 0.01
                  ? ((i = 0.707106781), (s = 0.707106781), (r = 0))
                  : ((r = Math.sqrt(M)), (i = S / r), (s = L / r)),
            this.set(i, s, r, t),
            this
          );
        }
        let y = Math.sqrt((m - g) * (m - g) + (d - v) * (d - v) + (u - h) * (u - h));
        return (
          Math.abs(y) < 0.001 && (y = 1),
          (this.x = (m - g) / y),
          (this.y = (d - v) / y),
          (this.z = (u - h) / y),
          (this.w = Math.acos((c + p + f - 1) / 2)),
          this
        );
      }
      min(e) {
        return (
          (this.x = Math.min(this.x, e.x)),
          (this.y = Math.min(this.y, e.y)),
          (this.z = Math.min(this.z, e.z)),
          (this.w = Math.min(this.w, e.w)),
          this
        );
      }
      max(e) {
        return (
          (this.x = Math.max(this.x, e.x)),
          (this.y = Math.max(this.y, e.y)),
          (this.z = Math.max(this.z, e.z)),
          (this.w = Math.max(this.w, e.w)),
          this
        );
      }
      clamp(e, t) {
        return (
          (this.x = Math.max(e.x, Math.min(t.x, this.x))),
          (this.y = Math.max(e.y, Math.min(t.y, this.y))),
          (this.z = Math.max(e.z, Math.min(t.z, this.z))),
          (this.w = Math.max(e.w, Math.min(t.w, this.w))),
          this
        );
      }
      clampScalar(e, t) {
        return (
          (this.x = Math.max(e, Math.min(t, this.x))),
          (this.y = Math.max(e, Math.min(t, this.y))),
          (this.z = Math.max(e, Math.min(t, this.z))),
          (this.w = Math.max(e, Math.min(t, this.w))),
          this
        );
      }
      clampLength(e, t) {
        let i = this.length();
        return this.divideScalar(i || 1).multiplyScalar(Math.max(e, Math.min(t, i)));
      }
      floor() {
        return (
          (this.x = Math.floor(this.x)),
          (this.y = Math.floor(this.y)),
          (this.z = Math.floor(this.z)),
          (this.w = Math.floor(this.w)),
          this
        );
      }
      ceil() {
        return (
          (this.x = Math.ceil(this.x)),
          (this.y = Math.ceil(this.y)),
          (this.z = Math.ceil(this.z)),
          (this.w = Math.ceil(this.w)),
          this
        );
      }
      round() {
        return (
          (this.x = Math.round(this.x)),
          (this.y = Math.round(this.y)),
          (this.z = Math.round(this.z)),
          (this.w = Math.round(this.w)),
          this
        );
      }
      roundToZero() {
        return (
          (this.x = Math.trunc(this.x)),
          (this.y = Math.trunc(this.y)),
          (this.z = Math.trunc(this.z)),
          (this.w = Math.trunc(this.w)),
          this
        );
      }
      negate() {
        return ((this.x = -this.x), (this.y = -this.y), (this.z = -this.z), (this.w = -this.w), this);
      }
      dot(e) {
        return this.x * e.x + this.y * e.y + this.z * e.z + this.w * e.w;
      }
      lengthSq() {
        return this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w;
      }
      length() {
        return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z + this.w * this.w);
      }
      manhattanLength() {
        return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z) + Math.abs(this.w);
      }
      normalize() {
        return this.divideScalar(this.length() || 1);
      }
      setLength(e) {
        return this.normalize().multiplyScalar(e);
      }
      lerp(e, t) {
        return (
          (this.x += (e.x - this.x) * t),
          (this.y += (e.y - this.y) * t),
          (this.z += (e.z - this.z) * t),
          (this.w += (e.w - this.w) * t),
          this
        );
      }
      lerpVectors(e, t, i) {
        return (
          (this.x = e.x + (t.x - e.x) * i),
          (this.y = e.y + (t.y - e.y) * i),
          (this.z = e.z + (t.z - e.z) * i),
          (this.w = e.w + (t.w - e.w) * i),
          this
        );
      }
      equals(e) {
        return e.x === this.x && e.y === this.y && e.z === this.z && e.w === this.w;
      }
      fromArray(e, t = 0) {
        return ((this.x = e[t]), (this.y = e[t + 1]), (this.z = e[t + 2]), (this.w = e[t + 3]), this);
      }
      toArray(e = [], t = 0) {
        return ((e[t] = this.x), (e[t + 1] = this.y), (e[t + 2] = this.z), (e[t + 3] = this.w), e);
      }
      fromBufferAttribute(e, t) {
        return ((this.x = e.getX(t)), (this.y = e.getY(t)), (this.z = e.getZ(t)), (this.w = e.getW(t)), this);
      }
      random() {
        return (
          (this.x = Math.random()),
          (this.y = Math.random()),
          (this.z = Math.random()),
          (this.w = Math.random()),
          this
        );
      }
      *[Symbol.iterator]() {
        (yield this.x, yield this.y, yield this.z, yield this.w);
      }
    },
    Ja = class extends ai {
      constructor(e = 1, t = 1, i = {}) {
        (super(),
          (this.isRenderTarget = !0),
          (this.width = e),
          (this.height = t),
          (this.depth = 1),
          (this.scissor = new wt(0, 0, e, t)),
          (this.scissorTest = !1),
          (this.viewport = new wt(0, 0, e, t)));
        let s = { width: e, height: t, depth: 1 };
        (i.encoding !== void 0 &&
          (Ls("THREE.WebGLRenderTarget: option.encoding has been replaced by option.colorSpace."),
          (i.colorSpace = i.encoding === Si ? Et : cn)),
          (i = Object.assign(
            {
              generateMipmaps: !1,
              internalFormat: null,
              minFilter: Lt,
              depthBuffer: !0,
              stencilBuffer: !1,
              depthTexture: null,
              samples: 0,
            },
            i,
          )),
          (this.texture = new Kt(
            s,
            i.mapping,
            i.wrapS,
            i.wrapT,
            i.magFilter,
            i.minFilter,
            i.format,
            i.type,
            i.anisotropy,
            i.colorSpace,
          )),
          (this.texture.isRenderTargetTexture = !0),
          (this.texture.flipY = !1),
          (this.texture.generateMipmaps = i.generateMipmaps),
          (this.texture.internalFormat = i.internalFormat),
          (this.depthBuffer = i.depthBuffer),
          (this.stencilBuffer = i.stencilBuffer),
          (this.depthTexture = i.depthTexture),
          (this.samples = i.samples));
      }
      setSize(e, t, i = 1) {
        ((this.width !== e || this.height !== t || this.depth !== i) &&
          ((this.width = e),
          (this.height = t),
          (this.depth = i),
          (this.texture.image.width = e),
          (this.texture.image.height = t),
          (this.texture.image.depth = i),
          this.dispose()),
          this.viewport.set(0, 0, e, t),
          this.scissor.set(0, 0, e, t));
      }
      clone() {
        return new this.constructor().copy(this);
      }
      copy(e) {
        ((this.width = e.width),
          (this.height = e.height),
          (this.depth = e.depth),
          this.scissor.copy(e.scissor),
          (this.scissorTest = e.scissorTest),
          this.viewport.copy(e.viewport),
          (this.texture = e.texture.clone()),
          (this.texture.isRenderTargetTexture = !0));
        let t = Object.assign({}, e.texture.image);
        return (
          (this.texture.source = new Rr(t)),
          (this.depthBuffer = e.depthBuffer),
          (this.stencilBuffer = e.stencilBuffer),
          e.depthTexture !== null && (this.depthTexture = e.depthTexture.clone()),
          (this.samples = e.samples),
          this
        );
      }
      dispose() {
        this.dispatchEvent({ type: "dispose" });
      }
    },
    en = class extends Ja {
      constructor(e = 1, t = 1, i = {}) {
        (super(e, t, i), (this.isWebGLRenderTarget = !0));
      }
    },
    Cr = class extends Kt {
      constructor(e = null, t = 1, i = 1, s = 1) {
        (super(null),
          (this.isDataArrayTexture = !0),
          (this.image = { data: e, width: t, height: i, depth: s }),
          (this.magFilter = At),
          (this.minFilter = At),
          (this.wrapR = vn),
          (this.generateMipmaps = !1),
          (this.flipY = !1),
          (this.unpackAlignment = 1));
      }
    };
  var Za = class extends Kt {
    constructor(e = null, t = 1, i = 1, s = 1) {
      (super(null),
        (this.isData3DTexture = !0),
        (this.image = { data: e, width: t, height: i, depth: s }),
        (this.magFilter = At),
        (this.minFilter = At),
        (this.wrapR = vn),
        (this.generateMipmaps = !1),
        (this.flipY = !1),
        (this.unpackAlignment = 1));
    }
  };
  var oi = class {
      constructor(e = 0, t = 0, i = 0, s = 1) {
        ((this.isQuaternion = !0), (this._x = e), (this._y = t), (this._z = i), (this._w = s));
      }
      static slerpFlat(e, t, i, s, r, o, a) {
        let l = i[s + 0],
          c = i[s + 1],
          h = i[s + 2],
          d = i[s + 3],
          u = r[o + 0],
          p = r[o + 1],
          g = r[o + 2],
          v = r[o + 3];
        if (a === 0) {
          ((e[t + 0] = l), (e[t + 1] = c), (e[t + 2] = h), (e[t + 3] = d));
          return;
        }
        if (a === 1) {
          ((e[t + 0] = u), (e[t + 1] = p), (e[t + 2] = g), (e[t + 3] = v));
          return;
        }
        if (d !== v || l !== u || c !== p || h !== g) {
          let m = 1 - a,
            f = l * u + c * p + h * g + d * v,
            y = f >= 0 ? 1 : -1,
            x = 1 - f * f;
          if (x > Number.EPSILON) {
            let M = Math.sqrt(x),
              E = Math.atan2(M, f * y);
            ((m = Math.sin(m * E) / M), (a = Math.sin(a * E) / M));
          }
          let _ = a * y;
          if (((l = l * m + u * _), (c = c * m + p * _), (h = h * m + g * _), (d = d * m + v * _), m === 1 - a)) {
            let M = 1 / Math.sqrt(l * l + c * c + h * h + d * d);
            ((l *= M), (c *= M), (h *= M), (d *= M));
          }
        }
        ((e[t] = l), (e[t + 1] = c), (e[t + 2] = h), (e[t + 3] = d));
      }
      static multiplyQuaternionsFlat(e, t, i, s, r, o) {
        let a = i[s],
          l = i[s + 1],
          c = i[s + 2],
          h = i[s + 3],
          d = r[o],
          u = r[o + 1],
          p = r[o + 2],
          g = r[o + 3];
        return (
          (e[t] = a * g + h * d + l * p - c * u),
          (e[t + 1] = l * g + h * u + c * d - a * p),
          (e[t + 2] = c * g + h * p + a * u - l * d),
          (e[t + 3] = h * g - a * d - l * u - c * p),
          e
        );
      }
      get x() {
        return this._x;
      }
      set x(e) {
        ((this._x = e), this._onChangeCallback());
      }
      get y() {
        return this._y;
      }
      set y(e) {
        ((this._y = e), this._onChangeCallback());
      }
      get z() {
        return this._z;
      }
      set z(e) {
        ((this._z = e), this._onChangeCallback());
      }
      get w() {
        return this._w;
      }
      set w(e) {
        ((this._w = e), this._onChangeCallback());
      }
      set(e, t, i, s) {
        return ((this._x = e), (this._y = t), (this._z = i), (this._w = s), this._onChangeCallback(), this);
      }
      clone() {
        return new this.constructor(this._x, this._y, this._z, this._w);
      }
      copy(e) {
        return ((this._x = e.x), (this._y = e.y), (this._z = e.z), (this._w = e.w), this._onChangeCallback(), this);
      }
      setFromEuler(e, t = !0) {
        let i = e._x,
          s = e._y,
          r = e._z,
          o = e._order,
          a = Math.cos,
          l = Math.sin,
          c = a(i / 2),
          h = a(s / 2),
          d = a(r / 2),
          u = l(i / 2),
          p = l(s / 2),
          g = l(r / 2);
        switch (o) {
          case "XYZ":
            ((this._x = u * h * d + c * p * g),
              (this._y = c * p * d - u * h * g),
              (this._z = c * h * g + u * p * d),
              (this._w = c * h * d - u * p * g));
            break;
          case "YXZ":
            ((this._x = u * h * d + c * p * g),
              (this._y = c * p * d - u * h * g),
              (this._z = c * h * g - u * p * d),
              (this._w = c * h * d + u * p * g));
            break;
          case "ZXY":
            ((this._x = u * h * d - c * p * g),
              (this._y = c * p * d + u * h * g),
              (this._z = c * h * g + u * p * d),
              (this._w = c * h * d - u * p * g));
            break;
          case "ZYX":
            ((this._x = u * h * d - c * p * g),
              (this._y = c * p * d + u * h * g),
              (this._z = c * h * g - u * p * d),
              (this._w = c * h * d + u * p * g));
            break;
          case "YZX":
            ((this._x = u * h * d + c * p * g),
              (this._y = c * p * d + u * h * g),
              (this._z = c * h * g - u * p * d),
              (this._w = c * h * d - u * p * g));
            break;
          case "XZY":
            ((this._x = u * h * d - c * p * g),
              (this._y = c * p * d - u * h * g),
              (this._z = c * h * g + u * p * d),
              (this._w = c * h * d + u * p * g));
            break;
          default:
            console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: " + o);
        }
        return (t === !0 && this._onChangeCallback(), this);
      }
      setFromAxisAngle(e, t) {
        let i = t / 2,
          s = Math.sin(i);
        return (
          (this._x = e.x * s),
          (this._y = e.y * s),
          (this._z = e.z * s),
          (this._w = Math.cos(i)),
          this._onChangeCallback(),
          this
        );
      }
      setFromRotationMatrix(e) {
        let t = e.elements,
          i = t[0],
          s = t[4],
          r = t[8],
          o = t[1],
          a = t[5],
          l = t[9],
          c = t[2],
          h = t[6],
          d = t[10],
          u = i + a + d;
        if (u > 0) {
          let p = 0.5 / Math.sqrt(u + 1);
          ((this._w = 0.25 / p), (this._x = (h - l) * p), (this._y = (r - c) * p), (this._z = (o - s) * p));
        } else if (i > a && i > d) {
          let p = 2 * Math.sqrt(1 + i - a - d);
          ((this._w = (h - l) / p), (this._x = 0.25 * p), (this._y = (s + o) / p), (this._z = (r + c) / p));
        } else if (a > d) {
          let p = 2 * Math.sqrt(1 + a - i - d);
          ((this._w = (r - c) / p), (this._x = (s + o) / p), (this._y = 0.25 * p), (this._z = (l + h) / p));
        } else {
          let p = 2 * Math.sqrt(1 + d - i - a);
          ((this._w = (o - s) / p), (this._x = (r + c) / p), (this._y = (l + h) / p), (this._z = 0.25 * p));
        }
        return (this._onChangeCallback(), this);
      }
      setFromUnitVectors(e, t) {
        let i = e.dot(t) + 1;
        return (
          i < Number.EPSILON
            ? ((i = 0),
              Math.abs(e.x) > Math.abs(e.z)
                ? ((this._x = -e.y), (this._y = e.x), (this._z = 0), (this._w = i))
                : ((this._x = 0), (this._y = -e.z), (this._z = e.y), (this._w = i)))
            : ((this._x = e.y * t.z - e.z * t.y),
              (this._y = e.z * t.x - e.x * t.z),
              (this._z = e.x * t.y - e.y * t.x),
              (this._w = i)),
          this.normalize()
        );
      }
      angleTo(e) {
        return 2 * Math.acos(Math.abs(Yt(this.dot(e), -1, 1)));
      }
      rotateTowards(e, t) {
        let i = this.angleTo(e);
        if (i === 0) return this;
        let s = Math.min(1, t / i);
        return (this.slerp(e, s), this);
      }
      identity() {
        return this.set(0, 0, 0, 1);
      }
      invert() {
        return this.conjugate();
      }
      conjugate() {
        return ((this._x *= -1), (this._y *= -1), (this._z *= -1), this._onChangeCallback(), this);
      }
      dot(e) {
        return this._x * e._x + this._y * e._y + this._z * e._z + this._w * e._w;
      }
      lengthSq() {
        return this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w;
      }
      length() {
        return Math.sqrt(this._x * this._x + this._y * this._y + this._z * this._z + this._w * this._w);
      }
      normalize() {
        let e = this.length();
        return (
          e === 0
            ? ((this._x = 0), (this._y = 0), (this._z = 0), (this._w = 1))
            : ((e = 1 / e),
              (this._x = this._x * e),
              (this._y = this._y * e),
              (this._z = this._z * e),
              (this._w = this._w * e)),
          this._onChangeCallback(),
          this
        );
      }
      multiply(e) {
        return this.multiplyQuaternions(this, e);
      }
      premultiply(e) {
        return this.multiplyQuaternions(e, this);
      }
      multiplyQuaternions(e, t) {
        let i = e._x,
          s = e._y,
          r = e._z,
          o = e._w,
          a = t._x,
          l = t._y,
          c = t._z,
          h = t._w;
        return (
          (this._x = i * h + o * a + s * c - r * l),
          (this._y = s * h + o * l + r * a - i * c),
          (this._z = r * h + o * c + i * l - s * a),
          (this._w = o * h - i * a - s * l - r * c),
          this._onChangeCallback(),
          this
        );
      }
      slerp(e, t) {
        if (t === 0) return this;
        if (t === 1) return this.copy(e);
        let i = this._x,
          s = this._y,
          r = this._z,
          o = this._w,
          a = o * e._w + i * e._x + s * e._y + r * e._z;
        if (
          (a < 0
            ? ((this._w = -e._w), (this._x = -e._x), (this._y = -e._y), (this._z = -e._z), (a = -a))
            : this.copy(e),
          a >= 1)
        )
          return ((this._w = o), (this._x = i), (this._y = s), (this._z = r), this);
        let l = 1 - a * a;
        if (l <= Number.EPSILON) {
          let p = 1 - t;
          return (
            (this._w = p * o + t * this._w),
            (this._x = p * i + t * this._x),
            (this._y = p * s + t * this._y),
            (this._z = p * r + t * this._z),
            this.normalize(),
            this
          );
        }
        let c = Math.sqrt(l),
          h = Math.atan2(c, a),
          d = Math.sin((1 - t) * h) / c,
          u = Math.sin(t * h) / c;
        return (
          (this._w = o * d + this._w * u),
          (this._x = i * d + this._x * u),
          (this._y = s * d + this._y * u),
          (this._z = r * d + this._z * u),
          this._onChangeCallback(),
          this
        );
      }
      slerpQuaternions(e, t, i) {
        return this.copy(e).slerp(t, i);
      }
      random() {
        let e = Math.random(),
          t = Math.sqrt(1 - e),
          i = Math.sqrt(e),
          s = 2 * Math.PI * Math.random(),
          r = 2 * Math.PI * Math.random();
        return this.set(t * Math.cos(s), i * Math.sin(r), i * Math.cos(r), t * Math.sin(s));
      }
      equals(e) {
        return e._x === this._x && e._y === this._y && e._z === this._z && e._w === this._w;
      }
      fromArray(e, t = 0) {
        return (
          (this._x = e[t]),
          (this._y = e[t + 1]),
          (this._z = e[t + 2]),
          (this._w = e[t + 3]),
          this._onChangeCallback(),
          this
        );
      }
      toArray(e = [], t = 0) {
        return ((e[t] = this._x), (e[t + 1] = this._y), (e[t + 2] = this._z), (e[t + 3] = this._w), e);
      }
      fromBufferAttribute(e, t) {
        return (
          (this._x = e.getX(t)),
          (this._y = e.getY(t)),
          (this._z = e.getZ(t)),
          (this._w = e.getW(t)),
          this._onChangeCallback(),
          this
        );
      }
      toJSON() {
        return this.toArray();
      }
      _onChange(e) {
        return ((this._onChangeCallback = e), this);
      }
      _onChangeCallback() {}
      *[Symbol.iterator]() {
        (yield this._x, yield this._y, yield this._z, yield this._w);
      }
    },
    z = class n {
      constructor(e = 0, t = 0, i = 0) {
        ((n.prototype.isVector3 = !0), (this.x = e), (this.y = t), (this.z = i));
      }
      set(e, t, i) {
        return (i === void 0 && (i = this.z), (this.x = e), (this.y = t), (this.z = i), this);
      }
      setScalar(e) {
        return ((this.x = e), (this.y = e), (this.z = e), this);
      }
      setX(e) {
        return ((this.x = e), this);
      }
      setY(e) {
        return ((this.y = e), this);
      }
      setZ(e) {
        return ((this.z = e), this);
      }
      setComponent(e, t) {
        switch (e) {
          case 0:
            this.x = t;
            break;
          case 1:
            this.y = t;
            break;
          case 2:
            this.z = t;
            break;
          default:
            throw new Error("index is out of range: " + e);
        }
        return this;
      }
      getComponent(e) {
        switch (e) {
          case 0:
            return this.x;
          case 1:
            return this.y;
          case 2:
            return this.z;
          default:
            throw new Error("index is out of range: " + e);
        }
      }
      clone() {
        return new this.constructor(this.x, this.y, this.z);
      }
      copy(e) {
        return ((this.x = e.x), (this.y = e.y), (this.z = e.z), this);
      }
      add(e) {
        return ((this.x += e.x), (this.y += e.y), (this.z += e.z), this);
      }
      addScalar(e) {
        return ((this.x += e), (this.y += e), (this.z += e), this);
      }
      addVectors(e, t) {
        return ((this.x = e.x + t.x), (this.y = e.y + t.y), (this.z = e.z + t.z), this);
      }
      addScaledVector(e, t) {
        return ((this.x += e.x * t), (this.y += e.y * t), (this.z += e.z * t), this);
      }
      sub(e) {
        return ((this.x -= e.x), (this.y -= e.y), (this.z -= e.z), this);
      }
      subScalar(e) {
        return ((this.x -= e), (this.y -= e), (this.z -= e), this);
      }
      subVectors(e, t) {
        return ((this.x = e.x - t.x), (this.y = e.y - t.y), (this.z = e.z - t.z), this);
      }
      multiply(e) {
        return ((this.x *= e.x), (this.y *= e.y), (this.z *= e.z), this);
      }
      multiplyScalar(e) {
        return ((this.x *= e), (this.y *= e), (this.z *= e), this);
      }
      multiplyVectors(e, t) {
        return ((this.x = e.x * t.x), (this.y = e.y * t.y), (this.z = e.z * t.z), this);
      }
      applyEuler(e) {
        return this.applyQuaternion(Ol.setFromEuler(e));
      }
      applyAxisAngle(e, t) {
        return this.applyQuaternion(Ol.setFromAxisAngle(e, t));
      }
      applyMatrix3(e) {
        let t = this.x,
          i = this.y,
          s = this.z,
          r = e.elements;
        return (
          (this.x = r[0] * t + r[3] * i + r[6] * s),
          (this.y = r[1] * t + r[4] * i + r[7] * s),
          (this.z = r[2] * t + r[5] * i + r[8] * s),
          this
        );
      }
      applyNormalMatrix(e) {
        return this.applyMatrix3(e).normalize();
      }
      applyMatrix4(e) {
        let t = this.x,
          i = this.y,
          s = this.z,
          r = e.elements,
          o = 1 / (r[3] * t + r[7] * i + r[11] * s + r[15]);
        return (
          (this.x = (r[0] * t + r[4] * i + r[8] * s + r[12]) * o),
          (this.y = (r[1] * t + r[5] * i + r[9] * s + r[13]) * o),
          (this.z = (r[2] * t + r[6] * i + r[10] * s + r[14]) * o),
          this
        );
      }
      applyQuaternion(e) {
        let t = this.x,
          i = this.y,
          s = this.z,
          r = e.x,
          o = e.y,
          a = e.z,
          l = e.w,
          c = 2 * (o * s - a * i),
          h = 2 * (a * t - r * s),
          d = 2 * (r * i - o * t);
        return (
          (this.x = t + l * c + o * d - a * h),
          (this.y = i + l * h + a * c - r * d),
          (this.z = s + l * d + r * h - o * c),
          this
        );
      }
      project(e) {
        return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix);
      }
      unproject(e) {
        return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld);
      }
      transformDirection(e) {
        let t = this.x,
          i = this.y,
          s = this.z,
          r = e.elements;
        return (
          (this.x = r[0] * t + r[4] * i + r[8] * s),
          (this.y = r[1] * t + r[5] * i + r[9] * s),
          (this.z = r[2] * t + r[6] * i + r[10] * s),
          this.normalize()
        );
      }
      divide(e) {
        return ((this.x /= e.x), (this.y /= e.y), (this.z /= e.z), this);
      }
      divideScalar(e) {
        return this.multiplyScalar(1 / e);
      }
      min(e) {
        return (
          (this.x = Math.min(this.x, e.x)),
          (this.y = Math.min(this.y, e.y)),
          (this.z = Math.min(this.z, e.z)),
          this
        );
      }
      max(e) {
        return (
          (this.x = Math.max(this.x, e.x)),
          (this.y = Math.max(this.y, e.y)),
          (this.z = Math.max(this.z, e.z)),
          this
        );
      }
      clamp(e, t) {
        return (
          (this.x = Math.max(e.x, Math.min(t.x, this.x))),
          (this.y = Math.max(e.y, Math.min(t.y, this.y))),
          (this.z = Math.max(e.z, Math.min(t.z, this.z))),
          this
        );
      }
      clampScalar(e, t) {
        return (
          (this.x = Math.max(e, Math.min(t, this.x))),
          (this.y = Math.max(e, Math.min(t, this.y))),
          (this.z = Math.max(e, Math.min(t, this.z))),
          this
        );
      }
      clampLength(e, t) {
        let i = this.length();
        return this.divideScalar(i || 1).multiplyScalar(Math.max(e, Math.min(t, i)));
      }
      floor() {
        return ((this.x = Math.floor(this.x)), (this.y = Math.floor(this.y)), (this.z = Math.floor(this.z)), this);
      }
      ceil() {
        return ((this.x = Math.ceil(this.x)), (this.y = Math.ceil(this.y)), (this.z = Math.ceil(this.z)), this);
      }
      round() {
        return ((this.x = Math.round(this.x)), (this.y = Math.round(this.y)), (this.z = Math.round(this.z)), this);
      }
      roundToZero() {
        return ((this.x = Math.trunc(this.x)), (this.y = Math.trunc(this.y)), (this.z = Math.trunc(this.z)), this);
      }
      negate() {
        return ((this.x = -this.x), (this.y = -this.y), (this.z = -this.z), this);
      }
      dot(e) {
        return this.x * e.x + this.y * e.y + this.z * e.z;
      }
      lengthSq() {
        return this.x * this.x + this.y * this.y + this.z * this.z;
      }
      length() {
        return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z);
      }
      manhattanLength() {
        return Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.z);
      }
      normalize() {
        return this.divideScalar(this.length() || 1);
      }
      setLength(e) {
        return this.normalize().multiplyScalar(e);
      }
      lerp(e, t) {
        return ((this.x += (e.x - this.x) * t), (this.y += (e.y - this.y) * t), (this.z += (e.z - this.z) * t), this);
      }
      lerpVectors(e, t, i) {
        return (
          (this.x = e.x + (t.x - e.x) * i),
          (this.y = e.y + (t.y - e.y) * i),
          (this.z = e.z + (t.z - e.z) * i),
          this
        );
      }
      cross(e) {
        return this.crossVectors(this, e);
      }
      crossVectors(e, t) {
        let i = e.x,
          s = e.y,
          r = e.z,
          o = t.x,
          a = t.y,
          l = t.z;
        return ((this.x = s * l - r * a), (this.y = r * o - i * l), (this.z = i * a - s * o), this);
      }
      projectOnVector(e) {
        let t = e.lengthSq();
        if (t === 0) return this.set(0, 0, 0);
        let i = e.dot(this) / t;
        return this.copy(e).multiplyScalar(i);
      }
      projectOnPlane(e) {
        return (Ma.copy(this).projectOnVector(e), this.sub(Ma));
      }
      reflect(e) {
        return this.sub(Ma.copy(e).multiplyScalar(2 * this.dot(e)));
      }
      angleTo(e) {
        let t = Math.sqrt(this.lengthSq() * e.lengthSq());
        if (t === 0) return Math.PI / 2;
        let i = this.dot(e) / t;
        return Math.acos(Yt(i, -1, 1));
      }
      distanceTo(e) {
        return Math.sqrt(this.distanceToSquared(e));
      }
      distanceToSquared(e) {
        let t = this.x - e.x,
          i = this.y - e.y,
          s = this.z - e.z;
        return t * t + i * i + s * s;
      }
      manhattanDistanceTo(e) {
        return Math.abs(this.x - e.x) + Math.abs(this.y - e.y) + Math.abs(this.z - e.z);
      }
      setFromSpherical(e) {
        return this.setFromSphericalCoords(e.radius, e.phi, e.theta);
      }
      setFromSphericalCoords(e, t, i) {
        let s = Math.sin(t) * e;
        return ((this.x = s * Math.sin(i)), (this.y = Math.cos(t) * e), (this.z = s * Math.cos(i)), this);
      }
      setFromCylindrical(e) {
        return this.setFromCylindricalCoords(e.radius, e.theta, e.y);
      }
      setFromCylindricalCoords(e, t, i) {
        return ((this.x = e * Math.sin(t)), (this.y = i), (this.z = e * Math.cos(t)), this);
      }
      setFromMatrixPosition(e) {
        let t = e.elements;
        return ((this.x = t[12]), (this.y = t[13]), (this.z = t[14]), this);
      }
      setFromMatrixScale(e) {
        let t = this.setFromMatrixColumn(e, 0).length(),
          i = this.setFromMatrixColumn(e, 1).length(),
          s = this.setFromMatrixColumn(e, 2).length();
        return ((this.x = t), (this.y = i), (this.z = s), this);
      }
      setFromMatrixColumn(e, t) {
        return this.fromArray(e.elements, t * 4);
      }
      setFromMatrix3Column(e, t) {
        return this.fromArray(e.elements, t * 3);
      }
      setFromEuler(e) {
        return ((this.x = e._x), (this.y = e._y), (this.z = e._z), this);
      }
      setFromColor(e) {
        return ((this.x = e.r), (this.y = e.g), (this.z = e.b), this);
      }
      equals(e) {
        return e.x === this.x && e.y === this.y && e.z === this.z;
      }
      fromArray(e, t = 0) {
        return ((this.x = e[t]), (this.y = e[t + 1]), (this.z = e[t + 2]), this);
      }
      toArray(e = [], t = 0) {
        return ((e[t] = this.x), (e[t + 1] = this.y), (e[t + 2] = this.z), e);
      }
      fromBufferAttribute(e, t) {
        return ((this.x = e.getX(t)), (this.y = e.getY(t)), (this.z = e.getZ(t)), this);
      }
      random() {
        return ((this.x = Math.random()), (this.y = Math.random()), (this.z = Math.random()), this);
      }
      randomDirection() {
        let e = (Math.random() - 0.5) * 2,
          t = Math.random() * Math.PI * 2,
          i = Math.sqrt(1 - e ** 2);
        return ((this.x = i * Math.cos(t)), (this.y = i * Math.sin(t)), (this.z = e), this);
      }
      *[Symbol.iterator]() {
        (yield this.x, yield this.y, yield this.z);
      }
    },
    Ma = new z(),
    Ol = new oi(),
    Ai = class {
      constructor(e = new z(1 / 0, 1 / 0, 1 / 0), t = new z(-1 / 0, -1 / 0, -1 / 0)) {
        ((this.isBox3 = !0), (this.min = e), (this.max = t));
      }
      set(e, t) {
        return (this.min.copy(e), this.max.copy(t), this);
      }
      setFromArray(e) {
        this.makeEmpty();
        for (let t = 0, i = e.length; t < i; t += 3) this.expandByPoint(mn.fromArray(e, t));
        return this;
      }
      setFromBufferAttribute(e) {
        this.makeEmpty();
        for (let t = 0, i = e.count; t < i; t++) this.expandByPoint(mn.fromBufferAttribute(e, t));
        return this;
      }
      setFromPoints(e) {
        this.makeEmpty();
        for (let t = 0, i = e.length; t < i; t++) this.expandByPoint(e[t]);
        return this;
      }
      setFromCenterAndSize(e, t) {
        let i = mn.copy(t).multiplyScalar(0.5);
        return (this.min.copy(e).sub(i), this.max.copy(e).add(i), this);
      }
      setFromObject(e, t = !1) {
        return (this.makeEmpty(), this.expandByObject(e, t));
      }
      clone() {
        return new this.constructor().copy(this);
      }
      copy(e) {
        return (this.min.copy(e.min), this.max.copy(e.max), this);
      }
      makeEmpty() {
        return ((this.min.x = this.min.y = this.min.z = 1 / 0), (this.max.x = this.max.y = this.max.z = -1 / 0), this);
      }
      isEmpty() {
        return this.max.x < this.min.x || this.max.y < this.min.y || this.max.z < this.min.z;
      }
      getCenter(e) {
        return this.isEmpty() ? e.set(0, 0, 0) : e.addVectors(this.min, this.max).multiplyScalar(0.5);
      }
      getSize(e) {
        return this.isEmpty() ? e.set(0, 0, 0) : e.subVectors(this.max, this.min);
      }
      expandByPoint(e) {
        return (this.min.min(e), this.max.max(e), this);
      }
      expandByVector(e) {
        return (this.min.sub(e), this.max.add(e), this);
      }
      expandByScalar(e) {
        return (this.min.addScalar(-e), this.max.addScalar(e), this);
      }
      expandByObject(e, t = !1) {
        e.updateWorldMatrix(!1, !1);
        let i = e.geometry;
        if (i !== void 0) {
          let r = i.getAttribute("position");
          if (t === !0 && r !== void 0 && e.isInstancedMesh !== !0)
            for (let o = 0, a = r.count; o < a; o++)
              (e.isMesh === !0 ? e.getVertexPosition(o, mn) : mn.fromBufferAttribute(r, o),
                mn.applyMatrix4(e.matrixWorld),
                this.expandByPoint(mn));
          else
            (e.boundingBox !== void 0
              ? (e.boundingBox === null && e.computeBoundingBox(), Ks.copy(e.boundingBox))
              : (i.boundingBox === null && i.computeBoundingBox(), Ks.copy(i.boundingBox)),
              Ks.applyMatrix4(e.matrixWorld),
              this.union(Ks));
        }
        let s = e.children;
        for (let r = 0, o = s.length; r < o; r++) this.expandByObject(s[r], t);
        return this;
      }
      containsPoint(e) {
        return !(
          e.x < this.min.x ||
          e.x > this.max.x ||
          e.y < this.min.y ||
          e.y > this.max.y ||
          e.z < this.min.z ||
          e.z > this.max.z
        );
      }
      containsBox(e) {
        return (
          this.min.x <= e.min.x &&
          e.max.x <= this.max.x &&
          this.min.y <= e.min.y &&
          e.max.y <= this.max.y &&
          this.min.z <= e.min.z &&
          e.max.z <= this.max.z
        );
      }
      getParameter(e, t) {
        return t.set(
          (e.x - this.min.x) / (this.max.x - this.min.x),
          (e.y - this.min.y) / (this.max.y - this.min.y),
          (e.z - this.min.z) / (this.max.z - this.min.z),
        );
      }
      intersectsBox(e) {
        return !(
          e.max.x < this.min.x ||
          e.min.x > this.max.x ||
          e.max.y < this.min.y ||
          e.min.y > this.max.y ||
          e.max.z < this.min.z ||
          e.min.z > this.max.z
        );
      }
      intersectsSphere(e) {
        return (this.clampPoint(e.center, mn), mn.distanceToSquared(e.center) <= e.radius * e.radius);
      }
      intersectsPlane(e) {
        let t, i;
        return (
          e.normal.x > 0
            ? ((t = e.normal.x * this.min.x), (i = e.normal.x * this.max.x))
            : ((t = e.normal.x * this.max.x), (i = e.normal.x * this.min.x)),
          e.normal.y > 0
            ? ((t += e.normal.y * this.min.y), (i += e.normal.y * this.max.y))
            : ((t += e.normal.y * this.max.y), (i += e.normal.y * this.min.y)),
          e.normal.z > 0
            ? ((t += e.normal.z * this.min.z), (i += e.normal.z * this.max.z))
            : ((t += e.normal.z * this.max.z), (i += e.normal.z * this.min.z)),
          t <= -e.constant && i >= -e.constant
        );
      }
      intersectsTriangle(e) {
        if (this.isEmpty()) return !1;
        (this.getCenter(Us),
          er.subVectors(this.max, Us),
          Vi.subVectors(e.a, Us),
          zi.subVectors(e.b, Us),
          Oi.subVectors(e.c, Us),
          Zn.subVectors(zi, Vi),
          qn.subVectors(Oi, zi),
          pi.subVectors(Vi, Oi));
        let t = [
          0,
          -Zn.z,
          Zn.y,
          0,
          -qn.z,
          qn.y,
          0,
          -pi.z,
          pi.y,
          Zn.z,
          0,
          -Zn.x,
          qn.z,
          0,
          -qn.x,
          pi.z,
          0,
          -pi.x,
          -Zn.y,
          Zn.x,
          0,
          -qn.y,
          qn.x,
          0,
          -pi.y,
          pi.x,
          0,
        ];
        return !ya(t, Vi, zi, Oi, er) || ((t = [1, 0, 0, 0, 1, 0, 0, 0, 1]), !ya(t, Vi, zi, Oi, er))
          ? !1
          : (tr.crossVectors(Zn, qn), (t = [tr.x, tr.y, tr.z]), ya(t, Vi, zi, Oi, er));
      }
      clampPoint(e, t) {
        return t.copy(e).clamp(this.min, this.max);
      }
      distanceToPoint(e) {
        return this.clampPoint(e, mn).distanceTo(e);
      }
      getBoundingSphere(e) {
        return (
          this.isEmpty() ? e.makeEmpty() : (this.getCenter(e.center), (e.radius = this.getSize(mn).length() * 0.5)),
          e
        );
      }
      intersect(e) {
        return (this.min.max(e.min), this.max.min(e.max), this.isEmpty() && this.makeEmpty(), this);
      }
      union(e) {
        return (this.min.min(e.min), this.max.max(e.max), this);
      }
      applyMatrix4(e) {
        return this.isEmpty()
          ? this
          : (Dn[0].set(this.min.x, this.min.y, this.min.z).applyMatrix4(e),
            Dn[1].set(this.min.x, this.min.y, this.max.z).applyMatrix4(e),
            Dn[2].set(this.min.x, this.max.y, this.min.z).applyMatrix4(e),
            Dn[3].set(this.min.x, this.max.y, this.max.z).applyMatrix4(e),
            Dn[4].set(this.max.x, this.min.y, this.min.z).applyMatrix4(e),
            Dn[5].set(this.max.x, this.min.y, this.max.z).applyMatrix4(e),
            Dn[6].set(this.max.x, this.max.y, this.min.z).applyMatrix4(e),
            Dn[7].set(this.max.x, this.max.y, this.max.z).applyMatrix4(e),
            this.setFromPoints(Dn),
            this);
      }
      translate(e) {
        return (this.min.add(e), this.max.add(e), this);
      }
      equals(e) {
        return e.min.equals(this.min) && e.max.equals(this.max);
      }
    },
    Dn = [new z(), new z(), new z(), new z(), new z(), new z(), new z(), new z()],
    mn = new z(),
    Ks = new Ai(),
    Vi = new z(),
    zi = new z(),
    Oi = new z(),
    Zn = new z(),
    qn = new z(),
    pi = new z(),
    Us = new z(),
    er = new z(),
    tr = new z(),
    mi = new z();
  function ya(n, e, t, i, s) {
    for (let r = 0, o = n.length - 3; r <= o; r += 3) {
      mi.fromArray(n, r);
      let a = s.x * Math.abs(mi.x) + s.y * Math.abs(mi.y) + s.z * Math.abs(mi.z),
        l = e.dot(mi),
        c = t.dot(mi),
        h = i.dot(mi);
      if (Math.max(-Math.max(l, c, h), Math.min(l, c, h)) > a) return !1;
    }
    return !0;
  }
  var Uu = new Ai(),
    Ps = new z(),
    Sa = new z(),
    Bs = class {
      constructor(e = new z(), t = -1) {
        ((this.isSphere = !0), (this.center = e), (this.radius = t));
      }
      set(e, t) {
        return (this.center.copy(e), (this.radius = t), this);
      }
      setFromPoints(e, t) {
        let i = this.center;
        t !== void 0 ? i.copy(t) : Uu.setFromPoints(e).getCenter(i);
        let s = 0;
        for (let r = 0, o = e.length; r < o; r++) s = Math.max(s, i.distanceToSquared(e[r]));
        return ((this.radius = Math.sqrt(s)), this);
      }
      copy(e) {
        return (this.center.copy(e.center), (this.radius = e.radius), this);
      }
      isEmpty() {
        return this.radius < 0;
      }
      makeEmpty() {
        return (this.center.set(0, 0, 0), (this.radius = -1), this);
      }
      containsPoint(e) {
        return e.distanceToSquared(this.center) <= this.radius * this.radius;
      }
      distanceToPoint(e) {
        return e.distanceTo(this.center) - this.radius;
      }
      intersectsSphere(e) {
        let t = this.radius + e.radius;
        return e.center.distanceToSquared(this.center) <= t * t;
      }
      intersectsBox(e) {
        return e.intersectsSphere(this);
      }
      intersectsPlane(e) {
        return Math.abs(e.distanceToPoint(this.center)) <= this.radius;
      }
      clampPoint(e, t) {
        let i = this.center.distanceToSquared(e);
        return (
          t.copy(e),
          i > this.radius * this.radius &&
            (t.sub(this.center).normalize(), t.multiplyScalar(this.radius).add(this.center)),
          t
        );
      }
      getBoundingBox(e) {
        return this.isEmpty()
          ? (e.makeEmpty(), e)
          : (e.set(this.center, this.center), e.expandByScalar(this.radius), e);
      }
      applyMatrix4(e) {
        return (this.center.applyMatrix4(e), (this.radius = this.radius * e.getMaxScaleOnAxis()), this);
      }
      translate(e) {
        return (this.center.add(e), this);
      }
      expandByPoint(e) {
        if (this.isEmpty()) return (this.center.copy(e), (this.radius = 0), this);
        Ps.subVectors(e, this.center);
        let t = Ps.lengthSq();
        if (t > this.radius * this.radius) {
          let i = Math.sqrt(t),
            s = (i - this.radius) * 0.5;
          (this.center.addScaledVector(Ps, s / i), (this.radius += s));
        }
        return this;
      }
      union(e) {
        return e.isEmpty()
          ? this
          : this.isEmpty()
            ? (this.copy(e), this)
            : (this.center.equals(e.center) === !0
                ? (this.radius = Math.max(this.radius, e.radius))
                : (Sa.subVectors(e.center, this.center).setLength(e.radius),
                  this.expandByPoint(Ps.copy(e.center).add(Sa)),
                  this.expandByPoint(Ps.copy(e.center).sub(Sa))),
              this);
      }
      equals(e) {
        return e.center.equals(this.center) && e.radius === this.radius;
      }
      clone() {
        return new this.constructor().copy(this);
      }
    },
    In = new z(),
    Ta = new z(),
    nr = new z(),
    jn = new z(),
    Aa = new z(),
    ir = new z(),
    Ea = new z(),
    qa = class {
      constructor(e = new z(), t = new z(0, 0, -1)) {
        ((this.origin = e), (this.direction = t));
      }
      set(e, t) {
        return (this.origin.copy(e), this.direction.copy(t), this);
      }
      copy(e) {
        return (this.origin.copy(e.origin), this.direction.copy(e.direction), this);
      }
      at(e, t) {
        return t.copy(this.origin).addScaledVector(this.direction, e);
      }
      lookAt(e) {
        return (this.direction.copy(e).sub(this.origin).normalize(), this);
      }
      recast(e) {
        return (this.origin.copy(this.at(e, In)), this);
      }
      closestPointToPoint(e, t) {
        t.subVectors(e, this.origin);
        let i = t.dot(this.direction);
        return i < 0 ? t.copy(this.origin) : t.copy(this.origin).addScaledVector(this.direction, i);
      }
      distanceToPoint(e) {
        return Math.sqrt(this.distanceSqToPoint(e));
      }
      distanceSqToPoint(e) {
        let t = In.subVectors(e, this.origin).dot(this.direction);
        return t < 0
          ? this.origin.distanceToSquared(e)
          : (In.copy(this.origin).addScaledVector(this.direction, t), In.distanceToSquared(e));
      }
      distanceSqToSegment(e, t, i, s) {
        (Ta.copy(e).add(t).multiplyScalar(0.5), nr.copy(t).sub(e).normalize(), jn.copy(this.origin).sub(Ta));
        let r = e.distanceTo(t) * 0.5,
          o = -this.direction.dot(nr),
          a = jn.dot(this.direction),
          l = -jn.dot(nr),
          c = jn.lengthSq(),
          h = Math.abs(1 - o * o),
          d,
          u,
          p,
          g;
        if (h > 0)
          if (((d = o * l - a), (u = o * a - l), (g = r * h), d >= 0))
            if (u >= -g)
              if (u <= g) {
                let v = 1 / h;
                ((d *= v), (u *= v), (p = d * (d + o * u + 2 * a) + u * (o * d + u + 2 * l) + c));
              } else ((u = r), (d = Math.max(0, -(o * u + a))), (p = -d * d + u * (u + 2 * l) + c));
            else ((u = -r), (d = Math.max(0, -(o * u + a))), (p = -d * d + u * (u + 2 * l) + c));
          else
            u <= -g
              ? ((d = Math.max(0, -(-o * r + a))),
                (u = d > 0 ? -r : Math.min(Math.max(-r, -l), r)),
                (p = -d * d + u * (u + 2 * l) + c))
              : u <= g
                ? ((d = 0), (u = Math.min(Math.max(-r, -l), r)), (p = u * (u + 2 * l) + c))
                : ((d = Math.max(0, -(o * r + a))),
                  (u = d > 0 ? r : Math.min(Math.max(-r, -l), r)),
                  (p = -d * d + u * (u + 2 * l) + c));
        else ((u = o > 0 ? -r : r), (d = Math.max(0, -(o * u + a))), (p = -d * d + u * (u + 2 * l) + c));
        return (i && i.copy(this.origin).addScaledVector(this.direction, d), s && s.copy(Ta).addScaledVector(nr, u), p);
      }
      intersectSphere(e, t) {
        In.subVectors(e.center, this.origin);
        let i = In.dot(this.direction),
          s = In.dot(In) - i * i,
          r = e.radius * e.radius;
        if (s > r) return null;
        let o = Math.sqrt(r - s),
          a = i - o,
          l = i + o;
        return l < 0 ? null : a < 0 ? this.at(l, t) : this.at(a, t);
      }
      intersectsSphere(e) {
        return this.distanceSqToPoint(e.center) <= e.radius * e.radius;
      }
      distanceToPlane(e) {
        let t = e.normal.dot(this.direction);
        if (t === 0) return e.distanceToPoint(this.origin) === 0 ? 0 : null;
        let i = -(this.origin.dot(e.normal) + e.constant) / t;
        return i >= 0 ? i : null;
      }
      intersectPlane(e, t) {
        let i = this.distanceToPlane(e);
        return i === null ? null : this.at(i, t);
      }
      intersectsPlane(e) {
        let t = e.distanceToPoint(this.origin);
        return t === 0 || e.normal.dot(this.direction) * t < 0;
      }
      intersectBox(e, t) {
        let i,
          s,
          r,
          o,
          a,
          l,
          c = 1 / this.direction.x,
          h = 1 / this.direction.y,
          d = 1 / this.direction.z,
          u = this.origin;
        return (
          c >= 0
            ? ((i = (e.min.x - u.x) * c), (s = (e.max.x - u.x) * c))
            : ((i = (e.max.x - u.x) * c), (s = (e.min.x - u.x) * c)),
          h >= 0
            ? ((r = (e.min.y - u.y) * h), (o = (e.max.y - u.y) * h))
            : ((r = (e.max.y - u.y) * h), (o = (e.min.y - u.y) * h)),
          i > o ||
          r > s ||
          ((r > i || isNaN(i)) && (i = r),
          (o < s || isNaN(s)) && (s = o),
          d >= 0
            ? ((a = (e.min.z - u.z) * d), (l = (e.max.z - u.z) * d))
            : ((a = (e.max.z - u.z) * d), (l = (e.min.z - u.z) * d)),
          i > l || a > s) ||
          ((a > i || i !== i) && (i = a), (l < s || s !== s) && (s = l), s < 0)
            ? null
            : this.at(i >= 0 ? i : s, t)
        );
      }
      intersectsBox(e) {
        return this.intersectBox(e, In) !== null;
      }
      intersectTriangle(e, t, i, s, r) {
        (Aa.subVectors(t, e), ir.subVectors(i, e), Ea.crossVectors(Aa, ir));
        let o = this.direction.dot(Ea),
          a;
        if (o > 0) {
          if (s) return null;
          a = 1;
        } else if (o < 0) ((a = -1), (o = -o));
        else return null;
        jn.subVectors(this.origin, e);
        let l = a * this.direction.dot(ir.crossVectors(jn, ir));
        if (l < 0) return null;
        let c = a * this.direction.dot(Aa.cross(jn));
        if (c < 0 || l + c > o) return null;
        let h = -a * jn.dot(Ea);
        return h < 0 ? null : this.at(h / o, r);
      }
      applyMatrix4(e) {
        return (this.origin.applyMatrix4(e), this.direction.transformDirection(e), this);
      }
      equals(e) {
        return e.origin.equals(this.origin) && e.direction.equals(this.direction);
      }
      clone() {
        return new this.constructor().copy(this);
      }
    },
    Bt = class n {
      constructor(e, t, i, s, r, o, a, l, c, h, d, u, p, g, v, m) {
        ((n.prototype.isMatrix4 = !0),
          (this.elements = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
          e !== void 0 && this.set(e, t, i, s, r, o, a, l, c, h, d, u, p, g, v, m));
      }
      set(e, t, i, s, r, o, a, l, c, h, d, u, p, g, v, m) {
        let f = this.elements;
        return (
          (f[0] = e),
          (f[4] = t),
          (f[8] = i),
          (f[12] = s),
          (f[1] = r),
          (f[5] = o),
          (f[9] = a),
          (f[13] = l),
          (f[2] = c),
          (f[6] = h),
          (f[10] = d),
          (f[14] = u),
          (f[3] = p),
          (f[7] = g),
          (f[11] = v),
          (f[15] = m),
          this
        );
      }
      identity() {
        return (this.set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1), this);
      }
      clone() {
        return new n().fromArray(this.elements);
      }
      copy(e) {
        let t = this.elements,
          i = e.elements;
        return (
          (t[0] = i[0]),
          (t[1] = i[1]),
          (t[2] = i[2]),
          (t[3] = i[3]),
          (t[4] = i[4]),
          (t[5] = i[5]),
          (t[6] = i[6]),
          (t[7] = i[7]),
          (t[8] = i[8]),
          (t[9] = i[9]),
          (t[10] = i[10]),
          (t[11] = i[11]),
          (t[12] = i[12]),
          (t[13] = i[13]),
          (t[14] = i[14]),
          (t[15] = i[15]),
          this
        );
      }
      copyPosition(e) {
        let t = this.elements,
          i = e.elements;
        return ((t[12] = i[12]), (t[13] = i[13]), (t[14] = i[14]), this);
      }
      setFromMatrix3(e) {
        let t = e.elements;
        return (this.set(t[0], t[3], t[6], 0, t[1], t[4], t[7], 0, t[2], t[5], t[8], 0, 0, 0, 0, 1), this);
      }
      extractBasis(e, t, i) {
        return (e.setFromMatrixColumn(this, 0), t.setFromMatrixColumn(this, 1), i.setFromMatrixColumn(this, 2), this);
      }
      makeBasis(e, t, i) {
        return (this.set(e.x, t.x, i.x, 0, e.y, t.y, i.y, 0, e.z, t.z, i.z, 0, 0, 0, 0, 1), this);
      }
      extractRotation(e) {
        let t = this.elements,
          i = e.elements,
          s = 1 / ki.setFromMatrixColumn(e, 0).length(),
          r = 1 / ki.setFromMatrixColumn(e, 1).length(),
          o = 1 / ki.setFromMatrixColumn(e, 2).length();
        return (
          (t[0] = i[0] * s),
          (t[1] = i[1] * s),
          (t[2] = i[2] * s),
          (t[3] = 0),
          (t[4] = i[4] * r),
          (t[5] = i[5] * r),
          (t[6] = i[6] * r),
          (t[7] = 0),
          (t[8] = i[8] * o),
          (t[9] = i[9] * o),
          (t[10] = i[10] * o),
          (t[11] = 0),
          (t[12] = 0),
          (t[13] = 0),
          (t[14] = 0),
          (t[15] = 1),
          this
        );
      }
      makeRotationFromEuler(e) {
        let t = this.elements,
          i = e.x,
          s = e.y,
          r = e.z,
          o = Math.cos(i),
          a = Math.sin(i),
          l = Math.cos(s),
          c = Math.sin(s),
          h = Math.cos(r),
          d = Math.sin(r);
        if (e.order === "XYZ") {
          let u = o * h,
            p = o * d,
            g = a * h,
            v = a * d;
          ((t[0] = l * h),
            (t[4] = -l * d),
            (t[8] = c),
            (t[1] = p + g * c),
            (t[5] = u - v * c),
            (t[9] = -a * l),
            (t[2] = v - u * c),
            (t[6] = g + p * c),
            (t[10] = o * l));
        } else if (e.order === "YXZ") {
          let u = l * h,
            p = l * d,
            g = c * h,
            v = c * d;
          ((t[0] = u + v * a),
            (t[4] = g * a - p),
            (t[8] = o * c),
            (t[1] = o * d),
            (t[5] = o * h),
            (t[9] = -a),
            (t[2] = p * a - g),
            (t[6] = v + u * a),
            (t[10] = o * l));
        } else if (e.order === "ZXY") {
          let u = l * h,
            p = l * d,
            g = c * h,
            v = c * d;
          ((t[0] = u - v * a),
            (t[4] = -o * d),
            (t[8] = g + p * a),
            (t[1] = p + g * a),
            (t[5] = o * h),
            (t[9] = v - u * a),
            (t[2] = -o * c),
            (t[6] = a),
            (t[10] = o * l));
        } else if (e.order === "ZYX") {
          let u = o * h,
            p = o * d,
            g = a * h,
            v = a * d;
          ((t[0] = l * h),
            (t[4] = g * c - p),
            (t[8] = u * c + v),
            (t[1] = l * d),
            (t[5] = v * c + u),
            (t[9] = p * c - g),
            (t[2] = -c),
            (t[6] = a * l),
            (t[10] = o * l));
        } else if (e.order === "YZX") {
          let u = o * l,
            p = o * c,
            g = a * l,
            v = a * c;
          ((t[0] = l * h),
            (t[4] = v - u * d),
            (t[8] = g * d + p),
            (t[1] = d),
            (t[5] = o * h),
            (t[9] = -a * h),
            (t[2] = -c * h),
            (t[6] = p * d + g),
            (t[10] = u - v * d));
        } else if (e.order === "XZY") {
          let u = o * l,
            p = o * c,
            g = a * l,
            v = a * c;
          ((t[0] = l * h),
            (t[4] = -d),
            (t[8] = c * h),
            (t[1] = u * d + v),
            (t[5] = o * h),
            (t[9] = p * d - g),
            (t[2] = g * d - p),
            (t[6] = a * h),
            (t[10] = v * d + u));
        }
        return ((t[3] = 0), (t[7] = 0), (t[11] = 0), (t[12] = 0), (t[13] = 0), (t[14] = 0), (t[15] = 1), this);
      }
      makeRotationFromQuaternion(e) {
        return this.compose(Pu, e, Ru);
      }
      lookAt(e, t, i) {
        let s = this.elements;
        return (
          qt.subVectors(e, t),
          qt.lengthSq() === 0 && (qt.z = 1),
          qt.normalize(),
          Qn.crossVectors(i, qt),
          Qn.lengthSq() === 0 &&
            (Math.abs(i.z) === 1 ? (qt.x += 1e-4) : (qt.z += 1e-4), qt.normalize(), Qn.crossVectors(i, qt)),
          Qn.normalize(),
          sr.crossVectors(qt, Qn),
          (s[0] = Qn.x),
          (s[4] = sr.x),
          (s[8] = qt.x),
          (s[1] = Qn.y),
          (s[5] = sr.y),
          (s[9] = qt.y),
          (s[2] = Qn.z),
          (s[6] = sr.z),
          (s[10] = qt.z),
          this
        );
      }
      multiply(e) {
        return this.multiplyMatrices(this, e);
      }
      premultiply(e) {
        return this.multiplyMatrices(e, this);
      }
      multiplyMatrices(e, t) {
        let i = e.elements,
          s = t.elements,
          r = this.elements,
          o = i[0],
          a = i[4],
          l = i[8],
          c = i[12],
          h = i[1],
          d = i[5],
          u = i[9],
          p = i[13],
          g = i[2],
          v = i[6],
          m = i[10],
          f = i[14],
          y = i[3],
          x = i[7],
          _ = i[11],
          M = i[15],
          E = s[0],
          S = s[4],
          L = s[8],
          b = s[12],
          A = s[1],
          P = s[5],
          H = s[9],
          Y = s[13],
          R = s[2],
          I = s[6],
          F = s[10],
          Z = s[14],
          V = s[3],
          O = s[7],
          G = s[11],
          j = s[15];
        return (
          (r[0] = o * E + a * A + l * R + c * V),
          (r[4] = o * S + a * P + l * I + c * O),
          (r[8] = o * L + a * H + l * F + c * G),
          (r[12] = o * b + a * Y + l * Z + c * j),
          (r[1] = h * E + d * A + u * R + p * V),
          (r[5] = h * S + d * P + u * I + p * O),
          (r[9] = h * L + d * H + u * F + p * G),
          (r[13] = h * b + d * Y + u * Z + p * j),
          (r[2] = g * E + v * A + m * R + f * V),
          (r[6] = g * S + v * P + m * I + f * O),
          (r[10] = g * L + v * H + m * F + f * G),
          (r[14] = g * b + v * Y + m * Z + f * j),
          (r[3] = y * E + x * A + _ * R + M * V),
          (r[7] = y * S + x * P + _ * I + M * O),
          (r[11] = y * L + x * H + _ * F + M * G),
          (r[15] = y * b + x * Y + _ * Z + M * j),
          this
        );
      }
      multiplyScalar(e) {
        let t = this.elements;
        return (
          (t[0] *= e),
          (t[4] *= e),
          (t[8] *= e),
          (t[12] *= e),
          (t[1] *= e),
          (t[5] *= e),
          (t[9] *= e),
          (t[13] *= e),
          (t[2] *= e),
          (t[6] *= e),
          (t[10] *= e),
          (t[14] *= e),
          (t[3] *= e),
          (t[7] *= e),
          (t[11] *= e),
          (t[15] *= e),
          this
        );
      }
      determinant() {
        let e = this.elements,
          t = e[0],
          i = e[4],
          s = e[8],
          r = e[12],
          o = e[1],
          a = e[5],
          l = e[9],
          c = e[13],
          h = e[2],
          d = e[6],
          u = e[10],
          p = e[14],
          g = e[3],
          v = e[7],
          m = e[11],
          f = e[15];
        return (
          g * (+r * l * d - s * c * d - r * a * u + i * c * u + s * a * p - i * l * p) +
          v * (+t * l * p - t * c * u + r * o * u - s * o * p + s * c * h - r * l * h) +
          m * (+t * c * d - t * a * p - r * o * d + i * o * p + r * a * h - i * c * h) +
          f * (-s * a * h - t * l * d + t * a * u + s * o * d - i * o * u + i * l * h)
        );
      }
      transpose() {
        let e = this.elements,
          t;
        return (
          (t = e[1]),
          (e[1] = e[4]),
          (e[4] = t),
          (t = e[2]),
          (e[2] = e[8]),
          (e[8] = t),
          (t = e[6]),
          (e[6] = e[9]),
          (e[9] = t),
          (t = e[3]),
          (e[3] = e[12]),
          (e[12] = t),
          (t = e[7]),
          (e[7] = e[13]),
          (e[13] = t),
          (t = e[11]),
          (e[11] = e[14]),
          (e[14] = t),
          this
        );
      }
      setPosition(e, t, i) {
        let s = this.elements;
        return (
          e.isVector3 ? ((s[12] = e.x), (s[13] = e.y), (s[14] = e.z)) : ((s[12] = e), (s[13] = t), (s[14] = i)),
          this
        );
      }
      invert() {
        let e = this.elements,
          t = e[0],
          i = e[1],
          s = e[2],
          r = e[3],
          o = e[4],
          a = e[5],
          l = e[6],
          c = e[7],
          h = e[8],
          d = e[9],
          u = e[10],
          p = e[11],
          g = e[12],
          v = e[13],
          m = e[14],
          f = e[15],
          y = d * m * c - v * u * c + v * l * p - a * m * p - d * l * f + a * u * f,
          x = g * u * c - h * m * c - g * l * p + o * m * p + h * l * f - o * u * f,
          _ = h * v * c - g * d * c + g * a * p - o * v * p - h * a * f + o * d * f,
          M = g * d * l - h * v * l - g * a * u + o * v * u + h * a * m - o * d * m,
          E = t * y + i * x + s * _ + r * M;
        if (E === 0) return this.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
        let S = 1 / E;
        return (
          (e[0] = y * S),
          (e[1] = (v * u * r - d * m * r - v * s * p + i * m * p + d * s * f - i * u * f) * S),
          (e[2] = (a * m * r - v * l * r + v * s * c - i * m * c - a * s * f + i * l * f) * S),
          (e[3] = (d * l * r - a * u * r - d * s * c + i * u * c + a * s * p - i * l * p) * S),
          (e[4] = x * S),
          (e[5] = (h * m * r - g * u * r + g * s * p - t * m * p - h * s * f + t * u * f) * S),
          (e[6] = (g * l * r - o * m * r - g * s * c + t * m * c + o * s * f - t * l * f) * S),
          (e[7] = (o * u * r - h * l * r + h * s * c - t * u * c - o * s * p + t * l * p) * S),
          (e[8] = _ * S),
          (e[9] = (g * d * r - h * v * r - g * i * p + t * v * p + h * i * f - t * d * f) * S),
          (e[10] = (o * v * r - g * a * r + g * i * c - t * v * c - o * i * f + t * a * f) * S),
          (e[11] = (h * a * r - o * d * r - h * i * c + t * d * c + o * i * p - t * a * p) * S),
          (e[12] = M * S),
          (e[13] = (h * v * s - g * d * s + g * i * u - t * v * u - h * i * m + t * d * m) * S),
          (e[14] = (g * a * s - o * v * s - g * i * l + t * v * l + o * i * m - t * a * m) * S),
          (e[15] = (o * d * s - h * a * s + h * i * l - t * d * l - o * i * u + t * a * u) * S),
          this
        );
      }
      scale(e) {
        let t = this.elements,
          i = e.x,
          s = e.y,
          r = e.z;
        return (
          (t[0] *= i),
          (t[4] *= s),
          (t[8] *= r),
          (t[1] *= i),
          (t[5] *= s),
          (t[9] *= r),
          (t[2] *= i),
          (t[6] *= s),
          (t[10] *= r),
          (t[3] *= i),
          (t[7] *= s),
          (t[11] *= r),
          this
        );
      }
      getMaxScaleOnAxis() {
        let e = this.elements,
          t = e[0] * e[0] + e[1] * e[1] + e[2] * e[2],
          i = e[4] * e[4] + e[5] * e[5] + e[6] * e[6],
          s = e[8] * e[8] + e[9] * e[9] + e[10] * e[10];
        return Math.sqrt(Math.max(t, i, s));
      }
      makeTranslation(e, t, i) {
        return (
          e.isVector3
            ? this.set(1, 0, 0, e.x, 0, 1, 0, e.y, 0, 0, 1, e.z, 0, 0, 0, 1)
            : this.set(1, 0, 0, e, 0, 1, 0, t, 0, 0, 1, i, 0, 0, 0, 1),
          this
        );
      }
      makeRotationX(e) {
        let t = Math.cos(e),
          i = Math.sin(e);
        return (this.set(1, 0, 0, 0, 0, t, -i, 0, 0, i, t, 0, 0, 0, 0, 1), this);
      }
      makeRotationY(e) {
        let t = Math.cos(e),
          i = Math.sin(e);
        return (this.set(t, 0, i, 0, 0, 1, 0, 0, -i, 0, t, 0, 0, 0, 0, 1), this);
      }
      makeRotationZ(e) {
        let t = Math.cos(e),
          i = Math.sin(e);
        return (this.set(t, -i, 0, 0, i, t, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1), this);
      }
      makeRotationAxis(e, t) {
        let i = Math.cos(t),
          s = Math.sin(t),
          r = 1 - i,
          o = e.x,
          a = e.y,
          l = e.z,
          c = r * o,
          h = r * a;
        return (
          this.set(
            c * o + i,
            c * a - s * l,
            c * l + s * a,
            0,
            c * a + s * l,
            h * a + i,
            h * l - s * o,
            0,
            c * l - s * a,
            h * l + s * o,
            r * l * l + i,
            0,
            0,
            0,
            0,
            1,
          ),
          this
        );
      }
      makeScale(e, t, i) {
        return (this.set(e, 0, 0, 0, 0, t, 0, 0, 0, 0, i, 0, 0, 0, 0, 1), this);
      }
      makeShear(e, t, i, s, r, o) {
        return (this.set(1, i, r, 0, e, 1, o, 0, t, s, 1, 0, 0, 0, 0, 1), this);
      }
      compose(e, t, i) {
        let s = this.elements,
          r = t._x,
          o = t._y,
          a = t._z,
          l = t._w,
          c = r + r,
          h = o + o,
          d = a + a,
          u = r * c,
          p = r * h,
          g = r * d,
          v = o * h,
          m = o * d,
          f = a * d,
          y = l * c,
          x = l * h,
          _ = l * d,
          M = i.x,
          E = i.y,
          S = i.z;
        return (
          (s[0] = (1 - (v + f)) * M),
          (s[1] = (p + _) * M),
          (s[2] = (g - x) * M),
          (s[3] = 0),
          (s[4] = (p - _) * E),
          (s[5] = (1 - (u + f)) * E),
          (s[6] = (m + y) * E),
          (s[7] = 0),
          (s[8] = (g + x) * S),
          (s[9] = (m - y) * S),
          (s[10] = (1 - (u + v)) * S),
          (s[11] = 0),
          (s[12] = e.x),
          (s[13] = e.y),
          (s[14] = e.z),
          (s[15] = 1),
          this
        );
      }
      decompose(e, t, i) {
        let s = this.elements,
          r = ki.set(s[0], s[1], s[2]).length(),
          o = ki.set(s[4], s[5], s[6]).length(),
          a = ki.set(s[8], s[9], s[10]).length();
        (this.determinant() < 0 && (r = -r), (e.x = s[12]), (e.y = s[13]), (e.z = s[14]), gn.copy(this));
        let c = 1 / r,
          h = 1 / o,
          d = 1 / a;
        return (
          (gn.elements[0] *= c),
          (gn.elements[1] *= c),
          (gn.elements[2] *= c),
          (gn.elements[4] *= h),
          (gn.elements[5] *= h),
          (gn.elements[6] *= h),
          (gn.elements[8] *= d),
          (gn.elements[9] *= d),
          (gn.elements[10] *= d),
          t.setFromRotationMatrix(gn),
          (i.x = r),
          (i.y = o),
          (i.z = a),
          this
        );
      }
      makePerspective(e, t, i, s, r, o, a = zn) {
        let l = this.elements,
          c = (2 * r) / (t - e),
          h = (2 * r) / (i - s),
          d = (t + e) / (t - e),
          u = (i + s) / (i - s),
          p,
          g;
        if (a === zn) ((p = -(o + r) / (o - r)), (g = (-2 * o * r) / (o - r)));
        else if (a === wr) ((p = -o / (o - r)), (g = (-o * r) / (o - r)));
        else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: " + a);
        return (
          (l[0] = c),
          (l[4] = 0),
          (l[8] = d),
          (l[12] = 0),
          (l[1] = 0),
          (l[5] = h),
          (l[9] = u),
          (l[13] = 0),
          (l[2] = 0),
          (l[6] = 0),
          (l[10] = p),
          (l[14] = g),
          (l[3] = 0),
          (l[7] = 0),
          (l[11] = -1),
          (l[15] = 0),
          this
        );
      }
      makeOrthographic(e, t, i, s, r, o, a = zn) {
        let l = this.elements,
          c = 1 / (t - e),
          h = 1 / (i - s),
          d = 1 / (o - r),
          u = (t + e) * c,
          p = (i + s) * h,
          g,
          v;
        if (a === zn) ((g = (o + r) * d), (v = -2 * d));
        else if (a === wr) ((g = r * d), (v = -1 * d));
        else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: " + a);
        return (
          (l[0] = 2 * c),
          (l[4] = 0),
          (l[8] = 0),
          (l[12] = -u),
          (l[1] = 0),
          (l[5] = 2 * h),
          (l[9] = 0),
          (l[13] = -p),
          (l[2] = 0),
          (l[6] = 0),
          (l[10] = v),
          (l[14] = -g),
          (l[3] = 0),
          (l[7] = 0),
          (l[11] = 0),
          (l[15] = 1),
          this
        );
      }
      equals(e) {
        let t = this.elements,
          i = e.elements;
        for (let s = 0; s < 16; s++) if (t[s] !== i[s]) return !1;
        return !0;
      }
      fromArray(e, t = 0) {
        for (let i = 0; i < 16; i++) this.elements[i] = e[i + t];
        return this;
      }
      toArray(e = [], t = 0) {
        let i = this.elements;
        return (
          (e[t] = i[0]),
          (e[t + 1] = i[1]),
          (e[t + 2] = i[2]),
          (e[t + 3] = i[3]),
          (e[t + 4] = i[4]),
          (e[t + 5] = i[5]),
          (e[t + 6] = i[6]),
          (e[t + 7] = i[7]),
          (e[t + 8] = i[8]),
          (e[t + 9] = i[9]),
          (e[t + 10] = i[10]),
          (e[t + 11] = i[11]),
          (e[t + 12] = i[12]),
          (e[t + 13] = i[13]),
          (e[t + 14] = i[14]),
          (e[t + 15] = i[15]),
          e
        );
      }
    },
    ki = new z(),
    gn = new Bt(),
    Pu = new z(0, 0, 0),
    Ru = new z(1, 1, 1),
    Qn = new z(),
    sr = new z(),
    qt = new z(),
    kl = new Bt(),
    Wl = new oi(),
    Lr = class n {
      constructor(e = 0, t = 0, i = 0, s = n.DEFAULT_ORDER) {
        ((this.isEuler = !0), (this._x = e), (this._y = t), (this._z = i), (this._order = s));
      }
      get x() {
        return this._x;
      }
      set x(e) {
        ((this._x = e), this._onChangeCallback());
      }
      get y() {
        return this._y;
      }
      set y(e) {
        ((this._y = e), this._onChangeCallback());
      }
      get z() {
        return this._z;
      }
      set z(e) {
        ((this._z = e), this._onChangeCallback());
      }
      get order() {
        return this._order;
      }
      set order(e) {
        ((this._order = e), this._onChangeCallback());
      }
      set(e, t, i, s = this._order) {
        return ((this._x = e), (this._y = t), (this._z = i), (this._order = s), this._onChangeCallback(), this);
      }
      clone() {
        return new this.constructor(this._x, this._y, this._z, this._order);
      }
      copy(e) {
        return (
          (this._x = e._x),
          (this._y = e._y),
          (this._z = e._z),
          (this._order = e._order),
          this._onChangeCallback(),
          this
        );
      }
      setFromRotationMatrix(e, t = this._order, i = !0) {
        let s = e.elements,
          r = s[0],
          o = s[4],
          a = s[8],
          l = s[1],
          c = s[5],
          h = s[9],
          d = s[2],
          u = s[6],
          p = s[10];
        switch (t) {
          case "XYZ":
            ((this._y = Math.asin(Yt(a, -1, 1))),
              Math.abs(a) < 0.9999999
                ? ((this._x = Math.atan2(-h, p)), (this._z = Math.atan2(-o, r)))
                : ((this._x = Math.atan2(u, c)), (this._z = 0)));
            break;
          case "YXZ":
            ((this._x = Math.asin(-Yt(h, -1, 1))),
              Math.abs(h) < 0.9999999
                ? ((this._y = Math.atan2(a, p)), (this._z = Math.atan2(l, c)))
                : ((this._y = Math.atan2(-d, r)), (this._z = 0)));
            break;
          case "ZXY":
            ((this._x = Math.asin(Yt(u, -1, 1))),
              Math.abs(u) < 0.9999999
                ? ((this._y = Math.atan2(-d, p)), (this._z = Math.atan2(-o, c)))
                : ((this._y = 0), (this._z = Math.atan2(l, r))));
            break;
          case "ZYX":
            ((this._y = Math.asin(-Yt(d, -1, 1))),
              Math.abs(d) < 0.9999999
                ? ((this._x = Math.atan2(u, p)), (this._z = Math.atan2(l, r)))
                : ((this._x = 0), (this._z = Math.atan2(-o, c))));
            break;
          case "YZX":
            ((this._z = Math.asin(Yt(l, -1, 1))),
              Math.abs(l) < 0.9999999
                ? ((this._x = Math.atan2(-h, c)), (this._y = Math.atan2(-d, r)))
                : ((this._x = 0), (this._y = Math.atan2(a, p))));
            break;
          case "XZY":
            ((this._z = Math.asin(-Yt(o, -1, 1))),
              Math.abs(o) < 0.9999999
                ? ((this._x = Math.atan2(u, c)), (this._y = Math.atan2(a, r)))
                : ((this._x = Math.atan2(-h, p)), (this._y = 0)));
            break;
          default:
            console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: " + t);
        }
        return ((this._order = t), i === !0 && this._onChangeCallback(), this);
      }
      setFromQuaternion(e, t, i) {
        return (kl.makeRotationFromQuaternion(e), this.setFromRotationMatrix(kl, t, i));
      }
      setFromVector3(e, t = this._order) {
        return this.set(e.x, e.y, e.z, t);
      }
      reorder(e) {
        return (Wl.setFromEuler(this), this.setFromQuaternion(Wl, e));
      }
      equals(e) {
        return e._x === this._x && e._y === this._y && e._z === this._z && e._order === this._order;
      }
      fromArray(e) {
        return (
          (this._x = e[0]),
          (this._y = e[1]),
          (this._z = e[2]),
          e[3] !== void 0 && (this._order = e[3]),
          this._onChangeCallback(),
          this
        );
      }
      toArray(e = [], t = 0) {
        return ((e[t] = this._x), (e[t + 1] = this._y), (e[t + 2] = this._z), (e[t + 3] = this._order), e);
      }
      _onChange(e) {
        return ((this._onChangeCallback = e), this);
      }
      _onChangeCallback() {}
      *[Symbol.iterator]() {
        (yield this._x, yield this._y, yield this._z, yield this._order);
      }
    };
  Lr.DEFAULT_ORDER = "XYZ";
  var Dr = class {
      constructor() {
        this.mask = 1;
      }
      set(e) {
        this.mask = ((1 << e) | 0) >>> 0;
      }
      enable(e) {
        this.mask |= (1 << e) | 0;
      }
      enableAll() {
        this.mask = -1;
      }
      toggle(e) {
        this.mask ^= (1 << e) | 0;
      }
      disable(e) {
        this.mask &= ~((1 << e) | 0);
      }
      disableAll() {
        this.mask = 0;
      }
      test(e) {
        return (this.mask & e.mask) !== 0;
      }
      isEnabled(e) {
        return (this.mask & ((1 << e) | 0)) !== 0;
      }
    },
    Cu = 0,
    Xl = new z(),
    Wi = new oi(),
    Bn = new Bt(),
    rr = new z(),
    Rs = new z(),
    Lu = new z(),
    Du = new oi(),
    Gl = new z(1, 0, 0),
    $l = new z(0, 1, 0),
    Yl = new z(0, 0, 1),
    Iu = { type: "added" },
    Bu = { type: "removed" },
    bn = class n extends ai {
      constructor() {
        (super(),
          (this.isObject3D = !0),
          Object.defineProperty(this, "id", { value: Cu++ }),
          (this.uuid = ks()),
          (this.name = ""),
          (this.type = "Object3D"),
          (this.parent = null),
          (this.children = []),
          (this.up = n.DEFAULT_UP.clone()));
        let e = new z(),
          t = new Lr(),
          i = new oi(),
          s = new z(1, 1, 1);
        function r() {
          i.setFromEuler(t, !1);
        }
        function o() {
          t.setFromQuaternion(i, void 0, !1);
        }
        (t._onChange(r),
          i._onChange(o),
          Object.defineProperties(this, {
            position: { configurable: !0, enumerable: !0, value: e },
            rotation: { configurable: !0, enumerable: !0, value: t },
            quaternion: { configurable: !0, enumerable: !0, value: i },
            scale: { configurable: !0, enumerable: !0, value: s },
            modelViewMatrix: { value: new Bt() },
            normalMatrix: { value: new Ge() },
          }),
          (this.matrix = new Bt()),
          (this.matrixWorld = new Bt()),
          (this.matrixAutoUpdate = n.DEFAULT_MATRIX_AUTO_UPDATE),
          (this.matrixWorldAutoUpdate = n.DEFAULT_MATRIX_WORLD_AUTO_UPDATE),
          (this.matrixWorldNeedsUpdate = !1),
          (this.layers = new Dr()),
          (this.visible = !0),
          (this.castShadow = !1),
          (this.receiveShadow = !1),
          (this.frustumCulled = !0),
          (this.renderOrder = 0),
          (this.animations = []),
          (this.userData = {}));
      }
      onBeforeShadow() {}
      onAfterShadow() {}
      onBeforeRender() {}
      onAfterRender() {}
      applyMatrix4(e) {
        (this.matrixAutoUpdate && this.updateMatrix(),
          this.matrix.premultiply(e),
          this.matrix.decompose(this.position, this.quaternion, this.scale));
      }
      applyQuaternion(e) {
        return (this.quaternion.premultiply(e), this);
      }
      setRotationFromAxisAngle(e, t) {
        this.quaternion.setFromAxisAngle(e, t);
      }
      setRotationFromEuler(e) {
        this.quaternion.setFromEuler(e, !0);
      }
      setRotationFromMatrix(e) {
        this.quaternion.setFromRotationMatrix(e);
      }
      setRotationFromQuaternion(e) {
        this.quaternion.copy(e);
      }
      rotateOnAxis(e, t) {
        return (Wi.setFromAxisAngle(e, t), this.quaternion.multiply(Wi), this);
      }
      rotateOnWorldAxis(e, t) {
        return (Wi.setFromAxisAngle(e, t), this.quaternion.premultiply(Wi), this);
      }
      rotateX(e) {
        return this.rotateOnAxis(Gl, e);
      }
      rotateY(e) {
        return this.rotateOnAxis($l, e);
      }
      rotateZ(e) {
        return this.rotateOnAxis(Yl, e);
      }
      translateOnAxis(e, t) {
        return (Xl.copy(e).applyQuaternion(this.quaternion), this.position.add(Xl.multiplyScalar(t)), this);
      }
      translateX(e) {
        return this.translateOnAxis(Gl, e);
      }
      translateY(e) {
        return this.translateOnAxis($l, e);
      }
      translateZ(e) {
        return this.translateOnAxis(Yl, e);
      }
      localToWorld(e) {
        return (this.updateWorldMatrix(!0, !1), e.applyMatrix4(this.matrixWorld));
      }
      worldToLocal(e) {
        return (this.updateWorldMatrix(!0, !1), e.applyMatrix4(Bn.copy(this.matrixWorld).invert()));
      }
      lookAt(e, t, i) {
        e.isVector3 ? rr.copy(e) : rr.set(e, t, i);
        let s = this.parent;
        (this.updateWorldMatrix(!0, !1),
          Rs.setFromMatrixPosition(this.matrixWorld),
          this.isCamera || this.isLight ? Bn.lookAt(Rs, rr, this.up) : Bn.lookAt(rr, Rs, this.up),
          this.quaternion.setFromRotationMatrix(Bn),
          s &&
            (Bn.extractRotation(s.matrixWorld),
            Wi.setFromRotationMatrix(Bn),
            this.quaternion.premultiply(Wi.invert())));
      }
      add(e) {
        if (arguments.length > 1) {
          for (let t = 0; t < arguments.length; t++) this.add(arguments[t]);
          return this;
        }
        return e === this
          ? (console.error("THREE.Object3D.add: object can't be added as a child of itself.", e), this)
          : (e && e.isObject3D
              ? (e.parent !== null && e.parent.remove(e), (e.parent = this), this.children.push(e), e.dispatchEvent(Iu))
              : console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.", e),
            this);
      }
      remove(e) {
        if (arguments.length > 1) {
          for (let i = 0; i < arguments.length; i++) this.remove(arguments[i]);
          return this;
        }
        let t = this.children.indexOf(e);
        return (t !== -1 && ((e.parent = null), this.children.splice(t, 1), e.dispatchEvent(Bu)), this);
      }
      removeFromParent() {
        let e = this.parent;
        return (e !== null && e.remove(this), this);
      }
      clear() {
        return this.remove(...this.children);
      }
      attach(e) {
        return (
          this.updateWorldMatrix(!0, !1),
          Bn.copy(this.matrixWorld).invert(),
          e.parent !== null && (e.parent.updateWorldMatrix(!0, !1), Bn.multiply(e.parent.matrixWorld)),
          e.applyMatrix4(Bn),
          this.add(e),
          e.updateWorldMatrix(!1, !0),
          this
        );
      }
      getObjectById(e) {
        return this.getObjectByProperty("id", e);
      }
      getObjectByName(e) {
        return this.getObjectByProperty("name", e);
      }
      getObjectByProperty(e, t) {
        if (this[e] === t) return this;
        for (let i = 0, s = this.children.length; i < s; i++) {
          let o = this.children[i].getObjectByProperty(e, t);
          if (o !== void 0) return o;
        }
      }
      getObjectsByProperty(e, t, i = []) {
        this[e] === t && i.push(this);
        let s = this.children;
        for (let r = 0, o = s.length; r < o; r++) s[r].getObjectsByProperty(e, t, i);
        return i;
      }
      getWorldPosition(e) {
        return (this.updateWorldMatrix(!0, !1), e.setFromMatrixPosition(this.matrixWorld));
      }
      getWorldQuaternion(e) {
        return (this.updateWorldMatrix(!0, !1), this.matrixWorld.decompose(Rs, e, Lu), e);
      }
      getWorldScale(e) {
        return (this.updateWorldMatrix(!0, !1), this.matrixWorld.decompose(Rs, Du, e), e);
      }
      getWorldDirection(e) {
        this.updateWorldMatrix(!0, !1);
        let t = this.matrixWorld.elements;
        return e.set(t[8], t[9], t[10]).normalize();
      }
      raycast() {}
      traverse(e) {
        e(this);
        let t = this.children;
        for (let i = 0, s = t.length; i < s; i++) t[i].traverse(e);
      }
      traverseVisible(e) {
        if (this.visible === !1) return;
        e(this);
        let t = this.children;
        for (let i = 0, s = t.length; i < s; i++) t[i].traverseVisible(e);
      }
      traverseAncestors(e) {
        let t = this.parent;
        t !== null && (e(t), t.traverseAncestors(e));
      }
      updateMatrix() {
        (this.matrix.compose(this.position, this.quaternion, this.scale), (this.matrixWorldNeedsUpdate = !0));
      }
      updateMatrixWorld(e) {
        (this.matrixAutoUpdate && this.updateMatrix(),
          (this.matrixWorldNeedsUpdate || e) &&
            (this.parent === null
              ? this.matrixWorld.copy(this.matrix)
              : this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix),
            (this.matrixWorldNeedsUpdate = !1),
            (e = !0)));
        let t = this.children;
        for (let i = 0, s = t.length; i < s; i++) {
          let r = t[i];
          (r.matrixWorldAutoUpdate === !0 || e === !0) && r.updateMatrixWorld(e);
        }
      }
      updateWorldMatrix(e, t) {
        let i = this.parent;
        if (
          (e === !0 && i !== null && i.matrixWorldAutoUpdate === !0 && i.updateWorldMatrix(!0, !1),
          this.matrixAutoUpdate && this.updateMatrix(),
          this.parent === null
            ? this.matrixWorld.copy(this.matrix)
            : this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix),
          t === !0)
        ) {
          let s = this.children;
          for (let r = 0, o = s.length; r < o; r++) {
            let a = s[r];
            a.matrixWorldAutoUpdate === !0 && a.updateWorldMatrix(!1, !0);
          }
        }
      }
      toJSON(e) {
        let t = e === void 0 || typeof e == "string",
          i = {};
        t &&
          ((e = {
            geometries: {},
            materials: {},
            textures: {},
            images: {},
            shapes: {},
            skeletons: {},
            animations: {},
            nodes: {},
          }),
          (i.metadata = { version: 4.6, type: "Object", generator: "Object3D.toJSON" }));
        let s = {};
        ((s.uuid = this.uuid),
          (s.type = this.type),
          this.name !== "" && (s.name = this.name),
          this.castShadow === !0 && (s.castShadow = !0),
          this.receiveShadow === !0 && (s.receiveShadow = !0),
          this.visible === !1 && (s.visible = !1),
          this.frustumCulled === !1 && (s.frustumCulled = !1),
          this.renderOrder !== 0 && (s.renderOrder = this.renderOrder),
          Object.keys(this.userData).length > 0 && (s.userData = this.userData),
          (s.layers = this.layers.mask),
          (s.matrix = this.matrix.toArray()),
          (s.up = this.up.toArray()),
          this.matrixAutoUpdate === !1 && (s.matrixAutoUpdate = !1),
          this.isInstancedMesh &&
            ((s.type = "InstancedMesh"),
            (s.count = this.count),
            (s.instanceMatrix = this.instanceMatrix.toJSON()),
            this.instanceColor !== null && (s.instanceColor = this.instanceColor.toJSON())),
          this.isBatchedMesh &&
            ((s.type = "BatchedMesh"),
            (s.perObjectFrustumCulled = this.perObjectFrustumCulled),
            (s.sortObjects = this.sortObjects),
            (s.drawRanges = this._drawRanges),
            (s.reservedRanges = this._reservedRanges),
            (s.visibility = this._visibility),
            (s.active = this._active),
            (s.bounds = this._bounds.map((a) => ({
              boxInitialized: a.boxInitialized,
              boxMin: a.box.min.toArray(),
              boxMax: a.box.max.toArray(),
              sphereInitialized: a.sphereInitialized,
              sphereRadius: a.sphere.radius,
              sphereCenter: a.sphere.center.toArray(),
            }))),
            (s.maxGeometryCount = this._maxGeometryCount),
            (s.maxVertexCount = this._maxVertexCount),
            (s.maxIndexCount = this._maxIndexCount),
            (s.geometryInitialized = this._geometryInitialized),
            (s.geometryCount = this._geometryCount),
            (s.matricesTexture = this._matricesTexture.toJSON(e)),
            this.boundingSphere !== null &&
              (s.boundingSphere = { center: s.boundingSphere.center.toArray(), radius: s.boundingSphere.radius }),
            this.boundingBox !== null &&
              (s.boundingBox = { min: s.boundingBox.min.toArray(), max: s.boundingBox.max.toArray() })));
        function r(a, l) {
          return (a[l.uuid] === void 0 && (a[l.uuid] = l.toJSON(e)), l.uuid);
        }
        if (this.isScene)
          (this.background &&
            (this.background.isColor
              ? (s.background = this.background.toJSON())
              : this.background.isTexture && (s.background = this.background.toJSON(e).uuid)),
            this.environment &&
              this.environment.isTexture &&
              this.environment.isRenderTargetTexture !== !0 &&
              (s.environment = this.environment.toJSON(e).uuid));
        else if (this.isMesh || this.isLine || this.isPoints) {
          s.geometry = r(e.geometries, this.geometry);
          let a = this.geometry.parameters;
          if (a !== void 0 && a.shapes !== void 0) {
            let l = a.shapes;
            if (Array.isArray(l))
              for (let c = 0, h = l.length; c < h; c++) {
                let d = l[c];
                r(e.shapes, d);
              }
            else r(e.shapes, l);
          }
        }
        if (
          (this.isSkinnedMesh &&
            ((s.bindMode = this.bindMode),
            (s.bindMatrix = this.bindMatrix.toArray()),
            this.skeleton !== void 0 && (r(e.skeletons, this.skeleton), (s.skeleton = this.skeleton.uuid))),
          this.material !== void 0)
        )
          if (Array.isArray(this.material)) {
            let a = [];
            for (let l = 0, c = this.material.length; l < c; l++) a.push(r(e.materials, this.material[l]));
            s.material = a;
          } else s.material = r(e.materials, this.material);
        if (this.children.length > 0) {
          s.children = [];
          for (let a = 0; a < this.children.length; a++) s.children.push(this.children[a].toJSON(e).object);
        }
        if (this.animations.length > 0) {
          s.animations = [];
          for (let a = 0; a < this.animations.length; a++) {
            let l = this.animations[a];
            s.animations.push(r(e.animations, l));
          }
        }
        if (t) {
          let a = o(e.geometries),
            l = o(e.materials),
            c = o(e.textures),
            h = o(e.images),
            d = o(e.shapes),
            u = o(e.skeletons),
            p = o(e.animations),
            g = o(e.nodes);
          (a.length > 0 && (i.geometries = a),
            l.length > 0 && (i.materials = l),
            c.length > 0 && (i.textures = c),
            h.length > 0 && (i.images = h),
            d.length > 0 && (i.shapes = d),
            u.length > 0 && (i.skeletons = u),
            p.length > 0 && (i.animations = p),
            g.length > 0 && (i.nodes = g));
        }
        return ((i.object = s), i);
        function o(a) {
          let l = [];
          for (let c in a) {
            let h = a[c];
            (delete h.metadata, l.push(h));
          }
          return l;
        }
      }
      clone(e) {
        return new this.constructor().copy(this, e);
      }
      copy(e, t = !0) {
        if (
          ((this.name = e.name),
          this.up.copy(e.up),
          this.position.copy(e.position),
          (this.rotation.order = e.rotation.order),
          this.quaternion.copy(e.quaternion),
          this.scale.copy(e.scale),
          this.matrix.copy(e.matrix),
          this.matrixWorld.copy(e.matrixWorld),
          (this.matrixAutoUpdate = e.matrixAutoUpdate),
          (this.matrixWorldAutoUpdate = e.matrixWorldAutoUpdate),
          (this.matrixWorldNeedsUpdate = e.matrixWorldNeedsUpdate),
          (this.layers.mask = e.layers.mask),
          (this.visible = e.visible),
          (this.castShadow = e.castShadow),
          (this.receiveShadow = e.receiveShadow),
          (this.frustumCulled = e.frustumCulled),
          (this.renderOrder = e.renderOrder),
          (this.animations = e.animations.slice()),
          (this.userData = JSON.parse(JSON.stringify(e.userData))),
          t === !0)
        )
          for (let i = 0; i < e.children.length; i++) {
            let s = e.children[i];
            this.add(s.clone());
          }
        return this;
      }
    };
  bn.DEFAULT_UP = new z(0, 1, 0);
  bn.DEFAULT_MATRIX_AUTO_UPDATE = !0;
  bn.DEFAULT_MATRIX_WORLD_AUTO_UPDATE = !0;
  var xn = new z(),
    Fn = new z(),
    wa = new z(),
    Nn = new z(),
    Xi = new z(),
    Gi = new z(),
    Jl = new z(),
    Ua = new z(),
    Pa = new z(),
    Ra = new z(),
    ar = !1,
    Ki = class n {
      constructor(e = new z(), t = new z(), i = new z()) {
        ((this.a = e), (this.b = t), (this.c = i));
      }
      static getNormal(e, t, i, s) {
        (s.subVectors(i, t), xn.subVectors(e, t), s.cross(xn));
        let r = s.lengthSq();
        return r > 0 ? s.multiplyScalar(1 / Math.sqrt(r)) : s.set(0, 0, 0);
      }
      static getBarycoord(e, t, i, s, r) {
        (xn.subVectors(s, t), Fn.subVectors(i, t), wa.subVectors(e, t));
        let o = xn.dot(xn),
          a = xn.dot(Fn),
          l = xn.dot(wa),
          c = Fn.dot(Fn),
          h = Fn.dot(wa),
          d = o * c - a * a;
        if (d === 0) return (r.set(0, 0, 0), null);
        let u = 1 / d,
          p = (c * l - a * h) * u,
          g = (o * h - a * l) * u;
        return r.set(1 - p - g, g, p);
      }
      static containsPoint(e, t, i, s) {
        return this.getBarycoord(e, t, i, s, Nn) === null ? !1 : Nn.x >= 0 && Nn.y >= 0 && Nn.x + Nn.y <= 1;
      }
      static getUV(e, t, i, s, r, o, a, l) {
        return (
          ar === !1 &&
            (console.warn("THREE.Triangle.getUV() has been renamed to THREE.Triangle.getInterpolation()."), (ar = !0)),
          this.getInterpolation(e, t, i, s, r, o, a, l)
        );
      }
      static getInterpolation(e, t, i, s, r, o, a, l) {
        return this.getBarycoord(e, t, i, s, Nn) === null
          ? ((l.x = 0), (l.y = 0), "z" in l && (l.z = 0), "w" in l && (l.w = 0), null)
          : (l.setScalar(0), l.addScaledVector(r, Nn.x), l.addScaledVector(o, Nn.y), l.addScaledVector(a, Nn.z), l);
      }
      static isFrontFacing(e, t, i, s) {
        return (xn.subVectors(i, t), Fn.subVectors(e, t), xn.cross(Fn).dot(s) < 0);
      }
      set(e, t, i) {
        return (this.a.copy(e), this.b.copy(t), this.c.copy(i), this);
      }
      setFromPointsAndIndices(e, t, i, s) {
        return (this.a.copy(e[t]), this.b.copy(e[i]), this.c.copy(e[s]), this);
      }
      setFromAttributeAndIndices(e, t, i, s) {
        return (
          this.a.fromBufferAttribute(e, t),
          this.b.fromBufferAttribute(e, i),
          this.c.fromBufferAttribute(e, s),
          this
        );
      }
      clone() {
        return new this.constructor().copy(this);
      }
      copy(e) {
        return (this.a.copy(e.a), this.b.copy(e.b), this.c.copy(e.c), this);
      }
      getArea() {
        return (xn.subVectors(this.c, this.b), Fn.subVectors(this.a, this.b), xn.cross(Fn).length() * 0.5);
      }
      getMidpoint(e) {
        return e
          .addVectors(this.a, this.b)
          .add(this.c)
          .multiplyScalar(1 / 3);
      }
      getNormal(e) {
        return n.getNormal(this.a, this.b, this.c, e);
      }
      getPlane(e) {
        return e.setFromCoplanarPoints(this.a, this.b, this.c);
      }
      getBarycoord(e, t) {
        return n.getBarycoord(e, this.a, this.b, this.c, t);
      }
      getUV(e, t, i, s, r) {
        return (
          ar === !1 &&
            (console.warn("THREE.Triangle.getUV() has been renamed to THREE.Triangle.getInterpolation()."), (ar = !0)),
          n.getInterpolation(e, this.a, this.b, this.c, t, i, s, r)
        );
      }
      getInterpolation(e, t, i, s, r) {
        return n.getInterpolation(e, this.a, this.b, this.c, t, i, s, r);
      }
      containsPoint(e) {
        return n.containsPoint(e, this.a, this.b, this.c);
      }
      isFrontFacing(e) {
        return n.isFrontFacing(this.a, this.b, this.c, e);
      }
      intersectsBox(e) {
        return e.intersectsTriangle(this);
      }
      closestPointToPoint(e, t) {
        let i = this.a,
          s = this.b,
          r = this.c,
          o,
          a;
        (Xi.subVectors(s, i), Gi.subVectors(r, i), Ua.subVectors(e, i));
        let l = Xi.dot(Ua),
          c = Gi.dot(Ua);
        if (l <= 0 && c <= 0) return t.copy(i);
        Pa.subVectors(e, s);
        let h = Xi.dot(Pa),
          d = Gi.dot(Pa);
        if (h >= 0 && d <= h) return t.copy(s);
        let u = l * d - h * c;
        if (u <= 0 && l >= 0 && h <= 0) return ((o = l / (l - h)), t.copy(i).addScaledVector(Xi, o));
        Ra.subVectors(e, r);
        let p = Xi.dot(Ra),
          g = Gi.dot(Ra);
        if (g >= 0 && p <= g) return t.copy(r);
        let v = p * c - l * g;
        if (v <= 0 && c >= 0 && g <= 0) return ((a = c / (c - g)), t.copy(i).addScaledVector(Gi, a));
        let m = h * g - p * d;
        if (m <= 0 && d - h >= 0 && p - g >= 0)
          return (Jl.subVectors(r, s), (a = (d - h) / (d - h + (p - g))), t.copy(s).addScaledVector(Jl, a));
        let f = 1 / (m + v + u);
        return ((o = v * f), (a = u * f), t.copy(i).addScaledVector(Xi, o).addScaledVector(Gi, a));
      }
      equals(e) {
        return e.a.equals(this.a) && e.b.equals(this.b) && e.c.equals(this.c);
      }
    },
    Ic = {
      aliceblue: 15792383,
      antiquewhite: 16444375,
      aqua: 65535,
      aquamarine: 8388564,
      azure: 15794175,
      beige: 16119260,
      bisque: 16770244,
      black: 0,
      blanchedalmond: 16772045,
      blue: 255,
      blueviolet: 9055202,
      brown: 10824234,
      burlywood: 14596231,
      cadetblue: 6266528,
      chartreuse: 8388352,
      chocolate: 13789470,
      coral: 16744272,
      cornflowerblue: 6591981,
      cornsilk: 16775388,
      crimson: 14423100,
      cyan: 65535,
      darkblue: 139,
      darkcyan: 35723,
      darkgoldenrod: 12092939,
      darkgray: 11119017,
      darkgreen: 25600,
      darkgrey: 11119017,
      darkkhaki: 12433259,
      darkmagenta: 9109643,
      darkolivegreen: 5597999,
      darkorange: 16747520,
      darkorchid: 10040012,
      darkred: 9109504,
      darksalmon: 15308410,
      darkseagreen: 9419919,
      darkslateblue: 4734347,
      darkslategray: 3100495,
      darkslategrey: 3100495,
      darkturquoise: 52945,
      darkviolet: 9699539,
      deeppink: 16716947,
      deepskyblue: 49151,
      dimgray: 6908265,
      dimgrey: 6908265,
      dodgerblue: 2003199,
      firebrick: 11674146,
      floralwhite: 16775920,
      forestgreen: 2263842,
      fuchsia: 16711935,
      gainsboro: 14474460,
      ghostwhite: 16316671,
      gold: 16766720,
      goldenrod: 14329120,
      gray: 8421504,
      green: 32768,
      greenyellow: 11403055,
      grey: 8421504,
      honeydew: 15794160,
      hotpink: 16738740,
      indianred: 13458524,
      indigo: 4915330,
      ivory: 16777200,
      khaki: 15787660,
      lavender: 15132410,
      lavenderblush: 16773365,
      lawngreen: 8190976,
      lemonchiffon: 16775885,
      lightblue: 11393254,
      lightcoral: 15761536,
      lightcyan: 14745599,
      lightgoldenrodyellow: 16448210,
      lightgray: 13882323,
      lightgreen: 9498256,
      lightgrey: 13882323,
      lightpink: 16758465,
      lightsalmon: 16752762,
      lightseagreen: 2142890,
      lightskyblue: 8900346,
      lightslategray: 7833753,
      lightslategrey: 7833753,
      lightsteelblue: 11584734,
      lightyellow: 16777184,
      lime: 65280,
      limegreen: 3329330,
      linen: 16445670,
      magenta: 16711935,
      maroon: 8388608,
      mediumaquamarine: 6737322,
      mediumblue: 205,
      mediumorchid: 12211667,
      mediumpurple: 9662683,
      mediumseagreen: 3978097,
      mediumslateblue: 8087790,
      mediumspringgreen: 64154,
      mediumturquoise: 4772300,
      mediumvioletred: 13047173,
      midnightblue: 1644912,
      mintcream: 16121850,
      mistyrose: 16770273,
      moccasin: 16770229,
      navajowhite: 16768685,
      navy: 128,
      oldlace: 16643558,
      olive: 8421376,
      olivedrab: 7048739,
      orange: 16753920,
      orangered: 16729344,
      orchid: 14315734,
      palegoldenrod: 15657130,
      palegreen: 10025880,
      paleturquoise: 11529966,
      palevioletred: 14381203,
      papayawhip: 16773077,
      peachpuff: 16767673,
      peru: 13468991,
      pink: 16761035,
      plum: 14524637,
      powderblue: 11591910,
      purple: 8388736,
      rebeccapurple: 6697881,
      red: 16711680,
      rosybrown: 12357519,
      royalblue: 4286945,
      saddlebrown: 9127187,
      salmon: 16416882,
      sandybrown: 16032864,
      seagreen: 3050327,
      seashell: 16774638,
      sienna: 10506797,
      silver: 12632256,
      skyblue: 8900331,
      slateblue: 6970061,
      slategray: 7372944,
      slategrey: 7372944,
      snow: 16775930,
      springgreen: 65407,
      steelblue: 4620980,
      tan: 13808780,
      teal: 32896,
      thistle: 14204888,
      tomato: 16737095,
      turquoise: 4251856,
      violet: 15631086,
      wheat: 16113331,
      white: 16777215,
      whitesmoke: 16119285,
      yellow: 16776960,
      yellowgreen: 10145074,
    },
    Kn = { h: 0, s: 0, l: 0 },
    or = { h: 0, s: 0, l: 0 };
  function Ca(n, e, t) {
    return (
      t < 0 && (t += 1),
      t > 1 && (t -= 1),
      t < 1 / 6 ? n + (e - n) * 6 * t : t < 1 / 2 ? e : t < 2 / 3 ? n + (e - n) * 6 * (2 / 3 - t) : n
    );
  }
  var je = class {
      constructor(e, t, i) {
        return ((this.isColor = !0), (this.r = 1), (this.g = 1), (this.b = 1), this.set(e, t, i));
      }
      set(e, t, i) {
        if (t === void 0 && i === void 0) {
          let s = e;
          s && s.isColor
            ? this.copy(s)
            : typeof s == "number"
              ? this.setHex(s)
              : typeof s == "string" && this.setStyle(s);
        } else this.setRGB(e, t, i);
        return this;
      }
      setScalar(e) {
        return ((this.r = e), (this.g = e), (this.b = e), this);
      }
      setHex(e, t = Et) {
        return (
          (e = Math.floor(e)),
          (this.r = ((e >> 16) & 255) / 255),
          (this.g = ((e >> 8) & 255) / 255),
          (this.b = (e & 255) / 255),
          Ke.toWorkingColorSpace(this, t),
          this
        );
      }
      setRGB(e, t, i, s = Ke.workingColorSpace) {
        return ((this.r = e), (this.g = t), (this.b = i), Ke.toWorkingColorSpace(this, s), this);
      }
      setHSL(e, t, i, s = Ke.workingColorSpace) {
        if (((e = Su(e, 1)), (t = Yt(t, 0, 1)), (i = Yt(i, 0, 1)), t === 0)) this.r = this.g = this.b = i;
        else {
          let r = i <= 0.5 ? i * (1 + t) : i + t - i * t,
            o = 2 * i - r;
          ((this.r = Ca(o, r, e + 1 / 3)), (this.g = Ca(o, r, e)), (this.b = Ca(o, r, e - 1 / 3)));
        }
        return (Ke.toWorkingColorSpace(this, s), this);
      }
      setStyle(e, t = Et) {
        function i(r) {
          r !== void 0 &&
            parseFloat(r) < 1 &&
            console.warn("THREE.Color: Alpha component of " + e + " will be ignored.");
        }
        let s;
        if ((s = /^(\w+)\(([^\)]*)\)/.exec(e))) {
          let r,
            o = s[1],
            a = s[2];
          switch (o) {
            case "rgb":
            case "rgba":
              if ((r = /^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a)))
                return (
                  i(r[4]),
                  this.setRGB(
                    Math.min(255, parseInt(r[1], 10)) / 255,
                    Math.min(255, parseInt(r[2], 10)) / 255,
                    Math.min(255, parseInt(r[3], 10)) / 255,
                    t,
                  )
                );
              if ((r = /^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a)))
                return (
                  i(r[4]),
                  this.setRGB(
                    Math.min(100, parseInt(r[1], 10)) / 100,
                    Math.min(100, parseInt(r[2], 10)) / 100,
                    Math.min(100, parseInt(r[3], 10)) / 100,
                    t,
                  )
                );
              break;
            case "hsl":
            case "hsla":
              if ((r = /^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(a)))
                return (
                  i(r[4]),
                  this.setHSL(parseFloat(r[1]) / 360, parseFloat(r[2]) / 100, parseFloat(r[3]) / 100, t)
                );
              break;
            default:
              console.warn("THREE.Color: Unknown color model " + e);
          }
        } else if ((s = /^\#([A-Fa-f\d]+)$/.exec(e))) {
          let r = s[1],
            o = r.length;
          if (o === 3)
            return this.setRGB(
              parseInt(r.charAt(0), 16) / 15,
              parseInt(r.charAt(1), 16) / 15,
              parseInt(r.charAt(2), 16) / 15,
              t,
            );
          if (o === 6) return this.setHex(parseInt(r, 16), t);
          console.warn("THREE.Color: Invalid hex color " + e);
        } else if (e && e.length > 0) return this.setColorName(e, t);
        return this;
      }
      setColorName(e, t = Et) {
        let i = Ic[e.toLowerCase()];
        return (i !== void 0 ? this.setHex(i, t) : console.warn("THREE.Color: Unknown color " + e), this);
      }
      clone() {
        return new this.constructor(this.r, this.g, this.b);
      }
      copy(e) {
        return ((this.r = e.r), (this.g = e.g), (this.b = e.b), this);
      }
      copySRGBToLinear(e) {
        return ((this.r = is(e.r)), (this.g = is(e.g)), (this.b = is(e.b)), this);
      }
      copyLinearToSRGB(e) {
        return ((this.r = _a(e.r)), (this.g = _a(e.g)), (this.b = _a(e.b)), this);
      }
      convertSRGBToLinear() {
        return (this.copySRGBToLinear(this), this);
      }
      convertLinearToSRGB() {
        return (this.copyLinearToSRGB(this), this);
      }
      getHex(e = Et) {
        return (
          Ke.fromWorkingColorSpace(Ct.copy(this), e),
          Math.round(Yt(Ct.r * 255, 0, 255)) * 65536 +
            Math.round(Yt(Ct.g * 255, 0, 255)) * 256 +
            Math.round(Yt(Ct.b * 255, 0, 255))
        );
      }
      getHexString(e = Et) {
        return ("000000" + this.getHex(e).toString(16)).slice(-6);
      }
      getHSL(e, t = Ke.workingColorSpace) {
        Ke.fromWorkingColorSpace(Ct.copy(this), t);
        let i = Ct.r,
          s = Ct.g,
          r = Ct.b,
          o = Math.max(i, s, r),
          a = Math.min(i, s, r),
          l,
          c,
          h = (a + o) / 2;
        if (a === o) ((l = 0), (c = 0));
        else {
          let d = o - a;
          switch (((c = h <= 0.5 ? d / (o + a) : d / (2 - o - a)), o)) {
            case i:
              l = (s - r) / d + (s < r ? 6 : 0);
              break;
            case s:
              l = (r - i) / d + 2;
              break;
            case r:
              l = (i - s) / d + 4;
              break;
          }
          l /= 6;
        }
        return ((e.h = l), (e.s = c), (e.l = h), e);
      }
      getRGB(e, t = Ke.workingColorSpace) {
        return (Ke.fromWorkingColorSpace(Ct.copy(this), t), (e.r = Ct.r), (e.g = Ct.g), (e.b = Ct.b), e);
      }
      getStyle(e = Et) {
        Ke.fromWorkingColorSpace(Ct.copy(this), e);
        let t = Ct.r,
          i = Ct.g,
          s = Ct.b;
        return e !== Et
          ? `color(${e} ${t.toFixed(3)} ${i.toFixed(3)} ${s.toFixed(3)})`
          : `rgb(${Math.round(t * 255)},${Math.round(i * 255)},${Math.round(s * 255)})`;
      }
      offsetHSL(e, t, i) {
        return (this.getHSL(Kn), this.setHSL(Kn.h + e, Kn.s + t, Kn.l + i));
      }
      add(e) {
        return ((this.r += e.r), (this.g += e.g), (this.b += e.b), this);
      }
      addColors(e, t) {
        return ((this.r = e.r + t.r), (this.g = e.g + t.g), (this.b = e.b + t.b), this);
      }
      addScalar(e) {
        return ((this.r += e), (this.g += e), (this.b += e), this);
      }
      sub(e) {
        return (
          (this.r = Math.max(0, this.r - e.r)),
          (this.g = Math.max(0, this.g - e.g)),
          (this.b = Math.max(0, this.b - e.b)),
          this
        );
      }
      multiply(e) {
        return ((this.r *= e.r), (this.g *= e.g), (this.b *= e.b), this);
      }
      multiplyScalar(e) {
        return ((this.r *= e), (this.g *= e), (this.b *= e), this);
      }
      lerp(e, t) {
        return ((this.r += (e.r - this.r) * t), (this.g += (e.g - this.g) * t), (this.b += (e.b - this.b) * t), this);
      }
      lerpColors(e, t, i) {
        return (
          (this.r = e.r + (t.r - e.r) * i),
          (this.g = e.g + (t.g - e.g) * i),
          (this.b = e.b + (t.b - e.b) * i),
          this
        );
      }
      lerpHSL(e, t) {
        (this.getHSL(Kn), e.getHSL(or));
        let i = xa(Kn.h, or.h, t),
          s = xa(Kn.s, or.s, t),
          r = xa(Kn.l, or.l, t);
        return (this.setHSL(i, s, r), this);
      }
      setFromVector3(e) {
        return ((this.r = e.x), (this.g = e.y), (this.b = e.z), this);
      }
      applyMatrix3(e) {
        let t = this.r,
          i = this.g,
          s = this.b,
          r = e.elements;
        return (
          (this.r = r[0] * t + r[3] * i + r[6] * s),
          (this.g = r[1] * t + r[4] * i + r[7] * s),
          (this.b = r[2] * t + r[5] * i + r[8] * s),
          this
        );
      }
      equals(e) {
        return e.r === this.r && e.g === this.g && e.b === this.b;
      }
      fromArray(e, t = 0) {
        return ((this.r = e[t]), (this.g = e[t + 1]), (this.b = e[t + 2]), this);
      }
      toArray(e = [], t = 0) {
        return ((e[t] = this.r), (e[t + 1] = this.g), (e[t + 2] = this.b), e);
      }
      fromBufferAttribute(e, t) {
        return ((this.r = e.getX(t)), (this.g = e.getY(t)), (this.b = e.getZ(t)), this);
      }
      toJSON() {
        return this.getHex();
      }
      *[Symbol.iterator]() {
        (yield this.r, yield this.g, yield this.b);
      }
    },
    Ct = new je();
  je.NAMES = Ic;
  var Fu = 0,
    cs = class extends ai {
      constructor() {
        (super(),
          (this.isMaterial = !0),
          Object.defineProperty(this, "id", { value: Fu++ }),
          (this.uuid = ks()),
          (this.name = ""),
          (this.type = "Material"),
          (this.blending = ns),
          (this.side = wn),
          (this.vertexColors = !1),
          (this.opacity = 1),
          (this.transparent = !1),
          (this.alphaHash = !1),
          (this.blendSrc = za),
          (this.blendDst = Oa),
          (this.blendEquation = _i),
          (this.blendSrcAlpha = null),
          (this.blendDstAlpha = null),
          (this.blendEquationAlpha = null),
          (this.blendColor = new je(0, 0, 0)),
          (this.blendAlpha = 0),
          (this.depthFunc = Mr),
          (this.depthTest = !0),
          (this.depthWrite = !0),
          (this.stencilWriteMask = 255),
          (this.stencilFunc = Il),
          (this.stencilRef = 0),
          (this.stencilFuncMask = 255),
          (this.stencilFail = Ni),
          (this.stencilZFail = Ni),
          (this.stencilZPass = Ni),
          (this.stencilWrite = !1),
          (this.clippingPlanes = null),
          (this.clipIntersection = !1),
          (this.clipShadows = !1),
          (this.shadowSide = null),
          (this.colorWrite = !0),
          (this.precision = null),
          (this.polygonOffset = !1),
          (this.polygonOffsetFactor = 0),
          (this.polygonOffsetUnits = 0),
          (this.dithering = !1),
          (this.alphaToCoverage = !1),
          (this.premultipliedAlpha = !1),
          (this.forceSinglePass = !1),
          (this.visible = !0),
          (this.toneMapped = !0),
          (this.userData = {}),
          (this.version = 0),
          (this._alphaTest = 0));
      }
      get alphaTest() {
        return this._alphaTest;
      }
      set alphaTest(e) {
        (this._alphaTest > 0 != e > 0 && this.version++, (this._alphaTest = e));
      }
      onBuild() {}
      onBeforeRender() {}
      onBeforeCompile() {}
      customProgramCacheKey() {
        return this.onBeforeCompile.toString();
      }
      setValues(e) {
        if (e !== void 0)
          for (let t in e) {
            let i = e[t];
            if (i === void 0) {
              console.warn(`THREE.Material: parameter '${t}' has value of undefined.`);
              continue;
            }
            let s = this[t];
            if (s === void 0) {
              console.warn(`THREE.Material: '${t}' is not a property of THREE.${this.type}.`);
              continue;
            }
            s && s.isColor ? s.set(i) : s && s.isVector3 && i && i.isVector3 ? s.copy(i) : (this[t] = i);
          }
      }
      toJSON(e) {
        let t = e === void 0 || typeof e == "string";
        t && (e = { textures: {}, images: {} });
        let i = { metadata: { version: 4.6, type: "Material", generator: "Material.toJSON" } };
        ((i.uuid = this.uuid),
          (i.type = this.type),
          this.name !== "" && (i.name = this.name),
          this.color && this.color.isColor && (i.color = this.color.getHex()),
          this.roughness !== void 0 && (i.roughness = this.roughness),
          this.metalness !== void 0 && (i.metalness = this.metalness),
          this.sheen !== void 0 && (i.sheen = this.sheen),
          this.sheenColor && this.sheenColor.isColor && (i.sheenColor = this.sheenColor.getHex()),
          this.sheenRoughness !== void 0 && (i.sheenRoughness = this.sheenRoughness),
          this.emissive && this.emissive.isColor && (i.emissive = this.emissive.getHex()),
          this.emissiveIntensity && this.emissiveIntensity !== 1 && (i.emissiveIntensity = this.emissiveIntensity),
          this.specular && this.specular.isColor && (i.specular = this.specular.getHex()),
          this.specularIntensity !== void 0 && (i.specularIntensity = this.specularIntensity),
          this.specularColor && this.specularColor.isColor && (i.specularColor = this.specularColor.getHex()),
          this.shininess !== void 0 && (i.shininess = this.shininess),
          this.clearcoat !== void 0 && (i.clearcoat = this.clearcoat),
          this.clearcoatRoughness !== void 0 && (i.clearcoatRoughness = this.clearcoatRoughness),
          this.clearcoatMap && this.clearcoatMap.isTexture && (i.clearcoatMap = this.clearcoatMap.toJSON(e).uuid),
          this.clearcoatRoughnessMap &&
            this.clearcoatRoughnessMap.isTexture &&
            (i.clearcoatRoughnessMap = this.clearcoatRoughnessMap.toJSON(e).uuid),
          this.clearcoatNormalMap &&
            this.clearcoatNormalMap.isTexture &&
            ((i.clearcoatNormalMap = this.clearcoatNormalMap.toJSON(e).uuid),
            (i.clearcoatNormalScale = this.clearcoatNormalScale.toArray())),
          this.iridescence !== void 0 && (i.iridescence = this.iridescence),
          this.iridescenceIOR !== void 0 && (i.iridescenceIOR = this.iridescenceIOR),
          this.iridescenceThicknessRange !== void 0 && (i.iridescenceThicknessRange = this.iridescenceThicknessRange),
          this.iridescenceMap &&
            this.iridescenceMap.isTexture &&
            (i.iridescenceMap = this.iridescenceMap.toJSON(e).uuid),
          this.iridescenceThicknessMap &&
            this.iridescenceThicknessMap.isTexture &&
            (i.iridescenceThicknessMap = this.iridescenceThicknessMap.toJSON(e).uuid),
          this.anisotropy !== void 0 && (i.anisotropy = this.anisotropy),
          this.anisotropyRotation !== void 0 && (i.anisotropyRotation = this.anisotropyRotation),
          this.anisotropyMap && this.anisotropyMap.isTexture && (i.anisotropyMap = this.anisotropyMap.toJSON(e).uuid),
          this.map && this.map.isTexture && (i.map = this.map.toJSON(e).uuid),
          this.matcap && this.matcap.isTexture && (i.matcap = this.matcap.toJSON(e).uuid),
          this.alphaMap && this.alphaMap.isTexture && (i.alphaMap = this.alphaMap.toJSON(e).uuid),
          this.lightMap &&
            this.lightMap.isTexture &&
            ((i.lightMap = this.lightMap.toJSON(e).uuid), (i.lightMapIntensity = this.lightMapIntensity)),
          this.aoMap &&
            this.aoMap.isTexture &&
            ((i.aoMap = this.aoMap.toJSON(e).uuid), (i.aoMapIntensity = this.aoMapIntensity)),
          this.bumpMap &&
            this.bumpMap.isTexture &&
            ((i.bumpMap = this.bumpMap.toJSON(e).uuid), (i.bumpScale = this.bumpScale)),
          this.normalMap &&
            this.normalMap.isTexture &&
            ((i.normalMap = this.normalMap.toJSON(e).uuid),
            (i.normalMapType = this.normalMapType),
            (i.normalScale = this.normalScale.toArray())),
          this.displacementMap &&
            this.displacementMap.isTexture &&
            ((i.displacementMap = this.displacementMap.toJSON(e).uuid),
            (i.displacementScale = this.displacementScale),
            (i.displacementBias = this.displacementBias)),
          this.roughnessMap && this.roughnessMap.isTexture && (i.roughnessMap = this.roughnessMap.toJSON(e).uuid),
          this.metalnessMap && this.metalnessMap.isTexture && (i.metalnessMap = this.metalnessMap.toJSON(e).uuid),
          this.emissiveMap && this.emissiveMap.isTexture && (i.emissiveMap = this.emissiveMap.toJSON(e).uuid),
          this.specularMap && this.specularMap.isTexture && (i.specularMap = this.specularMap.toJSON(e).uuid),
          this.specularIntensityMap &&
            this.specularIntensityMap.isTexture &&
            (i.specularIntensityMap = this.specularIntensityMap.toJSON(e).uuid),
          this.specularColorMap &&
            this.specularColorMap.isTexture &&
            (i.specularColorMap = this.specularColorMap.toJSON(e).uuid),
          this.envMap &&
            this.envMap.isTexture &&
            ((i.envMap = this.envMap.toJSON(e).uuid), this.combine !== void 0 && (i.combine = this.combine)),
          this.envMapIntensity !== void 0 && (i.envMapIntensity = this.envMapIntensity),
          this.reflectivity !== void 0 && (i.reflectivity = this.reflectivity),
          this.refractionRatio !== void 0 && (i.refractionRatio = this.refractionRatio),
          this.gradientMap && this.gradientMap.isTexture && (i.gradientMap = this.gradientMap.toJSON(e).uuid),
          this.transmission !== void 0 && (i.transmission = this.transmission),
          this.transmissionMap &&
            this.transmissionMap.isTexture &&
            (i.transmissionMap = this.transmissionMap.toJSON(e).uuid),
          this.thickness !== void 0 && (i.thickness = this.thickness),
          this.thicknessMap && this.thicknessMap.isTexture && (i.thicknessMap = this.thicknessMap.toJSON(e).uuid),
          this.attenuationDistance !== void 0 &&
            this.attenuationDistance !== 1 / 0 &&
            (i.attenuationDistance = this.attenuationDistance),
          this.attenuationColor !== void 0 && (i.attenuationColor = this.attenuationColor.getHex()),
          this.size !== void 0 && (i.size = this.size),
          this.shadowSide !== null && (i.shadowSide = this.shadowSide),
          this.sizeAttenuation !== void 0 && (i.sizeAttenuation = this.sizeAttenuation),
          this.blending !== ns && (i.blending = this.blending),
          this.side !== wn && (i.side = this.side),
          this.vertexColors === !0 && (i.vertexColors = !0),
          this.opacity < 1 && (i.opacity = this.opacity),
          this.transparent === !0 && (i.transparent = !0),
          this.blendSrc !== za && (i.blendSrc = this.blendSrc),
          this.blendDst !== Oa && (i.blendDst = this.blendDst),
          this.blendEquation !== _i && (i.blendEquation = this.blendEquation),
          this.blendSrcAlpha !== null && (i.blendSrcAlpha = this.blendSrcAlpha),
          this.blendDstAlpha !== null && (i.blendDstAlpha = this.blendDstAlpha),
          this.blendEquationAlpha !== null && (i.blendEquationAlpha = this.blendEquationAlpha),
          this.blendColor && this.blendColor.isColor && (i.blendColor = this.blendColor.getHex()),
          this.blendAlpha !== 0 && (i.blendAlpha = this.blendAlpha),
          this.depthFunc !== Mr && (i.depthFunc = this.depthFunc),
          this.depthTest === !1 && (i.depthTest = this.depthTest),
          this.depthWrite === !1 && (i.depthWrite = this.depthWrite),
          this.colorWrite === !1 && (i.colorWrite = this.colorWrite),
          this.stencilWriteMask !== 255 && (i.stencilWriteMask = this.stencilWriteMask),
          this.stencilFunc !== Il && (i.stencilFunc = this.stencilFunc),
          this.stencilRef !== 0 && (i.stencilRef = this.stencilRef),
          this.stencilFuncMask !== 255 && (i.stencilFuncMask = this.stencilFuncMask),
          this.stencilFail !== Ni && (i.stencilFail = this.stencilFail),
          this.stencilZFail !== Ni && (i.stencilZFail = this.stencilZFail),
          this.stencilZPass !== Ni && (i.stencilZPass = this.stencilZPass),
          this.stencilWrite === !0 && (i.stencilWrite = this.stencilWrite),
          this.rotation !== void 0 && this.rotation !== 0 && (i.rotation = this.rotation),
          this.polygonOffset === !0 && (i.polygonOffset = !0),
          this.polygonOffsetFactor !== 0 && (i.polygonOffsetFactor = this.polygonOffsetFactor),
          this.polygonOffsetUnits !== 0 && (i.polygonOffsetUnits = this.polygonOffsetUnits),
          this.linewidth !== void 0 && this.linewidth !== 1 && (i.linewidth = this.linewidth),
          this.dashSize !== void 0 && (i.dashSize = this.dashSize),
          this.gapSize !== void 0 && (i.gapSize = this.gapSize),
          this.scale !== void 0 && (i.scale = this.scale),
          this.dithering === !0 && (i.dithering = !0),
          this.alphaTest > 0 && (i.alphaTest = this.alphaTest),
          this.alphaHash === !0 && (i.alphaHash = !0),
          this.alphaToCoverage === !0 && (i.alphaToCoverage = !0),
          this.premultipliedAlpha === !0 && (i.premultipliedAlpha = !0),
          this.forceSinglePass === !0 && (i.forceSinglePass = !0),
          this.wireframe === !0 && (i.wireframe = !0),
          this.wireframeLinewidth > 1 && (i.wireframeLinewidth = this.wireframeLinewidth),
          this.wireframeLinecap !== "round" && (i.wireframeLinecap = this.wireframeLinecap),
          this.wireframeLinejoin !== "round" && (i.wireframeLinejoin = this.wireframeLinejoin),
          this.flatShading === !0 && (i.flatShading = !0),
          this.visible === !1 && (i.visible = !1),
          this.toneMapped === !1 && (i.toneMapped = !1),
          this.fog === !1 && (i.fog = !1),
          Object.keys(this.userData).length > 0 && (i.userData = this.userData));
        function s(r) {
          let o = [];
          for (let a in r) {
            let l = r[a];
            (delete l.metadata, o.push(l));
          }
          return o;
        }
        if (t) {
          let r = s(e.textures),
            o = s(e.images);
          (r.length > 0 && (i.textures = r), o.length > 0 && (i.images = o));
        }
        return i;
      }
      clone() {
        return new this.constructor().copy(this);
      }
      copy(e) {
        ((this.name = e.name),
          (this.blending = e.blending),
          (this.side = e.side),
          (this.vertexColors = e.vertexColors),
          (this.opacity = e.opacity),
          (this.transparent = e.transparent),
          (this.blendSrc = e.blendSrc),
          (this.blendDst = e.blendDst),
          (this.blendEquation = e.blendEquation),
          (this.blendSrcAlpha = e.blendSrcAlpha),
          (this.blendDstAlpha = e.blendDstAlpha),
          (this.blendEquationAlpha = e.blendEquationAlpha),
          this.blendColor.copy(e.blendColor),
          (this.blendAlpha = e.blendAlpha),
          (this.depthFunc = e.depthFunc),
          (this.depthTest = e.depthTest),
          (this.depthWrite = e.depthWrite),
          (this.stencilWriteMask = e.stencilWriteMask),
          (this.stencilFunc = e.stencilFunc),
          (this.stencilRef = e.stencilRef),
          (this.stencilFuncMask = e.stencilFuncMask),
          (this.stencilFail = e.stencilFail),
          (this.stencilZFail = e.stencilZFail),
          (this.stencilZPass = e.stencilZPass),
          (this.stencilWrite = e.stencilWrite));
        let t = e.clippingPlanes,
          i = null;
        if (t !== null) {
          let s = t.length;
          i = new Array(s);
          for (let r = 0; r !== s; ++r) i[r] = t[r].clone();
        }
        return (
          (this.clippingPlanes = i),
          (this.clipIntersection = e.clipIntersection),
          (this.clipShadows = e.clipShadows),
          (this.shadowSide = e.shadowSide),
          (this.colorWrite = e.colorWrite),
          (this.precision = e.precision),
          (this.polygonOffset = e.polygonOffset),
          (this.polygonOffsetFactor = e.polygonOffsetFactor),
          (this.polygonOffsetUnits = e.polygonOffsetUnits),
          (this.dithering = e.dithering),
          (this.alphaTest = e.alphaTest),
          (this.alphaHash = e.alphaHash),
          (this.alphaToCoverage = e.alphaToCoverage),
          (this.premultipliedAlpha = e.premultipliedAlpha),
          (this.forceSinglePass = e.forceSinglePass),
          (this.visible = e.visible),
          (this.toneMapped = e.toneMapped),
          (this.userData = JSON.parse(JSON.stringify(e.userData))),
          this
        );
      }
      dispose() {
        this.dispatchEvent({ type: "dispose" });
      }
      set needsUpdate(e) {
        e === !0 && this.version++;
      }
    },
    hs = class extends cs {
      constructor(e) {
        (super(),
          (this.isMeshBasicMaterial = !0),
          (this.type = "MeshBasicMaterial"),
          (this.color = new je(16777215)),
          (this.map = null),
          (this.lightMap = null),
          (this.lightMapIntensity = 1),
          (this.aoMap = null),
          (this.aoMapIntensity = 1),
          (this.specularMap = null),
          (this.alphaMap = null),
          (this.envMap = null),
          (this.combine = yc),
          (this.reflectivity = 1),
          (this.refractionRatio = 0.98),
          (this.wireframe = !1),
          (this.wireframeLinewidth = 1),
          (this.wireframeLinecap = "round"),
          (this.wireframeLinejoin = "round"),
          (this.fog = !0),
          this.setValues(e));
      }
      copy(e) {
        return (
          super.copy(e),
          this.color.copy(e.color),
          (this.map = e.map),
          (this.lightMap = e.lightMap),
          (this.lightMapIntensity = e.lightMapIntensity),
          (this.aoMap = e.aoMap),
          (this.aoMapIntensity = e.aoMapIntensity),
          (this.specularMap = e.specularMap),
          (this.alphaMap = e.alphaMap),
          (this.envMap = e.envMap),
          (this.combine = e.combine),
          (this.reflectivity = e.reflectivity),
          (this.refractionRatio = e.refractionRatio),
          (this.wireframe = e.wireframe),
          (this.wireframeLinewidth = e.wireframeLinewidth),
          (this.wireframeLinecap = e.wireframeLinecap),
          (this.wireframeLinejoin = e.wireframeLinejoin),
          (this.fog = e.fog),
          this
        );
      }
    };
  var mt = new z(),
    lr = new Qe(),
    hn = class {
      constructor(e, t, i = !1) {
        if (Array.isArray(e)) throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");
        ((this.isBufferAttribute = !0),
          (this.name = ""),
          (this.array = e),
          (this.itemSize = t),
          (this.count = e !== void 0 ? e.length / t : 0),
          (this.normalized = i),
          (this.usage = Bl),
          (this._updateRange = { offset: 0, count: -1 }),
          (this.updateRanges = []),
          (this.gpuType = ti),
          (this.version = 0));
      }
      onUploadCallback() {}
      set needsUpdate(e) {
        e === !0 && this.version++;
      }
      get updateRange() {
        return (
          console.warn(
            "THREE.BufferAttribute: updateRange() is deprecated and will be removed in r169. Use addUpdateRange() instead.",
          ),
          this._updateRange
        );
      }
      setUsage(e) {
        return ((this.usage = e), this);
      }
      addUpdateRange(e, t) {
        this.updateRanges.push({ start: e, count: t });
      }
      clearUpdateRanges() {
        this.updateRanges.length = 0;
      }
      copy(e) {
        return (
          (this.name = e.name),
          (this.array = new e.array.constructor(e.array)),
          (this.itemSize = e.itemSize),
          (this.count = e.count),
          (this.normalized = e.normalized),
          (this.usage = e.usage),
          (this.gpuType = e.gpuType),
          this
        );
      }
      copyAt(e, t, i) {
        ((e *= this.itemSize), (i *= t.itemSize));
        for (let s = 0, r = this.itemSize; s < r; s++) this.array[e + s] = t.array[i + s];
        return this;
      }
      copyArray(e) {
        return (this.array.set(e), this);
      }
      applyMatrix3(e) {
        if (this.itemSize === 2)
          for (let t = 0, i = this.count; t < i; t++)
            (lr.fromBufferAttribute(this, t), lr.applyMatrix3(e), this.setXY(t, lr.x, lr.y));
        else if (this.itemSize === 3)
          for (let t = 0, i = this.count; t < i; t++)
            (mt.fromBufferAttribute(this, t), mt.applyMatrix3(e), this.setXYZ(t, mt.x, mt.y, mt.z));
        return this;
      }
      applyMatrix4(e) {
        for (let t = 0, i = this.count; t < i; t++)
          (mt.fromBufferAttribute(this, t), mt.applyMatrix4(e), this.setXYZ(t, mt.x, mt.y, mt.z));
        return this;
      }
      applyNormalMatrix(e) {
        for (let t = 0, i = this.count; t < i; t++)
          (mt.fromBufferAttribute(this, t), mt.applyNormalMatrix(e), this.setXYZ(t, mt.x, mt.y, mt.z));
        return this;
      }
      transformDirection(e) {
        for (let t = 0, i = this.count; t < i; t++)
          (mt.fromBufferAttribute(this, t), mt.transformDirection(e), this.setXYZ(t, mt.x, mt.y, mt.z));
        return this;
      }
      set(e, t = 0) {
        return (this.array.set(e, t), this);
      }
      getComponent(e, t) {
        let i = this.array[e * this.itemSize + t];
        return (this.normalized && (i = ws(i, this.array)), i);
      }
      setComponent(e, t, i) {
        return (this.normalized && (i = $t(i, this.array)), (this.array[e * this.itemSize + t] = i), this);
      }
      getX(e) {
        let t = this.array[e * this.itemSize];
        return (this.normalized && (t = ws(t, this.array)), t);
      }
      setX(e, t) {
        return (this.normalized && (t = $t(t, this.array)), (this.array[e * this.itemSize] = t), this);
      }
      getY(e) {
        let t = this.array[e * this.itemSize + 1];
        return (this.normalized && (t = ws(t, this.array)), t);
      }
      setY(e, t) {
        return (this.normalized && (t = $t(t, this.array)), (this.array[e * this.itemSize + 1] = t), this);
      }
      getZ(e) {
        let t = this.array[e * this.itemSize + 2];
        return (this.normalized && (t = ws(t, this.array)), t);
      }
      setZ(e, t) {
        return (this.normalized && (t = $t(t, this.array)), (this.array[e * this.itemSize + 2] = t), this);
      }
      getW(e) {
        let t = this.array[e * this.itemSize + 3];
        return (this.normalized && (t = ws(t, this.array)), t);
      }
      setW(e, t) {
        return (this.normalized && (t = $t(t, this.array)), (this.array[e * this.itemSize + 3] = t), this);
      }
      setXY(e, t, i) {
        return (
          (e *= this.itemSize),
          this.normalized && ((t = $t(t, this.array)), (i = $t(i, this.array))),
          (this.array[e + 0] = t),
          (this.array[e + 1] = i),
          this
        );
      }
      setXYZ(e, t, i, s) {
        return (
          (e *= this.itemSize),
          this.normalized && ((t = $t(t, this.array)), (i = $t(i, this.array)), (s = $t(s, this.array))),
          (this.array[e + 0] = t),
          (this.array[e + 1] = i),
          (this.array[e + 2] = s),
          this
        );
      }
      setXYZW(e, t, i, s, r) {
        return (
          (e *= this.itemSize),
          this.normalized &&
            ((t = $t(t, this.array)), (i = $t(i, this.array)), (s = $t(s, this.array)), (r = $t(r, this.array))),
          (this.array[e + 0] = t),
          (this.array[e + 1] = i),
          (this.array[e + 2] = s),
          (this.array[e + 3] = r),
          this
        );
      }
      onUpload(e) {
        return ((this.onUploadCallback = e), this);
      }
      clone() {
        return new this.constructor(this.array, this.itemSize).copy(this);
      }
      toJSON() {
        let e = {
          itemSize: this.itemSize,
          type: this.array.constructor.name,
          array: Array.from(this.array),
          normalized: this.normalized,
        };
        return (this.name !== "" && (e.name = this.name), this.usage !== Bl && (e.usage = this.usage), e);
      }
    };
  var Ir = class extends hn {
    constructor(e, t, i) {
      super(new Uint16Array(e), t, i);
    }
  };
  var Br = class extends hn {
    constructor(e, t, i) {
      super(new Uint32Array(e), t, i);
    }
  };
  var Ft = class extends hn {
    constructor(e, t, i) {
      super(new Float32Array(e), t, i);
    }
  };
  var Nu = 0,
    ln = new Bt(),
    La = new bn(),
    $i = new z(),
    jt = new Ai(),
    Cs = new Ai(),
    St = new z(),
    tn = class n extends ai {
      constructor() {
        (super(),
          (this.isBufferGeometry = !0),
          Object.defineProperty(this, "id", { value: Nu++ }),
          (this.uuid = ks()),
          (this.name = ""),
          (this.type = "BufferGeometry"),
          (this.index = null),
          (this.attributes = {}),
          (this.morphAttributes = {}),
          (this.morphTargetsRelative = !1),
          (this.groups = []),
          (this.boundingBox = null),
          (this.boundingSphere = null),
          (this.drawRange = { start: 0, count: 1 / 0 }),
          (this.userData = {}));
      }
      getIndex() {
        return this.index;
      }
      setIndex(e) {
        return (Array.isArray(e) ? (this.index = new (Dc(e) ? Br : Ir)(e, 1)) : (this.index = e), this);
      }
      getAttribute(e) {
        return this.attributes[e];
      }
      setAttribute(e, t) {
        return ((this.attributes[e] = t), this);
      }
      deleteAttribute(e) {
        return (delete this.attributes[e], this);
      }
      hasAttribute(e) {
        return this.attributes[e] !== void 0;
      }
      addGroup(e, t, i = 0) {
        this.groups.push({ start: e, count: t, materialIndex: i });
      }
      clearGroups() {
        this.groups = [];
      }
      setDrawRange(e, t) {
        ((this.drawRange.start = e), (this.drawRange.count = t));
      }
      applyMatrix4(e) {
        let t = this.attributes.position;
        t !== void 0 && (t.applyMatrix4(e), (t.needsUpdate = !0));
        let i = this.attributes.normal;
        if (i !== void 0) {
          let r = new Ge().getNormalMatrix(e);
          (i.applyNormalMatrix(r), (i.needsUpdate = !0));
        }
        let s = this.attributes.tangent;
        return (
          s !== void 0 && (s.transformDirection(e), (s.needsUpdate = !0)),
          this.boundingBox !== null && this.computeBoundingBox(),
          this.boundingSphere !== null && this.computeBoundingSphere(),
          this
        );
      }
      applyQuaternion(e) {
        return (ln.makeRotationFromQuaternion(e), this.applyMatrix4(ln), this);
      }
      rotateX(e) {
        return (ln.makeRotationX(e), this.applyMatrix4(ln), this);
      }
      rotateY(e) {
        return (ln.makeRotationY(e), this.applyMatrix4(ln), this);
      }
      rotateZ(e) {
        return (ln.makeRotationZ(e), this.applyMatrix4(ln), this);
      }
      translate(e, t, i) {
        return (ln.makeTranslation(e, t, i), this.applyMatrix4(ln), this);
      }
      scale(e, t, i) {
        return (ln.makeScale(e, t, i), this.applyMatrix4(ln), this);
      }
      lookAt(e) {
        return (La.lookAt(e), La.updateMatrix(), this.applyMatrix4(La.matrix), this);
      }
      center() {
        return (
          this.computeBoundingBox(),
          this.boundingBox.getCenter($i).negate(),
          this.translate($i.x, $i.y, $i.z),
          this
        );
      }
      setFromPoints(e) {
        let t = [];
        for (let i = 0, s = e.length; i < s; i++) {
          let r = e[i];
          t.push(r.x, r.y, r.z || 0);
        }
        return (this.setAttribute("position", new Ft(t, 3)), this);
      }
      computeBoundingBox() {
        this.boundingBox === null && (this.boundingBox = new Ai());
        let e = this.attributes.position,
          t = this.morphAttributes.position;
        if (e && e.isGLBufferAttribute) {
          (console.error(
            'THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box. Alternatively set "mesh.frustumCulled" to "false".',
            this,
          ),
            this.boundingBox.set(new z(-1 / 0, -1 / 0, -1 / 0), new z(1 / 0, 1 / 0, 1 / 0)));
          return;
        }
        if (e !== void 0) {
          if ((this.boundingBox.setFromBufferAttribute(e), t))
            for (let i = 0, s = t.length; i < s; i++) {
              let r = t[i];
              (jt.setFromBufferAttribute(r),
                this.morphTargetsRelative
                  ? (St.addVectors(this.boundingBox.min, jt.min),
                    this.boundingBox.expandByPoint(St),
                    St.addVectors(this.boundingBox.max, jt.max),
                    this.boundingBox.expandByPoint(St))
                  : (this.boundingBox.expandByPoint(jt.min), this.boundingBox.expandByPoint(jt.max)));
            }
        } else this.boundingBox.makeEmpty();
        (isNaN(this.boundingBox.min.x) || isNaN(this.boundingBox.min.y) || isNaN(this.boundingBox.min.z)) &&
          console.error(
            'THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',
            this,
          );
      }
      computeBoundingSphere() {
        this.boundingSphere === null && (this.boundingSphere = new Bs());
        let e = this.attributes.position,
          t = this.morphAttributes.position;
        if (e && e.isGLBufferAttribute) {
          (console.error(
            'THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere. Alternatively set "mesh.frustumCulled" to "false".',
            this,
          ),
            this.boundingSphere.set(new z(), 1 / 0));
          return;
        }
        if (e) {
          let i = this.boundingSphere.center;
          if ((jt.setFromBufferAttribute(e), t))
            for (let r = 0, o = t.length; r < o; r++) {
              let a = t[r];
              (Cs.setFromBufferAttribute(a),
                this.morphTargetsRelative
                  ? (St.addVectors(jt.min, Cs.min),
                    jt.expandByPoint(St),
                    St.addVectors(jt.max, Cs.max),
                    jt.expandByPoint(St))
                  : (jt.expandByPoint(Cs.min), jt.expandByPoint(Cs.max)));
            }
          jt.getCenter(i);
          let s = 0;
          for (let r = 0, o = e.count; r < o; r++)
            (St.fromBufferAttribute(e, r), (s = Math.max(s, i.distanceToSquared(St))));
          if (t)
            for (let r = 0, o = t.length; r < o; r++) {
              let a = t[r],
                l = this.morphTargetsRelative;
              for (let c = 0, h = a.count; c < h; c++)
                (St.fromBufferAttribute(a, c),
                  l && ($i.fromBufferAttribute(e, c), St.add($i)),
                  (s = Math.max(s, i.distanceToSquared(St))));
            }
          ((this.boundingSphere.radius = Math.sqrt(s)),
            isNaN(this.boundingSphere.radius) &&
              console.error(
                'THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',
                this,
              ));
        }
      }
      computeTangents() {
        let e = this.index,
          t = this.attributes;
        if (e === null || t.position === void 0 || t.normal === void 0 || t.uv === void 0) {
          console.error(
            "THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)",
          );
          return;
        }
        let i = e.array,
          s = t.position.array,
          r = t.normal.array,
          o = t.uv.array,
          a = s.length / 3;
        this.hasAttribute("tangent") === !1 && this.setAttribute("tangent", new hn(new Float32Array(4 * a), 4));
        let l = this.getAttribute("tangent").array,
          c = [],
          h = [];
        for (let A = 0; A < a; A++) ((c[A] = new z()), (h[A] = new z()));
        let d = new z(),
          u = new z(),
          p = new z(),
          g = new Qe(),
          v = new Qe(),
          m = new Qe(),
          f = new z(),
          y = new z();
        function x(A, P, H) {
          (d.fromArray(s, A * 3),
            u.fromArray(s, P * 3),
            p.fromArray(s, H * 3),
            g.fromArray(o, A * 2),
            v.fromArray(o, P * 2),
            m.fromArray(o, H * 2),
            u.sub(d),
            p.sub(d),
            v.sub(g),
            m.sub(g));
          let Y = 1 / (v.x * m.y - m.x * v.y);
          isFinite(Y) &&
            (f.copy(u).multiplyScalar(m.y).addScaledVector(p, -v.y).multiplyScalar(Y),
            y.copy(p).multiplyScalar(v.x).addScaledVector(u, -m.x).multiplyScalar(Y),
            c[A].add(f),
            c[P].add(f),
            c[H].add(f),
            h[A].add(y),
            h[P].add(y),
            h[H].add(y));
        }
        let _ = this.groups;
        _.length === 0 && (_ = [{ start: 0, count: i.length }]);
        for (let A = 0, P = _.length; A < P; ++A) {
          let H = _[A],
            Y = H.start,
            R = H.count;
          for (let I = Y, F = Y + R; I < F; I += 3) x(i[I + 0], i[I + 1], i[I + 2]);
        }
        let M = new z(),
          E = new z(),
          S = new z(),
          L = new z();
        function b(A) {
          (S.fromArray(r, A * 3), L.copy(S));
          let P = c[A];
          (M.copy(P), M.sub(S.multiplyScalar(S.dot(P))).normalize(), E.crossVectors(L, P));
          let Y = E.dot(h[A]) < 0 ? -1 : 1;
          ((l[A * 4] = M.x), (l[A * 4 + 1] = M.y), (l[A * 4 + 2] = M.z), (l[A * 4 + 3] = Y));
        }
        for (let A = 0, P = _.length; A < P; ++A) {
          let H = _[A],
            Y = H.start,
            R = H.count;
          for (let I = Y, F = Y + R; I < F; I += 3) (b(i[I + 0]), b(i[I + 1]), b(i[I + 2]));
        }
      }
      computeVertexNormals() {
        let e = this.index,
          t = this.getAttribute("position");
        if (t !== void 0) {
          let i = this.getAttribute("normal");
          if (i === void 0) ((i = new hn(new Float32Array(t.count * 3), 3)), this.setAttribute("normal", i));
          else for (let u = 0, p = i.count; u < p; u++) i.setXYZ(u, 0, 0, 0);
          let s = new z(),
            r = new z(),
            o = new z(),
            a = new z(),
            l = new z(),
            c = new z(),
            h = new z(),
            d = new z();
          if (e)
            for (let u = 0, p = e.count; u < p; u += 3) {
              let g = e.getX(u + 0),
                v = e.getX(u + 1),
                m = e.getX(u + 2);
              (s.fromBufferAttribute(t, g),
                r.fromBufferAttribute(t, v),
                o.fromBufferAttribute(t, m),
                h.subVectors(o, r),
                d.subVectors(s, r),
                h.cross(d),
                a.fromBufferAttribute(i, g),
                l.fromBufferAttribute(i, v),
                c.fromBufferAttribute(i, m),
                a.add(h),
                l.add(h),
                c.add(h),
                i.setXYZ(g, a.x, a.y, a.z),
                i.setXYZ(v, l.x, l.y, l.z),
                i.setXYZ(m, c.x, c.y, c.z));
            }
          else
            for (let u = 0, p = t.count; u < p; u += 3)
              (s.fromBufferAttribute(t, u + 0),
                r.fromBufferAttribute(t, u + 1),
                o.fromBufferAttribute(t, u + 2),
                h.subVectors(o, r),
                d.subVectors(s, r),
                h.cross(d),
                i.setXYZ(u + 0, h.x, h.y, h.z),
                i.setXYZ(u + 1, h.x, h.y, h.z),
                i.setXYZ(u + 2, h.x, h.y, h.z));
          (this.normalizeNormals(), (i.needsUpdate = !0));
        }
      }
      normalizeNormals() {
        let e = this.attributes.normal;
        for (let t = 0, i = e.count; t < i; t++)
          (St.fromBufferAttribute(e, t), St.normalize(), e.setXYZ(t, St.x, St.y, St.z));
      }
      toNonIndexed() {
        function e(a, l) {
          let c = a.array,
            h = a.itemSize,
            d = a.normalized,
            u = new c.constructor(l.length * h),
            p = 0,
            g = 0;
          for (let v = 0, m = l.length; v < m; v++) {
            a.isInterleavedBufferAttribute ? (p = l[v] * a.data.stride + a.offset) : (p = l[v] * h);
            for (let f = 0; f < h; f++) u[g++] = c[p++];
          }
          return new hn(u, h, d);
        }
        if (this.index === null)
          return (console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."), this);
        let t = new n(),
          i = this.index.array,
          s = this.attributes;
        for (let a in s) {
          let l = s[a],
            c = e(l, i);
          t.setAttribute(a, c);
        }
        let r = this.morphAttributes;
        for (let a in r) {
          let l = [],
            c = r[a];
          for (let h = 0, d = c.length; h < d; h++) {
            let u = c[h],
              p = e(u, i);
            l.push(p);
          }
          t.morphAttributes[a] = l;
        }
        t.morphTargetsRelative = this.morphTargetsRelative;
        let o = this.groups;
        for (let a = 0, l = o.length; a < l; a++) {
          let c = o[a];
          t.addGroup(c.start, c.count, c.materialIndex);
        }
        return t;
      }
      toJSON() {
        let e = { metadata: { version: 4.6, type: "BufferGeometry", generator: "BufferGeometry.toJSON" } };
        if (
          ((e.uuid = this.uuid),
          (e.type = this.type),
          this.name !== "" && (e.name = this.name),
          Object.keys(this.userData).length > 0 && (e.userData = this.userData),
          this.parameters !== void 0)
        ) {
          let l = this.parameters;
          for (let c in l) l[c] !== void 0 && (e[c] = l[c]);
          return e;
        }
        e.data = { attributes: {} };
        let t = this.index;
        t !== null && (e.data.index = { type: t.array.constructor.name, array: Array.prototype.slice.call(t.array) });
        let i = this.attributes;
        for (let l in i) {
          let c = i[l];
          e.data.attributes[l] = c.toJSON(e.data);
        }
        let s = {},
          r = !1;
        for (let l in this.morphAttributes) {
          let c = this.morphAttributes[l],
            h = [];
          for (let d = 0, u = c.length; d < u; d++) {
            let p = c[d];
            h.push(p.toJSON(e.data));
          }
          h.length > 0 && ((s[l] = h), (r = !0));
        }
        r && ((e.data.morphAttributes = s), (e.data.morphTargetsRelative = this.morphTargetsRelative));
        let o = this.groups;
        o.length > 0 && (e.data.groups = JSON.parse(JSON.stringify(o)));
        let a = this.boundingSphere;
        return (a !== null && (e.data.boundingSphere = { center: a.center.toArray(), radius: a.radius }), e);
      }
      clone() {
        return new this.constructor().copy(this);
      }
      copy(e) {
        ((this.index = null),
          (this.attributes = {}),
          (this.morphAttributes = {}),
          (this.groups = []),
          (this.boundingBox = null),
          (this.boundingSphere = null));
        let t = {};
        this.name = e.name;
        let i = e.index;
        i !== null && this.setIndex(i.clone(t));
        let s = e.attributes;
        for (let c in s) {
          let h = s[c];
          this.setAttribute(c, h.clone(t));
        }
        let r = e.morphAttributes;
        for (let c in r) {
          let h = [],
            d = r[c];
          for (let u = 0, p = d.length; u < p; u++) h.push(d[u].clone(t));
          this.morphAttributes[c] = h;
        }
        this.morphTargetsRelative = e.morphTargetsRelative;
        let o = e.groups;
        for (let c = 0, h = o.length; c < h; c++) {
          let d = o[c];
          this.addGroup(d.start, d.count, d.materialIndex);
        }
        let a = e.boundingBox;
        a !== null && (this.boundingBox = a.clone());
        let l = e.boundingSphere;
        return (
          l !== null && (this.boundingSphere = l.clone()),
          (this.drawRange.start = e.drawRange.start),
          (this.drawRange.count = e.drawRange.count),
          (this.userData = e.userData),
          this
        );
      }
      dispose() {
        this.dispatchEvent({ type: "dispose" });
      }
    },
    Zl = new Bt(),
    gi = new qa(),
    cr = new Bs(),
    ql = new z(),
    Yi = new z(),
    Ji = new z(),
    Zi = new z(),
    Da = new z(),
    hr = new z(),
    ur = new Qe(),
    dr = new Qe(),
    fr = new Qe(),
    jl = new z(),
    Ql = new z(),
    Kl = new z(),
    pr = new z(),
    mr = new z(),
    lt = class extends bn {
      constructor(e = new tn(), t = new hs()) {
        (super(),
          (this.isMesh = !0),
          (this.type = "Mesh"),
          (this.geometry = e),
          (this.material = t),
          this.updateMorphTargets());
      }
      copy(e, t) {
        return (
          super.copy(e, t),
          e.morphTargetInfluences !== void 0 && (this.morphTargetInfluences = e.morphTargetInfluences.slice()),
          e.morphTargetDictionary !== void 0 &&
            (this.morphTargetDictionary = Object.assign({}, e.morphTargetDictionary)),
          (this.material = Array.isArray(e.material) ? e.material.slice() : e.material),
          (this.geometry = e.geometry),
          this
        );
      }
      updateMorphTargets() {
        let t = this.geometry.morphAttributes,
          i = Object.keys(t);
        if (i.length > 0) {
          let s = t[i[0]];
          if (s !== void 0) {
            ((this.morphTargetInfluences = []), (this.morphTargetDictionary = {}));
            for (let r = 0, o = s.length; r < o; r++) {
              let a = s[r].name || String(r);
              (this.morphTargetInfluences.push(0), (this.morphTargetDictionary[a] = r));
            }
          }
        }
      }
      getVertexPosition(e, t) {
        let i = this.geometry,
          s = i.attributes.position,
          r = i.morphAttributes.position,
          o = i.morphTargetsRelative;
        t.fromBufferAttribute(s, e);
        let a = this.morphTargetInfluences;
        if (r && a) {
          hr.set(0, 0, 0);
          for (let l = 0, c = r.length; l < c; l++) {
            let h = a[l],
              d = r[l];
            h !== 0 && (Da.fromBufferAttribute(d, e), o ? hr.addScaledVector(Da, h) : hr.addScaledVector(Da.sub(t), h));
          }
          t.add(hr);
        }
        return t;
      }
      raycast(e, t) {
        let i = this.geometry,
          s = this.material,
          r = this.matrixWorld;
        s !== void 0 &&
          (i.boundingSphere === null && i.computeBoundingSphere(),
          cr.copy(i.boundingSphere),
          cr.applyMatrix4(r),
          gi.copy(e.ray).recast(e.near),
          !(
            cr.containsPoint(gi.origin) === !1 &&
            (gi.intersectSphere(cr, ql) === null || gi.origin.distanceToSquared(ql) > (e.far - e.near) ** 2)
          ) &&
            (Zl.copy(r).invert(),
            gi.copy(e.ray).applyMatrix4(Zl),
            !(i.boundingBox !== null && gi.intersectsBox(i.boundingBox) === !1) &&
              this._computeIntersections(e, t, gi)));
      }
      _computeIntersections(e, t, i) {
        let s,
          r = this.geometry,
          o = this.material,
          a = r.index,
          l = r.attributes.position,
          c = r.attributes.uv,
          h = r.attributes.uv1,
          d = r.attributes.normal,
          u = r.groups,
          p = r.drawRange;
        if (a !== null)
          if (Array.isArray(o))
            for (let g = 0, v = u.length; g < v; g++) {
              let m = u[g],
                f = o[m.materialIndex],
                y = Math.max(m.start, p.start),
                x = Math.min(a.count, Math.min(m.start + m.count, p.start + p.count));
              for (let _ = y, M = x; _ < M; _ += 3) {
                let E = a.getX(_),
                  S = a.getX(_ + 1),
                  L = a.getX(_ + 2);
                ((s = gr(this, f, e, i, c, h, d, E, S, L)),
                  s && ((s.faceIndex = Math.floor(_ / 3)), (s.face.materialIndex = m.materialIndex), t.push(s)));
              }
            }
          else {
            let g = Math.max(0, p.start),
              v = Math.min(a.count, p.start + p.count);
            for (let m = g, f = v; m < f; m += 3) {
              let y = a.getX(m),
                x = a.getX(m + 1),
                _ = a.getX(m + 2);
              ((s = gr(this, o, e, i, c, h, d, y, x, _)), s && ((s.faceIndex = Math.floor(m / 3)), t.push(s)));
            }
          }
        else if (l !== void 0)
          if (Array.isArray(o))
            for (let g = 0, v = u.length; g < v; g++) {
              let m = u[g],
                f = o[m.materialIndex],
                y = Math.max(m.start, p.start),
                x = Math.min(l.count, Math.min(m.start + m.count, p.start + p.count));
              for (let _ = y, M = x; _ < M; _ += 3) {
                let E = _,
                  S = _ + 1,
                  L = _ + 2;
                ((s = gr(this, f, e, i, c, h, d, E, S, L)),
                  s && ((s.faceIndex = Math.floor(_ / 3)), (s.face.materialIndex = m.materialIndex), t.push(s)));
              }
            }
          else {
            let g = Math.max(0, p.start),
              v = Math.min(l.count, p.start + p.count);
            for (let m = g, f = v; m < f; m += 3) {
              let y = m,
                x = m + 1,
                _ = m + 2;
              ((s = gr(this, o, e, i, c, h, d, y, x, _)), s && ((s.faceIndex = Math.floor(m / 3)), t.push(s)));
            }
          }
      }
    };
  function Hu(n, e, t, i, s, r, o, a) {
    let l;
    if (
      (e.side === It ? (l = i.intersectTriangle(o, r, s, !0, a)) : (l = i.intersectTriangle(s, r, o, e.side === wn, a)),
      l === null)
    )
      return null;
    (mr.copy(a), mr.applyMatrix4(n.matrixWorld));
    let c = t.ray.origin.distanceTo(mr);
    return c < t.near || c > t.far ? null : { distance: c, point: mr.clone(), object: n };
  }
  function gr(n, e, t, i, s, r, o, a, l, c) {
    (n.getVertexPosition(a, Yi), n.getVertexPosition(l, Ji), n.getVertexPosition(c, Zi));
    let h = Hu(n, e, t, i, Yi, Ji, Zi, pr);
    if (h) {
      (s &&
        (ur.fromBufferAttribute(s, a),
        dr.fromBufferAttribute(s, l),
        fr.fromBufferAttribute(s, c),
        (h.uv = Ki.getInterpolation(pr, Yi, Ji, Zi, ur, dr, fr, new Qe()))),
        r &&
          (ur.fromBufferAttribute(r, a),
          dr.fromBufferAttribute(r, l),
          fr.fromBufferAttribute(r, c),
          (h.uv1 = Ki.getInterpolation(pr, Yi, Ji, Zi, ur, dr, fr, new Qe())),
          (h.uv2 = h.uv1)),
        o &&
          (jl.fromBufferAttribute(o, a),
          Ql.fromBufferAttribute(o, l),
          Kl.fromBufferAttribute(o, c),
          (h.normal = Ki.getInterpolation(pr, Yi, Ji, Zi, jl, Ql, Kl, new z())),
          h.normal.dot(i.direction) > 0 && h.normal.multiplyScalar(-1)));
      let d = { a, b: l, c, normal: new z(), materialIndex: 0 };
      (Ki.getNormal(Yi, Ji, Zi, d.normal), (h.face = d));
    }
    return h;
  }
  var Ei = class n extends tn {
    constructor(e = 1, t = 1, i = 1, s = 1, r = 1, o = 1) {
      (super(),
        (this.type = "BoxGeometry"),
        (this.parameters = { width: e, height: t, depth: i, widthSegments: s, heightSegments: r, depthSegments: o }));
      let a = this;
      ((s = Math.floor(s)), (r = Math.floor(r)), (o = Math.floor(o)));
      let l = [],
        c = [],
        h = [],
        d = [],
        u = 0,
        p = 0;
      (g("z", "y", "x", -1, -1, i, t, e, o, r, 0),
        g("z", "y", "x", 1, -1, i, t, -e, o, r, 1),
        g("x", "z", "y", 1, 1, e, i, t, s, o, 2),
        g("x", "z", "y", 1, -1, e, i, -t, s, o, 3),
        g("x", "y", "z", 1, -1, e, t, i, s, r, 4),
        g("x", "y", "z", -1, -1, e, t, -i, s, r, 5),
        this.setIndex(l),
        this.setAttribute("position", new Ft(c, 3)),
        this.setAttribute("normal", new Ft(h, 3)),
        this.setAttribute("uv", new Ft(d, 2)));
      function g(v, m, f, y, x, _, M, E, S, L, b) {
        let A = _ / S,
          P = M / L,
          H = _ / 2,
          Y = M / 2,
          R = E / 2,
          I = S + 1,
          F = L + 1,
          Z = 0,
          V = 0,
          O = new z();
        for (let G = 0; G < F; G++) {
          let j = G * P - Y;
          for (let ne = 0; ne < I; ne++) {
            let $ = ne * A - H;
            ((O[v] = $ * y),
              (O[m] = j * x),
              (O[f] = R),
              c.push(O.x, O.y, O.z),
              (O[v] = 0),
              (O[m] = 0),
              (O[f] = E > 0 ? 1 : -1),
              h.push(O.x, O.y, O.z),
              d.push(ne / S),
              d.push(1 - G / L),
              (Z += 1));
          }
        }
        for (let G = 0; G < L; G++)
          for (let j = 0; j < S; j++) {
            let ne = u + j + I * G,
              $ = u + j + I * (G + 1),
              B = u + (j + 1) + I * (G + 1),
              q = u + (j + 1) + I * G;
            (l.push(ne, $, q), l.push($, B, q), (V += 6));
          }
        (a.addGroup(p, V, b), (p += V), (u += Z));
      }
    }
    copy(e) {
      return (super.copy(e), (this.parameters = Object.assign({}, e.parameters)), this);
    }
    static fromJSON(e) {
      return new n(e.width, e.height, e.depth, e.widthSegments, e.heightSegments, e.depthSegments);
    }
  };
  function us(n) {
    let e = {};
    for (let t in n) {
      e[t] = {};
      for (let i in n[t]) {
        let s = n[t][i];
        s &&
        (s.isColor ||
          s.isMatrix3 ||
          s.isMatrix4 ||
          s.isVector2 ||
          s.isVector3 ||
          s.isVector4 ||
          s.isTexture ||
          s.isQuaternion)
          ? s.isRenderTargetTexture
            ? (console.warn(
                "UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms().",
              ),
              (e[t][i] = null))
            : (e[t][i] = s.clone())
          : Array.isArray(s)
            ? (e[t][i] = s.slice())
            : (e[t][i] = s);
      }
    }
    return e;
  }
  function zt(n) {
    let e = {};
    for (let t = 0; t < n.length; t++) {
      let i = us(n[t]);
      for (let s in i) e[s] = i[s];
    }
    return e;
  }
  function Vu(n) {
    let e = [];
    for (let t = 0; t < n.length; t++) e.push(n[t].clone());
    return e;
  }
  function Bc(n) {
    return n.getRenderTarget() === null ? n.outputColorSpace : Ke.workingColorSpace;
  }
  var zu = { clone: us, merge: zt },
    Ou = `void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,
    ku = `void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,
    Ot = class extends cs {
      constructor(e) {
        (super(),
          (this.isShaderMaterial = !0),
          (this.type = "ShaderMaterial"),
          (this.defines = {}),
          (this.uniforms = {}),
          (this.uniformsGroups = []),
          (this.vertexShader = Ou),
          (this.fragmentShader = ku),
          (this.linewidth = 1),
          (this.wireframe = !1),
          (this.wireframeLinewidth = 1),
          (this.fog = !1),
          (this.lights = !1),
          (this.clipping = !1),
          (this.forceSinglePass = !0),
          (this.extensions = {
            derivatives: !1,
            fragDepth: !1,
            drawBuffers: !1,
            shaderTextureLOD: !1,
            clipCullDistance: !1,
          }),
          (this.defaultAttributeValues = { color: [1, 1, 1], uv: [0, 0], uv1: [0, 0] }),
          (this.index0AttributeName = void 0),
          (this.uniformsNeedUpdate = !1),
          (this.glslVersion = null),
          e !== void 0 && this.setValues(e));
      }
      copy(e) {
        return (
          super.copy(e),
          (this.fragmentShader = e.fragmentShader),
          (this.vertexShader = e.vertexShader),
          (this.uniforms = us(e.uniforms)),
          (this.uniformsGroups = Vu(e.uniformsGroups)),
          (this.defines = Object.assign({}, e.defines)),
          (this.wireframe = e.wireframe),
          (this.wireframeLinewidth = e.wireframeLinewidth),
          (this.fog = e.fog),
          (this.lights = e.lights),
          (this.clipping = e.clipping),
          (this.extensions = Object.assign({}, e.extensions)),
          (this.glslVersion = e.glslVersion),
          this
        );
      }
      toJSON(e) {
        let t = super.toJSON(e);
        ((t.glslVersion = this.glslVersion), (t.uniforms = {}));
        for (let s in this.uniforms) {
          let o = this.uniforms[s].value;
          o && o.isTexture
            ? (t.uniforms[s] = { type: "t", value: o.toJSON(e).uuid })
            : o && o.isColor
              ? (t.uniforms[s] = { type: "c", value: o.getHex() })
              : o && o.isVector2
                ? (t.uniforms[s] = { type: "v2", value: o.toArray() })
                : o && o.isVector3
                  ? (t.uniforms[s] = { type: "v3", value: o.toArray() })
                  : o && o.isVector4
                    ? (t.uniforms[s] = { type: "v4", value: o.toArray() })
                    : o && o.isMatrix3
                      ? (t.uniforms[s] = { type: "m3", value: o.toArray() })
                      : o && o.isMatrix4
                        ? (t.uniforms[s] = { type: "m4", value: o.toArray() })
                        : (t.uniforms[s] = { value: o });
        }
        (Object.keys(this.defines).length > 0 && (t.defines = this.defines),
          (t.vertexShader = this.vertexShader),
          (t.fragmentShader = this.fragmentShader),
          (t.lights = this.lights),
          (t.clipping = this.clipping));
        let i = {};
        for (let s in this.extensions) this.extensions[s] === !0 && (i[s] = !0);
        return (Object.keys(i).length > 0 && (t.extensions = i), t);
      }
    },
    Fr = class extends bn {
      constructor() {
        (super(),
          (this.isCamera = !0),
          (this.type = "Camera"),
          (this.matrixWorldInverse = new Bt()),
          (this.projectionMatrix = new Bt()),
          (this.projectionMatrixInverse = new Bt()),
          (this.coordinateSystem = zn));
      }
      copy(e, t) {
        return (
          super.copy(e, t),
          this.matrixWorldInverse.copy(e.matrixWorldInverse),
          this.projectionMatrix.copy(e.projectionMatrix),
          this.projectionMatrixInverse.copy(e.projectionMatrixInverse),
          (this.coordinateSystem = e.coordinateSystem),
          this
        );
      }
      getWorldDirection(e) {
        return super.getWorldDirection(e).negate();
      }
      updateMatrixWorld(e) {
        (super.updateMatrixWorld(e), this.matrixWorldInverse.copy(this.matrixWorld).invert());
      }
      updateWorldMatrix(e, t) {
        (super.updateWorldMatrix(e, t), this.matrixWorldInverse.copy(this.matrixWorld).invert());
      }
      clone() {
        return new this.constructor().copy(this);
      }
    },
    Dt = class extends Fr {
      constructor(e = 50, t = 1, i = 0.1, s = 2e3) {
        (super(),
          (this.isPerspectiveCamera = !0),
          (this.type = "PerspectiveCamera"),
          (this.fov = e),
          (this.zoom = 1),
          (this.near = i),
          (this.far = s),
          (this.focus = 10),
          (this.aspect = t),
          (this.view = null),
          (this.filmGauge = 35),
          (this.filmOffset = 0),
          this.updateProjectionMatrix());
      }
      copy(e, t) {
        return (
          super.copy(e, t),
          (this.fov = e.fov),
          (this.zoom = e.zoom),
          (this.near = e.near),
          (this.far = e.far),
          (this.focus = e.focus),
          (this.aspect = e.aspect),
          (this.view = e.view === null ? null : Object.assign({}, e.view)),
          (this.filmGauge = e.filmGauge),
          (this.filmOffset = e.filmOffset),
          this
        );
      }
      setFocalLength(e) {
        let t = (0.5 * this.getFilmHeight()) / e;
        ((this.fov = $a * 2 * Math.atan(t)), this.updateProjectionMatrix());
      }
      getFocalLength() {
        let e = Math.tan(ga * 0.5 * this.fov);
        return (0.5 * this.getFilmHeight()) / e;
      }
      getEffectiveFOV() {
        return $a * 2 * Math.atan(Math.tan(ga * 0.5 * this.fov) / this.zoom);
      }
      getFilmWidth() {
        return this.filmGauge * Math.min(this.aspect, 1);
      }
      getFilmHeight() {
        return this.filmGauge / Math.max(this.aspect, 1);
      }
      setViewOffset(e, t, i, s, r, o) {
        ((this.aspect = e / t),
          this.view === null &&
            (this.view = { enabled: !0, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: 0, width: 1, height: 1 }),
          (this.view.enabled = !0),
          (this.view.fullWidth = e),
          (this.view.fullHeight = t),
          (this.view.offsetX = i),
          (this.view.offsetY = s),
          (this.view.width = r),
          (this.view.height = o),
          this.updateProjectionMatrix());
      }
      clearViewOffset() {
        (this.view !== null && (this.view.enabled = !1), this.updateProjectionMatrix());
      }
      updateProjectionMatrix() {
        let e = this.near,
          t = (e * Math.tan(ga * 0.5 * this.fov)) / this.zoom,
          i = 2 * t,
          s = this.aspect * i,
          r = -0.5 * s,
          o = this.view;
        if (this.view !== null && this.view.enabled) {
          let l = o.fullWidth,
            c = o.fullHeight;
          ((r += (o.offsetX * s) / l), (t -= (o.offsetY * i) / c), (s *= o.width / l), (i *= o.height / c));
        }
        let a = this.filmOffset;
        (a !== 0 && (r += (e * a) / this.getFilmWidth()),
          this.projectionMatrix.makePerspective(r, r + s, t, t - i, e, this.far, this.coordinateSystem),
          this.projectionMatrixInverse.copy(this.projectionMatrix).invert());
      }
      toJSON(e) {
        let t = super.toJSON(e);
        return (
          (t.object.fov = this.fov),
          (t.object.zoom = this.zoom),
          (t.object.near = this.near),
          (t.object.far = this.far),
          (t.object.focus = this.focus),
          (t.object.aspect = this.aspect),
          this.view !== null && (t.object.view = Object.assign({}, this.view)),
          (t.object.filmGauge = this.filmGauge),
          (t.object.filmOffset = this.filmOffset),
          t
        );
      }
    },
    qi = -90,
    ji = 1,
    Fs = class extends bn {
      constructor(e, t, i) {
        (super(),
          (this.type = "CubeCamera"),
          (this.renderTarget = i),
          (this.coordinateSystem = null),
          (this.activeMipmapLevel = 0));
        let s = new Dt(qi, ji, e, t);
        ((s.layers = this.layers), this.add(s));
        let r = new Dt(qi, ji, e, t);
        ((r.layers = this.layers), this.add(r));
        let o = new Dt(qi, ji, e, t);
        ((o.layers = this.layers), this.add(o));
        let a = new Dt(qi, ji, e, t);
        ((a.layers = this.layers), this.add(a));
        let l = new Dt(qi, ji, e, t);
        ((l.layers = this.layers), this.add(l));
        let c = new Dt(qi, ji, e, t);
        ((c.layers = this.layers), this.add(c));
      }
      updateCoordinateSystem() {
        let e = this.coordinateSystem,
          t = this.children.concat(),
          [i, s, r, o, a, l] = t;
        for (let c of t) this.remove(c);
        if (e === zn)
          (i.up.set(0, 1, 0),
            i.lookAt(1, 0, 0),
            s.up.set(0, 1, 0),
            s.lookAt(-1, 0, 0),
            r.up.set(0, 0, -1),
            r.lookAt(0, 1, 0),
            o.up.set(0, 0, 1),
            o.lookAt(0, -1, 0),
            a.up.set(0, 1, 0),
            a.lookAt(0, 0, 1),
            l.up.set(0, 1, 0),
            l.lookAt(0, 0, -1));
        else if (e === wr)
          (i.up.set(0, -1, 0),
            i.lookAt(-1, 0, 0),
            s.up.set(0, -1, 0),
            s.lookAt(1, 0, 0),
            r.up.set(0, 0, 1),
            r.lookAt(0, 1, 0),
            o.up.set(0, 0, -1),
            o.lookAt(0, -1, 0),
            a.up.set(0, -1, 0),
            a.lookAt(0, 0, 1),
            l.up.set(0, -1, 0),
            l.lookAt(0, 0, -1));
        else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: " + e);
        for (let c of t) (this.add(c), c.updateMatrixWorld());
      }
      update(e, t) {
        this.parent === null && this.updateMatrixWorld();
        let { renderTarget: i, activeMipmapLevel: s } = this;
        this.coordinateSystem !== e.coordinateSystem &&
          ((this.coordinateSystem = e.coordinateSystem), this.updateCoordinateSystem());
        let [r, o, a, l, c, h] = this.children,
          d = e.getRenderTarget(),
          u = e.getActiveCubeFace(),
          p = e.getActiveMipmapLevel(),
          g = e.xr.enabled;
        e.xr.enabled = !1;
        let v = i.texture.generateMipmaps;
        ((i.texture.generateMipmaps = !1),
          e.setRenderTarget(i, 0, s),
          e.render(t, r),
          e.setRenderTarget(i, 1, s),
          e.render(t, o),
          e.setRenderTarget(i, 2, s),
          e.render(t, a),
          e.setRenderTarget(i, 3, s),
          e.render(t, l),
          e.setRenderTarget(i, 4, s),
          e.render(t, c),
          (i.texture.generateMipmaps = v),
          e.setRenderTarget(i, 5, s),
          e.render(t, h),
          e.setRenderTarget(d, u, p),
          (e.xr.enabled = g),
          (i.texture.needsPMREMUpdate = !0));
      }
    },
    Nr = class extends Kt {
      constructor(e, t, i, s, r, o, a, l, c, h) {
        ((e = e !== void 0 ? e : []),
          (t = t !== void 0 ? t : as),
          super(e, t, i, s, r, o, a, l, c, h),
          (this.isCubeTexture = !0),
          (this.flipY = !1));
      }
      get images() {
        return this.image;
      }
      set images(e) {
        this.image = e;
      }
    },
    Ns = class extends en {
      constructor(e = 1, t = {}) {
        (super(e, e, t), (this.isWebGLCubeRenderTarget = !0));
        let i = { width: e, height: e, depth: 1 },
          s = [i, i, i, i, i, i];
        (t.encoding !== void 0 &&
          (Ls("THREE.WebGLCubeRenderTarget: option.encoding has been replaced by option.colorSpace."),
          (t.colorSpace = t.encoding === Si ? Et : cn)),
          (this.texture = new Nr(
            s,
            t.mapping,
            t.wrapS,
            t.wrapT,
            t.magFilter,
            t.minFilter,
            t.format,
            t.type,
            t.anisotropy,
            t.colorSpace,
          )),
          (this.texture.isRenderTargetTexture = !0),
          (this.texture.generateMipmaps = t.generateMipmaps !== void 0 ? t.generateMipmaps : !1),
          (this.texture.minFilter = t.minFilter !== void 0 ? t.minFilter : Lt));
      }
      fromEquirectangularTexture(e, t) {
        ((this.texture.type = t.type),
          (this.texture.colorSpace = t.colorSpace),
          (this.texture.generateMipmaps = t.generateMipmaps),
          (this.texture.minFilter = t.minFilter),
          (this.texture.magFilter = t.magFilter));
        let i = {
            uniforms: { tEquirect: { value: null } },
            vertexShader: `

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,
            fragmentShader: `

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`,
          },
          s = new Ei(5, 5, 5),
          r = new Ot({
            name: "CubemapFromEquirect",
            uniforms: us(i.uniforms),
            vertexShader: i.vertexShader,
            fragmentShader: i.fragmentShader,
            side: It,
            blending: ni,
          });
        r.uniforms.tEquirect.value = t;
        let o = new lt(s, r),
          a = t.minFilter;
        return (
          t.minFilter === ri && (t.minFilter = Lt),
          new Fs(1, 10, this).update(e, o),
          (t.minFilter = a),
          o.geometry.dispose(),
          o.material.dispose(),
          this
        );
      }
      clear(e, t, i, s) {
        let r = e.getRenderTarget();
        for (let o = 0; o < 6; o++) (e.setRenderTarget(this, o), e.clear(t, i, s));
        e.setRenderTarget(r);
      }
    },
    Ia = new z(),
    Wu = new z(),
    Xu = new Ge(),
    Vn = class {
      constructor(e = new z(1, 0, 0), t = 0) {
        ((this.isPlane = !0), (this.normal = e), (this.constant = t));
      }
      set(e, t) {
        return (this.normal.copy(e), (this.constant = t), this);
      }
      setComponents(e, t, i, s) {
        return (this.normal.set(e, t, i), (this.constant = s), this);
      }
      setFromNormalAndCoplanarPoint(e, t) {
        return (this.normal.copy(e), (this.constant = -t.dot(this.normal)), this);
      }
      setFromCoplanarPoints(e, t, i) {
        let s = Ia.subVectors(i, t).cross(Wu.subVectors(e, t)).normalize();
        return (this.setFromNormalAndCoplanarPoint(s, e), this);
      }
      copy(e) {
        return (this.normal.copy(e.normal), (this.constant = e.constant), this);
      }
      normalize() {
        let e = 1 / this.normal.length();
        return (this.normal.multiplyScalar(e), (this.constant *= e), this);
      }
      negate() {
        return ((this.constant *= -1), this.normal.negate(), this);
      }
      distanceToPoint(e) {
        return this.normal.dot(e) + this.constant;
      }
      distanceToSphere(e) {
        return this.distanceToPoint(e.center) - e.radius;
      }
      projectPoint(e, t) {
        return t.copy(e).addScaledVector(this.normal, -this.distanceToPoint(e));
      }
      intersectLine(e, t) {
        let i = e.delta(Ia),
          s = this.normal.dot(i);
        if (s === 0) return this.distanceToPoint(e.start) === 0 ? t.copy(e.start) : null;
        let r = -(e.start.dot(this.normal) + this.constant) / s;
        return r < 0 || r > 1 ? null : t.copy(e.start).addScaledVector(i, r);
      }
      intersectsLine(e) {
        let t = this.distanceToPoint(e.start),
          i = this.distanceToPoint(e.end);
        return (t < 0 && i > 0) || (i < 0 && t > 0);
      }
      intersectsBox(e) {
        return e.intersectsPlane(this);
      }
      intersectsSphere(e) {
        return e.intersectsPlane(this);
      }
      coplanarPoint(e) {
        return e.copy(this.normal).multiplyScalar(-this.constant);
      }
      applyMatrix4(e, t) {
        let i = t || Xu.getNormalMatrix(e),
          s = this.coplanarPoint(Ia).applyMatrix4(e),
          r = this.normal.applyMatrix3(i).normalize();
        return ((this.constant = -s.dot(r)), this);
      }
      translate(e) {
        return ((this.constant -= e.dot(this.normal)), this);
      }
      equals(e) {
        return e.normal.equals(this.normal) && e.constant === this.constant;
      }
      clone() {
        return new this.constructor().copy(this);
      }
    },
    xi = new Bs(),
    xr = new z(),
    Hr = class {
      constructor(e = new Vn(), t = new Vn(), i = new Vn(), s = new Vn(), r = new Vn(), o = new Vn()) {
        this.planes = [e, t, i, s, r, o];
      }
      set(e, t, i, s, r, o) {
        let a = this.planes;
        return (a[0].copy(e), a[1].copy(t), a[2].copy(i), a[3].copy(s), a[4].copy(r), a[5].copy(o), this);
      }
      copy(e) {
        let t = this.planes;
        for (let i = 0; i < 6; i++) t[i].copy(e.planes[i]);
        return this;
      }
      setFromProjectionMatrix(e, t = zn) {
        let i = this.planes,
          s = e.elements,
          r = s[0],
          o = s[1],
          a = s[2],
          l = s[3],
          c = s[4],
          h = s[5],
          d = s[6],
          u = s[7],
          p = s[8],
          g = s[9],
          v = s[10],
          m = s[11],
          f = s[12],
          y = s[13],
          x = s[14],
          _ = s[15];
        if (
          (i[0].setComponents(l - r, u - c, m - p, _ - f).normalize(),
          i[1].setComponents(l + r, u + c, m + p, _ + f).normalize(),
          i[2].setComponents(l + o, u + h, m + g, _ + y).normalize(),
          i[3].setComponents(l - o, u - h, m - g, _ - y).normalize(),
          i[4].setComponents(l - a, u - d, m - v, _ - x).normalize(),
          t === zn)
        )
          i[5].setComponents(l + a, u + d, m + v, _ + x).normalize();
        else if (t === wr) i[5].setComponents(a, d, v, x).normalize();
        else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: " + t);
        return this;
      }
      intersectsObject(e) {
        if (e.boundingSphere !== void 0)
          (e.boundingSphere === null && e.computeBoundingSphere(),
            xi.copy(e.boundingSphere).applyMatrix4(e.matrixWorld));
        else {
          let t = e.geometry;
          (t.boundingSphere === null && t.computeBoundingSphere(),
            xi.copy(t.boundingSphere).applyMatrix4(e.matrixWorld));
        }
        return this.intersectsSphere(xi);
      }
      intersectsSprite(e) {
        return (
          xi.center.set(0, 0, 0),
          (xi.radius = 0.7071067811865476),
          xi.applyMatrix4(e.matrixWorld),
          this.intersectsSphere(xi)
        );
      }
      intersectsSphere(e) {
        let t = this.planes,
          i = e.center,
          s = -e.radius;
        for (let r = 0; r < 6; r++) if (t[r].distanceToPoint(i) < s) return !1;
        return !0;
      }
      intersectsBox(e) {
        let t = this.planes;
        for (let i = 0; i < 6; i++) {
          let s = t[i];
          if (
            ((xr.x = s.normal.x > 0 ? e.max.x : e.min.x),
            (xr.y = s.normal.y > 0 ? e.max.y : e.min.y),
            (xr.z = s.normal.z > 0 ? e.max.z : e.min.z),
            s.distanceToPoint(xr) < 0)
          )
            return !1;
        }
        return !0;
      }
      containsPoint(e) {
        let t = this.planes;
        for (let i = 0; i < 6; i++) if (t[i].distanceToPoint(e) < 0) return !1;
        return !0;
      }
      clone() {
        return new this.constructor().copy(this);
      }
    };
  function Fc() {
    let n = null,
      e = !1,
      t = null,
      i = null;
    function s(r, o) {
      (t(r, o), (i = n.requestAnimationFrame(s)));
    }
    return {
      start: function () {
        e !== !0 && t !== null && ((i = n.requestAnimationFrame(s)), (e = !0));
      },
      stop: function () {
        (n.cancelAnimationFrame(i), (e = !1));
      },
      setAnimationLoop: function (r) {
        t = r;
      },
      setContext: function (r) {
        n = r;
      },
    };
  }
  function Gu(n, e) {
    let t = e.isWebGL2,
      i = new WeakMap();
    function s(c, h) {
      let d = c.array,
        u = c.usage,
        p = d.byteLength,
        g = n.createBuffer();
      (n.bindBuffer(h, g), n.bufferData(h, d, u), c.onUploadCallback());
      let v;
      if (d instanceof Float32Array) v = n.FLOAT;
      else if (d instanceof Uint16Array)
        if (c.isFloat16BufferAttribute)
          if (t) v = n.HALF_FLOAT;
          else throw new Error("THREE.WebGLAttributes: Usage of Float16BufferAttribute requires WebGL2.");
        else v = n.UNSIGNED_SHORT;
      else if (d instanceof Int16Array) v = n.SHORT;
      else if (d instanceof Uint32Array) v = n.UNSIGNED_INT;
      else if (d instanceof Int32Array) v = n.INT;
      else if (d instanceof Int8Array) v = n.BYTE;
      else if (d instanceof Uint8Array) v = n.UNSIGNED_BYTE;
      else if (d instanceof Uint8ClampedArray) v = n.UNSIGNED_BYTE;
      else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: " + d);
      return { buffer: g, type: v, bytesPerElement: d.BYTES_PER_ELEMENT, version: c.version, size: p };
    }
    function r(c, h, d) {
      let u = h.array,
        p = h._updateRange,
        g = h.updateRanges;
      if ((n.bindBuffer(d, c), p.count === -1 && g.length === 0 && n.bufferSubData(d, 0, u), g.length !== 0)) {
        for (let v = 0, m = g.length; v < m; v++) {
          let f = g[v];
          t
            ? n.bufferSubData(d, f.start * u.BYTES_PER_ELEMENT, u, f.start, f.count)
            : n.bufferSubData(d, f.start * u.BYTES_PER_ELEMENT, u.subarray(f.start, f.start + f.count));
        }
        h.clearUpdateRanges();
      }
      (p.count !== -1 &&
        (t
          ? n.bufferSubData(d, p.offset * u.BYTES_PER_ELEMENT, u, p.offset, p.count)
          : n.bufferSubData(d, p.offset * u.BYTES_PER_ELEMENT, u.subarray(p.offset, p.offset + p.count)),
        (p.count = -1)),
        h.onUploadCallback());
    }
    function o(c) {
      return (c.isInterleavedBufferAttribute && (c = c.data), i.get(c));
    }
    function a(c) {
      c.isInterleavedBufferAttribute && (c = c.data);
      let h = i.get(c);
      h && (n.deleteBuffer(h.buffer), i.delete(c));
    }
    function l(c, h) {
      if (c.isGLBufferAttribute) {
        let u = i.get(c);
        (!u || u.version < c.version) &&
          i.set(c, { buffer: c.buffer, type: c.type, bytesPerElement: c.elementSize, version: c.version });
        return;
      }
      c.isInterleavedBufferAttribute && (c = c.data);
      let d = i.get(c);
      if (d === void 0) i.set(c, s(c, h));
      else if (d.version < c.version) {
        if (d.size !== c.array.byteLength)
          throw new Error(
            "THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.",
          );
        (r(d.buffer, c, h), (d.version = c.version));
      }
    }
    return { get: o, remove: a, update: l };
  }
  var kn = class n extends tn {
      constructor(e = 1, t = 1, i = 1, s = 1) {
        (super(),
          (this.type = "PlaneGeometry"),
          (this.parameters = { width: e, height: t, widthSegments: i, heightSegments: s }));
        let r = e / 2,
          o = t / 2,
          a = Math.floor(i),
          l = Math.floor(s),
          c = a + 1,
          h = l + 1,
          d = e / a,
          u = t / l,
          p = [],
          g = [],
          v = [],
          m = [];
        for (let f = 0; f < h; f++) {
          let y = f * u - o;
          for (let x = 0; x < c; x++) {
            let _ = x * d - r;
            (g.push(_, -y, 0), v.push(0, 0, 1), m.push(x / a), m.push(1 - f / l));
          }
        }
        for (let f = 0; f < l; f++)
          for (let y = 0; y < a; y++) {
            let x = y + c * f,
              _ = y + c * (f + 1),
              M = y + 1 + c * (f + 1),
              E = y + 1 + c * f;
            (p.push(x, _, E), p.push(_, M, E));
          }
        (this.setIndex(p),
          this.setAttribute("position", new Ft(g, 3)),
          this.setAttribute("normal", new Ft(v, 3)),
          this.setAttribute("uv", new Ft(m, 2)));
      }
      copy(e) {
        return (super.copy(e), (this.parameters = Object.assign({}, e.parameters)), this);
      }
      static fromJSON(e) {
        return new n(e.width, e.height, e.widthSegments, e.heightSegments);
      }
    },
    $u = `#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,
    Yu = `#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,
    Ju = `#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,
    Zu = `#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,
    qu = `#ifdef USE_ALPHATEST
	if ( diffuseColor.a < alphaTest ) discard;
#endif`,
    ju = `#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,
    Qu = `#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,
    Ku = `#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,
    ed = `#ifdef USE_BATCHING
	attribute float batchId;
	uniform highp sampler2D batchingTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,
    td = `#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( batchId );
#endif`,
    nd = `vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,
    id = `vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,
    sd = `float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,
    rd = `#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,
    ad = `#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,
    od = `#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#pragma unroll_loop_start
	for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
		plane = clippingPlanes[ i ];
		if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
	}
	#pragma unroll_loop_end
	#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
		bool clipped = true;
		#pragma unroll_loop_start
		for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
		}
		#pragma unroll_loop_end
		if ( clipped ) discard;
	#endif
#endif`,
    ld = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,
    cd = `#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,
    hd = `#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,
    ud = `#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,
    dd = `#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,
    fd = `#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
	varying vec3 vColor;
#endif`,
    pd = `#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif`,
    md = `#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
float luminance( const in vec3 rgb ) {
	const vec3 weights = vec3( 0.2126729, 0.7151522, 0.0721750 );
	return dot( weights, rgb );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,
    gd = `#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,
    xd = `vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,
    vd = `#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,
    _d = `#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,
    bd = `#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,
    Md = `#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,
    yd = "gl_FragColor = linearToOutputTexel( gl_FragColor );",
    Sd = `
const mat3 LINEAR_SRGB_TO_LINEAR_DISPLAY_P3 = mat3(
	vec3( 0.8224621, 0.177538, 0.0 ),
	vec3( 0.0331941, 0.9668058, 0.0 ),
	vec3( 0.0170827, 0.0723974, 0.9105199 )
);
const mat3 LINEAR_DISPLAY_P3_TO_LINEAR_SRGB = mat3(
	vec3( 1.2249401, - 0.2249404, 0.0 ),
	vec3( - 0.0420569, 1.0420571, 0.0 ),
	vec3( - 0.0196376, - 0.0786361, 1.0982735 )
);
vec4 LinearSRGBToLinearDisplayP3( in vec4 value ) {
	return vec4( value.rgb * LINEAR_SRGB_TO_LINEAR_DISPLAY_P3, value.a );
}
vec4 LinearDisplayP3ToLinearSRGB( in vec4 value ) {
	return vec4( value.rgb * LINEAR_DISPLAY_P3_TO_LINEAR_SRGB, value.a );
}
vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}
vec4 LinearToLinear( in vec4 value ) {
	return value;
}
vec4 LinearTosRGB( in vec4 value ) {
	return sRGBTransferOETF( value );
}`,
    Td = `#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,
    Ad = `#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,
    Ed = `#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,
    wd = `#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,
    Ud = `#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,
    Pd = `#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,
    Rd = `#ifdef USE_FOG
	varying float vFogDepth;
#endif`,
    Cd = `#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,
    Ld = `#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,
    Dd = `#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,
    Id = `#ifdef USE_LIGHTMAP
	vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
	vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
	reflectedLight.indirectDiffuse += lightMapIrradiance;
#endif`,
    Bd = `#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,
    Fd = `LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,
    Nd = `varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,
    Hd = `uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	#if defined ( LEGACY_LIGHTS )
		if ( cutoffDistance > 0.0 && decayExponent > 0.0 ) {
			return pow( saturate( - lightDistance / cutoffDistance + 1.0 ), decayExponent );
		}
		return 1.0;
	#else
		float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
		if ( cutoffDistance > 0.0 ) {
			distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
		}
		return distanceFalloff;
	#endif
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,
    Vd = `#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,
    zd = `ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,
    Od = `varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,
    kd = `BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,
    Wd = `varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,
    Xd = `PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,
    Gd = `struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,
    $d = `
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,
    Yd = `#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,
    Jd = `#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,
    Zd = `#if defined( USE_LOGDEPTHBUF ) && defined( USE_LOGDEPTHBUF_EXT )
	gl_FragDepthEXT = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,
    qd = `#if defined( USE_LOGDEPTHBUF ) && defined( USE_LOGDEPTHBUF_EXT )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,
    jd = `#ifdef USE_LOGDEPTHBUF
	#ifdef USE_LOGDEPTHBUF_EXT
		varying float vFragDepth;
		varying float vIsPerspective;
	#else
		uniform float logDepthBufFC;
	#endif
#endif`,
    Qd = `#ifdef USE_LOGDEPTHBUF
	#ifdef USE_LOGDEPTHBUF_EXT
		vFragDepth = 1.0 + gl_Position.w;
		vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
	#else
		if ( isPerspectiveMatrix( projectionMatrix ) ) {
			gl_Position.z = log2( max( EPSILON, gl_Position.w + 1.0 ) ) * logDepthBufFC - 1.0;
			gl_Position.z *= gl_Position.w;
		}
	#endif
#endif`,
    Kd = `#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = vec4( mix( pow( sampledDiffuseColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), sampledDiffuseColor.rgb * 0.0773993808, vec3( lessThanEqual( sampledDiffuseColor.rgb, vec3( 0.04045 ) ) ) ), sampledDiffuseColor.w );
	
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,
    ef = `#ifdef USE_MAP
	uniform sampler2D map;
#endif`,
    tf = `#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,
    nf = `#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,
    sf = `float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,
    rf = `#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,
    af = `#if defined( USE_MORPHCOLORS ) && defined( MORPHTARGETS_TEXTURE )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,
    of = `#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	#ifdef MORPHTARGETS_TEXTURE
		for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
			if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
		}
	#else
		objectNormal += morphNormal0 * morphTargetInfluences[ 0 ];
		objectNormal += morphNormal1 * morphTargetInfluences[ 1 ];
		objectNormal += morphNormal2 * morphTargetInfluences[ 2 ];
		objectNormal += morphNormal3 * morphTargetInfluences[ 3 ];
	#endif
#endif`,
    lf = `#ifdef USE_MORPHTARGETS
	uniform float morphTargetBaseInfluence;
	#ifdef MORPHTARGETS_TEXTURE
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
		uniform sampler2DArray morphTargetsTexture;
		uniform ivec2 morphTargetsTextureSize;
		vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
			int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
			int y = texelIndex / morphTargetsTextureSize.x;
			int x = texelIndex - y * morphTargetsTextureSize.x;
			ivec3 morphUV = ivec3( x, y, morphTargetIndex );
			return texelFetch( morphTargetsTexture, morphUV, 0 );
		}
	#else
		#ifndef USE_MORPHNORMALS
			uniform float morphTargetInfluences[ 8 ];
		#else
			uniform float morphTargetInfluences[ 4 ];
		#endif
	#endif
#endif`,
    cf = `#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	#ifdef MORPHTARGETS_TEXTURE
		for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
			if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
		}
	#else
		transformed += morphTarget0 * morphTargetInfluences[ 0 ];
		transformed += morphTarget1 * morphTargetInfluences[ 1 ];
		transformed += morphTarget2 * morphTargetInfluences[ 2 ];
		transformed += morphTarget3 * morphTargetInfluences[ 3 ];
		#ifndef USE_MORPHNORMALS
			transformed += morphTarget4 * morphTargetInfluences[ 4 ];
			transformed += morphTarget5 * morphTargetInfluences[ 5 ];
			transformed += morphTarget6 * morphTargetInfluences[ 6 ];
			transformed += morphTarget7 * morphTargetInfluences[ 7 ];
		#endif
	#endif
#endif`,
    hf = `float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,
    uf = `#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,
    df = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,
    ff = `#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,
    pf = `#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,
    mf = `#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,
    gf = `#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,
    xf = `#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,
    vf = `#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,
    _f = `#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,
    bf = `#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,
    Mf = `vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;
const vec3 PackFactors = vec3( 256. * 256. * 256., 256. * 256., 256. );
const vec4 UnpackFactors = UnpackDownscale / vec4( PackFactors, 1. );
const float ShiftRight8 = 1. / 256.;
vec4 packDepthToRGBA( const in float v ) {
	vec4 r = vec4( fract( v * PackFactors ), v );
	r.yzw -= r.xyz * ShiftRight8;	return r * PackUpscale;
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors );
}
vec2 packDepthToRG( in highp float v ) {
	return packDepthToRGBA( v ).yx;
}
float unpackRGToDepth( const in highp vec2 v ) {
	return unpackRGBAToDepth( vec4( v.xy, 0.0, 0.0 ) );
}
vec4 pack2HalfToRGBA( vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,
    yf = `#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,
    Sf = `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,
    Tf = `#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,
    Af = `#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,
    Ef = `float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,
    wf = `#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,
    Uf = `#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		return step( compare, unpackRGBAToDepth( texture2D( depths, uv ) ) );
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow (sampler2D shadow, vec2 uv, float compare ){
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		float hard_shadow = step( compare , distribution.x );
		if (hard_shadow != 1.0 ) {
			float distance = compare - distribution.x ;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return shadow;
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
		vec3 lightToPosition = shadowCoord.xyz;
		float dp = ( length( lightToPosition ) - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );		dp += shadowBias;
		vec3 bd3D = normalize( lightToPosition );
		#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
			vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
			return (
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
				texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
			) * ( 1.0 / 9.0 );
		#else
			return texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
		#endif
	}
#endif`,
    Pf = `#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,
    Rf = `#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,
    Cf = `float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,
    Lf = `#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,
    Df = `#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,
    If = `#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,
    Bf = `#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,
    Ff = `float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,
    Nf = `#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,
    Hf = `#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,
    Vf = `#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 OptimizedCineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color *= toneMappingExposure;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	return color;
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,
    zf = `#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,
    Of = `#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
		vec3 refractedRayExit = position + transmissionRay;
		vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
		vec2 refractionCoords = ndcPos.xy / ndcPos.w;
		refractionCoords += 1.0;
		refractionCoords /= 2.0;
		vec4 transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
		vec3 transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,
    kf = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,
    Wf = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,
    Xf = `#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,
    Gf = `#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,
    $f = `varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,
    Yf = `uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
    Jf = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,
    Zf = `#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
    qf = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,
    jf = `uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
    Qf = `#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,
    Kf = `#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( 1.0 );
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	float fragCoordZ = 0.5 * vHighPrecisionZW[0] / vHighPrecisionZW[1] + 0.5;
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#endif
}`,
    ep = `#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,
    tp = `#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( 1.0 );
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,
    np = `varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,
    ip = `uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,
    sp = `uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,
    rp = `uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,
    ap = `#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,
    op = `uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
    lp = `#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
    cp = `#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
    hp = `#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,
    up = `#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
    dp = `#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,
    fp = `#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), opacity );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,
    pp = `#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
    mp = `#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
    gp = `#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,
    xp = `#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
    vp = `#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
    _p = `#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec4 diffuseColor = vec4( diffuse, opacity );
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,
    bp = `uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,
    Mp = `uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,
    yp = `#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,
    Sp = `uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,
    Tp = `uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
	vec2 scale;
	scale.x = length( vec3( modelMatrix[ 0 ].x, modelMatrix[ 0 ].y, modelMatrix[ 0 ].z ) );
	scale.y = length( vec3( modelMatrix[ 1 ].x, modelMatrix[ 1 ].y, modelMatrix[ 1 ].z ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,
    Ap = `uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,
    ke = {
      alphahash_fragment: $u,
      alphahash_pars_fragment: Yu,
      alphamap_fragment: Ju,
      alphamap_pars_fragment: Zu,
      alphatest_fragment: qu,
      alphatest_pars_fragment: ju,
      aomap_fragment: Qu,
      aomap_pars_fragment: Ku,
      batching_pars_vertex: ed,
      batching_vertex: td,
      begin_vertex: nd,
      beginnormal_vertex: id,
      bsdfs: sd,
      iridescence_fragment: rd,
      bumpmap_pars_fragment: ad,
      clipping_planes_fragment: od,
      clipping_planes_pars_fragment: ld,
      clipping_planes_pars_vertex: cd,
      clipping_planes_vertex: hd,
      color_fragment: ud,
      color_pars_fragment: dd,
      color_pars_vertex: fd,
      color_vertex: pd,
      common: md,
      cube_uv_reflection_fragment: gd,
      defaultnormal_vertex: xd,
      displacementmap_pars_vertex: vd,
      displacementmap_vertex: _d,
      emissivemap_fragment: bd,
      emissivemap_pars_fragment: Md,
      colorspace_fragment: yd,
      colorspace_pars_fragment: Sd,
      envmap_fragment: Td,
      envmap_common_pars_fragment: Ad,
      envmap_pars_fragment: Ed,
      envmap_pars_vertex: wd,
      envmap_physical_pars_fragment: Vd,
      envmap_vertex: Ud,
      fog_vertex: Pd,
      fog_pars_vertex: Rd,
      fog_fragment: Cd,
      fog_pars_fragment: Ld,
      gradientmap_pars_fragment: Dd,
      lightmap_fragment: Id,
      lightmap_pars_fragment: Bd,
      lights_lambert_fragment: Fd,
      lights_lambert_pars_fragment: Nd,
      lights_pars_begin: Hd,
      lights_toon_fragment: zd,
      lights_toon_pars_fragment: Od,
      lights_phong_fragment: kd,
      lights_phong_pars_fragment: Wd,
      lights_physical_fragment: Xd,
      lights_physical_pars_fragment: Gd,
      lights_fragment_begin: $d,
      lights_fragment_maps: Yd,
      lights_fragment_end: Jd,
      logdepthbuf_fragment: Zd,
      logdepthbuf_pars_fragment: qd,
      logdepthbuf_pars_vertex: jd,
      logdepthbuf_vertex: Qd,
      map_fragment: Kd,
      map_pars_fragment: ef,
      map_particle_fragment: tf,
      map_particle_pars_fragment: nf,
      metalnessmap_fragment: sf,
      metalnessmap_pars_fragment: rf,
      morphcolor_vertex: af,
      morphnormal_vertex: of,
      morphtarget_pars_vertex: lf,
      morphtarget_vertex: cf,
      normal_fragment_begin: hf,
      normal_fragment_maps: uf,
      normal_pars_fragment: df,
      normal_pars_vertex: ff,
      normal_vertex: pf,
      normalmap_pars_fragment: mf,
      clearcoat_normal_fragment_begin: gf,
      clearcoat_normal_fragment_maps: xf,
      clearcoat_pars_fragment: vf,
      iridescence_pars_fragment: _f,
      opaque_fragment: bf,
      packing: Mf,
      premultiplied_alpha_fragment: yf,
      project_vertex: Sf,
      dithering_fragment: Tf,
      dithering_pars_fragment: Af,
      roughnessmap_fragment: Ef,
      roughnessmap_pars_fragment: wf,
      shadowmap_pars_fragment: Uf,
      shadowmap_pars_vertex: Pf,
      shadowmap_vertex: Rf,
      shadowmask_pars_fragment: Cf,
      skinbase_vertex: Lf,
      skinning_pars_vertex: Df,
      skinning_vertex: If,
      skinnormal_vertex: Bf,
      specularmap_fragment: Ff,
      specularmap_pars_fragment: Nf,
      tonemapping_fragment: Hf,
      tonemapping_pars_fragment: Vf,
      transmission_fragment: zf,
      transmission_pars_fragment: Of,
      uv_pars_fragment: kf,
      uv_pars_vertex: Wf,
      uv_vertex: Xf,
      worldpos_vertex: Gf,
      background_vert: $f,
      background_frag: Yf,
      backgroundCube_vert: Jf,
      backgroundCube_frag: Zf,
      cube_vert: qf,
      cube_frag: jf,
      depth_vert: Qf,
      depth_frag: Kf,
      distanceRGBA_vert: ep,
      distanceRGBA_frag: tp,
      equirect_vert: np,
      equirect_frag: ip,
      linedashed_vert: sp,
      linedashed_frag: rp,
      meshbasic_vert: ap,
      meshbasic_frag: op,
      meshlambert_vert: lp,
      meshlambert_frag: cp,
      meshmatcap_vert: hp,
      meshmatcap_frag: up,
      meshnormal_vert: dp,
      meshnormal_frag: fp,
      meshphong_vert: pp,
      meshphong_frag: mp,
      meshphysical_vert: gp,
      meshphysical_frag: xp,
      meshtoon_vert: vp,
      meshtoon_frag: _p,
      points_vert: bp,
      points_frag: Mp,
      shadow_vert: yp,
      shadow_frag: Sp,
      sprite_vert: Tp,
      sprite_frag: Ap,
    },
    ae = {
      common: {
        diffuse: { value: new je(16777215) },
        opacity: { value: 1 },
        map: { value: null },
        mapTransform: { value: new Ge() },
        alphaMap: { value: null },
        alphaMapTransform: { value: new Ge() },
        alphaTest: { value: 0 },
      },
      specularmap: { specularMap: { value: null }, specularMapTransform: { value: new Ge() } },
      envmap: {
        envMap: { value: null },
        flipEnvMap: { value: -1 },
        reflectivity: { value: 1 },
        ior: { value: 1.5 },
        refractionRatio: { value: 0.98 },
      },
      aomap: { aoMap: { value: null }, aoMapIntensity: { value: 1 }, aoMapTransform: { value: new Ge() } },
      lightmap: { lightMap: { value: null }, lightMapIntensity: { value: 1 }, lightMapTransform: { value: new Ge() } },
      bumpmap: { bumpMap: { value: null }, bumpMapTransform: { value: new Ge() }, bumpScale: { value: 1 } },
      normalmap: {
        normalMap: { value: null },
        normalMapTransform: { value: new Ge() },
        normalScale: { value: new Qe(1, 1) },
      },
      displacementmap: {
        displacementMap: { value: null },
        displacementMapTransform: { value: new Ge() },
        displacementScale: { value: 1 },
        displacementBias: { value: 0 },
      },
      emissivemap: { emissiveMap: { value: null }, emissiveMapTransform: { value: new Ge() } },
      metalnessmap: { metalnessMap: { value: null }, metalnessMapTransform: { value: new Ge() } },
      roughnessmap: { roughnessMap: { value: null }, roughnessMapTransform: { value: new Ge() } },
      gradientmap: { gradientMap: { value: null } },
      fog: {
        fogDensity: { value: 25e-5 },
        fogNear: { value: 1 },
        fogFar: { value: 2e3 },
        fogColor: { value: new je(16777215) },
      },
      lights: {
        ambientLightColor: { value: [] },
        lightProbe: { value: [] },
        directionalLights: { value: [], properties: { direction: {}, color: {} } },
        directionalLightShadows: {
          value: [],
          properties: { shadowBias: {}, shadowNormalBias: {}, shadowRadius: {}, shadowMapSize: {} },
        },
        directionalShadowMap: { value: [] },
        directionalShadowMatrix: { value: [] },
        spotLights: {
          value: [],
          properties: { color: {}, position: {}, direction: {}, distance: {}, coneCos: {}, penumbraCos: {}, decay: {} },
        },
        spotLightShadows: {
          value: [],
          properties: { shadowBias: {}, shadowNormalBias: {}, shadowRadius: {}, shadowMapSize: {} },
        },
        spotLightMap: { value: [] },
        spotShadowMap: { value: [] },
        spotLightMatrix: { value: [] },
        pointLights: { value: [], properties: { color: {}, position: {}, decay: {}, distance: {} } },
        pointLightShadows: {
          value: [],
          properties: {
            shadowBias: {},
            shadowNormalBias: {},
            shadowRadius: {},
            shadowMapSize: {},
            shadowCameraNear: {},
            shadowCameraFar: {},
          },
        },
        pointShadowMap: { value: [] },
        pointShadowMatrix: { value: [] },
        hemisphereLights: { value: [], properties: { direction: {}, skyColor: {}, groundColor: {} } },
        rectAreaLights: { value: [], properties: { color: {}, position: {}, width: {}, height: {} } },
        ltc_1: { value: null },
        ltc_2: { value: null },
      },
      points: {
        diffuse: { value: new je(16777215) },
        opacity: { value: 1 },
        size: { value: 1 },
        scale: { value: 1 },
        map: { value: null },
        alphaMap: { value: null },
        alphaMapTransform: { value: new Ge() },
        alphaTest: { value: 0 },
        uvTransform: { value: new Ge() },
      },
      sprite: {
        diffuse: { value: new je(16777215) },
        opacity: { value: 1 },
        center: { value: new Qe(0.5, 0.5) },
        rotation: { value: 0 },
        map: { value: null },
        mapTransform: { value: new Ge() },
        alphaMap: { value: null },
        alphaMapTransform: { value: new Ge() },
        alphaTest: { value: 0 },
      },
    },
    En = {
      basic: {
        uniforms: zt([ae.common, ae.specularmap, ae.envmap, ae.aomap, ae.lightmap, ae.fog]),
        vertexShader: ke.meshbasic_vert,
        fragmentShader: ke.meshbasic_frag,
      },
      lambert: {
        uniforms: zt([
          ae.common,
          ae.specularmap,
          ae.envmap,
          ae.aomap,
          ae.lightmap,
          ae.emissivemap,
          ae.bumpmap,
          ae.normalmap,
          ae.displacementmap,
          ae.fog,
          ae.lights,
          { emissive: { value: new je(0) } },
        ]),
        vertexShader: ke.meshlambert_vert,
        fragmentShader: ke.meshlambert_frag,
      },
      phong: {
        uniforms: zt([
          ae.common,
          ae.specularmap,
          ae.envmap,
          ae.aomap,
          ae.lightmap,
          ae.emissivemap,
          ae.bumpmap,
          ae.normalmap,
          ae.displacementmap,
          ae.fog,
          ae.lights,
          { emissive: { value: new je(0) }, specular: { value: new je(1118481) }, shininess: { value: 30 } },
        ]),
        vertexShader: ke.meshphong_vert,
        fragmentShader: ke.meshphong_frag,
      },
      standard: {
        uniforms: zt([
          ae.common,
          ae.envmap,
          ae.aomap,
          ae.lightmap,
          ae.emissivemap,
          ae.bumpmap,
          ae.normalmap,
          ae.displacementmap,
          ae.roughnessmap,
          ae.metalnessmap,
          ae.fog,
          ae.lights,
          {
            emissive: { value: new je(0) },
            roughness: { value: 1 },
            metalness: { value: 0 },
            envMapIntensity: { value: 1 },
          },
        ]),
        vertexShader: ke.meshphysical_vert,
        fragmentShader: ke.meshphysical_frag,
      },
      toon: {
        uniforms: zt([
          ae.common,
          ae.aomap,
          ae.lightmap,
          ae.emissivemap,
          ae.bumpmap,
          ae.normalmap,
          ae.displacementmap,
          ae.gradientmap,
          ae.fog,
          ae.lights,
          { emissive: { value: new je(0) } },
        ]),
        vertexShader: ke.meshtoon_vert,
        fragmentShader: ke.meshtoon_frag,
      },
      matcap: {
        uniforms: zt([ae.common, ae.bumpmap, ae.normalmap, ae.displacementmap, ae.fog, { matcap: { value: null } }]),
        vertexShader: ke.meshmatcap_vert,
        fragmentShader: ke.meshmatcap_frag,
      },
      points: { uniforms: zt([ae.points, ae.fog]), vertexShader: ke.points_vert, fragmentShader: ke.points_frag },
      dashed: {
        uniforms: zt([ae.common, ae.fog, { scale: { value: 1 }, dashSize: { value: 1 }, totalSize: { value: 2 } }]),
        vertexShader: ke.linedashed_vert,
        fragmentShader: ke.linedashed_frag,
      },
      depth: {
        uniforms: zt([ae.common, ae.displacementmap]),
        vertexShader: ke.depth_vert,
        fragmentShader: ke.depth_frag,
      },
      normal: {
        uniforms: zt([ae.common, ae.bumpmap, ae.normalmap, ae.displacementmap, { opacity: { value: 1 } }]),
        vertexShader: ke.meshnormal_vert,
        fragmentShader: ke.meshnormal_frag,
      },
      sprite: { uniforms: zt([ae.sprite, ae.fog]), vertexShader: ke.sprite_vert, fragmentShader: ke.sprite_frag },
      background: {
        uniforms: { uvTransform: { value: new Ge() }, t2D: { value: null }, backgroundIntensity: { value: 1 } },
        vertexShader: ke.background_vert,
        fragmentShader: ke.background_frag,
      },
      backgroundCube: {
        uniforms: {
          envMap: { value: null },
          flipEnvMap: { value: -1 },
          backgroundBlurriness: { value: 0 },
          backgroundIntensity: { value: 1 },
        },
        vertexShader: ke.backgroundCube_vert,
        fragmentShader: ke.backgroundCube_frag,
      },
      cube: {
        uniforms: { tCube: { value: null }, tFlip: { value: -1 }, opacity: { value: 1 } },
        vertexShader: ke.cube_vert,
        fragmentShader: ke.cube_frag,
      },
      equirect: {
        uniforms: { tEquirect: { value: null } },
        vertexShader: ke.equirect_vert,
        fragmentShader: ke.equirect_frag,
      },
      distanceRGBA: {
        uniforms: zt([
          ae.common,
          ae.displacementmap,
          { referencePosition: { value: new z() }, nearDistance: { value: 1 }, farDistance: { value: 1e3 } },
        ]),
        vertexShader: ke.distanceRGBA_vert,
        fragmentShader: ke.distanceRGBA_frag,
      },
      shadow: {
        uniforms: zt([ae.lights, ae.fog, { color: { value: new je(0) }, opacity: { value: 1 } }]),
        vertexShader: ke.shadow_vert,
        fragmentShader: ke.shadow_frag,
      },
    };
  En.physical = {
    uniforms: zt([
      En.standard.uniforms,
      {
        clearcoat: { value: 0 },
        clearcoatMap: { value: null },
        clearcoatMapTransform: { value: new Ge() },
        clearcoatNormalMap: { value: null },
        clearcoatNormalMapTransform: { value: new Ge() },
        clearcoatNormalScale: { value: new Qe(1, 1) },
        clearcoatRoughness: { value: 0 },
        clearcoatRoughnessMap: { value: null },
        clearcoatRoughnessMapTransform: { value: new Ge() },
        iridescence: { value: 0 },
        iridescenceMap: { value: null },
        iridescenceMapTransform: { value: new Ge() },
        iridescenceIOR: { value: 1.3 },
        iridescenceThicknessMinimum: { value: 100 },
        iridescenceThicknessMaximum: { value: 400 },
        iridescenceThicknessMap: { value: null },
        iridescenceThicknessMapTransform: { value: new Ge() },
        sheen: { value: 0 },
        sheenColor: { value: new je(0) },
        sheenColorMap: { value: null },
        sheenColorMapTransform: { value: new Ge() },
        sheenRoughness: { value: 1 },
        sheenRoughnessMap: { value: null },
        sheenRoughnessMapTransform: { value: new Ge() },
        transmission: { value: 0 },
        transmissionMap: { value: null },
        transmissionMapTransform: { value: new Ge() },
        transmissionSamplerSize: { value: new Qe() },
        transmissionSamplerMap: { value: null },
        thickness: { value: 0 },
        thicknessMap: { value: null },
        thicknessMapTransform: { value: new Ge() },
        attenuationDistance: { value: 0 },
        attenuationColor: { value: new je(0) },
        specularColor: { value: new je(1, 1, 1) },
        specularColorMap: { value: null },
        specularColorMapTransform: { value: new Ge() },
        specularIntensity: { value: 1 },
        specularIntensityMap: { value: null },
        specularIntensityMapTransform: { value: new Ge() },
        anisotropyVector: { value: new Qe() },
        anisotropyMap: { value: null },
        anisotropyMapTransform: { value: new Ge() },
      },
    ]),
    vertexShader: ke.meshphysical_vert,
    fragmentShader: ke.meshphysical_frag,
  };
  var vr = { r: 0, b: 0, g: 0 };
  function Ep(n, e, t, i, s, r, o) {
    let a = new je(0),
      l = r === !0 ? 0 : 1,
      c,
      h,
      d = null,
      u = 0,
      p = null;
    function g(m, f) {
      let y = !1,
        x = f.isScene === !0 ? f.background : null;
      (x && x.isTexture && (x = (f.backgroundBlurriness > 0 ? t : e).get(x)),
        x === null ? v(a, l) : x && x.isColor && (v(x, 1), (y = !0)));
      let _ = n.xr.getEnvironmentBlendMode();
      (_ === "additive"
        ? i.buffers.color.setClear(0, 0, 0, 1, o)
        : _ === "alpha-blend" && i.buffers.color.setClear(0, 0, 0, 0, o),
        (n.autoClear || y) && n.clear(n.autoClearColor, n.autoClearDepth, n.autoClearStencil),
        x && (x.isCubeTexture || x.mapping === kr)
          ? (h === void 0 &&
              ((h = new lt(
                new Ei(1, 1, 1),
                new Ot({
                  name: "BackgroundCubeMaterial",
                  uniforms: us(En.backgroundCube.uniforms),
                  vertexShader: En.backgroundCube.vertexShader,
                  fragmentShader: En.backgroundCube.fragmentShader,
                  side: It,
                  depthTest: !1,
                  depthWrite: !1,
                  fog: !1,
                }),
              )),
              h.geometry.deleteAttribute("normal"),
              h.geometry.deleteAttribute("uv"),
              (h.onBeforeRender = function (M, E, S) {
                this.matrixWorld.copyPosition(S.matrixWorld);
              }),
              Object.defineProperty(h.material, "envMap", {
                get: function () {
                  return this.uniforms.envMap.value;
                },
              }),
              s.update(h)),
            (h.material.uniforms.envMap.value = x),
            (h.material.uniforms.flipEnvMap.value = x.isCubeTexture && x.isRenderTargetTexture === !1 ? -1 : 1),
            (h.material.uniforms.backgroundBlurriness.value = f.backgroundBlurriness),
            (h.material.uniforms.backgroundIntensity.value = f.backgroundIntensity),
            (h.material.toneMapped = Ke.getTransfer(x.colorSpace) !== st),
            (d !== x || u !== x.version || p !== n.toneMapping) &&
              ((h.material.needsUpdate = !0), (d = x), (u = x.version), (p = n.toneMapping)),
            h.layers.enableAll(),
            m.unshift(h, h.geometry, h.material, 0, 0, null))
          : x &&
            x.isTexture &&
            (c === void 0 &&
              ((c = new lt(
                new kn(2, 2),
                new Ot({
                  name: "BackgroundMaterial",
                  uniforms: us(En.background.uniforms),
                  vertexShader: En.background.vertexShader,
                  fragmentShader: En.background.fragmentShader,
                  side: wn,
                  depthTest: !1,
                  depthWrite: !1,
                  fog: !1,
                }),
              )),
              c.geometry.deleteAttribute("normal"),
              Object.defineProperty(c.material, "map", {
                get: function () {
                  return this.uniforms.t2D.value;
                },
              }),
              s.update(c)),
            (c.material.uniforms.t2D.value = x),
            (c.material.uniforms.backgroundIntensity.value = f.backgroundIntensity),
            (c.material.toneMapped = Ke.getTransfer(x.colorSpace) !== st),
            x.matrixAutoUpdate === !0 && x.updateMatrix(),
            c.material.uniforms.uvTransform.value.copy(x.matrix),
            (d !== x || u !== x.version || p !== n.toneMapping) &&
              ((c.material.needsUpdate = !0), (d = x), (u = x.version), (p = n.toneMapping)),
            c.layers.enableAll(),
            m.unshift(c, c.geometry, c.material, 0, 0, null)));
    }
    function v(m, f) {
      (m.getRGB(vr, Bc(n)), i.buffers.color.setClear(vr.r, vr.g, vr.b, f, o));
    }
    return {
      getClearColor: function () {
        return a;
      },
      setClearColor: function (m, f = 1) {
        (a.set(m), (l = f), v(a, l));
      },
      getClearAlpha: function () {
        return l;
      },
      setClearAlpha: function (m) {
        ((l = m), v(a, l));
      },
      render: g,
    };
  }
  function wp(n, e, t, i) {
    let s = n.getParameter(n.MAX_VERTEX_ATTRIBS),
      r = i.isWebGL2 ? null : e.get("OES_vertex_array_object"),
      o = i.isWebGL2 || r !== null,
      a = {},
      l = m(null),
      c = l,
      h = !1;
    function d(R, I, F, Z, V) {
      let O = !1;
      if (o) {
        let G = v(Z, F, I);
        (c !== G && ((c = G), p(c.object)), (O = f(R, Z, F, V)), O && y(R, Z, F, V));
      } else {
        let G = I.wireframe === !0;
        (c.geometry !== Z.id || c.program !== F.id || c.wireframe !== G) &&
          ((c.geometry = Z.id), (c.program = F.id), (c.wireframe = G), (O = !0));
      }
      (V !== null && t.update(V, n.ELEMENT_ARRAY_BUFFER),
        (O || h) && ((h = !1), L(R, I, F, Z), V !== null && n.bindBuffer(n.ELEMENT_ARRAY_BUFFER, t.get(V).buffer)));
    }
    function u() {
      return i.isWebGL2 ? n.createVertexArray() : r.createVertexArrayOES();
    }
    function p(R) {
      return i.isWebGL2 ? n.bindVertexArray(R) : r.bindVertexArrayOES(R);
    }
    function g(R) {
      return i.isWebGL2 ? n.deleteVertexArray(R) : r.deleteVertexArrayOES(R);
    }
    function v(R, I, F) {
      let Z = F.wireframe === !0,
        V = a[R.id];
      V === void 0 && ((V = {}), (a[R.id] = V));
      let O = V[I.id];
      O === void 0 && ((O = {}), (V[I.id] = O));
      let G = O[Z];
      return (G === void 0 && ((G = m(u())), (O[Z] = G)), G);
    }
    function m(R) {
      let I = [],
        F = [],
        Z = [];
      for (let V = 0; V < s; V++) ((I[V] = 0), (F[V] = 0), (Z[V] = 0));
      return {
        geometry: null,
        program: null,
        wireframe: !1,
        newAttributes: I,
        enabledAttributes: F,
        attributeDivisors: Z,
        object: R,
        attributes: {},
        index: null,
      };
    }
    function f(R, I, F, Z) {
      let V = c.attributes,
        O = I.attributes,
        G = 0,
        j = F.getAttributes();
      for (let ne in j)
        if (j[ne].location >= 0) {
          let B = V[ne],
            q = O[ne];
          if (
            (q === void 0 &&
              (ne === "instanceMatrix" && R.instanceMatrix && (q = R.instanceMatrix),
              ne === "instanceColor" && R.instanceColor && (q = R.instanceColor)),
            B === void 0 || B.attribute !== q || (q && B.data !== q.data))
          )
            return !0;
          G++;
        }
      return c.attributesNum !== G || c.index !== Z;
    }
    function y(R, I, F, Z) {
      let V = {},
        O = I.attributes,
        G = 0,
        j = F.getAttributes();
      for (let ne in j)
        if (j[ne].location >= 0) {
          let B = O[ne];
          B === void 0 &&
            (ne === "instanceMatrix" && R.instanceMatrix && (B = R.instanceMatrix),
            ne === "instanceColor" && R.instanceColor && (B = R.instanceColor));
          let q = {};
          ((q.attribute = B), B && B.data && (q.data = B.data), (V[ne] = q), G++);
        }
      ((c.attributes = V), (c.attributesNum = G), (c.index = Z));
    }
    function x() {
      let R = c.newAttributes;
      for (let I = 0, F = R.length; I < F; I++) R[I] = 0;
    }
    function _(R) {
      M(R, 0);
    }
    function M(R, I) {
      let F = c.newAttributes,
        Z = c.enabledAttributes,
        V = c.attributeDivisors;
      ((F[R] = 1),
        Z[R] === 0 && (n.enableVertexAttribArray(R), (Z[R] = 1)),
        V[R] !== I &&
          ((i.isWebGL2 ? n : e.get("ANGLE_instanced_arrays"))[
            i.isWebGL2 ? "vertexAttribDivisor" : "vertexAttribDivisorANGLE"
          ](R, I),
          (V[R] = I)));
    }
    function E() {
      let R = c.newAttributes,
        I = c.enabledAttributes;
      for (let F = 0, Z = I.length; F < Z; F++) I[F] !== R[F] && (n.disableVertexAttribArray(F), (I[F] = 0));
    }
    function S(R, I, F, Z, V, O, G) {
      G === !0 ? n.vertexAttribIPointer(R, I, F, V, O) : n.vertexAttribPointer(R, I, F, Z, V, O);
    }
    function L(R, I, F, Z) {
      if (
        i.isWebGL2 === !1 &&
        (R.isInstancedMesh || Z.isInstancedBufferGeometry) &&
        e.get("ANGLE_instanced_arrays") === null
      )
        return;
      x();
      let V = Z.attributes,
        O = F.getAttributes(),
        G = I.defaultAttributeValues;
      for (let j in O) {
        let ne = O[j];
        if (ne.location >= 0) {
          let $ = V[j];
          if (
            ($ === void 0 &&
              (j === "instanceMatrix" && R.instanceMatrix && ($ = R.instanceMatrix),
              j === "instanceColor" && R.instanceColor && ($ = R.instanceColor)),
            $ !== void 0)
          ) {
            let B = $.normalized,
              q = $.itemSize,
              oe = t.get($);
            if (oe === void 0) continue;
            let se = oe.buffer,
              he = oe.type,
              Te = oe.bytesPerElement,
              ye = i.isWebGL2 === !0 && (he === n.INT || he === n.UNSIGNED_INT || $.gpuType === Tc);
            if ($.isInterleavedBufferAttribute) {
              let ue = $.data,
                C = ue.stride,
                Le = $.offset;
              if (ue.isInstancedInterleavedBuffer) {
                for (let pe = 0; pe < ne.locationSize; pe++) M(ne.location + pe, ue.meshPerAttribute);
                R.isInstancedMesh !== !0 &&
                  Z._maxInstanceCount === void 0 &&
                  (Z._maxInstanceCount = ue.meshPerAttribute * ue.count);
              } else for (let pe = 0; pe < ne.locationSize; pe++) _(ne.location + pe);
              n.bindBuffer(n.ARRAY_BUFFER, se);
              for (let pe = 0; pe < ne.locationSize; pe++)
                S(ne.location + pe, q / ne.locationSize, he, B, C * Te, (Le + (q / ne.locationSize) * pe) * Te, ye);
            } else {
              if ($.isInstancedBufferAttribute) {
                for (let ue = 0; ue < ne.locationSize; ue++) M(ne.location + ue, $.meshPerAttribute);
                R.isInstancedMesh !== !0 &&
                  Z._maxInstanceCount === void 0 &&
                  (Z._maxInstanceCount = $.meshPerAttribute * $.count);
              } else for (let ue = 0; ue < ne.locationSize; ue++) _(ne.location + ue);
              n.bindBuffer(n.ARRAY_BUFFER, se);
              for (let ue = 0; ue < ne.locationSize; ue++)
                S(ne.location + ue, q / ne.locationSize, he, B, q * Te, (q / ne.locationSize) * ue * Te, ye);
            }
          } else if (G !== void 0) {
            let B = G[j];
            if (B !== void 0)
              switch (B.length) {
                case 2:
                  n.vertexAttrib2fv(ne.location, B);
                  break;
                case 3:
                  n.vertexAttrib3fv(ne.location, B);
                  break;
                case 4:
                  n.vertexAttrib4fv(ne.location, B);
                  break;
                default:
                  n.vertexAttrib1fv(ne.location, B);
              }
          }
        }
      }
      E();
    }
    function b() {
      H();
      for (let R in a) {
        let I = a[R];
        for (let F in I) {
          let Z = I[F];
          for (let V in Z) (g(Z[V].object), delete Z[V]);
          delete I[F];
        }
        delete a[R];
      }
    }
    function A(R) {
      if (a[R.id] === void 0) return;
      let I = a[R.id];
      for (let F in I) {
        let Z = I[F];
        for (let V in Z) (g(Z[V].object), delete Z[V]);
        delete I[F];
      }
      delete a[R.id];
    }
    function P(R) {
      for (let I in a) {
        let F = a[I];
        if (F[R.id] === void 0) continue;
        let Z = F[R.id];
        for (let V in Z) (g(Z[V].object), delete Z[V]);
        delete F[R.id];
      }
    }
    function H() {
      (Y(), (h = !0), c !== l && ((c = l), p(c.object)));
    }
    function Y() {
      ((l.geometry = null), (l.program = null), (l.wireframe = !1));
    }
    return {
      setup: d,
      reset: H,
      resetDefaultState: Y,
      dispose: b,
      releaseStatesOfGeometry: A,
      releaseStatesOfProgram: P,
      initAttributes: x,
      enableAttribute: _,
      disableUnusedAttributes: E,
    };
  }
  function Up(n, e, t, i) {
    let s = i.isWebGL2,
      r;
    function o(h) {
      r = h;
    }
    function a(h, d) {
      (n.drawArrays(r, h, d), t.update(d, r, 1));
    }
    function l(h, d, u) {
      if (u === 0) return;
      let p, g;
      if (s) ((p = n), (g = "drawArraysInstanced"));
      else if (((p = e.get("ANGLE_instanced_arrays")), (g = "drawArraysInstancedANGLE"), p === null)) {
        console.error(
          "THREE.WebGLBufferRenderer: using THREE.InstancedBufferGeometry but hardware does not support extension ANGLE_instanced_arrays.",
        );
        return;
      }
      (p[g](r, h, d, u), t.update(d, r, u));
    }
    function c(h, d, u) {
      if (u === 0) return;
      let p = e.get("WEBGL_multi_draw");
      if (p === null) for (let g = 0; g < u; g++) this.render(h[g], d[g]);
      else {
        p.multiDrawArraysWEBGL(r, h, 0, d, 0, u);
        let g = 0;
        for (let v = 0; v < u; v++) g += d[v];
        t.update(g, r, 1);
      }
    }
    ((this.setMode = o), (this.render = a), (this.renderInstances = l), (this.renderMultiDraw = c));
  }
  function Pp(n, e, t) {
    let i;
    function s() {
      if (i !== void 0) return i;
      if (e.has("EXT_texture_filter_anisotropic") === !0) {
        let S = e.get("EXT_texture_filter_anisotropic");
        i = n.getParameter(S.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      } else i = 0;
      return i;
    }
    function r(S) {
      if (S === "highp") {
        if (
          n.getShaderPrecisionFormat(n.VERTEX_SHADER, n.HIGH_FLOAT).precision > 0 &&
          n.getShaderPrecisionFormat(n.FRAGMENT_SHADER, n.HIGH_FLOAT).precision > 0
        )
          return "highp";
        S = "mediump";
      }
      return S === "mediump" &&
        n.getShaderPrecisionFormat(n.VERTEX_SHADER, n.MEDIUM_FLOAT).precision > 0 &&
        n.getShaderPrecisionFormat(n.FRAGMENT_SHADER, n.MEDIUM_FLOAT).precision > 0
        ? "mediump"
        : "lowp";
    }
    let o = typeof WebGL2RenderingContext < "u" && n.constructor.name === "WebGL2RenderingContext",
      a = t.precision !== void 0 ? t.precision : "highp",
      l = r(a);
    l !== a && (console.warn("THREE.WebGLRenderer:", a, "not supported, using", l, "instead."), (a = l));
    let c = o || e.has("WEBGL_draw_buffers"),
      h = t.logarithmicDepthBuffer === !0,
      d = n.getParameter(n.MAX_TEXTURE_IMAGE_UNITS),
      u = n.getParameter(n.MAX_VERTEX_TEXTURE_IMAGE_UNITS),
      p = n.getParameter(n.MAX_TEXTURE_SIZE),
      g = n.getParameter(n.MAX_CUBE_MAP_TEXTURE_SIZE),
      v = n.getParameter(n.MAX_VERTEX_ATTRIBS),
      m = n.getParameter(n.MAX_VERTEX_UNIFORM_VECTORS),
      f = n.getParameter(n.MAX_VARYING_VECTORS),
      y = n.getParameter(n.MAX_FRAGMENT_UNIFORM_VECTORS),
      x = u > 0,
      _ = o || e.has("OES_texture_float"),
      M = x && _,
      E = o ? n.getParameter(n.MAX_SAMPLES) : 0;
    return {
      isWebGL2: o,
      drawBuffers: c,
      getMaxAnisotropy: s,
      getMaxPrecision: r,
      precision: a,
      logarithmicDepthBuffer: h,
      maxTextures: d,
      maxVertexTextures: u,
      maxTextureSize: p,
      maxCubemapSize: g,
      maxAttributes: v,
      maxVertexUniforms: m,
      maxVaryings: f,
      maxFragmentUniforms: y,
      vertexTextures: x,
      floatFragmentTextures: _,
      floatVertexTextures: M,
      maxSamples: E,
    };
  }
  function Rp(n) {
    let e = this,
      t = null,
      i = 0,
      s = !1,
      r = !1,
      o = new Vn(),
      a = new Ge(),
      l = { value: null, needsUpdate: !1 };
    ((this.uniform = l),
      (this.numPlanes = 0),
      (this.numIntersection = 0),
      (this.init = function (d, u) {
        let p = d.length !== 0 || u || i !== 0 || s;
        return ((s = u), (i = d.length), p);
      }),
      (this.beginShadows = function () {
        ((r = !0), h(null));
      }),
      (this.endShadows = function () {
        r = !1;
      }),
      (this.setGlobalState = function (d, u) {
        t = h(d, u, 0);
      }),
      (this.setState = function (d, u, p) {
        let g = d.clippingPlanes,
          v = d.clipIntersection,
          m = d.clipShadows,
          f = n.get(d);
        if (!s || g === null || g.length === 0 || (r && !m)) r ? h(null) : c();
        else {
          let y = r ? 0 : i,
            x = y * 4,
            _ = f.clippingState || null;
          ((l.value = _), (_ = h(g, u, x, p)));
          for (let M = 0; M !== x; ++M) _[M] = t[M];
          ((f.clippingState = _), (this.numIntersection = v ? this.numPlanes : 0), (this.numPlanes += y));
        }
      }));
    function c() {
      (l.value !== t && ((l.value = t), (l.needsUpdate = i > 0)), (e.numPlanes = i), (e.numIntersection = 0));
    }
    function h(d, u, p, g) {
      let v = d !== null ? d.length : 0,
        m = null;
      if (v !== 0) {
        if (((m = l.value), g !== !0 || m === null)) {
          let f = p + v * 4,
            y = u.matrixWorldInverse;
          (a.getNormalMatrix(y), (m === null || m.length < f) && (m = new Float32Array(f)));
          for (let x = 0, _ = p; x !== v; ++x, _ += 4)
            (o.copy(d[x]).applyMatrix4(y, a), o.normal.toArray(m, _), (m[_ + 3] = o.constant));
        }
        ((l.value = m), (l.needsUpdate = !0));
      }
      return ((e.numPlanes = v), (e.numIntersection = 0), m);
    }
  }
  function Cp(n) {
    let e = new WeakMap();
    function t(o, a) {
      return (a === ka ? (o.mapping = as) : a === Wa && (o.mapping = os), o);
    }
    function i(o) {
      if (o && o.isTexture) {
        let a = o.mapping;
        if (a === ka || a === Wa)
          if (e.has(o)) {
            let l = e.get(o).texture;
            return t(l, o.mapping);
          } else {
            let l = o.image;
            if (l && l.height > 0) {
              let c = new Ns(l.height / 2);
              return (
                c.fromEquirectangularTexture(n, o),
                e.set(o, c),
                o.addEventListener("dispose", s),
                t(c.texture, o.mapping)
              );
            } else return null;
          }
      }
      return o;
    }
    function s(o) {
      let a = o.target;
      a.removeEventListener("dispose", s);
      let l = e.get(a);
      l !== void 0 && (e.delete(a), l.dispose());
    }
    function r() {
      e = new WeakMap();
    }
    return { get: i, dispose: r };
  }
  var Hs = class extends Fr {
      constructor(e = -1, t = 1, i = 1, s = -1, r = 0.1, o = 2e3) {
        (super(),
          (this.isOrthographicCamera = !0),
          (this.type = "OrthographicCamera"),
          (this.zoom = 1),
          (this.view = null),
          (this.left = e),
          (this.right = t),
          (this.top = i),
          (this.bottom = s),
          (this.near = r),
          (this.far = o),
          this.updateProjectionMatrix());
      }
      copy(e, t) {
        return (
          super.copy(e, t),
          (this.left = e.left),
          (this.right = e.right),
          (this.top = e.top),
          (this.bottom = e.bottom),
          (this.near = e.near),
          (this.far = e.far),
          (this.zoom = e.zoom),
          (this.view = e.view === null ? null : Object.assign({}, e.view)),
          this
        );
      }
      setViewOffset(e, t, i, s, r, o) {
        (this.view === null &&
          (this.view = { enabled: !0, fullWidth: 1, fullHeight: 1, offsetX: 0, offsetY: 0, width: 1, height: 1 }),
          (this.view.enabled = !0),
          (this.view.fullWidth = e),
          (this.view.fullHeight = t),
          (this.view.offsetX = i),
          (this.view.offsetY = s),
          (this.view.width = r),
          (this.view.height = o),
          this.updateProjectionMatrix());
      }
      clearViewOffset() {
        (this.view !== null && (this.view.enabled = !1), this.updateProjectionMatrix());
      }
      updateProjectionMatrix() {
        let e = (this.right - this.left) / (2 * this.zoom),
          t = (this.top - this.bottom) / (2 * this.zoom),
          i = (this.right + this.left) / 2,
          s = (this.top + this.bottom) / 2,
          r = i - e,
          o = i + e,
          a = s + t,
          l = s - t;
        if (this.view !== null && this.view.enabled) {
          let c = (this.right - this.left) / this.view.fullWidth / this.zoom,
            h = (this.top - this.bottom) / this.view.fullHeight / this.zoom;
          ((r += c * this.view.offsetX),
            (o = r + c * this.view.width),
            (a -= h * this.view.offsetY),
            (l = a - h * this.view.height));
        }
        (this.projectionMatrix.makeOrthographic(r, o, a, l, this.near, this.far, this.coordinateSystem),
          this.projectionMatrixInverse.copy(this.projectionMatrix).invert());
      }
      toJSON(e) {
        let t = super.toJSON(e);
        return (
          (t.object.zoom = this.zoom),
          (t.object.left = this.left),
          (t.object.right = this.right),
          (t.object.top = this.top),
          (t.object.bottom = this.bottom),
          (t.object.near = this.near),
          (t.object.far = this.far),
          this.view !== null && (t.object.view = Object.assign({}, this.view)),
          t
        );
      }
    },
    es = 4,
    ec = [0.125, 0.215, 0.35, 0.446, 0.526, 0.582],
    bi = 20,
    Ba = new Hs(),
    tc = new je(),
    Fa = null,
    Na = 0,
    Ha = 0,
    vi = (1 + Math.sqrt(5)) / 2,
    Qi = 1 / vi,
    nc = [
      new z(1, 1, 1),
      new z(-1, 1, 1),
      new z(1, 1, -1),
      new z(-1, 1, -1),
      new z(0, vi, Qi),
      new z(0, vi, -Qi),
      new z(Qi, 0, vi),
      new z(-Qi, 0, vi),
      new z(vi, Qi, 0),
      new z(-vi, Qi, 0),
    ],
    Vr = class {
      constructor(e) {
        ((this._renderer = e),
          (this._pingPongRenderTarget = null),
          (this._lodMax = 0),
          (this._cubeSize = 0),
          (this._lodPlanes = []),
          (this._sizeLods = []),
          (this._sigmas = []),
          (this._blurMaterial = null),
          (this._cubemapMaterial = null),
          (this._equirectMaterial = null),
          this._compileMaterial(this._blurMaterial));
      }
      fromScene(e, t = 0, i = 0.1, s = 100) {
        ((Fa = this._renderer.getRenderTarget()),
          (Na = this._renderer.getActiveCubeFace()),
          (Ha = this._renderer.getActiveMipmapLevel()),
          this._setSize(256));
        let r = this._allocateTargets();
        return (
          (r.depthBuffer = !0),
          this._sceneToCubeUV(e, i, s, r),
          t > 0 && this._blur(r, 0, 0, t),
          this._applyPMREM(r),
          this._cleanup(r),
          r
        );
      }
      fromEquirectangular(e, t = null) {
        return this._fromTexture(e, t);
      }
      fromCubemap(e, t = null) {
        return this._fromTexture(e, t);
      }
      compileCubemapShader() {
        this._cubemapMaterial === null &&
          ((this._cubemapMaterial = rc()), this._compileMaterial(this._cubemapMaterial));
      }
      compileEquirectangularShader() {
        this._equirectMaterial === null &&
          ((this._equirectMaterial = sc()), this._compileMaterial(this._equirectMaterial));
      }
      dispose() {
        (this._dispose(),
          this._cubemapMaterial !== null && this._cubemapMaterial.dispose(),
          this._equirectMaterial !== null && this._equirectMaterial.dispose());
      }
      _setSize(e) {
        ((this._lodMax = Math.floor(Math.log2(e))), (this._cubeSize = Math.pow(2, this._lodMax)));
      }
      _dispose() {
        (this._blurMaterial !== null && this._blurMaterial.dispose(),
          this._pingPongRenderTarget !== null && this._pingPongRenderTarget.dispose());
        for (let e = 0; e < this._lodPlanes.length; e++) this._lodPlanes[e].dispose();
      }
      _cleanup(e) {
        (this._renderer.setRenderTarget(Fa, Na, Ha), (e.scissorTest = !1), _r(e, 0, 0, e.width, e.height));
      }
      _fromTexture(e, t) {
        (e.mapping === as || e.mapping === os
          ? this._setSize(e.image.length === 0 ? 16 : e.image[0].width || e.image[0].image.width)
          : this._setSize(e.image.width / 4),
          (Fa = this._renderer.getRenderTarget()),
          (Na = this._renderer.getActiveCubeFace()),
          (Ha = this._renderer.getActiveMipmapLevel()));
        let i = t || this._allocateTargets();
        return (this._textureToCubeUV(e, i), this._applyPMREM(i), this._cleanup(i), i);
      }
      _allocateTargets() {
        let e = 3 * Math.max(this._cubeSize, 112),
          t = 4 * this._cubeSize,
          i = {
            magFilter: Lt,
            minFilter: Lt,
            generateMipmaps: !1,
            type: Is,
            format: _n,
            colorSpace: On,
            depthBuffer: !1,
          },
          s = ic(e, t, i);
        if (
          this._pingPongRenderTarget === null ||
          this._pingPongRenderTarget.width !== e ||
          this._pingPongRenderTarget.height !== t
        ) {
          (this._pingPongRenderTarget !== null && this._dispose(), (this._pingPongRenderTarget = ic(e, t, i)));
          let { _lodMax: r } = this;
          (({ sizeLods: this._sizeLods, lodPlanes: this._lodPlanes, sigmas: this._sigmas } = Lp(r)),
            (this._blurMaterial = Dp(r, e, t)));
        }
        return s;
      }
      _compileMaterial(e) {
        let t = new lt(this._lodPlanes[0], e);
        this._renderer.compile(t, Ba);
      }
      _sceneToCubeUV(e, t, i, s) {
        let a = new Dt(90, 1, t, i),
          l = [1, -1, 1, 1, 1, 1],
          c = [1, 1, 1, -1, -1, -1],
          h = this._renderer,
          d = h.autoClear,
          u = h.toneMapping;
        (h.getClearColor(tc), (h.toneMapping = ii), (h.autoClear = !1));
        let p = new hs({ name: "PMREM.Background", side: It, depthWrite: !1, depthTest: !1 }),
          g = new lt(new Ei(), p),
          v = !1,
          m = e.background;
        m ? m.isColor && (p.color.copy(m), (e.background = null), (v = !0)) : (p.color.copy(tc), (v = !0));
        for (let f = 0; f < 6; f++) {
          let y = f % 3;
          y === 0
            ? (a.up.set(0, l[f], 0), a.lookAt(c[f], 0, 0))
            : y === 1
              ? (a.up.set(0, 0, l[f]), a.lookAt(0, c[f], 0))
              : (a.up.set(0, l[f], 0), a.lookAt(0, 0, c[f]));
          let x = this._cubeSize;
          (_r(s, y * x, f > 2 ? x : 0, x, x), h.setRenderTarget(s), v && h.render(g, a), h.render(e, a));
        }
        (g.geometry.dispose(), g.material.dispose(), (h.toneMapping = u), (h.autoClear = d), (e.background = m));
      }
      _textureToCubeUV(e, t) {
        let i = this._renderer,
          s = e.mapping === as || e.mapping === os;
        s
          ? (this._cubemapMaterial === null && (this._cubemapMaterial = rc()),
            (this._cubemapMaterial.uniforms.flipEnvMap.value = e.isRenderTargetTexture === !1 ? -1 : 1))
          : this._equirectMaterial === null && (this._equirectMaterial = sc());
        let r = s ? this._cubemapMaterial : this._equirectMaterial,
          o = new lt(this._lodPlanes[0], r),
          a = r.uniforms;
        a.envMap.value = e;
        let l = this._cubeSize;
        (_r(t, 0, 0, 3 * l, 2 * l), i.setRenderTarget(t), i.render(o, Ba));
      }
      _applyPMREM(e) {
        let t = this._renderer,
          i = t.autoClear;
        t.autoClear = !1;
        for (let s = 1; s < this._lodPlanes.length; s++) {
          let r = Math.sqrt(this._sigmas[s] * this._sigmas[s] - this._sigmas[s - 1] * this._sigmas[s - 1]),
            o = nc[(s - 1) % nc.length];
          this._blur(e, s - 1, s, r, o);
        }
        t.autoClear = i;
      }
      _blur(e, t, i, s, r) {
        let o = this._pingPongRenderTarget;
        (this._halfBlur(e, o, t, i, s, "latitudinal", r), this._halfBlur(o, e, i, i, s, "longitudinal", r));
      }
      _halfBlur(e, t, i, s, r, o, a) {
        let l = this._renderer,
          c = this._blurMaterial;
        o !== "latitudinal" &&
          o !== "longitudinal" &&
          console.error("blur direction must be either latitudinal or longitudinal!");
        let h = 3,
          d = new lt(this._lodPlanes[s], c),
          u = c.uniforms,
          p = this._sizeLods[i] - 1,
          g = isFinite(r) ? Math.PI / (2 * p) : (2 * Math.PI) / (2 * bi - 1),
          v = r / g,
          m = isFinite(r) ? 1 + Math.floor(h * v) : bi;
        m > bi &&
          console.warn(
            `sigmaRadians, ${r}, is too large and will clip, as it requested ${m} samples when the maximum is set to ${bi}`,
          );
        let f = [],
          y = 0;
        for (let S = 0; S < bi; ++S) {
          let L = S / v,
            b = Math.exp((-L * L) / 2);
          (f.push(b), S === 0 ? (y += b) : S < m && (y += 2 * b));
        }
        for (let S = 0; S < f.length; S++) f[S] = f[S] / y;
        ((u.envMap.value = e.texture),
          (u.samples.value = m),
          (u.weights.value = f),
          (u.latitudinal.value = o === "latitudinal"),
          a && (u.poleAxis.value = a));
        let { _lodMax: x } = this;
        ((u.dTheta.value = g), (u.mipInt.value = x - i));
        let _ = this._sizeLods[s],
          M = 3 * _ * (s > x - es ? s - x + es : 0),
          E = 4 * (this._cubeSize - _);
        (_r(t, M, E, 3 * _, 2 * _), l.setRenderTarget(t), l.render(d, Ba));
      }
    };
  function Lp(n) {
    let e = [],
      t = [],
      i = [],
      s = n,
      r = n - es + 1 + ec.length;
    for (let o = 0; o < r; o++) {
      let a = Math.pow(2, s);
      t.push(a);
      let l = 1 / a;
      (o > n - es ? (l = ec[o - n + es - 1]) : o === 0 && (l = 0), i.push(l));
      let c = 1 / (a - 2),
        h = -c,
        d = 1 + c,
        u = [h, h, d, h, d, d, h, h, d, d, h, d],
        p = 6,
        g = 6,
        v = 3,
        m = 2,
        f = 1,
        y = new Float32Array(v * g * p),
        x = new Float32Array(m * g * p),
        _ = new Float32Array(f * g * p);
      for (let E = 0; E < p; E++) {
        let S = ((E % 3) * 2) / 3 - 1,
          L = E > 2 ? 0 : -1,
          b = [S, L, 0, S + 2 / 3, L, 0, S + 2 / 3, L + 1, 0, S, L, 0, S + 2 / 3, L + 1, 0, S, L + 1, 0];
        (y.set(b, v * g * E), x.set(u, m * g * E));
        let A = [E, E, E, E, E, E];
        _.set(A, f * g * E);
      }
      let M = new tn();
      (M.setAttribute("position", new hn(y, v)),
        M.setAttribute("uv", new hn(x, m)),
        M.setAttribute("faceIndex", new hn(_, f)),
        e.push(M),
        s > es && s--);
    }
    return { lodPlanes: e, sizeLods: t, sigmas: i };
  }
  function ic(n, e, t) {
    let i = new en(n, e, t);
    return ((i.texture.mapping = kr), (i.texture.name = "PMREM.cubeUv"), (i.scissorTest = !0), i);
  }
  function _r(n, e, t, i, s) {
    (n.viewport.set(e, t, i, s), n.scissor.set(e, t, i, s));
  }
  function Dp(n, e, t) {
    let i = new Float32Array(bi),
      s = new z(0, 1, 0);
    return new Ot({
      name: "SphericalGaussianBlur",
      defines: { n: bi, CUBEUV_TEXEL_WIDTH: 1 / e, CUBEUV_TEXEL_HEIGHT: 1 / t, CUBEUV_MAX_MIP: `${n}.0` },
      uniforms: {
        envMap: { value: null },
        samples: { value: 1 },
        weights: { value: i },
        latitudinal: { value: !1 },
        dTheta: { value: 0 },
        mipInt: { value: 0 },
        poleAxis: { value: s },
      },
      vertexShader: Mo(),
      fragmentShader: `

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,
      blending: ni,
      depthTest: !1,
      depthWrite: !1,
    });
  }
  function sc() {
    return new Ot({
      name: "EquirectangularToCubeUV",
      uniforms: { envMap: { value: null } },
      vertexShader: Mo(),
      fragmentShader: `

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,
      blending: ni,
      depthTest: !1,
      depthWrite: !1,
    });
  }
  function rc() {
    return new Ot({
      name: "CubemapToCubeUV",
      uniforms: { envMap: { value: null }, flipEnvMap: { value: -1 } },
      vertexShader: Mo(),
      fragmentShader: `

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,
      blending: ni,
      depthTest: !1,
      depthWrite: !1,
    });
  }
  function Mo() {
    return `

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`;
  }
  function Ip(n) {
    let e = new WeakMap(),
      t = null;
    function i(a) {
      if (a && a.isTexture) {
        let l = a.mapping,
          c = l === ka || l === Wa,
          h = l === as || l === os;
        if (c || h)
          if (a.isRenderTargetTexture && a.needsPMREMUpdate === !0) {
            a.needsPMREMUpdate = !1;
            let d = e.get(a);
            return (
              t === null && (t = new Vr(n)),
              (d = c ? t.fromEquirectangular(a, d) : t.fromCubemap(a, d)),
              e.set(a, d),
              d.texture
            );
          } else {
            if (e.has(a)) return e.get(a).texture;
            {
              let d = a.image;
              if ((c && d && d.height > 0) || (h && d && s(d))) {
                t === null && (t = new Vr(n));
                let u = c ? t.fromEquirectangular(a) : t.fromCubemap(a);
                return (e.set(a, u), a.addEventListener("dispose", r), u.texture);
              } else return null;
            }
          }
      }
      return a;
    }
    function s(a) {
      let l = 0,
        c = 6;
      for (let h = 0; h < c; h++) a[h] !== void 0 && l++;
      return l === c;
    }
    function r(a) {
      let l = a.target;
      l.removeEventListener("dispose", r);
      let c = e.get(l);
      c !== void 0 && (e.delete(l), c.dispose());
    }
    function o() {
      ((e = new WeakMap()), t !== null && (t.dispose(), (t = null)));
    }
    return { get: i, dispose: o };
  }
  function Bp(n) {
    let e = {};
    function t(i) {
      if (e[i] !== void 0) return e[i];
      let s;
      switch (i) {
        case "WEBGL_depth_texture":
          s =
            n.getExtension("WEBGL_depth_texture") ||
            n.getExtension("MOZ_WEBGL_depth_texture") ||
            n.getExtension("WEBKIT_WEBGL_depth_texture");
          break;
        case "EXT_texture_filter_anisotropic":
          s =
            n.getExtension("EXT_texture_filter_anisotropic") ||
            n.getExtension("MOZ_EXT_texture_filter_anisotropic") ||
            n.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
          break;
        case "WEBGL_compressed_texture_s3tc":
          s =
            n.getExtension("WEBGL_compressed_texture_s3tc") ||
            n.getExtension("MOZ_WEBGL_compressed_texture_s3tc") ||
            n.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");
          break;
        case "WEBGL_compressed_texture_pvrtc":
          s =
            n.getExtension("WEBGL_compressed_texture_pvrtc") || n.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");
          break;
        default:
          s = n.getExtension(i);
      }
      return ((e[i] = s), s);
    }
    return {
      has: function (i) {
        return t(i) !== null;
      },
      init: function (i) {
        (i.isWebGL2
          ? (t("EXT_color_buffer_float"), t("WEBGL_clip_cull_distance"))
          : (t("WEBGL_depth_texture"),
            t("OES_texture_float"),
            t("OES_texture_half_float"),
            t("OES_texture_half_float_linear"),
            t("OES_standard_derivatives"),
            t("OES_element_index_uint"),
            t("OES_vertex_array_object"),
            t("ANGLE_instanced_arrays")),
          t("OES_texture_float_linear"),
          t("EXT_color_buffer_half_float"),
          t("WEBGL_multisampled_render_to_texture"));
      },
      get: function (i) {
        let s = t(i);
        return (s === null && console.warn("THREE.WebGLRenderer: " + i + " extension not supported."), s);
      },
    };
  }
  function Fp(n, e, t, i) {
    let s = {},
      r = new WeakMap();
    function o(d) {
      let u = d.target;
      u.index !== null && e.remove(u.index);
      for (let g in u.attributes) e.remove(u.attributes[g]);
      for (let g in u.morphAttributes) {
        let v = u.morphAttributes[g];
        for (let m = 0, f = v.length; m < f; m++) e.remove(v[m]);
      }
      (u.removeEventListener("dispose", o), delete s[u.id]);
      let p = r.get(u);
      (p && (e.remove(p), r.delete(u)),
        i.releaseStatesOfGeometry(u),
        u.isInstancedBufferGeometry === !0 && delete u._maxInstanceCount,
        t.memory.geometries--);
    }
    function a(d, u) {
      return (s[u.id] === !0 || (u.addEventListener("dispose", o), (s[u.id] = !0), t.memory.geometries++), u);
    }
    function l(d) {
      let u = d.attributes;
      for (let g in u) e.update(u[g], n.ARRAY_BUFFER);
      let p = d.morphAttributes;
      for (let g in p) {
        let v = p[g];
        for (let m = 0, f = v.length; m < f; m++) e.update(v[m], n.ARRAY_BUFFER);
      }
    }
    function c(d) {
      let u = [],
        p = d.index,
        g = d.attributes.position,
        v = 0;
      if (p !== null) {
        let y = p.array;
        v = p.version;
        for (let x = 0, _ = y.length; x < _; x += 3) {
          let M = y[x + 0],
            E = y[x + 1],
            S = y[x + 2];
          u.push(M, E, E, S, S, M);
        }
      } else if (g !== void 0) {
        let y = g.array;
        v = g.version;
        for (let x = 0, _ = y.length / 3 - 1; x < _; x += 3) {
          let M = x + 0,
            E = x + 1,
            S = x + 2;
          u.push(M, E, E, S, S, M);
        }
      } else return;
      let m = new (Dc(u) ? Br : Ir)(u, 1);
      m.version = v;
      let f = r.get(d);
      (f && e.remove(f), r.set(d, m));
    }
    function h(d) {
      let u = r.get(d);
      if (u) {
        let p = d.index;
        p !== null && u.version < p.version && c(d);
      } else c(d);
      return r.get(d);
    }
    return { get: a, update: l, getWireframeAttribute: h };
  }
  function Np(n, e, t, i) {
    let s = i.isWebGL2,
      r;
    function o(p) {
      r = p;
    }
    let a, l;
    function c(p) {
      ((a = p.type), (l = p.bytesPerElement));
    }
    function h(p, g) {
      (n.drawElements(r, g, a, p * l), t.update(g, r, 1));
    }
    function d(p, g, v) {
      if (v === 0) return;
      let m, f;
      if (s) ((m = n), (f = "drawElementsInstanced"));
      else if (((m = e.get("ANGLE_instanced_arrays")), (f = "drawElementsInstancedANGLE"), m === null)) {
        console.error(
          "THREE.WebGLIndexedBufferRenderer: using THREE.InstancedBufferGeometry but hardware does not support extension ANGLE_instanced_arrays.",
        );
        return;
      }
      (m[f](r, g, a, p * l, v), t.update(g, r, v));
    }
    function u(p, g, v) {
      if (v === 0) return;
      let m = e.get("WEBGL_multi_draw");
      if (m === null) for (let f = 0; f < v; f++) this.render(p[f] / l, g[f]);
      else {
        m.multiDrawElementsWEBGL(r, g, 0, a, p, 0, v);
        let f = 0;
        for (let y = 0; y < v; y++) f += g[y];
        t.update(f, r, 1);
      }
    }
    ((this.setMode = o),
      (this.setIndex = c),
      (this.render = h),
      (this.renderInstances = d),
      (this.renderMultiDraw = u));
  }
  function Hp(n) {
    let e = { geometries: 0, textures: 0 },
      t = { frame: 0, calls: 0, triangles: 0, points: 0, lines: 0 };
    function i(r, o, a) {
      switch ((t.calls++, o)) {
        case n.TRIANGLES:
          t.triangles += a * (r / 3);
          break;
        case n.LINES:
          t.lines += a * (r / 2);
          break;
        case n.LINE_STRIP:
          t.lines += a * (r - 1);
          break;
        case n.LINE_LOOP:
          t.lines += a * r;
          break;
        case n.POINTS:
          t.points += a * r;
          break;
        default:
          console.error("THREE.WebGLInfo: Unknown draw mode:", o);
          break;
      }
    }
    function s() {
      ((t.calls = 0), (t.triangles = 0), (t.points = 0), (t.lines = 0));
    }
    return { memory: e, render: t, programs: null, autoReset: !0, reset: s, update: i };
  }
  function Vp(n, e) {
    return n[0] - e[0];
  }
  function zp(n, e) {
    return Math.abs(e[1]) - Math.abs(n[1]);
  }
  function Op(n, e, t) {
    let i = {},
      s = new Float32Array(8),
      r = new WeakMap(),
      o = new wt(),
      a = [];
    for (let c = 0; c < 8; c++) a[c] = [c, 0];
    function l(c, h, d) {
      let u = c.morphTargetInfluences;
      if (e.isWebGL2 === !0) {
        let p = h.morphAttributes.position || h.morphAttributes.normal || h.morphAttributes.color,
          g = p !== void 0 ? p.length : 0,
          v = r.get(h);
        if (v === void 0 || v.count !== g) {
          let R = function () {
            (H.dispose(), r.delete(h), h.removeEventListener("dispose", R));
          };
          v !== void 0 && v.texture.dispose();
          let y = h.morphAttributes.position !== void 0,
            x = h.morphAttributes.normal !== void 0,
            _ = h.morphAttributes.color !== void 0,
            M = h.morphAttributes.position || [],
            E = h.morphAttributes.normal || [],
            S = h.morphAttributes.color || [],
            L = 0;
          (y === !0 && (L = 1), x === !0 && (L = 2), _ === !0 && (L = 3));
          let b = h.attributes.position.count * L,
            A = 1;
          b > e.maxTextureSize && ((A = Math.ceil(b / e.maxTextureSize)), (b = e.maxTextureSize));
          let P = new Float32Array(b * A * 4 * g),
            H = new Cr(P, b, A, g);
          ((H.type = ti), (H.needsUpdate = !0));
          let Y = L * 4;
          for (let I = 0; I < g; I++) {
            let F = M[I],
              Z = E[I],
              V = S[I],
              O = b * A * 4 * I;
            for (let G = 0; G < F.count; G++) {
              let j = G * Y;
              (y === !0 &&
                (o.fromBufferAttribute(F, G),
                (P[O + j + 0] = o.x),
                (P[O + j + 1] = o.y),
                (P[O + j + 2] = o.z),
                (P[O + j + 3] = 0)),
                x === !0 &&
                  (o.fromBufferAttribute(Z, G),
                  (P[O + j + 4] = o.x),
                  (P[O + j + 5] = o.y),
                  (P[O + j + 6] = o.z),
                  (P[O + j + 7] = 0)),
                _ === !0 &&
                  (o.fromBufferAttribute(V, G),
                  (P[O + j + 8] = o.x),
                  (P[O + j + 9] = o.y),
                  (P[O + j + 10] = o.z),
                  (P[O + j + 11] = V.itemSize === 4 ? o.w : 1)));
            }
          }
          ((v = { count: g, texture: H, size: new Qe(b, A) }), r.set(h, v), h.addEventListener("dispose", R));
        }
        let m = 0;
        for (let y = 0; y < u.length; y++) m += u[y];
        let f = h.morphTargetsRelative ? 1 : 1 - m;
        (d.getUniforms().setValue(n, "morphTargetBaseInfluence", f),
          d.getUniforms().setValue(n, "morphTargetInfluences", u),
          d.getUniforms().setValue(n, "morphTargetsTexture", v.texture, t),
          d.getUniforms().setValue(n, "morphTargetsTextureSize", v.size));
      } else {
        let p = u === void 0 ? 0 : u.length,
          g = i[h.id];
        if (g === void 0 || g.length !== p) {
          g = [];
          for (let x = 0; x < p; x++) g[x] = [x, 0];
          i[h.id] = g;
        }
        for (let x = 0; x < p; x++) {
          let _ = g[x];
          ((_[0] = x), (_[1] = u[x]));
        }
        g.sort(zp);
        for (let x = 0; x < 8; x++)
          x < p && g[x][1]
            ? ((a[x][0] = g[x][0]), (a[x][1] = g[x][1]))
            : ((a[x][0] = Number.MAX_SAFE_INTEGER), (a[x][1] = 0));
        a.sort(Vp);
        let v = h.morphAttributes.position,
          m = h.morphAttributes.normal,
          f = 0;
        for (let x = 0; x < 8; x++) {
          let _ = a[x],
            M = _[0],
            E = _[1];
          M !== Number.MAX_SAFE_INTEGER && E
            ? (v && h.getAttribute("morphTarget" + x) !== v[M] && h.setAttribute("morphTarget" + x, v[M]),
              m && h.getAttribute("morphNormal" + x) !== m[M] && h.setAttribute("morphNormal" + x, m[M]),
              (s[x] = E),
              (f += E))
            : (v && h.hasAttribute("morphTarget" + x) === !0 && h.deleteAttribute("morphTarget" + x),
              m && h.hasAttribute("morphNormal" + x) === !0 && h.deleteAttribute("morphNormal" + x),
              (s[x] = 0));
        }
        let y = h.morphTargetsRelative ? 1 : 1 - f;
        (d.getUniforms().setValue(n, "morphTargetBaseInfluence", y),
          d.getUniforms().setValue(n, "morphTargetInfluences", s));
      }
    }
    return { update: l };
  }
  function kp(n, e, t, i) {
    let s = new WeakMap();
    function r(l) {
      let c = i.render.frame,
        h = l.geometry,
        d = e.get(l, h);
      if (
        (s.get(d) !== c && (e.update(d), s.set(d, c)),
        l.isInstancedMesh &&
          (l.hasEventListener("dispose", a) === !1 && l.addEventListener("dispose", a),
          s.get(l) !== c &&
            (t.update(l.instanceMatrix, n.ARRAY_BUFFER),
            l.instanceColor !== null && t.update(l.instanceColor, n.ARRAY_BUFFER),
            s.set(l, c))),
        l.isSkinnedMesh)
      ) {
        let u = l.skeleton;
        s.get(u) !== c && (u.update(), s.set(u, c));
      }
      return d;
    }
    function o() {
      s = new WeakMap();
    }
    function a(l) {
      let c = l.target;
      (c.removeEventListener("dispose", a),
        t.remove(c.instanceMatrix),
        c.instanceColor !== null && t.remove(c.instanceColor));
    }
    return { update: r, dispose: o };
  }
  var zr = class extends Kt {
      constructor(e, t, i, s, r, o, a, l, c, h) {
        if (((h = h !== void 0 ? h : yi), h !== yi && h !== ls))
          throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");
        (i === void 0 && h === yi && (i = ei),
          i === void 0 && h === ls && (i = Mi),
          super(null, s, r, o, a, l, h, i, c),
          (this.isDepthTexture = !0),
          (this.image = { width: e, height: t }),
          (this.magFilter = a !== void 0 ? a : At),
          (this.minFilter = l !== void 0 ? l : At),
          (this.flipY = !1),
          (this.generateMipmaps = !1),
          (this.compareFunction = null));
      }
      copy(e) {
        return (super.copy(e), (this.compareFunction = e.compareFunction), this);
      }
      toJSON(e) {
        let t = super.toJSON(e);
        return (this.compareFunction !== null && (t.compareFunction = this.compareFunction), t);
      }
    },
    Nc = new Kt(),
    Hc = new zr(1, 1);
  Hc.compareFunction = Lc;
  var Vc = new Cr(),
    zc = new Za(),
    Oc = new Nr(),
    ac = [],
    oc = [],
    lc = new Float32Array(16),
    cc = new Float32Array(9),
    hc = new Float32Array(4);
  function ps(n, e, t) {
    let i = n[0];
    if (i <= 0 || i > 0) return n;
    let s = e * t,
      r = ac[s];
    if ((r === void 0 && ((r = new Float32Array(s)), (ac[s] = r)), e !== 0)) {
      i.toArray(r, 0);
      for (let o = 1, a = 0; o !== e; ++o) ((a += t), n[o].toArray(r, a));
    }
    return r;
  }
  function vt(n, e) {
    if (n.length !== e.length) return !1;
    for (let t = 0, i = n.length; t < i; t++) if (n[t] !== e[t]) return !1;
    return !0;
  }
  function _t(n, e) {
    for (let t = 0, i = e.length; t < i; t++) n[t] = e[t];
  }
  function Xr(n, e) {
    let t = oc[e];
    t === void 0 && ((t = new Int32Array(e)), (oc[e] = t));
    for (let i = 0; i !== e; ++i) t[i] = n.allocateTextureUnit();
    return t;
  }
  function Wp(n, e) {
    let t = this.cache;
    t[0] !== e && (n.uniform1f(this.addr, e), (t[0] = e));
  }
  function Xp(n, e) {
    let t = this.cache;
    if (e.x !== void 0)
      (t[0] !== e.x || t[1] !== e.y) && (n.uniform2f(this.addr, e.x, e.y), (t[0] = e.x), (t[1] = e.y));
    else {
      if (vt(t, e)) return;
      (n.uniform2fv(this.addr, e), _t(t, e));
    }
  }
  function Gp(n, e) {
    let t = this.cache;
    if (e.x !== void 0)
      (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) &&
        (n.uniform3f(this.addr, e.x, e.y, e.z), (t[0] = e.x), (t[1] = e.y), (t[2] = e.z));
    else if (e.r !== void 0)
      (t[0] !== e.r || t[1] !== e.g || t[2] !== e.b) &&
        (n.uniform3f(this.addr, e.r, e.g, e.b), (t[0] = e.r), (t[1] = e.g), (t[2] = e.b));
    else {
      if (vt(t, e)) return;
      (n.uniform3fv(this.addr, e), _t(t, e));
    }
  }
  function $p(n, e) {
    let t = this.cache;
    if (e.x !== void 0)
      (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) &&
        (n.uniform4f(this.addr, e.x, e.y, e.z, e.w), (t[0] = e.x), (t[1] = e.y), (t[2] = e.z), (t[3] = e.w));
    else {
      if (vt(t, e)) return;
      (n.uniform4fv(this.addr, e), _t(t, e));
    }
  }
  function Yp(n, e) {
    let t = this.cache,
      i = e.elements;
    if (i === void 0) {
      if (vt(t, e)) return;
      (n.uniformMatrix2fv(this.addr, !1, e), _t(t, e));
    } else {
      if (vt(t, i)) return;
      (hc.set(i), n.uniformMatrix2fv(this.addr, !1, hc), _t(t, i));
    }
  }
  function Jp(n, e) {
    let t = this.cache,
      i = e.elements;
    if (i === void 0) {
      if (vt(t, e)) return;
      (n.uniformMatrix3fv(this.addr, !1, e), _t(t, e));
    } else {
      if (vt(t, i)) return;
      (cc.set(i), n.uniformMatrix3fv(this.addr, !1, cc), _t(t, i));
    }
  }
  function Zp(n, e) {
    let t = this.cache,
      i = e.elements;
    if (i === void 0) {
      if (vt(t, e)) return;
      (n.uniformMatrix4fv(this.addr, !1, e), _t(t, e));
    } else {
      if (vt(t, i)) return;
      (lc.set(i), n.uniformMatrix4fv(this.addr, !1, lc), _t(t, i));
    }
  }
  function qp(n, e) {
    let t = this.cache;
    t[0] !== e && (n.uniform1i(this.addr, e), (t[0] = e));
  }
  function jp(n, e) {
    let t = this.cache;
    if (e.x !== void 0)
      (t[0] !== e.x || t[1] !== e.y) && (n.uniform2i(this.addr, e.x, e.y), (t[0] = e.x), (t[1] = e.y));
    else {
      if (vt(t, e)) return;
      (n.uniform2iv(this.addr, e), _t(t, e));
    }
  }
  function Qp(n, e) {
    let t = this.cache;
    if (e.x !== void 0)
      (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) &&
        (n.uniform3i(this.addr, e.x, e.y, e.z), (t[0] = e.x), (t[1] = e.y), (t[2] = e.z));
    else {
      if (vt(t, e)) return;
      (n.uniform3iv(this.addr, e), _t(t, e));
    }
  }
  function Kp(n, e) {
    let t = this.cache;
    if (e.x !== void 0)
      (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) &&
        (n.uniform4i(this.addr, e.x, e.y, e.z, e.w), (t[0] = e.x), (t[1] = e.y), (t[2] = e.z), (t[3] = e.w));
    else {
      if (vt(t, e)) return;
      (n.uniform4iv(this.addr, e), _t(t, e));
    }
  }
  function e0(n, e) {
    let t = this.cache;
    t[0] !== e && (n.uniform1ui(this.addr, e), (t[0] = e));
  }
  function t0(n, e) {
    let t = this.cache;
    if (e.x !== void 0)
      (t[0] !== e.x || t[1] !== e.y) && (n.uniform2ui(this.addr, e.x, e.y), (t[0] = e.x), (t[1] = e.y));
    else {
      if (vt(t, e)) return;
      (n.uniform2uiv(this.addr, e), _t(t, e));
    }
  }
  function n0(n, e) {
    let t = this.cache;
    if (e.x !== void 0)
      (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z) &&
        (n.uniform3ui(this.addr, e.x, e.y, e.z), (t[0] = e.x), (t[1] = e.y), (t[2] = e.z));
    else {
      if (vt(t, e)) return;
      (n.uniform3uiv(this.addr, e), _t(t, e));
    }
  }
  function i0(n, e) {
    let t = this.cache;
    if (e.x !== void 0)
      (t[0] !== e.x || t[1] !== e.y || t[2] !== e.z || t[3] !== e.w) &&
        (n.uniform4ui(this.addr, e.x, e.y, e.z, e.w), (t[0] = e.x), (t[1] = e.y), (t[2] = e.z), (t[3] = e.w));
    else {
      if (vt(t, e)) return;
      (n.uniform4uiv(this.addr, e), _t(t, e));
    }
  }
  function s0(n, e, t) {
    let i = this.cache,
      s = t.allocateTextureUnit();
    i[0] !== s && (n.uniform1i(this.addr, s), (i[0] = s));
    let r = this.type === n.SAMPLER_2D_SHADOW ? Hc : Nc;
    t.setTexture2D(e || r, s);
  }
  function r0(n, e, t) {
    let i = this.cache,
      s = t.allocateTextureUnit();
    (i[0] !== s && (n.uniform1i(this.addr, s), (i[0] = s)), t.setTexture3D(e || zc, s));
  }
  function a0(n, e, t) {
    let i = this.cache,
      s = t.allocateTextureUnit();
    (i[0] !== s && (n.uniform1i(this.addr, s), (i[0] = s)), t.setTextureCube(e || Oc, s));
  }
  function o0(n, e, t) {
    let i = this.cache,
      s = t.allocateTextureUnit();
    (i[0] !== s && (n.uniform1i(this.addr, s), (i[0] = s)), t.setTexture2DArray(e || Vc, s));
  }
  function l0(n) {
    switch (n) {
      case 5126:
        return Wp;
      case 35664:
        return Xp;
      case 35665:
        return Gp;
      case 35666:
        return $p;
      case 35674:
        return Yp;
      case 35675:
        return Jp;
      case 35676:
        return Zp;
      case 5124:
      case 35670:
        return qp;
      case 35667:
      case 35671:
        return jp;
      case 35668:
      case 35672:
        return Qp;
      case 35669:
      case 35673:
        return Kp;
      case 5125:
        return e0;
      case 36294:
        return t0;
      case 36295:
        return n0;
      case 36296:
        return i0;
      case 35678:
      case 36198:
      case 36298:
      case 36306:
      case 35682:
        return s0;
      case 35679:
      case 36299:
      case 36307:
        return r0;
      case 35680:
      case 36300:
      case 36308:
      case 36293:
        return a0;
      case 36289:
      case 36303:
      case 36311:
      case 36292:
        return o0;
    }
  }
  function c0(n, e) {
    n.uniform1fv(this.addr, e);
  }
  function h0(n, e) {
    let t = ps(e, this.size, 2);
    n.uniform2fv(this.addr, t);
  }
  function u0(n, e) {
    let t = ps(e, this.size, 3);
    n.uniform3fv(this.addr, t);
  }
  function d0(n, e) {
    let t = ps(e, this.size, 4);
    n.uniform4fv(this.addr, t);
  }
  function f0(n, e) {
    let t = ps(e, this.size, 4);
    n.uniformMatrix2fv(this.addr, !1, t);
  }
  function p0(n, e) {
    let t = ps(e, this.size, 9);
    n.uniformMatrix3fv(this.addr, !1, t);
  }
  function m0(n, e) {
    let t = ps(e, this.size, 16);
    n.uniformMatrix4fv(this.addr, !1, t);
  }
  function g0(n, e) {
    n.uniform1iv(this.addr, e);
  }
  function x0(n, e) {
    n.uniform2iv(this.addr, e);
  }
  function v0(n, e) {
    n.uniform3iv(this.addr, e);
  }
  function _0(n, e) {
    n.uniform4iv(this.addr, e);
  }
  function b0(n, e) {
    n.uniform1uiv(this.addr, e);
  }
  function M0(n, e) {
    n.uniform2uiv(this.addr, e);
  }
  function y0(n, e) {
    n.uniform3uiv(this.addr, e);
  }
  function S0(n, e) {
    n.uniform4uiv(this.addr, e);
  }
  function T0(n, e, t) {
    let i = this.cache,
      s = e.length,
      r = Xr(t, s);
    vt(i, r) || (n.uniform1iv(this.addr, r), _t(i, r));
    for (let o = 0; o !== s; ++o) t.setTexture2D(e[o] || Nc, r[o]);
  }
  function A0(n, e, t) {
    let i = this.cache,
      s = e.length,
      r = Xr(t, s);
    vt(i, r) || (n.uniform1iv(this.addr, r), _t(i, r));
    for (let o = 0; o !== s; ++o) t.setTexture3D(e[o] || zc, r[o]);
  }
  function E0(n, e, t) {
    let i = this.cache,
      s = e.length,
      r = Xr(t, s);
    vt(i, r) || (n.uniform1iv(this.addr, r), _t(i, r));
    for (let o = 0; o !== s; ++o) t.setTextureCube(e[o] || Oc, r[o]);
  }
  function w0(n, e, t) {
    let i = this.cache,
      s = e.length,
      r = Xr(t, s);
    vt(i, r) || (n.uniform1iv(this.addr, r), _t(i, r));
    for (let o = 0; o !== s; ++o) t.setTexture2DArray(e[o] || Vc, r[o]);
  }
  function U0(n) {
    switch (n) {
      case 5126:
        return c0;
      case 35664:
        return h0;
      case 35665:
        return u0;
      case 35666:
        return d0;
      case 35674:
        return f0;
      case 35675:
        return p0;
      case 35676:
        return m0;
      case 5124:
      case 35670:
        return g0;
      case 35667:
      case 35671:
        return x0;
      case 35668:
      case 35672:
        return v0;
      case 35669:
      case 35673:
        return _0;
      case 5125:
        return b0;
      case 36294:
        return M0;
      case 36295:
        return y0;
      case 36296:
        return S0;
      case 35678:
      case 36198:
      case 36298:
      case 36306:
      case 35682:
        return T0;
      case 35679:
      case 36299:
      case 36307:
        return A0;
      case 35680:
      case 36300:
      case 36308:
      case 36293:
        return E0;
      case 36289:
      case 36303:
      case 36311:
      case 36292:
        return w0;
    }
  }
  var ja = class {
      constructor(e, t, i) {
        ((this.id = e), (this.addr = i), (this.cache = []), (this.type = t.type), (this.setValue = l0(t.type)));
      }
    },
    Qa = class {
      constructor(e, t, i) {
        ((this.id = e),
          (this.addr = i),
          (this.cache = []),
          (this.type = t.type),
          (this.size = t.size),
          (this.setValue = U0(t.type)));
      }
    },
    Ka = class {
      constructor(e) {
        ((this.id = e), (this.seq = []), (this.map = {}));
      }
      setValue(e, t, i) {
        let s = this.seq;
        for (let r = 0, o = s.length; r !== o; ++r) {
          let a = s[r];
          a.setValue(e, t[a.id], i);
        }
      }
    },
    Va = /(\w+)(\])?(\[|\.)?/g;
  function uc(n, e) {
    (n.seq.push(e), (n.map[e.id] = e));
  }
  function P0(n, e, t) {
    let i = n.name,
      s = i.length;
    for (Va.lastIndex = 0; ;) {
      let r = Va.exec(i),
        o = Va.lastIndex,
        a = r[1],
        l = r[2] === "]",
        c = r[3];
      if ((l && (a = a | 0), c === void 0 || (c === "[" && o + 2 === s))) {
        uc(t, c === void 0 ? new ja(a, n, e) : new Qa(a, n, e));
        break;
      } else {
        let d = t.map[a];
        (d === void 0 && ((d = new Ka(a)), uc(t, d)), (t = d));
      }
    }
  }
  var ss = class {
    constructor(e, t) {
      ((this.seq = []), (this.map = {}));
      let i = e.getProgramParameter(t, e.ACTIVE_UNIFORMS);
      for (let s = 0; s < i; ++s) {
        let r = e.getActiveUniform(t, s),
          o = e.getUniformLocation(t, r.name);
        P0(r, o, this);
      }
    }
    setValue(e, t, i, s) {
      let r = this.map[t];
      r !== void 0 && r.setValue(e, i, s);
    }
    setOptional(e, t, i) {
      let s = t[i];
      s !== void 0 && this.setValue(e, i, s);
    }
    static upload(e, t, i, s) {
      for (let r = 0, o = t.length; r !== o; ++r) {
        let a = t[r],
          l = i[a.id];
        l.needsUpdate !== !1 && a.setValue(e, l.value, s);
      }
    }
    static seqWithValue(e, t) {
      let i = [];
      for (let s = 0, r = e.length; s !== r; ++s) {
        let o = e[s];
        o.id in t && i.push(o);
      }
      return i;
    }
  };
  function dc(n, e, t) {
    let i = n.createShader(e);
    return (n.shaderSource(i, t), n.compileShader(i), i);
  }
  var R0 = 37297,
    C0 = 0;
  function L0(n, e) {
    let t = n.split(`
`),
      i = [],
      s = Math.max(e - 6, 0),
      r = Math.min(e + 6, t.length);
    for (let o = s; o < r; o++) {
      let a = o + 1;
      i.push(`${a === e ? ">" : " "} ${a}: ${t[o]}`);
    }
    return i.join(`
`);
  }
  function D0(n) {
    let e = Ke.getPrimaries(Ke.workingColorSpace),
      t = Ke.getPrimaries(n),
      i;
    switch (
      (e === t
        ? (i = "")
        : e === Er && t === Ar
          ? (i = "LinearDisplayP3ToLinearSRGB")
          : e === Ar && t === Er && (i = "LinearSRGBToLinearDisplayP3"),
      n)
    ) {
      case On:
      case Wr:
        return [i, "LinearTransferOETF"];
      case Et:
      case bo:
        return [i, "sRGBTransferOETF"];
      default:
        return (console.warn("THREE.WebGLProgram: Unsupported color space:", n), [i, "LinearTransferOETF"]);
    }
  }
  function fc(n, e, t) {
    let i = n.getShaderParameter(e, n.COMPILE_STATUS),
      s = n.getShaderInfoLog(e).trim();
    if (i && s === "") return "";
    let r = /ERROR: 0:(\d+)/.exec(s);
    if (r) {
      let o = parseInt(r[1]);
      return (
        t.toUpperCase() +
        `

` +
        s +
        `

` +
        L0(n.getShaderSource(e), o)
      );
    } else return s;
  }
  function I0(n, e) {
    let t = D0(e);
    return `vec4 ${n}( vec4 value ) { return ${t[0]}( ${t[1]}( value ) ); }`;
  }
  function B0(n, e) {
    let t;
    switch (e) {
      case jh:
        t = "Linear";
        break;
      case Qh:
        t = "Reinhard";
        break;
      case Kh:
        t = "OptimizedCineon";
        break;
      case eu:
        t = "ACESFilmic";
        break;
      case nu:
        t = "AgX";
        break;
      case tu:
        t = "Custom";
        break;
      default:
        (console.warn("THREE.WebGLProgram: Unsupported toneMapping:", e), (t = "Linear"));
    }
    return "vec3 " + n + "( vec3 color ) { return " + t + "ToneMapping( color ); }";
  }
  function F0(n) {
    return [
      n.extensionDerivatives ||
      n.envMapCubeUVHeight ||
      n.bumpMap ||
      n.normalMapTangentSpace ||
      n.clearcoatNormalMap ||
      n.flatShading ||
      n.shaderID === "physical"
        ? "#extension GL_OES_standard_derivatives : enable"
        : "",
      (n.extensionFragDepth || n.logarithmicDepthBuffer) && n.rendererExtensionFragDepth
        ? "#extension GL_EXT_frag_depth : enable"
        : "",
      n.extensionDrawBuffers && n.rendererExtensionDrawBuffers ? "#extension GL_EXT_draw_buffers : require" : "",
      (n.extensionShaderTextureLOD || n.envMap || n.transmission) && n.rendererExtensionShaderTextureLod
        ? "#extension GL_EXT_shader_texture_lod : enable"
        : "",
    ].filter(ts).join(`
`);
  }
  function N0(n) {
    return [n.extensionClipCullDistance ? "#extension GL_ANGLE_clip_cull_distance : require" : ""].filter(ts).join(`
`);
  }
  function H0(n) {
    let e = [];
    for (let t in n) {
      let i = n[t];
      i !== !1 && e.push("#define " + t + " " + i);
    }
    return e.join(`
`);
  }
  function V0(n, e) {
    let t = {},
      i = n.getProgramParameter(e, n.ACTIVE_ATTRIBUTES);
    for (let s = 0; s < i; s++) {
      let r = n.getActiveAttrib(e, s),
        o = r.name,
        a = 1;
      (r.type === n.FLOAT_MAT2 && (a = 2),
        r.type === n.FLOAT_MAT3 && (a = 3),
        r.type === n.FLOAT_MAT4 && (a = 4),
        (t[o] = { type: r.type, location: n.getAttribLocation(e, o), locationSize: a }));
    }
    return t;
  }
  function ts(n) {
    return n !== "";
  }
  function pc(n, e) {
    let t = e.numSpotLightShadows + e.numSpotLightMaps - e.numSpotLightShadowsWithMaps;
    return n
      .replace(/NUM_DIR_LIGHTS/g, e.numDirLights)
      .replace(/NUM_SPOT_LIGHTS/g, e.numSpotLights)
      .replace(/NUM_SPOT_LIGHT_MAPS/g, e.numSpotLightMaps)
      .replace(/NUM_SPOT_LIGHT_COORDS/g, t)
      .replace(/NUM_RECT_AREA_LIGHTS/g, e.numRectAreaLights)
      .replace(/NUM_POINT_LIGHTS/g, e.numPointLights)
      .replace(/NUM_HEMI_LIGHTS/g, e.numHemiLights)
      .replace(/NUM_DIR_LIGHT_SHADOWS/g, e.numDirLightShadows)
      .replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g, e.numSpotLightShadowsWithMaps)
      .replace(/NUM_SPOT_LIGHT_SHADOWS/g, e.numSpotLightShadows)
      .replace(/NUM_POINT_LIGHT_SHADOWS/g, e.numPointLightShadows);
  }
  function mc(n, e) {
    return n
      .replace(/NUM_CLIPPING_PLANES/g, e.numClippingPlanes)
      .replace(/UNION_CLIPPING_PLANES/g, e.numClippingPlanes - e.numClipIntersection);
  }
  var z0 = /^[ \t]*#include +<([\w\d./]+)>/gm;
  function eo(n) {
    return n.replace(z0, k0);
  }
  var O0 = new Map([
    ["encodings_fragment", "colorspace_fragment"],
    ["encodings_pars_fragment", "colorspace_pars_fragment"],
    ["output_fragment", "opaque_fragment"],
  ]);
  function k0(n, e) {
    let t = ke[e];
    if (t === void 0) {
      let i = O0.get(e);
      if (i !== void 0)
        ((t = ke[i]),
          console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.', e, i));
      else throw new Error("Can not resolve #include <" + e + ">");
    }
    return eo(t);
  }
  var W0 =
    /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;
  function gc(n) {
    return n.replace(W0, X0);
  }
  function X0(n, e, t, i) {
    let s = "";
    for (let r = parseInt(e); r < parseInt(t); r++)
      s += i.replace(/\[\s*i\s*\]/g, "[ " + r + " ]").replace(/UNROLLED_LOOP_INDEX/g, r);
    return s;
  }
  function xc(n) {
    let e =
      "precision " +
      n.precision +
      ` float;
precision ` +
      n.precision +
      " int;";
    return (
      n.precision === "highp"
        ? (e += `
#define HIGH_PRECISION`)
        : n.precision === "mediump"
          ? (e += `
#define MEDIUM_PRECISION`)
          : n.precision === "lowp" &&
            (e += `
#define LOW_PRECISION`),
      e
    );
  }
  function G0(n) {
    let e = "SHADOWMAP_TYPE_BASIC";
    return (
      n.shadowMapType === Mc
        ? (e = "SHADOWMAP_TYPE_PCF")
        : n.shadowMapType === Ah
          ? (e = "SHADOWMAP_TYPE_PCF_SOFT")
          : n.shadowMapType === Hn && (e = "SHADOWMAP_TYPE_VSM"),
      e
    );
  }
  function $0(n) {
    let e = "ENVMAP_TYPE_CUBE";
    if (n.envMap)
      switch (n.envMapMode) {
        case as:
        case os:
          e = "ENVMAP_TYPE_CUBE";
          break;
        case kr:
          e = "ENVMAP_TYPE_CUBE_UV";
          break;
      }
    return e;
  }
  function Y0(n) {
    let e = "ENVMAP_MODE_REFLECTION";
    return (n.envMap && n.envMapMode === os && (e = "ENVMAP_MODE_REFRACTION"), e);
  }
  function J0(n) {
    let e = "ENVMAP_BLENDING_NONE";
    if (n.envMap)
      switch (n.combine) {
        case yc:
          e = "ENVMAP_BLENDING_MULTIPLY";
          break;
        case Zh:
          e = "ENVMAP_BLENDING_MIX";
          break;
        case qh:
          e = "ENVMAP_BLENDING_ADD";
          break;
      }
    return e;
  }
  function Z0(n) {
    let e = n.envMapCubeUVHeight;
    if (e === null) return null;
    let t = Math.log2(e) - 2,
      i = 1 / e;
    return { texelWidth: 1 / (3 * Math.max(Math.pow(2, t), 112)), texelHeight: i, maxMip: t };
  }
  function q0(n, e, t, i) {
    let s = n.getContext(),
      r = t.defines,
      o = t.vertexShader,
      a = t.fragmentShader,
      l = G0(t),
      c = $0(t),
      h = Y0(t),
      d = J0(t),
      u = Z0(t),
      p = t.isWebGL2 ? "" : F0(t),
      g = N0(t),
      v = H0(r),
      m = s.createProgram(),
      f,
      y,
      x = t.glslVersion
        ? "#version " +
          t.glslVersion +
          `
`
        : "";
    (t.isRawShaderMaterial
      ? ((f = ["#define SHADER_TYPE " + t.shaderType, "#define SHADER_NAME " + t.shaderName, v].filter(ts).join(`
`)),
        f.length > 0 &&
          (f += `
`),
        (y = [p, "#define SHADER_TYPE " + t.shaderType, "#define SHADER_NAME " + t.shaderName, v].filter(ts).join(`
`)),
        y.length > 0 &&
          (y += `
`))
      : ((f = [
          xc(t),
          "#define SHADER_TYPE " + t.shaderType,
          "#define SHADER_NAME " + t.shaderName,
          v,
          t.extensionClipCullDistance ? "#define USE_CLIP_DISTANCE" : "",
          t.batching ? "#define USE_BATCHING" : "",
          t.instancing ? "#define USE_INSTANCING" : "",
          t.instancingColor ? "#define USE_INSTANCING_COLOR" : "",
          t.useFog && t.fog ? "#define USE_FOG" : "",
          t.useFog && t.fogExp2 ? "#define FOG_EXP2" : "",
          t.map ? "#define USE_MAP" : "",
          t.envMap ? "#define USE_ENVMAP" : "",
          t.envMap ? "#define " + h : "",
          t.lightMap ? "#define USE_LIGHTMAP" : "",
          t.aoMap ? "#define USE_AOMAP" : "",
          t.bumpMap ? "#define USE_BUMPMAP" : "",
          t.normalMap ? "#define USE_NORMALMAP" : "",
          t.normalMapObjectSpace ? "#define USE_NORMALMAP_OBJECTSPACE" : "",
          t.normalMapTangentSpace ? "#define USE_NORMALMAP_TANGENTSPACE" : "",
          t.displacementMap ? "#define USE_DISPLACEMENTMAP" : "",
          t.emissiveMap ? "#define USE_EMISSIVEMAP" : "",
          t.anisotropy ? "#define USE_ANISOTROPY" : "",
          t.anisotropyMap ? "#define USE_ANISOTROPYMAP" : "",
          t.clearcoatMap ? "#define USE_CLEARCOATMAP" : "",
          t.clearcoatRoughnessMap ? "#define USE_CLEARCOAT_ROUGHNESSMAP" : "",
          t.clearcoatNormalMap ? "#define USE_CLEARCOAT_NORMALMAP" : "",
          t.iridescenceMap ? "#define USE_IRIDESCENCEMAP" : "",
          t.iridescenceThicknessMap ? "#define USE_IRIDESCENCE_THICKNESSMAP" : "",
          t.specularMap ? "#define USE_SPECULARMAP" : "",
          t.specularColorMap ? "#define USE_SPECULAR_COLORMAP" : "",
          t.specularIntensityMap ? "#define USE_SPECULAR_INTENSITYMAP" : "",
          t.roughnessMap ? "#define USE_ROUGHNESSMAP" : "",
          t.metalnessMap ? "#define USE_METALNESSMAP" : "",
          t.alphaMap ? "#define USE_ALPHAMAP" : "",
          t.alphaHash ? "#define USE_ALPHAHASH" : "",
          t.transmission ? "#define USE_TRANSMISSION" : "",
          t.transmissionMap ? "#define USE_TRANSMISSIONMAP" : "",
          t.thicknessMap ? "#define USE_THICKNESSMAP" : "",
          t.sheenColorMap ? "#define USE_SHEEN_COLORMAP" : "",
          t.sheenRoughnessMap ? "#define USE_SHEEN_ROUGHNESSMAP" : "",
          t.mapUv ? "#define MAP_UV " + t.mapUv : "",
          t.alphaMapUv ? "#define ALPHAMAP_UV " + t.alphaMapUv : "",
          t.lightMapUv ? "#define LIGHTMAP_UV " + t.lightMapUv : "",
          t.aoMapUv ? "#define AOMAP_UV " + t.aoMapUv : "",
          t.emissiveMapUv ? "#define EMISSIVEMAP_UV " + t.emissiveMapUv : "",
          t.bumpMapUv ? "#define BUMPMAP_UV " + t.bumpMapUv : "",
          t.normalMapUv ? "#define NORMALMAP_UV " + t.normalMapUv : "",
          t.displacementMapUv ? "#define DISPLACEMENTMAP_UV " + t.displacementMapUv : "",
          t.metalnessMapUv ? "#define METALNESSMAP_UV " + t.metalnessMapUv : "",
          t.roughnessMapUv ? "#define ROUGHNESSMAP_UV " + t.roughnessMapUv : "",
          t.anisotropyMapUv ? "#define ANISOTROPYMAP_UV " + t.anisotropyMapUv : "",
          t.clearcoatMapUv ? "#define CLEARCOATMAP_UV " + t.clearcoatMapUv : "",
          t.clearcoatNormalMapUv ? "#define CLEARCOAT_NORMALMAP_UV " + t.clearcoatNormalMapUv : "",
          t.clearcoatRoughnessMapUv ? "#define CLEARCOAT_ROUGHNESSMAP_UV " + t.clearcoatRoughnessMapUv : "",
          t.iridescenceMapUv ? "#define IRIDESCENCEMAP_UV " + t.iridescenceMapUv : "",
          t.iridescenceThicknessMapUv ? "#define IRIDESCENCE_THICKNESSMAP_UV " + t.iridescenceThicknessMapUv : "",
          t.sheenColorMapUv ? "#define SHEEN_COLORMAP_UV " + t.sheenColorMapUv : "",
          t.sheenRoughnessMapUv ? "#define SHEEN_ROUGHNESSMAP_UV " + t.sheenRoughnessMapUv : "",
          t.specularMapUv ? "#define SPECULARMAP_UV " + t.specularMapUv : "",
          t.specularColorMapUv ? "#define SPECULAR_COLORMAP_UV " + t.specularColorMapUv : "",
          t.specularIntensityMapUv ? "#define SPECULAR_INTENSITYMAP_UV " + t.specularIntensityMapUv : "",
          t.transmissionMapUv ? "#define TRANSMISSIONMAP_UV " + t.transmissionMapUv : "",
          t.thicknessMapUv ? "#define THICKNESSMAP_UV " + t.thicknessMapUv : "",
          t.vertexTangents && t.flatShading === !1 ? "#define USE_TANGENT" : "",
          t.vertexColors ? "#define USE_COLOR" : "",
          t.vertexAlphas ? "#define USE_COLOR_ALPHA" : "",
          t.vertexUv1s ? "#define USE_UV1" : "",
          t.vertexUv2s ? "#define USE_UV2" : "",
          t.vertexUv3s ? "#define USE_UV3" : "",
          t.pointsUvs ? "#define USE_POINTS_UV" : "",
          t.flatShading ? "#define FLAT_SHADED" : "",
          t.skinning ? "#define USE_SKINNING" : "",
          t.morphTargets ? "#define USE_MORPHTARGETS" : "",
          t.morphNormals && t.flatShading === !1 ? "#define USE_MORPHNORMALS" : "",
          t.morphColors && t.isWebGL2 ? "#define USE_MORPHCOLORS" : "",
          t.morphTargetsCount > 0 && t.isWebGL2 ? "#define MORPHTARGETS_TEXTURE" : "",
          t.morphTargetsCount > 0 && t.isWebGL2 ? "#define MORPHTARGETS_TEXTURE_STRIDE " + t.morphTextureStride : "",
          t.morphTargetsCount > 0 && t.isWebGL2 ? "#define MORPHTARGETS_COUNT " + t.morphTargetsCount : "",
          t.doubleSided ? "#define DOUBLE_SIDED" : "",
          t.flipSided ? "#define FLIP_SIDED" : "",
          t.shadowMapEnabled ? "#define USE_SHADOWMAP" : "",
          t.shadowMapEnabled ? "#define " + l : "",
          t.sizeAttenuation ? "#define USE_SIZEATTENUATION" : "",
          t.numLightProbes > 0 ? "#define USE_LIGHT_PROBES" : "",
          t.useLegacyLights ? "#define LEGACY_LIGHTS" : "",
          t.logarithmicDepthBuffer ? "#define USE_LOGDEPTHBUF" : "",
          t.logarithmicDepthBuffer && t.rendererExtensionFragDepth ? "#define USE_LOGDEPTHBUF_EXT" : "",
          "uniform mat4 modelMatrix;",
          "uniform mat4 modelViewMatrix;",
          "uniform mat4 projectionMatrix;",
          "uniform mat4 viewMatrix;",
          "uniform mat3 normalMatrix;",
          "uniform vec3 cameraPosition;",
          "uniform bool isOrthographic;",
          "#ifdef USE_INSTANCING",
          "	attribute mat4 instanceMatrix;",
          "#endif",
          "#ifdef USE_INSTANCING_COLOR",
          "	attribute vec3 instanceColor;",
          "#endif",
          "attribute vec3 position;",
          "attribute vec3 normal;",
          "attribute vec2 uv;",
          "#ifdef USE_UV1",
          "	attribute vec2 uv1;",
          "#endif",
          "#ifdef USE_UV2",
          "	attribute vec2 uv2;",
          "#endif",
          "#ifdef USE_UV3",
          "	attribute vec2 uv3;",
          "#endif",
          "#ifdef USE_TANGENT",
          "	attribute vec4 tangent;",
          "#endif",
          "#if defined( USE_COLOR_ALPHA )",
          "	attribute vec4 color;",
          "#elif defined( USE_COLOR )",
          "	attribute vec3 color;",
          "#endif",
          "#if ( defined( USE_MORPHTARGETS ) && ! defined( MORPHTARGETS_TEXTURE ) )",
          "	attribute vec3 morphTarget0;",
          "	attribute vec3 morphTarget1;",
          "	attribute vec3 morphTarget2;",
          "	attribute vec3 morphTarget3;",
          "	#ifdef USE_MORPHNORMALS",
          "		attribute vec3 morphNormal0;",
          "		attribute vec3 morphNormal1;",
          "		attribute vec3 morphNormal2;",
          "		attribute vec3 morphNormal3;",
          "	#else",
          "		attribute vec3 morphTarget4;",
          "		attribute vec3 morphTarget5;",
          "		attribute vec3 morphTarget6;",
          "		attribute vec3 morphTarget7;",
          "	#endif",
          "#endif",
          "#ifdef USE_SKINNING",
          "	attribute vec4 skinIndex;",
          "	attribute vec4 skinWeight;",
          "#endif",
          `
`,
        ].filter(ts).join(`
`)),
        (y = [
          p,
          xc(t),
          "#define SHADER_TYPE " + t.shaderType,
          "#define SHADER_NAME " + t.shaderName,
          v,
          t.useFog && t.fog ? "#define USE_FOG" : "",
          t.useFog && t.fogExp2 ? "#define FOG_EXP2" : "",
          t.map ? "#define USE_MAP" : "",
          t.matcap ? "#define USE_MATCAP" : "",
          t.envMap ? "#define USE_ENVMAP" : "",
          t.envMap ? "#define " + c : "",
          t.envMap ? "#define " + h : "",
          t.envMap ? "#define " + d : "",
          u ? "#define CUBEUV_TEXEL_WIDTH " + u.texelWidth : "",
          u ? "#define CUBEUV_TEXEL_HEIGHT " + u.texelHeight : "",
          u ? "#define CUBEUV_MAX_MIP " + u.maxMip + ".0" : "",
          t.lightMap ? "#define USE_LIGHTMAP" : "",
          t.aoMap ? "#define USE_AOMAP" : "",
          t.bumpMap ? "#define USE_BUMPMAP" : "",
          t.normalMap ? "#define USE_NORMALMAP" : "",
          t.normalMapObjectSpace ? "#define USE_NORMALMAP_OBJECTSPACE" : "",
          t.normalMapTangentSpace ? "#define USE_NORMALMAP_TANGENTSPACE" : "",
          t.emissiveMap ? "#define USE_EMISSIVEMAP" : "",
          t.anisotropy ? "#define USE_ANISOTROPY" : "",
          t.anisotropyMap ? "#define USE_ANISOTROPYMAP" : "",
          t.clearcoat ? "#define USE_CLEARCOAT" : "",
          t.clearcoatMap ? "#define USE_CLEARCOATMAP" : "",
          t.clearcoatRoughnessMap ? "#define USE_CLEARCOAT_ROUGHNESSMAP" : "",
          t.clearcoatNormalMap ? "#define USE_CLEARCOAT_NORMALMAP" : "",
          t.iridescence ? "#define USE_IRIDESCENCE" : "",
          t.iridescenceMap ? "#define USE_IRIDESCENCEMAP" : "",
          t.iridescenceThicknessMap ? "#define USE_IRIDESCENCE_THICKNESSMAP" : "",
          t.specularMap ? "#define USE_SPECULARMAP" : "",
          t.specularColorMap ? "#define USE_SPECULAR_COLORMAP" : "",
          t.specularIntensityMap ? "#define USE_SPECULAR_INTENSITYMAP" : "",
          t.roughnessMap ? "#define USE_ROUGHNESSMAP" : "",
          t.metalnessMap ? "#define USE_METALNESSMAP" : "",
          t.alphaMap ? "#define USE_ALPHAMAP" : "",
          t.alphaTest ? "#define USE_ALPHATEST" : "",
          t.alphaHash ? "#define USE_ALPHAHASH" : "",
          t.sheen ? "#define USE_SHEEN" : "",
          t.sheenColorMap ? "#define USE_SHEEN_COLORMAP" : "",
          t.sheenRoughnessMap ? "#define USE_SHEEN_ROUGHNESSMAP" : "",
          t.transmission ? "#define USE_TRANSMISSION" : "",
          t.transmissionMap ? "#define USE_TRANSMISSIONMAP" : "",
          t.thicknessMap ? "#define USE_THICKNESSMAP" : "",
          t.vertexTangents && t.flatShading === !1 ? "#define USE_TANGENT" : "",
          t.vertexColors || t.instancingColor ? "#define USE_COLOR" : "",
          t.vertexAlphas ? "#define USE_COLOR_ALPHA" : "",
          t.vertexUv1s ? "#define USE_UV1" : "",
          t.vertexUv2s ? "#define USE_UV2" : "",
          t.vertexUv3s ? "#define USE_UV3" : "",
          t.pointsUvs ? "#define USE_POINTS_UV" : "",
          t.gradientMap ? "#define USE_GRADIENTMAP" : "",
          t.flatShading ? "#define FLAT_SHADED" : "",
          t.doubleSided ? "#define DOUBLE_SIDED" : "",
          t.flipSided ? "#define FLIP_SIDED" : "",
          t.shadowMapEnabled ? "#define USE_SHADOWMAP" : "",
          t.shadowMapEnabled ? "#define " + l : "",
          t.premultipliedAlpha ? "#define PREMULTIPLIED_ALPHA" : "",
          t.numLightProbes > 0 ? "#define USE_LIGHT_PROBES" : "",
          t.useLegacyLights ? "#define LEGACY_LIGHTS" : "",
          t.decodeVideoTexture ? "#define DECODE_VIDEO_TEXTURE" : "",
          t.logarithmicDepthBuffer ? "#define USE_LOGDEPTHBUF" : "",
          t.logarithmicDepthBuffer && t.rendererExtensionFragDepth ? "#define USE_LOGDEPTHBUF_EXT" : "",
          "uniform mat4 viewMatrix;",
          "uniform vec3 cameraPosition;",
          "uniform bool isOrthographic;",
          t.toneMapping !== ii ? "#define TONE_MAPPING" : "",
          t.toneMapping !== ii ? ke.tonemapping_pars_fragment : "",
          t.toneMapping !== ii ? B0("toneMapping", t.toneMapping) : "",
          t.dithering ? "#define DITHERING" : "",
          t.opaque ? "#define OPAQUE" : "",
          ke.colorspace_pars_fragment,
          I0("linearToOutputTexel", t.outputColorSpace),
          t.useDepthPacking ? "#define DEPTH_PACKING " + t.depthPacking : "",
          `
`,
        ].filter(ts).join(`
`))),
      (o = eo(o)),
      (o = pc(o, t)),
      (o = mc(o, t)),
      (a = eo(a)),
      (a = pc(a, t)),
      (a = mc(a, t)),
      (o = gc(o)),
      (a = gc(a)),
      t.isWebGL2 &&
        t.isRawShaderMaterial !== !0 &&
        ((x = `#version 300 es
`),
        (f =
          [
            g,
            "precision mediump sampler2DArray;",
            "#define attribute in",
            "#define varying out",
            "#define texture2D texture",
          ].join(`
`) +
          `
` +
          f),
        (y =
          [
            "precision mediump sampler2DArray;",
            "#define varying in",
            t.glslVersion === Fl ? "" : "layout(location = 0) out highp vec4 pc_fragColor;",
            t.glslVersion === Fl ? "" : "#define gl_FragColor pc_fragColor",
            "#define gl_FragDepthEXT gl_FragDepth",
            "#define texture2D texture",
            "#define textureCube texture",
            "#define texture2DProj textureProj",
            "#define texture2DLodEXT textureLod",
            "#define texture2DProjLodEXT textureProjLod",
            "#define textureCubeLodEXT textureLod",
            "#define texture2DGradEXT textureGrad",
            "#define texture2DProjGradEXT textureProjGrad",
            "#define textureCubeGradEXT textureGrad",
          ].join(`
`) +
          `
` +
          y)));
    let _ = x + f + o,
      M = x + y + a,
      E = dc(s, s.VERTEX_SHADER, _),
      S = dc(s, s.FRAGMENT_SHADER, M);
    (s.attachShader(m, E),
      s.attachShader(m, S),
      t.index0AttributeName !== void 0
        ? s.bindAttribLocation(m, 0, t.index0AttributeName)
        : t.morphTargets === !0 && s.bindAttribLocation(m, 0, "position"),
      s.linkProgram(m));
    function L(H) {
      if (n.debug.checkShaderErrors) {
        let Y = s.getProgramInfoLog(m).trim(),
          R = s.getShaderInfoLog(E).trim(),
          I = s.getShaderInfoLog(S).trim(),
          F = !0,
          Z = !0;
        if (s.getProgramParameter(m, s.LINK_STATUS) === !1)
          if (((F = !1), typeof n.debug.onShaderError == "function")) n.debug.onShaderError(s, m, E, S);
          else {
            let V = fc(s, E, "vertex"),
              O = fc(s, S, "fragment");
            console.error(
              "THREE.WebGLProgram: Shader Error " +
                s.getError() +
                " - VALIDATE_STATUS " +
                s.getProgramParameter(m, s.VALIDATE_STATUS) +
                `

Program Info Log: ` +
                Y +
                `
` +
                V +
                `
` +
                O,
            );
          }
        else Y !== "" ? console.warn("THREE.WebGLProgram: Program Info Log:", Y) : (R === "" || I === "") && (Z = !1);
        Z &&
          (H.diagnostics = {
            runnable: F,
            programLog: Y,
            vertexShader: { log: R, prefix: f },
            fragmentShader: { log: I, prefix: y },
          });
      }
      (s.deleteShader(E), s.deleteShader(S), (b = new ss(s, m)), (A = V0(s, m)));
    }
    let b;
    this.getUniforms = function () {
      return (b === void 0 && L(this), b);
    };
    let A;
    this.getAttributes = function () {
      return (A === void 0 && L(this), A);
    };
    let P = t.rendererExtensionParallelShaderCompile === !1;
    return (
      (this.isReady = function () {
        return (P === !1 && (P = s.getProgramParameter(m, R0)), P);
      }),
      (this.destroy = function () {
        (i.releaseStatesOfProgram(this), s.deleteProgram(m), (this.program = void 0));
      }),
      (this.type = t.shaderType),
      (this.name = t.shaderName),
      (this.id = C0++),
      (this.cacheKey = e),
      (this.usedTimes = 1),
      (this.program = m),
      (this.vertexShader = E),
      (this.fragmentShader = S),
      this
    );
  }
  var j0 = 0,
    to = class {
      constructor() {
        ((this.shaderCache = new Map()), (this.materialCache = new Map()));
      }
      update(e) {
        let t = e.vertexShader,
          i = e.fragmentShader,
          s = this._getShaderStage(t),
          r = this._getShaderStage(i),
          o = this._getShaderCacheForMaterial(e);
        return (o.has(s) === !1 && (o.add(s), s.usedTimes++), o.has(r) === !1 && (o.add(r), r.usedTimes++), this);
      }
      remove(e) {
        let t = this.materialCache.get(e);
        for (let i of t) (i.usedTimes--, i.usedTimes === 0 && this.shaderCache.delete(i.code));
        return (this.materialCache.delete(e), this);
      }
      getVertexShaderID(e) {
        return this._getShaderStage(e.vertexShader).id;
      }
      getFragmentShaderID(e) {
        return this._getShaderStage(e.fragmentShader).id;
      }
      dispose() {
        (this.shaderCache.clear(), this.materialCache.clear());
      }
      _getShaderCacheForMaterial(e) {
        let t = this.materialCache,
          i = t.get(e);
        return (i === void 0 && ((i = new Set()), t.set(e, i)), i);
      }
      _getShaderStage(e) {
        let t = this.shaderCache,
          i = t.get(e);
        return (i === void 0 && ((i = new no(e)), t.set(e, i)), i);
      }
    },
    no = class {
      constructor(e) {
        ((this.id = j0++), (this.code = e), (this.usedTimes = 0));
      }
    };
  function Q0(n, e, t, i, s, r, o) {
    let a = new Dr(),
      l = new to(),
      c = [],
      h = s.isWebGL2,
      d = s.logarithmicDepthBuffer,
      u = s.vertexTextures,
      p = s.precision,
      g = {
        MeshDepthMaterial: "depth",
        MeshDistanceMaterial: "distanceRGBA",
        MeshNormalMaterial: "normal",
        MeshBasicMaterial: "basic",
        MeshLambertMaterial: "lambert",
        MeshPhongMaterial: "phong",
        MeshToonMaterial: "toon",
        MeshStandardMaterial: "physical",
        MeshPhysicalMaterial: "physical",
        MeshMatcapMaterial: "matcap",
        LineBasicMaterial: "basic",
        LineDashedMaterial: "dashed",
        PointsMaterial: "points",
        ShadowMaterial: "shadow",
        SpriteMaterial: "sprite",
      };
    function v(b) {
      return b === 0 ? "uv" : `uv${b}`;
    }
    function m(b, A, P, H, Y) {
      let R = H.fog,
        I = Y.geometry,
        F = b.isMeshStandardMaterial ? H.environment : null,
        Z = (b.isMeshStandardMaterial ? t : e).get(b.envMap || F),
        V = Z && Z.mapping === kr ? Z.image.height : null,
        O = g[b.type];
      b.precision !== null &&
        ((p = s.getMaxPrecision(b.precision)),
        p !== b.precision &&
          console.warn("THREE.WebGLProgram.getParameters:", b.precision, "not supported, using", p, "instead."));
      let G = I.morphAttributes.position || I.morphAttributes.normal || I.morphAttributes.color,
        j = G !== void 0 ? G.length : 0,
        ne = 0;
      (I.morphAttributes.position !== void 0 && (ne = 1),
        I.morphAttributes.normal !== void 0 && (ne = 2),
        I.morphAttributes.color !== void 0 && (ne = 3));
      let $, B, q, oe;
      if (O) {
        let Ht = En[O];
        (($ = Ht.vertexShader), (B = Ht.fragmentShader));
      } else
        (($ = b.vertexShader),
          (B = b.fragmentShader),
          l.update(b),
          (q = l.getVertexShaderID(b)),
          (oe = l.getFragmentShaderID(b)));
      let se = n.getRenderTarget(),
        he = Y.isInstancedMesh === !0,
        Te = Y.isBatchedMesh === !0,
        ye = !!b.map,
        ue = !!b.matcap,
        C = !!Z,
        Le = !!b.aoMap,
        pe = !!b.lightMap,
        Me = !!b.bumpMap,
        de = !!b.normalMap,
        $e = !!b.displacementMap,
        Se = !!b.emissiveMap,
        U = !!b.metalnessMap,
        T = !!b.roughnessMap,
        k = b.anisotropy > 0,
        te = b.clearcoat > 0,
        ee = b.iridescence > 0,
        Q = b.sheen > 0,
        ve = b.transmission > 0,
        ce = k && !!b.anisotropyMap,
        me = te && !!b.clearcoatMap,
        Ae = te && !!b.clearcoatNormalMap,
        Fe = te && !!b.clearcoatRoughnessMap,
        K = ee && !!b.iridescenceMap,
        qe = ee && !!b.iridescenceThicknessMap,
        He = Q && !!b.sheenColorMap,
        Re = Q && !!b.sheenRoughnessMap,
        _e = !!b.specularMap,
        ge = !!b.specularColorMap,
        Be = !!b.specularIntensityMap,
        Je = ve && !!b.transmissionMap,
        it = ve && !!b.thicknessMap,
        Ve = !!b.gradientMap,
        ie = !!b.alphaMap,
        D = b.alphaTest > 0,
        le = !!b.alphaHash,
        re = !!b.extensions,
        Ue = !!I.attributes.uv1,
        Ee = !!I.attributes.uv2,
        et = !!I.attributes.uv3,
        tt = ii;
      return (
        b.toneMapped && (se === null || se.isXRRenderTarget === !0) && (tt = n.toneMapping),
        {
          isWebGL2: h,
          shaderID: O,
          shaderType: b.type,
          shaderName: b.name,
          vertexShader: $,
          fragmentShader: B,
          defines: b.defines,
          customVertexShaderID: q,
          customFragmentShaderID: oe,
          isRawShaderMaterial: b.isRawShaderMaterial === !0,
          glslVersion: b.glslVersion,
          precision: p,
          batching: Te,
          instancing: he,
          instancingColor: he && Y.instanceColor !== null,
          supportsVertexTextures: u,
          outputColorSpace: se === null ? n.outputColorSpace : se.isXRRenderTarget === !0 ? se.texture.colorSpace : On,
          map: ye,
          matcap: ue,
          envMap: C,
          envMapMode: C && Z.mapping,
          envMapCubeUVHeight: V,
          aoMap: Le,
          lightMap: pe,
          bumpMap: Me,
          normalMap: de,
          displacementMap: u && $e,
          emissiveMap: Se,
          normalMapObjectSpace: de && b.normalMapType === mu,
          normalMapTangentSpace: de && b.normalMapType === pu,
          metalnessMap: U,
          roughnessMap: T,
          anisotropy: k,
          anisotropyMap: ce,
          clearcoat: te,
          clearcoatMap: me,
          clearcoatNormalMap: Ae,
          clearcoatRoughnessMap: Fe,
          iridescence: ee,
          iridescenceMap: K,
          iridescenceThicknessMap: qe,
          sheen: Q,
          sheenColorMap: He,
          sheenRoughnessMap: Re,
          specularMap: _e,
          specularColorMap: ge,
          specularIntensityMap: Be,
          transmission: ve,
          transmissionMap: Je,
          thicknessMap: it,
          gradientMap: Ve,
          opaque: b.transparent === !1 && b.blending === ns,
          alphaMap: ie,
          alphaTest: D,
          alphaHash: le,
          combine: b.combine,
          mapUv: ye && v(b.map.channel),
          aoMapUv: Le && v(b.aoMap.channel),
          lightMapUv: pe && v(b.lightMap.channel),
          bumpMapUv: Me && v(b.bumpMap.channel),
          normalMapUv: de && v(b.normalMap.channel),
          displacementMapUv: $e && v(b.displacementMap.channel),
          emissiveMapUv: Se && v(b.emissiveMap.channel),
          metalnessMapUv: U && v(b.metalnessMap.channel),
          roughnessMapUv: T && v(b.roughnessMap.channel),
          anisotropyMapUv: ce && v(b.anisotropyMap.channel),
          clearcoatMapUv: me && v(b.clearcoatMap.channel),
          clearcoatNormalMapUv: Ae && v(b.clearcoatNormalMap.channel),
          clearcoatRoughnessMapUv: Fe && v(b.clearcoatRoughnessMap.channel),
          iridescenceMapUv: K && v(b.iridescenceMap.channel),
          iridescenceThicknessMapUv: qe && v(b.iridescenceThicknessMap.channel),
          sheenColorMapUv: He && v(b.sheenColorMap.channel),
          sheenRoughnessMapUv: Re && v(b.sheenRoughnessMap.channel),
          specularMapUv: _e && v(b.specularMap.channel),
          specularColorMapUv: ge && v(b.specularColorMap.channel),
          specularIntensityMapUv: Be && v(b.specularIntensityMap.channel),
          transmissionMapUv: Je && v(b.transmissionMap.channel),
          thicknessMapUv: it && v(b.thicknessMap.channel),
          alphaMapUv: ie && v(b.alphaMap.channel),
          vertexTangents: !!I.attributes.tangent && (de || k),
          vertexColors: b.vertexColors,
          vertexAlphas: b.vertexColors === !0 && !!I.attributes.color && I.attributes.color.itemSize === 4,
          vertexUv1s: Ue,
          vertexUv2s: Ee,
          vertexUv3s: et,
          pointsUvs: Y.isPoints === !0 && !!I.attributes.uv && (ye || ie),
          fog: !!R,
          useFog: b.fog === !0,
          fogExp2: R && R.isFogExp2,
          flatShading: b.flatShading === !0,
          sizeAttenuation: b.sizeAttenuation === !0,
          logarithmicDepthBuffer: d,
          skinning: Y.isSkinnedMesh === !0,
          morphTargets: I.morphAttributes.position !== void 0,
          morphNormals: I.morphAttributes.normal !== void 0,
          morphColors: I.morphAttributes.color !== void 0,
          morphTargetsCount: j,
          morphTextureStride: ne,
          numDirLights: A.directional.length,
          numPointLights: A.point.length,
          numSpotLights: A.spot.length,
          numSpotLightMaps: A.spotLightMap.length,
          numRectAreaLights: A.rectArea.length,
          numHemiLights: A.hemi.length,
          numDirLightShadows: A.directionalShadowMap.length,
          numPointLightShadows: A.pointShadowMap.length,
          numSpotLightShadows: A.spotShadowMap.length,
          numSpotLightShadowsWithMaps: A.numSpotLightShadowsWithMaps,
          numLightProbes: A.numLightProbes,
          numClippingPlanes: o.numPlanes,
          numClipIntersection: o.numIntersection,
          dithering: b.dithering,
          shadowMapEnabled: n.shadowMap.enabled && P.length > 0,
          shadowMapType: n.shadowMap.type,
          toneMapping: tt,
          useLegacyLights: n._useLegacyLights,
          decodeVideoTexture: ye && b.map.isVideoTexture === !0 && Ke.getTransfer(b.map.colorSpace) === st,
          premultipliedAlpha: b.premultipliedAlpha,
          doubleSided: b.side === Qt,
          flipSided: b.side === It,
          useDepthPacking: b.depthPacking >= 0,
          depthPacking: b.depthPacking || 0,
          index0AttributeName: b.index0AttributeName,
          extensionDerivatives: re && b.extensions.derivatives === !0,
          extensionFragDepth: re && b.extensions.fragDepth === !0,
          extensionDrawBuffers: re && b.extensions.drawBuffers === !0,
          extensionShaderTextureLOD: re && b.extensions.shaderTextureLOD === !0,
          extensionClipCullDistance: re && b.extensions.clipCullDistance && i.has("WEBGL_clip_cull_distance"),
          rendererExtensionFragDepth: h || i.has("EXT_frag_depth"),
          rendererExtensionDrawBuffers: h || i.has("WEBGL_draw_buffers"),
          rendererExtensionShaderTextureLod: h || i.has("EXT_shader_texture_lod"),
          rendererExtensionParallelShaderCompile: i.has("KHR_parallel_shader_compile"),
          customProgramCacheKey: b.customProgramCacheKey(),
        }
      );
    }
    function f(b) {
      let A = [];
      if (
        (b.shaderID ? A.push(b.shaderID) : (A.push(b.customVertexShaderID), A.push(b.customFragmentShaderID)),
        b.defines !== void 0)
      )
        for (let P in b.defines) (A.push(P), A.push(b.defines[P]));
      return (
        b.isRawShaderMaterial === !1 && (y(A, b), x(A, b), A.push(n.outputColorSpace)),
        A.push(b.customProgramCacheKey),
        A.join()
      );
    }
    function y(b, A) {
      (b.push(A.precision),
        b.push(A.outputColorSpace),
        b.push(A.envMapMode),
        b.push(A.envMapCubeUVHeight),
        b.push(A.mapUv),
        b.push(A.alphaMapUv),
        b.push(A.lightMapUv),
        b.push(A.aoMapUv),
        b.push(A.bumpMapUv),
        b.push(A.normalMapUv),
        b.push(A.displacementMapUv),
        b.push(A.emissiveMapUv),
        b.push(A.metalnessMapUv),
        b.push(A.roughnessMapUv),
        b.push(A.anisotropyMapUv),
        b.push(A.clearcoatMapUv),
        b.push(A.clearcoatNormalMapUv),
        b.push(A.clearcoatRoughnessMapUv),
        b.push(A.iridescenceMapUv),
        b.push(A.iridescenceThicknessMapUv),
        b.push(A.sheenColorMapUv),
        b.push(A.sheenRoughnessMapUv),
        b.push(A.specularMapUv),
        b.push(A.specularColorMapUv),
        b.push(A.specularIntensityMapUv),
        b.push(A.transmissionMapUv),
        b.push(A.thicknessMapUv),
        b.push(A.combine),
        b.push(A.fogExp2),
        b.push(A.sizeAttenuation),
        b.push(A.morphTargetsCount),
        b.push(A.morphAttributeCount),
        b.push(A.numDirLights),
        b.push(A.numPointLights),
        b.push(A.numSpotLights),
        b.push(A.numSpotLightMaps),
        b.push(A.numHemiLights),
        b.push(A.numRectAreaLights),
        b.push(A.numDirLightShadows),
        b.push(A.numPointLightShadows),
        b.push(A.numSpotLightShadows),
        b.push(A.numSpotLightShadowsWithMaps),
        b.push(A.numLightProbes),
        b.push(A.shadowMapType),
        b.push(A.toneMapping),
        b.push(A.numClippingPlanes),
        b.push(A.numClipIntersection),
        b.push(A.depthPacking));
    }
    function x(b, A) {
      (a.disableAll(),
        A.isWebGL2 && a.enable(0),
        A.supportsVertexTextures && a.enable(1),
        A.instancing && a.enable(2),
        A.instancingColor && a.enable(3),
        A.matcap && a.enable(4),
        A.envMap && a.enable(5),
        A.normalMapObjectSpace && a.enable(6),
        A.normalMapTangentSpace && a.enable(7),
        A.clearcoat && a.enable(8),
        A.iridescence && a.enable(9),
        A.alphaTest && a.enable(10),
        A.vertexColors && a.enable(11),
        A.vertexAlphas && a.enable(12),
        A.vertexUv1s && a.enable(13),
        A.vertexUv2s && a.enable(14),
        A.vertexUv3s && a.enable(15),
        A.vertexTangents && a.enable(16),
        A.anisotropy && a.enable(17),
        A.alphaHash && a.enable(18),
        A.batching && a.enable(19),
        b.push(a.mask),
        a.disableAll(),
        A.fog && a.enable(0),
        A.useFog && a.enable(1),
        A.flatShading && a.enable(2),
        A.logarithmicDepthBuffer && a.enable(3),
        A.skinning && a.enable(4),
        A.morphTargets && a.enable(5),
        A.morphNormals && a.enable(6),
        A.morphColors && a.enable(7),
        A.premultipliedAlpha && a.enable(8),
        A.shadowMapEnabled && a.enable(9),
        A.useLegacyLights && a.enable(10),
        A.doubleSided && a.enable(11),
        A.flipSided && a.enable(12),
        A.useDepthPacking && a.enable(13),
        A.dithering && a.enable(14),
        A.transmission && a.enable(15),
        A.sheen && a.enable(16),
        A.opaque && a.enable(17),
        A.pointsUvs && a.enable(18),
        A.decodeVideoTexture && a.enable(19),
        b.push(a.mask));
    }
    function _(b) {
      let A = g[b.type],
        P;
      if (A) {
        let H = En[A];
        P = zu.clone(H.uniforms);
      } else P = b.uniforms;
      return P;
    }
    function M(b, A) {
      let P;
      for (let H = 0, Y = c.length; H < Y; H++) {
        let R = c[H];
        if (R.cacheKey === A) {
          ((P = R), ++P.usedTimes);
          break;
        }
      }
      return (P === void 0 && ((P = new q0(n, A, b, r)), c.push(P)), P);
    }
    function E(b) {
      if (--b.usedTimes === 0) {
        let A = c.indexOf(b);
        ((c[A] = c[c.length - 1]), c.pop(), b.destroy());
      }
    }
    function S(b) {
      l.remove(b);
    }
    function L() {
      l.dispose();
    }
    return {
      getParameters: m,
      getProgramCacheKey: f,
      getUniforms: _,
      acquireProgram: M,
      releaseProgram: E,
      releaseShaderCache: S,
      programs: c,
      dispose: L,
    };
  }
  function K0() {
    let n = new WeakMap();
    function e(r) {
      let o = n.get(r);
      return (o === void 0 && ((o = {}), n.set(r, o)), o);
    }
    function t(r) {
      n.delete(r);
    }
    function i(r, o, a) {
      n.get(r)[o] = a;
    }
    function s() {
      n = new WeakMap();
    }
    return { get: e, remove: t, update: i, dispose: s };
  }
  function em(n, e) {
    return n.groupOrder !== e.groupOrder
      ? n.groupOrder - e.groupOrder
      : n.renderOrder !== e.renderOrder
        ? n.renderOrder - e.renderOrder
        : n.material.id !== e.material.id
          ? n.material.id - e.material.id
          : n.z !== e.z
            ? n.z - e.z
            : n.id - e.id;
  }
  function vc(n, e) {
    return n.groupOrder !== e.groupOrder
      ? n.groupOrder - e.groupOrder
      : n.renderOrder !== e.renderOrder
        ? n.renderOrder - e.renderOrder
        : n.z !== e.z
          ? e.z - n.z
          : n.id - e.id;
  }
  function _c() {
    let n = [],
      e = 0,
      t = [],
      i = [],
      s = [];
    function r() {
      ((e = 0), (t.length = 0), (i.length = 0), (s.length = 0));
    }
    function o(d, u, p, g, v, m) {
      let f = n[e];
      return (
        f === void 0
          ? ((f = {
              id: d.id,
              object: d,
              geometry: u,
              material: p,
              groupOrder: g,
              renderOrder: d.renderOrder,
              z: v,
              group: m,
            }),
            (n[e] = f))
          : ((f.id = d.id),
            (f.object = d),
            (f.geometry = u),
            (f.material = p),
            (f.groupOrder = g),
            (f.renderOrder = d.renderOrder),
            (f.z = v),
            (f.group = m)),
        e++,
        f
      );
    }
    function a(d, u, p, g, v, m) {
      let f = o(d, u, p, g, v, m);
      p.transmission > 0 ? i.push(f) : p.transparent === !0 ? s.push(f) : t.push(f);
    }
    function l(d, u, p, g, v, m) {
      let f = o(d, u, p, g, v, m);
      p.transmission > 0 ? i.unshift(f) : p.transparent === !0 ? s.unshift(f) : t.unshift(f);
    }
    function c(d, u) {
      (t.length > 1 && t.sort(d || em), i.length > 1 && i.sort(u || vc), s.length > 1 && s.sort(u || vc));
    }
    function h() {
      for (let d = e, u = n.length; d < u; d++) {
        let p = n[d];
        if (p.id === null) break;
        ((p.id = null), (p.object = null), (p.geometry = null), (p.material = null), (p.group = null));
      }
    }
    return { opaque: t, transmissive: i, transparent: s, init: r, push: a, unshift: l, finish: h, sort: c };
  }
  function tm() {
    let n = new WeakMap();
    function e(i, s) {
      let r = n.get(i),
        o;
      return (
        r === void 0 ? ((o = new _c()), n.set(i, [o])) : s >= r.length ? ((o = new _c()), r.push(o)) : (o = r[s]),
        o
      );
    }
    function t() {
      n = new WeakMap();
    }
    return { get: e, dispose: t };
  }
  function nm() {
    let n = {};
    return {
      get: function (e) {
        if (n[e.id] !== void 0) return n[e.id];
        let t;
        switch (e.type) {
          case "DirectionalLight":
            t = { direction: new z(), color: new je() };
            break;
          case "SpotLight":
            t = {
              position: new z(),
              direction: new z(),
              color: new je(),
              distance: 0,
              coneCos: 0,
              penumbraCos: 0,
              decay: 0,
            };
            break;
          case "PointLight":
            t = { position: new z(), color: new je(), distance: 0, decay: 0 };
            break;
          case "HemisphereLight":
            t = { direction: new z(), skyColor: new je(), groundColor: new je() };
            break;
          case "RectAreaLight":
            t = { color: new je(), position: new z(), halfWidth: new z(), halfHeight: new z() };
            break;
        }
        return ((n[e.id] = t), t);
      },
    };
  }
  function im() {
    let n = {};
    return {
      get: function (e) {
        if (n[e.id] !== void 0) return n[e.id];
        let t;
        switch (e.type) {
          case "DirectionalLight":
            t = { shadowBias: 0, shadowNormalBias: 0, shadowRadius: 1, shadowMapSize: new Qe() };
            break;
          case "SpotLight":
            t = { shadowBias: 0, shadowNormalBias: 0, shadowRadius: 1, shadowMapSize: new Qe() };
            break;
          case "PointLight":
            t = {
              shadowBias: 0,
              shadowNormalBias: 0,
              shadowRadius: 1,
              shadowMapSize: new Qe(),
              shadowCameraNear: 1,
              shadowCameraFar: 1e3,
            };
            break;
        }
        return ((n[e.id] = t), t);
      },
    };
  }
  var sm = 0;
  function rm(n, e) {
    return (e.castShadow ? 2 : 0) - (n.castShadow ? 2 : 0) + (e.map ? 1 : 0) - (n.map ? 1 : 0);
  }
  function am(n, e) {
    let t = new nm(),
      i = im(),
      s = {
        version: 0,
        hash: {
          directionalLength: -1,
          pointLength: -1,
          spotLength: -1,
          rectAreaLength: -1,
          hemiLength: -1,
          numDirectionalShadows: -1,
          numPointShadows: -1,
          numSpotShadows: -1,
          numSpotMaps: -1,
          numLightProbes: -1,
        },
        ambient: [0, 0, 0],
        probe: [],
        directional: [],
        directionalShadow: [],
        directionalShadowMap: [],
        directionalShadowMatrix: [],
        spot: [],
        spotLightMap: [],
        spotShadow: [],
        spotShadowMap: [],
        spotLightMatrix: [],
        rectArea: [],
        rectAreaLTC1: null,
        rectAreaLTC2: null,
        point: [],
        pointShadow: [],
        pointShadowMap: [],
        pointShadowMatrix: [],
        hemi: [],
        numSpotLightShadowsWithMaps: 0,
        numLightProbes: 0,
      };
    for (let h = 0; h < 9; h++) s.probe.push(new z());
    let r = new z(),
      o = new Bt(),
      a = new Bt();
    function l(h, d) {
      let u = 0,
        p = 0,
        g = 0;
      for (let H = 0; H < 9; H++) s.probe[H].set(0, 0, 0);
      let v = 0,
        m = 0,
        f = 0,
        y = 0,
        x = 0,
        _ = 0,
        M = 0,
        E = 0,
        S = 0,
        L = 0,
        b = 0;
      h.sort(rm);
      let A = d === !0 ? Math.PI : 1;
      for (let H = 0, Y = h.length; H < Y; H++) {
        let R = h[H],
          I = R.color,
          F = R.intensity,
          Z = R.distance,
          V = R.shadow && R.shadow.map ? R.shadow.map.texture : null;
        if (R.isAmbientLight) ((u += I.r * F * A), (p += I.g * F * A), (g += I.b * F * A));
        else if (R.isLightProbe) {
          for (let O = 0; O < 9; O++) s.probe[O].addScaledVector(R.sh.coefficients[O], F);
          b++;
        } else if (R.isDirectionalLight) {
          let O = t.get(R);
          if ((O.color.copy(R.color).multiplyScalar(R.intensity * A), R.castShadow)) {
            let G = R.shadow,
              j = i.get(R);
            ((j.shadowBias = G.bias),
              (j.shadowNormalBias = G.normalBias),
              (j.shadowRadius = G.radius),
              (j.shadowMapSize = G.mapSize),
              (s.directionalShadow[v] = j),
              (s.directionalShadowMap[v] = V),
              (s.directionalShadowMatrix[v] = R.shadow.matrix),
              _++);
          }
          ((s.directional[v] = O), v++);
        } else if (R.isSpotLight) {
          let O = t.get(R);
          (O.position.setFromMatrixPosition(R.matrixWorld),
            O.color.copy(I).multiplyScalar(F * A),
            (O.distance = Z),
            (O.coneCos = Math.cos(R.angle)),
            (O.penumbraCos = Math.cos(R.angle * (1 - R.penumbra))),
            (O.decay = R.decay),
            (s.spot[f] = O));
          let G = R.shadow;
          if (
            (R.map && ((s.spotLightMap[S] = R.map), S++, G.updateMatrices(R), R.castShadow && L++),
            (s.spotLightMatrix[f] = G.matrix),
            R.castShadow)
          ) {
            let j = i.get(R);
            ((j.shadowBias = G.bias),
              (j.shadowNormalBias = G.normalBias),
              (j.shadowRadius = G.radius),
              (j.shadowMapSize = G.mapSize),
              (s.spotShadow[f] = j),
              (s.spotShadowMap[f] = V),
              E++);
          }
          f++;
        } else if (R.isRectAreaLight) {
          let O = t.get(R);
          (O.color.copy(I).multiplyScalar(F),
            O.halfWidth.set(R.width * 0.5, 0, 0),
            O.halfHeight.set(0, R.height * 0.5, 0),
            (s.rectArea[y] = O),
            y++);
        } else if (R.isPointLight) {
          let O = t.get(R);
          if (
            (O.color.copy(R.color).multiplyScalar(R.intensity * A),
            (O.distance = R.distance),
            (O.decay = R.decay),
            R.castShadow)
          ) {
            let G = R.shadow,
              j = i.get(R);
            ((j.shadowBias = G.bias),
              (j.shadowNormalBias = G.normalBias),
              (j.shadowRadius = G.radius),
              (j.shadowMapSize = G.mapSize),
              (j.shadowCameraNear = G.camera.near),
              (j.shadowCameraFar = G.camera.far),
              (s.pointShadow[m] = j),
              (s.pointShadowMap[m] = V),
              (s.pointShadowMatrix[m] = R.shadow.matrix),
              M++);
          }
          ((s.point[m] = O), m++);
        } else if (R.isHemisphereLight) {
          let O = t.get(R);
          (O.skyColor.copy(R.color).multiplyScalar(F * A),
            O.groundColor.copy(R.groundColor).multiplyScalar(F * A),
            (s.hemi[x] = O),
            x++);
        }
      }
      (y > 0 &&
        (e.isWebGL2
          ? n.has("OES_texture_float_linear") === !0
            ? ((s.rectAreaLTC1 = ae.LTC_FLOAT_1), (s.rectAreaLTC2 = ae.LTC_FLOAT_2))
            : ((s.rectAreaLTC1 = ae.LTC_HALF_1), (s.rectAreaLTC2 = ae.LTC_HALF_2))
          : n.has("OES_texture_float_linear") === !0
            ? ((s.rectAreaLTC1 = ae.LTC_FLOAT_1), (s.rectAreaLTC2 = ae.LTC_FLOAT_2))
            : n.has("OES_texture_half_float_linear") === !0
              ? ((s.rectAreaLTC1 = ae.LTC_HALF_1), (s.rectAreaLTC2 = ae.LTC_HALF_2))
              : console.error("THREE.WebGLRenderer: Unable to use RectAreaLight. Missing WebGL extensions.")),
        (s.ambient[0] = u),
        (s.ambient[1] = p),
        (s.ambient[2] = g));
      let P = s.hash;
      (P.directionalLength !== v ||
        P.pointLength !== m ||
        P.spotLength !== f ||
        P.rectAreaLength !== y ||
        P.hemiLength !== x ||
        P.numDirectionalShadows !== _ ||
        P.numPointShadows !== M ||
        P.numSpotShadows !== E ||
        P.numSpotMaps !== S ||
        P.numLightProbes !== b) &&
        ((s.directional.length = v),
        (s.spot.length = f),
        (s.rectArea.length = y),
        (s.point.length = m),
        (s.hemi.length = x),
        (s.directionalShadow.length = _),
        (s.directionalShadowMap.length = _),
        (s.pointShadow.length = M),
        (s.pointShadowMap.length = M),
        (s.spotShadow.length = E),
        (s.spotShadowMap.length = E),
        (s.directionalShadowMatrix.length = _),
        (s.pointShadowMatrix.length = M),
        (s.spotLightMatrix.length = E + S - L),
        (s.spotLightMap.length = S),
        (s.numSpotLightShadowsWithMaps = L),
        (s.numLightProbes = b),
        (P.directionalLength = v),
        (P.pointLength = m),
        (P.spotLength = f),
        (P.rectAreaLength = y),
        (P.hemiLength = x),
        (P.numDirectionalShadows = _),
        (P.numPointShadows = M),
        (P.numSpotShadows = E),
        (P.numSpotMaps = S),
        (P.numLightProbes = b),
        (s.version = sm++));
    }
    function c(h, d) {
      let u = 0,
        p = 0,
        g = 0,
        v = 0,
        m = 0,
        f = d.matrixWorldInverse;
      for (let y = 0, x = h.length; y < x; y++) {
        let _ = h[y];
        if (_.isDirectionalLight) {
          let M = s.directional[u];
          (M.direction.setFromMatrixPosition(_.matrixWorld),
            r.setFromMatrixPosition(_.target.matrixWorld),
            M.direction.sub(r),
            M.direction.transformDirection(f),
            u++);
        } else if (_.isSpotLight) {
          let M = s.spot[g];
          (M.position.setFromMatrixPosition(_.matrixWorld),
            M.position.applyMatrix4(f),
            M.direction.setFromMatrixPosition(_.matrixWorld),
            r.setFromMatrixPosition(_.target.matrixWorld),
            M.direction.sub(r),
            M.direction.transformDirection(f),
            g++);
        } else if (_.isRectAreaLight) {
          let M = s.rectArea[v];
          (M.position.setFromMatrixPosition(_.matrixWorld),
            M.position.applyMatrix4(f),
            a.identity(),
            o.copy(_.matrixWorld),
            o.premultiply(f),
            a.extractRotation(o),
            M.halfWidth.set(_.width * 0.5, 0, 0),
            M.halfHeight.set(0, _.height * 0.5, 0),
            M.halfWidth.applyMatrix4(a),
            M.halfHeight.applyMatrix4(a),
            v++);
        } else if (_.isPointLight) {
          let M = s.point[p];
          (M.position.setFromMatrixPosition(_.matrixWorld), M.position.applyMatrix4(f), p++);
        } else if (_.isHemisphereLight) {
          let M = s.hemi[m];
          (M.direction.setFromMatrixPosition(_.matrixWorld), M.direction.transformDirection(f), m++);
        }
      }
    }
    return { setup: l, setupView: c, state: s };
  }
  function bc(n, e) {
    let t = new am(n, e),
      i = [],
      s = [];
    function r() {
      ((i.length = 0), (s.length = 0));
    }
    function o(d) {
      i.push(d);
    }
    function a(d) {
      s.push(d);
    }
    function l(d) {
      t.setup(i, d);
    }
    function c(d) {
      t.setupView(i, d);
    }
    return {
      init: r,
      state: { lightsArray: i, shadowsArray: s, lights: t },
      setupLights: l,
      setupLightsView: c,
      pushLight: o,
      pushShadow: a,
    };
  }
  function om(n, e) {
    let t = new WeakMap();
    function i(r, o = 0) {
      let a = t.get(r),
        l;
      return (
        a === void 0
          ? ((l = new bc(n, e)), t.set(r, [l]))
          : o >= a.length
            ? ((l = new bc(n, e)), a.push(l))
            : (l = a[o]),
        l
      );
    }
    function s() {
      t = new WeakMap();
    }
    return { get: i, dispose: s };
  }
  var io = class extends cs {
      constructor(e) {
        (super(),
          (this.isMeshDepthMaterial = !0),
          (this.type = "MeshDepthMaterial"),
          (this.depthPacking = du),
          (this.map = null),
          (this.alphaMap = null),
          (this.displacementMap = null),
          (this.displacementScale = 1),
          (this.displacementBias = 0),
          (this.wireframe = !1),
          (this.wireframeLinewidth = 1),
          this.setValues(e));
      }
      copy(e) {
        return (
          super.copy(e),
          (this.depthPacking = e.depthPacking),
          (this.map = e.map),
          (this.alphaMap = e.alphaMap),
          (this.displacementMap = e.displacementMap),
          (this.displacementScale = e.displacementScale),
          (this.displacementBias = e.displacementBias),
          (this.wireframe = e.wireframe),
          (this.wireframeLinewidth = e.wireframeLinewidth),
          this
        );
      }
    },
    so = class extends cs {
      constructor(e) {
        (super(),
          (this.isMeshDistanceMaterial = !0),
          (this.type = "MeshDistanceMaterial"),
          (this.map = null),
          (this.alphaMap = null),
          (this.displacementMap = null),
          (this.displacementScale = 1),
          (this.displacementBias = 0),
          this.setValues(e));
      }
      copy(e) {
        return (
          super.copy(e),
          (this.map = e.map),
          (this.alphaMap = e.alphaMap),
          (this.displacementMap = e.displacementMap),
          (this.displacementScale = e.displacementScale),
          (this.displacementBias = e.displacementBias),
          this
        );
      }
    },
    lm = `void main() {
	gl_Position = vec4( position, 1.0 );
}`,
    cm = `uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;
  function hm(n, e, t) {
    let i = new Hr(),
      s = new Qe(),
      r = new Qe(),
      o = new wt(),
      a = new io({ depthPacking: fu }),
      l = new so(),
      c = {},
      h = t.maxTextureSize,
      d = { [wn]: It, [It]: wn, [Qt]: Qt },
      u = new Ot({
        defines: { VSM_SAMPLES: 8 },
        uniforms: { shadow_pass: { value: null }, resolution: { value: new Qe() }, radius: { value: 4 } },
        vertexShader: lm,
        fragmentShader: cm,
      }),
      p = u.clone();
    p.defines.HORIZONTAL_PASS = 1;
    let g = new tn();
    g.setAttribute("position", new hn(new Float32Array([-1, -1, 0.5, 3, -1, 0.5, -1, 3, 0.5]), 3));
    let v = new lt(g, u),
      m = this;
    ((this.enabled = !1), (this.autoUpdate = !0), (this.needsUpdate = !1), (this.type = Mc));
    let f = this.type;
    this.render = function (E, S, L) {
      if (m.enabled === !1 || (m.autoUpdate === !1 && m.needsUpdate === !1) || E.length === 0) return;
      let b = n.getRenderTarget(),
        A = n.getActiveCubeFace(),
        P = n.getActiveMipmapLevel(),
        H = n.state;
      (H.setBlending(ni), H.buffers.color.setClear(1, 1, 1, 1), H.buffers.depth.setTest(!0), H.setScissorTest(!1));
      let Y = f !== Hn && this.type === Hn,
        R = f === Hn && this.type !== Hn;
      for (let I = 0, F = E.length; I < F; I++) {
        let Z = E[I],
          V = Z.shadow;
        if (V === void 0) {
          console.warn("THREE.WebGLShadowMap:", Z, "has no shadow.");
          continue;
        }
        if (V.autoUpdate === !1 && V.needsUpdate === !1) continue;
        s.copy(V.mapSize);
        let O = V.getFrameExtents();
        if (
          (s.multiply(O),
          r.copy(V.mapSize),
          (s.x > h || s.y > h) &&
            (s.x > h && ((r.x = Math.floor(h / O.x)), (s.x = r.x * O.x), (V.mapSize.x = r.x)),
            s.y > h && ((r.y = Math.floor(h / O.y)), (s.y = r.y * O.y), (V.mapSize.y = r.y))),
          V.map === null || Y === !0 || R === !0)
        ) {
          let j = this.type !== Hn ? { minFilter: At, magFilter: At } : {};
          (V.map !== null && V.map.dispose(),
            (V.map = new en(s.x, s.y, j)),
            (V.map.texture.name = Z.name + ".shadowMap"),
            V.camera.updateProjectionMatrix());
        }
        (n.setRenderTarget(V.map), n.clear());
        let G = V.getViewportCount();
        for (let j = 0; j < G; j++) {
          let ne = V.getViewport(j);
          (o.set(r.x * ne.x, r.y * ne.y, r.x * ne.z, r.y * ne.w),
            H.viewport(o),
            V.updateMatrices(Z, j),
            (i = V.getFrustum()),
            _(S, L, V.camera, Z, this.type));
        }
        (V.isPointLightShadow !== !0 && this.type === Hn && y(V, L), (V.needsUpdate = !1));
      }
      ((f = this.type), (m.needsUpdate = !1), n.setRenderTarget(b, A, P));
    };
    function y(E, S) {
      let L = e.update(v);
      (u.defines.VSM_SAMPLES !== E.blurSamples &&
        ((u.defines.VSM_SAMPLES = E.blurSamples),
        (p.defines.VSM_SAMPLES = E.blurSamples),
        (u.needsUpdate = !0),
        (p.needsUpdate = !0)),
        E.mapPass === null && (E.mapPass = new en(s.x, s.y)),
        (u.uniforms.shadow_pass.value = E.map.texture),
        (u.uniforms.resolution.value = E.mapSize),
        (u.uniforms.radius.value = E.radius),
        n.setRenderTarget(E.mapPass),
        n.clear(),
        n.renderBufferDirect(S, null, L, u, v, null),
        (p.uniforms.shadow_pass.value = E.mapPass.texture),
        (p.uniforms.resolution.value = E.mapSize),
        (p.uniforms.radius.value = E.radius),
        n.setRenderTarget(E.map),
        n.clear(),
        n.renderBufferDirect(S, null, L, p, v, null));
    }
    function x(E, S, L, b) {
      let A = null,
        P = L.isPointLight === !0 ? E.customDistanceMaterial : E.customDepthMaterial;
      if (P !== void 0) A = P;
      else if (
        ((A = L.isPointLight === !0 ? l : a),
        (n.localClippingEnabled &&
          S.clipShadows === !0 &&
          Array.isArray(S.clippingPlanes) &&
          S.clippingPlanes.length !== 0) ||
          (S.displacementMap && S.displacementScale !== 0) ||
          (S.alphaMap && S.alphaTest > 0) ||
          (S.map && S.alphaTest > 0))
      ) {
        let H = A.uuid,
          Y = S.uuid,
          R = c[H];
        R === void 0 && ((R = {}), (c[H] = R));
        let I = R[Y];
        (I === void 0 && ((I = A.clone()), (R[Y] = I), S.addEventListener("dispose", M)), (A = I));
      }
      if (
        ((A.visible = S.visible),
        (A.wireframe = S.wireframe),
        b === Hn
          ? (A.side = S.shadowSide !== null ? S.shadowSide : S.side)
          : (A.side = S.shadowSide !== null ? S.shadowSide : d[S.side]),
        (A.alphaMap = S.alphaMap),
        (A.alphaTest = S.alphaTest),
        (A.map = S.map),
        (A.clipShadows = S.clipShadows),
        (A.clippingPlanes = S.clippingPlanes),
        (A.clipIntersection = S.clipIntersection),
        (A.displacementMap = S.displacementMap),
        (A.displacementScale = S.displacementScale),
        (A.displacementBias = S.displacementBias),
        (A.wireframeLinewidth = S.wireframeLinewidth),
        (A.linewidth = S.linewidth),
        L.isPointLight === !0 && A.isMeshDistanceMaterial === !0)
      ) {
        let H = n.properties.get(A);
        H.light = L;
      }
      return A;
    }
    function _(E, S, L, b, A) {
      if (E.visible === !1) return;
      if (
        E.layers.test(S.layers) &&
        (E.isMesh || E.isLine || E.isPoints) &&
        (E.castShadow || (E.receiveShadow && A === Hn)) &&
        (!E.frustumCulled || i.intersectsObject(E))
      ) {
        E.modelViewMatrix.multiplyMatrices(L.matrixWorldInverse, E.matrixWorld);
        let Y = e.update(E),
          R = E.material;
        if (Array.isArray(R)) {
          let I = Y.groups;
          for (let F = 0, Z = I.length; F < Z; F++) {
            let V = I[F],
              O = R[V.materialIndex];
            if (O && O.visible) {
              let G = x(E, O, b, A);
              (E.onBeforeShadow(n, E, S, L, Y, G, V),
                n.renderBufferDirect(L, null, Y, G, E, V),
                E.onAfterShadow(n, E, S, L, Y, G, V));
            }
          }
        } else if (R.visible) {
          let I = x(E, R, b, A);
          (E.onBeforeShadow(n, E, S, L, Y, I, null),
            n.renderBufferDirect(L, null, Y, I, E, null),
            E.onAfterShadow(n, E, S, L, Y, I, null));
        }
      }
      let H = E.children;
      for (let Y = 0, R = H.length; Y < R; Y++) _(H[Y], S, L, b, A);
    }
    function M(E) {
      E.target.removeEventListener("dispose", M);
      for (let L in c) {
        let b = c[L],
          A = E.target.uuid;
        A in b && (b[A].dispose(), delete b[A]);
      }
    }
  }
  function um(n, e, t) {
    let i = t.isWebGL2;
    function s() {
      let D = !1,
        le = new wt(),
        re = null,
        Ue = new wt(0, 0, 0, 0);
      return {
        setMask: function (Ee) {
          re !== Ee && !D && (n.colorMask(Ee, Ee, Ee, Ee), (re = Ee));
        },
        setLocked: function (Ee) {
          D = Ee;
        },
        setClear: function (Ee, et, tt, Mt, Ht) {
          (Ht === !0 && ((Ee *= Mt), (et *= Mt), (tt *= Mt)),
            le.set(Ee, et, tt, Mt),
            Ue.equals(le) === !1 && (n.clearColor(Ee, et, tt, Mt), Ue.copy(le)));
        },
        reset: function () {
          ((D = !1), (re = null), Ue.set(-1, 0, 0, 0));
        },
      };
    }
    function r() {
      let D = !1,
        le = null,
        re = null,
        Ue = null;
      return {
        setTest: function (Ee) {
          Ee ? Te(n.DEPTH_TEST) : ye(n.DEPTH_TEST);
        },
        setMask: function (Ee) {
          le !== Ee && !D && (n.depthMask(Ee), (le = Ee));
        },
        setFunc: function (Ee) {
          if (re !== Ee) {
            switch (Ee) {
              case kh:
                n.depthFunc(n.NEVER);
                break;
              case Wh:
                n.depthFunc(n.ALWAYS);
                break;
              case Xh:
                n.depthFunc(n.LESS);
                break;
              case Mr:
                n.depthFunc(n.LEQUAL);
                break;
              case Gh:
                n.depthFunc(n.EQUAL);
                break;
              case $h:
                n.depthFunc(n.GEQUAL);
                break;
              case Yh:
                n.depthFunc(n.GREATER);
                break;
              case Jh:
                n.depthFunc(n.NOTEQUAL);
                break;
              default:
                n.depthFunc(n.LEQUAL);
            }
            re = Ee;
          }
        },
        setLocked: function (Ee) {
          D = Ee;
        },
        setClear: function (Ee) {
          Ue !== Ee && (n.clearDepth(Ee), (Ue = Ee));
        },
        reset: function () {
          ((D = !1), (le = null), (re = null), (Ue = null));
        },
      };
    }
    function o() {
      let D = !1,
        le = null,
        re = null,
        Ue = null,
        Ee = null,
        et = null,
        tt = null,
        Mt = null,
        Ht = null;
      return {
        setTest: function (nt) {
          D || (nt ? Te(n.STENCIL_TEST) : ye(n.STENCIL_TEST));
        },
        setMask: function (nt) {
          le !== nt && !D && (n.stencilMask(nt), (le = nt));
        },
        setFunc: function (nt, Vt, Tn) {
          (re !== nt || Ue !== Vt || Ee !== Tn) && (n.stencilFunc(nt, Vt, Tn), (re = nt), (Ue = Vt), (Ee = Tn));
        },
        setOp: function (nt, Vt, Tn) {
          (et !== nt || tt !== Vt || Mt !== Tn) && (n.stencilOp(nt, Vt, Tn), (et = nt), (tt = Vt), (Mt = Tn));
        },
        setLocked: function (nt) {
          D = nt;
        },
        setClear: function (nt) {
          Ht !== nt && (n.clearStencil(nt), (Ht = nt));
        },
        reset: function () {
          ((D = !1),
            (le = null),
            (re = null),
            (Ue = null),
            (Ee = null),
            (et = null),
            (tt = null),
            (Mt = null),
            (Ht = null));
        },
      };
    }
    let a = new s(),
      l = new r(),
      c = new o(),
      h = new WeakMap(),
      d = new WeakMap(),
      u = {},
      p = {},
      g = new WeakMap(),
      v = [],
      m = null,
      f = !1,
      y = null,
      x = null,
      _ = null,
      M = null,
      E = null,
      S = null,
      L = null,
      b = new je(0, 0, 0),
      A = 0,
      P = !1,
      H = null,
      Y = null,
      R = null,
      I = null,
      F = null,
      Z = n.getParameter(n.MAX_COMBINED_TEXTURE_IMAGE_UNITS),
      V = !1,
      O = 0,
      G = n.getParameter(n.VERSION);
    G.indexOf("WebGL") !== -1
      ? ((O = parseFloat(/^WebGL (\d)/.exec(G)[1])), (V = O >= 1))
      : G.indexOf("OpenGL ES") !== -1 && ((O = parseFloat(/^OpenGL ES (\d)/.exec(G)[1])), (V = O >= 2));
    let j = null,
      ne = {},
      $ = n.getParameter(n.SCISSOR_BOX),
      B = n.getParameter(n.VIEWPORT),
      q = new wt().fromArray($),
      oe = new wt().fromArray(B);
    function se(D, le, re, Ue) {
      let Ee = new Uint8Array(4),
        et = n.createTexture();
      (n.bindTexture(D, et),
        n.texParameteri(D, n.TEXTURE_MIN_FILTER, n.NEAREST),
        n.texParameteri(D, n.TEXTURE_MAG_FILTER, n.NEAREST));
      for (let tt = 0; tt < re; tt++)
        i && (D === n.TEXTURE_3D || D === n.TEXTURE_2D_ARRAY)
          ? n.texImage3D(le, 0, n.RGBA, 1, 1, Ue, 0, n.RGBA, n.UNSIGNED_BYTE, Ee)
          : n.texImage2D(le + tt, 0, n.RGBA, 1, 1, 0, n.RGBA, n.UNSIGNED_BYTE, Ee);
      return et;
    }
    let he = {};
    ((he[n.TEXTURE_2D] = se(n.TEXTURE_2D, n.TEXTURE_2D, 1)),
      (he[n.TEXTURE_CUBE_MAP] = se(n.TEXTURE_CUBE_MAP, n.TEXTURE_CUBE_MAP_POSITIVE_X, 6)),
      i &&
        ((he[n.TEXTURE_2D_ARRAY] = se(n.TEXTURE_2D_ARRAY, n.TEXTURE_2D_ARRAY, 1, 1)),
        (he[n.TEXTURE_3D] = se(n.TEXTURE_3D, n.TEXTURE_3D, 1, 1))),
      a.setClear(0, 0, 0, 1),
      l.setClear(1),
      c.setClear(0),
      Te(n.DEPTH_TEST),
      l.setFunc(Mr),
      Se(!1),
      U(el),
      Te(n.CULL_FACE),
      de(ni));
    function Te(D) {
      u[D] !== !0 && (n.enable(D), (u[D] = !0));
    }
    function ye(D) {
      u[D] !== !1 && (n.disable(D), (u[D] = !1));
    }
    function ue(D, le) {
      return p[D] !== le
        ? (n.bindFramebuffer(D, le),
          (p[D] = le),
          i &&
            (D === n.DRAW_FRAMEBUFFER && (p[n.FRAMEBUFFER] = le), D === n.FRAMEBUFFER && (p[n.DRAW_FRAMEBUFFER] = le)),
          !0)
        : !1;
    }
    function C(D, le) {
      let re = v,
        Ue = !1;
      if (D)
        if (((re = g.get(le)), re === void 0 && ((re = []), g.set(le, re)), D.isWebGLMultipleRenderTargets)) {
          let Ee = D.texture;
          if (re.length !== Ee.length || re[0] !== n.COLOR_ATTACHMENT0) {
            for (let et = 0, tt = Ee.length; et < tt; et++) re[et] = n.COLOR_ATTACHMENT0 + et;
            ((re.length = Ee.length), (Ue = !0));
          }
        } else re[0] !== n.COLOR_ATTACHMENT0 && ((re[0] = n.COLOR_ATTACHMENT0), (Ue = !0));
      else re[0] !== n.BACK && ((re[0] = n.BACK), (Ue = !0));
      Ue && (t.isWebGL2 ? n.drawBuffers(re) : e.get("WEBGL_draw_buffers").drawBuffersWEBGL(re));
    }
    function Le(D) {
      return m !== D ? (n.useProgram(D), (m = D), !0) : !1;
    }
    let pe = { [_i]: n.FUNC_ADD, [wh]: n.FUNC_SUBTRACT, [Uh]: n.FUNC_REVERSE_SUBTRACT };
    if (i) ((pe[il] = n.MIN), (pe[sl] = n.MAX));
    else {
      let D = e.get("EXT_blend_minmax");
      D !== null && ((pe[il] = D.MIN_EXT), (pe[sl] = D.MAX_EXT));
    }
    let Me = {
      [Ph]: n.ZERO,
      [Rh]: n.ONE,
      [Ch]: n.SRC_COLOR,
      [za]: n.SRC_ALPHA,
      [Nh]: n.SRC_ALPHA_SATURATE,
      [Bh]: n.DST_COLOR,
      [Dh]: n.DST_ALPHA,
      [Lh]: n.ONE_MINUS_SRC_COLOR,
      [Oa]: n.ONE_MINUS_SRC_ALPHA,
      [Fh]: n.ONE_MINUS_DST_COLOR,
      [Ih]: n.ONE_MINUS_DST_ALPHA,
      [Hh]: n.CONSTANT_COLOR,
      [Vh]: n.ONE_MINUS_CONSTANT_COLOR,
      [zh]: n.CONSTANT_ALPHA,
      [Oh]: n.ONE_MINUS_CONSTANT_ALPHA,
    };
    function de(D, le, re, Ue, Ee, et, tt, Mt, Ht, nt) {
      if (D === ni) {
        f === !0 && (ye(n.BLEND), (f = !1));
        return;
      }
      if ((f === !1 && (Te(n.BLEND), (f = !0)), D !== Eh)) {
        if (D !== y || nt !== P) {
          if (((x !== _i || E !== _i) && (n.blendEquation(n.FUNC_ADD), (x = _i), (E = _i)), nt))
            switch (D) {
              case ns:
                n.blendFuncSeparate(n.ONE, n.ONE_MINUS_SRC_ALPHA, n.ONE, n.ONE_MINUS_SRC_ALPHA);
                break;
              case rs:
                n.blendFunc(n.ONE, n.ONE);
                break;
              case tl:
                n.blendFuncSeparate(n.ZERO, n.ONE_MINUS_SRC_COLOR, n.ZERO, n.ONE);
                break;
              case nl:
                n.blendFuncSeparate(n.ZERO, n.SRC_COLOR, n.ZERO, n.SRC_ALPHA);
                break;
              default:
                console.error("THREE.WebGLState: Invalid blending: ", D);
                break;
            }
          else
            switch (D) {
              case ns:
                n.blendFuncSeparate(n.SRC_ALPHA, n.ONE_MINUS_SRC_ALPHA, n.ONE, n.ONE_MINUS_SRC_ALPHA);
                break;
              case rs:
                n.blendFunc(n.SRC_ALPHA, n.ONE);
                break;
              case tl:
                n.blendFuncSeparate(n.ZERO, n.ONE_MINUS_SRC_COLOR, n.ZERO, n.ONE);
                break;
              case nl:
                n.blendFunc(n.ZERO, n.SRC_COLOR);
                break;
              default:
                console.error("THREE.WebGLState: Invalid blending: ", D);
                break;
            }
          ((_ = null), (M = null), (S = null), (L = null), b.set(0, 0, 0), (A = 0), (y = D), (P = nt));
        }
        return;
      }
      ((Ee = Ee || le),
        (et = et || re),
        (tt = tt || Ue),
        (le !== x || Ee !== E) && (n.blendEquationSeparate(pe[le], pe[Ee]), (x = le), (E = Ee)),
        (re !== _ || Ue !== M || et !== S || tt !== L) &&
          (n.blendFuncSeparate(Me[re], Me[Ue], Me[et], Me[tt]), (_ = re), (M = Ue), (S = et), (L = tt)),
        (Mt.equals(b) === !1 || Ht !== A) && (n.blendColor(Mt.r, Mt.g, Mt.b, Ht), b.copy(Mt), (A = Ht)),
        (y = D),
        (P = !1));
    }
    function $e(D, le) {
      D.side === Qt ? ye(n.CULL_FACE) : Te(n.CULL_FACE);
      let re = D.side === It;
      (le && (re = !re),
        Se(re),
        D.blending === ns && D.transparent === !1
          ? de(ni)
          : de(
              D.blending,
              D.blendEquation,
              D.blendSrc,
              D.blendDst,
              D.blendEquationAlpha,
              D.blendSrcAlpha,
              D.blendDstAlpha,
              D.blendColor,
              D.blendAlpha,
              D.premultipliedAlpha,
            ),
        l.setFunc(D.depthFunc),
        l.setTest(D.depthTest),
        l.setMask(D.depthWrite),
        a.setMask(D.colorWrite));
      let Ue = D.stencilWrite;
      (c.setTest(Ue),
        Ue &&
          (c.setMask(D.stencilWriteMask),
          c.setFunc(D.stencilFunc, D.stencilRef, D.stencilFuncMask),
          c.setOp(D.stencilFail, D.stencilZFail, D.stencilZPass)),
        k(D.polygonOffset, D.polygonOffsetFactor, D.polygonOffsetUnits),
        D.alphaToCoverage === !0 ? Te(n.SAMPLE_ALPHA_TO_COVERAGE) : ye(n.SAMPLE_ALPHA_TO_COVERAGE));
    }
    function Se(D) {
      H !== D && (D ? n.frontFace(n.CW) : n.frontFace(n.CCW), (H = D));
    }
    function U(D) {
      (D !== Sh
        ? (Te(n.CULL_FACE),
          D !== Y && (D === el ? n.cullFace(n.BACK) : D === Th ? n.cullFace(n.FRONT) : n.cullFace(n.FRONT_AND_BACK)))
        : ye(n.CULL_FACE),
        (Y = D));
    }
    function T(D) {
      D !== R && (V && n.lineWidth(D), (R = D));
    }
    function k(D, le, re) {
      D
        ? (Te(n.POLYGON_OFFSET_FILL), (I !== le || F !== re) && (n.polygonOffset(le, re), (I = le), (F = re)))
        : ye(n.POLYGON_OFFSET_FILL);
    }
    function te(D) {
      D ? Te(n.SCISSOR_TEST) : ye(n.SCISSOR_TEST);
    }
    function ee(D) {
      (D === void 0 && (D = n.TEXTURE0 + Z - 1), j !== D && (n.activeTexture(D), (j = D)));
    }
    function Q(D, le, re) {
      re === void 0 && (j === null ? (re = n.TEXTURE0 + Z - 1) : (re = j));
      let Ue = ne[re];
      (Ue === void 0 && ((Ue = { type: void 0, texture: void 0 }), (ne[re] = Ue)),
        (Ue.type !== D || Ue.texture !== le) &&
          (j !== re && (n.activeTexture(re), (j = re)),
          n.bindTexture(D, le || he[D]),
          (Ue.type = D),
          (Ue.texture = le)));
    }
    function ve() {
      let D = ne[j];
      D !== void 0 && D.type !== void 0 && (n.bindTexture(D.type, null), (D.type = void 0), (D.texture = void 0));
    }
    function ce() {
      try {
        n.compressedTexImage2D.apply(n, arguments);
      } catch (D) {
        console.error("THREE.WebGLState:", D);
      }
    }
    function me() {
      try {
        n.compressedTexImage3D.apply(n, arguments);
      } catch (D) {
        console.error("THREE.WebGLState:", D);
      }
    }
    function Ae() {
      try {
        n.texSubImage2D.apply(n, arguments);
      } catch (D) {
        console.error("THREE.WebGLState:", D);
      }
    }
    function Fe() {
      try {
        n.texSubImage3D.apply(n, arguments);
      } catch (D) {
        console.error("THREE.WebGLState:", D);
      }
    }
    function K() {
      try {
        n.compressedTexSubImage2D.apply(n, arguments);
      } catch (D) {
        console.error("THREE.WebGLState:", D);
      }
    }
    function qe() {
      try {
        n.compressedTexSubImage3D.apply(n, arguments);
      } catch (D) {
        console.error("THREE.WebGLState:", D);
      }
    }
    function He() {
      try {
        n.texStorage2D.apply(n, arguments);
      } catch (D) {
        console.error("THREE.WebGLState:", D);
      }
    }
    function Re() {
      try {
        n.texStorage3D.apply(n, arguments);
      } catch (D) {
        console.error("THREE.WebGLState:", D);
      }
    }
    function _e() {
      try {
        n.texImage2D.apply(n, arguments);
      } catch (D) {
        console.error("THREE.WebGLState:", D);
      }
    }
    function ge() {
      try {
        n.texImage3D.apply(n, arguments);
      } catch (D) {
        console.error("THREE.WebGLState:", D);
      }
    }
    function Be(D) {
      q.equals(D) === !1 && (n.scissor(D.x, D.y, D.z, D.w), q.copy(D));
    }
    function Je(D) {
      oe.equals(D) === !1 && (n.viewport(D.x, D.y, D.z, D.w), oe.copy(D));
    }
    function it(D, le) {
      let re = d.get(le);
      re === void 0 && ((re = new WeakMap()), d.set(le, re));
      let Ue = re.get(D);
      Ue === void 0 && ((Ue = n.getUniformBlockIndex(le, D.name)), re.set(D, Ue));
    }
    function Ve(D, le) {
      let Ue = d.get(le).get(D);
      h.get(le) !== Ue && (n.uniformBlockBinding(le, Ue, D.__bindingPointIndex), h.set(le, Ue));
    }
    function ie() {
      (n.disable(n.BLEND),
        n.disable(n.CULL_FACE),
        n.disable(n.DEPTH_TEST),
        n.disable(n.POLYGON_OFFSET_FILL),
        n.disable(n.SCISSOR_TEST),
        n.disable(n.STENCIL_TEST),
        n.disable(n.SAMPLE_ALPHA_TO_COVERAGE),
        n.blendEquation(n.FUNC_ADD),
        n.blendFunc(n.ONE, n.ZERO),
        n.blendFuncSeparate(n.ONE, n.ZERO, n.ONE, n.ZERO),
        n.blendColor(0, 0, 0, 0),
        n.colorMask(!0, !0, !0, !0),
        n.clearColor(0, 0, 0, 0),
        n.depthMask(!0),
        n.depthFunc(n.LESS),
        n.clearDepth(1),
        n.stencilMask(4294967295),
        n.stencilFunc(n.ALWAYS, 0, 4294967295),
        n.stencilOp(n.KEEP, n.KEEP, n.KEEP),
        n.clearStencil(0),
        n.cullFace(n.BACK),
        n.frontFace(n.CCW),
        n.polygonOffset(0, 0),
        n.activeTexture(n.TEXTURE0),
        n.bindFramebuffer(n.FRAMEBUFFER, null),
        i === !0 && (n.bindFramebuffer(n.DRAW_FRAMEBUFFER, null), n.bindFramebuffer(n.READ_FRAMEBUFFER, null)),
        n.useProgram(null),
        n.lineWidth(1),
        n.scissor(0, 0, n.canvas.width, n.canvas.height),
        n.viewport(0, 0, n.canvas.width, n.canvas.height),
        (u = {}),
        (j = null),
        (ne = {}),
        (p = {}),
        (g = new WeakMap()),
        (v = []),
        (m = null),
        (f = !1),
        (y = null),
        (x = null),
        (_ = null),
        (M = null),
        (E = null),
        (S = null),
        (L = null),
        (b = new je(0, 0, 0)),
        (A = 0),
        (P = !1),
        (H = null),
        (Y = null),
        (R = null),
        (I = null),
        (F = null),
        q.set(0, 0, n.canvas.width, n.canvas.height),
        oe.set(0, 0, n.canvas.width, n.canvas.height),
        a.reset(),
        l.reset(),
        c.reset());
    }
    return {
      buffers: { color: a, depth: l, stencil: c },
      enable: Te,
      disable: ye,
      bindFramebuffer: ue,
      drawBuffers: C,
      useProgram: Le,
      setBlending: de,
      setMaterial: $e,
      setFlipSided: Se,
      setCullFace: U,
      setLineWidth: T,
      setPolygonOffset: k,
      setScissorTest: te,
      activeTexture: ee,
      bindTexture: Q,
      unbindTexture: ve,
      compressedTexImage2D: ce,
      compressedTexImage3D: me,
      texImage2D: _e,
      texImage3D: ge,
      updateUBOMapping: it,
      uniformBlockBinding: Ve,
      texStorage2D: He,
      texStorage3D: Re,
      texSubImage2D: Ae,
      texSubImage3D: Fe,
      compressedTexSubImage2D: K,
      compressedTexSubImage3D: qe,
      scissor: Be,
      viewport: Je,
      reset: ie,
    };
  }
  function dm(n, e, t, i, s, r, o) {
    let a = s.isWebGL2,
      l = e.has("WEBGL_multisampled_render_to_texture") ? e.get("WEBGL_multisampled_render_to_texture") : null,
      c = typeof navigator > "u" ? !1 : /OculusBrowser/g.test(navigator.userAgent),
      h = new WeakMap(),
      d,
      u = new WeakMap(),
      p = !1;
    try {
      p = typeof OffscreenCanvas < "u" && new OffscreenCanvas(1, 1).getContext("2d") !== null;
    } catch {}
    function g(U, T) {
      return p ? new OffscreenCanvas(U, T) : Ur("canvas");
    }
    function v(U, T, k, te) {
      let ee = 1;
      if (((U.width > te || U.height > te) && (ee = te / Math.max(U.width, U.height)), ee < 1 || T === !0))
        if (
          (typeof HTMLImageElement < "u" && U instanceof HTMLImageElement) ||
          (typeof HTMLCanvasElement < "u" && U instanceof HTMLCanvasElement) ||
          (typeof ImageBitmap < "u" && U instanceof ImageBitmap)
        ) {
          let Q = T ? Ya : Math.floor,
            ve = Q(ee * U.width),
            ce = Q(ee * U.height);
          d === void 0 && (d = g(ve, ce));
          let me = k ? g(ve, ce) : d;
          return (
            (me.width = ve),
            (me.height = ce),
            me.getContext("2d").drawImage(U, 0, 0, ve, ce),
            console.warn(
              "THREE.WebGLRenderer: Texture has been resized from (" +
                U.width +
                "x" +
                U.height +
                ") to (" +
                ve +
                "x" +
                ce +
                ").",
            ),
            me
          );
        } else
          return (
            "data" in U &&
              console.warn("THREE.WebGLRenderer: Image in DataTexture is too big (" + U.width + "x" + U.height + ")."),
            U
          );
      return U;
    }
    function m(U) {
      return Nl(U.width) && Nl(U.height);
    }
    function f(U) {
      return a ? !1 : U.wrapS !== vn || U.wrapT !== vn || (U.minFilter !== At && U.minFilter !== Lt);
    }
    function y(U, T) {
      return U.generateMipmaps && T && U.minFilter !== At && U.minFilter !== Lt;
    }
    function x(U) {
      n.generateMipmap(U);
    }
    function _(U, T, k, te, ee = !1) {
      if (a === !1) return T;
      if (U !== null) {
        if (n[U] !== void 0) return n[U];
        console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '" + U + "'");
      }
      let Q = T;
      if (
        (T === n.RED &&
          (k === n.FLOAT && (Q = n.R32F), k === n.HALF_FLOAT && (Q = n.R16F), k === n.UNSIGNED_BYTE && (Q = n.R8)),
        T === n.RED_INTEGER &&
          (k === n.UNSIGNED_BYTE && (Q = n.R8UI),
          k === n.UNSIGNED_SHORT && (Q = n.R16UI),
          k === n.UNSIGNED_INT && (Q = n.R32UI),
          k === n.BYTE && (Q = n.R8I),
          k === n.SHORT && (Q = n.R16I),
          k === n.INT && (Q = n.R32I)),
        T === n.RG &&
          (k === n.FLOAT && (Q = n.RG32F), k === n.HALF_FLOAT && (Q = n.RG16F), k === n.UNSIGNED_BYTE && (Q = n.RG8)),
        T === n.RGBA)
      ) {
        let ve = ee ? Tr : Ke.getTransfer(te);
        (k === n.FLOAT && (Q = n.RGBA32F),
          k === n.HALF_FLOAT && (Q = n.RGBA16F),
          k === n.UNSIGNED_BYTE && (Q = ve === st ? n.SRGB8_ALPHA8 : n.RGBA8),
          k === n.UNSIGNED_SHORT_4_4_4_4 && (Q = n.RGBA4),
          k === n.UNSIGNED_SHORT_5_5_5_1 && (Q = n.RGB5_A1));
      }
      return (
        (Q === n.R16F || Q === n.R32F || Q === n.RG16F || Q === n.RG32F || Q === n.RGBA16F || Q === n.RGBA32F) &&
          e.get("EXT_color_buffer_float"),
        Q
      );
    }
    function M(U, T, k) {
      return y(U, k) === !0 || (U.isFramebufferTexture && U.minFilter !== At && U.minFilter !== Lt)
        ? Math.log2(Math.max(T.width, T.height)) + 1
        : U.mipmaps !== void 0 && U.mipmaps.length > 0
          ? U.mipmaps.length
          : U.isCompressedTexture && Array.isArray(U.image)
            ? T.mipmaps.length
            : 1;
    }
    function E(U) {
      return U === At || U === rl || U === ca ? n.NEAREST : n.LINEAR;
    }
    function S(U) {
      let T = U.target;
      (T.removeEventListener("dispose", S), b(T), T.isVideoTexture && h.delete(T));
    }
    function L(U) {
      let T = U.target;
      (T.removeEventListener("dispose", L), P(T));
    }
    function b(U) {
      let T = i.get(U);
      if (T.__webglInit === void 0) return;
      let k = U.source,
        te = u.get(k);
      if (te) {
        let ee = te[T.__cacheKey];
        (ee.usedTimes--, ee.usedTimes === 0 && A(U), Object.keys(te).length === 0 && u.delete(k));
      }
      i.remove(U);
    }
    function A(U) {
      let T = i.get(U);
      n.deleteTexture(T.__webglTexture);
      let k = U.source,
        te = u.get(k);
      (delete te[T.__cacheKey], o.memory.textures--);
    }
    function P(U) {
      let T = U.texture,
        k = i.get(U),
        te = i.get(T);
      if (
        (te.__webglTexture !== void 0 && (n.deleteTexture(te.__webglTexture), o.memory.textures--),
        U.depthTexture && U.depthTexture.dispose(),
        U.isWebGLCubeRenderTarget)
      )
        for (let ee = 0; ee < 6; ee++) {
          if (Array.isArray(k.__webglFramebuffer[ee]))
            for (let Q = 0; Q < k.__webglFramebuffer[ee].length; Q++) n.deleteFramebuffer(k.__webglFramebuffer[ee][Q]);
          else n.deleteFramebuffer(k.__webglFramebuffer[ee]);
          k.__webglDepthbuffer && n.deleteRenderbuffer(k.__webglDepthbuffer[ee]);
        }
      else {
        if (Array.isArray(k.__webglFramebuffer))
          for (let ee = 0; ee < k.__webglFramebuffer.length; ee++) n.deleteFramebuffer(k.__webglFramebuffer[ee]);
        else n.deleteFramebuffer(k.__webglFramebuffer);
        if (
          (k.__webglDepthbuffer && n.deleteRenderbuffer(k.__webglDepthbuffer),
          k.__webglMultisampledFramebuffer && n.deleteFramebuffer(k.__webglMultisampledFramebuffer),
          k.__webglColorRenderbuffer)
        )
          for (let ee = 0; ee < k.__webglColorRenderbuffer.length; ee++)
            k.__webglColorRenderbuffer[ee] && n.deleteRenderbuffer(k.__webglColorRenderbuffer[ee]);
        k.__webglDepthRenderbuffer && n.deleteRenderbuffer(k.__webglDepthRenderbuffer);
      }
      if (U.isWebGLMultipleRenderTargets)
        for (let ee = 0, Q = T.length; ee < Q; ee++) {
          let ve = i.get(T[ee]);
          (ve.__webglTexture && (n.deleteTexture(ve.__webglTexture), o.memory.textures--), i.remove(T[ee]));
        }
      (i.remove(T), i.remove(U));
    }
    let H = 0;
    function Y() {
      H = 0;
    }
    function R() {
      let U = H;
      return (
        U >= s.maxTextures &&
          console.warn(
            "THREE.WebGLTextures: Trying to use " + U + " texture units while this GPU supports only " + s.maxTextures,
          ),
        (H += 1),
        U
      );
    }
    function I(U) {
      let T = [];
      return (
        T.push(U.wrapS),
        T.push(U.wrapT),
        T.push(U.wrapR || 0),
        T.push(U.magFilter),
        T.push(U.minFilter),
        T.push(U.anisotropy),
        T.push(U.internalFormat),
        T.push(U.format),
        T.push(U.type),
        T.push(U.generateMipmaps),
        T.push(U.premultiplyAlpha),
        T.push(U.flipY),
        T.push(U.unpackAlignment),
        T.push(U.colorSpace),
        T.join()
      );
    }
    function F(U, T) {
      let k = i.get(U);
      if ((U.isVideoTexture && $e(U), U.isRenderTargetTexture === !1 && U.version > 0 && k.__version !== U.version)) {
        let te = U.image;
        if (te === null) console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");
        else if (te.complete === !1)
          console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");
        else {
          q(k, U, T);
          return;
        }
      }
      t.bindTexture(n.TEXTURE_2D, k.__webglTexture, n.TEXTURE0 + T);
    }
    function Z(U, T) {
      let k = i.get(U);
      if (U.version > 0 && k.__version !== U.version) {
        q(k, U, T);
        return;
      }
      t.bindTexture(n.TEXTURE_2D_ARRAY, k.__webglTexture, n.TEXTURE0 + T);
    }
    function V(U, T) {
      let k = i.get(U);
      if (U.version > 0 && k.__version !== U.version) {
        q(k, U, T);
        return;
      }
      t.bindTexture(n.TEXTURE_3D, k.__webglTexture, n.TEXTURE0 + T);
    }
    function O(U, T) {
      let k = i.get(U);
      if (U.version > 0 && k.__version !== U.version) {
        oe(k, U, T);
        return;
      }
      t.bindTexture(n.TEXTURE_CUBE_MAP, k.__webglTexture, n.TEXTURE0 + T);
    }
    let G = { [Ti]: n.REPEAT, [vn]: n.CLAMP_TO_EDGE, [Xa]: n.MIRRORED_REPEAT },
      j = {
        [At]: n.NEAREST,
        [rl]: n.NEAREST_MIPMAP_NEAREST,
        [ca]: n.NEAREST_MIPMAP_LINEAR,
        [Lt]: n.LINEAR,
        [iu]: n.LINEAR_MIPMAP_NEAREST,
        [ri]: n.LINEAR_MIPMAP_LINEAR,
      },
      ne = {
        [gu]: n.NEVER,
        [yu]: n.ALWAYS,
        [xu]: n.LESS,
        [Lc]: n.LEQUAL,
        [vu]: n.EQUAL,
        [Mu]: n.GEQUAL,
        [_u]: n.GREATER,
        [bu]: n.NOTEQUAL,
      };
    function $(U, T, k) {
      if (
        (k
          ? (n.texParameteri(U, n.TEXTURE_WRAP_S, G[T.wrapS]),
            n.texParameteri(U, n.TEXTURE_WRAP_T, G[T.wrapT]),
            (U === n.TEXTURE_3D || U === n.TEXTURE_2D_ARRAY) && n.texParameteri(U, n.TEXTURE_WRAP_R, G[T.wrapR]),
            n.texParameteri(U, n.TEXTURE_MAG_FILTER, j[T.magFilter]),
            n.texParameteri(U, n.TEXTURE_MIN_FILTER, j[T.minFilter]))
          : (n.texParameteri(U, n.TEXTURE_WRAP_S, n.CLAMP_TO_EDGE),
            n.texParameteri(U, n.TEXTURE_WRAP_T, n.CLAMP_TO_EDGE),
            (U === n.TEXTURE_3D || U === n.TEXTURE_2D_ARRAY) && n.texParameteri(U, n.TEXTURE_WRAP_R, n.CLAMP_TO_EDGE),
            (T.wrapS !== vn || T.wrapT !== vn) &&
              console.warn(
                "THREE.WebGLRenderer: Texture is not power of two. Texture.wrapS and Texture.wrapT should be set to THREE.ClampToEdgeWrapping.",
              ),
            n.texParameteri(U, n.TEXTURE_MAG_FILTER, E(T.magFilter)),
            n.texParameteri(U, n.TEXTURE_MIN_FILTER, E(T.minFilter)),
            T.minFilter !== At &&
              T.minFilter !== Lt &&
              console.warn(
                "THREE.WebGLRenderer: Texture is not power of two. Texture.minFilter should be set to THREE.NearestFilter or THREE.LinearFilter.",
              )),
        T.compareFunction &&
          (n.texParameteri(U, n.TEXTURE_COMPARE_MODE, n.COMPARE_REF_TO_TEXTURE),
          n.texParameteri(U, n.TEXTURE_COMPARE_FUNC, ne[T.compareFunction])),
        e.has("EXT_texture_filter_anisotropic") === !0)
      ) {
        let te = e.get("EXT_texture_filter_anisotropic");
        if (
          T.magFilter === At ||
          (T.minFilter !== ca && T.minFilter !== ri) ||
          (T.type === ti && e.has("OES_texture_float_linear") === !1) ||
          (a === !1 && T.type === Is && e.has("OES_texture_half_float_linear") === !1)
        )
          return;
        (T.anisotropy > 1 || i.get(T).__currentAnisotropy) &&
          (n.texParameterf(U, te.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(T.anisotropy, s.getMaxAnisotropy())),
          (i.get(T).__currentAnisotropy = T.anisotropy));
      }
    }
    function B(U, T) {
      let k = !1;
      U.__webglInit === void 0 && ((U.__webglInit = !0), T.addEventListener("dispose", S));
      let te = T.source,
        ee = u.get(te);
      ee === void 0 && ((ee = {}), u.set(te, ee));
      let Q = I(T);
      if (Q !== U.__cacheKey) {
        (ee[Q] === void 0 && ((ee[Q] = { texture: n.createTexture(), usedTimes: 0 }), o.memory.textures++, (k = !0)),
          ee[Q].usedTimes++);
        let ve = ee[U.__cacheKey];
        (ve !== void 0 && (ee[U.__cacheKey].usedTimes--, ve.usedTimes === 0 && A(T)),
          (U.__cacheKey = Q),
          (U.__webglTexture = ee[Q].texture));
      }
      return k;
    }
    function q(U, T, k) {
      let te = n.TEXTURE_2D;
      ((T.isDataArrayTexture || T.isCompressedArrayTexture) && (te = n.TEXTURE_2D_ARRAY),
        T.isData3DTexture && (te = n.TEXTURE_3D));
      let ee = B(U, T),
        Q = T.source;
      t.bindTexture(te, U.__webglTexture, n.TEXTURE0 + k);
      let ve = i.get(Q);
      if (Q.version !== ve.__version || ee === !0) {
        t.activeTexture(n.TEXTURE0 + k);
        let ce = Ke.getPrimaries(Ke.workingColorSpace),
          me = T.colorSpace === cn ? null : Ke.getPrimaries(T.colorSpace),
          Ae = T.colorSpace === cn || ce === me ? n.NONE : n.BROWSER_DEFAULT_WEBGL;
        (n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL, T.flipY),
          n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL, T.premultiplyAlpha),
          n.pixelStorei(n.UNPACK_ALIGNMENT, T.unpackAlignment),
          n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL, Ae));
        let Fe = f(T) && m(T.image) === !1,
          K = v(T.image, Fe, !1, s.maxTextureSize);
        K = Se(T, K);
        let qe = m(K) || a,
          He = r.convert(T.format, T.colorSpace),
          Re = r.convert(T.type),
          _e = _(T.internalFormat, He, Re, T.colorSpace, T.isVideoTexture);
        $(te, T, qe);
        let ge,
          Be = T.mipmaps,
          Je = a && T.isVideoTexture !== !0 && _e !== Rc,
          it = ve.__version === void 0 || ee === !0,
          Ve = M(T, K, qe);
        if (T.isDepthTexture)
          ((_e = n.DEPTH_COMPONENT),
            a
              ? T.type === ti
                ? (_e = n.DEPTH_COMPONENT32F)
                : T.type === ei
                  ? (_e = n.DEPTH_COMPONENT24)
                  : T.type === Mi
                    ? (_e = n.DEPTH24_STENCIL8)
                    : (_e = n.DEPTH_COMPONENT16)
              : T.type === ti && console.error("WebGLRenderer: Floating point depth texture requires WebGL2."),
            T.format === yi &&
              _e === n.DEPTH_COMPONENT &&
              T.type !== _o &&
              T.type !== ei &&
              (console.warn(
                "THREE.WebGLRenderer: Use UnsignedShortType or UnsignedIntType for DepthFormat DepthTexture.",
              ),
              (T.type = ei),
              (Re = r.convert(T.type))),
            T.format === ls &&
              _e === n.DEPTH_COMPONENT &&
              ((_e = n.DEPTH_STENCIL),
              T.type !== Mi &&
                (console.warn("THREE.WebGLRenderer: Use UnsignedInt248Type for DepthStencilFormat DepthTexture."),
                (T.type = Mi),
                (Re = r.convert(T.type)))),
            it &&
              (Je
                ? t.texStorage2D(n.TEXTURE_2D, 1, _e, K.width, K.height)
                : t.texImage2D(n.TEXTURE_2D, 0, _e, K.width, K.height, 0, He, Re, null)));
        else if (T.isDataTexture)
          if (Be.length > 0 && qe) {
            Je && it && t.texStorage2D(n.TEXTURE_2D, Ve, _e, Be[0].width, Be[0].height);
            for (let ie = 0, D = Be.length; ie < D; ie++)
              ((ge = Be[ie]),
                Je
                  ? t.texSubImage2D(n.TEXTURE_2D, ie, 0, 0, ge.width, ge.height, He, Re, ge.data)
                  : t.texImage2D(n.TEXTURE_2D, ie, _e, ge.width, ge.height, 0, He, Re, ge.data));
            T.generateMipmaps = !1;
          } else
            Je
              ? (it && t.texStorage2D(n.TEXTURE_2D, Ve, _e, K.width, K.height),
                t.texSubImage2D(n.TEXTURE_2D, 0, 0, 0, K.width, K.height, He, Re, K.data))
              : t.texImage2D(n.TEXTURE_2D, 0, _e, K.width, K.height, 0, He, Re, K.data);
        else if (T.isCompressedTexture)
          if (T.isCompressedArrayTexture) {
            Je && it && t.texStorage3D(n.TEXTURE_2D_ARRAY, Ve, _e, Be[0].width, Be[0].height, K.depth);
            for (let ie = 0, D = Be.length; ie < D; ie++)
              ((ge = Be[ie]),
                T.format !== _n
                  ? He !== null
                    ? Je
                      ? t.compressedTexSubImage3D(
                          n.TEXTURE_2D_ARRAY,
                          ie,
                          0,
                          0,
                          0,
                          ge.width,
                          ge.height,
                          K.depth,
                          He,
                          ge.data,
                          0,
                          0,
                        )
                      : t.compressedTexImage3D(
                          n.TEXTURE_2D_ARRAY,
                          ie,
                          _e,
                          ge.width,
                          ge.height,
                          K.depth,
                          0,
                          ge.data,
                          0,
                          0,
                        )
                    : console.warn(
                        "THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()",
                      )
                  : Je
                    ? t.texSubImage3D(n.TEXTURE_2D_ARRAY, ie, 0, 0, 0, ge.width, ge.height, K.depth, He, Re, ge.data)
                    : t.texImage3D(n.TEXTURE_2D_ARRAY, ie, _e, ge.width, ge.height, K.depth, 0, He, Re, ge.data));
          } else {
            Je && it && t.texStorage2D(n.TEXTURE_2D, Ve, _e, Be[0].width, Be[0].height);
            for (let ie = 0, D = Be.length; ie < D; ie++)
              ((ge = Be[ie]),
                T.format !== _n
                  ? He !== null
                    ? Je
                      ? t.compressedTexSubImage2D(n.TEXTURE_2D, ie, 0, 0, ge.width, ge.height, He, ge.data)
                      : t.compressedTexImage2D(n.TEXTURE_2D, ie, _e, ge.width, ge.height, 0, ge.data)
                    : console.warn(
                        "THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()",
                      )
                  : Je
                    ? t.texSubImage2D(n.TEXTURE_2D, ie, 0, 0, ge.width, ge.height, He, Re, ge.data)
                    : t.texImage2D(n.TEXTURE_2D, ie, _e, ge.width, ge.height, 0, He, Re, ge.data));
          }
        else if (T.isDataArrayTexture)
          Je
            ? (it && t.texStorage3D(n.TEXTURE_2D_ARRAY, Ve, _e, K.width, K.height, K.depth),
              t.texSubImage3D(n.TEXTURE_2D_ARRAY, 0, 0, 0, 0, K.width, K.height, K.depth, He, Re, K.data))
            : t.texImage3D(n.TEXTURE_2D_ARRAY, 0, _e, K.width, K.height, K.depth, 0, He, Re, K.data);
        else if (T.isData3DTexture)
          Je
            ? (it && t.texStorage3D(n.TEXTURE_3D, Ve, _e, K.width, K.height, K.depth),
              t.texSubImage3D(n.TEXTURE_3D, 0, 0, 0, 0, K.width, K.height, K.depth, He, Re, K.data))
            : t.texImage3D(n.TEXTURE_3D, 0, _e, K.width, K.height, K.depth, 0, He, Re, K.data);
        else if (T.isFramebufferTexture) {
          if (it)
            if (Je) t.texStorage2D(n.TEXTURE_2D, Ve, _e, K.width, K.height);
            else {
              let ie = K.width,
                D = K.height;
              for (let le = 0; le < Ve; le++)
                (t.texImage2D(n.TEXTURE_2D, le, _e, ie, D, 0, He, Re, null), (ie >>= 1), (D >>= 1));
            }
        } else if (Be.length > 0 && qe) {
          Je && it && t.texStorage2D(n.TEXTURE_2D, Ve, _e, Be[0].width, Be[0].height);
          for (let ie = 0, D = Be.length; ie < D; ie++)
            ((ge = Be[ie]),
              Je
                ? t.texSubImage2D(n.TEXTURE_2D, ie, 0, 0, He, Re, ge)
                : t.texImage2D(n.TEXTURE_2D, ie, _e, He, Re, ge));
          T.generateMipmaps = !1;
        } else
          Je
            ? (it && t.texStorage2D(n.TEXTURE_2D, Ve, _e, K.width, K.height),
              t.texSubImage2D(n.TEXTURE_2D, 0, 0, 0, He, Re, K))
            : t.texImage2D(n.TEXTURE_2D, 0, _e, He, Re, K);
        (y(T, qe) && x(te), (ve.__version = Q.version), T.onUpdate && T.onUpdate(T));
      }
      U.__version = T.version;
    }
    function oe(U, T, k) {
      if (T.image.length !== 6) return;
      let te = B(U, T),
        ee = T.source;
      t.bindTexture(n.TEXTURE_CUBE_MAP, U.__webglTexture, n.TEXTURE0 + k);
      let Q = i.get(ee);
      if (ee.version !== Q.__version || te === !0) {
        t.activeTexture(n.TEXTURE0 + k);
        let ve = Ke.getPrimaries(Ke.workingColorSpace),
          ce = T.colorSpace === cn ? null : Ke.getPrimaries(T.colorSpace),
          me = T.colorSpace === cn || ve === ce ? n.NONE : n.BROWSER_DEFAULT_WEBGL;
        (n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL, T.flipY),
          n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL, T.premultiplyAlpha),
          n.pixelStorei(n.UNPACK_ALIGNMENT, T.unpackAlignment),
          n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL, me));
        let Ae = T.isCompressedTexture || T.image[0].isCompressedTexture,
          Fe = T.image[0] && T.image[0].isDataTexture,
          K = [];
        for (let ie = 0; ie < 6; ie++)
          (!Ae && !Fe
            ? (K[ie] = v(T.image[ie], !1, !0, s.maxCubemapSize))
            : (K[ie] = Fe ? T.image[ie].image : T.image[ie]),
            (K[ie] = Se(T, K[ie])));
        let qe = K[0],
          He = m(qe) || a,
          Re = r.convert(T.format, T.colorSpace),
          _e = r.convert(T.type),
          ge = _(T.internalFormat, Re, _e, T.colorSpace),
          Be = a && T.isVideoTexture !== !0,
          Je = Q.__version === void 0 || te === !0,
          it = M(T, qe, He);
        $(n.TEXTURE_CUBE_MAP, T, He);
        let Ve;
        if (Ae) {
          Be && Je && t.texStorage2D(n.TEXTURE_CUBE_MAP, it, ge, qe.width, qe.height);
          for (let ie = 0; ie < 6; ie++) {
            Ve = K[ie].mipmaps;
            for (let D = 0; D < Ve.length; D++) {
              let le = Ve[D];
              T.format !== _n
                ? Re !== null
                  ? Be
                    ? t.compressedTexSubImage2D(
                        n.TEXTURE_CUBE_MAP_POSITIVE_X + ie,
                        D,
                        0,
                        0,
                        le.width,
                        le.height,
                        Re,
                        le.data,
                      )
                    : t.compressedTexImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, D, ge, le.width, le.height, 0, le.data)
                  : console.warn(
                      "THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()",
                    )
                : Be
                  ? t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, D, 0, 0, le.width, le.height, Re, _e, le.data)
                  : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, D, ge, le.width, le.height, 0, Re, _e, le.data);
            }
          }
        } else {
          ((Ve = T.mipmaps),
            Be && Je && (Ve.length > 0 && it++, t.texStorage2D(n.TEXTURE_CUBE_MAP, it, ge, K[0].width, K[0].height)));
          for (let ie = 0; ie < 6; ie++)
            if (Fe) {
              Be
                ? t.texSubImage2D(
                    n.TEXTURE_CUBE_MAP_POSITIVE_X + ie,
                    0,
                    0,
                    0,
                    K[ie].width,
                    K[ie].height,
                    Re,
                    _e,
                    K[ie].data,
                  )
                : t.texImage2D(
                    n.TEXTURE_CUBE_MAP_POSITIVE_X + ie,
                    0,
                    ge,
                    K[ie].width,
                    K[ie].height,
                    0,
                    Re,
                    _e,
                    K[ie].data,
                  );
              for (let D = 0; D < Ve.length; D++) {
                let re = Ve[D].image[ie].image;
                Be
                  ? t.texSubImage2D(
                      n.TEXTURE_CUBE_MAP_POSITIVE_X + ie,
                      D + 1,
                      0,
                      0,
                      re.width,
                      re.height,
                      Re,
                      _e,
                      re.data,
                    )
                  : t.texImage2D(
                      n.TEXTURE_CUBE_MAP_POSITIVE_X + ie,
                      D + 1,
                      ge,
                      re.width,
                      re.height,
                      0,
                      Re,
                      _e,
                      re.data,
                    );
              }
            } else {
              Be
                ? t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, 0, 0, 0, Re, _e, K[ie])
                : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, 0, ge, Re, _e, K[ie]);
              for (let D = 0; D < Ve.length; D++) {
                let le = Ve[D];
                Be
                  ? t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, D + 1, 0, 0, Re, _e, le.image[ie])
                  : t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X + ie, D + 1, ge, Re, _e, le.image[ie]);
              }
            }
        }
        (y(T, He) && x(n.TEXTURE_CUBE_MAP), (Q.__version = ee.version), T.onUpdate && T.onUpdate(T));
      }
      U.__version = T.version;
    }
    function se(U, T, k, te, ee, Q) {
      let ve = r.convert(k.format, k.colorSpace),
        ce = r.convert(k.type),
        me = _(k.internalFormat, ve, ce, k.colorSpace);
      if (!i.get(T).__hasExternalTextures) {
        let Fe = Math.max(1, T.width >> Q),
          K = Math.max(1, T.height >> Q);
        ee === n.TEXTURE_3D || ee === n.TEXTURE_2D_ARRAY
          ? t.texImage3D(ee, Q, me, Fe, K, T.depth, 0, ve, ce, null)
          : t.texImage2D(ee, Q, me, Fe, K, 0, ve, ce, null);
      }
      (t.bindFramebuffer(n.FRAMEBUFFER, U),
        de(T)
          ? l.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER, te, ee, i.get(k).__webglTexture, 0, Me(T))
          : (ee === n.TEXTURE_2D || (ee >= n.TEXTURE_CUBE_MAP_POSITIVE_X && ee <= n.TEXTURE_CUBE_MAP_NEGATIVE_Z)) &&
            n.framebufferTexture2D(n.FRAMEBUFFER, te, ee, i.get(k).__webglTexture, Q),
        t.bindFramebuffer(n.FRAMEBUFFER, null));
    }
    function he(U, T, k) {
      if ((n.bindRenderbuffer(n.RENDERBUFFER, U), T.depthBuffer && !T.stencilBuffer)) {
        let te = a === !0 ? n.DEPTH_COMPONENT24 : n.DEPTH_COMPONENT16;
        if (k || de(T)) {
          let ee = T.depthTexture;
          ee &&
            ee.isDepthTexture &&
            (ee.type === ti ? (te = n.DEPTH_COMPONENT32F) : ee.type === ei && (te = n.DEPTH_COMPONENT24));
          let Q = Me(T);
          de(T)
            ? l.renderbufferStorageMultisampleEXT(n.RENDERBUFFER, Q, te, T.width, T.height)
            : n.renderbufferStorageMultisample(n.RENDERBUFFER, Q, te, T.width, T.height);
        } else n.renderbufferStorage(n.RENDERBUFFER, te, T.width, T.height);
        n.framebufferRenderbuffer(n.FRAMEBUFFER, n.DEPTH_ATTACHMENT, n.RENDERBUFFER, U);
      } else if (T.depthBuffer && T.stencilBuffer) {
        let te = Me(T);
        (k && de(T) === !1
          ? n.renderbufferStorageMultisample(n.RENDERBUFFER, te, n.DEPTH24_STENCIL8, T.width, T.height)
          : de(T)
            ? l.renderbufferStorageMultisampleEXT(n.RENDERBUFFER, te, n.DEPTH24_STENCIL8, T.width, T.height)
            : n.renderbufferStorage(n.RENDERBUFFER, n.DEPTH_STENCIL, T.width, T.height),
          n.framebufferRenderbuffer(n.FRAMEBUFFER, n.DEPTH_STENCIL_ATTACHMENT, n.RENDERBUFFER, U));
      } else {
        let te = T.isWebGLMultipleRenderTargets === !0 ? T.texture : [T.texture];
        for (let ee = 0; ee < te.length; ee++) {
          let Q = te[ee],
            ve = r.convert(Q.format, Q.colorSpace),
            ce = r.convert(Q.type),
            me = _(Q.internalFormat, ve, ce, Q.colorSpace),
            Ae = Me(T);
          k && de(T) === !1
            ? n.renderbufferStorageMultisample(n.RENDERBUFFER, Ae, me, T.width, T.height)
            : de(T)
              ? l.renderbufferStorageMultisampleEXT(n.RENDERBUFFER, Ae, me, T.width, T.height)
              : n.renderbufferStorage(n.RENDERBUFFER, me, T.width, T.height);
        }
      }
      n.bindRenderbuffer(n.RENDERBUFFER, null);
    }
    function Te(U, T) {
      if (T && T.isWebGLCubeRenderTarget) throw new Error("Depth Texture with cube render targets is not supported");
      if ((t.bindFramebuffer(n.FRAMEBUFFER, U), !(T.depthTexture && T.depthTexture.isDepthTexture)))
        throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");
      ((!i.get(T.depthTexture).__webglTexture ||
        T.depthTexture.image.width !== T.width ||
        T.depthTexture.image.height !== T.height) &&
        ((T.depthTexture.image.width = T.width),
        (T.depthTexture.image.height = T.height),
        (T.depthTexture.needsUpdate = !0)),
        F(T.depthTexture, 0));
      let te = i.get(T.depthTexture).__webglTexture,
        ee = Me(T);
      if (T.depthTexture.format === yi)
        de(T)
          ? l.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER, n.DEPTH_ATTACHMENT, n.TEXTURE_2D, te, 0, ee)
          : n.framebufferTexture2D(n.FRAMEBUFFER, n.DEPTH_ATTACHMENT, n.TEXTURE_2D, te, 0);
      else if (T.depthTexture.format === ls)
        de(T)
          ? l.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER, n.DEPTH_STENCIL_ATTACHMENT, n.TEXTURE_2D, te, 0, ee)
          : n.framebufferTexture2D(n.FRAMEBUFFER, n.DEPTH_STENCIL_ATTACHMENT, n.TEXTURE_2D, te, 0);
      else throw new Error("Unknown depthTexture format");
    }
    function ye(U) {
      let T = i.get(U),
        k = U.isWebGLCubeRenderTarget === !0;
      if (U.depthTexture && !T.__autoAllocateDepthBuffer) {
        if (k) throw new Error("target.depthTexture not supported in Cube render targets");
        Te(T.__webglFramebuffer, U);
      } else if (k) {
        T.__webglDepthbuffer = [];
        for (let te = 0; te < 6; te++)
          (t.bindFramebuffer(n.FRAMEBUFFER, T.__webglFramebuffer[te]),
            (T.__webglDepthbuffer[te] = n.createRenderbuffer()),
            he(T.__webglDepthbuffer[te], U, !1));
      } else
        (t.bindFramebuffer(n.FRAMEBUFFER, T.__webglFramebuffer),
          (T.__webglDepthbuffer = n.createRenderbuffer()),
          he(T.__webglDepthbuffer, U, !1));
      t.bindFramebuffer(n.FRAMEBUFFER, null);
    }
    function ue(U, T, k) {
      let te = i.get(U);
      (T !== void 0 && se(te.__webglFramebuffer, U, U.texture, n.COLOR_ATTACHMENT0, n.TEXTURE_2D, 0),
        k !== void 0 && ye(U));
    }
    function C(U) {
      let T = U.texture,
        k = i.get(U),
        te = i.get(T);
      (U.addEventListener("dispose", L),
        U.isWebGLMultipleRenderTargets !== !0 &&
          (te.__webglTexture === void 0 && (te.__webglTexture = n.createTexture()),
          (te.__version = T.version),
          o.memory.textures++));
      let ee = U.isWebGLCubeRenderTarget === !0,
        Q = U.isWebGLMultipleRenderTargets === !0,
        ve = m(U) || a;
      if (ee) {
        k.__webglFramebuffer = [];
        for (let ce = 0; ce < 6; ce++)
          if (a && T.mipmaps && T.mipmaps.length > 0) {
            k.__webglFramebuffer[ce] = [];
            for (let me = 0; me < T.mipmaps.length; me++) k.__webglFramebuffer[ce][me] = n.createFramebuffer();
          } else k.__webglFramebuffer[ce] = n.createFramebuffer();
      } else {
        if (a && T.mipmaps && T.mipmaps.length > 0) {
          k.__webglFramebuffer = [];
          for (let ce = 0; ce < T.mipmaps.length; ce++) k.__webglFramebuffer[ce] = n.createFramebuffer();
        } else k.__webglFramebuffer = n.createFramebuffer();
        if (Q)
          if (s.drawBuffers) {
            let ce = U.texture;
            for (let me = 0, Ae = ce.length; me < Ae; me++) {
              let Fe = i.get(ce[me]);
              Fe.__webglTexture === void 0 && ((Fe.__webglTexture = n.createTexture()), o.memory.textures++);
            }
          } else
            console.warn(
              "THREE.WebGLRenderer: WebGLMultipleRenderTargets can only be used with WebGL2 or WEBGL_draw_buffers extension.",
            );
        if (a && U.samples > 0 && de(U) === !1) {
          let ce = Q ? T : [T];
          ((k.__webglMultisampledFramebuffer = n.createFramebuffer()),
            (k.__webglColorRenderbuffer = []),
            t.bindFramebuffer(n.FRAMEBUFFER, k.__webglMultisampledFramebuffer));
          for (let me = 0; me < ce.length; me++) {
            let Ae = ce[me];
            ((k.__webglColorRenderbuffer[me] = n.createRenderbuffer()),
              n.bindRenderbuffer(n.RENDERBUFFER, k.__webglColorRenderbuffer[me]));
            let Fe = r.convert(Ae.format, Ae.colorSpace),
              K = r.convert(Ae.type),
              qe = _(Ae.internalFormat, Fe, K, Ae.colorSpace, U.isXRRenderTarget === !0),
              He = Me(U);
            (n.renderbufferStorageMultisample(n.RENDERBUFFER, He, qe, U.width, U.height),
              n.framebufferRenderbuffer(
                n.FRAMEBUFFER,
                n.COLOR_ATTACHMENT0 + me,
                n.RENDERBUFFER,
                k.__webglColorRenderbuffer[me],
              ));
          }
          (n.bindRenderbuffer(n.RENDERBUFFER, null),
            U.depthBuffer &&
              ((k.__webglDepthRenderbuffer = n.createRenderbuffer()), he(k.__webglDepthRenderbuffer, U, !0)),
            t.bindFramebuffer(n.FRAMEBUFFER, null));
        }
      }
      if (ee) {
        (t.bindTexture(n.TEXTURE_CUBE_MAP, te.__webglTexture), $(n.TEXTURE_CUBE_MAP, T, ve));
        for (let ce = 0; ce < 6; ce++)
          if (a && T.mipmaps && T.mipmaps.length > 0)
            for (let me = 0; me < T.mipmaps.length; me++)
              se(k.__webglFramebuffer[ce][me], U, T, n.COLOR_ATTACHMENT0, n.TEXTURE_CUBE_MAP_POSITIVE_X + ce, me);
          else se(k.__webglFramebuffer[ce], U, T, n.COLOR_ATTACHMENT0, n.TEXTURE_CUBE_MAP_POSITIVE_X + ce, 0);
        (y(T, ve) && x(n.TEXTURE_CUBE_MAP), t.unbindTexture());
      } else if (Q) {
        let ce = U.texture;
        for (let me = 0, Ae = ce.length; me < Ae; me++) {
          let Fe = ce[me],
            K = i.get(Fe);
          (t.bindTexture(n.TEXTURE_2D, K.__webglTexture),
            $(n.TEXTURE_2D, Fe, ve),
            se(k.__webglFramebuffer, U, Fe, n.COLOR_ATTACHMENT0 + me, n.TEXTURE_2D, 0),
            y(Fe, ve) && x(n.TEXTURE_2D));
        }
        t.unbindTexture();
      } else {
        let ce = n.TEXTURE_2D;
        if (
          ((U.isWebGL3DRenderTarget || U.isWebGLArrayRenderTarget) &&
            (a
              ? (ce = U.isWebGL3DRenderTarget ? n.TEXTURE_3D : n.TEXTURE_2D_ARRAY)
              : console.error(
                  "THREE.WebGLTextures: THREE.Data3DTexture and THREE.DataArrayTexture only supported with WebGL2.",
                )),
          t.bindTexture(ce, te.__webglTexture),
          $(ce, T, ve),
          a && T.mipmaps && T.mipmaps.length > 0)
        )
          for (let me = 0; me < T.mipmaps.length; me++) se(k.__webglFramebuffer[me], U, T, n.COLOR_ATTACHMENT0, ce, me);
        else se(k.__webglFramebuffer, U, T, n.COLOR_ATTACHMENT0, ce, 0);
        (y(T, ve) && x(ce), t.unbindTexture());
      }
      U.depthBuffer && ye(U);
    }
    function Le(U) {
      let T = m(U) || a,
        k = U.isWebGLMultipleRenderTargets === !0 ? U.texture : [U.texture];
      for (let te = 0, ee = k.length; te < ee; te++) {
        let Q = k[te];
        if (y(Q, T)) {
          let ve = U.isWebGLCubeRenderTarget ? n.TEXTURE_CUBE_MAP : n.TEXTURE_2D,
            ce = i.get(Q).__webglTexture;
          (t.bindTexture(ve, ce), x(ve), t.unbindTexture());
        }
      }
    }
    function pe(U) {
      if (a && U.samples > 0 && de(U) === !1) {
        let T = U.isWebGLMultipleRenderTargets ? U.texture : [U.texture],
          k = U.width,
          te = U.height,
          ee = n.COLOR_BUFFER_BIT,
          Q = [],
          ve = U.stencilBuffer ? n.DEPTH_STENCIL_ATTACHMENT : n.DEPTH_ATTACHMENT,
          ce = i.get(U),
          me = U.isWebGLMultipleRenderTargets === !0;
        if (me)
          for (let Ae = 0; Ae < T.length; Ae++)
            (t.bindFramebuffer(n.FRAMEBUFFER, ce.__webglMultisampledFramebuffer),
              n.framebufferRenderbuffer(n.FRAMEBUFFER, n.COLOR_ATTACHMENT0 + Ae, n.RENDERBUFFER, null),
              t.bindFramebuffer(n.FRAMEBUFFER, ce.__webglFramebuffer),
              n.framebufferTexture2D(n.DRAW_FRAMEBUFFER, n.COLOR_ATTACHMENT0 + Ae, n.TEXTURE_2D, null, 0));
        (t.bindFramebuffer(n.READ_FRAMEBUFFER, ce.__webglMultisampledFramebuffer),
          t.bindFramebuffer(n.DRAW_FRAMEBUFFER, ce.__webglFramebuffer));
        for (let Ae = 0; Ae < T.length; Ae++) {
          (Q.push(n.COLOR_ATTACHMENT0 + Ae), U.depthBuffer && Q.push(ve));
          let Fe = ce.__ignoreDepthValues !== void 0 ? ce.__ignoreDepthValues : !1;
          if (
            (Fe === !1 &&
              (U.depthBuffer && (ee |= n.DEPTH_BUFFER_BIT), U.stencilBuffer && (ee |= n.STENCIL_BUFFER_BIT)),
            me &&
              n.framebufferRenderbuffer(
                n.READ_FRAMEBUFFER,
                n.COLOR_ATTACHMENT0,
                n.RENDERBUFFER,
                ce.__webglColorRenderbuffer[Ae],
              ),
            Fe === !0 &&
              (n.invalidateFramebuffer(n.READ_FRAMEBUFFER, [ve]), n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER, [ve])),
            me)
          ) {
            let K = i.get(T[Ae]).__webglTexture;
            n.framebufferTexture2D(n.DRAW_FRAMEBUFFER, n.COLOR_ATTACHMENT0, n.TEXTURE_2D, K, 0);
          }
          (n.blitFramebuffer(0, 0, k, te, 0, 0, k, te, ee, n.NEAREST),
            c && n.invalidateFramebuffer(n.READ_FRAMEBUFFER, Q));
        }
        if ((t.bindFramebuffer(n.READ_FRAMEBUFFER, null), t.bindFramebuffer(n.DRAW_FRAMEBUFFER, null), me))
          for (let Ae = 0; Ae < T.length; Ae++) {
            (t.bindFramebuffer(n.FRAMEBUFFER, ce.__webglMultisampledFramebuffer),
              n.framebufferRenderbuffer(
                n.FRAMEBUFFER,
                n.COLOR_ATTACHMENT0 + Ae,
                n.RENDERBUFFER,
                ce.__webglColorRenderbuffer[Ae],
              ));
            let Fe = i.get(T[Ae]).__webglTexture;
            (t.bindFramebuffer(n.FRAMEBUFFER, ce.__webglFramebuffer),
              n.framebufferTexture2D(n.DRAW_FRAMEBUFFER, n.COLOR_ATTACHMENT0 + Ae, n.TEXTURE_2D, Fe, 0));
          }
        t.bindFramebuffer(n.DRAW_FRAMEBUFFER, ce.__webglMultisampledFramebuffer);
      }
    }
    function Me(U) {
      return Math.min(s.maxSamples, U.samples);
    }
    function de(U) {
      let T = i.get(U);
      return (
        a && U.samples > 0 && e.has("WEBGL_multisampled_render_to_texture") === !0 && T.__useRenderToTexture !== !1
      );
    }
    function $e(U) {
      let T = o.render.frame;
      h.get(U) !== T && (h.set(U, T), U.update());
    }
    function Se(U, T) {
      let k = U.colorSpace,
        te = U.format,
        ee = U.type;
      return (
        U.isCompressedTexture === !0 ||
          U.isVideoTexture === !0 ||
          U.format === Ga ||
          (k !== On &&
            k !== cn &&
            (Ke.getTransfer(k) === st
              ? a === !1
                ? e.has("EXT_sRGB") === !0 && te === _n
                  ? ((U.format = Ga), (U.minFilter = Lt), (U.generateMipmaps = !1))
                  : (T = Pr.sRGBToLinear(T))
                : (te !== _n || ee !== si) &&
                  console.warn(
                    "THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.",
                  )
              : console.error("THREE.WebGLTextures: Unsupported texture color space:", k))),
        T
      );
    }
    ((this.allocateTextureUnit = R),
      (this.resetTextureUnits = Y),
      (this.setTexture2D = F),
      (this.setTexture2DArray = Z),
      (this.setTexture3D = V),
      (this.setTextureCube = O),
      (this.rebindTextures = ue),
      (this.setupRenderTarget = C),
      (this.updateRenderTargetMipmap = Le),
      (this.updateMultisampleRenderTarget = pe),
      (this.setupDepthRenderbuffer = ye),
      (this.setupFrameBufferTexture = se),
      (this.useMultisampledRTT = de));
  }
  function fm(n, e, t) {
    let i = t.isWebGL2;
    function s(r, o = cn) {
      let a,
        l = Ke.getTransfer(o);
      if (r === si) return n.UNSIGNED_BYTE;
      if (r === Ac) return n.UNSIGNED_SHORT_4_4_4_4;
      if (r === Ec) return n.UNSIGNED_SHORT_5_5_5_1;
      if (r === su) return n.BYTE;
      if (r === ru) return n.SHORT;
      if (r === _o) return n.UNSIGNED_SHORT;
      if (r === Tc) return n.INT;
      if (r === ei) return n.UNSIGNED_INT;
      if (r === ti) return n.FLOAT;
      if (r === Is)
        return i ? n.HALF_FLOAT : ((a = e.get("OES_texture_half_float")), a !== null ? a.HALF_FLOAT_OES : null);
      if (r === au) return n.ALPHA;
      if (r === _n) return n.RGBA;
      if (r === ou) return n.LUMINANCE;
      if (r === lu) return n.LUMINANCE_ALPHA;
      if (r === yi) return n.DEPTH_COMPONENT;
      if (r === ls) return n.DEPTH_STENCIL;
      if (r === Ga) return ((a = e.get("EXT_sRGB")), a !== null ? a.SRGB_ALPHA_EXT : null);
      if (r === cu) return n.RED;
      if (r === wc) return n.RED_INTEGER;
      if (r === hu) return n.RG;
      if (r === Uc) return n.RG_INTEGER;
      if (r === Pc) return n.RGBA_INTEGER;
      if (r === ha || r === ua || r === da || r === fa)
        if (l === st)
          if (((a = e.get("WEBGL_compressed_texture_s3tc_srgb")), a !== null)) {
            if (r === ha) return a.COMPRESSED_SRGB_S3TC_DXT1_EXT;
            if (r === ua) return a.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;
            if (r === da) return a.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;
            if (r === fa) return a.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT;
          } else return null;
        else if (((a = e.get("WEBGL_compressed_texture_s3tc")), a !== null)) {
          if (r === ha) return a.COMPRESSED_RGB_S3TC_DXT1_EXT;
          if (r === ua) return a.COMPRESSED_RGBA_S3TC_DXT1_EXT;
          if (r === da) return a.COMPRESSED_RGBA_S3TC_DXT3_EXT;
          if (r === fa) return a.COMPRESSED_RGBA_S3TC_DXT5_EXT;
        } else return null;
      if (r === al || r === ol || r === ll || r === cl)
        if (((a = e.get("WEBGL_compressed_texture_pvrtc")), a !== null)) {
          if (r === al) return a.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;
          if (r === ol) return a.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;
          if (r === ll) return a.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;
          if (r === cl) return a.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG;
        } else return null;
      if (r === Rc)
        return ((a = e.get("WEBGL_compressed_texture_etc1")), a !== null ? a.COMPRESSED_RGB_ETC1_WEBGL : null);
      if (r === hl || r === ul)
        if (((a = e.get("WEBGL_compressed_texture_etc")), a !== null)) {
          if (r === hl) return l === st ? a.COMPRESSED_SRGB8_ETC2 : a.COMPRESSED_RGB8_ETC2;
          if (r === ul) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC : a.COMPRESSED_RGBA8_ETC2_EAC;
        } else return null;
      if (
        r === dl ||
        r === fl ||
        r === pl ||
        r === ml ||
        r === gl ||
        r === xl ||
        r === vl ||
        r === _l ||
        r === bl ||
        r === Ml ||
        r === yl ||
        r === Sl ||
        r === Tl ||
        r === Al
      )
        if (((a = e.get("WEBGL_compressed_texture_astc")), a !== null)) {
          if (r === dl) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR : a.COMPRESSED_RGBA_ASTC_4x4_KHR;
          if (r === fl) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR : a.COMPRESSED_RGBA_ASTC_5x4_KHR;
          if (r === pl) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR : a.COMPRESSED_RGBA_ASTC_5x5_KHR;
          if (r === ml) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR : a.COMPRESSED_RGBA_ASTC_6x5_KHR;
          if (r === gl) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR : a.COMPRESSED_RGBA_ASTC_6x6_KHR;
          if (r === xl) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR : a.COMPRESSED_RGBA_ASTC_8x5_KHR;
          if (r === vl) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR : a.COMPRESSED_RGBA_ASTC_8x6_KHR;
          if (r === _l) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR : a.COMPRESSED_RGBA_ASTC_8x8_KHR;
          if (r === bl) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR : a.COMPRESSED_RGBA_ASTC_10x5_KHR;
          if (r === Ml) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR : a.COMPRESSED_RGBA_ASTC_10x6_KHR;
          if (r === yl) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR : a.COMPRESSED_RGBA_ASTC_10x8_KHR;
          if (r === Sl) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR : a.COMPRESSED_RGBA_ASTC_10x10_KHR;
          if (r === Tl) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR : a.COMPRESSED_RGBA_ASTC_12x10_KHR;
          if (r === Al) return l === st ? a.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR : a.COMPRESSED_RGBA_ASTC_12x12_KHR;
        } else return null;
      if (r === pa || r === El || r === wl)
        if (((a = e.get("EXT_texture_compression_bptc")), a !== null)) {
          if (r === pa) return l === st ? a.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT : a.COMPRESSED_RGBA_BPTC_UNORM_EXT;
          if (r === El) return a.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;
          if (r === wl) return a.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT;
        } else return null;
      if (r === uu || r === Ul || r === Pl || r === Rl)
        if (((a = e.get("EXT_texture_compression_rgtc")), a !== null)) {
          if (r === pa) return a.COMPRESSED_RED_RGTC1_EXT;
          if (r === Ul) return a.COMPRESSED_SIGNED_RED_RGTC1_EXT;
          if (r === Pl) return a.COMPRESSED_RED_GREEN_RGTC2_EXT;
          if (r === Rl) return a.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT;
        } else return null;
      return r === Mi
        ? i
          ? n.UNSIGNED_INT_24_8
          : ((a = e.get("WEBGL_depth_texture")), a !== null ? a.UNSIGNED_INT_24_8_WEBGL : null)
        : n[r] !== void 0
          ? n[r]
          : null;
    }
    return { convert: s };
  }
  var ro = class extends Dt {
      constructor(e = []) {
        (super(), (this.isArrayCamera = !0), (this.cameras = e));
      }
    },
    xt = class extends bn {
      constructor() {
        (super(), (this.isGroup = !0), (this.type = "Group"));
      }
    },
    pm = { type: "move" },
    Ds = class {
      constructor() {
        ((this._targetRay = null), (this._grip = null), (this._hand = null));
      }
      getHandSpace() {
        return (
          this._hand === null &&
            ((this._hand = new xt()),
            (this._hand.matrixAutoUpdate = !1),
            (this._hand.visible = !1),
            (this._hand.joints = {}),
            (this._hand.inputState = { pinching: !1 })),
          this._hand
        );
      }
      getTargetRaySpace() {
        return (
          this._targetRay === null &&
            ((this._targetRay = new xt()),
            (this._targetRay.matrixAutoUpdate = !1),
            (this._targetRay.visible = !1),
            (this._targetRay.hasLinearVelocity = !1),
            (this._targetRay.linearVelocity = new z()),
            (this._targetRay.hasAngularVelocity = !1),
            (this._targetRay.angularVelocity = new z())),
          this._targetRay
        );
      }
      getGripSpace() {
        return (
          this._grip === null &&
            ((this._grip = new xt()),
            (this._grip.matrixAutoUpdate = !1),
            (this._grip.visible = !1),
            (this._grip.hasLinearVelocity = !1),
            (this._grip.linearVelocity = new z()),
            (this._grip.hasAngularVelocity = !1),
            (this._grip.angularVelocity = new z())),
          this._grip
        );
      }
      dispatchEvent(e) {
        return (
          this._targetRay !== null && this._targetRay.dispatchEvent(e),
          this._grip !== null && this._grip.dispatchEvent(e),
          this._hand !== null && this._hand.dispatchEvent(e),
          this
        );
      }
      connect(e) {
        if (e && e.hand) {
          let t = this._hand;
          if (t) for (let i of e.hand.values()) this._getHandJoint(t, i);
        }
        return (this.dispatchEvent({ type: "connected", data: e }), this);
      }
      disconnect(e) {
        return (
          this.dispatchEvent({ type: "disconnected", data: e }),
          this._targetRay !== null && (this._targetRay.visible = !1),
          this._grip !== null && (this._grip.visible = !1),
          this._hand !== null && (this._hand.visible = !1),
          this
        );
      }
      update(e, t, i) {
        let s = null,
          r = null,
          o = null,
          a = this._targetRay,
          l = this._grip,
          c = this._hand;
        if (e && t.session.visibilityState !== "visible-blurred") {
          if (c && e.hand) {
            o = !0;
            for (let v of e.hand.values()) {
              let m = t.getJointPose(v, i),
                f = this._getHandJoint(c, v);
              (m !== null &&
                (f.matrix.fromArray(m.transform.matrix),
                f.matrix.decompose(f.position, f.rotation, f.scale),
                (f.matrixWorldNeedsUpdate = !0),
                (f.jointRadius = m.radius)),
                (f.visible = m !== null));
            }
            let h = c.joints["index-finger-tip"],
              d = c.joints["thumb-tip"],
              u = h.position.distanceTo(d.position),
              p = 0.02,
              g = 0.005;
            c.inputState.pinching && u > p + g
              ? ((c.inputState.pinching = !1),
                this.dispatchEvent({ type: "pinchend", handedness: e.handedness, target: this }))
              : !c.inputState.pinching &&
                u <= p - g &&
                ((c.inputState.pinching = !0),
                this.dispatchEvent({ type: "pinchstart", handedness: e.handedness, target: this }));
          } else
            l !== null &&
              e.gripSpace &&
              ((r = t.getPose(e.gripSpace, i)),
              r !== null &&
                (l.matrix.fromArray(r.transform.matrix),
                l.matrix.decompose(l.position, l.rotation, l.scale),
                (l.matrixWorldNeedsUpdate = !0),
                r.linearVelocity
                  ? ((l.hasLinearVelocity = !0), l.linearVelocity.copy(r.linearVelocity))
                  : (l.hasLinearVelocity = !1),
                r.angularVelocity
                  ? ((l.hasAngularVelocity = !0), l.angularVelocity.copy(r.angularVelocity))
                  : (l.hasAngularVelocity = !1)));
          a !== null &&
            ((s = t.getPose(e.targetRaySpace, i)),
            s === null && r !== null && (s = r),
            s !== null &&
              (a.matrix.fromArray(s.transform.matrix),
              a.matrix.decompose(a.position, a.rotation, a.scale),
              (a.matrixWorldNeedsUpdate = !0),
              s.linearVelocity
                ? ((a.hasLinearVelocity = !0), a.linearVelocity.copy(s.linearVelocity))
                : (a.hasLinearVelocity = !1),
              s.angularVelocity
                ? ((a.hasAngularVelocity = !0), a.angularVelocity.copy(s.angularVelocity))
                : (a.hasAngularVelocity = !1),
              this.dispatchEvent(pm)));
        }
        return (
          a !== null && (a.visible = s !== null),
          l !== null && (l.visible = r !== null),
          c !== null && (c.visible = o !== null),
          this
        );
      }
      _getHandJoint(e, t) {
        if (e.joints[t.jointName] === void 0) {
          let i = new xt();
          ((i.matrixAutoUpdate = !1), (i.visible = !1), (e.joints[t.jointName] = i), e.add(i));
        }
        return e.joints[t.jointName];
      }
    },
    ao = class extends ai {
      constructor(e, t) {
        super();
        let i = this,
          s = null,
          r = 1,
          o = null,
          a = "local-floor",
          l = 1,
          c = null,
          h = null,
          d = null,
          u = null,
          p = null,
          g = null,
          v = t.getContextAttributes(),
          m = null,
          f = null,
          y = [],
          x = [],
          _ = new Qe(),
          M = null,
          E = new Dt();
        (E.layers.enable(1), (E.viewport = new wt()));
        let S = new Dt();
        (S.layers.enable(2), (S.viewport = new wt()));
        let L = [E, S],
          b = new ro();
        (b.layers.enable(1), b.layers.enable(2));
        let A = null,
          P = null;
        ((this.cameraAutoUpdate = !0),
          (this.enabled = !1),
          (this.isPresenting = !1),
          (this.getController = function ($) {
            let B = y[$];
            return (B === void 0 && ((B = new Ds()), (y[$] = B)), B.getTargetRaySpace());
          }),
          (this.getControllerGrip = function ($) {
            let B = y[$];
            return (B === void 0 && ((B = new Ds()), (y[$] = B)), B.getGripSpace());
          }),
          (this.getHand = function ($) {
            let B = y[$];
            return (B === void 0 && ((B = new Ds()), (y[$] = B)), B.getHandSpace());
          }));
        function H($) {
          let B = x.indexOf($.inputSource);
          if (B === -1) return;
          let q = y[B];
          q !== void 0 &&
            (q.update($.inputSource, $.frame, c || o), q.dispatchEvent({ type: $.type, data: $.inputSource }));
        }
        function Y() {
          (s.removeEventListener("select", H),
            s.removeEventListener("selectstart", H),
            s.removeEventListener("selectend", H),
            s.removeEventListener("squeeze", H),
            s.removeEventListener("squeezestart", H),
            s.removeEventListener("squeezeend", H),
            s.removeEventListener("end", Y),
            s.removeEventListener("inputsourceschange", R));
          for (let $ = 0; $ < y.length; $++) {
            let B = x[$];
            B !== null && ((x[$] = null), y[$].disconnect(B));
          }
          ((A = null),
            (P = null),
            e.setRenderTarget(m),
            (p = null),
            (u = null),
            (d = null),
            (s = null),
            (f = null),
            ne.stop(),
            (i.isPresenting = !1),
            e.setPixelRatio(M),
            e.setSize(_.width, _.height, !1),
            i.dispatchEvent({ type: "sessionend" }));
        }
        ((this.setFramebufferScaleFactor = function ($) {
          ((r = $),
            i.isPresenting === !0 &&
              console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting."));
        }),
          (this.setReferenceSpaceType = function ($) {
            ((a = $),
              i.isPresenting === !0 &&
                console.warn("THREE.WebXRManager: Cannot change reference space type while presenting."));
          }),
          (this.getReferenceSpace = function () {
            return c || o;
          }),
          (this.setReferenceSpace = function ($) {
            c = $;
          }),
          (this.getBaseLayer = function () {
            return u !== null ? u : p;
          }),
          (this.getBinding = function () {
            return d;
          }),
          (this.getFrame = function () {
            return g;
          }),
          (this.getSession = function () {
            return s;
          }),
          (this.setSession = async function ($) {
            if (((s = $), s !== null)) {
              if (
                ((m = e.getRenderTarget()),
                s.addEventListener("select", H),
                s.addEventListener("selectstart", H),
                s.addEventListener("selectend", H),
                s.addEventListener("squeeze", H),
                s.addEventListener("squeezestart", H),
                s.addEventListener("squeezeend", H),
                s.addEventListener("end", Y),
                s.addEventListener("inputsourceschange", R),
                v.xrCompatible !== !0 && (await t.makeXRCompatible()),
                (M = e.getPixelRatio()),
                e.getSize(_),
                s.renderState.layers === void 0 || e.capabilities.isWebGL2 === !1)
              ) {
                let B = {
                  antialias: s.renderState.layers === void 0 ? v.antialias : !0,
                  alpha: !0,
                  depth: v.depth,
                  stencil: v.stencil,
                  framebufferScaleFactor: r,
                };
                ((p = new XRWebGLLayer(s, t, B)),
                  s.updateRenderState({ baseLayer: p }),
                  e.setPixelRatio(1),
                  e.setSize(p.framebufferWidth, p.framebufferHeight, !1),
                  (f = new en(p.framebufferWidth, p.framebufferHeight, {
                    format: _n,
                    type: si,
                    colorSpace: e.outputColorSpace,
                    stencilBuffer: v.stencil,
                  })));
              } else {
                let B = null,
                  q = null,
                  oe = null;
                v.depth &&
                  ((oe = v.stencil ? t.DEPTH24_STENCIL8 : t.DEPTH_COMPONENT24),
                  (B = v.stencil ? ls : yi),
                  (q = v.stencil ? Mi : ei));
                let se = { colorFormat: t.RGBA8, depthFormat: oe, scaleFactor: r };
                ((d = new XRWebGLBinding(s, t)),
                  (u = d.createProjectionLayer(se)),
                  s.updateRenderState({ layers: [u] }),
                  e.setPixelRatio(1),
                  e.setSize(u.textureWidth, u.textureHeight, !1),
                  (f = new en(u.textureWidth, u.textureHeight, {
                    format: _n,
                    type: si,
                    depthTexture: new zr(
                      u.textureWidth,
                      u.textureHeight,
                      q,
                      void 0,
                      void 0,
                      void 0,
                      void 0,
                      void 0,
                      void 0,
                      B,
                    ),
                    stencilBuffer: v.stencil,
                    colorSpace: e.outputColorSpace,
                    samples: v.antialias ? 4 : 0,
                  })));
                let he = e.properties.get(f);
                he.__ignoreDepthValues = u.ignoreDepthValues;
              }
              ((f.isXRRenderTarget = !0),
                this.setFoveation(l),
                (c = null),
                (o = await s.requestReferenceSpace(a)),
                ne.setContext(s),
                ne.start(),
                (i.isPresenting = !0),
                i.dispatchEvent({ type: "sessionstart" }));
            }
          }),
          (this.getEnvironmentBlendMode = function () {
            if (s !== null) return s.environmentBlendMode;
          }));
        function R($) {
          for (let B = 0; B < $.removed.length; B++) {
            let q = $.removed[B],
              oe = x.indexOf(q);
            oe >= 0 && ((x[oe] = null), y[oe].disconnect(q));
          }
          for (let B = 0; B < $.added.length; B++) {
            let q = $.added[B],
              oe = x.indexOf(q);
            if (oe === -1) {
              for (let he = 0; he < y.length; he++)
                if (he >= x.length) {
                  (x.push(q), (oe = he));
                  break;
                } else if (x[he] === null) {
                  ((x[he] = q), (oe = he));
                  break;
                }
              if (oe === -1) break;
            }
            let se = y[oe];
            se && se.connect(q);
          }
        }
        let I = new z(),
          F = new z();
        function Z($, B, q) {
          (I.setFromMatrixPosition(B.matrixWorld), F.setFromMatrixPosition(q.matrixWorld));
          let oe = I.distanceTo(F),
            se = B.projectionMatrix.elements,
            he = q.projectionMatrix.elements,
            Te = se[14] / (se[10] - 1),
            ye = se[14] / (se[10] + 1),
            ue = (se[9] + 1) / se[5],
            C = (se[9] - 1) / se[5],
            Le = (se[8] - 1) / se[0],
            pe = (he[8] + 1) / he[0],
            Me = Te * Le,
            de = Te * pe,
            $e = oe / (-Le + pe),
            Se = $e * -Le;
          (B.matrixWorld.decompose($.position, $.quaternion, $.scale),
            $.translateX(Se),
            $.translateZ($e),
            $.matrixWorld.compose($.position, $.quaternion, $.scale),
            $.matrixWorldInverse.copy($.matrixWorld).invert());
          let U = Te + $e,
            T = ye + $e,
            k = Me - Se,
            te = de + (oe - Se),
            ee = ((ue * ye) / T) * U,
            Q = ((C * ye) / T) * U;
          ($.projectionMatrix.makePerspective(k, te, ee, Q, U, T),
            $.projectionMatrixInverse.copy($.projectionMatrix).invert());
        }
        function V($, B) {
          (B === null ? $.matrixWorld.copy($.matrix) : $.matrixWorld.multiplyMatrices(B.matrixWorld, $.matrix),
            $.matrixWorldInverse.copy($.matrixWorld).invert());
        }
        this.updateCamera = function ($) {
          if (s === null) return;
          ((b.near = S.near = E.near = $.near),
            (b.far = S.far = E.far = $.far),
            (A !== b.near || P !== b.far) &&
              (s.updateRenderState({ depthNear: b.near, depthFar: b.far }), (A = b.near), (P = b.far)));
          let B = $.parent,
            q = b.cameras;
          V(b, B);
          for (let oe = 0; oe < q.length; oe++) V(q[oe], B);
          (q.length === 2 ? Z(b, E, S) : b.projectionMatrix.copy(E.projectionMatrix), O($, b, B));
        };
        function O($, B, q) {
          (q === null
            ? $.matrix.copy(B.matrixWorld)
            : ($.matrix.copy(q.matrixWorld), $.matrix.invert(), $.matrix.multiply(B.matrixWorld)),
            $.matrix.decompose($.position, $.quaternion, $.scale),
            $.updateMatrixWorld(!0),
            $.projectionMatrix.copy(B.projectionMatrix),
            $.projectionMatrixInverse.copy(B.projectionMatrixInverse),
            $.isPerspectiveCamera && (($.fov = $a * 2 * Math.atan(1 / $.projectionMatrix.elements[5])), ($.zoom = 1)));
        }
        ((this.getCamera = function () {
          return b;
        }),
          (this.getFoveation = function () {
            if (!(u === null && p === null)) return l;
          }),
          (this.setFoveation = function ($) {
            ((l = $),
              u !== null && (u.fixedFoveation = $),
              p !== null && p.fixedFoveation !== void 0 && (p.fixedFoveation = $));
          }));
        let G = null;
        function j($, B) {
          if (((h = B.getViewerPose(c || o)), (g = B), h !== null)) {
            let q = h.views;
            p !== null && (e.setRenderTargetFramebuffer(f, p.framebuffer), e.setRenderTarget(f));
            let oe = !1;
            q.length !== b.cameras.length && ((b.cameras.length = 0), (oe = !0));
            for (let se = 0; se < q.length; se++) {
              let he = q[se],
                Te = null;
              if (p !== null) Te = p.getViewport(he);
              else {
                let ue = d.getViewSubImage(u, he);
                ((Te = ue.viewport),
                  se === 0 &&
                    (e.setRenderTargetTextures(
                      f,
                      ue.colorTexture,
                      u.ignoreDepthValues ? void 0 : ue.depthStencilTexture,
                    ),
                    e.setRenderTarget(f)));
              }
              let ye = L[se];
              (ye === void 0 && ((ye = new Dt()), ye.layers.enable(se), (ye.viewport = new wt()), (L[se] = ye)),
                ye.matrix.fromArray(he.transform.matrix),
                ye.matrix.decompose(ye.position, ye.quaternion, ye.scale),
                ye.projectionMatrix.fromArray(he.projectionMatrix),
                ye.projectionMatrixInverse.copy(ye.projectionMatrix).invert(),
                ye.viewport.set(Te.x, Te.y, Te.width, Te.height),
                se === 0 && (b.matrix.copy(ye.matrix), b.matrix.decompose(b.position, b.quaternion, b.scale)),
                oe === !0 && b.cameras.push(ye));
            }
          }
          for (let q = 0; q < y.length; q++) {
            let oe = x[q],
              se = y[q];
            oe !== null && se !== void 0 && se.update(oe, B, c || o);
          }
          (G && G($, B), B.detectedPlanes && i.dispatchEvent({ type: "planesdetected", data: B }), (g = null));
        }
        let ne = new Fc();
        (ne.setAnimationLoop(j),
          (this.setAnimationLoop = function ($) {
            G = $;
          }),
          (this.dispose = function () {}));
      }
    };
  function mm(n, e) {
    function t(m, f) {
      (m.matrixAutoUpdate === !0 && m.updateMatrix(), f.value.copy(m.matrix));
    }
    function i(m, f) {
      (f.color.getRGB(m.fogColor.value, Bc(n)),
        f.isFog
          ? ((m.fogNear.value = f.near), (m.fogFar.value = f.far))
          : f.isFogExp2 && (m.fogDensity.value = f.density));
    }
    function s(m, f, y, x, _) {
      f.isMeshBasicMaterial || f.isMeshLambertMaterial
        ? r(m, f)
        : f.isMeshToonMaterial
          ? (r(m, f), d(m, f))
          : f.isMeshPhongMaterial
            ? (r(m, f), h(m, f))
            : f.isMeshStandardMaterial
              ? (r(m, f), u(m, f), f.isMeshPhysicalMaterial && p(m, f, _))
              : f.isMeshMatcapMaterial
                ? (r(m, f), g(m, f))
                : f.isMeshDepthMaterial
                  ? r(m, f)
                  : f.isMeshDistanceMaterial
                    ? (r(m, f), v(m, f))
                    : f.isMeshNormalMaterial
                      ? r(m, f)
                      : f.isLineBasicMaterial
                        ? (o(m, f), f.isLineDashedMaterial && a(m, f))
                        : f.isPointsMaterial
                          ? l(m, f, y, x)
                          : f.isSpriteMaterial
                            ? c(m, f)
                            : f.isShadowMaterial
                              ? (m.color.value.copy(f.color), (m.opacity.value = f.opacity))
                              : f.isShaderMaterial && (f.uniformsNeedUpdate = !1);
    }
    function r(m, f) {
      ((m.opacity.value = f.opacity),
        f.color && m.diffuse.value.copy(f.color),
        f.emissive && m.emissive.value.copy(f.emissive).multiplyScalar(f.emissiveIntensity),
        f.map && ((m.map.value = f.map), t(f.map, m.mapTransform)),
        f.alphaMap && ((m.alphaMap.value = f.alphaMap), t(f.alphaMap, m.alphaMapTransform)),
        f.bumpMap &&
          ((m.bumpMap.value = f.bumpMap),
          t(f.bumpMap, m.bumpMapTransform),
          (m.bumpScale.value = f.bumpScale),
          f.side === It && (m.bumpScale.value *= -1)),
        f.normalMap &&
          ((m.normalMap.value = f.normalMap),
          t(f.normalMap, m.normalMapTransform),
          m.normalScale.value.copy(f.normalScale),
          f.side === It && m.normalScale.value.negate()),
        f.displacementMap &&
          ((m.displacementMap.value = f.displacementMap),
          t(f.displacementMap, m.displacementMapTransform),
          (m.displacementScale.value = f.displacementScale),
          (m.displacementBias.value = f.displacementBias)),
        f.emissiveMap && ((m.emissiveMap.value = f.emissiveMap), t(f.emissiveMap, m.emissiveMapTransform)),
        f.specularMap && ((m.specularMap.value = f.specularMap), t(f.specularMap, m.specularMapTransform)),
        f.alphaTest > 0 && (m.alphaTest.value = f.alphaTest));
      let y = e.get(f).envMap;
      if (
        (y &&
          ((m.envMap.value = y),
          (m.flipEnvMap.value = y.isCubeTexture && y.isRenderTargetTexture === !1 ? -1 : 1),
          (m.reflectivity.value = f.reflectivity),
          (m.ior.value = f.ior),
          (m.refractionRatio.value = f.refractionRatio)),
        f.lightMap)
      ) {
        m.lightMap.value = f.lightMap;
        let x = n._useLegacyLights === !0 ? Math.PI : 1;
        ((m.lightMapIntensity.value = f.lightMapIntensity * x), t(f.lightMap, m.lightMapTransform));
      }
      f.aoMap && ((m.aoMap.value = f.aoMap), (m.aoMapIntensity.value = f.aoMapIntensity), t(f.aoMap, m.aoMapTransform));
    }
    function o(m, f) {
      (m.diffuse.value.copy(f.color),
        (m.opacity.value = f.opacity),
        f.map && ((m.map.value = f.map), t(f.map, m.mapTransform)));
    }
    function a(m, f) {
      ((m.dashSize.value = f.dashSize), (m.totalSize.value = f.dashSize + f.gapSize), (m.scale.value = f.scale));
    }
    function l(m, f, y, x) {
      (m.diffuse.value.copy(f.color),
        (m.opacity.value = f.opacity),
        (m.size.value = f.size * y),
        (m.scale.value = x * 0.5),
        f.map && ((m.map.value = f.map), t(f.map, m.uvTransform)),
        f.alphaMap && ((m.alphaMap.value = f.alphaMap), t(f.alphaMap, m.alphaMapTransform)),
        f.alphaTest > 0 && (m.alphaTest.value = f.alphaTest));
    }
    function c(m, f) {
      (m.diffuse.value.copy(f.color),
        (m.opacity.value = f.opacity),
        (m.rotation.value = f.rotation),
        f.map && ((m.map.value = f.map), t(f.map, m.mapTransform)),
        f.alphaMap && ((m.alphaMap.value = f.alphaMap), t(f.alphaMap, m.alphaMapTransform)),
        f.alphaTest > 0 && (m.alphaTest.value = f.alphaTest));
    }
    function h(m, f) {
      (m.specular.value.copy(f.specular), (m.shininess.value = Math.max(f.shininess, 1e-4)));
    }
    function d(m, f) {
      f.gradientMap && (m.gradientMap.value = f.gradientMap);
    }
    function u(m, f) {
      ((m.metalness.value = f.metalness),
        f.metalnessMap && ((m.metalnessMap.value = f.metalnessMap), t(f.metalnessMap, m.metalnessMapTransform)),
        (m.roughness.value = f.roughness),
        f.roughnessMap && ((m.roughnessMap.value = f.roughnessMap), t(f.roughnessMap, m.roughnessMapTransform)),
        e.get(f).envMap && (m.envMapIntensity.value = f.envMapIntensity));
    }
    function p(m, f, y) {
      ((m.ior.value = f.ior),
        f.sheen > 0 &&
          (m.sheenColor.value.copy(f.sheenColor).multiplyScalar(f.sheen),
          (m.sheenRoughness.value = f.sheenRoughness),
          f.sheenColorMap && ((m.sheenColorMap.value = f.sheenColorMap), t(f.sheenColorMap, m.sheenColorMapTransform)),
          f.sheenRoughnessMap &&
            ((m.sheenRoughnessMap.value = f.sheenRoughnessMap), t(f.sheenRoughnessMap, m.sheenRoughnessMapTransform))),
        f.clearcoat > 0 &&
          ((m.clearcoat.value = f.clearcoat),
          (m.clearcoatRoughness.value = f.clearcoatRoughness),
          f.clearcoatMap && ((m.clearcoatMap.value = f.clearcoatMap), t(f.clearcoatMap, m.clearcoatMapTransform)),
          f.clearcoatRoughnessMap &&
            ((m.clearcoatRoughnessMap.value = f.clearcoatRoughnessMap),
            t(f.clearcoatRoughnessMap, m.clearcoatRoughnessMapTransform)),
          f.clearcoatNormalMap &&
            ((m.clearcoatNormalMap.value = f.clearcoatNormalMap),
            t(f.clearcoatNormalMap, m.clearcoatNormalMapTransform),
            m.clearcoatNormalScale.value.copy(f.clearcoatNormalScale),
            f.side === It && m.clearcoatNormalScale.value.negate())),
        f.iridescence > 0 &&
          ((m.iridescence.value = f.iridescence),
          (m.iridescenceIOR.value = f.iridescenceIOR),
          (m.iridescenceThicknessMinimum.value = f.iridescenceThicknessRange[0]),
          (m.iridescenceThicknessMaximum.value = f.iridescenceThicknessRange[1]),
          f.iridescenceMap &&
            ((m.iridescenceMap.value = f.iridescenceMap), t(f.iridescenceMap, m.iridescenceMapTransform)),
          f.iridescenceThicknessMap &&
            ((m.iridescenceThicknessMap.value = f.iridescenceThicknessMap),
            t(f.iridescenceThicknessMap, m.iridescenceThicknessMapTransform))),
        f.transmission > 0 &&
          ((m.transmission.value = f.transmission),
          (m.transmissionSamplerMap.value = y.texture),
          m.transmissionSamplerSize.value.set(y.width, y.height),
          f.transmissionMap &&
            ((m.transmissionMap.value = f.transmissionMap), t(f.transmissionMap, m.transmissionMapTransform)),
          (m.thickness.value = f.thickness),
          f.thicknessMap && ((m.thicknessMap.value = f.thicknessMap), t(f.thicknessMap, m.thicknessMapTransform)),
          (m.attenuationDistance.value = f.attenuationDistance),
          m.attenuationColor.value.copy(f.attenuationColor)),
        f.anisotropy > 0 &&
          (m.anisotropyVector.value.set(
            f.anisotropy * Math.cos(f.anisotropyRotation),
            f.anisotropy * Math.sin(f.anisotropyRotation),
          ),
          f.anisotropyMap && ((m.anisotropyMap.value = f.anisotropyMap), t(f.anisotropyMap, m.anisotropyMapTransform))),
        (m.specularIntensity.value = f.specularIntensity),
        m.specularColor.value.copy(f.specularColor),
        f.specularColorMap &&
          ((m.specularColorMap.value = f.specularColorMap), t(f.specularColorMap, m.specularColorMapTransform)),
        f.specularIntensityMap &&
          ((m.specularIntensityMap.value = f.specularIntensityMap),
          t(f.specularIntensityMap, m.specularIntensityMapTransform)));
    }
    function g(m, f) {
      f.matcap && (m.matcap.value = f.matcap);
    }
    function v(m, f) {
      let y = e.get(f).light;
      (m.referencePosition.value.setFromMatrixPosition(y.matrixWorld),
        (m.nearDistance.value = y.shadow.camera.near),
        (m.farDistance.value = y.shadow.camera.far));
    }
    return { refreshFogUniforms: i, refreshMaterialUniforms: s };
  }
  function gm(n, e, t, i) {
    let s = {},
      r = {},
      o = [],
      a = t.isWebGL2 ? n.getParameter(n.MAX_UNIFORM_BUFFER_BINDINGS) : 0;
    function l(y, x) {
      let _ = x.program;
      i.uniformBlockBinding(y, _);
    }
    function c(y, x) {
      let _ = s[y.id];
      _ === void 0 && (g(y), (_ = h(y)), (s[y.id] = _), y.addEventListener("dispose", m));
      let M = x.program;
      i.updateUBOMapping(y, M);
      let E = e.render.frame;
      r[y.id] !== E && (u(y), (r[y.id] = E));
    }
    function h(y) {
      let x = d();
      y.__bindingPointIndex = x;
      let _ = n.createBuffer(),
        M = y.__size,
        E = y.usage;
      return (
        n.bindBuffer(n.UNIFORM_BUFFER, _),
        n.bufferData(n.UNIFORM_BUFFER, M, E),
        n.bindBuffer(n.UNIFORM_BUFFER, null),
        n.bindBufferBase(n.UNIFORM_BUFFER, x, _),
        _
      );
    }
    function d() {
      for (let y = 0; y < a; y++) if (o.indexOf(y) === -1) return (o.push(y), y);
      return (
        console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),
        0
      );
    }
    function u(y) {
      let x = s[y.id],
        _ = y.uniforms,
        M = y.__cache;
      n.bindBuffer(n.UNIFORM_BUFFER, x);
      for (let E = 0, S = _.length; E < S; E++) {
        let L = Array.isArray(_[E]) ? _[E] : [_[E]];
        for (let b = 0, A = L.length; b < A; b++) {
          let P = L[b];
          if (p(P, E, b, M) === !0) {
            let H = P.__offset,
              Y = Array.isArray(P.value) ? P.value : [P.value],
              R = 0;
            for (let I = 0; I < Y.length; I++) {
              let F = Y[I],
                Z = v(F);
              typeof F == "number" || typeof F == "boolean"
                ? ((P.__data[0] = F), n.bufferSubData(n.UNIFORM_BUFFER, H + R, P.__data))
                : F.isMatrix3
                  ? ((P.__data[0] = F.elements[0]),
                    (P.__data[1] = F.elements[1]),
                    (P.__data[2] = F.elements[2]),
                    (P.__data[3] = 0),
                    (P.__data[4] = F.elements[3]),
                    (P.__data[5] = F.elements[4]),
                    (P.__data[6] = F.elements[5]),
                    (P.__data[7] = 0),
                    (P.__data[8] = F.elements[6]),
                    (P.__data[9] = F.elements[7]),
                    (P.__data[10] = F.elements[8]),
                    (P.__data[11] = 0))
                  : (F.toArray(P.__data, R), (R += Z.storage / Float32Array.BYTES_PER_ELEMENT));
            }
            n.bufferSubData(n.UNIFORM_BUFFER, H, P.__data);
          }
        }
      }
      n.bindBuffer(n.UNIFORM_BUFFER, null);
    }
    function p(y, x, _, M) {
      let E = y.value,
        S = x + "_" + _;
      if (M[S] === void 0) return (typeof E == "number" || typeof E == "boolean" ? (M[S] = E) : (M[S] = E.clone()), !0);
      {
        let L = M[S];
        if (typeof E == "number" || typeof E == "boolean") {
          if (L !== E) return ((M[S] = E), !0);
        } else if (L.equals(E) === !1) return (L.copy(E), !0);
      }
      return !1;
    }
    function g(y) {
      let x = y.uniforms,
        _ = 0,
        M = 16;
      for (let S = 0, L = x.length; S < L; S++) {
        let b = Array.isArray(x[S]) ? x[S] : [x[S]];
        for (let A = 0, P = b.length; A < P; A++) {
          let H = b[A],
            Y = Array.isArray(H.value) ? H.value : [H.value];
          for (let R = 0, I = Y.length; R < I; R++) {
            let F = Y[R],
              Z = v(F),
              V = _ % M;
            (V !== 0 && M - V < Z.boundary && (_ += M - V),
              (H.__data = new Float32Array(Z.storage / Float32Array.BYTES_PER_ELEMENT)),
              (H.__offset = _),
              (_ += Z.storage));
          }
        }
      }
      let E = _ % M;
      return (E > 0 && (_ += M - E), (y.__size = _), (y.__cache = {}), this);
    }
    function v(y) {
      let x = { boundary: 0, storage: 0 };
      return (
        typeof y == "number" || typeof y == "boolean"
          ? ((x.boundary = 4), (x.storage = 4))
          : y.isVector2
            ? ((x.boundary = 8), (x.storage = 8))
            : y.isVector3 || y.isColor
              ? ((x.boundary = 16), (x.storage = 12))
              : y.isVector4
                ? ((x.boundary = 16), (x.storage = 16))
                : y.isMatrix3
                  ? ((x.boundary = 48), (x.storage = 48))
                  : y.isMatrix4
                    ? ((x.boundary = 64), (x.storage = 64))
                    : y.isTexture
                      ? console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group.")
                      : console.warn("THREE.WebGLRenderer: Unsupported uniform value type.", y),
        x
      );
    }
    function m(y) {
      let x = y.target;
      x.removeEventListener("dispose", m);
      let _ = o.indexOf(x.__bindingPointIndex);
      (o.splice(_, 1), n.deleteBuffer(s[x.id]), delete s[x.id], delete r[x.id]);
    }
    function f() {
      for (let y in s) n.deleteBuffer(s[y]);
      ((o = []), (s = {}), (r = {}));
    }
    return { bind: l, update: c, dispose: f };
  }
  var Vs = class {
      constructor(e = {}) {
        let {
          canvas: t = Tu(),
          context: i = null,
          depth: s = !0,
          stencil: r = !0,
          alpha: o = !1,
          antialias: a = !1,
          premultipliedAlpha: l = !0,
          preserveDrawingBuffer: c = !1,
          powerPreference: h = "default",
          failIfMajorPerformanceCaveat: d = !1,
        } = e;
        this.isWebGLRenderer = !0;
        let u;
        i !== null ? (u = i.getContextAttributes().alpha) : (u = o);
        let p = new Uint32Array(4),
          g = new Int32Array(4),
          v = null,
          m = null,
          f = [],
          y = [];
        ((this.domElement = t),
          (this.debug = { checkShaderErrors: !0, onShaderError: null }),
          (this.autoClear = !0),
          (this.autoClearColor = !0),
          (this.autoClearDepth = !0),
          (this.autoClearStencil = !0),
          (this.sortObjects = !0),
          (this.clippingPlanes = []),
          (this.localClippingEnabled = !1),
          (this._outputColorSpace = Et),
          (this._useLegacyLights = !1),
          (this.toneMapping = ii),
          (this.toneMappingExposure = 1));
        let x = this,
          _ = !1,
          M = 0,
          E = 0,
          S = null,
          L = -1,
          b = null,
          A = new wt(),
          P = new wt(),
          H = null,
          Y = new je(0),
          R = 0,
          I = t.width,
          F = t.height,
          Z = 1,
          V = null,
          O = null,
          G = new wt(0, 0, I, F),
          j = new wt(0, 0, I, F),
          ne = !1,
          $ = new Hr(),
          B = !1,
          q = !1,
          oe = null,
          se = new Bt(),
          he = new Qe(),
          Te = new z(),
          ye = { background: null, fog: null, environment: null, overrideMaterial: null, isScene: !0 };
        function ue() {
          return S === null ? Z : 1;
        }
        let C = i;
        function Le(w, N) {
          for (let X = 0; X < w.length; X++) {
            let J = w[X],
              W = t.getContext(J, N);
            if (W !== null) return W;
          }
          return null;
        }
        try {
          let w = {
            alpha: !0,
            depth: s,
            stencil: r,
            antialias: a,
            premultipliedAlpha: l,
            preserveDrawingBuffer: c,
            powerPreference: h,
            failIfMajorPerformanceCaveat: d,
          };
          if (
            ("setAttribute" in t && t.setAttribute("data-engine", "three.js r160"),
            t.addEventListener("webglcontextlost", ie, !1),
            t.addEventListener("webglcontextrestored", D, !1),
            t.addEventListener("webglcontextcreationerror", le, !1),
            C === null)
          ) {
            let N = ["webgl2", "webgl", "experimental-webgl"];
            if ((x.isWebGL1Renderer === !0 && N.shift(), (C = Le(N, w)), C === null))
              throw Le(N)
                ? new Error("Error creating WebGL context with your selected attributes.")
                : new Error("Error creating WebGL context.");
          }
          (typeof WebGLRenderingContext < "u" &&
            C instanceof WebGLRenderingContext &&
            console.warn("THREE.WebGLRenderer: WebGL 1 support was deprecated in r153 and will be removed in r163."),
            C.getShaderPrecisionFormat === void 0 &&
              (C.getShaderPrecisionFormat = function () {
                return { rangeMin: 1, rangeMax: 1, precision: 1 };
              }));
        } catch (w) {
          throw (console.error("THREE.WebGLRenderer: " + w.message), w);
        }
        let pe, Me, de, $e, Se, U, T, k, te, ee, Q, ve, ce, me, Ae, Fe, K, qe, He, Re, _e, ge, Be, Je;
        function it() {
          ((pe = new Bp(C)),
            (Me = new Pp(C, pe, e)),
            pe.init(Me),
            (ge = new fm(C, pe, Me)),
            (de = new um(C, pe, Me)),
            ($e = new Hp(C)),
            (Se = new K0()),
            (U = new dm(C, pe, de, Se, Me, ge, $e)),
            (T = new Cp(x)),
            (k = new Ip(x)),
            (te = new Gu(C, Me)),
            (Be = new wp(C, pe, te, Me)),
            (ee = new Fp(C, te, $e, Be)),
            (Q = new kp(C, ee, te, $e)),
            (He = new Op(C, Me, U)),
            (Fe = new Rp(Se)),
            (ve = new Q0(x, T, k, pe, Me, Be, Fe)),
            (ce = new mm(x, Se)),
            (me = new tm()),
            (Ae = new om(pe, Me)),
            (qe = new Ep(x, T, k, de, Q, u, l)),
            (K = new hm(x, Q, Me)),
            (Je = new gm(C, $e, Me, de)),
            (Re = new Up(C, pe, $e, Me)),
            (_e = new Np(C, pe, $e, Me)),
            ($e.programs = ve.programs),
            (x.capabilities = Me),
            (x.extensions = pe),
            (x.properties = Se),
            (x.renderLists = me),
            (x.shadowMap = K),
            (x.state = de),
            (x.info = $e));
        }
        it();
        let Ve = new ao(x, C);
        ((this.xr = Ve),
          (this.getContext = function () {
            return C;
          }),
          (this.getContextAttributes = function () {
            return C.getContextAttributes();
          }),
          (this.forceContextLoss = function () {
            let w = pe.get("WEBGL_lose_context");
            w && w.loseContext();
          }),
          (this.forceContextRestore = function () {
            let w = pe.get("WEBGL_lose_context");
            w && w.restoreContext();
          }),
          (this.getPixelRatio = function () {
            return Z;
          }),
          (this.setPixelRatio = function (w) {
            w !== void 0 && ((Z = w), this.setSize(I, F, !1));
          }),
          (this.getSize = function (w) {
            return w.set(I, F);
          }),
          (this.setSize = function (w, N, X = !0) {
            if (Ve.isPresenting) {
              console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");
              return;
            }
            ((I = w),
              (F = N),
              (t.width = Math.floor(w * Z)),
              (t.height = Math.floor(N * Z)),
              X === !0 && ((t.style.width = w + "px"), (t.style.height = N + "px")),
              this.setViewport(0, 0, w, N));
          }),
          (this.getDrawingBufferSize = function (w) {
            return w.set(I * Z, F * Z).floor();
          }),
          (this.setDrawingBufferSize = function (w, N, X) {
            ((I = w),
              (F = N),
              (Z = X),
              (t.width = Math.floor(w * X)),
              (t.height = Math.floor(N * X)),
              this.setViewport(0, 0, w, N));
          }),
          (this.getCurrentViewport = function (w) {
            return w.copy(A);
          }),
          (this.getViewport = function (w) {
            return w.copy(G);
          }),
          (this.setViewport = function (w, N, X, J) {
            (w.isVector4 ? G.set(w.x, w.y, w.z, w.w) : G.set(w, N, X, J),
              de.viewport(A.copy(G).multiplyScalar(Z).floor()));
          }),
          (this.getScissor = function (w) {
            return w.copy(j);
          }),
          (this.setScissor = function (w, N, X, J) {
            (w.isVector4 ? j.set(w.x, w.y, w.z, w.w) : j.set(w, N, X, J),
              de.scissor(P.copy(j).multiplyScalar(Z).floor()));
          }),
          (this.getScissorTest = function () {
            return ne;
          }),
          (this.setScissorTest = function (w) {
            de.setScissorTest((ne = w));
          }),
          (this.setOpaqueSort = function (w) {
            V = w;
          }),
          (this.setTransparentSort = function (w) {
            O = w;
          }),
          (this.getClearColor = function (w) {
            return w.copy(qe.getClearColor());
          }),
          (this.setClearColor = function () {
            qe.setClearColor.apply(qe, arguments);
          }),
          (this.getClearAlpha = function () {
            return qe.getClearAlpha();
          }),
          (this.setClearAlpha = function () {
            qe.setClearAlpha.apply(qe, arguments);
          }),
          (this.clear = function (w = !0, N = !0, X = !0) {
            let J = 0;
            if (w) {
              let W = !1;
              if (S !== null) {
                let fe = S.texture.format;
                W = fe === Pc || fe === Uc || fe === wc;
              }
              if (W) {
                let fe = S.texture.type,
                  be = fe === si || fe === ei || fe === _o || fe === Mi || fe === Ac || fe === Ec,
                  Pe = qe.getClearColor(),
                  De = qe.getClearAlpha(),
                  We = Pe.r,
                  Ne = Pe.g,
                  ze = Pe.b;
                be
                  ? ((p[0] = We), (p[1] = Ne), (p[2] = ze), (p[3] = De), C.clearBufferuiv(C.COLOR, 0, p))
                  : ((g[0] = We), (g[1] = Ne), (g[2] = ze), (g[3] = De), C.clearBufferiv(C.COLOR, 0, g));
              } else J |= C.COLOR_BUFFER_BIT;
            }
            (N && (J |= C.DEPTH_BUFFER_BIT),
              X && ((J |= C.STENCIL_BUFFER_BIT), this.state.buffers.stencil.setMask(4294967295)),
              C.clear(J));
          }),
          (this.clearColor = function () {
            this.clear(!0, !1, !1);
          }),
          (this.clearDepth = function () {
            this.clear(!1, !0, !1);
          }),
          (this.clearStencil = function () {
            this.clear(!1, !1, !0);
          }),
          (this.dispose = function () {
            (t.removeEventListener("webglcontextlost", ie, !1),
              t.removeEventListener("webglcontextrestored", D, !1),
              t.removeEventListener("webglcontextcreationerror", le, !1),
              me.dispose(),
              Ae.dispose(),
              Se.dispose(),
              T.dispose(),
              k.dispose(),
              Q.dispose(),
              Be.dispose(),
              Je.dispose(),
              ve.dispose(),
              Ve.dispose(),
              Ve.removeEventListener("sessionstart", Ht),
              Ve.removeEventListener("sessionend", nt),
              oe && (oe.dispose(), (oe = null)),
              Vt.stop());
          }));
        function ie(w) {
          (w.preventDefault(), console.log("THREE.WebGLRenderer: Context Lost."), (_ = !0));
        }
        function D() {
          (console.log("THREE.WebGLRenderer: Context Restored."), (_ = !1));
          let w = $e.autoReset,
            N = K.enabled,
            X = K.autoUpdate,
            J = K.needsUpdate,
            W = K.type;
          (it(), ($e.autoReset = w), (K.enabled = N), (K.autoUpdate = X), (K.needsUpdate = J), (K.type = W));
        }
        function le(w) {
          console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ", w.statusMessage);
        }
        function re(w) {
          let N = w.target;
          (N.removeEventListener("dispose", re), Ue(N));
        }
        function Ue(w) {
          (Ee(w), Se.remove(w));
        }
        function Ee(w) {
          let N = Se.get(w).programs;
          N !== void 0 &&
            (N.forEach(function (X) {
              ve.releaseProgram(X);
            }),
            w.isShaderMaterial && ve.releaseShaderCache(w));
        }
        this.renderBufferDirect = function (w, N, X, J, W, fe) {
          N === null && (N = ye);
          let be = W.isMesh && W.matrixWorld.determinant() < 0,
            Pe = mh(w, N, X, J, W);
          de.setMaterial(J, be);
          let De = X.index,
            We = 1;
          if (J.wireframe === !0) {
            if (((De = ee.getWireframeAttribute(X)), De === void 0)) return;
            We = 2;
          }
          let Ne = X.drawRange,
            ze = X.attributes.position,
            ft = Ne.start * We,
            Zt = (Ne.start + Ne.count) * We;
          (fe !== null && ((ft = Math.max(ft, fe.start * We)), (Zt = Math.min(Zt, (fe.start + fe.count) * We))),
            De !== null
              ? ((ft = Math.max(ft, 0)), (Zt = Math.min(Zt, De.count)))
              : ze != null && ((ft = Math.max(ft, 0)), (Zt = Math.min(Zt, ze.count))));
          let yt = Zt - ft;
          if (yt < 0 || yt === 1 / 0) return;
          Be.setup(W, J, Pe, X, De);
          let Rn,
            ot = Re;
          if ((De !== null && ((Rn = te.get(De)), (ot = _e), ot.setIndex(Rn)), W.isMesh))
            J.wireframe === !0
              ? (de.setLineWidth(J.wireframeLinewidth * ue()), ot.setMode(C.LINES))
              : ot.setMode(C.TRIANGLES);
          else if (W.isLine) {
            let Xe = J.linewidth;
            (Xe === void 0 && (Xe = 1),
              de.setLineWidth(Xe * ue()),
              W.isLineSegments
                ? ot.setMode(C.LINES)
                : W.isLineLoop
                  ? ot.setMode(C.LINE_LOOP)
                  : ot.setMode(C.LINE_STRIP));
          } else W.isPoints ? ot.setMode(C.POINTS) : W.isSprite && ot.setMode(C.TRIANGLES);
          if (W.isBatchedMesh) ot.renderMultiDraw(W._multiDrawStarts, W._multiDrawCounts, W._multiDrawCount);
          else if (W.isInstancedMesh) ot.renderInstances(ft, yt, W.count);
          else if (X.isInstancedBufferGeometry) {
            let Xe = X._maxInstanceCount !== void 0 ? X._maxInstanceCount : 1 / 0,
              na = Math.min(X.instanceCount, Xe);
            ot.renderInstances(ft, yt, na);
          } else ot.render(ft, yt);
        };
        function et(w, N, X) {
          w.transparent === !0 && w.side === Qt && w.forceSinglePass === !1
            ? ((w.side = It),
              (w.needsUpdate = !0),
              Js(w, N, X),
              (w.side = wn),
              (w.needsUpdate = !0),
              Js(w, N, X),
              (w.side = Qt))
            : Js(w, N, X);
        }
        ((this.compile = function (w, N, X = null) {
          (X === null && (X = w),
            (m = Ae.get(X)),
            m.init(),
            y.push(m),
            X.traverseVisible(function (W) {
              W.isLight && W.layers.test(N.layers) && (m.pushLight(W), W.castShadow && m.pushShadow(W));
            }),
            w !== X &&
              w.traverseVisible(function (W) {
                W.isLight && W.layers.test(N.layers) && (m.pushLight(W), W.castShadow && m.pushShadow(W));
              }),
            m.setupLights(x._useLegacyLights));
          let J = new Set();
          return (
            w.traverse(function (W) {
              let fe = W.material;
              if (fe)
                if (Array.isArray(fe))
                  for (let be = 0; be < fe.length; be++) {
                    let Pe = fe[be];
                    (et(Pe, X, W), J.add(Pe));
                  }
                else (et(fe, X, W), J.add(fe));
            }),
            y.pop(),
            (m = null),
            J
          );
        }),
          (this.compileAsync = function (w, N, X = null) {
            let J = this.compile(w, N, X);
            return new Promise((W) => {
              function fe() {
                if (
                  (J.forEach(function (be) {
                    Se.get(be).currentProgram.isReady() && J.delete(be);
                  }),
                  J.size === 0)
                ) {
                  W(w);
                  return;
                }
                setTimeout(fe, 10);
              }
              pe.get("KHR_parallel_shader_compile") !== null ? fe() : setTimeout(fe, 10);
            });
          }));
        let tt = null;
        function Mt(w) {
          tt && tt(w);
        }
        function Ht() {
          Vt.stop();
        }
        function nt() {
          Vt.start();
        }
        let Vt = new Fc();
        (Vt.setAnimationLoop(Mt),
          typeof self < "u" && Vt.setContext(self),
          (this.setAnimationLoop = function (w) {
            ((tt = w), Ve.setAnimationLoop(w), w === null ? Vt.stop() : Vt.start());
          }),
          Ve.addEventListener("sessionstart", Ht),
          Ve.addEventListener("sessionend", nt),
          (this.render = function (w, N) {
            if (N !== void 0 && N.isCamera !== !0) {
              console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");
              return;
            }
            if (_ === !0) return;
            (w.matrixWorldAutoUpdate === !0 && w.updateMatrixWorld(),
              N.parent === null && N.matrixWorldAutoUpdate === !0 && N.updateMatrixWorld(),
              Ve.enabled === !0 &&
                Ve.isPresenting === !0 &&
                (Ve.cameraAutoUpdate === !0 && Ve.updateCamera(N), (N = Ve.getCamera())),
              w.isScene === !0 && w.onBeforeRender(x, w, N, S),
              (m = Ae.get(w, y.length)),
              m.init(),
              y.push(m),
              se.multiplyMatrices(N.projectionMatrix, N.matrixWorldInverse),
              $.setFromProjectionMatrix(se),
              (q = this.localClippingEnabled),
              (B = Fe.init(this.clippingPlanes, q)),
              (v = me.get(w, f.length)),
              v.init(),
              f.push(v),
              Tn(w, N, 0, x.sortObjects),
              v.finish(),
              x.sortObjects === !0 && v.sort(V, O),
              this.info.render.frame++,
              B === !0 && Fe.beginShadows());
            let X = m.state.shadowsArray;
            if (
              (K.render(X, w, N),
              B === !0 && Fe.endShadows(),
              this.info.autoReset === !0 && this.info.reset(),
              qe.render(v, w),
              m.setupLights(x._useLegacyLights),
              N.isArrayCamera)
            ) {
              let J = N.cameras;
              for (let W = 0, fe = J.length; W < fe; W++) {
                let be = J[W];
                Vo(v, w, be, be.viewport);
              }
            } else Vo(v, w, N);
            (S !== null && (U.updateMultisampleRenderTarget(S), U.updateRenderTargetMipmap(S)),
              w.isScene === !0 && w.onAfterRender(x, w, N),
              Be.resetDefaultState(),
              (L = -1),
              (b = null),
              y.pop(),
              y.length > 0 ? (m = y[y.length - 1]) : (m = null),
              f.pop(),
              f.length > 0 ? (v = f[f.length - 1]) : (v = null));
          }));
        function Tn(w, N, X, J) {
          if (w.visible === !1) return;
          if (w.layers.test(N.layers)) {
            if (w.isGroup) X = w.renderOrder;
            else if (w.isLOD) w.autoUpdate === !0 && w.update(N);
            else if (w.isLight) (m.pushLight(w), w.castShadow && m.pushShadow(w));
            else if (w.isSprite) {
              if (!w.frustumCulled || $.intersectsSprite(w)) {
                J && Te.setFromMatrixPosition(w.matrixWorld).applyMatrix4(se);
                let be = Q.update(w),
                  Pe = w.material;
                Pe.visible && v.push(w, be, Pe, X, Te.z, null);
              }
            } else if ((w.isMesh || w.isLine || w.isPoints) && (!w.frustumCulled || $.intersectsObject(w))) {
              let be = Q.update(w),
                Pe = w.material;
              if (
                (J &&
                  (w.boundingSphere !== void 0
                    ? (w.boundingSphere === null && w.computeBoundingSphere(), Te.copy(w.boundingSphere.center))
                    : (be.boundingSphere === null && be.computeBoundingSphere(), Te.copy(be.boundingSphere.center)),
                  Te.applyMatrix4(w.matrixWorld).applyMatrix4(se)),
                Array.isArray(Pe))
              ) {
                let De = be.groups;
                for (let We = 0, Ne = De.length; We < Ne; We++) {
                  let ze = De[We],
                    ft = Pe[ze.materialIndex];
                  ft && ft.visible && v.push(w, be, ft, X, Te.z, ze);
                }
              } else Pe.visible && v.push(w, be, Pe, X, Te.z, null);
            }
          }
          let fe = w.children;
          for (let be = 0, Pe = fe.length; be < Pe; be++) Tn(fe[be], N, X, J);
        }
        function Vo(w, N, X, J) {
          let W = w.opaque,
            fe = w.transmissive,
            be = w.transparent;
          (m.setupLightsView(X),
            B === !0 && Fe.setGlobalState(x.clippingPlanes, X),
            fe.length > 0 && ph(W, fe, N, X),
            J && de.viewport(A.copy(J)),
            W.length > 0 && Ys(W, N, X),
            fe.length > 0 && Ys(fe, N, X),
            be.length > 0 && Ys(be, N, X),
            de.buffers.depth.setTest(!0),
            de.buffers.depth.setMask(!0),
            de.buffers.color.setMask(!0),
            de.setPolygonOffset(!1));
        }
        function ph(w, N, X, J) {
          if ((X.isScene === !0 ? X.overrideMaterial : null) !== null) return;
          let fe = Me.isWebGL2;
          (oe === null &&
            (oe = new en(1, 1, {
              generateMipmaps: !0,
              type: pe.has("EXT_color_buffer_half_float") ? Is : si,
              minFilter: ri,
              samples: fe ? 4 : 0,
            })),
            x.getDrawingBufferSize(he),
            fe ? oe.setSize(he.x, he.y) : oe.setSize(Ya(he.x), Ya(he.y)));
          let be = x.getRenderTarget();
          (x.setRenderTarget(oe),
            x.getClearColor(Y),
            (R = x.getClearAlpha()),
            R < 1 && x.setClearColor(16777215, 0.5),
            x.clear());
          let Pe = x.toneMapping;
          ((x.toneMapping = ii), Ys(w, X, J), U.updateMultisampleRenderTarget(oe), U.updateRenderTargetMipmap(oe));
          let De = !1;
          for (let We = 0, Ne = N.length; We < Ne; We++) {
            let ze = N[We],
              ft = ze.object,
              Zt = ze.geometry,
              yt = ze.material,
              Rn = ze.group;
            if (yt.side === Qt && ft.layers.test(J.layers)) {
              let ot = yt.side;
              ((yt.side = It),
                (yt.needsUpdate = !0),
                zo(ft, X, J, Zt, yt, Rn),
                (yt.side = ot),
                (yt.needsUpdate = !0),
                (De = !0));
            }
          }
          (De === !0 && (U.updateMultisampleRenderTarget(oe), U.updateRenderTargetMipmap(oe)),
            x.setRenderTarget(be),
            x.setClearColor(Y, R),
            (x.toneMapping = Pe));
        }
        function Ys(w, N, X) {
          let J = N.isScene === !0 ? N.overrideMaterial : null;
          for (let W = 0, fe = w.length; W < fe; W++) {
            let be = w[W],
              Pe = be.object,
              De = be.geometry,
              We = J === null ? be.material : J,
              Ne = be.group;
            Pe.layers.test(X.layers) && zo(Pe, N, X, De, We, Ne);
          }
        }
        function zo(w, N, X, J, W, fe) {
          (w.onBeforeRender(x, N, X, J, W, fe),
            w.modelViewMatrix.multiplyMatrices(X.matrixWorldInverse, w.matrixWorld),
            w.normalMatrix.getNormalMatrix(w.modelViewMatrix),
            W.onBeforeRender(x, N, X, J, w, fe),
            W.transparent === !0 && W.side === Qt && W.forceSinglePass === !1
              ? ((W.side = It),
                (W.needsUpdate = !0),
                x.renderBufferDirect(X, N, J, W, w, fe),
                (W.side = wn),
                (W.needsUpdate = !0),
                x.renderBufferDirect(X, N, J, W, w, fe),
                (W.side = Qt))
              : x.renderBufferDirect(X, N, J, W, w, fe),
            w.onAfterRender(x, N, X, J, W, fe));
        }
        function Js(w, N, X) {
          N.isScene !== !0 && (N = ye);
          let J = Se.get(w),
            W = m.state.lights,
            fe = m.state.shadowsArray,
            be = W.state.version,
            Pe = ve.getParameters(w, W.state, fe, N, X),
            De = ve.getProgramCacheKey(Pe),
            We = J.programs;
          ((J.environment = w.isMeshStandardMaterial ? N.environment : null),
            (J.fog = N.fog),
            (J.envMap = (w.isMeshStandardMaterial ? k : T).get(w.envMap || J.environment)),
            We === void 0 && (w.addEventListener("dispose", re), (We = new Map()), (J.programs = We)));
          let Ne = We.get(De);
          if (Ne !== void 0) {
            if (J.currentProgram === Ne && J.lightsStateVersion === be) return (ko(w, Pe), Ne);
          } else
            ((Pe.uniforms = ve.getUniforms(w)),
              w.onBuild(X, Pe, x),
              w.onBeforeCompile(Pe, x),
              (Ne = ve.acquireProgram(Pe, De)),
              We.set(De, Ne),
              (J.uniforms = Pe.uniforms));
          let ze = J.uniforms;
          return (
            ((!w.isShaderMaterial && !w.isRawShaderMaterial) || w.clipping === !0) && (ze.clippingPlanes = Fe.uniform),
            ko(w, Pe),
            (J.needsLights = xh(w)),
            (J.lightsStateVersion = be),
            J.needsLights &&
              ((ze.ambientLightColor.value = W.state.ambient),
              (ze.lightProbe.value = W.state.probe),
              (ze.directionalLights.value = W.state.directional),
              (ze.directionalLightShadows.value = W.state.directionalShadow),
              (ze.spotLights.value = W.state.spot),
              (ze.spotLightShadows.value = W.state.spotShadow),
              (ze.rectAreaLights.value = W.state.rectArea),
              (ze.ltc_1.value = W.state.rectAreaLTC1),
              (ze.ltc_2.value = W.state.rectAreaLTC2),
              (ze.pointLights.value = W.state.point),
              (ze.pointLightShadows.value = W.state.pointShadow),
              (ze.hemisphereLights.value = W.state.hemi),
              (ze.directionalShadowMap.value = W.state.directionalShadowMap),
              (ze.directionalShadowMatrix.value = W.state.directionalShadowMatrix),
              (ze.spotShadowMap.value = W.state.spotShadowMap),
              (ze.spotLightMatrix.value = W.state.spotLightMatrix),
              (ze.spotLightMap.value = W.state.spotLightMap),
              (ze.pointShadowMap.value = W.state.pointShadowMap),
              (ze.pointShadowMatrix.value = W.state.pointShadowMatrix)),
            (J.currentProgram = Ne),
            (J.uniformsList = null),
            Ne
          );
        }
        function Oo(w) {
          if (w.uniformsList === null) {
            let N = w.currentProgram.getUniforms();
            w.uniformsList = ss.seqWithValue(N.seq, w.uniforms);
          }
          return w.uniformsList;
        }
        function ko(w, N) {
          let X = Se.get(w);
          ((X.outputColorSpace = N.outputColorSpace),
            (X.batching = N.batching),
            (X.instancing = N.instancing),
            (X.instancingColor = N.instancingColor),
            (X.skinning = N.skinning),
            (X.morphTargets = N.morphTargets),
            (X.morphNormals = N.morphNormals),
            (X.morphColors = N.morphColors),
            (X.morphTargetsCount = N.morphTargetsCount),
            (X.numClippingPlanes = N.numClippingPlanes),
            (X.numIntersection = N.numClipIntersection),
            (X.vertexAlphas = N.vertexAlphas),
            (X.vertexTangents = N.vertexTangents),
            (X.toneMapping = N.toneMapping));
        }
        function mh(w, N, X, J, W) {
          (N.isScene !== !0 && (N = ye), U.resetTextureUnits());
          let fe = N.fog,
            be = J.isMeshStandardMaterial ? N.environment : null,
            Pe = S === null ? x.outputColorSpace : S.isXRRenderTarget === !0 ? S.texture.colorSpace : On,
            De = (J.isMeshStandardMaterial ? k : T).get(J.envMap || be),
            We = J.vertexColors === !0 && !!X.attributes.color && X.attributes.color.itemSize === 4,
            Ne = !!X.attributes.tangent && (!!J.normalMap || J.anisotropy > 0),
            ze = !!X.morphAttributes.position,
            ft = !!X.morphAttributes.normal,
            Zt = !!X.morphAttributes.color,
            yt = ii;
          J.toneMapped && (S === null || S.isXRRenderTarget === !0) && (yt = x.toneMapping);
          let Rn = X.morphAttributes.position || X.morphAttributes.normal || X.morphAttributes.color,
            ot = Rn !== void 0 ? Rn.length : 0,
            Xe = Se.get(J),
            na = m.state.lights;
          if (B === !0 && (q === !0 || w !== b)) {
            let an = w === b && J.id === L;
            Fe.setState(J, w, an);
          }
          let ct = !1;
          J.version === Xe.__version
            ? ((Xe.needsLights && Xe.lightsStateVersion !== na.state.version) ||
                Xe.outputColorSpace !== Pe ||
                (W.isBatchedMesh && Xe.batching === !1) ||
                (!W.isBatchedMesh && Xe.batching === !0) ||
                (W.isInstancedMesh && Xe.instancing === !1) ||
                (!W.isInstancedMesh && Xe.instancing === !0) ||
                (W.isSkinnedMesh && Xe.skinning === !1) ||
                (!W.isSkinnedMesh && Xe.skinning === !0) ||
                (W.isInstancedMesh && Xe.instancingColor === !0 && W.instanceColor === null) ||
                (W.isInstancedMesh && Xe.instancingColor === !1 && W.instanceColor !== null) ||
                Xe.envMap !== De ||
                (J.fog === !0 && Xe.fog !== fe) ||
                (Xe.numClippingPlanes !== void 0 &&
                  (Xe.numClippingPlanes !== Fe.numPlanes || Xe.numIntersection !== Fe.numIntersection)) ||
                Xe.vertexAlphas !== We ||
                Xe.vertexTangents !== Ne ||
                Xe.morphTargets !== ze ||
                Xe.morphNormals !== ft ||
                Xe.morphColors !== Zt ||
                Xe.toneMapping !== yt ||
                (Me.isWebGL2 === !0 && Xe.morphTargetsCount !== ot)) &&
              (ct = !0)
            : ((ct = !0), (Xe.__version = J.version));
          let di = Xe.currentProgram;
          ct === !0 && (di = Js(J, N, W));
          let Wo = !1,
            ys = !1,
            ia = !1,
            Ut = di.getUniforms(),
            fi = Xe.uniforms;
          if (
            (de.useProgram(di.program) && ((Wo = !0), (ys = !0), (ia = !0)),
            J.id !== L && ((L = J.id), (ys = !0)),
            Wo || b !== w)
          ) {
            (Ut.setValue(C, "projectionMatrix", w.projectionMatrix),
              Ut.setValue(C, "viewMatrix", w.matrixWorldInverse));
            let an = Ut.map.cameraPosition;
            (an !== void 0 && an.setValue(C, Te.setFromMatrixPosition(w.matrixWorld)),
              Me.logarithmicDepthBuffer && Ut.setValue(C, "logDepthBufFC", 2 / (Math.log(w.far + 1) / Math.LN2)),
              (J.isMeshPhongMaterial ||
                J.isMeshToonMaterial ||
                J.isMeshLambertMaterial ||
                J.isMeshBasicMaterial ||
                J.isMeshStandardMaterial ||
                J.isShaderMaterial) &&
                Ut.setValue(C, "isOrthographic", w.isOrthographicCamera === !0),
              b !== w && ((b = w), (ys = !0), (ia = !0)));
          }
          if (W.isSkinnedMesh) {
            (Ut.setOptional(C, W, "bindMatrix"), Ut.setOptional(C, W, "bindMatrixInverse"));
            let an = W.skeleton;
            an &&
              (Me.floatVertexTextures
                ? (an.boneTexture === null && an.computeBoneTexture(), Ut.setValue(C, "boneTexture", an.boneTexture, U))
                : console.warn(
                    "THREE.WebGLRenderer: SkinnedMesh can only be used with WebGL 2. With WebGL 1 OES_texture_float and vertex textures support is required.",
                  ));
          }
          W.isBatchedMesh &&
            (Ut.setOptional(C, W, "batchingTexture"), Ut.setValue(C, "batchingTexture", W._matricesTexture, U));
          let sa = X.morphAttributes;
          if (
            ((sa.position !== void 0 || sa.normal !== void 0 || (sa.color !== void 0 && Me.isWebGL2 === !0)) &&
              He.update(W, X, di),
            (ys || Xe.receiveShadow !== W.receiveShadow) &&
              ((Xe.receiveShadow = W.receiveShadow), Ut.setValue(C, "receiveShadow", W.receiveShadow)),
            J.isMeshGouraudMaterial &&
              J.envMap !== null &&
              ((fi.envMap.value = De),
              (fi.flipEnvMap.value = De.isCubeTexture && De.isRenderTargetTexture === !1 ? -1 : 1)),
            ys &&
              (Ut.setValue(C, "toneMappingExposure", x.toneMappingExposure),
              Xe.needsLights && gh(fi, ia),
              fe && J.fog === !0 && ce.refreshFogUniforms(fi, fe),
              ce.refreshMaterialUniforms(fi, J, Z, F, oe),
              ss.upload(C, Oo(Xe), fi, U)),
            J.isShaderMaterial &&
              J.uniformsNeedUpdate === !0 &&
              (ss.upload(C, Oo(Xe), fi, U), (J.uniformsNeedUpdate = !1)),
            J.isSpriteMaterial && Ut.setValue(C, "center", W.center),
            Ut.setValue(C, "modelViewMatrix", W.modelViewMatrix),
            Ut.setValue(C, "normalMatrix", W.normalMatrix),
            Ut.setValue(C, "modelMatrix", W.matrixWorld),
            J.isShaderMaterial || J.isRawShaderMaterial)
          ) {
            let an = J.uniformsGroups;
            for (let ra = 0, vh = an.length; ra < vh; ra++)
              if (Me.isWebGL2) {
                let Xo = an[ra];
                (Je.update(Xo, di), Je.bind(Xo, di));
              } else console.warn("THREE.WebGLRenderer: Uniform Buffer Objects can only be used with WebGL 2.");
          }
          return di;
        }
        function gh(w, N) {
          ((w.ambientLightColor.needsUpdate = N),
            (w.lightProbe.needsUpdate = N),
            (w.directionalLights.needsUpdate = N),
            (w.directionalLightShadows.needsUpdate = N),
            (w.pointLights.needsUpdate = N),
            (w.pointLightShadows.needsUpdate = N),
            (w.spotLights.needsUpdate = N),
            (w.spotLightShadows.needsUpdate = N),
            (w.rectAreaLights.needsUpdate = N),
            (w.hemisphereLights.needsUpdate = N));
        }
        function xh(w) {
          return (
            w.isMeshLambertMaterial ||
            w.isMeshToonMaterial ||
            w.isMeshPhongMaterial ||
            w.isMeshStandardMaterial ||
            w.isShadowMaterial ||
            (w.isShaderMaterial && w.lights === !0)
          );
        }
        ((this.getActiveCubeFace = function () {
          return M;
        }),
          (this.getActiveMipmapLevel = function () {
            return E;
          }),
          (this.getRenderTarget = function () {
            return S;
          }),
          (this.setRenderTargetTextures = function (w, N, X) {
            ((Se.get(w.texture).__webglTexture = N), (Se.get(w.depthTexture).__webglTexture = X));
            let J = Se.get(w);
            ((J.__hasExternalTextures = !0),
              J.__hasExternalTextures &&
                ((J.__autoAllocateDepthBuffer = X === void 0),
                J.__autoAllocateDepthBuffer ||
                  (pe.has("WEBGL_multisampled_render_to_texture") === !0 &&
                    (console.warn(
                      "THREE.WebGLRenderer: Render-to-texture extension was disabled because an external texture was provided",
                    ),
                    (J.__useRenderToTexture = !1)))));
          }),
          (this.setRenderTargetFramebuffer = function (w, N) {
            let X = Se.get(w);
            ((X.__webglFramebuffer = N), (X.__useDefaultFramebuffer = N === void 0));
          }),
          (this.setRenderTarget = function (w, N = 0, X = 0) {
            ((S = w), (M = N), (E = X));
            let J = !0,
              W = null,
              fe = !1,
              be = !1;
            if (w) {
              let De = Se.get(w);
              De.__useDefaultFramebuffer !== void 0
                ? (de.bindFramebuffer(C.FRAMEBUFFER, null), (J = !1))
                : De.__webglFramebuffer === void 0
                  ? U.setupRenderTarget(w)
                  : De.__hasExternalTextures &&
                    U.rebindTextures(w, Se.get(w.texture).__webglTexture, Se.get(w.depthTexture).__webglTexture);
              let We = w.texture;
              (We.isData3DTexture || We.isDataArrayTexture || We.isCompressedArrayTexture) && (be = !0);
              let Ne = Se.get(w).__webglFramebuffer;
              (w.isWebGLCubeRenderTarget
                ? (Array.isArray(Ne[N]) ? (W = Ne[N][X]) : (W = Ne[N]), (fe = !0))
                : Me.isWebGL2 && w.samples > 0 && U.useMultisampledRTT(w) === !1
                  ? (W = Se.get(w).__webglMultisampledFramebuffer)
                  : Array.isArray(Ne)
                    ? (W = Ne[X])
                    : (W = Ne),
                A.copy(w.viewport),
                P.copy(w.scissor),
                (H = w.scissorTest));
            } else (A.copy(G).multiplyScalar(Z).floor(), P.copy(j).multiplyScalar(Z).floor(), (H = ne));
            if (
              (de.bindFramebuffer(C.FRAMEBUFFER, W) && Me.drawBuffers && J && de.drawBuffers(w, W),
              de.viewport(A),
              de.scissor(P),
              de.setScissorTest(H),
              fe)
            ) {
              let De = Se.get(w.texture);
              C.framebufferTexture2D(
                C.FRAMEBUFFER,
                C.COLOR_ATTACHMENT0,
                C.TEXTURE_CUBE_MAP_POSITIVE_X + N,
                De.__webglTexture,
                X,
              );
            } else if (be) {
              let De = Se.get(w.texture),
                We = N || 0;
              C.framebufferTextureLayer(C.FRAMEBUFFER, C.COLOR_ATTACHMENT0, De.__webglTexture, X || 0, We);
            }
            L = -1;
          }),
          (this.readRenderTargetPixels = function (w, N, X, J, W, fe, be) {
            if (!(w && w.isWebGLRenderTarget)) {
              console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");
              return;
            }
            let Pe = Se.get(w).__webglFramebuffer;
            if ((w.isWebGLCubeRenderTarget && be !== void 0 && (Pe = Pe[be]), Pe)) {
              de.bindFramebuffer(C.FRAMEBUFFER, Pe);
              try {
                let De = w.texture,
                  We = De.format,
                  Ne = De.type;
                if (We !== _n && ge.convert(We) !== C.getParameter(C.IMPLEMENTATION_COLOR_READ_FORMAT)) {
                  console.error(
                    "THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.",
                  );
                  return;
                }
                let ze =
                  Ne === Is &&
                  (pe.has("EXT_color_buffer_half_float") || (Me.isWebGL2 && pe.has("EXT_color_buffer_float")));
                if (
                  Ne !== si &&
                  ge.convert(Ne) !== C.getParameter(C.IMPLEMENTATION_COLOR_READ_TYPE) &&
                  !(Ne === ti && (Me.isWebGL2 || pe.has("OES_texture_float") || pe.has("WEBGL_color_buffer_float"))) &&
                  !ze
                ) {
                  console.error(
                    "THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.",
                  );
                  return;
                }
                N >= 0 &&
                  N <= w.width - J &&
                  X >= 0 &&
                  X <= w.height - W &&
                  C.readPixels(N, X, J, W, ge.convert(We), ge.convert(Ne), fe);
              } finally {
                let De = S !== null ? Se.get(S).__webglFramebuffer : null;
                de.bindFramebuffer(C.FRAMEBUFFER, De);
              }
            }
          }),
          (this.copyFramebufferToTexture = function (w, N, X = 0) {
            let J = Math.pow(2, -X),
              W = Math.floor(N.image.width * J),
              fe = Math.floor(N.image.height * J);
            (U.setTexture2D(N, 0), C.copyTexSubImage2D(C.TEXTURE_2D, X, 0, 0, w.x, w.y, W, fe), de.unbindTexture());
          }),
          (this.copyTextureToTexture = function (w, N, X, J = 0) {
            let W = N.image.width,
              fe = N.image.height,
              be = ge.convert(X.format),
              Pe = ge.convert(X.type);
            (U.setTexture2D(X, 0),
              C.pixelStorei(C.UNPACK_FLIP_Y_WEBGL, X.flipY),
              C.pixelStorei(C.UNPACK_PREMULTIPLY_ALPHA_WEBGL, X.premultiplyAlpha),
              C.pixelStorei(C.UNPACK_ALIGNMENT, X.unpackAlignment),
              N.isDataTexture
                ? C.texSubImage2D(C.TEXTURE_2D, J, w.x, w.y, W, fe, be, Pe, N.image.data)
                : N.isCompressedTexture
                  ? C.compressedTexSubImage2D(
                      C.TEXTURE_2D,
                      J,
                      w.x,
                      w.y,
                      N.mipmaps[0].width,
                      N.mipmaps[0].height,
                      be,
                      N.mipmaps[0].data,
                    )
                  : C.texSubImage2D(C.TEXTURE_2D, J, w.x, w.y, be, Pe, N.image),
              J === 0 && X.generateMipmaps && C.generateMipmap(C.TEXTURE_2D),
              de.unbindTexture());
          }),
          (this.copyTextureToTexture3D = function (w, N, X, J, W = 0) {
            if (x.isWebGL1Renderer) {
              console.warn("THREE.WebGLRenderer.copyTextureToTexture3D: can only be used with WebGL2.");
              return;
            }
            let fe = w.max.x - w.min.x + 1,
              be = w.max.y - w.min.y + 1,
              Pe = w.max.z - w.min.z + 1,
              De = ge.convert(J.format),
              We = ge.convert(J.type),
              Ne;
            if (J.isData3DTexture) (U.setTexture3D(J, 0), (Ne = C.TEXTURE_3D));
            else if (J.isDataArrayTexture || J.isCompressedArrayTexture)
              (U.setTexture2DArray(J, 0), (Ne = C.TEXTURE_2D_ARRAY));
            else {
              console.warn(
                "THREE.WebGLRenderer.copyTextureToTexture3D: only supports THREE.DataTexture3D and THREE.DataTexture2DArray.",
              );
              return;
            }
            (C.pixelStorei(C.UNPACK_FLIP_Y_WEBGL, J.flipY),
              C.pixelStorei(C.UNPACK_PREMULTIPLY_ALPHA_WEBGL, J.premultiplyAlpha),
              C.pixelStorei(C.UNPACK_ALIGNMENT, J.unpackAlignment));
            let ze = C.getParameter(C.UNPACK_ROW_LENGTH),
              ft = C.getParameter(C.UNPACK_IMAGE_HEIGHT),
              Zt = C.getParameter(C.UNPACK_SKIP_PIXELS),
              yt = C.getParameter(C.UNPACK_SKIP_ROWS),
              Rn = C.getParameter(C.UNPACK_SKIP_IMAGES),
              ot = X.isCompressedTexture ? X.mipmaps[W] : X.image;
            (C.pixelStorei(C.UNPACK_ROW_LENGTH, ot.width),
              C.pixelStorei(C.UNPACK_IMAGE_HEIGHT, ot.height),
              C.pixelStorei(C.UNPACK_SKIP_PIXELS, w.min.x),
              C.pixelStorei(C.UNPACK_SKIP_ROWS, w.min.y),
              C.pixelStorei(C.UNPACK_SKIP_IMAGES, w.min.z),
              X.isDataTexture || X.isData3DTexture
                ? C.texSubImage3D(Ne, W, N.x, N.y, N.z, fe, be, Pe, De, We, ot.data)
                : X.isCompressedArrayTexture
                  ? (console.warn(
                      "THREE.WebGLRenderer.copyTextureToTexture3D: untested support for compressed srcTexture.",
                    ),
                    C.compressedTexSubImage3D(Ne, W, N.x, N.y, N.z, fe, be, Pe, De, ot.data))
                  : C.texSubImage3D(Ne, W, N.x, N.y, N.z, fe, be, Pe, De, We, ot),
              C.pixelStorei(C.UNPACK_ROW_LENGTH, ze),
              C.pixelStorei(C.UNPACK_IMAGE_HEIGHT, ft),
              C.pixelStorei(C.UNPACK_SKIP_PIXELS, Zt),
              C.pixelStorei(C.UNPACK_SKIP_ROWS, yt),
              C.pixelStorei(C.UNPACK_SKIP_IMAGES, Rn),
              W === 0 && J.generateMipmaps && C.generateMipmap(Ne),
              de.unbindTexture());
          }),
          (this.initTexture = function (w) {
            (w.isCubeTexture
              ? U.setTextureCube(w, 0)
              : w.isData3DTexture
                ? U.setTexture3D(w, 0)
                : w.isDataArrayTexture || w.isCompressedArrayTexture
                  ? U.setTexture2DArray(w, 0)
                  : U.setTexture2D(w, 0),
              de.unbindTexture());
          }),
          (this.resetState = function () {
            ((M = 0), (E = 0), (S = null), de.reset(), Be.reset());
          }),
          typeof __THREE_DEVTOOLS__ < "u" &&
            __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe", { detail: this })));
      }
      get coordinateSystem() {
        return zn;
      }
      get outputColorSpace() {
        return this._outputColorSpace;
      }
      set outputColorSpace(e) {
        this._outputColorSpace = e;
        let t = this.getContext();
        ((t.drawingBufferColorSpace = e === bo ? "display-p3" : "srgb"),
          (t.unpackColorSpace = Ke.workingColorSpace === Wr ? "display-p3" : "srgb"));
      }
      get outputEncoding() {
        return (
          console.warn(
            "THREE.WebGLRenderer: Property .outputEncoding has been removed. Use .outputColorSpace instead.",
          ),
          this.outputColorSpace === Et ? Si : Cc
        );
      }
      set outputEncoding(e) {
        (console.warn("THREE.WebGLRenderer: Property .outputEncoding has been removed. Use .outputColorSpace instead."),
          (this.outputColorSpace = e === Si ? Et : On));
      }
      get useLegacyLights() {
        return (
          console.warn(
            "THREE.WebGLRenderer: The property .useLegacyLights has been deprecated. Migrate your lighting according to the following guide: https://discourse.threejs.org/t/updates-to-lighting-in-three-js-r155/53733.",
          ),
          this._useLegacyLights
        );
      }
      set useLegacyLights(e) {
        (console.warn(
          "THREE.WebGLRenderer: The property .useLegacyLights has been deprecated. Migrate your lighting according to the following guide: https://discourse.threejs.org/t/updates-to-lighting-in-three-js-r155/53733.",
        ),
          (this._useLegacyLights = e));
      }
    },
    oo = class extends Vs {};
  oo.prototype.isWebGL1Renderer = !0;
  var zs = class extends bn {
    constructor() {
      (super(),
        (this.isScene = !0),
        (this.type = "Scene"),
        (this.background = null),
        (this.environment = null),
        (this.fog = null),
        (this.backgroundBlurriness = 0),
        (this.backgroundIntensity = 1),
        (this.overrideMaterial = null),
        typeof __THREE_DEVTOOLS__ < "u" &&
          __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe", { detail: this })));
    }
    copy(e, t) {
      return (
        super.copy(e, t),
        e.background !== null && (this.background = e.background.clone()),
        e.environment !== null && (this.environment = e.environment.clone()),
        e.fog !== null && (this.fog = e.fog.clone()),
        (this.backgroundBlurriness = e.backgroundBlurriness),
        (this.backgroundIntensity = e.backgroundIntensity),
        e.overrideMaterial !== null && (this.overrideMaterial = e.overrideMaterial.clone()),
        (this.matrixAutoUpdate = e.matrixAutoUpdate),
        this
      );
    }
    toJSON(e) {
      let t = super.toJSON(e);
      return (
        this.fog !== null && (t.object.fog = this.fog.toJSON()),
        this.backgroundBlurriness > 0 && (t.object.backgroundBlurriness = this.backgroundBlurriness),
        this.backgroundIntensity !== 1 && (t.object.backgroundIntensity = this.backgroundIntensity),
        t
      );
    }
  };
  var ds = class extends Kt {
    constructor(e = null, t = 1, i = 1, s, r, o, a, l, c = At, h = At, d, u) {
      (super(null, o, a, l, c, h, s, r, d, u),
        (this.isDataTexture = !0),
        (this.image = { data: e, width: t, height: i }),
        (this.generateMipmaps = !1),
        (this.flipY = !1),
        (this.unpackAlignment = 1));
    }
  };
  var Or = class extends Kt {
    constructor(e, t, i, s, r, o, a, l, c) {
      (super(e, t, i, s, r, o, a, l, c), (this.isCanvasTexture = !0), (this.needsUpdate = !0));
    }
  };
  function br(n, e, t) {
    return !n || (!t && n.constructor === e)
      ? n
      : typeof e.BYTES_PER_ELEMENT == "number"
        ? new e(n)
        : Array.prototype.slice.call(n);
  }
  function xm(n) {
    return ArrayBuffer.isView(n) && !(n instanceof DataView);
  }
  var fs = class {
      constructor(e, t, i, s) {
        ((this.parameterPositions = e),
          (this._cachedIndex = 0),
          (this.resultBuffer = s !== void 0 ? s : new t.constructor(i)),
          (this.sampleValues = t),
          (this.valueSize = i),
          (this.settings = null),
          (this.DefaultSettings_ = {}));
      }
      evaluate(e) {
        let t = this.parameterPositions,
          i = this._cachedIndex,
          s = t[i],
          r = t[i - 1];
        n: {
          e: {
            let o;
            t: {
              i: if (!(e < s)) {
                for (let a = i + 2; ;) {
                  if (s === void 0) {
                    if (e < r) break i;
                    return ((i = t.length), (this._cachedIndex = i), this.copySampleValue_(i - 1));
                  }
                  if (i === a) break;
                  if (((r = s), (s = t[++i]), e < s)) break e;
                }
                o = t.length;
                break t;
              }
              if (!(e >= r)) {
                let a = t[1];
                e < a && ((i = 2), (r = a));
                for (let l = i - 2; ;) {
                  if (r === void 0) return ((this._cachedIndex = 0), this.copySampleValue_(0));
                  if (i === l) break;
                  if (((s = r), (r = t[--i - 1]), e >= r)) break e;
                }
                ((o = i), (i = 0));
                break t;
              }
              break n;
            }
            for (; i < o;) {
              let a = (i + o) >>> 1;
              e < t[a] ? (o = a) : (i = a + 1);
            }
            if (((s = t[i]), (r = t[i - 1]), r === void 0)) return ((this._cachedIndex = 0), this.copySampleValue_(0));
            if (s === void 0) return ((i = t.length), (this._cachedIndex = i), this.copySampleValue_(i - 1));
          }
          ((this._cachedIndex = i), this.intervalChanged_(i, r, s));
        }
        return this.interpolate_(i, r, e, s);
      }
      getSettings_() {
        return this.settings || this.DefaultSettings_;
      }
      copySampleValue_(e) {
        let t = this.resultBuffer,
          i = this.sampleValues,
          s = this.valueSize,
          r = e * s;
        for (let o = 0; o !== s; ++o) t[o] = i[r + o];
        return t;
      }
      interpolate_() {
        throw new Error("call to abstract method");
      }
      intervalChanged_() {}
    },
    lo = class extends fs {
      constructor(e, t, i, s) {
        (super(e, t, i, s),
          (this._weightPrev = -0),
          (this._offsetPrev = -0),
          (this._weightNext = -0),
          (this._offsetNext = -0),
          (this.DefaultSettings_ = { endingStart: Cl, endingEnd: Cl }));
      }
      intervalChanged_(e, t, i) {
        let s = this.parameterPositions,
          r = e - 2,
          o = e + 1,
          a = s[r],
          l = s[o];
        if (a === void 0)
          switch (this.getSettings_().endingStart) {
            case Ll:
              ((r = e), (a = 2 * t - i));
              break;
            case Dl:
              ((r = s.length - 2), (a = t + s[r] - s[r + 1]));
              break;
            default:
              ((r = e), (a = i));
          }
        if (l === void 0)
          switch (this.getSettings_().endingEnd) {
            case Ll:
              ((o = e), (l = 2 * i - t));
              break;
            case Dl:
              ((o = 1), (l = i + s[1] - s[0]));
              break;
            default:
              ((o = e - 1), (l = t));
          }
        let c = (i - t) * 0.5,
          h = this.valueSize;
        ((this._weightPrev = c / (t - a)),
          (this._weightNext = c / (l - i)),
          (this._offsetPrev = r * h),
          (this._offsetNext = o * h));
      }
      interpolate_(e, t, i, s) {
        let r = this.resultBuffer,
          o = this.sampleValues,
          a = this.valueSize,
          l = e * a,
          c = l - a,
          h = this._offsetPrev,
          d = this._offsetNext,
          u = this._weightPrev,
          p = this._weightNext,
          g = (i - t) / (s - t),
          v = g * g,
          m = v * g,
          f = -u * m + 2 * u * v - u * g,
          y = (1 + u) * m + (-1.5 - 2 * u) * v + (-0.5 + u) * g + 1,
          x = (-1 - p) * m + (1.5 + p) * v + 0.5 * g,
          _ = p * m - p * v;
        for (let M = 0; M !== a; ++M) r[M] = f * o[h + M] + y * o[c + M] + x * o[l + M] + _ * o[d + M];
        return r;
      }
    },
    co = class extends fs {
      constructor(e, t, i, s) {
        super(e, t, i, s);
      }
      interpolate_(e, t, i, s) {
        let r = this.resultBuffer,
          o = this.sampleValues,
          a = this.valueSize,
          l = e * a,
          c = l - a,
          h = (i - t) / (s - t),
          d = 1 - h;
        for (let u = 0; u !== a; ++u) r[u] = o[c + u] * d + o[l + u] * h;
        return r;
      }
    },
    ho = class extends fs {
      constructor(e, t, i, s) {
        super(e, t, i, s);
      }
      interpolate_(e) {
        return this.copySampleValue_(e - 1);
      }
    },
    Mn = class {
      constructor(e, t, i, s) {
        if (e === void 0) throw new Error("THREE.KeyframeTrack: track name is undefined");
        if (t === void 0 || t.length === 0) throw new Error("THREE.KeyframeTrack: no keyframes in track named " + e);
        ((this.name = e),
          (this.times = br(t, this.TimeBufferType)),
          (this.values = br(i, this.ValueBufferType)),
          this.setInterpolation(s || this.DefaultInterpolation));
      }
      static toJSON(e) {
        let t = e.constructor,
          i;
        if (t.toJSON !== this.toJSON) i = t.toJSON(e);
        else {
          i = { name: e.name, times: br(e.times, Array), values: br(e.values, Array) };
          let s = e.getInterpolation();
          s !== e.DefaultInterpolation && (i.interpolation = s);
        }
        return ((i.type = e.ValueTypeName), i);
      }
      InterpolantFactoryMethodDiscrete(e) {
        return new ho(this.times, this.values, this.getValueSize(), e);
      }
      InterpolantFactoryMethodLinear(e) {
        return new co(this.times, this.values, this.getValueSize(), e);
      }
      InterpolantFactoryMethodSmooth(e) {
        return new lo(this.times, this.values, this.getValueSize(), e);
      }
      setInterpolation(e) {
        let t;
        switch (e) {
          case yr:
            t = this.InterpolantFactoryMethodDiscrete;
            break;
          case Sr:
            t = this.InterpolantFactoryMethodLinear;
            break;
          case ma:
            t = this.InterpolantFactoryMethodSmooth;
            break;
        }
        if (t === void 0) {
          let i = "unsupported interpolation for " + this.ValueTypeName + " keyframe track named " + this.name;
          if (this.createInterpolant === void 0)
            if (e !== this.DefaultInterpolation) this.setInterpolation(this.DefaultInterpolation);
            else throw new Error(i);
          return (console.warn("THREE.KeyframeTrack:", i), this);
        }
        return ((this.createInterpolant = t), this);
      }
      getInterpolation() {
        switch (this.createInterpolant) {
          case this.InterpolantFactoryMethodDiscrete:
            return yr;
          case this.InterpolantFactoryMethodLinear:
            return Sr;
          case this.InterpolantFactoryMethodSmooth:
            return ma;
        }
      }
      getValueSize() {
        return this.values.length / this.times.length;
      }
      shift(e) {
        if (e !== 0) {
          let t = this.times;
          for (let i = 0, s = t.length; i !== s; ++i) t[i] += e;
        }
        return this;
      }
      scale(e) {
        if (e !== 1) {
          let t = this.times;
          for (let i = 0, s = t.length; i !== s; ++i) t[i] *= e;
        }
        return this;
      }
      trim(e, t) {
        let i = this.times,
          s = i.length,
          r = 0,
          o = s - 1;
        for (; r !== s && i[r] < e;) ++r;
        for (; o !== -1 && i[o] > t;) --o;
        if ((++o, r !== 0 || o !== s)) {
          r >= o && ((o = Math.max(o, 1)), (r = o - 1));
          let a = this.getValueSize();
          ((this.times = i.slice(r, o)), (this.values = this.values.slice(r * a, o * a)));
        }
        return this;
      }
      validate() {
        let e = !0,
          t = this.getValueSize();
        t - Math.floor(t) !== 0 && (console.error("THREE.KeyframeTrack: Invalid value size in track.", this), (e = !1));
        let i = this.times,
          s = this.values,
          r = i.length;
        r === 0 && (console.error("THREE.KeyframeTrack: Track is empty.", this), (e = !1));
        let o = null;
        for (let a = 0; a !== r; a++) {
          let l = i[a];
          if (typeof l == "number" && isNaN(l)) {
            (console.error("THREE.KeyframeTrack: Time is not a valid number.", this, a, l), (e = !1));
            break;
          }
          if (o !== null && o > l) {
            (console.error("THREE.KeyframeTrack: Out of order keys.", this, a, l, o), (e = !1));
            break;
          }
          o = l;
        }
        if (s !== void 0 && xm(s))
          for (let a = 0, l = s.length; a !== l; ++a) {
            let c = s[a];
            if (isNaN(c)) {
              (console.error("THREE.KeyframeTrack: Value is not a valid number.", this, a, c), (e = !1));
              break;
            }
          }
        return e;
      }
      optimize() {
        let e = this.times.slice(),
          t = this.values.slice(),
          i = this.getValueSize(),
          s = this.getInterpolation() === ma,
          r = e.length - 1,
          o = 1;
        for (let a = 1; a < r; ++a) {
          let l = !1,
            c = e[a],
            h = e[a + 1];
          if (c !== h && (a !== 1 || c !== e[0]))
            if (s) l = !0;
            else {
              let d = a * i,
                u = d - i,
                p = d + i;
              for (let g = 0; g !== i; ++g) {
                let v = t[d + g];
                if (v !== t[u + g] || v !== t[p + g]) {
                  l = !0;
                  break;
                }
              }
            }
          if (l) {
            if (a !== o) {
              e[o] = e[a];
              let d = a * i,
                u = o * i;
              for (let p = 0; p !== i; ++p) t[u + p] = t[d + p];
            }
            ++o;
          }
        }
        if (r > 0) {
          e[o] = e[r];
          for (let a = r * i, l = o * i, c = 0; c !== i; ++c) t[l + c] = t[a + c];
          ++o;
        }
        return (
          o !== e.length
            ? ((this.times = e.slice(0, o)), (this.values = t.slice(0, o * i)))
            : ((this.times = e), (this.values = t)),
          this
        );
      }
      clone() {
        let e = this.times.slice(),
          t = this.values.slice(),
          i = this.constructor,
          s = new i(this.name, e, t);
        return ((s.createInterpolant = this.createInterpolant), s);
      }
    };
  Mn.prototype.TimeBufferType = Float32Array;
  Mn.prototype.ValueBufferType = Float32Array;
  Mn.prototype.DefaultInterpolation = Sr;
  var wi = class extends Mn {};
  wi.prototype.ValueTypeName = "bool";
  wi.prototype.ValueBufferType = Array;
  wi.prototype.DefaultInterpolation = yr;
  wi.prototype.InterpolantFactoryMethodLinear = void 0;
  wi.prototype.InterpolantFactoryMethodSmooth = void 0;
  var uo = class extends Mn {};
  uo.prototype.ValueTypeName = "color";
  var fo = class extends Mn {};
  fo.prototype.ValueTypeName = "number";
  var po = class extends fs {
      constructor(e, t, i, s) {
        super(e, t, i, s);
      }
      interpolate_(e, t, i, s) {
        let r = this.resultBuffer,
          o = this.sampleValues,
          a = this.valueSize,
          l = (i - t) / (s - t),
          c = e * a;
        for (let h = c + a; c !== h; c += 4) oi.slerpFlat(r, 0, o, c - a, o, c, l);
        return r;
      }
    },
    Os = class extends Mn {
      InterpolantFactoryMethodLinear(e) {
        return new po(this.times, this.values, this.getValueSize(), e);
      }
    };
  Os.prototype.ValueTypeName = "quaternion";
  Os.prototype.DefaultInterpolation = Sr;
  Os.prototype.InterpolantFactoryMethodSmooth = void 0;
  var Ui = class extends Mn {};
  Ui.prototype.ValueTypeName = "string";
  Ui.prototype.ValueBufferType = Array;
  Ui.prototype.DefaultInterpolation = yr;
  Ui.prototype.InterpolantFactoryMethodLinear = void 0;
  Ui.prototype.InterpolantFactoryMethodSmooth = void 0;
  var mo = class extends Mn {};
  mo.prototype.ValueTypeName = "vector";
  var go = class {
      constructor(e, t, i) {
        let s = this,
          r = !1,
          o = 0,
          a = 0,
          l,
          c = [];
        ((this.onStart = void 0),
          (this.onLoad = e),
          (this.onProgress = t),
          (this.onError = i),
          (this.itemStart = function (h) {
            (a++, r === !1 && s.onStart !== void 0 && s.onStart(h, o, a), (r = !0));
          }),
          (this.itemEnd = function (h) {
            (o++,
              s.onProgress !== void 0 && s.onProgress(h, o, a),
              o === a && ((r = !1), s.onLoad !== void 0 && s.onLoad()));
          }),
          (this.itemError = function (h) {
            s.onError !== void 0 && s.onError(h);
          }),
          (this.resolveURL = function (h) {
            return l ? l(h) : h;
          }),
          (this.setURLModifier = function (h) {
            return ((l = h), this);
          }),
          (this.addHandler = function (h, d) {
            return (c.push(h, d), this);
          }),
          (this.removeHandler = function (h) {
            let d = c.indexOf(h);
            return (d !== -1 && c.splice(d, 2), this);
          }),
          (this.getHandler = function (h) {
            for (let d = 0, u = c.length; d < u; d += 2) {
              let p = c[d],
                g = c[d + 1];
              if ((p.global && (p.lastIndex = 0), p.test(h))) return g;
            }
            return null;
          }));
      }
    },
    vm = new go(),
    xo = class {
      constructor(e) {
        ((this.manager = e !== void 0 ? e : vm),
          (this.crossOrigin = "anonymous"),
          (this.withCredentials = !1),
          (this.path = ""),
          (this.resourcePath = ""),
          (this.requestHeader = {}));
      }
      load() {}
      loadAsync(e, t) {
        let i = this;
        return new Promise(function (s, r) {
          i.load(e, s, t, r);
        });
      }
      parse() {}
      setCrossOrigin(e) {
        return ((this.crossOrigin = e), this);
      }
      setWithCredentials(e) {
        return ((this.withCredentials = e), this);
      }
      setPath(e) {
        return ((this.path = e), this);
      }
      setResourcePath(e) {
        return ((this.resourcePath = e), this);
      }
      setRequestHeader(e) {
        return ((this.requestHeader = e), this);
      }
    };
  xo.DEFAULT_MATERIAL_NAME = "__DEFAULT";
  var yo = "\\[\\]\\.:\\/",
    _m = new RegExp("[" + yo + "]", "g"),
    So = "[^" + yo + "]",
    bm = "[^" + yo.replace("\\.", "") + "]",
    Mm = /((?:WC+[\/:])*)/.source.replace("WC", So),
    ym = /(WCOD+)?/.source.replace("WCOD", bm),
    Sm = /(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC", So),
    Tm = /\.(WC+)(?:\[(.+)\])?/.source.replace("WC", So),
    Am = new RegExp("^" + Mm + ym + Sm + Tm + "$"),
    Em = ["material", "materials", "bones", "map"],
    vo = class {
      constructor(e, t, i) {
        let s = i || at.parseTrackName(t);
        ((this._targetGroup = e), (this._bindings = e.subscribe_(t, s)));
      }
      getValue(e, t) {
        this.bind();
        let i = this._targetGroup.nCachedObjects_,
          s = this._bindings[i];
        s !== void 0 && s.getValue(e, t);
      }
      setValue(e, t) {
        let i = this._bindings;
        for (let s = this._targetGroup.nCachedObjects_, r = i.length; s !== r; ++s) i[s].setValue(e, t);
      }
      bind() {
        let e = this._bindings;
        for (let t = this._targetGroup.nCachedObjects_, i = e.length; t !== i; ++t) e[t].bind();
      }
      unbind() {
        let e = this._bindings;
        for (let t = this._targetGroup.nCachedObjects_, i = e.length; t !== i; ++t) e[t].unbind();
      }
    },
    at = class n {
      constructor(e, t, i) {
        ((this.path = t),
          (this.parsedPath = i || n.parseTrackName(t)),
          (this.node = n.findNode(e, this.parsedPath.nodeName)),
          (this.rootNode = e),
          (this.getValue = this._getValue_unbound),
          (this.setValue = this._setValue_unbound));
      }
      static create(e, t, i) {
        return e && e.isAnimationObjectGroup ? new n.Composite(e, t, i) : new n(e, t, i);
      }
      static sanitizeNodeName(e) {
        return e.replace(/\s/g, "_").replace(_m, "");
      }
      static parseTrackName(e) {
        let t = Am.exec(e);
        if (t === null) throw new Error("PropertyBinding: Cannot parse trackName: " + e);
        let i = { nodeName: t[2], objectName: t[3], objectIndex: t[4], propertyName: t[5], propertyIndex: t[6] },
          s = i.nodeName && i.nodeName.lastIndexOf(".");
        if (s !== void 0 && s !== -1) {
          let r = i.nodeName.substring(s + 1);
          Em.indexOf(r) !== -1 && ((i.nodeName = i.nodeName.substring(0, s)), (i.objectName = r));
        }
        if (i.propertyName === null || i.propertyName.length === 0)
          throw new Error("PropertyBinding: can not parse propertyName from trackName: " + e);
        return i;
      }
      static findNode(e, t) {
        if (t === void 0 || t === "" || t === "." || t === -1 || t === e.name || t === e.uuid) return e;
        if (e.skeleton) {
          let i = e.skeleton.getBoneByName(t);
          if (i !== void 0) return i;
        }
        if (e.children) {
          let i = function (r) {
              for (let o = 0; o < r.length; o++) {
                let a = r[o];
                if (a.name === t || a.uuid === t) return a;
                let l = i(a.children);
                if (l) return l;
              }
              return null;
            },
            s = i(e.children);
          if (s) return s;
        }
        return null;
      }
      _getValue_unavailable() {}
      _setValue_unavailable() {}
      _getValue_direct(e, t) {
        e[t] = this.targetObject[this.propertyName];
      }
      _getValue_array(e, t) {
        let i = this.resolvedProperty;
        for (let s = 0, r = i.length; s !== r; ++s) e[t++] = i[s];
      }
      _getValue_arrayElement(e, t) {
        e[t] = this.resolvedProperty[this.propertyIndex];
      }
      _getValue_toArray(e, t) {
        this.resolvedProperty.toArray(e, t);
      }
      _setValue_direct(e, t) {
        this.targetObject[this.propertyName] = e[t];
      }
      _setValue_direct_setNeedsUpdate(e, t) {
        ((this.targetObject[this.propertyName] = e[t]), (this.targetObject.needsUpdate = !0));
      }
      _setValue_direct_setMatrixWorldNeedsUpdate(e, t) {
        ((this.targetObject[this.propertyName] = e[t]), (this.targetObject.matrixWorldNeedsUpdate = !0));
      }
      _setValue_array(e, t) {
        let i = this.resolvedProperty;
        for (let s = 0, r = i.length; s !== r; ++s) i[s] = e[t++];
      }
      _setValue_array_setNeedsUpdate(e, t) {
        let i = this.resolvedProperty;
        for (let s = 0, r = i.length; s !== r; ++s) i[s] = e[t++];
        this.targetObject.needsUpdate = !0;
      }
      _setValue_array_setMatrixWorldNeedsUpdate(e, t) {
        let i = this.resolvedProperty;
        for (let s = 0, r = i.length; s !== r; ++s) i[s] = e[t++];
        this.targetObject.matrixWorldNeedsUpdate = !0;
      }
      _setValue_arrayElement(e, t) {
        this.resolvedProperty[this.propertyIndex] = e[t];
      }
      _setValue_arrayElement_setNeedsUpdate(e, t) {
        ((this.resolvedProperty[this.propertyIndex] = e[t]), (this.targetObject.needsUpdate = !0));
      }
      _setValue_arrayElement_setMatrixWorldNeedsUpdate(e, t) {
        ((this.resolvedProperty[this.propertyIndex] = e[t]), (this.targetObject.matrixWorldNeedsUpdate = !0));
      }
      _setValue_fromArray(e, t) {
        this.resolvedProperty.fromArray(e, t);
      }
      _setValue_fromArray_setNeedsUpdate(e, t) {
        (this.resolvedProperty.fromArray(e, t), (this.targetObject.needsUpdate = !0));
      }
      _setValue_fromArray_setMatrixWorldNeedsUpdate(e, t) {
        (this.resolvedProperty.fromArray(e, t), (this.targetObject.matrixWorldNeedsUpdate = !0));
      }
      _getValue_unbound(e, t) {
        (this.bind(), this.getValue(e, t));
      }
      _setValue_unbound(e, t) {
        (this.bind(), this.setValue(e, t));
      }
      bind() {
        let e = this.node,
          t = this.parsedPath,
          i = t.objectName,
          s = t.propertyName,
          r = t.propertyIndex;
        if (
          (e || ((e = n.findNode(this.rootNode, t.nodeName)), (this.node = e)),
          (this.getValue = this._getValue_unavailable),
          (this.setValue = this._setValue_unavailable),
          !e)
        ) {
          console.warn("THREE.PropertyBinding: No target node found for track: " + this.path + ".");
          return;
        }
        if (i) {
          let c = t.objectIndex;
          switch (i) {
            case "materials":
              if (!e.material) {
                console.error(
                  "THREE.PropertyBinding: Can not bind to material as node does not have a material.",
                  this,
                );
                return;
              }
              if (!e.material.materials) {
                console.error(
                  "THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",
                  this,
                );
                return;
              }
              e = e.material.materials;
              break;
            case "bones":
              if (!e.skeleton) {
                console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.", this);
                return;
              }
              e = e.skeleton.bones;
              for (let h = 0; h < e.length; h++)
                if (e[h].name === c) {
                  c = h;
                  break;
                }
              break;
            case "map":
              if ("map" in e) {
                e = e.map;
                break;
              }
              if (!e.material) {
                console.error(
                  "THREE.PropertyBinding: Can not bind to material as node does not have a material.",
                  this,
                );
                return;
              }
              if (!e.material.map) {
                console.error(
                  "THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.",
                  this,
                );
                return;
              }
              e = e.material.map;
              break;
            default:
              if (e[i] === void 0) {
                console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.", this);
                return;
              }
              e = e[i];
          }
          if (c !== void 0) {
            if (e[c] === void 0) {
              console.error(
                "THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",
                this,
                e,
              );
              return;
            }
            e = e[c];
          }
        }
        let o = e[s];
        if (o === void 0) {
          let c = t.nodeName;
          console.error(
            "THREE.PropertyBinding: Trying to update property for track: " + c + "." + s + " but it wasn't found.",
            e,
          );
          return;
        }
        let a = this.Versioning.None;
        ((this.targetObject = e),
          e.needsUpdate !== void 0
            ? (a = this.Versioning.NeedsUpdate)
            : e.matrixWorldNeedsUpdate !== void 0 && (a = this.Versioning.MatrixWorldNeedsUpdate));
        let l = this.BindingType.Direct;
        if (r !== void 0) {
          if (s === "morphTargetInfluences") {
            if (!e.geometry) {
              console.error(
                "THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",
                this,
              );
              return;
            }
            if (!e.geometry.morphAttributes) {
              console.error(
                "THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",
                this,
              );
              return;
            }
            e.morphTargetDictionary[r] !== void 0 && (r = e.morphTargetDictionary[r]);
          }
          ((l = this.BindingType.ArrayElement), (this.resolvedProperty = o), (this.propertyIndex = r));
        } else
          o.fromArray !== void 0 && o.toArray !== void 0
            ? ((l = this.BindingType.HasFromToArray), (this.resolvedProperty = o))
            : Array.isArray(o)
              ? ((l = this.BindingType.EntireArray), (this.resolvedProperty = o))
              : (this.propertyName = s);
        ((this.getValue = this.GetterByBindingType[l]), (this.setValue = this.SetterByBindingTypeAndVersioning[l][a]));
      }
      unbind() {
        ((this.node = null), (this.getValue = this._getValue_unbound), (this.setValue = this._setValue_unbound));
      }
    };
  at.Composite = vo;
  at.prototype.BindingType = { Direct: 0, EntireArray: 1, ArrayElement: 2, HasFromToArray: 3 };
  at.prototype.Versioning = { None: 0, NeedsUpdate: 1, MatrixWorldNeedsUpdate: 2 };
  at.prototype.GetterByBindingType = [
    at.prototype._getValue_direct,
    at.prototype._getValue_array,
    at.prototype._getValue_arrayElement,
    at.prototype._getValue_toArray,
  ];
  at.prototype.SetterByBindingTypeAndVersioning = [
    [
      at.prototype._setValue_direct,
      at.prototype._setValue_direct_setNeedsUpdate,
      at.prototype._setValue_direct_setMatrixWorldNeedsUpdate,
    ],
    [
      at.prototype._setValue_array,
      at.prototype._setValue_array_setNeedsUpdate,
      at.prototype._setValue_array_setMatrixWorldNeedsUpdate,
    ],
    [
      at.prototype._setValue_arrayElement,
      at.prototype._setValue_arrayElement_setNeedsUpdate,
      at.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate,
    ],
    [
      at.prototype._setValue_fromArray,
      at.prototype._setValue_fromArray_setNeedsUpdate,
      at.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate,
    ],
  ];
  var xg = new Float32Array(1);
  typeof __THREE_DEVTOOLS__ < "u" &&
    __THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register", { detail: { revision: "160" } }));
  typeof window < "u" &&
    (window.__THREE__
      ? console.warn("WARNING: Multiple instances of Three.js being imported.")
      : (window.__THREE__ = "160"));
  var bt = Math.PI,
    nn = bt * 2,
    { sin: Oe, cos: Ye, abs: Ie, min: rt, max: pt, sqrt: Wc, pow: vg, floor: ut, hypot: sn, atan2: wm } = Math;
  function Un(n, e, t) {
    return pt(e, rt(n, t));
  }
  function Tt(n, e, t) {
    return n + (e - n) * t;
  }
  function li(n, e, t) {
    return n + Un(e - n, -t, t);
  }
  function gs(n) {
    return wm(Oe(n), Ye(n));
  }
  var To = 19870715;
  function xe(n = 0, e = 1) {
    return ((To = (1664525 * To + 1013904223) >>> 0), n + (e - n) * (To / 4294967296));
  }
  function kt(n) {
    return n[ut(xe() * n.length)];
  }
  function xs(n) {
    return typeof n == "number" ? [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255] : n;
  }
  function gt(n, e) {
    return xs(n).map((t) => t * e);
  }
  var Ao = (n, e) => [n[0] - e[0], n[1] - e[1], n[2] - e[2]],
    Eo = (n, e) => [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]];
  function Gr(n) {
    let e = sn(...n) || 1;
    return n.map((t) => t / e);
  }
  var kc = (n, e, t) => Gr(Eo(Ao(e, n), Ao(t, n)));
  function yn(n, e, t = 1) {
    return [n[0] + t * e[0], n[1] + t * e[1], n[2] + t * e[2]];
  }
  var ht = class {
    constructor() {
      ((this.p = []), (this.n = []), (this.col = []), (this.uv = []), (this.i = []), (this.yo = 0));
    }
    v(e, t, i, s, r = 0, o = 0) {
      return (
        this.p.push(e[0], e[1] + this.yo, e[2]),
        this.n.push(...s),
        this.col.push(...xs(t), i),
        this.uv.push(r, o),
        this.p.length / 3 - 1
      );
    }
    q(e, t, i, s, r, o = 0, a = [0, 0, 1, 1], l = null) {
      let c = l || kc(e, t, i),
        [h, d, u, p] = a,
        g = this.v(e, r, o, c, h, d);
      (this.v(t, r, o, c, u, d),
        this.v(i, r, o, c, u, p),
        this.v(s, r, o, c, h, p),
        this.i.push(g, g + 1, g + 2, g, g + 2, g + 3));
    }
    tri(e, t, i, s, r = 0) {
      let o = kc(e, t, i),
        a = this.v(e, s, r, o);
      (this.v(t, s, r, o), this.v(i, s, r, o), this.i.push(a, a + 1, a + 2));
    }
    box(e, t, i, s, r, o, a, l = 0, c = !1) {
      let h = e - s / 2,
        d = e + s / 2,
        u = t - r / 2,
        p = t + r / 2,
        g = i - o / 2,
        v = i + o / 2;
      (this.q([h, u, v], [d, u, v], [d, p, v], [h, p, v], a, l),
        this.q([d, u, g], [h, u, g], [h, p, g], [d, p, g], a, l),
        this.q([d, u, v], [d, u, g], [d, p, g], [d, p, v], a, l),
        this.q([h, u, g], [h, u, v], [h, p, v], [h, p, g], a, l),
        this.q([h, p, v], [d, p, v], [d, p, g], [h, p, g], a, l),
        c || this.q([h, u, g], [d, u, g], [d, u, v], [h, u, v], a, l));
    }
    rod(e, t, i, s, r, o = 0, a = 7, l = !1) {
      let c = Gr(Ao(t, e)),
        h = Gr(Eo(c, Ie(c[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])),
        d = Eo(c, h),
        u,
        p,
        g;
      for (let v = 0; v <= a; v++) {
        let m = (nn * v) / a,
          f = yn(
            h.map((M) => M * Ye(m)),
            d,
            Oe(m),
          ),
          y = yn(e, f, i),
          x = yn(t, f, s),
          _ = this.v(y, r, o, f, v / a, 0);
        (this.v(x, r, o, f, v / a, 1),
          v && (this.i.push(u, _, _ + 1, u, _ + 1, u + 1), l && (this.tri(e, y, p, r, o), this.tri(t, g, x, r, o))),
          (u = _),
          (p = y),
          (g = x));
      }
    }
    oval(e, t, i, s, r, o, a, l = 0, c = 10, h = 7) {
      let d = this.p.length / 3;
      for (let u = 0; u <= h; u++)
        for (let p = 0; p <= c; p++) {
          let g = (bt * u) / h,
            v = (p * nn) / c,
            m = Oe(g) * Ye(v),
            f = Ye(g),
            y = Oe(g) * Oe(v),
            x = this.v([e + m * s, t + f * r, i + y * o], a, l, Gr([m / s, f / r, y / o]), p / c, u / h);
          u && p && this.i.push(x - c - 2, x - c - 1, x, x - c - 2, x, x - 1);
        }
    }
    mesh(e) {
      let t = new tn();
      for (let [i, s, r] of [
        ["position", this.p, 3],
        ["normal", this.n, 3],
        ["tint", this.col, 4],
        ["uv", this.uv, 2],
      ])
        t.setAttribute(i, new Ft(s, r));
      return (t.setIndex(this.i), t.computeBoundingSphere(), new lt(t, e));
    }
  };
  function cortexGrass() {
    let c = Wn(512, 512),
      seed = 813;
    const r = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    c.fillStyle = "#505337";
    c.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 24000; k++) {
      let x = r() * 512,
        y = r() * 512,
        a = r() * 6.283,
        l = 3 + r() * 19,
        w = 0.6 + r() * 2.1,
        g = 65 + Math.floor(r() * 75),
        rr = 32 + Math.floor(r() * 48),
        b = 19 + Math.floor(r() * 33);
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.fillStyle = "rgb(" + rr + "," + g + "," + b + ")";
      c.beginPath();
      c.moveTo(-w, 0);
      c.quadraticCurveTo(-w, -l * 0.6, w * 0.8, -l);
      c.quadraticCurveTo(w, -l * 0.4, w, 0);
      c.fill();
      c.restore();
    }
    return Xn(c, true);
  }
  function Wn(n, e) {
    let t = document.createElement("canvas");
    return ((t.width = n), (t.height = e), t.getContext("2d"));
  }
  function Xn(n, e = !1) {
    let t = new Or(n.canvas);
    return (e && (t.wrapS = t.wrapT = Ti), (t.anisotropy = 2), t);
  }
/*@include world/terrain.js*/
/*@include world/bridges.js*/
/*@include world/vegetation.js*/
  var Um = [
      "Sundaze",
      "MARINA",
      "Paloma",
      "PACIFIC",
      "Coco Club",
      "BAYSIDE",
      "Riviera",
      "OASIS",
      "Azura",
      "HOTEL 77",
      "Sunset",
      "ALTURA",
      "HAVANA",
      "Mistral",
      "AQUA",
      "Pacifico",
      "CORTEX",
      "NOVA",
      "Bahia",
      "ROYALE",
      "LAGUNA",
      "VISTA",
      "Solana",
      "LOOP",
    ],
    Ws = [6160127, 16729993, 16760689, 7402479, 16736193, 14794495, 16744840, 8382463],
    Pm =
      cortexTerrainGLSL +
      `
attribute vec4 tint;
varying vec4 C;
varying vec3 W,N;
varying vec2 t;
varying float G;
void main(){
 C=tint; t=uv; W=(modelMatrix*vec4(position,1.)).xyz;
 N=mat3(modelMatrix)*normal;
 G=W.x>=-22.&&W.x<=487.&&abs(W.z)<=503.?0.:tBilinear(W.xz);
 gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
}`,
    wo = `
uniform float night,clock;
uniform sampler2D grain,groundColor;
uniform sampler2D relief;
float materialField(vec2 p,vec2 offset){
 vec2 q=offset+vec2(.0029296875)+fract(p)*.494140625;
 #if __VERSION__ >= 300
  return textureGrad(relief,q,dFdx(p)*.494140625,dFdy(p)*.494140625).r;
 #else
  return texture2D(relief,q).r;
 #endif
}
vec3 weatherNormal(vec3 p,vec3 n,float h,float strength){
 vec3 dx=dFdx(p),dy=dFdy(p);
 vec3 u=cross(dy,n),v=cross(n,dx);
 float det=dot(dx,u);
 vec3 slope=(dFdx(h)*u+dFdy(h)*v)*sign(det)/max(abs(det),.000001);
 return normalize(n-strength*slope/(1.+strength*length(slope)*1.5));
}

vec3 spill(vec2 p){
 return texture2D(groundColor,(p+vec2(23.,512.))/vec2(512.,1024.)).rgb-vec3(.333);
}
const vec3 sunD=vec3(-.53,.72,-.448);
float sat(float v){return clamp(v,0.,1.);}
float hash(vec2 p){return texture2D(grain,p).r;}
float fbm(vec2 p){
 return .53*hash(p)+.25*hash(p*2.17)+.132*hash(p*4.2)+.066*hash(p*8.8)+.032*hash(p*16.7);
}
vec3 haze(vec3 dir){
 float a=pow(sat(dot(dir,sunD)),5.);
 return mix(mix(vec3(.68,.79,.88),vec3(.92,.89,.78),a),vec3(.24,.216,.45)+a*vec3(.25,.08,.12),night);
}
vec3 skyColor(vec3 d){
 float y=max(d.y,.0),s=length(d-sunD),k=sat(dot(d,sunD));
 vec3 top=mix(vec3(.16,.43,.72),vec3(.026,.033,.135),night);
 vec3 mid=mix(vec3(.43,.68,.88),vec3(.135,.075,.282),night);
 vec3 c=mix(mix(haze(d),mid,smoothstep(.015,.325,y)),top,smoothstep(.17,.82,y));
 c+=vec3(.25,.143,.14)*exp(-3.15*s)*(1.-night);
 c+=vec3(.17,.032,.058)*pow(k,3.)*(1.-night);
 return c;
}
`,
    Rm =
      wo +
      cortexFogGLSL +
      `
varying vec4 C;
varying vec3 W,N;
varying vec2 t;
varying float G;
uniform sampler2D windows,labels,stores;
uniform vec3 paint;
uniform float braking;
uniform samplerCube shell;
void main(){
 float m=C.w;
 vec3 dir=W-cameraPosition;float dist=length(dir);dir/=dist;
 vec3 n=normalize(N); if(dot(n,dir)>0.)n=-n;
 vec3 c=C.rgb;
 float sunlight=max(dot(n,sunD),0.);
 float amb=.64+.17*n.y;
 vec3 lighting=vec3(.87,.92,1.)*amb+vec3(.55,.49,.36)*sunlight;
 lighting=mix(lighting,lighting*vec3(.42,.455,.7),night);
 if(m<.5){
  c*=lighting;
  c+=vec3(.015,.016,.014);
  float detail=texture2D(grain,W.xz*.19+W.y*.11).r; float micro=texture2D(grain,W.xz*2.7+W.y*1.9).r; c*=1.+((detail-.5)*.16+(micro-.5)*.19)*(1.-smoothstep(12.,85.,dist));
  float gy=W.y-G;
  c*=.81+.19*smoothstep(0.,2.5,gy);
  if(gy<5.)c+=spill(W.xz)*(.66+.31*night)*(1.-smoothstep(.16,4.98,gy));
 }else if(m<1.5){c*=1.25;}
 else if(m<2.5){
   vec4 w=texture2D(windows,t);
   float light=w.a;
   vec3 glass=(c*(.48+.22*n.x)+.17*skyColor(reflect(dir,n)))*(1.-night*.56);
   c=w.rgb*(.83+.28*night)+glass*(1.-light);
   c*=.72+.28*smoothstep(0.,24.,W.y-G);
 }else if(m<3.5){
  vec4 s=texture2D(labels,t);
  if(s.a<.04)discard;
  c*=s.rgb*(.28+1.65*s.a);
 }else if(m<6.6){
  vec3 r=reflect(dir,n);
  float f=pow(1.-sat(dot(-dir,n)),3.);
  vec3 env=textureCube(shell,r).rgb;
  float rim=pow(max(0.,dot(r,sunD)),36.);
  float gloss=pow(max(0.,dot(r,sunD)),290.);
  if(m<4.6){
    vec3 base=m<4.12?paint:c;
    float band=smoothstep(-.3,.19,r.y);
    c=base*(.26+band*.335+.183*sunlight+.126*n.y)*(1.-.35*night);
    c*=1.-.5*f;
    c+=env*(.065+.23*band+.36*f)+vec3(.24,.22,.33)*f;
    c+=vec3(.09,.03,.13)*pow(1.-abs(n.y),5.);
  }else if(m<5.6){c=vec3(.02,.035,.075)+env*(.35+.45*f);}
  else c=(.11+.92*env)*C.rgb;
  c+=vec3(1.,.65,.49)*(gloss*1.15+rim*.38)*(1.-night);
 }else if(m<7.6){c*=1.37+.8*braking;}
 else if(m<8.6){
  vec4 v=texture2D(stores,t);
  c=mix(v.rgb,v.rgb*c,.42)*(.88+night*.2);
 }else if(m<9.6){
  c*=lighting*(.63+.57*t.y);
  c+=vec3(.162,.083,.026)*sunlight*(.45+t.y*.55)*(1.-night);
 }else if(m>12.5){
  c*=lighting;
 }else if(m>11.5){
  vec4 foliage=texture2D(cortexLeaves,t);
  if(foliage.a<.39)discard;
  c=foliage.rgb*lighting*(.67+.22*sunlight)*(.65+.74*C.rgb);
  c+=vec3(.17,.19,.053)*max(0.,dot(-n,sunD))*(1.-night);
 }else{
  bool palm=m>10.16;
  vec2 uv=vec2(t.x,W.y*(palm?.52:.38));
  float fibres=materialField(uv,palm?vec2(.5,0.):vec2(.0));
  float details=materialField(vec2(uv.x*2.,W.y*1.41)+.23,vec2(0.));
  float patina=texture2D(grain,W.xz*.0023+W.y*.0045).r;
  float height=fibres*.88+details*.12;
  vec3 woodNormal=weatherNormal(W,n,height,.065);
  float direct=max(0.,dot(woodNormal,sunD));
  vec3 wood=mix(vec3(.19,.127,.085),palm?vec3(.738,.638,.502):vec3(.65,.536,.40),smoothstep(.15,.916,height));
  wood*=.88+.2*patina+.56*(details-.42);
  vec3 light=vec3(.50,.537,.619)+vec3(.74,.655,.497)*direct;
  c=wood*light*(.58+.76*C.rgb)*mix(vec3(1.),vec3(.39,.42,.61),night);
  c*=.58+.42*smoothstep(.0,1.62,W.y-G);
 }
 float a=aerial(cameraPosition,W,night);
 vec3 fog=mix(haze(dir),skyColor(dir),.6);
 c=mix(c,fog,a);
 gl_FragColor=vec4(c,1.);
}`,
    Cm =
      wo +
      `
varying vec3 world;
void main(){
 vec3 d=normalize(world);float s=length(d-sunD);
 float y=d.y;
 vec3 c=skyColor(d);
 vec2 uv=d.xz/(max(y,.0)+.058)*.0056;
 uv.x+=clock*.000025;
 float f=fbm(uv+vec2(.1,.13))*.84+.16*fbm(uv*2.5);
 float a=smoothstep(.44,.635,f)*smoothstep(.005,.2,y);
 vec3 edge=mix(vec3(.96,.97,1.),vec3(.83,.89,.95),smoothstep(.14,.47,y));
 vec3 cloud=mix(edge,vec3(.56,.65,.73),smoothstep(.45,.735,f));
 c=mix(c,cloud*(1.-night*.77),a*.94);
 c+=vec3(1.,.62,.245)*exp(-s*6.6)*.43*(1.-night*.93);
 c+=vec3(.8,.68,.285)*exp(-s*18.)*.64*(1.-night);
 c=mix(c,vec3(1.7,1.6,1.18), (1.-smoothstep(.035,.037,s))*(1.-night));
 c+=vec3(.22,.113,.045)*pow(max(0.,1.-abs(d.y-sunD.y)),75.)*exp(-s*3.7)*(1.-night);
 float moon=length(d-vec3(-.41,.317,-.855));
 c+=night*(.16*exp(-moon*8.)+1.-smoothstep(.024,.026,moon))*vec3(.875,.92,1.);
 c+=night*smoothstep(.993,1.,hash(d.xz/(.18+max(0.,d.y))*.9))*smoothstep(.1,.4,y)*.97;
 gl_FragColor=vec4(c,1.);
}`,
    Xc =
      wo +
      cortexFogGLSL +
      `
uniform sampler2D mirror;
uniform vec2 screen;
varying vec3 p;
uniform vec3 car;
uniform float braking;
uniform sampler2D island;
uniform sampler2D cortexGrassTex,canopy;uniform vec2 canopyPos;
uniform float carY;
varying vec3 track;varying vec2 approach;
float line(float x,float t,float aa){return 1.-smoothstep(t-aa,t+aa,abs(x));}
void main(){
 vec3 ray=p-cameraPosition;float d=length(ray);ray/=d;
 vec2 uv=gl_FragCoord.xy/screen;
 uv.y=1.-uv.y;
 vec2 pos=p.xz;
 float aa=min(.16,max(.006,fwidth(pos.x)*.4+fwidth(pos.y)*.16));
 float dd=max(0.,dot(ray,normalize(vec3(sunD.x,-sunD.y,sunD.z))));
 float star=pow(dd,36.)*(1.-night);
 vec3 c;
 bool strip=track.z>0.;
 bool core=(pos.x>=-22. && pos.x<=487. && abs(pos.y)<=503.);
 vec4 bio=texture2D(island,(pos*.1+vec2(994.,758.))/vec2(1202.,1536.));
 bool earth=(!core && !strip);
 if(earth && bio.r<.5){
   vec2 q=pos*vec2(.006,.021);q.y+=clock*.004;
   float r=fbm(q)+.24*hash(q*.4+vec2(clock*.006,0.));
   vec2 su=clamp(uv+vec2(.012*(r-.5),.22*(r-.60)),.002,.998);
   vec3 sky=texture2D(mirror,su).rgb;
   c=mix(vec3(.039,.171,.283),sky,.49);
   c+=vec3(.05,.27,.218)*bio.r*1.45;
   c+=vec3(.53,.68,.64)*smoothstep(.38,.53,bio.r+.066*sin(3.*clock+r*28.));
   c+=vec3(1.,.56,.20)*smoothstep(.56,.82,r)*pow(dd,180.)*2.1*(1.-night);
 }else if(earth){
  // land the terrain does not cover: wet sand at the waterline
  float g1=texture2D(grain,pos*.052).r;
  c=vec3(.50,.45,.35)*(.86+.28*g1)*mix(vec3(1.),vec3(.27,.32,.53),night);
 }else{
  float grain1=texture2D(grain,pos*.089).g;
  vec2 u=pos*.006;
  vec3 ar=texture2D(grain,u).rgb;
  float wet=fbm(pos*.00093);
  float puddle=smoothstep(.48,.68,wet+.08*ar.x);
  vec2 r=(ar.rg-.5)*vec2(.013,.095);
  r+=.78*(texture2D(grain,pos*.024).rg-.5)*vec2(.018,.155);
  r*=mix(1.,.25,puddle)*clamp(.15+22./d,.12,1.);
  vec2 w=clamp(uv+r,.002,.998);
  vec3 ref=texture2D(mirror,w).rgb;
  float sm=.004+.012*(1.-puddle);
  ref=.49*ref+.255*(texture2D(mirror,w+vec2(.001,sm)).rgb+texture2D(mirror,w-vec2(.001,sm)).rgb);
  vec3 asphalt=vec3(.254,.264,.269)*(.78+.29*ar.b+.16*wet)*(1.-.52*night);
  float factor=clamp(.08+.19*puddle+.09*pow(1.+ray.y,4.)+.04*ar.x,.10,.48)*(1.-smoothstep(3.,25.,abs(p.y)));
  c=asphalt+ref*ref*factor*.12+ref*.025;
  c+=vec3(.21,.115,.056)*star*pow(ar.x,2.);
  vec2 st=abs(mod(pos+vec2(58.,60.),vec2(116.,120.))-vec2(58.,60.));
  bool vertical=st.x<=st.y;
  float x=vertical?st.x:st.y;float z=vertical?st.y:st.x;
  float seg=vertical?pos.y:pos.x;
  float ls=line(x-4.55,.081,aa)*step(4.3,mod(seg,8.))+line(x-9.12,.102,aa);
  float yl=line(x-.137,.05,aa);
  float crosswalk=line(z-11.22,1.42,aa)*line(mod(x,1.37)-.69,.395,aa)*step(x,8.95);
  float stop=line(z-13.5,.17,aa)*step(x,9.);
  float onRoad=smoothstep(13.46,13.9,z);
  float white=clamp(ls*onRoad+crosswalk+stop,0.,1.);
  if(strip&&(!core||z>13.75)){
    float u=abs(track.x);
    float lane=track.z<1.5?9.14:6.17;
    white=line(u-lane,.105,aa);
    if(track.z<1.5){
     float phase=mod(track.y,7.6);
     float visibleDash=min(phase-3.78,approach.x)+min(7.6-phase,approach.y);
     white+=line(u-4.55,.09,aa)*smoothstep(3.78-aa,3.78+aa,phase)*step(1.68,visibleDash);
    }
    yl=line(u-.13,.055,aa);onRoad=1.;
    float space=min(approach.x,approach.y);
    float flowing=step(0.,space);
    yl*=flowing;
    white*=flowing;
    if(track.z>1.5&&track.z<2.5){
     float stopAt=track.x>0.?approach.y:approach.x;
     white=max(white,line(stopAt-.58,.168,aa)*step(.29,u)*step(u,lane-.22));
    }
    if(track.z>3.5){
     // gravel track
     float gv=texture2D(grain,pos*.31).r*.6+texture2D(grain,pos*1.3).g*.4;
     c=mix(vec3(.43,.37,.29),vec3(.58,.51,.40),gv)*(1.-.5*night);
     c*=.9+.2*smoothstep(1.2,2.4,abs(abs(track.x)-1.6));
     white=0.;yl=0.;onRoad=0.;
    }else if(track.z>2.5){
     c=mix(c,vec3(.29,.29,.28),.51);
     white=line(u-16.4,.27,aa)+line(u,.47,aa)*step(10.,mod(track.y,24.));
     white+=line(u-11.3,1.22,aa)*step(43.,mod(track.y,64.));
     yl=0.;
    }
   }
  float wear=(.875+.154*ar.b-.128*grain1)*(1.-smoothstep(45.,145.,d));
  c=mix(c,vec3(.83,.777,.759)*(1.-night*.35)+ref*.15,white*wear*.77);
  c=mix(c,vec3(1.,.648,.24)+ref*.15,onRoad*yl*wear*.86);
  float aggregate=materialField(pos*.126,vec2(.5,.5));
  float fine=materialField(vec2(pos.x-pos.y,pos.x+pos.y)*.237,vec2(.5,.5));
  float rough=(aggregate-.535)*.16+(fine-.535)*.12;
  c+=rough*(1.-smoothstep(17.,88.,d))+(grain1-.5)*.035+(ar.r-.5)*.026;
  c*=1.-.26*(1.-smoothstep(.08,.32,aggregate))*(1.-smoothstep(14.,60.,d));
  if(core)c+=spill(pos)*(.29+.25*night);
  vec2 o=pos-car.xy; vec2 local=vec2(dot(o,vec2(cos(car.z),sin(car.z))),dot(o,vec2(sin(car.z),-cos(car.z))));
  vec2 a=vec2(abs(local.x)-.71,local.y);
  float forward=smoothstep(1.8,2.3,a.y);
  float spot=exp(-abs(a.x)*(.9-.35*smoothstep(1.,10.,a.y))-.158*abs(a.y-3.))*forward;
  c+=vec3(.25,.236,.217)*spot*(1.+night*.54);
  c+=vec3(.89,.006,.036)*exp(-abs(a.x)*4.-1.17*abs(a.y+2.45))*(.265+braking*.75);
  c*=1.-.74*exp(-pow(abs(local.x)*.97,4.)-pow(abs(local.y)*.48,4.))*step(abs(p.y-carY),2.5);
 }
 c=mix(c,mix(haze(ray),skyColor(ray),.6),aerial(cameraPosition,p,night));
 gl_FragColor=vec4(max(c,vec3(0.)),1.);
}`;
  function Lm() {
    let n = new Uint8Array(262144);
    for (let t = 0; t < n.length; t++) n[t] = xe(0, 256);
    let e = new ds(n, 256, 256);
    return (
      (e.wrapS = e.wrapT = Ti),
      (e.magFilter = Lt),
      (e.minFilter = ri),
      (e.generateMipmaps = !0),
      (e.needsUpdate = !0),
      e
    );
  }
  function Dm() {
    let n = Wn(512, 512);
    ((n.fillStyle = "rgba(15,12,28,.28)"), n.fillRect(0, 0, 512, 512));
    for (let e = 0; e < 16; e++)
      for (let t = 0; t < 16; t++) {
        let i = e * 32,
          s = t * 32,
          r = xe() < 0.305;
        ((n.fillStyle = r
          ? kt(["#ffbf82", "#fff0c6", "#f8caac", "#eea6a4", "#a6d4e9", "#7c9bda"])
          : "rgba(21,19,49,.53)"),
          (n.globalAlpha = r ? xe(0.49, 1) : 0.77),
          n.fillRect(i + 2, s + 3, 28, 23),
          (n.globalAlpha = 1),
          (n.fillStyle = "rgba(26,23,53,.5)"),
          n.fillRect(i + 15, s + 3, 1.4, 23),
          xe() < 0.73 && n.fillRect(i + 2, s + 3, 28, xe(2, 15)),
          r && xe() < 0.51 && n.fillRect(i + 3, s + 12, xe(4, 14), 14),
          (n.fillStyle = "rgba(17,22,52,.32)"),
          n.fillRect(i, s + 29, 32, 2));
      }
    return Xn(n, !0);
  }
  function Im() {
    let n = Wn(1024, 256),
      e = n.createLinearGradient(0, 0, 0, 256);
    (e.addColorStop(0, "#73405d"),
      e.addColorStop(0.25, "#ffd796"),
      e.addColorStop(0.95, "#6f4b64"),
      e.addColorStop(1, "#170d27"),
      (n.fillStyle = e),
      n.fillRect(0, 0, 1024, 256));
    for (let t = 0; t < 60; t++)
      ((n.fillStyle = kt(["#211c37", "#5e3144", "#4e2946", "#fed682", "#eb9471"])),
        (n.globalAlpha = xe(0.38, 0.9)),
        n.fillRect(xe(1024, 0), xe(80, 210), xe(12, 80), 160));
    n.globalAlpha = 1;
    for (let t = 0; t < 8; t++)
      ((n.fillStyle = "#271b37"),
        n.fillRect(t * 128, 0, 10, 256),
        (n.fillStyle = "#fff5cf"),
        n.fillRect(t * 128 + 36, 26, 64, 5),
        (n.fillStyle = "rgba(65,32,59,.6)"),
        n.fillRect(t * 128 + 12, 0, 22, 256));
    return ((n.fillStyle = "#2d233e"), n.fillRect(0, 58, 1024, 6), n.fillRect(0, 218, 1024, 16), Xn(n, !0));
  }
  function Pi(n) {
    let e = (n % 4) * 0.25,
      t = 1 - (Math.floor(n / 4) + 1) * 0.125;
    return [e + 6e-4, t + 5e-4, e + 0.2494, t + 0.1245];
  }
  function Bm() {
    let n = Wn(2048, 1024);
    return (
      [...Um, "SUNSET", "B A Y", "C O R T E X", "S B   \u2022   0 1", "P", "24H", "MOTEL", "BAR"].forEach((e, t) => {
        let i = e.toUpperCase() != e,
          s = (t % 4) * 512 + 256,
          r = Math.floor(t / 4) * 128 + 64;
        ((n.font = i ? "96px signature" : "800 79px text"),
          (n.fillStyle = "white"),
          (n.textAlign = "center"),
          (n.textBaseline = "middle"),
          (n.shadowBlur = 13),
          (n.shadowColor = "white"),
          n.fillText(e, s, r + 4, 474),
          (n.shadowBlur = 0),
          n.fillText(e, s, r + 4, 474));
      }),
      Xn(n)
    );
  } // Each tile encodes a scalar microrelief field, with a wrapped border for trilinear filtering.
  let cortexReliefSource = null;
  async function cortexReadRelief() {
    try {
      let bitmap = new Image();
      bitmap.src = "data:image/jpeg;base64,@asset64:textures/relief-atlas.jpg";
      await bitmap.decode();
      cortexReliefSource = bitmap;
    } catch (err) {
      console.warn("Malzeme belleği", err);
    }
  }
  function cortexRelief(renderer) {
    const cap = renderer.capabilities,
      bitmap = cortexReliefSource;
    let side = cap.maxTextureSize >= 4096 && (!navigator.deviceMemory || navigator.deviceMemory >= 3) ? 4096 : 2048;
    let ret;
    for (; bitmap && side >= 1024; side >>= 1) {
      try {
        let canvas = document.createElement("canvas");
        canvas.width = side;
        canvas.height = 128;
        let ctx = canvas.getContext("2d", { willReadFrequently: true }),
          pixels = new Uint8Array(side * side);
        for (let y = 0; y < side; y += 128) {
          let f = 4096 / side;
          ctx.drawImage(bitmap, 0, y * f, 4096, 128 * f, 0, 0, side, 128);
          let rgba = ctx.getImageData(0, 0, side, 128).data;
          for (let k = 0; k < 128 * side; k++) pixels[y * side + k] = rgba[k * 4];
        }
        canvas.width = 1;
        canvas.height = 1;
        ret = new ds(pixels, side, side, cap.isWebGL2 ? 1028 : 1024);
        break;
      } catch (error) {
        console.warn("Doku boyutu azaltıldı", side);
      }
    }
    cortexReliefSource = null;
    if (!ret) ret = new ds(new Uint8Array([135, 135, 135, 255]), 1, 1);
    ret.generateMipmaps = true;
    ret.minFilter = ri;
    ret.magFilter = Lt;
    ret.anisotropy = Math.min(4, cap.getMaxAnisotropy());
    ret.needsUpdate = true;
    return ret;
  }
  function Gc(n) {
    let e = new Vs({
        canvas: n,
        antialias: !1,
        alpha: !1,
        powerPreference: "high-performance",
        preserveDrawingBuffer: !1,
      }),
      t = new zs(),
      i = new Dt(53, 1, 0.15, 12000),
      s = new Dt(),
      r = new en(512, 256, { depthBuffer: !0 }),
      o = new Ns(128, { generateMipmaps: !0, minFilter: ri }),
      a = new Fs(0.25, 870, o),
      l = {
        groundColor: { value: null },
        island: { value: null },
        cortexDetail: { value: 1 },
        night: { value: 0 },
        clock: { value: 0 },
        car: { value: new z() },
        paint: { value: new z() },
        braking: { value: 0 },
        grain: { value: Lm() },
        relief: { value: cortexRelief(e) },
        cortexGrassTex: { value: cortexGrass() },
        windows: { value: Dm() },
        labels: { value: Bm() },
        stores: { value: Im() },
        screen: { value: new Qe() },
        mirror: { value: r.texture },
        shell: { value: o.texture },
      },
      c = (Y, R, I = {}) => new Ot({ vertexShader: Y, fragmentShader: R, uniforms: l, side: Qt, ...I }),
      h = c(Pm, Rm),
      d = new lt(
        new Ei(2, 2, 2),
        c(
          "varying vec3 world;void main(){world=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}",
          Cm,
          { side: It, depthWrite: !1 },
        ),
      );
    ((d.renderOrder = -2), (d.frustumCulled = !1), t.add(d));
    let u = new lt(
      new kn(30000, 30000, 8, 8),
      c(
        "varying vec3 p,track;varying vec2 approach;void main(){approach=vec2(60.);track=vec3(0.);p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}",
        Xc,
      ),
    );
    ((u.rotation.x = -bt / 2), (u.renderOrder = -1), (u.material.depthWrite = !1));
    let p = new xt();
    (p.add(u), t.add(p));
    let g = c(
        `attribute vec3 lane;attribute vec2 clearance;varying vec3 p,track;varying vec2 approach;
    void main(){p=position;track=lane;approach=clearance;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        Xc,
        { polygonOffset: !0, polygonOffsetFactor: -1, polygonOffsetUnits: -1 },
      ),
      v = new zs(),
      m = new Hs(-1, 1, 1, -1, 0, 1),
      f = new en(1, 1, { samples: 0 }),
      y = new en(1, 1, { depthBuffer: !1 }),
      x = y.clone(),
      _ = c(
        "varying vec2 v;void main(){v=uv;gl_Position=vec4(position,1.);}",
        `
 varying vec2 v;
 uniform vec2 screen;
 uniform sampler2D frame,blur,bloom;
 uniform int pass;
 void main(){
  vec2 px=1./screen;
  if(pass==0){
   vec3 b=vec3(0.);
   for(int i=-2;i<=2;i++){
    vec3 c=texture2D(frame,v+px*vec2(float(i)*2.25,0.)).rgb;
    b+=max(c-.57,0.)*.2;
   }
   gl_FragColor=vec4(b,1.);
  }else if(pass==1){
   vec3 b=vec3(0.);
   for(int i=-3;i<=3;i++)b+=texture2D(bloom,v+px*vec2(0.,float(i)*3.25)).rgb*(4.-abs(float(i)))*.0625;
   gl_FragColor=vec4(b,1.);
  }else{
   vec3 c=texture2D(frame,v).rgb;
   vec3 b=texture2D(blur,v).rgb;
   c+=b*.16;
   c=1.067*c-.023;
   c*=1.-.16*dot(v-.5,v-.5);
   gl_FragColor=vec4(c,1.);
  }
 }`,
        { depthTest: !1, depthWrite: !1 },
      );
    (Object.assign(l, {
      frame: { value: f.texture },
      pass: { value: 0 },
      bloom: { value: y.texture },
      blur: { value: x.texture },
    }),
      v.add(new lt(new kn(2, 2), _)));
    let M,
      E,
      S = 1,
      L = 1;
    function b(Y = S) {
      S = Y;
      l.cortexDetail.value = Y < 0.65 ? 0.57 : Y < 0.8 ? 0.76 : 1;
      let R = innerWidth / innerHeight,
        I = Math.min(
          devicePixelRatio,
          Math.sqrt(((Y > 1.1 ? 192e4 : 149e4) * Y * Y) / (innerWidth * innerHeight)),
          Y > 1.1 ? 2.6 : 1.75,
        );
      ((M = Math.max(2, Math.round(innerWidth * I))),
        (E = Math.max(2, Math.round(innerHeight * I))),
        (L = E),
        (i.aspect = R),
        i.updateProjectionMatrix(),
        e.setSize(M, E, !1),
        l.screen.value.set(M, E));
      let F = Y > 0.92 ? Math.min(4, e.capabilities.maxSamples) : 0;
      (f.samples !== F && (f.dispose(), (f.samples = F)),
        f.setSize(M, E),
        r.setSize(Math.round(M * 0.56), Math.round(E * 0.55)),
        y.setSize(Math.ceil(M / 4), Math.ceil(E / 4)),
        x.setSize(y.width, y.height));
    }
    (b(), addEventListener("resize", () => b()));
    function A(Y) {
      ((p.visible = !1),
        cortexMirrorPass(!0),
        a.position.copy(Y),
        (a.position.y = Y.y + 1.05),
        (l.shell.value = null),
        a.update(e, t),
        cortexMirrorPass(!1),
        (l.shell.value = o.texture),
        (p.visible = !0));
    }
    let P = new z();
    function H(Y, R, I, F, Z) {
      ((l.clock.value = Y),
        (l.night.value = F),
        l.car.value.set(R.x, R.z, R.h),
        l.paint.value.fromArray(xs(Z)),
        (l.braking.value = I),
        u.position.set(Math.round(i.position.x / 100) * 100, 0, Math.round(i.position.z / 100) * 100),
        i.updateMatrixWorld(),
        s.copy(i),
        (s.position.y = -i.position.y),
        i.getWorldDirection(P),
        (P.y *= -1),
        s.lookAt(P.add(s.position)),
        (p.visible = !1),
        cortexMirrorPass(!0),
        e.setRenderTarget(r),
        e.render(t, s),
        cortexMirrorPass(!1),
        (p.visible = !0),
        e.setRenderTarget(f),
        e.render(t, i),
        (l.bloom.value = l.blur.value = null),
        (l.pass.value = 0),
        e.setRenderTarget(y),
        e.render(v, m),
        (l.bloom.value = y.texture),
        (l.pass.value = 1),
        e.setRenderTarget(x),
        e.render(v, m),
        (l.blur.value = x.texture),
        (l.pass.value = 2),
        e.setRenderTarget(null),
        e.render(v, m));
    }
    return {
      gfx: e,
      world: t,
      camera: i,
      material: h,
      surfaces: p,
      stripMaterial: g,
      render: H,
      resize: b,
      updateProbe: A,
      uni: l,
    };
  }
  var rn = [],
    Sn = [],
    Fm = new Set(["0:3", "1:1", "1:5", "2:6", "3:2", "3:4"]),
    Ro = (n, e) => Fm.has(n + ":" + e);
  var $c = [],
    Jt;
  function $r(n, e, t, i, s) {
    let r = Jt.createRadialGradient(n, e, 0, n, e, t),
      [o, a, l] = xs(i).map((c) => Math.round(c * 255));
    (r.addColorStop(0, "rgba(" + [o, a, l, s].join(",") + ")"),
      r.addColorStop(1, "rgba(" + [o, a, l, 0].join(",") + ")"),
      (Jt.fillStyle = r),
      Jt.fillRect(n - t, e - t, t * 2, t * 2));
  }
  function Nm(n, e, t) {
    ((Jt.strokeStyle = "rgba(4,3,9,.41)"),
      (Jt.lineWidth = 0.33),
      Jt.beginPath(),
      Jt.moveTo(n, e),
      Jt.lineTo(n + t * 0.66, e + t * 0.745),
      Jt.stroke(),
      $r(n, e, 1.84, 591642, 0.76),
      $r(n + t * 0.66, e + t * 0.745, 3.4, 1117210, 0.37));
  }
  function Ci(n = $c) {
    let e = new tn(),
      t = [],
      i = [],
      s = [],
      r = [];
    for (let [l, c, h, d, u, p] of n) {
      let g = r.length / 3;
      for (let [v, m] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ])
        (r.push(l, c, h), i.push(...gt(u, p), d), s.push(v, m));
      t.push(g, g + 1, g + 2, g, g + 2, g + 3);
    }
    for (let [l, c, h] of [
      ["position", r, 3],
      ["uv", s, 2],
      ["tint", i, 4],
    ])
      e.setAttribute(l, new Ft(c, h));
    e.setIndex(t);
    let o = new Ot({
        depthWrite: !1,
        transparent: !0,
        blending: rs,
        vertexShader: `varying vec2 q;varying vec3 c;attribute vec4 tint;
  void main(){vec4 v=modelViewMatrix*vec4(position,1.);q=uv; c=tint.rgb*(1.-smoothstep(94.,360.,-v.z));v.xy+=q*tint.w;v.z+=min(.3,tint.w*.31);gl_Position=projectionMatrix*v;}`,
        fragmentShader: `varying vec2 q;varying vec3 c;
  void main(){float x=length(q);gl_FragColor=vec4(c*(pow(max(0.,1.-x),3.)+.32*exp(-abs(q.x)*3.-abs(q.y)*32.)),1.);}`,
      }),
      a = new lt(e, o);
    return ((a.frustumCulled = !1), (a.renderOrder = 12), a);
  }
  var Ri = (...n) => $c.push(n);
  function Hm() {
    let n = Wn(256, 512);
    ((n.strokeStyle = "white"),
      (n.fillStyle = "white"),
      n.beginPath(),
      n.moveTo(119, 0),
      n.lineTo(128, 510),
      n.lineTo(137, 0),
      n.fill());
    for (let e of [-1, 1])
      for (let t = 0; t < 107; t++) {
        let i = t / 107,
          s = i * 463,
          r = (0.12 + 0.88 * Oe(bt * (0.125 + 0.87 * i)) ** 0.68) * xe(76, 127),
          o = xe(50, 109) * (1 - 0.55 * i);
        (n.beginPath(),
          n.moveTo(128, s),
          n.quadraticCurveTo(128 + r * e * 0.29, s + 9, 128 + e * r, s + o),
          n.quadraticCurveTo(128 + r * e * 0.43, s + xe(12, 30), 128, s + xe(6, 17)),
          n.fill());
      }
    return Xn(n);
  }
  function Uo(n, e, t, i, s = !0) {
    let r = xe(0, nn),
      o = Ye(r) * i * xe(0.04, 0.18),
      a = Oe(r) * i * xe(0.05, 0.19),
      l = [e, 0.05, t],
      c = 0.245,
      h = kt([6702420, 7622736, 5389900]);
    for (let u = 1; u <= 7; u++) {
      let p = u / 7,
        g = [e + o * (p * 1.8 - 0.8 * p * p), 0.12 + i * p, t + a * p],
        v = u == 7 ? 0.183 : 0.128 + 0.067 * (1 - p);
      (n.rod(l, g, c, v, gt(h, xe(0.964, 1.025)), 10.32, 12), (l = g), (c = v));
    }
    (Nm(e, t, i), s && Sn.push([e, t, 0.19]));
    let d = i * 0.33 + 1.53;
    for (let u = 0; u < 15; u++) {
      let p = r + 2.4 * u,
        g = xe(0.75, 1.16) * d,
        v = Ye(p),
        m = Oe(p),
        f = u / 14,
        y = g * (1 - f * 0.42),
        x = xe(0.21, 0.53) + f * 0.78,
        _ = xe(0.59, 1.02) * (1.2 - f * 0.58),
        M = g * xe(0.128, 0.223),
        E = gt(kt([2113605, 2441786, 3495239, 1587515, 3754808]), xe(0.79, 1.09)),
        S,
        L;
      for (let b = 0; b <= 5; b++) {
        let A = b / 5,
          P = y * A,
          H = g * (x * A - _ * A * A),
          Y = yn(l, [v * P, H, m * P]),
          R = yn(Y, [-m, -0.14, v], M),
          I = yn(Y, [m, 0.09, -v], M);
        (b && n.q(S, L, I, R, E, 9, [0, 1 - (b - 1) / 5, 1, 1 - A]), (S = R), (L = I));
      }
    }
    for (let u = 0; u < 4; u++) n.rod(yn(l, [xe(-0.4, 0.4), -0.69, xe(-0.4, 0.4)]), l, 0.036, 0.2, 4665145, 0, 5);
  }
  var ci = 3420999;
  function Po(n, e, t, i, s = !1) {
    let r = s ? [0, 0, i] : [i, 0, 0],
      o = [e, 6.5, t],
      a = yn(o, r, 1.95),
      l = yn(a, [0, 0.67, 0]);
    (n.rod([e, 0, t], o, 0.105, 0.072, ci, 0, 7),
      n.rod([e, 0, t], [e, 0.68, t], 0.175, 0.147, 2302260, 0, 6),
      n.rod(o, l, 0.083, 0.064, ci, 0, 6),
      n.box(l[0], l[1], l[2], s ? 0.38 : 1.31, 0.137, s ? 1.31 : 0.38, ci),
      n.box(l[0], l[1] - 0.083, l[2], s ? 0.294 : 1.2, 0.055, s ? 1.2 : 0.294, 16769977, 1),
      Ri(l[0], l[1] - 0.15, l[2], 2.27, 16758637, 0.69),
      $r(l[0], l[2], 8.8, 16764301, 0.6),
      Sn.push([e, t, 0.15]));
  }
  function Xs(n, e, t, i, s, r, o = !1) {
    let a = kt([3615826, 3422552, 1453398, 3752804, 3353677, 5063008, 5458022]),
      l = i / 36,
      c = s / 36,
      h = r / 50,
      d = e - i * 0.5,
      u = e + i * 0.5,
      p = t - s * 0.5,
      g = t + s * 0.5,
      v = kt(Ws);
    (n.q([d, 0, g], [u, 0, g], [u, r, g], [d, r, g], a, 2, [0, 0, l, h]),
      n.q([u, 0, p], [d, 0, p], [d, r, p], [u, r, p], a, 2, [0, 0, l, h]),
      n.q([u, 0, g], [u, 0, p], [u, r, p], [u, r, g], a, 2, [0, 0, c, h]),
      n.q([d, 0, p], [d, 0, g], [d, r, g], [d, r, p], a, 2, [0, 0, c, h]),
      n.q([d, r, p], [u, r, p], [u, r, g], [d, r, g], 5784933));
    let m = xe();
    if (
      (m > 0.31 &&
        (n.box(e, r + 0.56, t, i * 1.01, 1.2, s * 1.01, gt(a, 1.27)),
        n.box(e, r + 1.12, t, i * 1.02, 0.24, s * 1.02, v, 1),
        n.box(e, r + 2.9, t, i * 0.66, 4.4, s * 0.71, gt(a, 1.35)),
        m > 0.68 &&
          (n.box(e, r + 5.22, t, i * 0.69, 0.51, s * 0.73, v, 1),
          n.rod([e, r + 5, t], [e, r + 14, t], 0.25, 0.085, ci, 0, 4),
          n.box(e, r + 14, t, 0.37, 0.37, 0.37, 16726072, 1),
          Ri(e, r + 14, t, 1.9, 16721990, 0.8))),
      o || xe() < 0.43)
    )
      for (let f of [d, u])
        for (let y of [p, t + s * 0.5])
          (n.box(f, r * 0.51, y, 0.71, r * 0.98, 0.71, gt(a, 1.04)),
            m < 0.65 && n.box(f, r * 0.76, y, 0.74, r * 0.465, 0.74, v, 1));
    if (xe() < 0.42) for (let f = 1; f <= 5; f++) n.box(e, (r * f) / 5 - 0.9, t, i + 0.76, 0.42, s + 0.74, gt(a, 1.34));
  }
  function Vm(n, e, t, i, s, r, o, a = -1) {
    let l = e + a * i * 0.5,
      c = e - a * i * 0.5,
      h = t - s * 0.5,
      d = t + s * 0.5,
      u = kt([16765885, 14078173, 16561852, 15780774, 8047308, 11116469]),
      p = kt([3556452, 4535380, 2381937, 5587033]),
      g = Ws[o % 8];
    ($r(l + a * 2.9, t, 11, g, 0.58), n.box(e, r * 0.5, t, i, r, s, u, 0, !0));
    let v = l + a * 0.06,
      m = 3.27,
      f = v + a * 0.75,
      y = (x, _, M, E, S, L, b, A = [0, 0, 1, 1]) => n.q([S, M, x], [S, M, _], [S, E, _], [S, E, x], b, L, A);
    y(h + 0.68, d - 0.68, 0.28, 3.85, v, 8, 15711163, [0, 0, s / 14, 1]);
    for (let x = -1; x <= 1; x += 2) {
      let _ = t + x * (s * 0.5 + 0.045);
      (n.q([e - i / 2, 4, _], [e + i / 2, 4, _], [e + i / 2, r - 0.6, _], [e - i / 2, r - 0.6, _], p, 2, [
        0,
        0,
        i / 48,
        (r - 4) / 51,
      ]),
        n.q([e - i / 2, 0.4, _], [e + i / 2, 0.4, _], [e + i / 2, 3.8, _], [e - i / 2, 3.8, _], g, 8, [
          0,
          0,
          i / 15,
          1,
        ]));
    }
    for (let x = 0; x < s - 1; x += 4.6) n.box(v, 0.28 + 1.77, h + 0.48 + x, 0.52, 3.85, 0.44, gt(u, 0.87));
    for (let x = 5.8; x < r - 2.5; x += m)
      (y(h + 0.95, d - 0.95, x, x + 2.22, v, 2, p, [0, 0, s / 43, 0.0625]),
        n.box(l + a * 0.225, x - 0.29, t, 1.03, 0.34, s + 0.06, gt(u, 0.85)),
        (o % 3 === 0 || x < 6) && n.box(l + a * 0.765, x - 0.25, t, 0.08, 0.085, s + 0.07, g, 1),
        o % 2 === 1 && n.box(e, x - 0.24, t, i + 0.45, 0.268, s + 0.83, gt(u, 0.77)));
    for (let x of [-1, 1]) {
      let _ = t + x * (s / 2 - 0.42);
      (n.box(l + a * 0.205, r * 0.51, _, 1.18, r * 1.02, 0.88, u),
        n.box(l + a * 0.816, r * 0.5 + 2.1, _, 0.075, r - 3, 0.152, g, 1),
        n.box(l + a * 1.03, 0.6, _, 1.46, 0.91, 1.43, gt(u, 0.68)),
        Ri(l + a * 0.98, 4.45, _, 3.3, g, 0.48));
    }
    if (
      (n.box(e + a * 0.49, 4.03, t, i + 1.86, 0.48, s + 0.93, gt(u, 0.57)),
      n.box(e + a * 0.5, 4.24, t, i + 2, 0.111, s + 0.96, g, 1),
      n.box(v + a * 0.404, 5.16, t, 0.86, 1.77, 12.2, 3088445),
      y(t - a * -5.7, t - a * 5.7, 4.27, 6.36, v + a * 0.89, 3, g, Pi(o)),
      n.box(e, r, t, i + 1.47, 0.65, s + 1.02, u),
      n.box(e, r - 0.57, t, i + 1.127, 0.138, s + 0.785, g, 1),
      n.box(e, r + 0.896, t, i * 0.64, 1.89, s * 0.66, gt(u, 0.75)),
      o % 2 === 0)
    ) {
      let x = f + a * 0.21;
      y(t + a * 8, t - a * 8, r + 0.21, r + 4.14, x, 3, g, Pi(o));
      for (let _ of [-5, 5]) n.box(v, r + 1.45, t + _, 0.16, 2.9, 0.16, ci);
    }
    if (o % 3 !== 0) {
      let x = d - 2.16;
      (n.box(l + a * 1.79, 8.65, x, 3.68, 3.16, 0.44, 4596548), n.box(l + a * 1.79, 8.65, x, 3.8, 3.28, 0.368, g, 1));
      for (let _ of [-1, 1])
        n.q(
          [l - 3.47, 7.9, x + 0.245 * _],
          [l, 7.9, x + 0.245 * _],
          [l, 9.3, x + 0.245 * _],
          [l - 3.47, 9.3, x + 0.245 * _],
          g,
          3,
          Pi(30),
        );
      Ri(l + a * 3.52, 8.62, x + 0.45, 3.42, g, 0.35);
    }
  }
  function zm(n, e, t) {
    let i = e - 6.65;
    (n.box(e, 3.27, t, 0.135, 6.55, 0.135, ci), n.box(e - 3.48, 6.38, t, 7.1, 0.127, 0.126, ci));
    for (let s of [i, e - 2.58]) {
      n.box(s, 5.866, t, 0.415, 1.22, 0.397, 2169904);
      for (let r = 0; r < 3; r++)
        n.box(s, 6.22 - r * 0.34, t + 0.204, 0.233, 0.24, 0.036, r === 2 ? 5439418 : 5981260, r === 2 ? 1 : 0);
      (Ri(s, 5.56, t + 0.22, 0.96, 3932063, 0.55), n.box(s, 6.208, t - 0.215, 0.26, 0.26, 0.042, 16729688, 1));
    }
  }
  function Om(n, e, t) {
    for (let i of [-1, 1]) n.box(e, 0.338, t + i * 0.72, 0.63, 0.38, 0.1, ci);
    for (let i = 0; i < 4; i++) n.box(e - 0.25 + i * 0.16, 0.57, t, 0.134, 0.095, 1.84, 10709342);
    n.box(e - 0.25, 0.901, t, 0.09, 0.355, 1.84, 9655378);
  }
  function km(n, e, t, i) {
    (n.box(e, 0.55 * i, t, 3.1 * i, 1.18 * i, 9.6 * i, 15392986),
      n.box(e, 1.85 * i, t, 2.71 * i, 1.5 * i, 4.77 * i, 4732502),
      n.box(e, 2.57 * i, t, 3.3 * i, 0.35 * i, 5.19 * i, 15326177),
      n.box(e, 2.1 * i, t, 2.79 * i, 0.21 * i, 4.86 * i, 16764796, 1),
      n.rod([e, 0, t], [e, 7.26 * i, t], 0.058, 0.039, 6775936, 0, 5));
  }
  function cortexLeafAtlas() {
    let c = Wn(256, 256),
      seed = 17;
    let r = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let k = 0; k < 210; k++) {
      let a = r() * 6.283,
        d = Math.sqrt(r()) * 0.46,
        x = 128 + Math.cos(a) * d * 256,
        y = 128 + Math.sin(a) * d * 256;
      c.save();
      c.translate(x, y);
      c.rotate(r() * 6.283);
      let l = 5 + r() * 13,
        w = 2 + r() * 5;
      let g = c.createLinearGradient(-l, 0, l, 0);
      g.addColorStop(0, "#365525");
      g.addColorStop(0.5, "#91b85b");
      g.addColorStop(1, "#527c32");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-l, 0);
      c.quadraticCurveTo(0, -w * 1.6, l, 0);
      c.quadraticCurveTo(0, w * 1.6, -l, 0);
      c.fill();
      c.strokeStyle = "#b0c781";
      c.lineWidth = 0.6;
      c.beginPath();
      c.moveTo(-l, 0);
      c.lineTo(l, 0);
      c.stroke();
      c.restore();
    }
    return Xn(c);
  }
  function cortexSeed(x, z, s = 0) {
    let state = (Math.imul(Math.round(x * 100), 73856093) ^ Math.imul(Math.round(z * 100), 19349663) ^ s) >>> 0;
    return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  const cortexBeds = [];
  function cortexBed(mesh, x, z, y, w, d, count, height) {
    cortexBeds.push({ x, z, y, w, d, count, height });
  }
  function cortexPlanter(g, x, z) {
    // The entire rim, including its corners, participates in the same physical bounds.
    rn.push([x - 0.91, x + 0.91, z - 1.39, z + 1.39, 1.06]);
    function ring(half, y) {
      let r = 0.092,
        p = [];
      for (let i = 0; i < 4; i++)
        for (let j = 0; j <= 3; j++) {
          let a = (i + j / 3) * Math.PI * 0.5;
          p.push([
            x + (i === 0 || i === 3 ? 1 : -1) * (half - r) + Math.cos(a) * r,
            y,
            z + (i < 2 ? 1 : -1) * (half + 0.48 - r) + Math.sin(a) * r,
          ]);
        }
      return p;
    }
    let lower = ring(0.814, 0.148);
    for (let [w, h, c] of [
      [0.814, 0.203, 0x544e47],
      [0.878, 0.244, 0x9b8f82],
      [0.891, 0.838, 0xc9b7a2],
      [0.862, 0.86, 0xb2a697],
      [0.862, 0.929, 0x6c6155],
      [0.91, 0.959, 0x998778],
      [0.91, 1.018, 0xd0bda4],
      [0.887, 1.039, 0xeee0ce],
      [0.806, 1.039, 0xe3cfb5],
      [0.794, 1.005, 0xa3927e],
      [0.794, 0.992, 0x63513c],
    ]) {
      let upper = ring(w, h);
      for (let j = 0; j < lower.length; j++) {
        let k = (j + 1) % lower.length;
        g.q(lower[k], lower[j], upper[j], upper[k], c);
      }
      lower = upper;
    }
    for (let j = 0; j < lower.length; j++) g.tri([x, 0.998, z], lower[(j + 1) % lower.length], lower[j], 0x4c3b26);
    cortexBed(g, x, z, 0.997, 1.54, 2.48, 574, 0.7);
    $r(x, z, 1.72, 0x160e0a, 0.42);
  }
  function cortexTrunk(g, x, z, H) {
    const rand = cortexSeed(x, z, 16381),
      phase = rand() * nn,
      bend = rand() * 0.028 + 0.012;
    const count = 14,
      rad = H * 0.032;
    let old = 0;
    for (let [h, r, shade] of [
      [0, 1.32, 0.53],
      [0.031, 1.1, 0.72],
      [0.098, 0.98, 0.94],
      [0.23, 0.886, 1],
      [0.4, 0.765, 1.07],
      [0.54, 0.568, 0.94],
      [0.689, 0.379, 0.86],
      [0.782, 0.265, 0.78],
    ]) {
      let base = g.p.length / 3,
        cx = x + H * bend * Math.sin(h * 7) * Math.sin(h * 4),
        cz = z + H * bend * Math.sin(h * 8.13) * Math.sin(h * 4) * 0.64;
      for (let j = 0; j <= count; j++) {
        let a = ((j % count) * nn) / count,
          co = Math.cos(a),
          si = Math.sin(a);
        let lobe =
          0.057 * Math.sin(a * 5 + phase + h * 2) +
          0.033 * Math.cos(a * 3 - phase) +
          0.17 * Math.exp(-h * 24) * Math.sin(a * 6 + phase);
        let rr = rad * r * (1 + lobe);
        g.v(
          [cx + co * rr, H * h, cz + si * rr],
          gt(0x916d4c, shade * (0.97 + 0.067 * Math.sin(a * 5 + phase))),
          10,
          Gr([co, 0.034 + 0.28 * Math.exp(-h * 20), si]),
          j / count,
          h * H,
        );
        if (h > 0 && j > 0) g.i.push(old + j - 1, base + j - 1, base + j, old + j - 1, base + j, old + j);
      }
      old = base;
    }
    for (let j = 0; j < 5; j++) {
      let a = phase + (j * nn) / 5 + 0.28 * rand(),
        len = rad * (1.68 + rand() * 0.8);
      g.rod(
        [x + 0.68 * rad * Math.cos(a), rad * 1.2, z + 0.68 * rad * Math.sin(a)],
        [x + len * Math.cos(a), 0.025, z + len * Math.sin(a)],
        rad * 0.425,
        0.022,
        0x705239,
        10,
        6,
      );
    }
  }
  // Rock texture for the terrain cliffs, bundled locally. Poly Haven, CC0:
  // https://polyhaven.com/a/aerial_rocks_02 | Rob Tuytel
  async function alpineMaterials(scene) {
    let cap = scene.gfx.capabilities,
      small = cap.maxTextureSize < 4096 || (navigator.deviceMemory || 6) < 4;
    let size = small ? 1024 : 2048;
    let aniso = Math.max(1, Math.min(8, cap.getMaxAnisotropy()));
    let map;
    try {
      let img = new Image();
      img.src = "data:image/webp;base64,@asset64:textures/rock-albedo.webp";
      await img.decode();
      let w = Math.min(cap.maxTextureSize, img.width, size),
        source = img;
      if (w < img.width) {
        let ctx = Wn(w, w);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, w, w);
        source = ctx.canvas;
      }
      map = new Or(source);
      map.wrapS = map.wrapT = Ti;
      map.magFilter = Lt;
      map.minFilter = ri;
      map.generateMipmaps = true;
      map.anisotropy = aniso;
      map.needsUpdate = true;
    } catch (e) {
      console.warn("Kaya dokusu yüklenemedi", e);
      map = new ds(new Uint8Array([134, 125, 111, 255]), 1, 1);
      map.needsUpdate = true;
    }
    scene.uni.rockTex = { value: map };
  }
  function Yc(n) {
    let { world: e, material: t } = n;
    ((Jt = Wn(1024, 2048)),
      (Jt.fillStyle = "#555555"),
      Jt.fillRect(0, 0, 1024, 2048),
      Jt.setTransform(2, 0, 0, -2, 46, 1024),
      (t.uniforms.cortexLeaves = { value: cortexLeafAtlas() }),
      (t.uniforms.leaf = { value: Hm() }),
      (t.fragmentShader =
        `uniform sampler2D leaf,cortexLeaves;
` +
        t.fragmentShader.replace(
          "c*=lighting*(.63+.57*t.y);",
          "if(texture2D(leaf,t).a<.4)discard;c*=lighting*(.63+.57*t.y);",
        )));
    let i = [];
    function s(a, l = !1, c = 0, h = 0) {
      let d = a.mesh(t);
      (e.add(d), l && i.push({ o: d, x: c, z: h }));
    }
    for (let a = 0; a < 8; a++) {
      let l = a * 120 - 480,
        c = l + 60,
        h = new ht(),
        d = new ht(),
        u = (f) => Math.abs(f - 360) < 11 || Math.abs(f + 480) < 11,
        p = l + (u(l) ? 10.05 : 0),
        g = l + 120 - (u(l + 120) ? 10.05 : 0),
        v = (p + g) * 0.5,
        m = g - p;
      (h.box(-15.96, 0.043, v, 12.08, 0.182, m, 11307419, 0, !0),
        h.box(-10, 0.077, v, 0.31, 0.213, m, 14202809),
        h.box(-21, 0.39, v, 1.87, 0.57, m, 9335685),
        rn.push([-22, -19.74, p, g]));
      for (let f of [1.26, 0.91]) h.box(-19.82, f, v, 0.069, 0.069, m, 3748941);
      for (let f = 0; f < 120; f += 5)
        u(l + f) ||
          (d.box(-19.82, 0.741, l + f, 0.124, 1.166, 0.124, 3355469),
          d.box(-14.7, 0.14, l + f, 9.33, 0.008, 0.052, 6312807));
      for (let f = 0; f < 120; f += 15) {
        let y = l + f + xe(-1.6, 1.6);
        (u(y) && (y += 11.9),
          Uo(d, -13.67 + xe(-0.69, 0.69), y, xe(8.87, 14.7)),
          f % 30 === 0 && (Om(d, -17.3, y + 7), Po(d, -10.63, u(y + 4) ? y : y + 4, 1)),
          d.box(-19.88, 1.29, y, 0.277, 0.13, 0.25, 16767400, 1),
          Ri(-19.88, 1.32, y, 0.84, 16757367, 0.58));
      }
      if (a % 2 === 0) {
        let f = xe(-96, -37),
          y = c + xe(-55, 55);
        km(h, f, Math.abs(y - 360) < 21 || Math.abs(y + 480) < 21 ? c : y, xe(0.82, 1.8));
      }
      (s(h), s(d, !0, -13, c));
      for (let f = 0; f < 4; f++) {
        let y = 116 * f,
          x = y + 58,
          _ = Ro(f, a),
          M = new ht(),
          E = new ht();
        if (
          (M.box(x, 0.048, c, 96.21, 0.177, 100.15, 11772070, 0, !0),
          M.box(x, 0.094, c, 96.41, 0.119, 100.27, 14927560, 0, !0),
          _)
        ) {
          for (let S of [-1, 1])
            for (let L of [-1, 1]) {
              M.box(x + S * 21, 0.171, c + L * 22, 34, 0.11, 36, 4420968);
              cortexBed(M, x + S * 21, c + L * 22, 0.23, 33.8, 35.8, 4200, 0.85);
              for (let b = 0; b < 3; b++) Uo(E, x + S * xe(11, 32), c + L * xe(13, 34), xe(7, 12));
            }
          (M.rod([x, 0.09, c], [x, 0.76, c], 9, 9, 12557720, 0, 24, !0),
            M.rod([x, 0.75, c], [x, 0.82, c], 8.45, 8.45, 5627902, 1, 24, !0),
            M.rod([x, 0, c], [x, 4, c], 1.2, 0.79, 8744572, 0, 12, !0),
            M.rod([x, 4, c], [x, 4.7, c], 1, 3.1, 14925246, 0, 20, !0),
            Sn.push([x, c, 8.74]),
            Ri(x, 3, c, 8, 5368575, 0.42));
        } else if ((rn.push([y + 15, y + 101, l + 15, l + 105]), f === 0)) {
          for (let S = 0; S < 4; S++) {
            let L = kt([11.66, 14.97, 18.17, 21.52]),
              b = (a * 5 + S + 4) % 24;
            (a === 6 && S === 3 && (b = 6),
              a === 6 && S === 2 && (b = 0),
              a === 6 && S === 1 && (b = 3),
              Vm(M, y + 28, l + 26.25 + S * 22.5, 26, 21.9, L, b));
          }
          for (let S = 0; S < 3; S++) Xs(M, y + xe(60, 78), l + 29 + S * 30, xe(30, 44), 28, xe(30, 94));
        } else {
          for (let S = 0; S < 3; S++)
            for (let L = 0; L < 2; L++) {
              let b = xe(25, 109);
              (f === 3 && (b *= 0.53), Xs(M, y + 36 + 43 * L, l + 30 + S * 30, xe(29, 42), xe(23, 30), b));
            }
          M.box(x, 3.59, c, 86, 7, 90, 7168373, 0, !0);
          for (let S of [-1, 1]) {
            let L = x + S * 43.06;
            M.q(
              [L, 0.6, c - 44],
              [L, 0.6, c + 44],
              [L, 4.8, c + 44],
              [L, 4.8, c - 44],
              Ws[(a + f) % 8],
              8,
              [0, 0, 7, 1],
            );
          }
          M.box(x, 5.06, c, 87, 0.194, 90.74, Ws[(f + a) % 8], 1);
        }
        for (let S of [-1, 1]) {
          for (let L = 0; L < 3; L++) {
            let b = l + [29, 66, 103][L];
            (Po(E, x + S * 47.1, b, S), Po(E, y + 18 + L * 32, c + S * 49.1, S, !0));
          }
          for (let L = 0; L < (f === 0 && S < 0 ? 5 : 3); L++) {
            let b = l + xe(18, 22) + (f === 0 && S < 0 ? 19 : 35) * L;
            (Uo(M, x + S * 45.52, b, xe(6.85, 11.35)), cortexPlanter(M, x + S * 46, b));
          }
        }
        zm(E, y + 10.76, l + 11.1);
        for (let S = 0; S < 20; S++) E.box(y + 12.59, 0.157, l + 10.06 + S * 5, 5.48, 0.009, 0.064, 6706276);
        (s(M), s(E, !0, x, c));
      }
    }
    let r = new ht();
    for (let a = 0; a < 6; a++) {
      let l = -202 - a * 39;
      (r.box(-137, 0.68, l, 198, 1.14, 39, 6310754), rn.push([-236, -38, l - 19.5, l + 19.5]));
      for (let c = 0; c < 4; c++) Xs(r, -61 - 43 * c + xe(-7, 7), l, xe(29, 42), 36, xe(46, 165), !0);
    }
    for (let a = 0; a < 8; a++) {
      let l = 37 - a * 27,
        c = -50 - a * 7.5;
      (r.box(c, 0.41, l, 49 + a * 13, 0.91, 27.09, 5653591),
        rn.push([c - 24.5 - a * 6.5, c + 24.5 + a * 6.5, l - 13.55, l + 13.55]),
        Xs(r, c, l, xe(18, 28), 24, a === 3 ? 126 : xe(39, 96), !0),
        a > 2 && Xs(r, c - 42, l, 29, 21, xe(31, 86), !0));
    }
    let o = [-52, 20, 38];
    for (let a = 0; a < 32; a++) {
      let l = (u) => yn(o, [Ye(u) * 16.5, Oe(u) * 16.5, 0]),
        c = (a * nn) / 32,
        h = l(c),
        d = l(c + nn / 32);
      (r.rod(h, d, 0.11, 0.11, 16748206, 1, 4),
        a % 2 === 0 &&
          (r.rod(o, h, 0.057, 0.057, 16760537, 1, 4), r.box(h[0], h[1] - 0.49, h[2], 1.76, 1.51, 1.73, 11424613)));
    }
    for (let a of [-1, 1]) r.rod(o, [-52 + 8 * a, 0, 38], 0.54, 0.98, 14603480, 0, 6);
    return (
      s(r),
      e.add(Ci()),
      (n.uni.groundColor.value = Xn(Jt)),
      (a, l) => {
        for (let c of i) c.o.visible = (c.x - a) ** 2 + (c.z - l) ** 2 < 192 ** 2;
      }
    );
  }
  var hi = 320,
    Co = (n, e) => n * 1e3 + e;
  function Wm() {
    let n = new Map();
    for (let e of Yn) {
      if (e.type === 0) continue;
      let t,
        i = 0;
      for (let s = 0; s < e.path.length; s++) {
        let r = e.path[pt(0, s - 1)],
          o = e.path[s],
          a = e.path[rt(s + 1, e.path.length - 1)],
          l = sn(a.x - r.x, a.z - r.z) || 1,
          c = { x: o.x, z: o.z, rx: (r.z - a.z) / l, rz: (a.x - r.x) / l };
        if (t) {
          let h = sn(c.x - t.x, c.z - t.z),
            d = Co(ut((c.x + t.x) / (2 * hi)), ut((c.z + t.z) / (2 * hi)));
          (n.has(d) || n.set(d, []), n.get(d).push({ a: t, b: c, start: i, L: h, road: e, idx: s }), (i += h));
        }
        t = c;
      }
    }
    return cortexRoads(n);
  }
  const cortexCorners = new Map();
  function cortexFillet(s, p, list) {
    if (s.road.type === 3 || p.road.type === 3) return;
    for (let i of [0, 2])
      for (let j of [0, 2]) {
        let A = s.shape[i],
          B = s.shape[i + 1],
          C = p.shape[j],
          D = p.shape[j + 1];
        let x = B[0] - A[0],
          z = B[1] - A[1],
          u = D[0] - C[0],
          v = D[1] - C[1],
          L = Math.hypot(x, z),
          M = Math.hypot(u, v);
        let cross = x * v - z * u,
          ang = cross / (L * M);
        if (Math.abs(ang) < 0.51) continue;
        let a = ((C[0] - A[0]) * v - (C[1] - A[1]) * u) / cross,
          b = ((C[0] - A[0]) * z - (C[1] - A[1]) * x) / cross;
        if (a < 0 || a >= 1 || b < 0 || b >= 1) continue;
        let X = A[0] + a * x,
          Z = A[1] + a * z;
        if (Xt(X, Z) || !on(X, Z)) continue;
        let sign = Math.sign(cross),
          len = (s.road.type === 1 || p.road.type === 1 ? 4.95 : 3.6) * Math.abs(ang);
        list.push([X, Z, (x * sign * len) / L, (z * sign * len) / L, (-u * sign * len) / M, (-v * sign * len) / M, s]);
      }
  }
  function cortexFinishCorners(list, bins) {
    cortexCorners.clear();
    for (let [x, z, dx, dz, ux, uz, owner] of list) {
      let nearby = [],
        cx = Math.floor(x / 80),
        cz = Math.floor(z / 80);
      for (let i = cx - 1; i <= cx + 1; i++)
        for (let j = cz - 1; j <= cz + 1; j++)
          for (let s of bins.get(Co(i, j)) || [])
            if ((s.midX - x) ** 2 + (s.midZ - z) ** 2 < (s.L * 0.5 + s.road.width + 6) ** 2) nearby.push(s);
      let center = [x, z, 0, 0],
        a = [x + dx, z + dz, 0, 0];
      let pieces = [];
      for (let i = 1; i <= 7; i++) {
        let t = i / 7,
          u = (1 - t) ** 2,
          v = t * t,
          b = [x + dx * u + ux * v, z + dz * u + uz * v, 0, 0];
        let parts = [[center, a, b]];
        for (let s of nearby) {
          if (!parts.length) break;
          parts = parts.flatMap((q) => (cortexOverlap(q, s.shape).length >= 3 ? cortexRemainder(q, s.shape) : [q]));
        }
        pieces.push(...parts);
        a = b;
      }
      if (!pieces.length) continue;
      if (!owner.corners) owner.corners = [];
      owner.corners.push(...pieces);
      let radius = Math.hypot(dx, dz);
      let k = bh(x, z);
      if (!cortexCorners.has(k)) cortexCorners.set(k, []);
      cortexCorners.get(k).push([x, z, radius, dx, dz, ux, uz]);
    }
  }
  function cortexAtCorner(px, pz, near) {
    for (let [x, z, len, dx, dz, ux, uz] of near) {
      if (Math.abs(px - x) > len + 0.4 || Math.abs(pz - z) > len + 0.4) continue;
      let d = dx * uz - dz * ux,
        b = ((px - x) * uz - (pz - z) * ux) / d,
        a = (dx * (pz - z) - dz * (px - x)) / d;
      if (a >= -0.06 && b >= -0.06 && Math.sqrt(Math.max(a, 0)) + Math.sqrt(Math.max(b, 0)) < 1.09) return true;
    }
    return false;
  }
  // Clip road footprints once, before streaming tiles. Keep traffic & GPS on the original graph.
  function cortexHalf(poly, b, c, inside = true) {
    let out = [],
      p = poly[poly.length - 1],
      dx = c[0] - b[0],
      dz = c[1] - b[1];
    let side = (q) => (dx * (q[1] - b[1]) - dz * (q[0] - b[0])) * (inside ? 1 : -1);
    let a = side(p);
    for (let q of poly) {
      let d = side(q);
      if (a < 0 != d < 0) {
        let k = a / (a - d);
        out.push(p.map((v, i) => v + (q[i] - v) * k));
      }
      if (d >= 0) out.push(q);
      a = d;
      p = q;
    }
    return out;
  }
  function cortexOverlap(poly, frame) {
    for (let i = 0; i < 4 && poly.length; i++) poly = cortexHalf(poly, frame[i], frame[(i + 1) % 4]);
    return poly;
  }
  function cortexRemainder(poly, frame) {
    let out = [];
    for (let i = 0; i < 4 && poly.length; i++) {
      let a = frame[i],
        b = frame[(i + 1) % 4],
        part = cortexHalf(poly, a, b, false);
      if (part.length >= 3) out.push(part);
      poly = cortexHalf(poly, a, b);
    }
    return out;
  }
  function cortexRoads(tiles) {
    let round = [],
      bins = new Map(),
      cuts = Yn.map(() => []);
    let limit = (road, points) => {
      if (road.type === 3) return;
      let lo = Infinity,
        hi = -Infinity;
      for (let p of points) {
        lo = Math.min(lo, p[3]);
        hi = Math.max(hi, p[3]);
      }
      cuts[road.id].push([lo - 1.42, hi + 1.42]);
    };
    for (let row of tiles.values())
      for (let s of row) {
        let { a, b, start, L, road: d } = s,
          w = d.width;
        let pt = (v, k, h) => [v.x + v.rx * k, v.z + v.rz * k, k, h];
        s.shape = [pt(a, -w, start), pt(b, -w, start + L), pt(b, w, start + L), pt(a, w, start)];
        s.fragments = [s.shape];
        s.rank = (d.type === 3 ? 0 : d.type) * 1e6 + d.id * 10000 + s.idx;
        s.midX = (a.x + b.x) * 0.5;
        s.midZ = (a.z + b.z) * 0.5;
        let ix = Math.floor(s.midX / 80),
          iz = Math.floor(s.midZ / 80);
        for (let x = ix - 1; x <= ix + 1; x++)
          for (let z = iz - 1; z <= iz + 1; z++) {
            let bucket = bins.get(Co(x, z));
            if (!bucket) continue;
            for (let p of bucket) {
              if (p.road === d && Math.abs(s.start - p.start) < 60) continue;
              let r = w + p.road.width + (p.L + L) * 0.5;
              if ((s.midX - p.midX) ** 2 + (s.midZ - p.midZ) ** 2 > r * r) continue;
              if (Math.abs(d.yAt(s.start + L * 0.5) - p.road.yAt(p.start + p.L * 0.5)) > 2.5) continue;
              let a1 = cortexOverlap(s.shape, p.shape);
              if (a1.length < 3) continue;
              let a2 = cortexOverlap(p.shape, s.shape);
              if (a2.length < 3) continue;
              limit(d, a1);
              limit(p.road, a2);
              cortexFillet(s, p, round);
              let top = s.rank < p.rank ? s : p,
                under = top === p ? s : p;
              under.fragments = under.fragments.flatMap((poly) => cortexRemainder(poly, top.shape));
            }
          }
        let key = Co(ix, iz);
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push(s);
      }
    cortexFinishCorners(round, bins);
    for (let d of Yn) {
      let row = [];
      for (let range of cuts[d.id].sort((a, b) => a[0] - b[0])) {
        let prev = row[row.length - 1];
        if (prev && range[0] - prev[1] < 7) prev[1] = Math.max(prev[1], range[1]);
        else row.push(range);
      }
      d.cortexCuts = row;
    }
    for (let row of tiles.values())
      for (let s of row) {
        s.cross = s.road.cortexCuts.some(([u, v]) => s.start + s.L > u && s.start < v);
      }
    return tiles;
  }
  function Xm(row, scene) {
    let xyz = [],
      lane = [],
      index = [],
      clear = [];
    for (let s of row) {
      if (s.corners)
        for (let poly of s.corners) {
          let base = xyz.length / 3;
          for (let [x, z] of poly) {
            let ox = x - s.a.x,
              oz = z - s.a.z,
              tt = Math.max(0, Math.min(1, (ox * (s.b.x - s.a.x) + oz * (s.b.z - s.a.z)) / (s.L * s.L || 1)));
            xyz.push(x, s.road.yAt(s.start + tt * s.L) + 0.034, z);
            lane.push(0, 0, 1);
            clear.push(-2, -2);
          }
          for (let k = 2; k < poly.length; k++) index.push(base, base + k - 1, base + k);
        }
      let { road, start, L } = s,
        regions = [],
        end = start + L,
        prev = -1e6;
      for (let [l, h] of road.cortexCuts) {
        if (l > start && prev < end) regions.push([prev, l, true]);
        if (l < end && h > start) regions.push([l, h, false]);
        prev = h;
        if (l >= end) break;
      }
      if (prev < end) regions.push([prev, 1e6, true]);
      for (let [lo, hi, paint] of regions)
        for (let poly of s.fragments) {
          let chunk = poly;
          for (let sign of [1, -1]) {
            let h = sign === 1 ? lo : hi;
            if (sign === 1 ? h <= start : h >= end) continue;
            let tmp = [],
              p = chunk[chunk.length - 1];
            for (let q of chunk) {
              let da = (p[3] - h) * sign,
                db = (q[3] - h) * sign;
              if (da < 0 != db < 0) tmp.push(p.map((v, i) => v + (q[i] - v) * (da / (da - db))));
              if (db >= 0) tmp.push(q);
              p = q;
            }
            chunk = tmp;
          }
          if (chunk.length < 3) continue;
          let base = xyz.length / 3;
          for (let [x, z, u, v] of chunk) {
            xyz.push(x, road.yAt(v) + 0.034, z);
            lane.push(u, v, road.type);
            if (paint) clear.push(Math.min(60, v - lo), Math.min(60, hi - v));
            else clear.push(-2, -2);
          }
          for (let k = 2; k < chunk.length; k++) index.push(base, base + k - 1, base + k);
        }
    }
    let g = new tn();
    g.setAttribute("position", new Ft(xyz, 3));
    g.setAttribute("lane", new Ft(lane, 3));
    g.setAttribute("clearance", new Ft(clear, 2));
    g.setIndex(index);
    let strip = new lt(g, scene.stripMaterial);
    strip.renderOrder = 5;
    scene.surfaces.add(strip);
    return strip;
  }
  var Gm = 16767684,
    Pn = 4670553,
    Li = 6748671,
    Yr = 16768150;
  function $m(n, e, t, i) {
    let s = 2.7 * i;
    (n.rod([e, s, t - 12 * i], [e, s, t + 12 * i], 1.96 * i, 1.65 * i, 15198187, 0, 12, !0),
      n.oval(e, s, t - 11.8 * i, 1.95 * i, 1.84 * i, 3.2 * i, 15527919, 0, 12, 7),
      n.rod([e, s, t + 12 * i], [e, s + 0.59 * i, t + 17 * i], 1.65 * i, 0.37 * i, 13820392, 0, 10, !0),
      n.tri([e, s, t + 10 * i], [e, s + 6.46 * i, t + 16.6 * i], [e, s, t + 17.4 * i], 1534072));
    for (let r of [-1, 1]) {
      let o = (l) => e + l * i * r,
        a = (l) => t + l * i;
      (n.q([o(1), s, a(-4)], [o(15), s + 0.53, a(3)], [o(15), s + 0.53, a(5)], [o(1), s, a(2)], 13951983),
        n.tri([o(0), s, a(12)], [o(6), s, a(16)], [o(0), s, a(16)], 1930116),
        n.rod([o(6), 1.72 * i, a(-3)], [o(6), 1.72 * i, a(1)], 1.02 * i, 0.91 * i, 2974596, 0, 10, !0),
        n.box(o(1.905), s + 0.33 * i, t, 0.15 * i, 0.38 * i, 20 * i, 2377569),
        n.box(o(0.91), s + 0.39 * i, a(-14.24), i * 1.05, 0.43 * i, i * 0.57, Pn),
        n.rod([o(0.82), 0, a(7)], [o(0.82), 1.8 * i, a(7)], 0.19, 0.18, Pn, 0, 6));
    }
  }
  function Ym(n, e, t, i, kind) {
    let { x: s, z: r } = Ln(e, t);
    if (kind === "airport") {
      (n.rod([s, 0, r], [s, 33, r], 4.76, 2.81, 12828363, 0, 10),
        n.rod([s, 32, r], [s, 37, r], 5.85, 8, 4151402, 0, 10, !0));
      for (let a of [32, 37.1]) n.rod([s, a, r], [s, a + 0.4, r], 8.14, 8.14, Li, 1, 10, !0);
      (n.rod([s, 37, r], [s, 44, r], 0.18, 0.11, Pn, 0, 6),
        n.box(s, 44, r, 0.5, 0.41, 0.5, 16728150, 1),
        i.push([s - 5, s + 5, r - 5, r + 5]));
      let o = s - 64;
      (n.box(o, 6.4, r, 87, 12.8, 29, 5858945, 0, !0), n.box(o, 12.8, r, 92, 0.82, 34, 13751256));
      for (let a of [-1, 1]) {
        let l = r + 14.56 * a;
        (n.q([o - 43, 1, l], [o + 43, 1, l], [o + 43, 11.8, l], [o - 43, 11.8, l], 2571617, 2, [0, 0, 2, 0.25]),
          n.box(o, 10.98, l, 88, 0.174, 0.51, Yr, 1));
        for (let c = -4; c <= 4; c++) n.box(o + 10 * c, 5.56, l + a * 0.52, 0.73, 11, 0.65, 12891068);
      }
      i.push([o - 44, o + 44, r - 15, r + 15]);
      for (let a = 0; a < 2; a++) {
        let l = o - 23 + a * 41;
        ($m(n, l, r + 40, 1.04), i.push([l - 15, l + 15, r + 26, r + 57]));
      }
    } else if (kind === "light") {
      for (let o = 0; o < 5; o++)
        n.rod(
          [s, o * 5, r],
          [s, (o + 1) * 5, r],
          4.5 - o * 0.52,
          3.98 - o * 0.52,
          o % 2 ? 12602695 : 16379607,
          0,
          14,
          !0,
        );
      (n.rod([s, 25, r], [s, 25.65, r], 3.85, 3.85, Pn, 0, 13, !0),
        n.rod([s, 25.6, r], [s, 29, r], 1.88, 1.88, 16768133, 1, 11, !0),
        n.rod([s, 29, r], [s, 31.5, r], 3.32, 0.19, 13191483, 0, 12, !0),
        i.push([s - 4.4, s + 4.4, r - 4.4, r + 4.4]));
    } else {
      for (let o of [-1, 1])
        (n.box(s + 7 * o, 13, r, 1.15, 26, 1.4, 14853729),
          n.box(s + 7 * o, 21, r - 9, 1.1, 1.23, 34, 15378026),
          n.rod([s + o * 7, 25, r], [s + o * 7, 21, r - 26], 0.12, 0.12, Pn, 0, 4),
          n.box(s + o * 7, 25.96, r, 1.4, 0.26, 1.41, 16728393, 1),
          i.push([s + 7 * o - 0.75, s + 7 * o + 0.75, r - 0.71, r + 0.71]));
      n.box(s, 22, r, 19, 1.3, 2.15, 16237175);
      for (let o = 0; o < 6; o++) n.box(s - 8 + o * 3.2, 1.5, r + 10, 3, 3, 11, [4826779, 14570833, 16757848][o % 3]);
    }
  }
  function Jm(n, e, t, i, s, r, o, a) {
    let l = e - i * 0.5,
      c = e + i * 0.5,
      h = t + r * 0.5,
      d = t - r * 0.5,
      u = [4412021, 4808044, 6569828, 2442857][a],
      p = [Li, Gm, 16740261, 13038847][a];
    if (
      (n.q([l, 0, h], [c, 0, h], [c, s, h], [l, s, h], u, 2, [0, 0, i / 39, s / 51]),
      n.q([c, 0, d], [l, 0, d], [l, s, d], [c, s, d], u, 2, [0, 0, i / 39, s / 51]),
      n.q([c, 0, h], [c, 0, d], [c, s, d], [c, s, h], u, 2, [0, 0, r / 39, s / 51]),
      n.q([l, 0, d], [l, 0, h], [l, s, h], [l, s, d], u, 2, [0, 0, r / 39, s / 51]),
      n.box(e, s, t, i + 1, 0.96, r + 1, 12366521, 0, !0),
      s > 22)
    ) {
      if (
        (n.box(e, s + 1.6, t, i * 0.67, 3, r * 0.63, Pn),
        n.box(e, s + 0.28, t, i + 1.26, 0.17, r + 1.26, p, 1),
        a === 2)
      )
        for (let g of [l, c]) n.box(g, s * 0.58, h, 0.29, s * 0.823, 0.35, p, 1);
      if (o() > 0.5) for (let g = 6; g < s; g += 10) n.box(e, g, t, i + 0.6, 0.51, r + 0.57, 9472925);
    }
    (n.box(e, 2, t, i + 0.17, 3.97, r + 0.16, 7626101, 0, !0),
      n.box(e, 3.9, t, i + 0.76, 0.18, r + 0.76, p, 1),
      n.q([l + 1, 0.19, h + 0.13], [c - 1, 0.19, h + 0.13], [c - 1, 3.68, h + 0.13], [l + 1, 3.68, h + 0.13], p, 8, [
        0,
        0,
        i / 15,
        1,
      ]));
  }
  function Zm(n, e, t, i, s, r) {
    cortexTrunk(n, e, t, i);
    let seed = (Math.imul(Math.floor(e * 100), 73856093) ^ Math.imul(Math.floor(t * 100), 19349663)) >>> 0;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let k = 0; k < 12; k++) {
      let a = k * 2.39996,
        h = i * (0.48 + 0.42 * rand()),
        rad = i * (s ? 0.17 + 0.12 * rand() : 0.23 * (1 - k / 14));
      let x = e + Math.cos(a) * rad,
        z = t + Math.sin(a) * rad;
      n.rod([e, h * 0.69, t], [x, h, z], i * 0.012, 0.018, 0x786047, 10, 5);
      for (let j = 0; j < 5; j++) {
        let ang = a + j * 1.2566,
          w = i * (0.13 + 0.06 * rand()),
          y = h + (rand() - 0.5) * i * 0.16;
        let dx = Math.cos(ang) * w,
          dz = Math.sin(ang) * w;
        n.q(
          [x - dx, y - w * 0.7, z - dz],
          [x + dx, y - w * 0.7, z + dz],
          [x + dx * 0.8, y + w * 0.9, z + dz * 0.8],
          [x - dx * 0.8, y + w * 0.9, z - dz * 0.8],
          gt(0x527d35, 0.78 + 0.4 * rand()),
          12,
          [0, 0, 1, 1],
        );
      }
    }
  }
  function qm(n, e, t) {
    (n.rod([e, 0, t], [e, 36, t], 1.13, 0.58, 15784893, 0, 7), n.box(e, 36, t, 3.3, 2.11, 2.88, 15590097));
    for (let i = 0; i < 3; i++) {
      let s = (i * nn) / 3 + 0.44;
      n.tri(
        [e - Ye(s) * 1.32, 36 + Oe(s) * 1.32, t + 1.51],
        [e + Oe(s) * 16, 36 + Ye(s) * 16, t + 1.51],
        [e + Ye(s) * 0.671, 36 - Oe(s) * 0.671, t + 1.51],
        15723743,
      );
    }
  }
  function jm(n, e, t, i, s, r, o) {
    let a = r ? 9675701 : 8484484;
    for (let l of [-1, 1]) {
      let c = (i - 0.173) * l,
        h = [e.x + c * e.rx, 0.03, e.z + c * e.rz],
        d = [t.x + c * t.rx, 0.03, t.z + c * t.rz];
      (o ||
        (n.q(h, d, [d[0], 0.558, d[2]], [h[0], 0.558, h[2]], a),
        n.rod([h[0], 0.58, h[2]], [d[0], 0.58, d[2]], 0.067, 0.067, Pn, 0, 4),
        n.box(h[0], 0.62, h[2], 0.21, 0.085, 0.223, l > 0 ? 16765571 : Li, 1)),
        !o &&
          s % 3 === 0 &&
          (n.rod(h, [h[0], 6.79, h[2]], 0.122, 0.07, a, 0, 5),
          n.rod([h[0], 6.77, h[2]], [h[0] - 1.83 * e.rx * l, 7.23, h[2] - 1.83 * e.rz * l], 0.074, 0.081, Pn, 0, 4),
          n.box(h[0] - 1.83 * e.rx * l, 7.21, h[2] - 1.83 * e.rz * l, 0.52, 0.15, 0.49, Yr, 1)));
    }
  }
  function Qm(n, e, t) {
    let i = e.path[t],
      s = e.path[t + 1];
    if (!s) return;
    let r = sn(s.x - i.x, s.z - i.z),
      o = (i.z - s.z) / r,
      a = (s.x - i.x) / r,
      l = (c, h, d) => [i.x + o * c - a * d, h, i.z + a * c + o * d];
    for (let c of [-1, 1]) {
      (n.rod(l(c * 10.9, 0, 0), l(c * 8.1, 42, 0), 1.08, 0.867, 13879741, 0, 7, !0),
        n.rod(l(c * 10.25, 1.4, 0), l(c * 7.47, 40.75, 0), 0.095, 0.097, Li, 1, 4),
        n.rod(l(c * 8.4, 41, 0), l(c * 8.4, 42.7, 0), 0.24, 0.14, 16726395, 1, 6));
      for (let h of [-1, 1])
        for (let d = 1; d < 9; d++)
          n.rod(l(c * 8.8, 27 + 1.72 * d, 0), l(c * 9.48, 0.48, h * d * 10), 0.069, 0.055, 12236228, 0, 5);
    }
    (n.rod(l(-9.38, 30, 0), l(9.38, 30, 0), 0.88, 0.88, 16308418, 0, 6),
      n.rod(l(-8, 30.9, 0), l(8, 30.9, 0), 0.16, 0.15, Li, 1, 4));
  }
  var Jc = [
    [700, 988, "airport"],
    [86, 702, "light"],
    [1020, 408, "light"],
    [688, 1305, "light"],
    [910, 1023, "crane"],
    [124, 576, "crane"],
    [1046, 560, "crane"],
  ];
  function cortexShade(n) {
    let ctx = Wn(1024, 1024),
      tex = Xn(ctx),
      center = new Qe();
    tex.generateMipmaps = false;
    tex.minFilter = Lt;
    n.uni.canopy = { value: tex };
    n.uni.canopyPos = { value: center };
    const dot = Wn(128, 128),
      grad = dot.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(0,0,0,.91)");
    grad.addColorStop(0.52, "rgba(0,0,0,.67)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    dot.fillStyle = grad;
    dot.fillRect(0, 0, 128, 128);
    return (x, z, posts) => {
      center.set(x, z);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, 1024, 1024);
      ctx.setTransform(1, 0, 0, -1, 512 - x, 512 + z);
      const dab = (a, b, rx, rz, opacity) => {
        ctx.globalAlpha = opacity;
        ctx.drawImage(dot.canvas, a - rx, b - rz, 2 * rx, 2 * rz);
      };
      for (let [a, b, r, h] of posts) {
          if (Math.abs(a - x) > 590 || Math.abs(b - z) > 590) continue;
          if (r > 20) {
            dab(a + r * 0.23, b + r * 0.21, r * 1.34, r * 1.31, 0.57);
            dab(a, b, r * 1.09, r * 1.1, 0.57);
          } else if (h) {
            dab(a, b, 2.45, 2.45, 0.8);
            dab(a + h * 0.41, b + h * 0.36, h * 0.36, h * 0.34, 0.43);
            dab(a + h * 0.54, b + h * 0.43, h * 0.25, h * 0.29, 0.21);
          }
        }
      tex.needsUpdate = true;
    };
  }
  function cortexTuftAtlas() {
    let c = Wn(512, 256),
      r = cortexSeed(17, 11);
    for (let j = 0; j < 246; j++) {
      let x = r() * 506 + 3,
        y = 251 - r() * 8,
        h = 44 + r() * 195,
        bend = (r() - 0.5) * h * 0.93,
        w = 1.5 + r() * 4.8;
      let g = c.createLinearGradient(0, y, 0, y - h);
      let tone = 125 + Math.floor(r() * 65);
      g.addColorStop(0, "#3b3b3b");
      g.addColorStop(0.56, "rgb(" + tone + "," + tone + "," + tone + ")");
      g.addColorStop(1, "#f2f2f2");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x - w, y + 12);
      c.quadraticCurveTo(x - w * 0.42, y - h * 0.6, x + bend, y - h);
      c.quadraticCurveTo(x + w, y - h * 0.62, x + w, y + 12);
      c.fill();
    }
    return Xn(c);
  }
  function cortexMeadow(n) {
    const instanced = n.gfx.capabilities.isWebGL2 || n.gfx.extensions.has("ANGLE_instanced_arrays");
    const tuft = cortexTuftAtlas();
    const vertex = `
 attribute vec4 root,bend; attribute vec4 spray; uniform vec3 car;
 uniform float clock;
 uniform vec4 range;
 varying vec3 shade,wp;
 varying vec2 st;
 varying float fade;
 void main(){
  float t=position.y;
  vec3 p=root.xyz;
  vec2 tang=normalize(bend.xy);
  vec2 basis=vec2(-tang.y,tang.x);
  p.xz+=tang*spray.x+basis*spray.y;
  float d=distance(cameraPosition,p);
  float time=clock*1.85;
  float wave=.094*sin(time+p.x*.57+p.z*.39)+.038*sin(time*1.73+p.z*.89+p.x*1.82);
  float size=(1.-smoothstep(range.z,range.w,d));
  if(range.x>0.)size*=smoothstep(range.x,range.y,d);
  float h=root.w*size*spray.z;
  vec2 toCar=p.xz-car.xy;
  if(dot(toCar,toCar)<10.){
   vec2 axis=vec2(cos(car.z),sin(car.z));
   vec2 rel=abs(vec2(dot(toCar,axis),dot(toCar,vec2(axis.y,-axis.x))));
   h*=mix(.124,1.,smoothstep(-.08,.26,max(rel.x-1.,rel.y-2.22)));
  }
  vec2 side=bend.xy;
  float seed=clamp(abs(bend.w)+spray.w*.215,.0,1.);
  side=normalize(tang+spray.w*2.35*basis)*length(bend.xy);
  bool flower=bend.w<0.;
  #ifdef CLUSTER
   vec2 face=cameraPosition.xz-p.xz;
   side=normalize(vec2(-face.y,face.x)+.001)*length(side);
   p.xz+=side*position.x;
   p.x+=wave*h*t;
  #else
   vec2 dir=normalize(vec2(-side.y,side.x));
   p.xz+=side*position.x*position.z+dir*(bend.z*h*t*t);
   p.xz+=vec2(wave,.052*cos(time*.81+p.x*.89+p.z*.22))*h*t*t;
  #endif
  p.y+=h*t;
  float light=.69+.295*seed+.14*abs(normalize(side).x);
  float tip=t*t;
  vec3 base=mix(vec3(.088,.15,.044),vec3(.189,.255,.066),seed);
  vec3 top=mix(vec3(.184,.395,.093),vec3(.51,.658,.209),seed*seed);
  shade=mix(base,top,sqrt(t))*light;
  shade+=vec3(.061,.04,.008)*tip;
  #ifdef CLUSTER
    shade=mix(vec3(.173,.314,.084),vec3(.432,.522,.184),seed)*.99;
  #endif
  #ifdef BLOOM
   shade=mix(vec3(.99,.827,.38),vec3(1.,.985,.858),t);
  #endif
  st=vec2(position.x*.5+.5,t);
  wp=p;fade=size;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`;
    const fragment = `
 uniform float night;
 uniform sampler2D tufts,canopy;
 uniform vec2 canopyPos;
 varying vec3 shade,wp;
 varying vec2 st;
 varying float fade;
 void main(){
  vec3 c=shade;
  #ifdef CLUSTER
   vec4 tuft=texture2D(tufts,st);
   if(tuft.a<.34||fade<.04)discard;
   c*=.37+tuft.r*.98;
  #endif
  vec2 delta=(wp.xz-canopyPos)/1024.;
  float shadow=texture2D(canopy,.5+delta).r;
  shadow=mix(shadow,1.,smoothstep(.438,.498,max(abs(delta.x),abs(delta.y))));
  c*=mix(.41+.59*shadow,1.,night);
  c*=mix(vec3(1.,1.,.93),vec3(.31,.38,.56),night);
  float dist=distance(cameraPosition,wp);
  vec3 fog=mix(vec3(.65,.766,.84),vec3(.24,.216,.45),night);
  c=mix(c,fog,1.-exp(-.00034*max(0.,dist-20.)));
  gl_FragColor=vec4(c,1.);
 }`;
    let ranges = [
      [0, 0, 64, 82],
      [0, 0, 9, 15],
      [6, 11, 24, 36],
      [15, 26, 78, 110],
      [70, 100, 255, 300],
      [46, 64, 860, 1040],
    ];
    let materials = ranges.map(
      ([x, y, z, w], i) =>
        new Ot({
          side: Qt,
          defines: i >= 3 ? { CLUSTER: 1 } : {},
          uniforms: { ...n.uni, range: { value: { x, y, z, w } }, tufts: { value: tuft } },
          vertexShader: vertex,
          fragmentShader: fragment,
        }),
    );
    let bloom = new Ot({
      side: Qt,
      defines: { BLOOM: 1 },
      uniforms: materials[1].uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    const blades = [-1, 0, 1, 1, 0, 1, -1, 0.48, 0.76, 1, 0.48, 0.76, -1, 0.806, 0.38, 1, 0.806, 0.38, 0, 1, 0],
      tri = [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6];
    function field(layer, cx, cz, radius, roots, sway, flowers = false) {
      if (!roots.length) return null;
      let g = new tn(),
        mat = flowers ? bloom : materials[layer],
        p = blades,
        ind = tri;
      if (layer >= 3) {
        p = [-1, 0, 1, 1, 0, 1, -1, 1, 1, 1, 1, 1];
        ind = [0, 1, 2, 2, 1, 3];
      } else if (layer === 2) {
        p = [-1, 0, 1, 1, 0, 1, -1, 0.55, 0.67, 1, 0.55, 0.67, 0, 1, 0];
        ind = [0, 1, 2, 2, 1, 3, 2, 3, 4];
      } else if (flowers) {
        p = [];
        ind = [];
        for (let i = 0; i < 5; i++) {
          let a = (i * nn) / 5,
            j = i * 3;
          p.push(
            0,
            0.95,
            1,
            Math.cos(a),
            0.951 + 0.06 * Math.sin(a),
            1,
            Math.cos(a + 0.88),
            0.951 + 0.06 * Math.sin(a + 0.88),
            1,
          );
          ind.push(j, j + 1, j + 2);
        }
      }
      let multi = flowers ? 1 : [4, 8, 6, 1, 1, 1][layer];
      let spray = [];
      if (instanced && multi > 1) {
        let orig = p,
          faces = ind;
        p = [];
        ind = [];
        let radius = layer === 0 ? 0.072 : layer === 1 ? 0.196 : 0.374;
        for (let j = 0; j < multi; j++) {
          let a = j * 2.39996,
            r = Math.sqrt(j / multi) * radius;
          let start = p.length / 3;
          p.push(...orig);
          for (let k of faces) ind.push(k + start);
          for (let u = 0; u < orig.length; u += 3)
            spray.push(r * Math.cos(a), r * Math.sin(a), 1 + 0.2 * Math.sin(j * 11), Math.sin(a + 0.253));
        }
      } else for (let u = 0; u < p.length; u += 3) spray.push(0, 0, 1, 0);
      if (instanced) {
        g.setAttribute("spray", new Ft(spray, 4));
        g.isInstancedBufferGeometry = true;
        g.instanceCount = roots.length / 4;
        g.setAttribute("position", new Ft(p, 3));
        g.setIndex(ind);
        for (let [key, data] of [
          ["root", roots],
          ["bend", sway],
        ]) {
          let attribute = new Ft(data, 4);
          attribute.isInstancedBufferAttribute = true;
          attribute.meshPerAttribute = 1;
          g.setAttribute(key, attribute);
        }
      } else {
        let pos = [],
          attrs = [],
          values = [],
          ids = [],
          stride = layer === 1 ? 12 : layer == 2 ? 8 : 4;
        for (let j = 0; j < roots.length; j += stride) {
          let start = pos.length / 3;
          pos.push(...p);
          for (let a of ind) ids.push(a + start);
          for (let k = 0; k < p.length / 3; k++) {
            attrs.push(...roots.slice(j, j + 4));
            values.push(...sway.slice(j, j + 4));
          }
        }
        let neutral = new Float32Array((pos.length / 3) * 4);
        for (let j = 2; j < neutral.length; j += 4) neutral[j] = 1;
        g.setAttribute("spray", new Ft(neutral, 4));
        g.setAttribute("position", new Ft(pos, 3));
        g.setAttribute("root", new Ft(attrs, 4));
        g.setAttribute("bend", new Ft(values, 4));
        g.setIndex(ids);
      }
      g.computeBoundingSphere();
      g.boundingSphere.center.set(cx, cortexSurfaceH(cx, cz) + 0.55, cz);
      g.boundingSphere.radius = radius;
      let obj = new lt(g, mat);
      obj.renderOrder = 6;
      obj.userData.band = layer;
      obj.userData.limit = roots.length / 4;
      n.surfaces.add(obj);
      return obj;
    }
    let town = new Map(),
      townPatches = [];
    for (let { x, z, y, w, d, count, height } of cortexBeds) {
      let a = Math.floor(x / 60),
        b = Math.floor(z / 60),
        key = Co(a, b);
      if (!town.has(key))
        town.set(key, { x: a * 60 + 30, z: b * 60 + 30, roots: [], sway: [], clumps: [], widths: [] });
      let { roots, sway, clumps, widths } = town.get(key),
        rand = cortexSeed(x, z, 111),
        small = w < 5;
      let total = small && instanced ? 228 : Math.ceil((small ? count : count * 3) / (instanced ? 4 : 1));
      for (let i = 0; i < (small ? 13 : 1450); i++) {
        let rw = small ? 0.295 : 0.88,
          px = x + (rand() - 0.5) * (w - rw),
          pz = z + (rand() - 0.5) * (d - rw);
        clumps.push(px, y, pz, height * (0.68 + rand() * 0.31));
        widths.push(rw, 0, 0.4, 0.2 + rand() * 0.54);
      }
      for (let i = 0; i < total; i++) {
        let dx = (rand() - 0.5) * (w - 0.073),
          dz = (rand() - 0.5) * (d - 0.073),
          k = rand() * nn;
        if (small && instanced) {
          dx = (((i % 12) + 0.13 + 0.74 * rand()) / 12 - 0.5) * (w - 0.038);
          dz = ((Math.floor(i / 12) + 0.13 + 0.74 * rand()) / 19 - 0.5) * (d - 0.038);
        }
        let tone = 0.08 + 0.86 * rand(),
          h =
            height *
            (0.38 + 0.61 * rand()) *
            (small ? 0.93 + 0.13 * Math.cos(dx * 7 + dz * 3) : 0.72 + 0.24 * Math.cos(dx * 0.39 + dz * 0.63));
        let width = small ? 0.012 + 0.011 * rand() : 0.018 + 0.018 * rand();
        let lean = (small ? 0.17 : 0.27) + rand() * (small ? 0.38 : 0.65);
        if (small && Math.abs(dx) > 0.58) lean *= 0.61;
        roots.push(x + dx, y, z + dz, h);
        sway.push(Math.cos(k) * width, Math.sin(k) * width, lean, tone);
      }
    }
    for (let b of town.values()) {
      townPatches.push(field(0, b.x, b.z, 66, b.roots, b.sway), field(5, b.x, b.z, 66, b.clumps, b.widths));
    }
    town.clear();
    const tiles = new Map();
    function build(ix, iz, layer, step, density) {
      const x0 = ix * step,
        z0 = iz * step,
        x = x0 + step * 0.5,
        z = z0 + step * 0.5,
        rad = step * 0.715 + 4;
      let grass = [],
        shape = [],
        flowers = [],
        petals = [],
        objects = [];
      if (Xt(x0, z0) && Xt(x0 + step, z0 + step)) return objects;
      const rand = cortexSeed(ix, iz, layer * 851);
      const segments = (Zs.get(bh(x, z)) || []).filter(
        (s) => Math.abs(x - s.a.x) < rad + s.L + s.road.width && Math.abs(z - s.a.z) < rad + s.L + s.road.width,
      );
      const peaks = Sn.filter((m) => m[2] > 20 && Math.abs(x - m[0]) < rad + m[2] && Math.abs(z - m[1]) < rad + m[2]);
      if (peaks.some((m) => Math.hypot(x - m[0], z - m[1]) < m[2] - rad - 1)) return objects;
      const nearCorners = [];
      for (let a = Math.floor((x0 - 6) / 144); a <= Math.floor((x0 + step + 6) / 144); a++)
        for (let b = Math.floor((z0 - 6) / 144); b <= Math.floor((z0 + step + 6) / 144); b++) {
          let list = cortexCorners.get(Co(a, b));
          if (list)
            for (let v of list)
              if (Math.abs(v[0] - x) < step * 0.5 + 6 && Math.abs(v[1] - z) < step * 0.5 + 6) nearCorners.push(v);
        }
      const walls = rn.filter((q) => q[0] < x0 + step && q[1] > x0 && q[2] < z0 + step && q[3] > z0);
      const samples = Math.round((step * step * density) / (instanced ? [1, 8, 6, 1, 1][layer] : 1));
      for (let j = 0; j < samples; j++) {
        let px = x0 + rand() * step,
          pz = z0 + rand() * step,
          tone = rand(),
          a = rand() * nn,
          span = rand(),
          size = rand(),
          v = rand();
        if (Xt(px, pz) || !on(px, pz)) continue;
        let gz0 = cortexZone(px, pz);
        if (gz0 === 11 || gz0 === 13 || gz0 === 4 || gz0 === 9 || (gz0 === 1 && size > 0.15) || cortexSlope(px, pz) > 0.62) continue;
        // little grass on the shaded forest floor
        if (cortexForestAt(px, pz) > 0.42 + 0.5 * v) continue;
        if (peaks.length && peaks.some((m) => (px - m[0]) ** 2 + (pz - m[1]) ** 2 < (m[2] - 0.16) ** 2)) continue;
        let gx = 993.5 + px * 0.1,
          gz = 757.5 + pz * 0.1,
          X = Math.floor(gx),
          Z = Math.floor(gz),
          k = (X + Z * 1202) * 4;
        let fx = gx - X,
          fz = gz - Z;
        if (Pt[k + 1] > 128) continue;
        let sand =
          ((1 - fx) * Pt[k + 2] + fx * Pt[k + 6]) * (1 - fz) + ((1 - fx) * Pt[k + 4810] + fx * Pt[k + 4814]) * fz;
        if (sand > rand() * 222 + 14) continue;
        let edge = 10;
        for (let r of segments) {
          let X = px - r.a.x,
            Z = pz - r.a.z,
            t = Math.min(1, Math.max(0, (X * r.dx + Z * r.dz) / (r.L * r.L)));
          let dist2 = (X - r.dx * t) ** 2 + (Z - r.dz * t) ** 2;
          if (dist2 < (r.road.width + 3.7) ** 2) edge = Math.min(edge, Math.sqrt(dist2) - r.road.width);
        }
        if (edge < (layer === 1 ? 0.233 : layer === 2 ? 0.411 : layer === 3 ? 0.42 : 1.28)) continue;
        if (edge < 3.7 && nearCorners.length && cortexAtCorner(px, pz, nearCorners)) continue;
        if (walls.length && walls.some((b) => px > b[0] && px < b[1] && pz > b[2] && pz < b[3])) continue;
        let patch = Math.sin(px * 0.71 + pz * 0.42) * Math.sin(pz * 0.73) + 0.6 * Math.sin(px * 0.19 - pz * 0.15),
          fringe = Math.min(1, 0.34 + edge * 0.85);
        let h = (0.36 + 0.53 * size) * (0.93 + 0.15 * patch) * fringe;
        let width =
          layer === 1
            ? 0.009 + 0.014 * span
            : layer === 2
              ? 0.024 + 0.026 * span
              : layer === 3
                ? 0.73 + 0.38 * span
                : 1.95 + 0.84 * span;
        let lean = (0.28 + 0.66 * v) * fringe;
        if (layer > 2) {
          h = (0.75 + 0.2 * size) * (0.9 + 0.108 * patch);
          width = Math.min(width, edge - 0.07);
        }
        let dx = Math.cos(a),
          dz = Math.sin(a);
        let gy = cortexSurfaceH(px, pz);
        grass.push(px, gy + 0.009, pz, h);
        shape.push(dx * width, dz * width, lean, Un(tone * 0.79 + 0.086 + 0.102 * patch, 0, 1));
        if (layer === 1 && tone < (instanced ? 0.0065 : 0.0011) && h > 0.54) {
          flowers.push(px - dz * lean * h, gy + 0.01, pz + dx * lean * h, h + 0.052);
          petals.push(0.052, 0.021, 0.016, 0.3);
        }
      }
      if (grass.length) objects.push(field(layer, x, z, rad, grass, shape));
      if (flowers.length) objects.push(field(1, x, z, rad, flowers, petals, true));
      return objects;
    }
    let oldX = Infinity,
      oldZ = Infinity;
    return (x, z) => {
      let bx = Math.floor(x / 3),
        bz = Math.floor(z / 3);
      if (oldX === bx && oldZ === bz) return;
      oldX = bx;
      oldZ = bz;
      let visible = new Set();
      for (let o of townPatches) {
        let ctr = o.geometry.boundingSphere.center,
          dist = Math.hypot(ctr.x - x, ctr.z - z);
        o.visible = o.userData.band === 0 ? dist < 150 : dist < 1110;
        if (o.visible && instanced && o.userData.band === 0)
          o.geometry.instanceCount = Math.floor(o.userData.limit * Un((138 - dist) / 43, 0.16, 1));
      }
      for (let [level, side, radius, density] of [
        [1, 8, 16, 150],
        [2, 16, 36, 19],
        [3, 32, 104, 1.0],
        [4, 64, 270, 0.13],
      ]) {
        let cx = Math.floor(x / side),
          cz = Math.floor(z / side),
          limit = Math.ceil(radius / side) + 1;
        for (let dx = -limit; dx <= limit; dx++)
          for (let dz = -limit; dz <= limit; dz++) {
            let kx = cx + dx,
              kz = cz + dz,
              dist = Math.hypot((kx + 0.5) * side - x, (kz + 0.5) * side - z);
            if (dist > radius + side * 0.71 || dist < ranges[level][0] - side * 0.72 - 10) continue;
            let key = level + "/" + kx + "/" + kz;
            visible.add(key);
            if (!tiles.has(key)) tiles.set(key, build(kx, kz, level, side, density));
            for (let obj of tiles.get(key)) {
              obj.visible = dist < ranges[level][3] + side * 0.72 + 2;
              if (instanced && obj.visible) {
                let maxCount = obj.userData.limit,
                  quality = n.uni.cortexDetail?.value || 1;
                obj.geometry.instanceCount = Math.max(1, Math.ceil(maxCount * (level < 3 ? quality : 1)));
              }
            }
          }
      }
      for (let [key, row] of tiles)
        if (!visible.has(key)) {
          for (let o of row) {
            o.removeFromParent();
            o.geometry.dispose();
          }
          tiles.delete(key);
        }
    };
  }
  function Zc(n) {
    let e = new ds(Pt, 1202, 1536);
    ((e.magFilter = e.minFilter = Lt), (e.needsUpdate = !0), (n.uni.island.value = e));
    let shade = cortexShade(n),
      forest = cortexForest(n),
      t = Wm(),
      i = new Map(),
      s = rn.length,
      r = Sn.length,
      o = null,
      a = null,
      shadeX = Infinity,
      shadeZ = Infinity;
    function l(h, d) {
      let u = Co(h, d),
        p = h * hi,
        g = d * hi,
        treeHeight = 0,
        v = (Math.imul(h + 145, 7357181) ^ Math.imul(d + 513, 274313)) >>> 0,
        m = () => ((v = (Math.imul(v, 1664525) + 1013904223) >>> 0), v / 4294967296),
        f = new ht(),
        y = [],
        x = [],
        _ = t.get(u) || [],
        M = _.length ? Xm(_, n) : null;
      for (let [S, L, kind] of Jc) {
        let { x: b, z: A } = Ln(S, L);
        ut(b / hi) === h && ut(A / hi) === d && ((f.yo = cortexSurfaceH(b, A)), Ym(f, S, L, y, kind), (f.yo = 0));
      }
      for (let { a: S, road: b, idx: A, cross: crossing, start: st } of _) {
        let P = b.width,
          H = b.type === 1;
        if (Xt(S.x, S.z)) continue;
        let ry = b.yAt(st);
        if (b.type === 3) {
          f.yo = ry;
          for (let R of [-1, 1]) f.box(S.x + R * S.rx * 17, 0.121, S.z + R * S.rz * 17, 0.31, 0.18, 0.31, Li, 1);
          f.yo = 0;
        } else if (!crossing && A % 3 === 1 && b.type !== 4)
          for (let R of [-1, 1]) {
            let I = S.x + R * S.rx * (P + 1.67),
              F = S.z + R * S.rz * (P + 1.67),
              Z = fn(I, F);
            if (!on(I, F) || (Z && Z.d < Z.seg.road.width + 0.7)) continue;
            let gy = cortexSurfaceH(I, F);
            if (Math.abs(gy - ry) > 1.4) continue;
            f.yo = gy;
            (f.rod([I, 0, F], [I, H ? 6.35 : 1.15, F], 0.119, 0.076, Pn, 0, 5),
              f.box(I, H ? 6.36 : 1.16, F, 0.258, 0.16, 0.269, R === 1 ? Yr : Li, 1));
            if (H) {
              let V = [I - S.rx * R * 1.514, 6.89, F - S.rz * R * 1.514];
              (f.rod([I, 6.31, F], V, 0.069, 0.071, Pn, 0, 4), f.box(...V, 0.57, 0.136, 0.38, Yr, 1));
            }
            f.yo = 0;
          }
      }
      for (let S = 0; S < 100; S++) {
        let L = p + ((S % 10) + 0.13 + m() * 0.74) * 32,
          b = g + (ut(S / 10) + 0.13 + m() * 0.74) * 32,
          A = ut(994 + L / 10),
          P = ut(758 + b / 10);
        if ((L > -269 && L < 508 && Ie(b) < 516) || !on(L, b) || Jc.some(([G, j]) => Ie(A - G) < 11 && Ie(P - j) < 9)) continue;
        let zone = cortexZone(L, b),
          V = fn(L, b),
          O = V ? V.d - V.seg.road.width : 102;
        if (O < 4) continue;
        if (zone === 3 && S % 2 === 0 && O > 19 && on(L - 14, b) && on(L + 14, b) && cortexSlope(L, b) < 0.4) {
          let G = 16 + m() * 10,
            j = 14 + m() * 8,
            ne = (7 + m() ** 2 * 91) * (Math.hypot(L - 230, b) < 2400 ? 1 : 0.32);
          f.yo =
            Math.min(
              cortexSurfaceH(L - G / 2, b - j / 2),
              cortexSurfaceH(L + G / 2, b - j / 2),
              cortexSurfaceH(L - G / 2, b + j / 2),
              cortexSurfaceH(L + G / 2, b + j / 2),
            ) - 0.25;
          (Jm(f, L, b, G, ne, j, m, ut(m() * 4)), y.push([L - G * 0.5, L + G * 0.5, b - j * 0.5, b + j * 0.5]));
          f.yo = 0;
        } else if (zone === 1 && O > 30 && m() < 0.014) {
          f.yo = cortexSurfaceH(L, b);
          (qm(f, L, b), x.push([L, b, 1.1]));
          f.yo = 0;
        } else if (zone === 3 && m() < 0.2 && !y.some((w) => L > w[0] - 6 && L < w[1] + 6 && b > w[2] - 6 && b < w[3] + 6)) {
          f.yo = cortexSurfaceH(L, b);
          Zm(f, L, b, (treeHeight = 5 + m() * 7), m() < 0.68, 0);
          x.push([L, b, Math.max(0.24, treeHeight * 0.034), treeHeight]);
          f.yo = 0;
        }
      }
      let E = f.i.length ? f.mesh(n.material) : null;
      return (E && n.world.add(E), { i: h, j: d, mesh: E, strip: M, walls: y, posts: x });
    }
    function c(h) {
      h && (h.removeFromParent(), h.geometry.dispose());
    }
    return (h, d) => {
      let u = ut(h / hi),
        p = ut(d / hi);
      if (!(u === o && p === a)) {
        ((o = u), (a = p));
        for (let [g, v] of i) (Ie(v.i - u) > 2 || Ie(v.j - p) > 2) && (c(v.mesh), c(v.strip), i.delete(g));
        ((rn.length = s), (Sn.length = r));
        for (let g = u - 2; g <= u + 2; g++)
          for (let v = p - 2; v <= p + 2; v++) {
            let m = Co(g, v);
            (i.has(m) || i.set(m, l(g, v)),
              Ie(g - u) <= 1 && Ie(v - p) <= 1 && (rn.push(...i.get(m).walls), Sn.push(...i.get(m).posts)));
          }
      }
      forest.update(h, d);
      if ((h - shadeX) ** 2 + (d - shadeZ) ** 2 > 90 ** 2) {
        shadeX = h;
        shadeZ = d;
        let posts = forest.near(h, d, 330);
        for (let v of i.values()) for (let q of v.posts) q[3] && posts.push(q);
        shade(h, d, posts);
      }
    };
  }
  var dt = 1117981,
    jr = 2565427,
    Qr = 13357279,
    Gn = 16713510,
    Km = 16724526,
    _s = 12905727,
    Kr = [7419598, 15611202, 1556938, 16752168, 15525339, 2105137, 1541612, 14497149],
    qc = 3023152;
  function Qc(n, e, t, i, s, r = !1) {
    let o = r ? 4399132 : 1840161;
    (n.rod([e, t - 0.19, i], [e, t - 0.035, i], 0.063, 0.065, s, 0, 9),
      n.oval(e, t, i, 0.096, 0.133, 0.11, s, 0, 13, 9),
      n.oval(e, t + 0.063, i + 0.012, 0.106, 0.097, 0.116, o, 0, 12, 7),
      n.oval(e, t + 0.026, i + 0.072, 0.091, 0.099, 0.058, o, 0, 10, 7));
    for (let a of [-1, 1])
      (n.oval(e + a * 0.093, t, i, 0.018, 0.032, 0.021, s, 0, 6, 4),
        n.oval(e + a * 0.045, t + 0.012, i - 0.098, 0.052, 0.029, 0.016, 2103334, 5, 8, 4));
    (n.box(e, t + 0.017, i - 0.109, 0.056, 0.011, 0.011, dt),
      n.oval(e, t - 0.016, i - 0.104, 0.017, 0.024, 0.022, s, 0, 6, 4),
      r &&
        (n.oval(e, t + 0.119, i + 0.125, 0.072, 0.069, 0.093, o, 0, 8, 6),
        n.rod([e, t + 0.121, i + 0.164], [e - 0.08, t - 0.157, i + 0.237], 0.049, 0.018, o, 0, 9)));
  }
  function jc(n, e) {
    let t = e * 0.398,
      i = 1.14,
      s = 0.165,
      r = e < 0 ? 13139284 : 13933692,
      o = e < 0 ? 2721675 : 14717314;
    (Qc(n, t, i, s, r, e > 0), n.oval(t, 0.838, 0.182, 0.226, 0.239, 0.136, o, 0, 16, 9));
    for (let a of [-1, 1]) {
      let l = [t + a * 0.17, 0.924, 0.173],
        c = [t + a * 0.237, 0.79, -0.029],
        h = e < 0 ? [t + a * 0.143, 0.929, -0.216] : [t + a * 0.115, 0.676, -0.181];
      (n.rod(l, c, 0.092, 0.064, o, 0, 9),
        n.rod(c, h, 0.053, 0.035, r, 0, 8),
        n.oval(...h, 0.047, 0.05, 0.046, r, 0, 8, 5));
    }
  }
  function eg(n) {
    let e = new ht(),
      t = 36,
      i = (r, o, a) => [r, 0 + o * Ye(a), o * Oe(a)];
    function s(r, o, a, l, c, h = 0) {
      for (let d = 0; d < t; d++) {
        let u = (d * nn) / t,
          p = ((d + 1) * nn) / t;
        e.q(i(r, o, u), i(r, o, p), i(a, l, p), i(a, l, u), c, h);
      }
    }
    (s(-0.167, 0.318, 0.098, 0.352, 1381660),
      s(0.098, 0.352, 0.143, 0.332, 2301994),
      s(0.143, 0.332, 0.155, 0.272, 1381148),
      s(0.155, 0.272, 0.143, 0.247, Qr, 6),
      s(0.143, 0.247, 0.071, 0.24, 3749188),
      s(0.059, 0.242, 0.059, 0, jr),
      s(0.065, 0.219, 0.065, 0.08, 5789544),
      e.box(0.079, 0, -0.165, 0.053, 0.218, 0.07, 16202546));
    for (let r = 0; r < 10; r++) {
      let o = (r * nn) / 10,
        a = o + (r % 2 === 0 ? 0.13 : -0.08);
      e.q(
        i(0.166, 0.051, o - 0.25),
        i(0.166, 0.051, o + 0.18),
        i(0.145, 0.251, a + 0.059),
        i(0.145, 0.251, a - 0.056),
        12170953,
        6,
      );
    }
    return (
      e.rod([0.13, 0, 0], [0.174, 0, 0], 0.077, 0.067, 4802898, 6, 12, !0),
      e.rod([0.174, 0, 0], [0.178, 0, 0], 0.035, 0.029, Qr, 6, 12, !0),
      e.mesh(n)
    );
  }
  function qr(n, e, t, i) {
    let s = e.length,
      r = e[0].length,
      o = (a, l) => new z(...e[Un(a, 0, s - 1)][Un(l, 0, r - 1)]);
    for (let a = 0; a < s; a++)
      for (let l = 0; l < r; l++) {
        let c = o(a + 1, l)
            .sub(o(a - 1, l))
            .cross(o(a, l + 1).sub(o(a, l - 1)))
            .normalize(),
          h = n.v(e[a][l], t, i, c.toArray());
        a && l && n.i.push(h - r - 1, h - r, h, h - r - 1, h, h - 1);
      }
  }
  function vs(n, e, t, i, s = 1, r = 6) {
    for (let o = 1; o < e.length; o++) n.rod(e[o - 1], e[o], t, t, i, s, r);
  }
  function Lo(n, e = 7814602, t = !1, i = !0) {
    let s = new ht(),
      r = new xt(),
      o = new xt(),
      a = [],
      l = i ? 4 : 4.25,
      c = (_) => Math.exp(-(((Ie(_) - 1.396) / 0.51) ** 2)),
      h = (_) => pt(0, (Ie(_) - 1.76) / 0.46),
      d = (_) => 0.95 + 0.058 * c(_) - 0.118 * h(_) ** 2 + 0.038 * pt(0, _ / 2.22),
      u = (_) => 0.839 + 0.071 * c(_) + (0.05 * _) / 2.22 - 0.079 * h(_) ** 2,
      p = Array.from({ length: 129 }, (_, M) => Tt(-2.21, 2.21, M / 128)),
      g = (_) => {
        let M = Ie(Ie(_) - 1.396);
        return M < 0.399 ? 0.35 + Wc(pt(0, 0.399 ** 2 - M * M)) : 0.162 + 0.059 * h(_);
      };
    for (let _ of [-1, 1]) {
      let M = [];
      for (let E of p) {
        let S = d(E) * _,
          L = u(E),
          b = g(E),
          A = 0.012 + 0.039 * c(E);
        M.push([
          [S * 0.927, b, E],
          [S * 0.977, Tt(b, L, 0.088), E],
          [S * 0.98, Tt(b, L, 0.291), E],
          [S * 1.002, Tt(b, L, 0.661), E],
          [S * 1.008, Tt(b, L, 0.777), E],
          [S * 0.99, Tt(b, L, 0.936), E],
          [S * 0.949, L, E],
          [S * 0.868, L + A, E],
          [S * 0.796, L + A * 0.57, E],
          [S * 0.728, L + 0.002, E],
        ]);
      }
      qr(s, M, e, l);
      for (let E of [-1, 1]) {
        let S = [];
        for (let L = 0; L <= 24; L++) {
          let b = (L * bt) / 24,
            A = E * 1.396 + 0.393 * Ye(b);
          S.push([_ * d(A) * 0.981, 0.35 + 0.393 * Oe(b), A]);
        }
        (vs(s, S, 0.02, dt, 0, 4), s.oval(0.835 * _, 0.355, E * 1.396, 0.137, 0.39, 0.394, dt, 0, 12, 7));
      }
      (s.box(_ * 0.94, 0.176, 0.005, 0.127, 0.079, 1.994, 1775650),
        s.box(0.967 * _, 0.228, 0.012, 0.061, 0.037, 1.974, e, l),
        vs(
          s,
          [
            [_ * 0.966, 0.73, -0.85],
            [_ * 0.966, 0.686, -0.802],
            [_ * 0.954, 0.34, -0.68],
            [_ * 0.954, 0.294, 0.44],
            [_ * 0.984, 0.463, 0.661],
            [_ * 0.991, 0.765, 0.712],
          ],
          0.008,
          dt,
          0,
          4,
        ),
        s.box(0.98 * _, 0.701, 0.445, 0.032, 0.034, 0.19, 6577520, 6),
        s.rod([_ * 0.846, 0.83, -0.655], [_ * 1.015, 0.959, -0.574], 0.022, 0.029, dt, 0, 7),
        s.oval(_ * 1.058, 0.973, -0.592, 0.13, 0.057, 0.078, e, l, 13, 7),
        s.oval(_ * 1.059, 0.968, -0.551, 0.116, 0.047, 0.046, 10064063, 6, 11, 5));
    }
    for (let _ of [!1, !0]) {
      let M = [];
      for (let E = 0; E <= 24; E++) {
        let S = _ ? Tt(0.618, 2.21, E / 24) : Tt(-2.21, -0.821, E / 24),
          L = u(S);
        M.push(
          Array.from({ length: 17 }, (b, A) => {
            let P = A / 8 - 1;
            return [0.731 * d(S) * P, L + 0.022 * (1 - P * P) + 0.002, S];
          }),
        );
      }
      qr(s, M, e, l);
    }
    (s.box(0, 0.463, 0, 1.62, 0.476, 3.98, dt),
      s.box(0, 0.615, 0, 1.58, 0.295, 1.73, dt),
      s.box(0, 0.82, 0.581, 1.569, 0.16, 0.125, qc));
    for (let _ of [-1, 1])
      (s.oval(_ * 0.396, 0.849, 0.404, 0.236, 0.206, 0.096, qc, 0, 14, 8),
        s.oval(_ * 0.396, 1.042, 0.421, 0.146, 0.128, 0.085, dt, 0, 14, 8),
        s.rod([_ * 0.752, 0.827, -0.884], [_ * 0.673, 1.316, -0.376], 0.044, 0.034, jr, 6, 9),
        s.rod([_ * 0.735, 0.861, -0.876], [_ * 0.68, 1.316, -0.388], 0.028, 0.022, dt, 0, 7));
    (s.box(0, 0.853, -0.634, 1.482, 0.103, 0.24, 3287353),
      s.q([-0.755, 0.85, -0.861], [0.755, 0.85, -0.861], [0.666, 1.31, -0.381], [-0.666, 1.31, -0.381], 16777215, 5),
      s.rod([-0.681, 1.31, -0.384], [0.681, 1.31, -0.384], 0.032, 0.032, jr, 0, 9));
    let v = [];
    for (let _ = 0; _ <= 22; _++) {
      let M = (_ * nn) / 22;
      v.push([-0.398 + 0.172 * Ye(M), 0.886 + 0.152 * Oe(M), -0.242 + 0.044 * Oe(M)]);
    }
    if ((vs(s, v, 0.017, dt, 0), s.rod([-0.398, 0.89, -0.222], [-0.398, 0.818, -0.472], 0.069, 0.055, 4865863), t)) {
      let _ = [];
      for (let E = 0; E <= 16; E++) {
        let S = Tt(-0.398, 1.169, E / 16);
        _.push(
          Array.from({ length: 11 }, (L, b) => {
            let A = b / 5 - 1;
            return [A * (0.661 + (0.06 * E) / 16), 1.355 - 0.048 * A * A - 0.495 * pt(0, S - 0.166) ** 1.77, S];
          }),
        );
      }
      qr(s, _, e, l);
      let M = [];
      for (let E = 0; E < 15; E++) {
        let S = Tt(0.394, 1.113, E / 14);
        M.push(
          Array.from({ length: 15 }, (L, b) => {
            let A = (b / 7 - 1) * 0.904;
            return [A * (0.661 + (0.06 * (S + 0.398)) / 1.567), 1.365 - 0.048 * A * A - 0.495 * (S - 0.166) ** 1.77, S];
          }),
        );
      }
      qr(s, M, 16777215, 5);
      for (let E of [-1, 1])
        (s.q(
          [E * 0.79, 0.83, -0.877],
          [E * 0.79, 0.85, 0.832],
          [E * 0.685, 1.311, 0.462],
          [E * 0.661, 1.321, -0.38],
          dt,
          5,
        ),
          s.tri([E * 0.681, 1.31, 0.35], [E * 0.751, 0.85, 0.598], [E * 0.775, 0.876, 1.16], e, l));
    } else jc(s, 1);
    for (let _ of [-1, 1]) {
      let M = d(_ * 2.21),
        E = u(_ * 2.21),
        S = [
          [0.188, M * 0.91, 2.16],
          [0.276, M * 0.988, 2.218],
          [0.473, M * 0.997, 2.231],
          [0.58, M * 1.018, 2.252],
          [E - 0.047, M * 1.015, 2.24],
          [E + 0.02, M * 0.963, 2.195],
        ];
      for (let L = 1; L < S.length; L++) {
        let [b, A, P] = S[L - 1],
          [H, Y, R] = S[L];
        s.q([-A, b, _ * P], [A, b, _ * P], [Y, H, _ * R], [-Y, H, _ * R], e, l);
      }
      s.box(0, 0.173, _ * 2.083, M * 2.057, 0.084, 0.339, dt);
    }
    (s.box(0, 0.359, 2.223, 1.18, 0.26, 0.047, 2956082),
      s.box(0, 0.342, 2.248, 0.493, 0.179, 0.015, 2696502),
      s.q(
        [-0.217, 0.273, 2.26],
        [0.217, 0.273, 2.26],
        [0.217, 0.404, 2.26],
        [-0.217, 0.404, 2.26],
        16768969,
        3,
        Pi(26),
      ),
      s.box(0, 0.252, 2.239, 1.54, 0.115, 0.085, dt));
    for (let _ = -0.44; _ < 0.5; _ += 0.146) s.box(_, 0.171, 2.211, 0.022, 0.118, 0.147, dt);
    (s.box(0, 0.677, 2.253, 1.704, 0.151, 0.038, 3280420), s.box(0, 0.68, 2.277, 1.515, 0.021, 0.013, Gn, 7));
    for (let _ of [-1, 1]) {
      (s.box(0.556 * _, 0.717, 2.278, 0.515, 0.033, 0.011, Gn, 7),
        vs(
          s,
          [
            [_ * 0.858, 0.721, 2.251],
            [_ * 0.807, 0.711, 2.279],
            [_ * 0.751, 0.636, 2.279],
            [_ * 0.714, 0.623, 2.279],
            [_ * 0.38, 0.623, 2.275],
          ],
          0.019,
          Km,
          7,
          7,
        ),
        vs(
          s,
          [
            [_ * 0.835, 0.714, 2.26],
            [_ * 0.913, 0.732, 2.121],
            [_ * 0.949, 0.742, 2.039],
          ],
          0.019,
          Gn,
          7,
        ),
        s.box(0.718 * _, 0.428, 2.241, 0.223, 0.034, 0.01, 11735335, 1),
        s.box(0.627 * _, 0.281, 2.207, 0.422, 0.152, 0.081, dt));
      for (let M of [-1, 1]) {
        let E = 0.661 * _ + 0.091 * M;
        (s.rod([E, 0.26, 2.147], [E, 0.26, 2.302], 0.073, 0.083, Qr, 6, 16, !0),
          s.rod([E, 0.26, 2.302], [E, 0.26, 2.307], 0.063, 0.064, 657425, 0, 16, !0));
      }
      for (let M = 0; M < 7; M++)
        s.rod(
          [_ * 0.148, 0.949 - M * 0.002, 1.306 + M * 0.049],
          [_ * 0.61, 0.939 - M * 0.002, 1.306 + M * 0.049],
          0.012,
          0.015,
          jr,
          0,
          5,
        );
      (s.box(_ * 0.62, 0.524, -2.251, 0.376, 0.121, 0.051, dt),
        s.box(_ * 0.624, 0.555, -2.285, 0.35, 0.038, 0.022, _s, 1),
        s.box(_ * 0.694, 0.503, -2.286, 0.202, 0.027, 0.023, _s, 1),
        vs(
          s,
          [
            [_ * 0.786, 0.564, -2.281],
            [_ * 0.887, 0.606, -2.132],
            [_ * 0.906, 0.634, -2.082],
          ],
          0.024,
          _s,
          1,
        ));
    }
    s.box(0, 0.335, -2.25, 1.38, 0.167, 0.075, dt);
    for (let _ = 0; _ < 4; _++) s.box(0, 0.267 + _ * 0.035, -2.291, 1.32, 0.012, 0.01, 5326946);
    (s.box(0, 0.832, 2.139, 1.65, 0.041, 0.153, e, l),
      s.box(0, 0.817, 2.216, 1.68, 0.014, 0.021, 3351605),
      s.box(0, 0.794, 2.246, 0.514, 0.013, 0.027, Gn, 7));
    let m = new ht();
    jc(m, -1);
    let f = m.mesh(n);
    (o.add(f), o.add(s.mesh(n)), r.add(o));
    let y = eg(n);
    for (let _ of [-1, 1])
      for (let M of [-1, 1]) {
        let E = y.clone(),
          S = new xt();
        (S.position.set(_ * 0.846, 0.355, M * 1.396),
          (E.rotation.y = _ === 1 ? 0 : bt),
          S.add(E),
          r.add(S),
          a.push({ rim: E, w: S, front: M < 0 }));
      }
    let x = Ci([
      [-0.692, 0.676, 2.31, 0.775, Gn, 0.88],
      [0.692, 0.676, 2.31, 0.775, Gn, 0.88],
      [0, 0.672, 2.324, 0.49, Gn, 0.466],
      [-0.65, 0.54, -2.3, 1.34, _s, 0.58],
      [0.65, 0.54, -2.3, 1.34, _s, 0.58],
    ]);
    return (r.add(x), { group: r, body: o, person: f, wheels: a });
  }
  function Kc(n, e, t) {
    let i = new ht(),
      s = t ? 0.96 : 0.89,
      r = t ? 1.68 : 1.385;
    (i.box(0, 0.52, 0, s * 2, 0.65, 4.21, e, 4.25), i.box(0, 0.78, 0, s * 1.96, 0.223, 4.12, e, 4.25));
    let o = t ? 1.81 : 1.34;
    (i.q([-s, 0.84, 1.735], [s, 0.84, 1.735], [s * 0.83, r, o - 0.39], [-s * 0.83, r, o - 0.39], dt, 5),
      i.q([-s, 0.84, -1.43], [s, 0.84, -1.43], [s * 0.83, r, -0.749], [-s * 0.83, r, -0.749], dt, 5),
      i.box(0, r, (o - 1.139) / 2, 1.69 * s, 0.1, o + 0.39, e, 4.25));
    for (let a of [-1, 1]) {
      i.q([s * a, 0.84, -1.43], [s * a, 0.84, 1.735], [s * a * 0.83, r, o - 0.39], [s * a * 0.83, r, -0.749], dt, 5);
      for (let l of [-1.37, 1.37]) i.rod([a * 0.75, 0.324, l], [a * (s + 0.043), 0.324, l], 0.32, 0.32, dt, 0, 12, !0);
      (i.box(s * a * 0.73, 0.652, 2.118, 0.39, 0.122, 0.045, Gn, 1),
        i.box(s * a * 0.73, 0.635, -2.124, 0.431, 0.097, 0.042, _s, 1));
    }
    (i.box(0, 0.52, 2.117, 0.387, 0.132, 0.023, Qr),
      i.box(0, 0.317, 2.108, 1.82, 0.153, 0.042, 1644070),
      i.box(0, 0.426, -2.11, 1.327, 0.183, 0.069, 2169387),
      i.box(0, 0.821, 2.084, 1.731, 0.06, 0.141, e, 4.25),
      i.box(0, 0.754, 2.117, 0.68, 0.029, 0.021, Gn, 1));
    for (let a of [-1, 1]) {
      (i.rod([a * s, 0.86, 1.746], [a * s * 0.832, r, o - 0.39], 0.053, 0.049, e, 4.25, 5),
        i.rod([a * s, 0.86, -1.446], [a * s * 0.832, r, -0.749], 0.048, 0.038, e, 4.25, 5),
        i.rod([a * s, 0.858, 0.067], [a * s * 0.833, r, 0.11], 0.048, 0.041, dt, 0, 4),
        i.box(s * a, 0.906, -0.779, 0.211, 0.111, 0.205, e, 4.25));
      for (let l of [-1.37, 1.37])
        i.rod([a * (s + 0.043), 0.324, l], [a * (s + 0.052), 0.324, l], 0.204, 0.197, 9605798, 6, 9, !0);
    }
    return i.mesh(n);
  }
  function Do(n, e = 12219987, t = 2463899, i = 2368316, s = !1) {
    let r = new xt(),
      o = new xt(),
      a = [],
      l = new ht();
    (Qc(l, 0, 1.659, 0, e, s),
      l.rod([0, 0.897, 0], [0, 1.398, 0], 0.17, 0.206, t, 0, 17, !0),
      l.rod([0, 0.899, 0], [0, 0.939, 0], 0.178, 0.179, gt(t, 0.77), 0, 16, !0),
      l.rod([0, 1.442, 0], [0, 1.523, 0], 0.113, 0.103, gt(t, 0.66), 0, 13, !0),
      l.q(
        [-0.126, 1.314, 0.157],
        [0.126, 1.314, 0.157],
        [0.126, 1.353, 0.157],
        [-0.126, 1.353, 0.157],
        16772062,
        3,
        Pi(26),
      ),
      l.oval(0, 1.38, 0, 0.242, 0.139, 0.163, t, 0, 10, 5),
      l.oval(0, 0.912, 0, 0.185, 0.137, 0.146, i, 0, 9, 5),
      o.add(l.mesh(n)),
      r.add(o));
    for (let c of [-1, 1]) {
      let h = new xt(),
        d = new xt(),
        u = new xt();
      ((l = new ht()),
        l.rod([0, 0, 0], [0, -0.413, 0], 0.103, 0.078, i, 0, 7, !0),
        h.add(l.mesh(n)),
        h.position.set(c * 0.105, 0.917, 0),
        (l = new ht()),
        l.rod([0, 0.052, 0], [0, -0.421, 0], 0.079, 0.057, i, 0, 7, !0),
        l.oval(0, -0.449, -0.035, 0.072, 0.068, 0.147, 15655651, 0, 8, 5),
        (d.position.y = -0.412),
        d.add(l.mesh(n)),
        h.add(d),
        r.add(h),
        (l = new ht()),
        l.oval(0, 0, 0, 0.093, 0.09, 0.091, t, 0, 10, 6),
        l.rod([0, 0, 0], [c * 0.051, -0.243, 0.015], 0.094, 0.071, t, 0, 10, !0),
        l.rod([c * 0.048, -0.209, 0.013], [c * 0.051, -0.248, 0.015], 0.078, 0.076, gt(t, 0.71), 0, 10, !0),
        l.rod([c * 0.051, -0.248, 0.015], [c * 0.025, -0.539, -0.052], 0.066, 0.042, e, 0, 7, !0),
        l.oval(c * 0.025, -0.562, -0.052, 0.046, 0.074, 0.047, e, 0, 7, 5),
        u.add(l.mesh(n)),
        u.position.set(c * 0.21, 1.399, 0),
        o.add(u),
        a.push({ s: c, leg: h, knee: d, arm: u }));
    }
    return {
      model: r,
      animate(c, h) {
        o.position.y = 0.04 * Ie(Oe(c)) * h;
        for (let { leg: d, knee: u, s: p, arm: g } of a)
          ((d.rotation.x = p * Oe(c) * h * 0.68),
            (g.rotation.x = -p * Oe(c) * h * 0.63),
            (u.rotation.x = -pt(0, Ye(c) * p) * 0.82 * h));
      },
    };
  }
  var Io = { x: 6.59, z: 312, h: 0 },
    ea = [
      {
        name: "Sahil Sprinti",
        time: 95,
        desc: "Kordon\u2019dan ba\u015Flay\u0131p Marina Park\u0131 \xE7evresinde bir tur at.",
        points: [
          [6.6, 206],
          [6.6, 124],
          [47, 122.5],
          [116, 121],
          [119, 67],
          [119, 1],
          [68, -2.4],
          [1, -1],
          [-2.5, 67],
          [-2.5, 189],
          [-2.5, 312],
        ],
      },
      {
        name: "Gece Ekspresi",
        time: 150,
        desc: "Oteller b\xF6lgesini ge\xE7ip \u0131\u015F\u0131klar\u0131n alt\u0131nda meydana ula\u015F.",
        points: [
          [6.6, 160],
          [6.6, 17],
          [6.6, -116],
          [74, -117],
          [185, -117],
          [232, -118],
          [235, -191],
          [235, -240],
          [285, -237],
          [348, -237],
          [346, -143],
          [346, 11],
          [346, 118],
          [269, 117],
          [139, 117],
          [116, 119],
          [114, 188],
          [114, 239],
          [46, 238],
          [0, 240],
          [-2.5, 312],
        ],
      },
      ...WORLD.races.map((r) => {
        let [x, z] = r.points[0],
          [nx, nz] = r.points[1];
        return { name: r.name, time: r.time, desc: r.desc, start: [x, z, Math.atan2(nx - x, z - nz)], points: r.points.slice(1) };
      }),
    ];
  function Di(n) {
    let e = n.x,
      t = n.z;
    return Xt(e, t)
      ? e < 46
        ? t > 118
          ? "Palmiye Sahili"
          : t > -171
            ? "Marina Park\u0131"
            : "Kuzey R\u0131ht\u0131m\u0131"
        : e < 180
          ? t > 10
            ? "Mercan Bulvar\u0131"
            : "Oteller B\xF6lgesi"
          : e < 300
            ? "I\u015F\u0131k Meydan\u0131"
            : e < 406
              ? "Do\u011Fu Yakas\u0131"
              : "Ada Yolu"
      : Zo(e, t);
  }
  function Wt(n, e) {
    return sn(n.x - e.x, n.z - e.z);
  }
  function tg(n, e, t, i, s, r, o, a) {
    let l = n + s * r,
      c = t - s * r,
      h = e + s * r,
      d = i - s * r,
      u = 8.25,
      p = [];
    for (let [f, y, x] of [
      [l + u, h + u, bt],
      [c - u, h + u, bt * 1.5],
      [c - u, d - u, 0],
      [l + u, d - u, bt * 0.5],
    ])
      for (let _ = 0; _ <= 10; _++) p.push([f + u * Ye(x + bt * 0.05 * _), y + u * Oe(x + bt * 0.05 * _)]);
    r < 0 && p.reverse();
    let g = 0,
      v = p.map(([f, y], x) => {
        let [_, M] = p[(x + 1) % p.length],
          E = g,
          S = sn(_ - f, M - y);
        return ((g += S), { a: E, k: S, x: f, z: y, X: _, Z: M, h: Math.atan2(_ - f, y - M) });
      }),
      m = { s: o, v: a, len: g, dir: r, x: 0, z: 0, h: 0, speed: a };
    return (
      (m.place = () => {
        let f = v.find((x) => x.a + x.k > m.s),
          y = (m.s - f.a) / f.k;
        ((m.x = Tt(f.x, f.X, y)), (m.z = Tt(f.z, f.Z, y)), (m.h = f.h));
      }),
      (m.s = (o + g) % g),
      m.place(),
      m
    );
  }
  function ng() {
    let n = [];
    function e(s, r, o, a, l, c, h, d) {
      n.push(tg(s * 116, r * 120, o * 116, a * 120, l, c, h, d));
    }
    for (let s = 0; s < 13; s++) e(0, -4, 4, 4, 2.28, 1, 204 + s * 202, 12.5);
    for (let s = 0; s < 12; s++) e(0, -4, 4, 4, 2.28, -1, 92 + s * 213, 13.5);
    for (let s = 0; s < 6; s++) e(0, -3, 2, 3, 6.69, 1, 92 + s * 318, 10.3);
    for (let s = 0; s < 8; s++) e(1, -3, 3, 3, 2.28, 1, 45 + s * 223, 11);
    for (let s = 0; s < 7; s++) e(0, -2, 3, 2, 6.64, -1, 8 + s * 224, 9.5);
    for (let s = 0; s < 6; s++) e(1, -1, 4, 1, 2.22, -1, 40 + s * 193, 12.2);
    for (let s = 0; s < 4; s++) e(0, -3, 2, 2, 2.22, 1, 4 + s * 340, 11.5);
    for (let s of n) s.x < 9 && s.z > 292 && s.z < 334 && ((s.s += 56), (s.s %= s.len), s.place());
    (e(0, -4, 3, 4, 6.62, 1, 756, 10.75), e(0, -4, 3, 4, 2.23, -1, 0, 11.45));
    let t = n[n.length - 1];
    ((t.s = t.len - 193), t.place());
    let i = n[n.length - 2];
    return ((i.s = i.len - 702), i.place(), (n[9].s -= 13), n[9].place(), n);
  }
  var $n = (n, e) => ({ x: n.points[e][0], z: n.points[e][1] });
  function eh(n) {
    let e = { ...Io, v: 0, slide: 0, turn: 0, roll: 0, bounce: 0, wheel: 0, deck: 0, brake: !1 },
      t = { ...Io, speed: 0, phase: 0 },
      i = ng(),
      s = { car: e, player: t, bots: i, foot: !1, race: null, t: 0, stop: 0, hasMoved: !1, cm: 0, damage: 0 },
      r = () => (s.foot ? t : e);
    s.me = r;
    function o(u, p) {
      if (!Es(u.x, u.z, p)) return !1;
      for (let [g, v, m, f] of rn) if (u.x > g - p && u.x < v + p && u.z > m - p && u.z < f + p) return !1;
      for (let [g, v, m] of Sn) if ((u.x - g) ** 2 + (u.z - v) ** 2 < (p + m) ** 2) return !1;
      for (let [g, v, m] of cortexTreePosts) if ((u.x - g) ** 2 + (u.z - v) ** 2 < (p + m) ** 2) return !1;
      if (cortexBlocked(u.x, u.z, e.deck, !0, e.x, e.z)) return !1;
      return !0;
    }
    ((s.enter = () => {
      if (s.race) {
        n("msg", "Tur s\u0131ras\u0131nda ara\xE7tan inemezsin.");
        return;
      }
      if (s.foot) {
        if (Wt(t, e) > 3.93) {
          n("msg", "Araca yakla\u015F.");
          return;
        }
        ((s.foot = !1), n("enter"));
        return;
      }
      if (Ie(e.v) > 1.9) {
        n("msg", "\u0130nmek i\xE7in \xF6nce dur.");
        return;
      }
      for (let u of [-1, 1]) {
        let p = { x: e.x + 1.91 * u * Ye(e.h), z: e.z + 1.91 * u * Oe(e.h) };
        if (o(p, 0.39)) {
          (Object.assign(t, p, { h: e.h, speed: 0, y: e.deck }), (s.foot = !0), (e.v = e.slide = e.turn = e.roll = 0), n("exit"));
          return;
        }
      }
      n("msg", "Kap\u0131 i\xE7in bo\u015Fluk b\u0131rak.");
    }),
      (s.reset = () => {
        ((s.foot = !1),
          (s.nav = null),
          (s.race = null),
          (s.damage = 0),
          (s.hasMoved = !1),
          (s.cm = 0),
          Object.assign(e, Io, { v: 0, turn: 0, slide: 0, roll: 0, bounce: 0, deck: 0, brake: !1 }));
        for (let u of i) Wt(e, u) < 18 && ((u.s = (u.s + 37) % u.len), u.place());
        n("reset");
      }),
      (s.nav = null),
      (s.setDestination = (u) => {
        if (s.race) return !1;
        if (!u) return ((s.nav = null), !0);
        let p = Ts(r(), u);
        return p ? ((s.nav = { ...p, from: { x: r().x, z: r().z }, stamp: s.t }), !0) : !1;
      }),
      (s.travel = (u) => {
        if (s.race || !u) return !1;
        let p = fn(u.x, u.z, !0);
        if (!p) return !1;
        s.reset();
        let g = p.x + Math.cos(p.h) * 2.28,
          v = p.z + Math.sin(p.h) * 2.28;
        Object.assign(e, { x: g, z: v, h: p.h, deck: Xt(g, v) ? 0 : cortexRoadY(g, v) + 0.034 });
        for (let m of i) Wt(e, m) < 18 && ((m.s = (m.s + 48) % m.len), m.place());
        return (n("travel", u.name || Di(e)), !0);
      }),
      (s.begin = (u) => {
        s.reset();
        let st = ea[u].start;
        if (st) {
          Object.assign(e, { x: st[0], z: st[1], h: st[2], deck: cortexRoadY(st[0], st[1]) + 0.034 });
          for (let m of i) Wt(e, m) < 18 && ((m.s = (m.s + 48) % m.len), m.place());
        }
        ((s.race = { rt: ea[u], id: u, i: 0, time: -3, beep: -4 }), n("start", u));
      }));
    function a(u) {
      s.stop <= 0 && u > 2.1 && (n("impact", u), (s.damage = rt(1, u / 20)), (s.stop = 0.62));
    }
    let l = [];
    function c(u, p, g) {
      let v = g ? 0 : 1.13,
        m = 0,
        f = 0,
        y = (x, _, M) => {
          M <= 0 || ((u.x += x * M), (u.z += _ * M), (m += x * M), (f += _ * M));
        };
      if (g) {
        l.length = 0;
        for (let [x, _, M] of Sn) Ie(x - u.x) < M + 1.3 && Ie(_ - u.z) < M + 1.3 && l.push([x, _, M]);
        for (let [x, _, M] of cortexTreePosts) Ie(x - u.x) < M + 1.3 && Ie(_ - u.z) < M + 1.3 && l.push([x, _, M]);
        for (let x of [-1, 0, 1]) l.push([e.x + Oe(e.h) * x * 1.19, e.z - Ye(e.h) * x * 1.19, 0.97]);
      } else {
        l.length = 0;
        for (let [x, _, M] of Sn) Ie(x - u.x) < M + 3.4 && Ie(_ - u.z) < M + 3.4 && l.push([x, _, M]);
        for (let [x, _, M] of cortexTreePosts) Ie(x - u.x) < M + 3.4 && Ie(_ - u.z) < M + 3.4 && l.push([x, _, M]);
      }
      for (let x of i)
        if (!(Ie(u.x - x.x) > 5 || Ie(u.z - x.z) > 5))
          for (let _ of [-1, 1]) l.push([x.x + _ * 1.01 * Oe(x.h), x.z - _ * 1.01 * Ye(x.h), 0.99]);
      for (let x of g ? [0] : [-v, 0, v]) {
        let _ = u.x + x * Oe(u.h),
          M = u.z - x * Ye(u.h);
        for (let [E, S, L, b] of rn) {
          if (_ < E - p || _ > S + p || M < L - p || M > b + p) continue;
          let A = _ - Un(_, E, S),
            P = M - Un(M, L, b),
            H = sn(A, P);
          if (H > 0) y(A / H, P / H, p - H);
          else {
            let Y = rt(_ - E, S - _, M - L, b - M);
            Y === _ - E
              ? y(-1, 0, p + _ - E)
              : Y === S - _
                ? y(1, 0, p + S - _)
                : Y === M - L
                  ? y(0, -1, p + M - L)
                  : y(0, 1, p + b - M);
          }
        }
        for (let [E, S, L] of l) {
          let b = _ - E,
            A = M - S,
            P = sn(b, A) || 0.001;
          P < p + L && y(b / P, A / P, p + L - P);
        }
      }
      if ((m || f) && Xt(u.x, u.z)) {
        for (let [left, right, near, far, isPot] of rn) {
          if (!isPot || u.x < left - 3 || u.x > right + 3 || u.z < near - 3 || u.z > far + 3) continue;
          for (let k of g ? [0] : [-v, 0, v]) {
            let X = u.x + k * Oe(u.h),
              Z = u.z - k * Ye(u.h),
              dx = X - Un(X, left, right),
              dz = Z - Un(Z, near, far);
            let len = sn(dx, dz);
            if (len >= p) continue;
            if (len > 0.00001) y(dx / len, dz / len, p - len);
            else {
              let nearEdge = rt(X - left, right - X, Z - near, far - Z);
              if (nearEdge === X - left) y(-1, 0, p + nearEdge);
              else if (nearEdge === right - X) y(1, 0, p + nearEdge);
              else if (nearEdge === Z - near) y(0, -1, p + nearEdge);
              else y(0, 1, p + nearEdge);
            }
          }
        }
      }
      if (!g && (m || f)) {
        let x = (m * Oe(u.h) - f * Ye(u.h)) / (sn(m, f) || 1);
        (x * u.v < 0 && (a(Ie(x * u.v)), (u.v *= 1 - 1.21 * Ie(x))), (u.slide *= 0.5));
      }
    }
    function h(u, p, g, v) {
      let m = p ? 0.38 : 1.16,
        yy = p ? (u.y !== void 0 ? u.y : cortexGround(g, v)) : u.deck,
        ok = (x, z) => Es(x, z, m) && !cortexBlocked(x, z, yy, p, g, v);
      ok(u.x, u.z) ||
        (ok(u.x, v) ? (u.z = v) : ok(g, u.z) ? (u.x = g) : ((u.x = g), (u.z = v)),
        p || (a(Ie(u.v) * 0.46), (u.v *= 0.63), (u.slide *= 0.3)));
    }
    function d(u) {
      for (let p of i) {
        if (p.regional && Wt(p, e) > 320 && (!s.foot || Wt(p, t) > 320)) {
          ((p.s = (p.s + p.v * u) % p.len), p.place());
          continue;
        }
        let g = !1,
          v = Oe(p.h),
          m = -Ye(p.h),
          f = (y, x, _) => {
            let M = y.x - p.x,
              E = y.z - p.z;
            if (Ie(M) > x || Ie(E) > x) return !1;
            let S = v * M + m * E;
            return S > 0 && S < x && Ie(M * m - E * v) < _;
          };
        if (((f(e, 9.5, 2.31) || (s.foot && f(t, 6.82, 1.48))) && (g = !0), !g)) {
          for (let y of i)
            if (y !== p && f(y, 8.53, 2.01) && Ie(gs(p.h - y.h)) < 0.52) {
              g = !0;
              break;
            }
        }
        ((p.speed = li(p.speed, g ? 0 : p.v, u * (g ? 24 : 3.86))), (p.s = (p.s + p.speed * u) % p.len), p.place());
      }
    }
    return (
      (s.step = (u, p) => {
        if (((s.stop -= u), (s.t += u), (s.damage = pt(0, s.damage - u * 2.64)), d(u), s.nav)) {
          let F = s.nav.target;
          Wt(r(), F) < 15
            ? ((s.nav = null), n("msg", "Hedefe ula\u015Ft\u0131n."))
            : s.t - s.nav.stamp > 0.39 && Wt(r(), s.nav.from) > 6 && s.setDestination(F);
        }
        let g = s.race,
          v = !1;
        g &&
          ((g.time += u),
          (v = g.time < 0),
          g.beep !== ut(g.time) && g.time < 1 && ((g.beep = ut(g.time)), n("beep", g.beep)),
          !v &&
            Wt(e, $n(g.rt, g.i)) < 10.82 &&
            (g.i++, g.i === g.rt.points.length ? ((s.race = null), n("finish", g)) : n("ding", g.i)),
          s.race && g.time > g.rt.time && ((s.race = null), n("timeout", g)));
        let m = p.up ? 1 : 0,
          f = p.down ? 1 : 0,
          y = p.left ? 1 : 0,
          x = p.right ? 1 : 0,
          _ = p.hand;
        if (((m || f || y || x) && (s.hasMoved = !0), s.foot)) {
          let F = m - f,
            Z = x - y;
          ((t.h += Z * u * 2.73), (t.speed = li(t.speed, F * (_ ? 6.8 : 3.2), u * 12.2)));
          let V = t.x,
            O = t.z;
          ((t.x += Oe(t.h) * t.speed * u),
            (t.z -= Ye(t.h) * t.speed * u),
            (t.phase += t.speed * u * 2.45),
            c(t, 0.344, !0),
            h(t, !0, V, O));
          return;
        }
        if (v) return;
        let M = e,
          E = Ie(M.v),
          S = Math.sign(M.v),
          L = (m > 0 && M.v < -0.23) || (f > 0 && M.v > 0.23);
        ((M.turn = li(M.turn, x - y, u * (y || x ? 4.08 : 6.18))), (M.brake = L || _));
        let b = 0.53 + 0.00206 * E ** 2;
        _
          ? (M.v = li(M.v, 0, u * (8.97 + b)))
          : L
            ? (M.v = li(M.v, 0, u * 18.57))
            : m
              ? (M.v = rt(52, M.v + u * (10.59 - 0.078 * E - b)))
              : f
                ? (M.v = pt(-10, M.v - u * 6.4))
                : (M.v = li(M.v, 0, u * (b + 0.47 + 0.027 * E)));
        let A = ((M.turn * S * rt(E * 0.281, 2.02)) / (1 + 0.0304 * E)) * (_ ? 1.52 : 1);
        ((M.h += A * u),
          (M.h = gs(M.h)),
          (M.slide = Tt(M.slide, -A * M.v * (_ ? 0.317 : 0.068), 1 - Math.exp(-u * (_ ? 4.4 : 7.72)))),
          (M.roll = Tt(M.roll, M.turn * rt(E / 18, 1) * 0.057, 1 - Math.exp(-u * 6))),
          (M.bounce = Tt(M.bounce, ((M.v - S * E) * 0.052) / u, 1 - Math.exp(-u * 5))));
        let P = M.x,
          H = M.z;
        ((M.x += u * (Oe(M.h) * M.v + Ye(M.h) * M.slide)),
          (M.z += u * (-Ye(M.h) * M.v + Oe(M.h) * M.slide)),
          (M.wheel += (M.v * u) / 0.353),
          c(M, 1.018, !1),
          h(M, !1, P, H));
        let Y = Xt(M.x, M.z),
          R = Y ? null : fn(M.x, M.z),
          I = Y
            ? rt(Ie(M.x - 116 * Math.round(M.x / 116)), Ie(M.z - 120 * Math.round(M.z / 120))) <= 9.95
            : R && R.d <= R.seg.road.width;
        let gy = cortexGround(M.x, M.z, M.deck + 0.4);
        ((M.deck =
          gy < M.deck - 0.25
            ? Math.max(gy, M.deck + (M.fall = (M.fall || 0) - 9.8 * u) * u)
            : ((M.fall = 0), Tt(M.deck, gy + (Y ? (I ? 0 : 0.159) : I ? 0.035 : 0), 1 - Math.exp(-u * 23)))),
          I || (M.v = li(M.v, 0, rt(E * 0.32, 7) * u * (cortexLastDeck ? 0.2 : 1))));
        // gravity along the slope
        let ahead = cortexGround(M.x + Oe(M.h) * 1.6, M.z - Ye(M.h) * 1.6, M.deck + 0.6),
          behind = cortexGround(M.x - Oe(M.h) * 1.6, M.z + Ye(M.h) * 1.6, M.deck + 0.6),
          grade = (ahead - behind) / 3.2;
        grade = Math.max(-1.2, Math.min(1.2, grade));
        M.v -= (9.8 * grade * u) / Math.sqrt(1 + grade * grade);
      }),
      s
    );
  }
  var Ze = (n) => document.getElementById(n),
    ig = 2 * Math.PI,
    nh = "#2c69a3",
    ui = "#10243e",
    $s = "#ffca57",
    ih = "#60fcf4",
    Gs = (n, e, t) => Math.max(e, Math.min(t, n)),
    ta = {
      coast: "M2 15Q7 5 17 10C14 1 4 3 2 15ZM11 11l3 8M3 20q4-3 9 0t9 0M8 3l1 2",
      city: "M3 21V7h8v14M11 12h10v9M6 11h1m-1 4h1m8 1h2M1 21h22M14 9V3h5v6",
      port: "M12 8v13M3 12q1 8 9 9 8-1 9-9M2 15l1-3 3 2M18 14l3-2 1 3M6 10h12M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
      lake: "M2 7q2-3 5 0t5 0 5 0 5 0M2 13q2-3 5 0t5 0 5 0 5 0M2 19q2-3 5 0t5 0 5 0 5 0",
      park: "M12 2l7 10h-3l5 6H3l5-6H5zM12 18v4",
      plane: "M10 9L2 14v2l8-2 1 5-3 2v1l4-1 4 1v-1l-3-2 1-5 8 2v-2l-8-5c0-9-4-9-4 0Z",
      bridge: "M2 16h20M6 21V4m12 17V4M2 13l4-8Q12 17 18 5l4 8M12 12v4",
      field: "M1 13h22M2 19l9-6m11 6-9-6M12 13v8M7 10a5 5 0 0 1 10 0M12 2V1M4 5 2 3m18 2 2-2",
      light: "M7 21l2-10h6l2 10M7 11h10M8 9V6l4-3 4 3v3M5 7H1m22 0h-4M6 21h12",
      pin: "M20 10q0 5-8 12-8-7-8-12a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    },
    sh = [],
    bs;
  function rh() {
    if (bs) return;
    bs = cortexMapCanvas(!1);
    for (let s of Yn)
      for (let r = 0; r < s.path.length - 1; r += 28) {
        let o = new Path2D(),
          a = s.path.slice(r, r + 29),
          l = a.map((h) => h.x),
          c = a.map((h) => h.z);
        o.moveTo(l[0], c[0]);
        for (let h = 1; h < a.length; h++) o.lineTo(l[h], c[h]);
        sh.push({
          path: o,
          width: 2 * s.width,
          type: s.type,
          left: Math.min(...l),
          right: Math.max(...l),
          top: Math.min(...c),
          bottom: Math.max(...c),
        });
      }
  }
  function Bi(n, e, t, i) {
    ((n.strokeStyle = t), (n.lineWidth = i), e ? n.stroke(e) : n.stroke());
  }
  function Ii(n, e, t, i, s, r = null, o = 1.75) {
    (n.beginPath(), n.arc(e, t, i, 0, ig), (n.fillStyle = s), n.fill(), r && Bi(n, null, r, o));
  }
  function ah(n, e, t, i, s, r = !1) {
    if (
      ((n.lineCap = n.lineJoin = "round"),
      n.drawImage(r ? bs : Jn, -994 * 10, -758 * 10, 1202 * 10, 1536 * 10),
      !r && i < 0.046)
    )
      return;
    if (i > 0.095 || r) {
      ((n.fillStyle = "#a6b8bf"), n.fillRect(-22, -503, 509, 1006));
      for (let a = 0; a < 4; a++)
        for (let l = 0; l < 8; l++) {
          let c = a * 116,
            h = l * 120 - 480;
          if (Math.abs(c + 58 - e) > s + 120 || Math.abs(h + 60 - t) > s + 120) continue;
          let d = Ro(a, l);
          ((n.fillStyle = d ? "#70ac6d" : "#8e9eaf"),
            n.fillRect(c + 9, h + 9, 98, 102),
            (n.fillStyle = d ? "#96cc89" : "#c3cdd3"));
          for (let u of [0, 1]) for (let p of [0, 1]) n.fillRect(c + 14 + u * 46, h + 14 + p * 49, 42, 43);
        }
    }
    let o = sh.filter((a) => a.right >= e - s && a.left <= e + s && a.bottom >= t - s && a.top <= t + s);
    for (let a of [!0, !1])
      for (let l of o) {
        let c = Math.max(l.width * 0.84, (l.type === 1 ? 1.9 : 1.15) / i);
        Bi(
          n,
          l.path,
          a ? "#43576b99" : l.type === 3 ? "#869bb2" : l.type === 1 ? "#fff4d7" : "#f8fbf6",
          c + (a ? Math.max(2, 1.75 / i) : 0),
        );
      }
  }
  function oh(n, e, t, i, s, r = 4) {
    let o = e.race,
      a = s || (o == null ? void 0 : o.rt),
      l = e.me();
    if (!(!a && !i)) {
      if ((n.beginPath(), a)) {
        s ? n.moveTo(...(a.start || [6.6, 312])) : n.moveTo(l.x, l.z);
        for (let c = s ? 0 : o.i; c < a.points.length; c++) n.lineTo(...a.points[c]);
      } else {
        n.moveTo(l.x, l.z);
        for (let c of i.path) n.lineTo(c.x, c.z);
        n.lineTo(i.target.x, i.target.z);
      }
      (Bi(n, null, "#512e46", (r * 1.63) / t), Bi(n, null, "#ffca42", r / t));
    }
  }
  function Bo(n, e, t, i, s) {
    (n.save(),
      n.translate(e, t),
      n.rotate(i),
      n.scale(s, s),
      n.beginPath(),
      n.moveTo(0, -1.1),
      n.lineTo(0.79, 0.85),
      n.lineTo(0, 0.53),
      n.lineTo(-0.79, 0.85),
      n.closePath(),
      (n.lineJoin = "round"),
      Bi(n, null, "#ffffff", 0.44),
      Bi(n, null, "#092038", 0.29),
      (n.fillStyle = ih),
      n.fill(),
      n.restore());
  }
  function cortexRaceBox(a) {
    let x0 = a.start[0], x1 = x0, z0 = a.start[1], z1 = z0;
    for (let [x, z] of a.points) ((x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (z0 = Math.min(z0, z)), (z1 = Math.max(z1, z)));
    return [x0, x1, z0, z1];
  }
  function cortexRaceCenter(a) {
    let [x0, x1, z0, z1] = cortexRaceBox(a);
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
  }
  function cortexRaceZoom(a) {
    let [x0, x1, z0, z1] = cortexRaceBox(a);
    return Math.min(0.4, 540 / Math.max(300, x1 - x0, z1 - z0));
  }
  function Fo(n, e = !1, t = null) {
    rh();
    let i = Ze(e ? "overview" : "mini").getContext("2d"),
      s = i.canvas.width,
      r = i.canvas.height,
      o = n.me(),
      a = t || n.race,
      l = e && !a,
      c = e ? (l ? Ln(590, 760) : (a.rt || a).start ? cortexRaceCenter(a.rt || a) : { x: 212, z: -40 }) : o,
      h = e ? (l ? 0.043 : (a.rt || a).start ? cortexRaceZoom(a.rt || a) : 0.548) : Xt(o.x, o.z) ? 1.15 : 0.66,
      d = e ? 0 : o.h;
    if (
      ((i.fillStyle = nh),
      i.fillRect(0, 0, s, r),
      i.save(),
      i.translate(s / 2, r / 2),
      i.rotate(-d),
      i.scale(h, h),
      i.translate(-c.x, -c.z),
      ah(i, c.x, c.z, h, (s + r) / 2 / h, !l),
      oh(i, n, h, n.nav, t, l ? 4 : 9),
      e
        ? (n.foot && Ii(i, n.car.x, n.car.z, 6 / h, "white", ui, 2 / h),
          n.nav && Ii(i, n.nav.target.x, n.nav.target.z, 7 / h, $s, ui, 3 / h),
          (!t || Xt(o.x, o.z)) && Bo(i, o.x, o.z, o.h, l ? 14 / h : 13 / h))
        : Bo(i, o.x, o.z, o.h, 23 / h),
      i.restore(),
      e)
    )
      return;
    (i.save(), i.translate(s / 2, r / 2));
    function u(p, g) {
      let v = p.x - o.x,
        m = p.z - o.z,
        f = Math.min(h, 156 / (Math.hypot(v, m) || 1));
      (i.save(),
        i.rotate(-d),
        i.translate(v * f, m * f),
        i.rotate(Math.PI / 4 + d),
        (i.strokeStyle = ui),
        (i.lineWidth = 4),
        i.strokeRect(-11, -11, 22, 22),
        (i.fillStyle = g),
        i.fillRect(-11, -11, 22, 22),
        i.restore());
    }
    (n.foot && u(n.car, "#fff"),
      n.race ? u($n(n.race.rt, n.race.i), $s) : n.nav && u(n.nav.target, $s),
      i.translate(-165 * Math.sin(d), -165 * Math.cos(d)),
      Ii(i, 0, 0, 19, ui),
      (i.fillStyle = "white"),
      (i.textAlign = "center"),
      (i.textBaseline = "middle"),
      (i.font = "800 24px text"),
      i.fillText("K", 0, 0),
      i.restore());
  }
  function lh(n) {
    let e = Ze("gpsbar"),
      t = n.nav;
    if (((e.hidden = !t), !t)) return;
    let i = n.me(),
      s = t.path.find((r) => un(i, r) > 41) || t.target;
    ((Ze("gpsArrow").style.transform = "rotate(" + (Math.atan2(s.x - i.x, i.z - s.z) - i.h) + "rad)"),
      (Ze("gpsName").textContent = t.target.name),
      (Ze("gpsDist").textContent = As(t.meters)));
  }
  var th = (n) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="' +
    n +
    '"/></svg>';
  function ch(n, e) {
    let t = Ze("atlasView"),
      i = Ze("fullMap"),
      s = i.getContext("2d"),
      r = Ze("atlasSheet"),
      o = Object.fromEntries(Object.entries(ta).map(([B, q]) => [B, new Path2D(q)])),
      a = new Map(),
      l = [],
      c,
      h,
      d,
      u,
      p,
      g = 578,
      v = 747,
      m = 1,
      f = 1,
      y = [],
      x,
      _,
      M,
      E = 0,
      S,
      L = Fi.map((B) => {
        let q = document.createElement("button");
        return (
          (q.innerHTML = th(ta[B.kind]) + "<span>" + B.name + "</span><small></small>"),
          (q.onclick = () => F(B, !0)),
          Ze("places").appendChild(q),
          q
        );
      }),
      b = (B) => [d + (B.x / 10 + 994 - g) * m, u + (B.z / 10 + 758 - v) * m];
    function A(B, q, oe, se, he) {
      (s.save(),
        s.translate(q, oe),
        (s.lineJoin = s.lineCap = "round"),
        Ii(s, 0, 0, se, he ? $s : "#112644", he ? ui : "#f2fdff", he ? 2.5 : 1.5),
        s.scale(se / 16, se / 16),
        s.translate(-12, -12),
        Bi(s, o[B.kind] || o.pin, he ? ui : "#ffffff", 2.35),
        s.restore());
    }
    function P() {
      if (((E = 0), t.hidden)) return;
      let B = n.me(),
        q = Ln(g, v);
      (s.setTransform(f, 0, 0, f, 0, 0),
        (s.fillStyle = nh),
        s.fillRect(0, 0, c, h),
        s.save(),
        s.translate(d, u),
        s.scale(m / 10, m / 10),
        s.translate(-q.x, -q.z),
        ah(s, q.x, q.z, m / 10, (Math.hypot(c, h) * 10) / m, m > 1.95),
        oh(s, n, m / 10, _, null, h < 480 ? 3 : 4.6),
        s.restore());
      let [oe, se] = b(B),
        he = Gs(h / 46, 9, 14);
      y = [];
      let Te = [[oe, se]];
      if ((x && Te.push(b(x)), n.race)) {
        let ue = $n(n.race.rt, n.race.i);
        Ii(s, ...b(ue), 8, $s, ui, 2);
      } else {
        for (let ue of Fi) {
          let [C, Le] = b(ue);
          ue === x ||
            C < 0 ||
            C > c ||
            Le < 0 ||
            Le > h ||
            Te.some(([pe, Me]) => Math.hypot(C - pe, Le - Me) < he * 2.8) ||
            (A(ue, C, Le, he, !1), y.push({ q: ue, x: C, y: Le, r: he }), Te.push([C, Le]));
        }
        if (x) {
          let [ue, C] = b(x);
          (A(x, ue, C, he + 4, !0), y.unshift({ q: x, x: ue, y: C, r: he + 4 }));
        }
      }
      (n.foot && Ii(s, ...b(n.car), 6, "white", ui, 2),
        Ii(s, oe, se, he * 1.67, "#04284688", ih, 1.3),
        Bo(s, oe, se, B.h, he));
      let ye = [5e3, 2e3, 1e3, 500, 200, 100, 50, 20, 10].find((ue) => (ue * m) / 10 < 90) || 10;
      ((Ze("scaleMark").textContent = As(ye)), (Ze("scaleMark").style.width = (ye * m) / 10 + "px"));
    }
    function H() {
      ((m = Gs(m, p, 12)), (g = Gs(g, 0, 1202)), (v = Gs(v, 0, 1536)), E || (E = requestAnimationFrame(P)));
    }
    function Y() {
      ((c = i.clientWidth),
        (h = i.clientHeight),
        (f = Math.min(devicePixelRatio || 1, 2)),
        (i.width = Math.round(c * f)),
        (i.height = Math.round(h * f)));
      let B = r.getBoundingClientRect(),
        q = matchMedia("(orientation:portrait)").matches;
      ((d = q ? c / 2 : (B.left + 38) / 2),
        (u = q ? B.top / 2 : h / 2),
        (p = Math.min((q ? c - 28 : B.left - 76) / 1138, (2 * u - 14) / 1490)));
    }
    function R() {
      ((m = p), (g = 570), (v = 742), H());
    }
    function I() {
      (([g, v] = oa(n.me())), (m = Math.max(p, Math.min(6, u / 56))), H());
    }
    function F(B, q = !1) {
      if (!n.race) {
        if (((x = B), (_ = B ? l[Fi.indexOf(B)] || Ts(n.me(), B) : null), B && q)) {
          let [oe, se] = b(B);
          (oe < 35 || oe > 2 * d - 42 || se < 26 || se > 2 * u - 26) && ([g, v] = oa(B));
        }
        Z();
      }
    }
    function Z() {
      let B = n.race;
      ((Ze("places").hidden = !!B),
        (Ze("atlasActions").hidden = !!B),
        (Ze("clearPath").hidden = !n.nav || !!B),
        (Ze("atlasRace").hidden = !B),
        (Ze("poiName").textContent = B ? B.rt.name : (x == null ? void 0 : x.name) || Di(n.me())),
        (Ze("poiDetail").textContent = B
          ? "Yar\u0131\u015F \xB7 " + (B.i + 1) + " / " + B.rt.points.length + " kap\u0131"
          : x
            ? (Jo[x.kind] || "Yol noktas\u0131") + "  \xB7  " + As((_ == null ? void 0 : _.meters) || 0)
            : "Haritadan veya listeden hedef se\xE7"),
        (Ze("poiPin").innerHTML = th(ta[x == null ? void 0 : x.kind] || ta.pin)),
        (Ze("placeRoute").disabled = !_),
        (Ze("goThere").disabled = !x),
        L.forEach((q, oe) => {
          var he;
          let se = Fi[oe];
          (q.classList.toggle("current", se === x),
            (q.lastChild.textContent = As(((he = l[oe]) == null ? void 0 : he.meters) ?? un(se, n.me()))));
        }),
        H());
    }
    function V() {
      var B;
      (rh(),
        (t.hidden = !1),
        Y(),
        (l = n.race ? [] : Fi.map((q) => Ts(n.me(), q))),
        (x = (B = n.nav) == null ? void 0 : B.target),
        (_ = n.nav),
        Z(),
        (Ze("places").scrollTop = Ze("places").scrollLeft = 0),
        n.race ? (I(), (m = Math.max(p, u / 64)), (g = 1012), (v = 758), H()) : R());
    }
    function O() {
      ((t.hidden = !0), a.clear(), (M = null), (_ = x = null));
    }
    function G(B, q = d, oe = u) {
      let se = m;
      ((m = Gs(m * B, p, 12)),
        (g += (q - d) * (1 / se - 1 / m)),
        (v += (oe - u) * (1 / se - 1 / m)),
        m <= p * 1.001 ? R() : H());
    }
    function j(B, q) {
      if (n.race) return;
      let oe = y.find((Te) => Math.hypot(B - Te.x, q - Te.y) < Te.r + 8);
      if (oe) {
        F(oe.q);
        return;
      }
      let se = Ln(g + (B - d) / m, v + (q - u) / m),
        he = fn(se.x, se.z, !0);
      if (!he || he.d > Math.max(250, 180 / m)) {
        (F(null), (Ze("poiDetail").textContent = "Yolun yak\u0131n\u0131na dokun"));
        return;
      }
      F({ name: Di(he), kind: "pin", x: he.x, z: he.z });
    }
    let ne = () => {
      let [B, q] = [...a.values()];
      return { dist: Math.max(1, Math.hypot(B.x - q.x, B.y - q.y)), x: (B.x + q.x) / 2, y: (B.y + q.y) / 2 };
    };
    ((i.onpointerdown = (B) => {
      i.setPointerCapture(B.pointerId);
      let q = { x: B.clientX, y: B.clientY };
      (a.set(B.pointerId, q), (M = a.size === 1 ? q : null), a.size === 2 && (S = ne()));
    }),
      (i.onpointermove = (B) => {
        let q = a.get(B.pointerId);
        if (!q) return;
        let oe = B.clientX,
          se = B.clientY;
        if (
          (a.set(B.pointerId, { x: oe, y: se }), M && Math.hypot(oe - M.x, se - M.y) > 6 && (M = null), a.size === 2)
        ) {
          let he = ne();
          ((g += (S.x - he.x) / m), (v += (S.y - he.y) / m), G(he.dist / S.dist, he.x, he.y), (S = he));
        } else M || ((g += (q.x - oe) / m), (v += (q.y - se) / m), H());
      }));
    let $ = (B) => {
      (a.delete(B.pointerId), (M = null), a.size === 2 && (S = ne()));
    };
    return (
      (i.onpointerup = (B) => {
        (M && a.size === 1 && j(B.clientX, B.clientY), $(B));
      }),
      (i.onlostpointercapture = i.onpointercancel = $),
      (i.onwheel = (B) => {
        (B.preventDefault(), G(Math.exp(-B.deltaY * 0.002), B.clientX, B.clientY));
      }),
      (Ze("mapClose").onclick = e),
      (Ze("mapFit").onclick = R),
      (Ze("mapLocate").onclick = I),
      (Ze("zoomIn").onclick = () => G(1.75)),
      (Ze("zoomOut").onclick = () => G(1 / 1.75)),
      (Ze("placeRoute").onclick = () => {
        x && n.setDestination(x) && e();
      }),
      (Ze("goThere").onclick = () => {
        x && n.travel(x) && e();
      }),
      (Ze("clearPath").onclick = () => {
        (n.setDestination(null), F(null));
      }),
      addEventListener("resize", () => {
        if (t.hidden) return;
        let B = m <= p * 1.01;
        (Y(), B ? R() : H());
      }),
      { open: V, hide: O }
    );
  }
  var Ce = (n) => document.getElementById(n),
    sg = {
      flag: '<path d="M5 22V4c5-4 9 3 15 0v11c-6 3-10-4-15 0"/><path stroke-width="3.55" d="M7.5 5.55v2M7.5 11v2M12.4 8.7v3M17.8 6v2.5M17.8 12v2"/>',
      camera:
        '<path d="m4 6 3 0 2-3h6l2 3h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2Z"/><circle cx="12" cy="12.7" r="4.25"/>',
      volume: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q6 7 0 14"/>',
      mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6M16 15l6-6"/>',
      pause: '<path d="M8 5v14M16 5v14" stroke-width="4.45"/>',
      pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0"/><circle cx="12" cy="10" r="2.7"/>',
      left: '<path d="m15 5-7 7 7 7" stroke-width="3"/>',
      right: '<path d="m9 5 7 7-7 7" stroke-width="3"/>',
      gas: '<rect x="6.4" y="2" width="11" height="20" rx="3"/><path d="M10 6v12M14 6v12" stroke-width="1.5"/>',
      brake: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M7 9v6M12 9v6M17 9v6"/>',
      close: '<path d="M5 5l14 14M5 19 19 5" stroke-width="2.5"/>',
      exit: '<path d="M12 3H6a2 2 0 0 0-2 2v14q0 2 2 2h6M10 12h11M16 7l5 5-5 5"/>',
      hand: '<circle cx="12" cy="12" r="7"/><path d="M4.6 4.5a10.6 10.6 0 0 0 0 15M19.4 4.5a10.6 10.6 0 0 1 0 15M11 15V9h2a2 2 0 0 1 0 4h-2"/>',
      car: '<path d="m4 10 2-6h12l2 6 2 2v6H2v-6ZM4 10h16M5 14h2M17 14h2M5 18v2M19 18v2"/>',
      help: '<circle cx="12" cy="12" r="9"/><path d="M9.3 9a2.7 2.7 0 1 1 4.3 2.3Q12 12 12 13.5M12 17v.1"/>',
      reset: '<path d="M4 10a8.3 8.3 0 1 1 1 7M4 4v6h6"/>',
      play: '<path d="m6 4 13 8-13 8Z" fill="currentColor"/>',
      moon: '<path d="M21 13A9.1 9.1 0 0 1 11 3a9 9 0 1 0 10 10Z"/>',
      sun: '<circle cx="12" cy="12" r="4.5"/><path d="M2 12h2m8-10v2M5 5l1.5 1.5M19 5l-1.5 1.5M20 12h2M5 19l1.5-1.5M19 19l-1.5-1.5M12 20v2"/>',
      up: '<path d="m5 15 7-7 7 7" stroke-width="3"/>',
      down: '<path d="m5 9 7 7 7-7" stroke-width="3"/>',
      run: '<circle cx="15" cy="4" r="2"/><path d="m4 10 5-3 5 1 3 4 4-2M13 9l-4 6 6 1 1 6M9 15l-2 4H2"/>',
      display: '<path d="M4 5h16q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM9 21h6M12 18v3"/>',
    },
    No = (n) =>
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.94" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      sg[n] +
      "</svg>",
    Ms = (n, e) => {
      Ce(n).innerHTML = No(e);
    },
    Ho = (n) => (ut(n / 60) + "").padStart(2, "0") + ":" + (ut(n % 60) + "").padStart(2, "0"),
    hh = (n) => Ho(n) + "," + (ut((n * 100) % 100) + "").padStart(2, "0");
  function uh(n, e, t, i, s) {
    let r = navigator.maxTouchPoints > 0 || matchMedia("(pointer:coarse)").matches;
    (r && document.body.classList.add("touch"),
      document.querySelectorAll("[data-icon]").forEach((P) => (P.innerHTML = No(P.dataset.icon))));
    let o = {},
      a = new Map(),
      l = { up: !1, left: !1, down: !1, right: !1, hand: !1 },
      c = "",
      h = 0,
      d = -1,
      u = null,
      p = 0,
      g = -1,
      v = (P) => {
        (clearTimeout(h), (Ce("toast").textContent = P), (h = setTimeout(() => (Ce("toast").textContent = ""), 1850)));
      },
      m = ch(n, _),
      f = () => {
        for (let P in l) l[P] = !1;
        for (let P in o) delete o[P];
        (a.clear(), document.querySelectorAll(".held").forEach((P) => P.classList.remove("held")), (u = null));
      };
    function y() {
      for (let P in l) l[P] = !!o[P] || [...a.values()].includes(P);
      document.querySelectorAll("[data-key]").forEach((P) => P.classList.toggle("held", !!l[P.dataset.key]));
    }
    let x = () => {
      let P = n.foot;
      (P && (Ce("away").textContent = Math.round(Wt(n.car, n.player)) + " m"),
        Ce("exit").setAttribute("aria-label", P ? "Araca bin" : "Ara\xE7tan in"),
        Ms("exit", P ? "car" : "exit"),
        Ms("hand", P ? "run" : "hand"),
        Ms("up", P ? "up" : "gas"),
        Ms("down", P ? "down" : "brake"),
        (Ce("hint").innerHTML = P
          ? "<span><kbd>W A S D</kbd>Y\xFCr\xFC</span><span><kbd>F</kbd>Araca bin</span><span><kbd>Bo\u015Fluk</kbd>Ko\u015F</span>"
          : "<span><kbd>W A S D</kbd>S\xFCr</span><span><kbd>F</kbd>Ara\xE7tan in</span><span><kbd>Bo\u015Fluk</kbd>El freni</span>"),
        (Ce("dash").hidden = P),
        (Ce("walking").hidden = !P),
        (Ce("exit").hidden = !!n.race),
        (Ce("flag").hidden = !!n.race),
        Ms("audio", t.sound ? "volume" : "mute"));
    };
    (x(), (Ce("rev").innerHTML = "<i></i>".repeat(24)));
    function _() {
      (m.hide(),
        (d = -1),
        (c = ""),
        (Ce("panel").hidden = !0),
        (Ce("hud").hidden = !1),
        e.update(n, l, !1),
        s.resume(),
        x());
    }
    function M(P = "main", H = null) {
      if (((c = P), f(), e.update(n, l, !0), (Ce("panel").hidden = !1), (Ce("hud").hidden = !0), P === "atlas")) {
        ((Ce("panel").hidden = !0), m.open());
        return;
      }
      (m.hide(), (Ce("mapPlace").textContent = Di(n.me())), Fo(n, !0, P === "routes" ? ea[p] : null));
      let Y = Ce("options");
      (Y.replaceChildren(), (Y.scrollTop = 0));
      let R = (V) => (Ce("title").textContent = V),
        I = (V, O = "") => {
          let G = document.createElement("div");
          return ((G.innerHTML = V), (G.className = O), Y.append(G), G);
        },
        F = (V, O, G = "", j = "", ne = Y) => {
          let $ = document.createElement("button");
          return (($.innerHTML = (G ? No(G) : "") + V), ($.onclick = O), ($.className = j), ne.append($), $);
        },
        Z = () => M("main");
      if (P === "main") {
        (R("Oyun duraklat\u0131ld\u0131"),
          F("Devam et", _, "play", "primary"),
          F(
            n.race ? "Yar\u0131\u015F\u0131 yeniden ba\u015Flat" : "S\xFCreli yar\u0131\u015Flar",
            () => (n.race ? E(n.race.id) : M("routes")),
            "flag",
          ));
        let V = I("", "row");
        (F("Garaj", () => M("garage"), "car", "", V), F("Ayarlar", () => M("settings"), "display", "", V));
        let O = I("", "row");
        (F("Harita", () => M("atlas"), "pin", "", O),
          F("Kontroller", () => M("help"), "help", "", O),
          F(
            n.race ? "Yar\u0131\u015Ftan \xE7\u0131k" : "Sahile d\xF6n <span>R</span>",
            () => {
              (n.reset(), _());
            },
            "reset",
          ),
          n.race ||
            I("Serbest s\xFCr\xFC\u015F  \xB7  " + (n.foot ? "Yaya" : t.model ? "Spor coupe" : "Cabrio"), "muted"));
      } else if (P === "routes")
        (R("S\xFCreli yar\u0131\u015Flar"),
          ea.forEach((V, O) => {
            let G = F(
              "<strong>" +
                V.name +
                '</strong><span class="details">' +
                V.desc +
                '</span><span class="details">' +
                V.points.length +
                " kap\u0131 \xB7 " +
                Ho(V.time) +
                " s\xFCre \xB7 Rekor " +
                (t.best[O] ? hh(t.best[O]) : "\u2014") +
                "</span>",
              () => {
                ((p = O), M("routes"));
              },
              "",
              "route " + (p === O ? "selected" : ""),
            );
          }),
          F("Yar\u0131\u015F\u0131 ba\u015Flat", () => E(p), "flag", "primary"),
          F("Geri", Z, "left"));
      else if (P === "garage") {
        (R("Garaj"), I("G\xF6vde", "eyebrow"));
        let V = I("", "row");
        for (let G = 0; G < 2; G++)
          F(
            ["Cabrio", "Spor coupe"][G],
            () => {
              G !== t.model && ((t.model = G), i(), s.swap(), M("garage"));
            },
            "car",
            G === t.model ? "selected" : "",
            V,
          );
        I(
          "Boya \xB7 " +
            [
              "Mor",
              "K\u0131rm\u0131z\u0131",
              "Turkuaz",
              "Turuncu",
              "\u0130nci beyaz\u0131",
              "Antrasit",
              "Mavi",
              "Fu\u015Fya",
            ][t.color],
          "eyebrow",
        );
        let O = I("", "swatches");
        (Kr.forEach((G, j) => {
          let ne = F(
            "",
            () => {
              ((t.color = j), i(), s.refresh(), M("garage"));
            },
            "",
            "swatch " + (j === t.color ? "selected" : ""),
            O,
          );
          ((ne.style.backgroundColor = "#" + G.toString(16).padStart(6, "0")),
            ne.setAttribute("aria-label", "Renk " + (j + 1)));
        }),
          F("Yola d\xF6n", _, "play", "primary"),
          F("Geri", Z, "left"));
      } else if (P === "settings") {
        R("Ayarlar");
        let V = (O, G, j, ne) =>
          F(
            O + " <span>" + ne + "</span>",
            () => {
              (G(), i(), s.refresh(), M("settings"));
            },
            j,
          );
        (V("Ses", S, t.sound ? "volume" : "mute", t.sound ? "A\xE7\u0131k" : "Kapal\u0131"),
          V(
            "Radyo \xB7 Dalga 96",
            () => {
              ((t.radio = !t.radio), e.station(t.radio), t.radio && !t.sound && S());
            },
            "volume",
            t.radio ? "A\xE7\u0131k" : "Kapal\u0131",
          ),
          V(
            "G\xF6ky\xFCz\xFC",
            () => {
              ((t.night = +!t.night), s.sky());
            },
            t.night ? "moon" : "sun",
            t.night ? "Gece" : "G\xFCn bat\u0131m\u0131",
          ),
          V("Kamera", () => s.camera(), "camera", s.label()),
          V(
            "G\xF6r\xFCnt\xFC",
            () => {
              ((t.quality = (t.quality + 1) % 3), s.quality());
            },
            "display",
            ["Otomatik", "Performans", "Y\xFCksek"][t.quality],
          ),
          F("Geri", Z, "left"));
      } else if (P === "help")
        (R("Kontroller"),
          I(
            r
              ? "<p>Soldaki oklarla y\xF6n ver. Sa\u011Fda, uzun pedal gaz ve k\u0131sa pedal fren. Durdu\u011Funda frene bas\u0131l\u0131 tutarak geri git.</p>"
              : "<p>W A S D veya y\xF6n tu\u015Flar\u0131yla s\xFCr. Fren i\xE7in S tu\u015Funa bas. Durunca geri gitmek i\xE7in tu\u015Fa bas\u0131l\u0131 tut.</p>",
          ),
          I(
            r
              ? "<p>Virajlarda el freni i\xE7in daire i\xE7indeki P simgesini kullan. Durup \xE7\u0131k\u0131\u015F simgesine dokunarak ara\xE7tan in. Y\xFCr\xFCrken ko\u015Fmak i\xE7in ko\u015Fu simgesini bas\u0131l\u0131 tut.</p>"
              : "<p>F ile ara\xE7tan in veya araca bin. Bo\u015Fluk tu\u015Fu ara\xE7ta el frenini \xE7eker, yayayken ko\u015Fturur. C kameray\u0131, M sesi de\u011Fi\u015Ftirir. G yar\u0131\u015Flar\u0131, Esc men\xFCy\xFC a\xE7ar. R sahile d\xF6nd\xFCr\xFCr.</p>",
          ),
          I(
            "<p>Kameray\u0131 d\xF6nd\xFCrmek i\xE7in g\xF6r\xFCnt\xFCy\xFC s\xFCr\xFCkle. Yar\u0131\u015Fta sar\u0131 i\u015Faretleri s\u0131rayla ge\xE7. Mini haritada K kuzeyi g\xF6sterir. Haritay\u0131 a\xE7mak i\xE7in mini haritaya dokun veya H tu\u015Funa bas. Yol ya da hedef se\xE7. Rota \xE7iz ile sar\u0131 hatt\u0131 takip et. H\u0131zl\u0131 git ile arabanla oraya ge\xE7.</p>",
          ),
          F("Geri", Z, "left"));
      else if (P === "finish" || P === "timeout") {
        let V = P === "finish",
          O = V && (!t.best[H.id] || H.time < t.best[H.id]);
        (O && ((t.best[H.id] = H.time), i()),
          R(V ? "Tur tamamland\u0131!" : "S\xFCre doldu"),
          I(H.rt.name + " \xB7 " + H.i + " / " + H.rt.points.length + " kap\u0131", "muted"),
          I(hh(rt(H.time, H.rt.time)), "time"),
          O && I("Yeni ki\u015Fisel rekor!", "eyebrow"),
          F("Tekrar dene", () => E(H.id), "reset", "primary"),
          F("Serbest s\xFCr\xFC\u015F", _, "car"));
      }
    }
    function E(P) {
      (n.begin(P), _());
    }
    function S() {
      ((t.sound = !t.sound), e.toggle(t.sound), Ms("audio", t.sound ? "volume" : "mute"), i());
    }
    function L() {
      (s.camera(), v(s.label()));
    }
    ((Ce("flag").onclick = () => M("routes")),
      (Ce("audio").onclick = S),
      (Ce("camera").onclick = L),
      (Ce("pause").onclick = () => M()),
      (Ce("radar").onclick = Ce("gpsbar").onclick = Ce("citymap").onclick = () => M("atlas")),
      (Ce("resumeX").onclick = _),
      (Ce("exit").onclick = () => n.enter()));
    let b = {
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
      KeyA: "left",
      KeyS: "down",
      KeyW: "up",
      KeyD: "right",
      Space: "hand",
    };
    (addEventListener("keydown", (P) => {
      if (!(P.ctrlKey || P.altKey || P.metaKey)) {
        if ((t.sound && e.enable(), P.code === "Escape" || P.code === "KeyP")) {
          P.repeat || (c ? _() : M());
          return;
        }
        if (P.code === "KeyH" && !P.repeat) {
          c === "atlas" ? _() : (!c || c === "main") && M("atlas");
          return;
        }
        if (!c) {
          if (b[P.code]) {
            (P.preventDefault(), (o[b[P.code]] = !0), y());
            return;
          }
          if (!P.repeat)
            switch (P.code) {
              case "KeyF":
                n.enter();
                break;
              case "KeyR":
                n.reset();
                break;
              case "KeyG":
                M("routes");
                break;
              case "KeyC":
                L();
                break;
              case "KeyM":
                S();
                break;
            }
        }
      }
    }),
      addEventListener("keyup", (P) => {
        b[P.code] && ((o[b[P.code]] = !1), y());
      }),
      addEventListener("pointerdown", (P) => {
        if ((t.sound && e.enable(), c)) return;
        let H = P.target.closest("button");
        (H &&
          H.dataset.key &&
          (P.preventDefault(), H.setPointerCapture(P.pointerId), a.set(P.pointerId, H.dataset.key), y()),
          !H &&
            P.target === Ce("scene") &&
            ((u = { id: P.pointerId, x: P.clientX, y: P.clientY }), P.target.setPointerCapture(P.pointerId)));
      }),
      addEventListener("pointermove", (P) => {
        u &&
          u.id === P.pointerId &&
          (s.orbit((P.clientX - u.x) / innerWidth, (P.clientY - u.y) / innerHeight),
          (u.x = P.clientX),
          (u.y = P.clientY));
      }));
    for (let P of ["pointerup", "pointercancel", "lostpointercapture"])
      addEventListener(P, (H) => {
        (a.delete(H.pointerId), y(), (u == null ? void 0 : u.id) === H.pointerId && (u = null));
      });
    (addEventListener("contextmenu", (P) => P.preventDefault()),
      addEventListener("blur", f),
      document.addEventListener("visibilitychange", () => {
        document.hidden && !c && M();
      }),
      (window.cortexBack = () => {
        c ? _() : M();
      }),
      (window.cortexPause = () => {
        c || M();
      }));
    function A() {
      let P = n.car,
        H = Math.round(Ie(P.v) * 3.6),
        Y = n.race;
      (g !== H &&
        ((Ce("gear").textContent = P.v < -0.23 ? "R" : "D" + rt(6, ut(H / 32) + 1)),
        (Ce("speed").innerHTML = "<span>" + "0".repeat(3 - String(H).length) + "</span>" + H),
        [...Ce("rev").children].forEach((R, I) => R.classList.toggle("on", I < 4 + ut(rt(20, H * 0.106)))),
        (g = H)),
        (d < n.t - 0.064 || n.t === 0) &&
          ((Ce("place").textContent = Di(n.me())),
          Fo(n),
          lh(n),
          (d = n.t),
          n.foot && (Ce("away").textContent = Math.round(Wt(n.car, n.player)) + " m")),
        (Ce("hint").style.opacity = n.hasMoved || Y ? 0 : 1),
        (Ce("racebar").hidden = !Y),
        Y
          ? ((Ce("next").textContent = "\u25C6 " + (Y.i + 1) + " / " + Y.rt.points.length),
            (Ce("left").textContent = Math.ceil(Wt(P, $n(Y.rt, Y.i))) + " m"),
            (Ce("timer").textContent = Ho(Math.ceil(Y.rt.time - pt(0, Y.time)))),
            (Ce("count").textContent = Y.time < 0 ? Math.ceil(-Y.time) : Y.time < 0.8 ? "BA\u015ELA" : ""))
          : (Ce("count").textContent = ""));
    }
    return { K: l, show: M, close: _, paused: () => !!c, dragging: () => !!u, update: A, phone: x, say: v, touch: r };
  }
  var dh = "@asset64:audio/radio-loop.ogg";
  function fh() {
    let n,
      e,
      t,
      i,
      s,
      r,
      o,
      a,
      l = !0,
      c = !0,
      h,
      d;
    function u() {
      ((h = n.createGain()), (h.gain.value = 0), h.connect(e));
      let f = Uint8Array.from(atob(dh), (y) => y.charCodeAt(0));
      n.decodeAudioData(f.buffer)
        .then((y) => {
          ((d = n.createBufferSource()), (d.buffer = y), (d.loop = !0), d.connect(h), d.start());
        })
        .catch(() => {
          c = !1;
        });
    }
    function p() {
      if (l) {
        if (n) {
          n.state === "suspended" && n.resume().catch(() => {});
          return;
        }
        try {
          let _ = function (M, E) {
            let S = n.createBiquadFilter(),
              L = n.createGain();
            return (
              (L.gain.value = 0),
              (S.type = "bandpass"),
              (S.Q.value = E),
              (S.frequency.value = M),
              x.connect(S),
              S.connect(L),
              L.connect(e),
              L
            );
          };
          ((n = new AudioContext()),
            (e = n.createGain()),
            (e.gain.value = 0.36),
            e.connect(n.destination),
            (i = n.createGain()),
            (i.gain.value = 0),
            i.connect(e));
          let f = n.createBiquadFilter();
          ((f.type = "lowpass"),
            (f.frequency.value = 299),
            (f.Q.value = 1.38),
            f.connect(i),
            (s = n.createOscillator()),
            (s.type = "sawtooth"),
            (s.frequency.value = 48),
            s.connect(f),
            s.start(),
            (r = n.createOscillator()),
            (r.type = "triangle"),
            (r.frequency.value = 42),
            r.connect(f),
            r.start(),
            (t = n.createBuffer(1, n.sampleRate * 2, n.sampleRate)));
          let y = t.getChannelData(0);
          for (let M = 0; M < y.length; M++) y[M] = Math.random() * 2 - 1;
          let x = n.createBufferSource();
          ((x.buffer = t), (x.loop = !0), (a = _(650, 0.87)), (o = _(1300, 10)), x.start(), u());
        } catch {
          l = !1;
        }
      }
    }
    function g(f, y, x = !1) {
      if (!n) return;
      let _ = n.currentTime,
        M = Math.abs(f.car.v),
        E = 38 + Math.min(26, M * 3.5) + (M % 13) * 7;
      (e.gain.setTargetAtTime(l && !x ? 0.35 : 0, _, 0.067),
        h.gain.setTargetAtTime(c && !f.foot ? 0.56 : 0, _, 0.48),
        s.frequency.setTargetAtTime(E, _, 0.116),
        r.frequency.setTargetAtTime(E * 0.497, _, 0.099),
        i.gain.setTargetAtTime(f.foot ? 0 : 0.087 + M * 0.0035 + (y.up ? 0.096 : 0), _, 0.12),
        a.gain.setTargetAtTime(0.021 + M * 0.004, _, 0.24),
        o.gain.setTargetAtTime(!f.foot && (y.hand || f.car.brake) && M > 4 ? 0.569 : 0, _, 0.075));
    }
    function v(f, y = 0.22, x = 0, _ = 0.16, M = f) {
      if (!n || !l) return;
      let E = n.currentTime + x,
        S = n.createOscillator(),
        L = n.createGain();
      ((S.type = "sine"),
        (L.gain.value = 0),
        S.connect(L),
        L.connect(e),
        S.frequency.setValueAtTime(f, E),
        S.frequency.exponentialRampToValueAtTime(M, E + y),
        L.gain.setValueAtTime(0, E),
        L.gain.linearRampToValueAtTime(_, E + 0.015),
        L.gain.exponentialRampToValueAtTime(1e-4, E + y),
        S.start(E),
        S.stop(E + y + 0.01));
    }
    function m(f, y) {
      (f === "beep" && v(y === 0 ? 982 : 524, 0.39),
        f === "ding" && (v(698), v(1047, 0.28, 0.091)),
        f === "finish" && [523, 659, 784, 1047, 1319].forEach((x, _) => v(x, 0.72, _ * 0.11)),
        f === "timeout" && v(330, 0.61, 0, 0.21, 98),
        f === "impact" && (v(109, 0.418, 0, 0.7, 26), v(65, 0.376, 0, 0.62, 32)),
        (f === "enter" || f === "exit") && v(159, 0.225, 0, 0.38, 39));
    }
    return {
      enable: p,
      update: g,
      cue: m,
      station(f) {
        c = f;
      },
      toggle(f, y = !0) {
        ((l = f), l && y ? p() : n && e.gain.setTargetAtTime(0, n.currentTime, 0.03));
      },
    };
  }
  function ag() {
    let n = Wn(96, 96),
      e = n.createRadialGradient(48, 48, 0, 48, 48, 48);
    (e.addColorStop(0, "rgba(8,4,22,.94)"),
      e.addColorStop(0.54, "rgba(8,4,22,.65)"),
      e.addColorStop(1, "rgba(8,4,22,0)"),
      (n.fillStyle = e),
      n.fillRect(0, 0, 96, 96));
    let t = new kn(1, 1);
    return (t.rotateX(-bt * 0.5), new lt(t, new hs({ map: Xn(n), transparent: !0, depthWrite: !1, side: wn })));
  }
  function og(n) {
    let e = new ht(),
      t = new xt(),
      i = [];
    for (let r of [-1, 1]) {
      let o = r * 6.47;
      e.rod([o, 0.02, 0], [o, 4.44, 0], 0.103, 0.065, 16761417, 1, 8);
      for (let a of [1, 2.5, 4]) i.push([o, a, 0, 2.35, 16756019, 0.71]);
      e.q(
        [o - 0.41, 0.051, -0.22],
        [o + 0.41, 0.051, -0.22],
        [o + 0.41, 0.051, 0.22],
        [o - 0.41, 0.051, 0.22],
        16764499,
        1,
      );
    }
    for (let r of [-1, 1]) e.q([0, 3.65, 0], [r * 1.04, 4.38, 0], [r * 1.04, 4.85, 0], [0, 4.19, 0], 16764758, 1);
    (e.box(0, 0.054, 0, 13, 0.04, 0.18, 16761159, 1),
      t.add(e.mesh(n.material), Ci(i)),
      (t.visible = !1),
      n.world.add(t));
    let s = new lt(
      new kn(12.88, 4.42),
      new Ot({
        transparent: !0,
        depthWrite: !1,
        side: Qt,
        blending: rs,
        vertexShader:
          "varying vec2 t;void main(){t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec2 t;void main(){float a=.035+.36*pow(abs(t.x-.5)*2.,5.)+.47*pow(1.-t.y,12.);gl_FragColor=vec4(.99,.59,.078,a*(1.-smoothstep(.64,1.,t.y)));}",
      }),
    );
    return (
      (s.position.y = 2.22),
      t.add(s),
      (r) => {
        if (((t.visible = !!r), !r)) return;
        let o = $n(r.rt, r.i),
          st = r.rt.start,
          a = r.i ? $n(r.rt, r.i - 1) : st ? { x: st[0], z: st[1] } : { x: 6.59, z: 312 };
        (t.position.set(o.x, cortexRoadY(o.x, o.z), o.z), (t.rotation.y = -Math.atan2(o.x - a.x, a.z - o.z)));
      }
    );
  }
  function lg(n, e) {
    let t = [];
    for (let i = 0; i < 38; i++) {
      let s = i % 2 ? 1 : -1,
        r = i % 3 === 0 ? -1 : 1,
        o = Do(
          n.material,
          kt([10903885, 15906452, 7882031]),
          kt([14501729, 15522246, 16040030, 5618853, 7830707]),
          kt([3158091, 3819357, 8471386]),
          i % 4 === 1,
        ),
        a = o.model;
      ((a.rotation.y = r > 0 ? bt : 0),
        a.position.set(s > 0 ? 13.72 : -xe(15.18, 16.57), 0.155, -450 + ((i * 104 + 151) % 918)),
        i === 0 && (a.position.z = 292),
        i === 1 && (a.position.z = 274));
      let l = e.clone();
      (l.scale.set(0.96, 1, 1.2),
        (l.position.y = 0.018),
        a.add(l),
        n.world.add(a),
        t.push({ ...o, s, dir: r, v: xe(0.77, 1.55) }));
    }
    return (i, s, r) => {
      for (let o of t) {
        let a = o.model;
        if (
          ((a.position.z += o.v * r * o.dir),
          Ie(a.position.z) > 477 && ((o.dir *= -1), (a.rotation.y += bt)),
          (a.visible = sn(a.position.x - i.x, a.position.z - i.z) < 87),
          a.visible)
        ) {
          let l = Ie(a.position.z - 120 * Math.round(a.position.z / 120));
          ((a.position.y = o.s > 0 && l < 10 ? 0.01 : 0.155), o.animate(s * 3.85 * o.v, 0.56));
        }
      }
    };
  }
  function cg(n) {
    let e = new ht();
    for (let i = 0; i < 11; i++) {
      let s = xe(-87, -38),
        r = xe(11, 21),
        o = xe(-28, 28);
      for (let a of [-1, 1]) {
        let l = [s + 0.72 * a, r + 0.324, o],
          c = xe(-0.31, 0.47);
        (e.tri([s, r, o + 0.22], [s, r, o - 0.195], l, 4268859),
          e.tri([s + 0.464 * a, r + 0.267, o + 0.129], l, [s + a * 1.456, r + c, o + 0.14], 4268859));
      }
    }
    let t = e.mesh(n.material);
    return (
      n.world.add(t),
      (i, s) => {
        t.position.set(Oe(s * 0.13) * 14, 0, 198 - 2.4 * (s % 318));
      }
    );
  }
  function hg() {
    let n = { model: 0, color: 0, night: 0, quality: 0, sound: !0, radio: !0, best: [0, 0] };
    try {
      let t = JSON.parse(localStorage.getItem("cortex.sunset.v1"));
      t && Array.isArray(t.best) && (n = { ...n, ...t });
    } catch {}
    return [
      n,
      () => {
        try {
          localStorage.setItem("cortex.sunset.v1", JSON.stringify(n));
        } catch {}
      },
    ];
  }
  async function ug() {
    await Promise.all([
      Qo(),
      cortexReadRelief(),
      document.fonts.load("96px signature"),
      document.fonts.load("800 79px text"),
      document.fonts.load("italic 800 84px display"),
      document.fonts.load("48px racer"),
    ]);
    let n = Ce("scene"),
      e = fh(),
      [t, i] = hg(),
      s = Gc(n),
      terrainReady = await alpineMaterials(s),
      cortexTerrainReady = (s.terrainUpdate = cortexTerrain(s)),
      cortexWaterMesh = cortexWater(s),
      cortexBridgeMesh = cortexBridges(s),
      r = Yc(s),
      o = Zc(s),
      cortexGrassUpdate = cortexMeadow(s),
      a = s.camera,
      l = s.world,
      c = ag(),
      h = eh(q),
      d = h.car,
      u = [Lo(s.material), Lo(s.material, 0, !0)],
      p = Do(s.material),
      g = u[t.model];
    if (/[?&]debug\b/.test(location.search)) window.__dbg = { h, s, t, d, H: cortexTerrainH, G: cortexGround, W: WORLD, R: fn, Y: cortexRoadY };
    l.add(g.group, p.model);
    let v = c.clone();
    (v.scale.set(0.96, 1, 1.24), l.add(v), Ko(h.bots));
    let f = [7876420, 11580874, 2314594, 2828093, 14255157, 4671609, 14826048, 2103857].map((ue, C) =>
        Kc(s.material, ue, C % 3 === 1),
      ),
      y = Ci([
        [-0.66, 0.69, 2.17, 0.97, 16717073, 0.93],
        [0.66, 0.69, 2.17, 0.97, 16717073, 0.93],
      ]),
      x = Ci([
        [-0.63, 0.696, -2.25, 1.86, 14217727, 0.96],
        [0.63, 0.696, -2.25, 1.86, 14217727, 0.96],
      ]);
    for (let [ue, C] of h.bots.entries()) {
      ((C.object = f[ue === 9 ? 6 : ue % f.length].clone()), (C.glows = [x.clone(), y.clone()]));
      let Le = c.clone();
      ((Le.position.y = 0.034), Le.scale.set(3.34, 1, 6.6), C.object.add(Le, ...C.glows), l.add(C.object));
    }
    let _ = lg(s, c),
      M = cg(s),
      E = og(s),
      S = 0,
      L = 0,
      b = !0,
      A = !0,
      P = 0,
      H = 0,
      Y = 0,
      R = 0,
      I = !1,
      F = !0,
      Z = 1,
      V = 0,
      O = 0,
      G = 0,
      j = t.night,
      ne = { x: -400, z: 900 },
      $ = {
        label: () =>
          h.foot ? ["Yak\u0131n takip", "Uzak takip"][G % 2] : ["Yak\u0131n takip", "Uzak takip", "Kaput"][G],
        camera: () => {
          ((G = (G + 1) % (h.foot ? 2 : 3)), (H = Y = 0), (b = !0));
        },
        orbit: (ue, C) => {
          ((H = gs(H - ue * 4.6)), (Y = Un(Y + C * 3.65, -0.66, 3.85)), (R = h.t + 1.16));
        },
        swap: () => {
          (l.remove(g.group), (g = u[t.model]), l.add(g.group), (b = !0));
        },
        quality: () => {
          ((Z = t.quality === 1 ? 0.62 : t.quality === 2 ? 1.16 : navigator.maxTouchPoints ? 0.832 : 1),
            s.resize(Z),
            (b = !0),
            (O = V = 0));
        },
        resume: () => {
          ((S = 0), (b = !0));
        },
        refresh: () => {
          b = !0;
        },
        sky: () => {
          ((j = t.night), (A = !0));
        },
      },
      B = uh(h, e, t, i, $);
    ($.quality(), e.toggle(t.sound, !1), e.station(t.radio));
    function q(ue, C) {
      switch ((e.cue(ue, C), ue)) {
        case "enter":
        case "exit":
          (B.phone(), (P = h.me().h), (G = 0), (H = Y = 0));
          break;
        case "msg":
          B.say(C);
          break;
        case "reset":
          ((I = !1), (F = !0), (G = 0), (H = Y = P = 0), (R = 0), B.phone(), (A = !0));
          break;
        case "travel":
          ((P = d.h), (I = !0), (F = !0), B.say(C), B.phone());
          break;
        case "start":
          ((I = !0), (F = !0), B.phone());
          break;
        case "finish":
        case "timeout":
          setTimeout(() => B.show(ue, C), 280);
          break;
      }
    }
    let oe = new z();
    function se(ue) {
      let C = h.me(),
        Le = h.foot;
      ((Ie(d.v) > 1 || Le || h.race) && (I = !0),
        !B.dragging() &&
          h.t > R &&
          (Ie(Le ? C.speed : d.v) > 0.3 || h.race) &&
          ((H *= Math.exp(-ue * 3.6)), (Y *= Math.exp(-ue * 3.65))));
      let pe = rt(1, Ie(d.v) / 47),
        Me = !I && !Le && G === 0,
        de = Me ? -0.327 : 0,
        $e = C.h + de;
      (F && ((P = $e), (F = !1)), (P += gs($e - P) * (1 - Math.exp(-ue * (Le ? 10.3 : 6.94)))));
      let Se = P + H,
        U = G === 1,
        T = innerWidth / innerHeight,
        k = T < 1.08,
        te = Un(1.42 / T, 1, 2.46),
        ee = Le ? (U ? 3.17 : 2.045) : U ? 3.86 : 2.05 + 0.92 * pe + 0.32 * (I ? 1 : 0),
        Q = Le ? (U ? 5.15 : 3.46) : U ? 8.41 : 6.03 + pe * 1.22,
        ve = Y + h.damage * 0.073 * Oe(h.t * 49.83),
        ce = h.damage * 0.059 * Oe(h.t * 58.27);
      ((ee += ve + d.deck), (Q *= Math.sqrt(te)), (ee += 0.31 * (te - 1)));
      let me = k ? rt(91, 54 + (1.15 - T) * 59) : 53,
        Ae = Le ? 0 : 0.08 * pe,
        Fe = Me ? 0.29 : 0;
      if (G === 2 && !Le) {
        let K = C.h + H;
        (a.position.set(C.x + Oe(C.h) * 0.993, 1.129 + d.deck + ce, C.z - Ye(C.h) * 0.993),
          oe.set(a.position.x + Oe(K) * 8, d.deck + 0.553 - Y, a.position.z - Ye(K) * 8),
          (me += 14));
      } else {
        let K = C.x + Ye(Se) * Fe,
          qe = C.z + Oe(Se) * Fe,
          He = Le ? 1.175 : U ? 1.744 : 1.439 + Ae;
        (I && !Le && (He += 0.095), k && (He += 0.25));
        let Re = -Oe(Se),
          _e = Ye(Se);
        for (let [ge, Be, Je, it, low] of rn) {
          if (low) continue;
          if (C.x < ge - Q - 1 || C.x > Be + Q + 1 || C.z < Je - Q - 1 || C.z > it + Q + 1) continue;
          let Ve = (ge - 0.39 - C.x) / (Re || 1e-9),
            ie = (Be + 0.39 - C.x) / (Re || 1e-9),
            D = (Je - 0.39 - C.z) / (_e || 1e-9),
            le = (it + 0.39 - C.z) / (_e || 1e-9),
            re = pt(rt(Ve, ie), rt(D, le)),
            Ue = rt(pt(Ve, ie), pt(D, le));
          re > 0 && re < Q && re <= Ue && ((ee += rt(3.23, (Q - re) * 0.77)), (Q = pt(0.24, re)));
        }
        let footY = Le ? (C.y !== void 0 ? C.y : cortexGround(C.x, C.z)) : d.deck;
        (a.position.set(C.x + Re * Q + ce, ee, C.z + _e * Q),
          oe.set(K, He + footY + Y * 0.22, qe));
        a.position.y = Math.max(
          a.position.y + (Le ? footY - d.deck : 0),
          cortexTerrainH(a.position.x, a.position.z) + 0.8,
        );
      }
      ((a.fov = me + pe * 6), a.updateProjectionMatrix(), a.lookAt(oe));
    }
    function he(ue = 0) {
      var Me;
      let C = h.me(),
        Le = h.t,
        pe = ((Me = h.race) == null ? void 0 : Me.id) === 1 ? 1 : t.night;
      (pe !== j && ((j = pe), (A = !0)),
        o(C.x, C.z),
        r(C.x, C.z),
        se(ue),
        window.__dbgCam && (a.position.set(...window.__dbgCam.p), a.lookAt(...window.__dbgCam.t), a.updateMatrixWorld()),
        cortexGrassUpdate(a.position.x, a.position.z),
        g.group.position.set(d.x, d.deck, d.z),
        (g.group.rotation.y = -d.h),
        (g.group.rotation.x = Math.atan2(
          cortexGround(d.x + Oe(d.h) * 1.5, d.z - Ye(d.h) * 1.5, d.deck + 0.6) -
            cortexGround(d.x - Oe(d.h) * 1.5, d.z + Ye(d.h) * 1.5, d.deck + 0.6),
          3,
        )),
        (g.body.rotation.z =
          d.roll +
          Math.atan2(
            cortexGround(d.x + Ye(d.h) * 0.9, d.z + Oe(d.h) * 0.9, d.deck + 0.6) -
              cortexGround(d.x - Ye(d.h) * 0.9, d.z - Oe(d.h) * 0.9, d.deck + 0.6),
            1.8,
          ) *
            0.8),
        (g.body.rotation.x = -0.042 * d.bounce));
      for (let { w: de, rim: $e, front: Se } of g.wheels)
        ((de.rotation.y = Se ? -d.turn * 0.44 : 0), ($e.rotation.x = -d.wheel));
      if (((g.person.visible = !h.foot), (p.model.visible = v.visible = h.foot), h.foot)) {
        let de = rt(Ie(C.x - 116 * Math.round(C.x / 116)), Ie(C.z - 120 * Math.round(C.z / 120))) > 9.98 || C.x < -10,
          $e = fn(C.x, C.z);
        (p.model.position.set(
          C.x,
          (C.y = cortexGround(C.x, C.z, C.y !== void 0 ? C.y + 0.5 : void 0)) +
            (Xt(C.x, C.z) ? (de ? 0.159 : 0) : $e && $e.d < $e.seg.road.width ? 0.035 : 0),
          C.z,
        ),
          (p.model.rotation.y = -C.h),
          p.animate(C.phase, rt(1, Ie(C.speed) / 5 + 0.031)),
          v.position.copy(p.model.position),
          (v.position.y += 0.017));
      }
      for (let de of h.bots) {
        let $e = Wt(de, C),
          Se = de.object;
        ((Se.visible = $e < 205),
          Se.visible &&
            (Se.position.set(de.x, de.regional ? (de.y || 0) + 0.041 : 0.011, de.z),
            (Se.rotation.y = -de.h),
            (de.glows[0].visible = de.glows[1].visible = $e < 117)));
      }
      (_(C, Le, ue),
        M(C, Le),
        E(h.race),
        (A || Wt(d, ne) > 97) &&
          ((g.group.visible = !1),
          (s.uni.night.value = j),
          s.updateProbe(g.group.position),
          (g.group.visible = !0),
          (A = !1),
          (ne = { x: d.x, z: d.z })),
        (s.carY = d.deck),
        s.terrainUpdate(a),
        cortexBridgeLod(a.position.x, a.position.z),
        s.render(Le, d, d.brake ? 1 : 0, j, Kr[t.color]),
        B.update(),
        e.update(h, B.K, B.paused()));
    }
    function Te(ue) {
      if (B.paused() && !b) {
        S = ue;
        return;
      }
      let C = S ? pt(0, (ue - S) / 1e3) : 0;
      S = ue;
      let Le = rt(0.125, C);
      if (!B.paused()) {
        let pe = Math.ceil(Le * 100);
        for (let Me = 0; Me < pe; Me++) h.step(Le / pe, B.K);
      }
      if (
        (he(B.paused() ? 0 : Le),
        (b = !1),
        L++,
        t.quality === 0 && !B.paused() && L > 10 && C > 0 && C < 0.48 && ((O += C), V++, O > 2.86))
      ) {
        let pe = V / O;
        (pe < 27 && Z > 0.584
          ? ((Z = pt(0.58, Z - 0.16)), s.resize(Z))
          : pe > 55 && Z < 0.96 && ((Z += 0.09), s.resize(Z)),
          (O = V = 0));
      }
    }
    function ye(ue) {
      (Te(ue), requestAnimationFrame(ye));
    }
    (addEventListener("resize", () => {
      b = !0;
    }),
      n.addEventListener("webglcontextlost", (ue) => {
        (ue.preventDefault(),
          (Ce("boot").hidden = !1),
          (Ce("status").textContent = "G\xF6r\xFCnt\xFC yenileniyor\u2026"));
      }),
      n.addEventListener("webglcontextrestored", () => location.reload()),
      he(),
      (Ce("boot").hidden = !0),
      requestAnimationFrame(ye));
  }
  ug().catch((n) => {
    (console.error(n),
      (Ce("status").textContent =
        "3B g\xF6r\xFCnt\xFC ba\u015Flat\u0131lamad\u0131. WebGL destekli g\xFCncel bir taray\u0131c\u0131 veya Android System WebView kullan."));
  });
})();
