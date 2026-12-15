// Sunset Bay terrain: world data decoding, ground height queries, the CDLOD terrain
// renderer, lakes and rivers, and the map. Included into the game bundle, it uses the
// bundle's three.js names: tn BufferGeometry, Ft Float32BufferAttribute, lt Mesh,
// Ot ShaderMaterial, ds DataTexture.

const CW = 1202, CH = 1536; // world grid, 10 m cells; cell (u, v) centre is world ((u+.5-994)*10, (v+.5-758)*10)
const cortexWorld = { ready: false, height: null, zone: null, surface: null, roadBit: null };
const CORTEX_DATA = {
  height: "@asset64:world/height.bin",
  zone: "@asset64:world/zone.bin",
  surface: "@asset64:world/surface.bin",
};
const CORTEX_SINK = 0.45; // the terrain sits this much lower under road cores

async function cortexInflate(b64) {
  let bytes;
  try {
    bytes = new Uint8Array(await (await fetch("data:application/octet-stream;base64," + b64)).arrayBuffer());
  } catch (e) {
    const s = atob(b64);
    bytes = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function cortexLoadWorld() {
  const [hb, zb, sb] = await Promise.all([
    cortexInflate(CORTEX_DATA.height),
    cortexInflate(CORTEX_DATA.zone),
    cortexInflate(CORTEX_DATA.surface),
  ]);
  const res = new Int16Array(hb.buffer, hb.byteOffset, CW * CH);
  const q = new Int16Array(CW * CH);
  const height = new Float32Array(CW * CH);
  for (let j = 0; j < CH; j++)
    for (let i = 0; i < CW; i++) {
      const id = j * CW + i;
      const a = i ? q[id - 1] : 0, b = j ? q[id - CW] : 0, c = i && j ? q[id - CW - 1] : 0;
      const p = c >= Math.max(a, b) ? Math.min(a, b) : c <= Math.min(a, b) ? Math.max(a, b) : a + b - c;
      q[id] = (res[id] + p) << 16 >> 16;
      height[id] = q[id] / 20;
    }
  const zone = new Uint8Array(CW * CH), roadBit = new Uint8Array(CW * CH);
  for (let i = 0; i < zone.length; i++) {
    zone[i] = zb[i] & 127;
    roadBit[i] = zb[i] >> 7;
  }
  Object.assign(cortexWorld, { height, zone, roadBit, surface: sb, ready: true });
  // Engine land mask: R land, G urban, B sand, A greenness.
  for (let v = 0; v < CH; v++)
    for (let u = 0; u < CW; u++) {
      const id = v * CW + u, o = id * 4, z = zone[id];
      const land = z !== 0 && z !== 12;
      Pt[o] = land ? 255 : 0;
      Pt[o + 1] = land && (z === 3 || z === 9) ? 255 : 0;
      Pt[o + 2] = land && z === 4 ? 255 : 0;
      Pt[o + 3] = land ? Math.min(255, 40 + sb[o + 1] * 0.63 + sb[o] * 0.22) : 0;
    }
  qo = !0;
}

// ---------------------------------------------------------------- height queries
function cortexCell(i, j) {
  i = i < 0 ? 0 : i > CW - 1 ? CW - 1 : i;
  j = j < 0 ? 0 : j > CH - 1 ? CH - 1 : j;
  return cortexWorld.height[j * CW + i];
}
function cortexZone(x, z) {
  if (!cortexWorld.ready) return 0;
  const i = Math.floor(x / 10 + 994), j = Math.floor(z / 10 + 758);
  return i < 0 || j < 0 || i >= CW || j >= CH ? 0 : cortexWorld.zone[j * CW + i];
}
// Catmull-Rom bicubic, the same surface the GPU draws.
function cortexTerrainH(x, z) {
  if (!cortexWorld.ready) return 0;
  const gx = x / 10 + 993.5, gz = z / 10 + 757.5;
  const i = Math.floor(gx), j = Math.floor(gz), tx = gx - i, tz = gz - j;
  const H = cortexWorld.height;
  const wx0 = ((-tx + 2) * tx - 1) * tx * 0.5, wx1 = ((3 * tx - 5) * tx * tx + 2) * 0.5, wx2 = ((-3 * tx + 4) * tx + 1) * tx * 0.5, wx3 = (tx - 1) * tx * tx * 0.5;
  const wz0 = ((-tz + 2) * tz - 1) * tz * 0.5, wz1 = ((3 * tz - 5) * tz * tz + 2) * 0.5, wz2 = ((-3 * tz + 4) * tz + 1) * tz * 0.5, wz3 = (tz - 1) * tz * tz * 0.5;
  if (i >= 1 && j >= 1 && i < CW - 2 && j < CH - 2) {
    let o = (j - 1) * CW + i - 1, r = 0;
    r += wz0 * (wx0 * H[o] + wx1 * H[o + 1] + wx2 * H[o + 2] + wx3 * H[o + 3]);
    o += CW;
    r += wz1 * (wx0 * H[o] + wx1 * H[o + 1] + wx2 * H[o + 2] + wx3 * H[o + 3]);
    o += CW;
    r += wz2 * (wx0 * H[o] + wx1 * H[o + 1] + wx2 * H[o + 2] + wx3 * H[o + 3]);
    o += CW;
    r += wz3 * (wx0 * H[o] + wx1 * H[o + 1] + wx2 * H[o + 2] + wx3 * H[o + 3]);
    return r;
  }
  let r = 0;
  const wz = [wz0, wz1, wz2, wz3];
  for (let k = 0; k < 4; k++) {
    const jj = j + k - 1;
    r += wz[k] * (wx0 * cortexCell(i - 1, jj) + wx1 * cortexCell(i, jj) + wx2 * cortexCell(i + 1, jj) + wx3 * cortexCell(i + 2, jj));
  }
  return r;
}
function cortexRoadSink(x, z) {
  // the GPU lowers the terrain under road cores so the road strips always show
  if (!cortexWorld.ready) return 0;
  const gx = x / 10 + 993.5, gz = z / 10 + 757.5;
  const i = Math.floor(gx), j = Math.floor(gz), tx = gx - i, tz = gz - j;
  const r = (a, b) => (a < 0 || b < 0 || a >= CW || b >= CH ? 0 : cortexWorld.roadBit[b * CW + a]);
  return ((r(i, j) * (1 - tx) + r(i + 1, j) * tx) * (1 - tz) + (r(i, j + 1) * (1 - tx) + r(i + 1, j + 1) * tx) * tz) * CORTEX_SINK;
}
// the drawn terrain surface (what grass and small things stand on)
function cortexSurfaceH(x, z) {
  return cortexTerrainH(x, z) - cortexRoadSink(x, z);
}
// slope (rise over run) of the 10 m grid around (x, z)
function cortexSlope(x, z) {
  if (!cortexWorld.ready) return 0;
  const i = Math.floor(x / 10 + 994), j = Math.floor(z / 10 + 758);
  return Math.hypot(cortexCell(i + 1, j) - cortexCell(i - 1, j), cortexCell(i, j + 1) - cortexCell(i, j - 1)) / 20;
}
// Road decks: surfaces of the roads near (x, z) with their heights.
function cortexRoadsAt(x, z, out) {
  out.length = 0;
  for (const s of Zs.get(bh(x, z)) || []) {
    const r = s.road;
    if (!r.ys) continue;
    const t = Math.max(0, Math.min(1, ((x - s.a.x) * s.dx + (z - s.a.z) * s.dz) / (s.L * s.L)));
    const d = Math.hypot(x - s.a.x - s.dx * t, z - s.a.z - s.dz * t);
    if (d > r.width + 1.1) continue;
    out.push(r.yAt(s.offset + t * s.L), s, d);
  }
  return out;
}
const cortexTmp = [];
let cortexLastDeck = null;
// Height of the walkable/drivable surface under (x, z). With a hint (the current
// height of whoever stands there) bridges above are ignored and decks below are kept.
function cortexGround(x, z, hint) {
  if (Xt(x, z)) return ((cortexLastDeck = null), 0);
  const t = cortexTerrainH(x, z);
  const roads = cortexRoadsAt(x, z, cortexTmp);
  let best = t, deck = null;
  for (let k = 0; k < roads.length; k += 3) {
    const y = roads[k];
    if (hint === undefined) {
      // no hint: a deck within a few metres of the ground is the road surface
      if (Math.abs(y - t) < 3.5 && (deck === null || Math.abs(y - t) < Math.abs(best - t))) {
        best = y;
        deck = roads[k + 1];
      }
    } else if (y <= hint + 2.2 && (deck === null ? y > t - 0.6 || Math.abs(y - hint) < 2 : y > best)) {
      best = y;
      deck = roads[k + 1];
    }
  }
  if (!deck) best -= cortexRoadSink(x, z);
  cortexLastDeck = deck;
  return best;
}
// Height of the nearest road at (x, z) (bridges included), else the ground.
function cortexRoadY(x, z) {
  const p = fn(x, z);
  if (p && p.d < p.seg.road.width + 3 && p.seg.road.ys) return p.seg.road.yAt(p.seg.offset + p.at * p.seg.L);
  return Xt(x, z) ? 0 : cortexGround(x, z);
}
// Off a deck that is high above the ground (bridges): not walkable/drivable.
function cortexDeckEdge(x, z, y) {
  if (Xt(x, z)) return false;
  const roads = cortexRoadsAt(x, z, cortexTmp);
  for (let k = 0; k < roads.length; k += 3) if (Math.abs(roads[k] - y) < 1.6 && roads[k + 2] <= roads[k + 1].road.width + 0.4) return false;
  return cortexTerrainH(x, z) < y - 2.5;
}
// Movement test for the car and the player: false where (x, z) cannot be entered from
// (ox, oz) at height y, the side of a bridge or a rock face too steep to climb.
function cortexBlocked(x, z, y, foot, ox, oz) {
  if (!cortexWorld.ready || Xt(x, z)) return false;
  const g = cortexGround(x, z, y + (foot ? 0.7 : 0.9));
  if (cortexLastDeck) return false;
  // leaving a deck sideways, high above the ground
  if (y - g > 2.2) {
    cortexGround(ox, oz, y + 0.5);
    if (cortexLastDeck) return true;
  }
  // climbing: block on rock faces
  const g0 = cortexTerrainH(ox, oz);
  if (g <= g0 + 0.01) return false;
  const run = Math.hypot(x - ox, z - oz);
  if (run < 1e-4) return false;
  const e = 1.2,
    sx = (cortexTerrainH(x + e, z) - cortexTerrainH(x - e, z)) / (2 * e),
    sz = (cortexTerrainH(x, z + e) - cortexTerrainH(x, z - e)) / (2 * e);
  return Math.hypot(sx, sz) > (foot ? 1.5 : 0.95);
}

// ---------------------------------------------------------------- textures
function cortexWorldTextures(uni) {
  const { height, zone, surface } = cortexWorld;
  const ht = new ds(height, CW, CH, 1028, 1015);
  ht.magFilter = ht.minFilter = 1003;
  ht.needsUpdate = true;
  // normals (xz), ambient occlusion and baked sun visibility
  const nt = new Uint8Array(CW * CH * 4);
  for (let j = 0; j < CH; j++)
    for (let i = 0; i < CW; i++) {
      const id = j * CW + i, o = id * 4;
      const dx = (cortexCell(i + 1, j) - cortexCell(i - 1, j)) / 20, dz = (cortexCell(i, j + 1) - cortexCell(i, j - 1)) / 20;
      const l = Math.hypot(dx, 1, dz);
      nt[o] = Math.round((-dx / l) * 127.5 + 127.5);
      nt[o + 1] = Math.round((-dz / l) * 127.5 + 127.5);
      nt[o + 2] = surface[o + 2];
      nt[o + 3] = surface[o + 3];
    }
  // materials: R sand, G farmland, B rock zone (.5 grey, 1 red canyon), A urban/paved
  // and S: R forest, G moisture, B wetland, A road
  const mt = new Uint8Array(CW * CH * 4), st = new Uint8Array(CW * CH * 4);
  for (let id = 0; id < CW * CH; id++) {
    const z = zone[id], o = id * 4;
    mt[o] = z === 4 ? 255 : 0;
    mt[o + 1] = z === 1 ? 255 : 0;
    mt[o + 2] = z === 11 ? 255 : z === 13 ? 128 : z === 7 ? 70 : 0;
    mt[o + 3] = z === 3 ? 255 : z === 9 ? 200 : 0;
    st[o] = surface[o];
    st[o + 1] = surface[o + 1];
    st[o + 2] = z === 2 ? 255 : z === 12 ? 160 : 0;
    st[o + 3] = cortexWorld.roadBit[id] * 255;
  }
  const lin = (data) => {
    const t = new ds(data, CW, CH, 1023, 1009);
    t.magFilter = 1006;
    t.minFilter = 1008;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  };
  uni.heightTex = { value: ht };
  uni.normalTex = { value: lin(nt) };
  uni.matTex = { value: lin(mt) };
  uni.surfTex = { value: lin(st) };
  uni.carY = { value: 0 };
}

// Shared GLSL: terrain height lookups and aerial perspective.
const cortexTerrainGLSL = `
uniform highp sampler2D heightTex;
float tcell(ivec2 c){c=clamp(c,ivec2(0),ivec2(1201,1535));return texelFetch(heightTex,c,0).r;}
float tBilinear(vec2 xz){
 vec2 g=xz*.1+vec2(993.5,757.5);vec2 f=floor(g);vec2 t=g-f;ivec2 b=ivec2(f);
 return mix(mix(tcell(b),tcell(b+ivec2(1,0)),t.x),mix(tcell(b+ivec2(0,1)),tcell(b+ivec2(1,1)),t.x),t.y);
}
vec4 crw(float t){return vec4(((-t+2.)*t-1.)*t,((3.*t-5.)*t*t+2.),((-3.*t+4.)*t+1.)*t,(t-1.)*t*t)*.5;}
float tBicubic(vec2 xz){
 vec2 g=xz*.1+vec2(993.5,757.5);vec2 f=floor(g);vec2 t=g-f;ivec2 b=ivec2(f);
 vec4 wx=crw(t.x),wz=crw(t.y);float r=0.;
 for(int j=0;j<4;j++){
  ivec2 c=b+ivec2(-1,j-1);
  r+=wz[j]*(wx.x*tcell(c)+wx.y*tcell(c+ivec2(1,0))+wx.z*tcell(c+ivec2(2,0))+wx.w*tcell(c+ivec2(3,0)));
 }
 return r;
}`;
const cortexFogGLSL = `
float aerial(vec3 cam,vec3 pos,float night){
 float d=distance(cam,pos);
 float dy=pos.y-cam.y;
 const float Hs=480.;
 float a=exp(-max(cam.y,0.)/Hs),b=exp(-max(pos.y,0.)/Hs);
 float k=abs(dy)>.5?(a-b)*Hs/dy:a;
 float od=(.00026+night*.00012)*max(0.,d-20.)*k+.000075*max(0.,d-20.);
 return min(1.-exp(-od),.985);
}`;

// ---------------------------------------------------------------- CDLOD terrain
// Quadtree of square patches over the height texture. A patch of level L is drawn
// between ranges[L-1] and ranges[L] and morphs into its parent's grid over the last
// quarter of its range, so neighbouring levels meet without cracks.
function cortexTerrain(scene) {
  const uni = scene.uni;
  cortexWorldTextures(uni);
  const N = 16; // quads per patch side
  const LEAF = 32, LEVELS = 10;
  const X0 = -12160, Z0 = -8100;
  const R0 = 200;
  const ranges = [];
  for (let i = 0; i < LEVELS; i++) ranges.push(R0 * 2 ** i);
  uni.lodRange = { value: ranges };
  // min/max heights per patch, finest level first
  const counts = [], minH = [], maxH = [];
  {
    const n0 = 2 ** (LEVELS - 1);
    const mn = new Float32Array(n0 * n0), mx = new Float32Array(n0 * n0);
    for (let b = 0; b < n0; b++)
      for (let a = 0; a < n0; a++) {
        const x = X0 + a * LEAF, z = Z0 + b * LEAF;
        const i0 = Math.floor(x / 10 + 993.5) - 1, i1 = Math.ceil((x + LEAF) / 10 + 993.5) + 1;
        const j0 = Math.floor(z / 10 + 757.5) - 1, j1 = Math.ceil((z + LEAF) / 10 + 757.5) + 1;
        let lo = 1e9, hi = -1e9;
        if (i1 < 0 || j1 < 0 || i0 >= CW || j0 >= CH) lo = hi = -20;
        else
          for (let j = j0; j <= j1; j += 1)
            for (let i = i0; i <= i1; i += 1) {
              const h = cortexCell(i, j);
              if (h < lo) lo = h;
              if (h > hi) hi = h;
            }
        mn[b * n0 + a] = lo - 2;
        mx[b * n0 + a] = hi + 2;
      }
    counts.push(n0);
    minH.push(mn);
    maxH.push(mx);
    for (let l = 1; l < LEVELS; l++) {
      const n = counts[l - 1] / 2, pm = minH[l - 1], pM = maxH[l - 1], pn = counts[l - 1];
      const m1 = new Float32Array(n * n), M1 = new Float32Array(n * n);
      for (let b = 0; b < n; b++)
        for (let a = 0; a < n; a++) {
          let lo = 1e9, hi = -1e9;
          for (let db = 0; db < 2; db++)
            for (let da = 0; da < 2; da++) {
              const k = (b * 2 + db) * pn + a * 2 + da;
              lo = Math.min(lo, pm[k]);
              hi = Math.max(hi, pM[k]);
            }
          m1[b * n + a] = lo;
          M1[b * n + a] = hi;
        }
      counts.push(n);
      minH.push(m1);
      maxH.push(M1);
    }
  }
  // grid geometry with per-instance patch data
  const g = new tn();
  const pos = [], idx = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) pos.push(i / N, 0, j / N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
      // alternate the diagonal so morphed patches stay symmetric
      if ((i + j) & 1) idx.push(a, c, d, a, d, b);
      else idx.push(a, c, b, b, c, d);
    }
  g.setAttribute("position", new Ft(pos, 3));
  g.setIndex(idx);
  const MAX = 3000;
  const nodeData = new Float32Array(MAX * 4);
  const nodeAttr = new hn(nodeData, 4);
  nodeAttr.isInstancedBufferAttribute = true;
  nodeAttr.meshPerAttribute = 1;
  nodeAttr.setUsage(35048);
  g.setAttribute("node", nodeAttr);
  g.isInstancedBufferGeometry = true;
  g.instanceCount = 0;
  const vertex = cortexTerrainGLSL + `
attribute vec4 node;
uniform float lodRange[10];
uniform sampler2D surfTex;
varying vec3 p;
void main(){
 vec2 local=position.xz;
 vec2 w=node.xy+local*node.z;
 float d=distance(cameraPosition.xz,w);
 float end=lodRange[int(node.w)],start=end*.75;
 float k=clamp((d-start)/(end-start),0.,1.);
 local-=fract(local*${N / 2}.)*${2 / N}*k;
 w=node.xy+local*node.z;
 float h=tBicubic(w);
 vec2 rg=w*.1+vec2(994.,758.);
 h-=${CORTEX_SINK.toFixed(2)}*texture2D(surfTex,rg/vec2(1202.,1536.)).a;
 p=vec3(w.x,h,w.y);
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
  const fragment = wo + cortexFogGLSL + `
uniform sampler2D normalTex,matTex,surfTex,cortexGrassTex,canopy,rockTex;
uniform vec2 canopyPos;
uniform vec3 car;
uniform float carY;
varying vec3 p;
float n2(vec2 q){return texture2D(grain,q).r;}
// value noise with features of about s metres (the grain texture is 256 random texels)
float nz(vec2 q,float s){return texture2D(grain,q/(s*256.)).r;}
vec3 triRock(vec3 q,vec3 n){
 vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;
 return texture2D(rockTex,q.zy*.09).rgb*w.x+texture2D(rockTex,q.xz*.09).rgb*w.y+texture2D(rockTex,q.xy*.09).rgb*w.z;
}
void main(){
 if(p.x>=-22.&&p.x<=487.&&abs(p.z)<=503.)discard;
 vec3 ray=p-cameraPosition;float d=length(ray);ray/=d;
 vec2 uv=(p.xz*.1+vec2(994.,758.))/vec2(1202.,1536.);
 vec4 nt=texture2D(normalTex,uv);
 vec2 nxz=nt.rg*2.-1.;
 vec3 n=normalize(vec3(nxz.x,sqrt(max(.04,1.-dot(nxz,nxz))),nxz.y));
 vec4 mt=texture2D(matTex,uv),st=texture2D(surfTex,uv);
 float near=1.-smoothstep(60.,420.,d);
 vec2 q=p.xz;
 float b1=nz(q,9.),b2=nz(q,1.6),b3=nz(q,.35);
 n=normalize(n+vec3(b1-.5,0.,b2-.5)*.2*(.4+.6*near));
 float slope=1.-n.y;
 float forest=st.r,moist=st.g,wetl=st.b,road=st.a;
 float sand=mt.r,farm=mt.g,rockZ=mt.b,urban=mt.a;
 // --- albedo
 float tone=nz(q,140.)*.6+nz(q,35.)*.4;
 vec3 dry=vec3(.45,.41,.22),lush=vec3(.20,.30,.11);
 vec3 grass=mix(dry,lush,clamp(moist*1.25-.1+(tone-.5)*.6,0.,1.));
 if(near>0.){
  vec3 turf=texture2D(cortexGrassTex,q*.6).rgb;
  grass*=mix(1.,.7+1.1*turf.g,near*.8);
 }
 grass*=.84+.32*b3;
 // forest: floor near the camera where trees stand, canopy texture beyond
 float crown=smoothstep(.35,.75,nz(q,7.)*.6+nz(q,3.)*.4);
 vec3 canopyCol=mix(vec3(.06,.10,.045),vec3(.15,.21,.085),crown);
 canopyCol=mix(canopyCol,vec3(.12,.15,.07)+vec3(.05,.03,0.)*(1.-moist),.3);
 vec3 floorCol=mix(vec3(.19,.16,.10),vec3(.13,.17,.08),moist)*(.85+.3*b2);
 float treesDrawn=1.-smoothstep(800.,1000.,d);
 vec3 forestCol=mix(canopyCol,floorCol,treesDrawn*.8);
 vec3 c=mix(grass,forestCol,smoothstep(.15,.7,forest));
 // farmland: fields of different crops in a rotated grid
 if(farm>.01){
  vec2 fq=mat2(.94,.34,-.34,.94)*q;
  vec2 cell=floor(fq/vec2(132.,88.));
  float crop=n2(cell*.137+.31);
  vec3 field=crop<.3?vec3(.58,.49,.26):crop<.55?vec3(.27,.35,.12):crop<.75?vec3(.38,.29,.19):vec3(.47,.44,.2);
  vec2 inF=fract(fq/vec2(132.,88.));
  float rf=fq.x*(crop<.55?2.1:1.3);
  float rows=.9+.1*sin(rf)*clamp(1.2-fwidth(rf)*.5,0.,1.);
  float hedge=1.-smoothstep(.0,.025,min(min(inF.x,1.-inF.x),min(inF.y,1.-inF.y)));
  field*=rows*(.92+.16*b2);
  field=mix(field,vec3(.15,.2,.08),hedge*.8);
  c=mix(c,field,farm*(1.-forest));
 }
 // wetland: reeds and dark wet patches
 vec3 marsh=mix(vec3(.26,.29,.14),vec3(.11,.14,.10),smoothstep(.55,.7,nz(q,12.)));
 c=mix(c,marsh,wetl);
 // sand and beaches (wet near the sea)
 vec3 sandCol=mix(vec3(.72,.63,.45),vec3(.83,.75,.57),b2)*(1.-.35*(1.-smoothstep(.0,1.2,p.y)));
 c=mix(c,sandCol,sand);
 // urban ground
 c=mix(c,vec3(.37,.36,.34)*(.85+.25*b2),urban);
 // canyon ground: red earth with sage scrub where it is not a wall
 float canyonZ=smoothstep(.75,.95,rockZ);
 float steep=smoothstep(.30,.52,slope+(b1-.5)*.16);
 // the canyon shows its rock on gentler slopes, in ledges between scrub
 steep=max(steep,canyonZ*smoothstep(.16,.3,slope+(nz(q,14.)-.5)*.22+(b1-.5)*.1));
 if(canyonZ>.01){
  vec3 earth=mix(vec3(.50,.29,.17),vec3(.64,.41,.25),nz(q,40.))*(.85+.3*b3);
  float scrub=smoothstep(.42,.6,nz(q,8.)*.6+nz(q,2.5)*.4);
  earth=mix(earth,vec3(.25,.29,.13)*(.8+.4*b2),scrub*.8);
  c=mix(c,earth,canyonZ*(1.-forest*.6));
 }
 // rock: cliffs everywhere, broken rock in the rock zones, layered sandstone in the canyon
 float rockW=max(steep,smoothstep(.3,.6,rockZ)*(1.-canyonZ)*smoothstep(.14,.32,slope)*.85);
 rockW=clamp(rockW,0.,1.)*(1.-urban);
 if(rockW>.01){
  vec3 rk=triRock(p,n);
  // uneven, warped beds; each band fades to its mean before it would alias
  float sy=p.y+(nz(q,220.)-.5)*30.+(nz(q,40.)-.5)*6.;
  float f1=sy*.19,f2=sy*.61+1.3;
  float a1=clamp(1.3-fwidth(f1)*1.6,0.,1.),a2=clamp(1.3-fwidth(f2)*1.6,0.,1.);
  float beds=.5+(sin(f1)*.32*a1+sin(f2)*.18*a2)*(.6+.8*nz(q+p.y*.4,60.));
  vec3 red=mix(vec3(.45,.22,.13),vec3(.72,.47,.30),beds)*(.72+.56*rk.r);
  red=mix(red,vec3(.58,.52,.46)*(.7+.5*rk.r),.18*smoothstep(.5,.8,nz(q,90.)));
  vec3 grey=rk*vec3(.95,.93,.9)*(.92+.16*b2);
  c=mix(c,mix(grey,red,canyonZ),rockW);
 }
 // high meadows above the tree line, snow on the summits
 c=mix(c,mix(c,vec3(.45,.44,.33),.5),smoothstep(950.,1120.,p.y)*(1.-rockW));
 float snowLine=1210.+(nz(q,300.)-.5)*170.;
 float snow=smoothstep(snowLine,snowLine+80.,p.y)*(1.-smoothstep(.34,.55,slope+(b2-.5)*.2));
 c=mix(c,vec3(.86,.88,.92)*(.93+.07*b2),snow);
 // dirt verges beside the roads
 c=mix(c,vec3(.36,.31,.24)*(.8+.4*b2),road*.55*(1.-sand));
 // --- lighting
 float sunVis=nt.a;
 float sun=max(dot(n,sunD),0.)*sunVis;
 float ao=.45+.55*nt.b;
 vec3 lit=(vec3(.80,.86,.95)*(.62+.2*n.y)*ao+vec3(.62,.55,.40)*sun);
 lit=mix(lit,lit*vec3(.40,.45,.68)*.62,night);
 c*=lit;
 vec2 dc=(p.xz-canopyPos)/1024.;
 float treeShadow=mix(texture2D(canopy,.5+dc).r,1.,smoothstep(.44,.49,max(abs(dc.x),abs(dc.y))));
 c*=.55+.45*treeShadow;
 vec2 contact=p.xz-car.xy;
 c*=1.-.7*exp(-dot(contact,contact)*.59)*step(abs(p.y-carY),3.);
 // --- aerial perspective
 float a=aerial(cameraPosition,p,night);
 vec3 fogC=mix(haze(ray),skyColor(ray),.6);
 c=mix(c,fogC,a);
 gl_FragColor=vec4(max(c,vec3(0.)),1.);
}`;
  const mat = new Ot({ vertexShader: vertex, fragmentShader: fragment, uniforms: uni });
  const mesh = new lt(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1.5;
  scene.surfaces.add(mesh);
  scene.terrainMesh = mesh;
  // per-frame patch selection
  const planes = new Float32Array(24);
  const m = new Float64Array(16);
  function frustum(cam) {
    const P = cam.projectionMatrix.elements, V = cam.matrixWorldInverse.elements;
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += P[k * 4 + r] * V[c * 4 + k];
        m[c * 4 + r] = s;
      }
    for (let k = 0; k < 6; k++) {
      const r = k >> 1, sg = k & 1 ? -1 : 1;
      for (let c = 0; c < 4; c++) planes[k * 4 + c] = m[c * 4 + 3] + sg * m[c * 4 + r];
    }
  }
  function visible(x0, z0, x1, z1, y0, y1) {
    for (let k = 0; k < 5; k++) {
      // the far plane is left out: the ranges bound the distance
      const a = planes[k * 4], b = planes[k * 4 + 1], c = planes[k * 4 + 2], d = planes[k * 4 + 3];
      const x = a > 0 ? x1 : x0, y = b > 0 ? y1 : y0, z = c > 0 ? z1 : z0;
      if (a * x + b * y + c * z + d < 0) return false;
    }
    return true;
  }
  let count = 0, cx = 0, cz = 0;
  function dist2(x0, z0, x1, z1) {
    const dx = Math.max(x0 - cx, 0, cx - x1), dz = Math.max(z0 - cz, 0, cz - z1);
    return dx * dx + dz * dz;
  }
  function select(level, a, b) {
    const size = LEAF * 2 ** level;
    const x0 = X0 + a * size, z0 = Z0 + b * size;
    const k = b * counts[level] + a;
    const y0 = minH[level][k], y1 = maxH[level][k];
    if (y1 < -0.6) return; // under the sea: the sea plane covers it
    if (!visible(x0, z0, x0 + size, z0 + size, y0, y1)) return;
    if (level === 0 || dist2(x0, z0, x0 + size, z0 + size) > ranges[level - 1] ** 2) {
      if (count < MAX) {
        nodeData[count * 4] = x0;
        nodeData[count * 4 + 1] = z0;
        nodeData[count * 4 + 2] = size;
        nodeData[count * 4 + 3] = level;
        count++;
      }
      return;
    }
    for (let db = 0; db < 2; db++) for (let da = 0; da < 2; da++) select(level - 1, a * 2 + da, b * 2 + db);
  }
  return (camera) => {
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    frustum(camera);
    cx = camera.position.x;
    cz = camera.position.z;
    count = 0;
    select(LEVELS - 1, 0, 0);
    g.instanceCount = count;
    nodeAttr.needsUpdate = true;
    uni.carY.value = scene.carY || 0;
  };
}

// ---------------------------------------------------------------- lakes and rivers
function cortexInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function cortexWater(scene) {
  const pos = [], flow = [], idx = [];
  const quad = (a, b, c, d, fa, fb, fc, fd) => {
    const s = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    flow.push(...fa, ...fb, ...fc, ...fd);
    idx.push(s, s + 2, s + 1, s, s + 3, s + 2);
  };
  // lakes: the cells near each lake that lie below its surface
  for (const lake of WORLD.lakes) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of lake.pts) {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    }
    const i0 = Math.floor(x0 / 10 + 994) - 3, i1 = Math.ceil(x1 / 10 + 994) + 3;
    const j0 = Math.floor(z0 / 10 + 758) - 3, j1 = Math.ceil(z1 / 10 + 758) + 3;
    const near = new Uint8Array((i1 - i0 + 1) * (j1 - j0 + 1));
    const W = i1 - i0 + 1;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) if (cortexInPoly((i + 0.5 - 994) * 10, (j + 0.5 - 758) * 10, lake.pts)) near[(j - j0) * W + i - i0] = 1;
    for (let pass = 0; pass < 3; pass++) {
      const prev = near.slice();
      for (let j = j0 + 1; j < j1; j++)
        for (let i = i0 + 1; i < i1; i++) {
          const k = (j - j0) * W + i - i0;
          if (!prev[k] && (prev[k - 1] || prev[k + 1] || prev[k - W] || prev[k + W]) && cortexCell(i, j) < lake.level + 2.5) near[k] = 1;
        }
    }
    const y = lake.level;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        if (!near[(j - j0) * W + i - i0]) continue;
        const ax = (i - 994) * 10 - 0.5, az = (j - 758) * 10 - 0.5, bx = ax + 11, bz = az + 11;
        const f = [0, 0];
        quad([ax, y, az], [bx, y, az], [bx, y, bz], [ax, y, bz], f, f, f, f);
      }
  }
  // rivers: ribbons along their lines at the river level
  for (const river of WORLD.rivers) {
    const p = river.pts;
    const half = river.width * 0.5 * (river.canyon ? 1.5 : 1.7) + 4;
    let prevL = null, prevR = null, prevF = null;
    for (let i = 0; i < p.length; i++) {
      const [x, z, lv] = p[i];
      const inLake = WORLD.lakes.some((l) => cortexInPoly(x, z, l.pts));
      if (lv < 0.25 || inLake) {
        prevL = null;
        continue;
      }
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1];
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl;
      tz /= tl;
      // narrower ribbons in tight bends so the inner edge does not fold over
      let w = half;
      if (i > 0 && i < p.length - 1) {
        const ux = p[i][0] - a[0], uz = p[i][1] - a[1], vx = b[0] - p[i][0], vz = b[1] - p[i][1];
        const ang = Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz));
        if (ang > 1e-3) w = Math.min(w, (0.9 * Math.min(Math.hypot(ux, uz), Math.hypot(vx, vz))) / ang);
      }
      const drop = Math.max(0, a[2] - b[2]) / tl;
      const speed = 0.8 + Math.min(3, drop * 60);
      const y = lv + 0.05;
      const L = [x - tz * w, y, z + tx * w], R = [x + tz * w, y, z - tx * w], F = [tx * speed, tz * speed];
      if (prevL) quad(prevL, prevR, R, L, prevF, prevF, F, F);
      prevL = L;
      prevR = R;
      prevF = F;
    }
  }
  const g = new tn();
  g.setAttribute("position", new Ft(pos, 3));
  g.setAttribute("flow", new Ft(flow, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  const mat = new Ot({
    uniforms: scene.uni,
    side: Qt,
    vertexShader: `attribute vec2 flow;varying vec3 p;varying vec2 fl;
void main(){p=position;fl=flow;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:
      wo +
      cortexTerrainGLSL +
      cortexFogGLSL +
      `
varying vec3 p;varying vec2 fl;
void main(){
 vec3 ray=p-cameraPosition;float d=length(ray);ray/=d;
 float depth=max(0.,p.y-tBilinear(p.xz));
 vec2 q=p.xz*.045-fl*clock*.045;
 vec2 w=(texture2D(grain,q).rg-.5)+(texture2D(grain,q*2.7+vec2(.31,.77)+fl*clock*.02).rg-.5)*.6;
 w+=(texture2D(grain,p.xz*.011+vec2(clock*.004,0.)).rg-.5)*.8;
 vec3 n=normalize(vec3(w.x*.22,1.,w.y*.22));
 vec3 r=reflect(ray,n);
 float f=.025+.975*pow(1.-max(0.,dot(-ray,n)),5.);
 vec3 sky=skyColor(vec3(r.x,abs(r.y),r.z));
 vec3 deep=vec3(.015,.075,.105),shallow=vec3(.09,.21,.19);
 vec3 body=mix(shallow,deep,smoothstep(.4,7.,depth))*mix(vec3(1.),vec3(.35,.38,.62),night);
 vec3 c=mix(body,sky,min(.85,f*.95));
 c+=vec3(1.,.78,.55)*pow(max(0.,dot(r,sunD)),240.)*(1.-night)*1.6;
 float foam=(1.-smoothstep(.05,.45,depth))*(.55+.45*texture2D(grain,p.xz*.21+clock*.01).r);
 foam+=smoothstep(1.6,3.2,length(fl))*.25*texture2D(grain,q*3.1).r;
 c=mix(c,vec3(.82,.86,.84)*mix(1.,.35,night),clamp(foam,0.,1.)*.6);
 c=mix(c,mix(haze(ray),skyColor(ray),.6),aerial(cameraPosition,p,night));
 gl_FragColor=vec4(c,1.);
}`,
  });
  const mesh = new lt(g, mat);
  mesh.renderOrder = -0.5;
  scene.surfaces.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------- map
// A drawn map of the island: zones, relief shading, water depth, and the roads.
function cortexMapCanvas(roads = true) {
  const cv = document.createElement("canvas");
  cv.width = CW;
  cv.height = CH;
  const ctx = cv.getContext("2d");
  const img = ctx.createImageData(CW, CH), px = img.data;
  const { height, zone, surface } = cortexWorld;
  const pal = {
    1: [222, 211, 150], 2: [150, 178, 128], 3: [204, 202, 198], 4: [238, 224, 180], 5: [134, 178, 104], 6: [106, 150, 100],
    7: [196, 190, 166], 8: [190, 202, 132], 9: [196, 199, 202], 10: [190, 186, 132], 11: [208, 142, 100], 12: [92, 150, 200], 13: [176, 170, 160],
  };
  const lx = -0.6, ly = 0.62, lz = -0.5;
  for (let j = 0; j < CH; j++)
    for (let i = 0; i < CW; i++) {
      const id = j * CW + i, o = id * 4, z = zone[id], h = height[id];
      let c;
      if (z === 0) {
        const t = Math.min(1, Math.max(0, (-h - 1) / 45));
        c = [74 + (40 - 74) * t, 160 + (104 - 160) * t, 196 + (166 - 196) * t];
      } else {
        c = (pal[z] || [150, 180, 120]).slice();
        const forest = surface[o] / 255;
        if (z !== 3 && z !== 9 && z !== 12) for (let k = 0; k < 3; k++) c[k] += ([84, 128, 80][k] - c[k]) * forest * 0.55;
        if (z !== 12) {
          const dx = (cortexCell(i + 1, j) - cortexCell(i - 1, j)) / 20, dz = (cortexCell(i, j + 1) - cortexCell(i, j - 1)) / 20;
          const nl = Math.hypot(dx, 1, dz);
          const lam = Math.max(0, (-dx * lx + ly - dz * lz) / nl);
          const shade = 0.62 + 0.55 * lam;
          const alt = Math.min(1, Math.max(0, (h - 250) / 900));
          for (let k = 0; k < 3; k++) c[k] = (c[k] + (236 - c[k]) * alt * 0.35) * shade;
        }
      }
      px[o] = Math.min(255, c[0]);
      px[o + 1] = Math.min(255, c[1]);
      px[o + 2] = Math.min(255, c[2]);
      px[o + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  // rivers
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.strokeStyle = "rgb(92,150,200)";
  for (const r of WORLD.rivers) {
    ctx.lineWidth = Math.max(1, r.width / 10);
    ctx.beginPath();
    r.pts.forEach(([x, z], k) => (k ? ctx.lineTo(x / 10 + 994, z / 10 + 758) : ctx.moveTo(x / 10 + 994, z / 10 + 758)));
    ctx.stroke();
  }
  if (roads) {
    const draw = (list, width, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      for (const r of list) {
        ctx.beginPath();
        r.pts.forEach(([u, v], k) => (k ? ctx.lineTo(u, v) : ctx.moveTo(u, v)));
        ctx.stroke();
      }
    };
    const of = (t) => WORLD.roads.filter((r) => r.type === t);
    draw(of(4), 1.1, "rgba(120,92,60,.75)");
    draw(of(2), 2.4, "rgba(70,64,60,.55)");
    draw(of(1), 3.6, "rgba(90,64,40,.7)");
    draw(of(3), 4, "#9aa8b6");
    draw(of(2), 1.4, "#fbfaf4");
    draw(of(1), 2.4, "#ffe6a8");
    // the city grid
    ctx.fillStyle = "#c9cdd2";
    ctx.fillRect(994 - 2.2, 758 - 50.3, 51, 100.6);
  }
  return cv;
}
