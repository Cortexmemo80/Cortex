// Bridges of Sunset Bay: concrete beam bridges on piers, sea causeways with lamps, and
// the steel deck-arch bridge over the Red Canyon. Built once, from the road profiles.

// an oriented box from A to B (centres of the bottom face), w wide and h tall
function cortexBeam(g, A, B, w, h, color, mat = 0) {
  const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2];
  const hl = Math.hypot(dx, dz) || 1;
  const sx = (-dz / hl) * w * 0.5, sz = (dx / hl) * w * 0.5;
  const P = (Q, s, up) => [Q[0] + sx * s, Q[1] + up, Q[2] + sz * s];
  const a0 = P(A, -1, 0), a1 = P(A, 1, 0), a2 = P(A, 1, h), a3 = P(A, -1, h);
  const b0 = P(B, -1, 0), b1 = P(B, 1, 0), b2 = P(B, 1, h), b3 = P(B, -1, h);
  g.q(a0, b0, b3, a3, color, mat);
  g.q(b1, a1, a2, b2, color, mat);
  g.q(a3, b3, b2, a2, color, mat);
  g.q(a1, b1, b0, a0, color, mat);
  g.q(a0, a3, a2, a1, color, mat);
  g.q(b1, b2, b3, b0, color, mat);
}

// path nodes of a road between two distances along it, with heights and side vectors
function cortexSpanNodes(road, d0, d1) {
  const out = [];
  const P = road.path, C = road.cum;
  for (let i = 0; i < P.length; i++) {
    if (C[i] < d0 - 0.01 || C[i] > d1 + 0.01) continue;
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    out.push({ x: P[i].x, z: P[i].z, y: road.ys[i], d: C[i], rx: (a.z - b.z) / l, rz: (b.x - a.x) / l, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l });
  }
  return out;
}

const cortexBridgeMeshes = [];
function cortexBridges(scene) {
  let g = null;
  const concrete = 0xa29e95, darkConcrete = 0x6f6b64, steel = 0xa4522b, steelDark = 0x7b3b1f;
  // WORLD road -> game road
  const roads = Yn.filter((r) => r.world);
  const arch = WORLD.landmarks.find((l) => l.kind === "archBridge");
  for (const b of WORLD.bridges) {
    // find the road and the distance range this span covers
    let road = null, d0 = 0, d1 = 0;
    const probe = b.pts[Math.min(1, b.pts.length - 1)];
    for (const r of roads) {
      if (r.world.name !== b.road || r.type !== b.type) continue;
      let best = -1, bd = 4;
      const W = r.world.pts;
      for (let k = 0; k < W.length; k++) {
        const dd = Math.hypot((W[k][0] - 994) * 10 - probe[0], (W[k][1] - 758) * 10 - probe[1]);
        if (dd < bd) ((bd = dd), (best = k));
      }
      if (best < 0) continue;
      road = r;
      const k0 = Math.max(0, best - 1), k1 = Math.min(W.length - 1, k0 + b.pts.length - 1);
      d0 = r.srcDist[k0];
      d1 = r.srcDist[k1];
      break;
    }
    if (!road || d1 - d0 < 4) continue;
    const isArch = b.kind === "arch";
    const nodes = cortexSpanNodes(road, d0, d1);
    if (nodes.length < 2) continue;
    // one mesh per ~260 m of bridge, so the parts off screen or far away are skipped
    const parts = new Map();
    const part = (d) => {
      const k = isArch ? 0 : Math.floor((d - d0) / 260);
      if (!parts.has(k)) parts.set(k, new ht());
      return (g = parts.get(k));
    };
    const w = road.width;
    const sea = b.kind === "sea";
    const deckColor = isArch ? steelDark : concrete;
    // deck slab and parapets
    for (let i = 0; i < nodes.length - 1; i++) {
      const A = nodes[i], B = nodes[i + 1];
      part(A.d);
      const side = (N, s, off, dy) => [N.x + N.rx * s * off, N.y + dy, N.z + N.rz * s * off];
      const thick = isArch ? 2.4 : 1.5, edge = w + 0.45;
      // underside and side faces (the road strip is the top)
      g.q(side(A, -1, edge, -thick), side(B, -1, edge, -thick), side(B, 1, edge, -thick), side(A, 1, edge, -thick), deckColor);
      for (const s of [-1, 1]) g.q(side(A, s, edge, -thick), side(B, s, edge, -thick), side(B, s, edge, 0.02), side(A, s, edge, 0.02), deckColor);
      // shoulders between the strip and the parapet
      for (const s of [-1, 1]) g.q(side(A, s, w - 0.05, 0.03), side(B, s, w - 0.05, 0.03), side(B, s, edge, 0.03), side(A, s, edge, 0.03), 0x8d8a84);
      if (isArch) {
        // steel railing: two rails on posts
        for (const s of [-1, 1]) {
          for (const hgt of [0.62, 1.12]) g.rod(side(A, s, w + 0.25, hgt), side(B, s, w + 0.25, hgt), 0.05, 0.05, steel, 0, 4);
          g.rod(side(A, s, w + 0.25, 0), side(A, s, w + 0.25, 1.15), 0.06, 0.06, steel, 0, 4);
        }
      } else {
        // concrete barrier
        for (const s of [-1, 1]) {
          const a = side(A, s, w + 0.18, 0), bb = side(B, s, w + 0.18, 0);
          cortexBeam(g, a, bb, 0.42, 0.92, darkConcrete);
        }
      }
    }
    // supports
    if (!isArch) {
      let next = d0 + 12;
      for (const N of nodes) {
        if (N.d < next || N.d > d1 - 8) continue;
        next = N.d + (sea ? 34 : 30);
        part(N.d);
        const ground = cortexTerrainH(N.x, N.z);
        const top = N.y - 1.5;
        if (top - ground < 1.2) continue;
        const foot = Math.min(ground, sea ? -6 : ground) - 1;
        // cap beam
        cortexBeam(g, [N.x - N.rx * (w - 0.5), top - 1.3, N.z - N.rz * (w - 0.5)], [N.x + N.rx * (w - 0.5), top - 1.3, N.z + N.rz * (w - 0.5)], 2, 1.3, darkConcrete);
        for (const s of [-1, 1]) {
          const cx = N.x + N.rx * s * w * 0.48, cz = N.z + N.rz * s * w * 0.48;
          g.rod([cx, foot, cz], [cx, top - 1.2, cz], 1.05, 0.95, concrete, 0, 8);
        }
      }
      // lamps along the sea causeways
      if (sea && road.type !== 4) {
        let k = 0;
        for (let d = d0 + 20; d < d1 - 10; d += 48, k++) {
          const i = nodes.findIndex((N) => N.d >= d);
          if (i < 0) break;
          const N = nodes[i], s = k % 2 ? 1 : -1;
          part(N.d);
          const bx = N.x + N.rx * s * (w + 0.2), bz = N.z + N.rz * s * (w + 0.2), y = N.y + 0.9;
          g.rod([bx, y, bz], [bx, y + 8.2, bz], 0.13, 0.09, 0x4f5961, 0, 6);
          const hx = bx - N.rx * s * 2.1, hz = bz - N.rz * s * 2.1;
          g.rod([bx, y + 8.1, bz], [hx, y + 8.5, hz], 0.08, 0.07, 0x4f5961, 0, 4);
          g.box(hx, y + 8.42, hz, 0.7, 0.16, 0.42, 0xfff0c6, 1);
          Ri(hx, y + 8.3, hz, 2.4, 16758637, 0.62);
        }
      }
    } else if (arch) cortexArch(part(d0), road, nodes, arch, steel, steelDark, concrete);
    for (const pg of parts.values()) {
      const mesh = pg.mesh(scene.material);
      mesh.geometry.computeBoundingSphere();
      scene.world.add(mesh);
      cortexBridgeMeshes.push(mesh);
    }
  }
  return cortexBridgeMeshes;
}
// far bridges are hidden: at 4 km they are a few hazy pixels
function cortexBridgeLod(x, z) {
  for (const m of cortexBridgeMeshes) {
    const s = m.geometry.boundingSphere;
    m.visible = Math.hypot(s.center.x - x, s.center.z - z) - s.radius < 4000;
  }
}

// Deck arch: two lattice ribs below the deck, springing from the canyon walls,
// with spandrel columns, bracing, and steel trestle approaches.
function cortexArch(g, road, nodes, arch, steel, steelDark, concrete) {
  const A = nodes[0], Z = nodes[nodes.length - 1];
  const L = Z.d - A.d;
  const deck = Math.max(...nodes.map((n) => n.y));
  const at = (d) => {
    // point on the deck line at distance d from its start
    let i = 0;
    while (i < nodes.length - 2 && nodes[i + 1].d - A.d < d) i++;
    const a = nodes[i], b = nodes[i + 1], f = Math.min(1, Math.max(0, (d - (a.d - A.d)) / Math.max(1e-3, b.d - a.d)));
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, y: a.y + (b.y - a.y) * f, rx: a.rx, rz: a.rz };
  };
  // springing points: where the canyon walls drop below the springing level
  const ys = arch.river + (deck - arch.river) * 0.42;
  let s0 = 0, s1 = L;
  for (let d = 0; d < L / 2; d += 1) {
    const p = at(d);
    if (cortexTerrainH(p.x, p.z) < ys) break;
    s0 = d;
  }
  for (let d = L; d > L / 2; d -= 1) {
    const p = at(d);
    if (cortexTerrainH(p.x, p.z) < ys) break;
    s1 = d;
  }
  s0 = Math.max(6, s0 - 4);
  s1 = Math.min(L - 6, s1 + 4);
  const span = s1 - s0, mid = (s0 + s1) / 2;
  const crown = deck - 3.4;
  const archY = (d) => ys + (crown - ys) * (1 - ((d - mid) / (span / 2)) ** 2);
  const depthAt = (d) => 5.2 - 1.8 * (1 - Math.abs((d - mid) / (span / 2)));
  const off = road.width - 1.6;
  const panels = Math.max(10, Math.round(span / 7.5));
  const pt = (d, s, y) => {
    const p = at(d);
    return [p.x + p.rx * s * off, y, p.z + p.rz * s * off];
  };
  for (const s of [-1, 1]) {
    for (let k = 0; k < panels; k++) {
      const da = s0 + (span * k) / panels, db = s0 + (span * (k + 1)) / panels;
      const ta = pt(da, s, archY(da)), tb = pt(db, s, archY(db));
      const ba = pt(da, s, archY(da) - depthAt(da)), bb = pt(db, s, archY(db) - depthAt(db));
      g.rod(ta, tb, 0.62, 0.62, steel, 0, 6);
      g.rod(ba, bb, 0.62, 0.62, steel, 0, 6);
      g.rod(ta, ba, 0.28, 0.28, steel, 0, 5);
      g.rod(k % 2 ? ta : ba, k % 2 ? bb : tb, 0.24, 0.24, steel, 0, 5);
    }
    g.rod(pt(s1, s, archY(s1)), pt(s1, s, archY(s1) - depthAt(s1)), 0.28, 0.28, steel, 0, 5);
    // skewback blocks where the arch meets the rock
    for (const d of [s0, s1]) {
      const p = pt(d, s, archY(d) - depthAt(d) - 2);
      g.box(p[0], p[1], p[2], 6, 7, 6, concrete);
    }
  }
  // lateral bracing between the ribs, spandrel columns up to the deck
  for (let k = 0; k <= panels; k++) {
    const d = s0 + (span * k) / panels, y = archY(d);
    g.rod(pt(d, -1, y), pt(d, 1, y), 0.3, 0.3, steelDark, 0, 5);
    if (k < panels) {
      const d2 = s0 + (span * (k + 1)) / panels;
      g.rod(pt(d, -1, y - depthAt(d)), pt(d2, 1, archY(d2) - depthAt(d2)), 0.2, 0.2, steelDark, 0, 4);
    }
    if (k % 2 === 0 && y < deck - 4.5) {
      const top = at(d).y - 2.4;
      for (const s of [-1, 1]) g.rod(pt(d, s, y), pt(d, s, top), 0.42, 0.42, steel, 0, 6);
      g.rod(pt(d, -1, top - 0.5), pt(d, 1, top - 0.5), 0.36, 0.36, steelDark, 0, 5);
      if (top - y > 14) g.rod(pt(d, -1, y + 1), pt(d, 1, top - 1), 0.16, 0.16, steelDark, 0, 4);
    }
  }
  // steel trestle bents for the approaches
  for (const [from, to] of [
    [4, s0 - 3],
    [s1 + 3, L - 4],
  ])
    for (let d = from; d < to; d += 14) {
      const p = at(d), top = p.y - 2.4;
      const ground = cortexTerrainH(p.x, p.z);
      if (top - ground < 2) continue;
      for (const s of [-1, 1]) {
        const x = p.x + p.rx * s * off, z = p.z + p.rz * s * off;
        g.rod([x, ground - 1, z], [x, top, z], 0.5, 0.42, steel, 0, 6);
      }
      for (let y = top - 1; y > ground + 3; y -= 9) g.rod(pt(d, -1, y), pt(d, 1, y - 7), 0.16, 0.16, steelDark, 0, 4);
    }
  // abutments
  for (const d of [0, L]) {
    const p = at(d);
    g.box(p.x, p.y - 4, p.z, 10, 7.6, 10, concrete);
  }
}
