// The real surroundings of a building, from a site file made by tools/site/build.cjs: terrain in three rings
// (1 m by the building, 10 m for the valley, 145 m for the hills on the horizon), the ground painted from
// land cover, roads and land use, the buildings around with their real heights, the trees the lidar found,
// the building the flat is in, and the horizon profile that tells the sun when it is behind the hills.
//
// Site files are in local metres: x east and z south of the site's reference point, y up from the flat's floor.
// One rotation (the compass bearing of the plan's up) and one offset (where the plan's origin is) put it all
// in the model's frame. The far ring is drawn into the sky's cube map: at 2-15 km it has no parallax, and the
// camera's depth range stays the flat's.
import * as THREE from './three.js';
import { mat, surfMat } from './materials.js';
import { rng } from './util.js';

const AREA_COL = { grass: '#7fac45', play: '#a99b7a', wood: '#3d6330', scrub: '#62853f', wet: '#728f58', water: '#2a5a78', sand: '#cdc3a7', rock: '#8f8d86', pitch: '#5f9550',
  trackfield: '#a95e47', paved: '#8e8c88', paved2: '#a3a09a', farm: '#a9ad79' };
const COVER_COL = ['#7ea24c', '#5e8640', '#3c5f30', '#2a5a78'];   // open, low growth, trees, sea: a west-coast summer, lush
const ROAD_COL = ['#5f6165', '#6c6e72', '#8f8c86', '#a99d84', '#94918a'], RAIL = '#7d7469';
const WALL_COL = ['#efece4', '#e6dfd0', '#d8d3c9', '#c9c4b8', '#b9b3a6', '#a63d2f', '#d5b15a', '#7f8c8d', '#e9e3d6', '#c56a4a', '#f2f0ea', '#5c6a70'];
const ROOF_COL = ['#3b3d40', '#2f3133', '#4a4b4d', '#5a4036', '#6b6d70'];

const b64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer); };
const dec = a => { const o = []; let e = 0, n = 0; for (let i = 0; i < a.length; i += 2) { e += a[i] / 10; n += a[i + 1] / 10; o.push([e, n]); } return o; };

// a triangle whose winding agrees with its normal, so front faces face out whatever order the outline came in
function pushTri(out, a, b, c, n, fa, fb, fc, cl) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  if (cx * n[0] + cy * n[1] + cz * n[2] < 0) { [b, c] = [c, b]; [fb, fc] = [fc, fb]; }
  for (const [p, f] of [[a, fa], [b, fb], [c, fc]]) { out.P.push(...p); out.N.push(...n); if (out.F) out.F.push(...f); if (out.C) out.C.push(cl.r, cl.g, cl.b); }
}

// windows on walls: facade = (metres along, metres up from the building's ground, 1 on walls / 0 on roofs).
// Lit in random rooms at night; roofs whiten with snow.
function facadeMat(base, { storey = 2.8, span = 2.6, u }) {
  base.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec3 facade;\nvarying vec3 vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vF = facade;');
    s.fragmentShader = 'varying vec3 vF;\nuniform float uNight, uSnow;\n' + s.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  float win = 0., lit = 0.;
  { vec2 cell = vec2(vF.x / ${span.toFixed(2)}, vF.y / ${storey.toFixed(2)}), f = fract(cell), id = floor(cell), aa = fwidth(cell);
    float wx = smoothstep(.22 - aa.x, .22 + aa.x, f.x) - smoothstep(.78 - aa.x, .78 + aa.x, f.x);
    float wy = smoothstep(.3 - aa.y, .3 + aa.y, f.y) - smoothstep(.82 - aa.y, .82 + aa.y, f.y);
    float fade = 1. - smoothstep(.15, .5, max(aa.x, aa.y));
    win = mix(.28, wx * wy, fade) * step(.5, vF.z) * step(.6, vF.y);
    float hh = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.04, .05, .06), vec3(.16, .18, .2), hh), win * .9);
    roughnessFactor = mix(roughnessFactor, .12, win);
    lit = win * step(.64, hh) * uNight;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .95, .97), uSnow * (1. - step(.5, vF.z))); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vec3(1., .78, .52) * lit * .55;');
  };
  base.customProgramCacheKey = () => 'facade' + storey + span; return base;
}

// The fjord: deep blue, the sky in it, and small wind ripples that fade with distance into a calm, mirror-like far water.
function waterMat(color, u) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .06, metalness: 0, envMapIntensity: 1.2 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = 'varying vec3 vW;\nuniform float uSnow;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec2 p = vW.xz; float far = clamp(length(vW - cameraPosition) / 260., 0., 1.), k = (1. - far) * (1. - far) * .028;
    vec2 g = vec2(cos(p.x * .45 + p.y * .2) + .5 * cos(p.x * 1.1 - p.y * .8 + 1.3) + .25 * cos(p.x * 2.3 + p.y * 1.9),
                  sin(p.y * .5 - p.x * .25) + .5 * sin(p.y * 1.3 + p.x * .9 + .7) + .25 * sin(p.y * 2.9 - p.x * 1.6));
    normal = normalize(normal + (viewMatrix * vec4(g.x * k, 0., g.y * k, 0.)).xyz); }`); };
  m.customProgramCacheKey = () => 'water'; return m;
}

// A grid of heights as a mesh. hole: [x0, z0, x1, z1] of the finer ring inside, whose cells are left out;
// its edge vertices are pinned to this ring's surface so the two meet without cracks.
function ringMesh(R, cen, m, { hole, inner, uvHalf, slope }) {
  const n = R.n, h = b64(R.h), x0 = cen[0] - R.half, n0 = cen[1] + R.half, P = new Float32Array(n * n * 3), U = new Float32Array(n * n * 2), S = slope ? new Float32Array(n * n) : null;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; P[k * 3] = x0 + i * R.res; P[k * 3 + 1] = h[k] / 10; P[k * 3 + 2] = -(n0 - j * R.res);
    U[k * 2] = i / (n - 1); U[k * 2 + 1] = 1 - j / (n - 1); }
  if (inner) inner(P, n);
  const idx = []; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    if (hole) { const xa = x0 + i * R.res, xb = xa + R.res, za = -(n0 - j * R.res), zb = za + R.res, e = 1e-3; if (xa > hole[0] - e && xb < hole[2] + e && za > hole[1] - e && zb < hole[3] + e) continue; }
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  G.setIndex(n * n > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1)); G.computeVertexNormals();
  if (S) { const N = G.attributes.normal; for (let k = 0; k < n * n; k++) S[k] = N.getY(k); G.setAttribute('flatness', new THREE.BufferAttribute(S, 1)); }
  const me = new THREE.Mesh(G, m); return { me, P, n, h };
}
// the outer ring's height at a point, bilinear on its grid
const sampler = (R, cen, h) => (x, z) => { const fx = (x - (cen[0] - R.half)) / R.res, fy = ((cen[1] + R.half) + z) / R.res, i = Math.min(R.n - 2, Math.max(0, Math.floor(fx))), j = Math.min(R.n - 2, Math.max(0, Math.floor(fy))), a = fx - i, b = fy - j, n = R.n;
  return ((h[j * n + i] * (1 - a) + h[j * n + i + 1] * a) * (1 - b) + (h[(j + 1) * n + i] * (1 - a) + h[(j + 1) * n + i + 1] * a) * b) / 10; };
const pinEdges = (P, n, f) => { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) if (i === 0 || j === 0 || i === n - 1 || j === n - 1) { const k = j * n + i; P[k * 3 + 1] = f(P[k * 3], P[k * 3 + 2]); } };

// terrain whose colours come from a texture; snow settles on the flatter parts in winter
function groundMat(tex, u) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: .95 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute float flatness;\nvarying float vFl;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFl = flatness;');
    s.fragmentShader = 'varying float vFl;\nuniform float uSnow;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .92, .95), uSnow * smoothstep(.72, .9, vFl));'); };
  m.customProgramCacheKey = () => 'ground'; return m;
}

// paint a ring's ground: land cover from the lidar, then OSM areas, then roads and rails on top
async function paint(site, cov, half, cen, S, detail) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = cov.file; });
  const cc = document.createElement('canvas'); cc.width = cc.height = cov.n; const cg = cc.getContext('2d'); cg.drawImage(img, 0, 0); const d = cg.getImageData(0, 0, cov.n, cov.n), px = d.data, R = rng(5);
  const cols = COVER_COL.map(c => new THREE.Color(c));
  for (let i = 0; i < cov.n * cov.n; i++) { const c = cols[px[i * 4]] || cols[0], v = .9 + R() * .2; px[i * 4] = c.r * 255 * v; px[i * 4 + 1] = c.g * 255 * v; px[i * 4 + 2] = c.b * 255 * v; px[i * 4 + 3] = 255; }
  cg.putImageData(d, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(cc, 0, 0, S, S);   // the cover grid spans the same square as the ring
  const k = S / (2 * half), X = e => (e - (cen[0] - half)) * k, Y = n => ((cen[1] + half) - n) * k;
  const path = pts => { g.moveTo(X(pts[0][0]), Y(pts[0][1])); for (let i = 1; i < pts.length; i++) g.lineTo(X(pts[i][0]), Y(pts[i][1])); };
  const near = pts => pts.some(([e, n]) => Math.abs(e - cen[0]) < half * 1.05 && Math.abs(n - cen[1]) < half * 1.05);
  for (const a of site.areas) { const col = AREA_COL[a.k]; if (!col) continue; const rs = a.r.map(dec); if (!near(rs[0])) continue;
    g.beginPath(); for (const r of rs) { path(r); g.closePath(); } g.globalAlpha = a.k === 'wood' || a.k === 'scrub' ? .55 : .9; g.fillStyle = col; g.fill('evenodd'); }
  g.globalAlpha = 1; g.lineCap = g.lineJoin = 'round';
  const roads = site.roads.map(r => ({ ...r, pts: dec(r.p) })).filter(r => near(r.pts));
  if (detail) for (const r of roads) if (r.k < 2) { g.strokeStyle = '#8e8a82'; g.lineWidth = (r.w / 10 + .6) * k; g.beginPath(); path(r.pts); g.stroke(); }   // kerbs
  for (const kind of [3, 2, 4, 1, 0]) for (const r of roads) { if (r.k !== kind) continue; g.strokeStyle = ROAD_COL[kind]; g.lineWidth = Math.max(1, r.w / 10 * k); g.beginPath(); path(r.pts); g.stroke(); }
  if (detail) { g.setLineDash([3 * k, 6 * k]); g.strokeStyle = '#d9d7cf'; g.lineWidth = Math.max(1, .12 * k); for (const r of roads) if (r.k === 0) { g.beginPath(); path(r.pts); g.stroke(); } g.setLineDash([]); }
  for (const p of site.rail) { const pts = dec(p); if (!near(pts)) continue; g.strokeStyle = RAIL; g.lineWidth = Math.max(1, 3.6 * k); g.beginPath(); path(pts); g.stroke();
    if (detail) { g.strokeStyle = '#4a4744'; g.lineWidth = Math.max(1, 1.6 * k); g.beginPath(); path(pts); g.stroke(); g.strokeStyle = RAIL; g.lineWidth = Math.max(1, 1.3 * k); g.stroke(); } }   // two rails: a dark band with ballast between
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

// walls and roofs for the buildings around, one merged mesh each
function buildings(site, u) {
  const out = { P: [], N: [], F: [], C: [] }, { P, N, F, C } = out, col = new THREE.Color(), R = rng(31);
  const quad = (a, b, c, d, nx, ny, nz, fa, fb, fc, fd, cl) => { pushTri(out, a, b, c, [nx, ny, nz], fa, fb, fc, cl); pushTri(out, a, c, d, [nx, ny, nz], fa, fc, fd, cl); };
  const tri = (a, b, c, n, f, cl) => pushTri(out, a, b, c, n, f(a), f(b), f(c), cl);
  let k = 0;
  for (const b of site.buildings) {
    let pts = dec(b.p), ar = 0, s = (k++ % 97) * 7.3;   // the offset along the walls varies which windows are lit
    const base = b.b / 10, top = b.t / 10, w0 = WALL_COL[(R() * WALL_COL.length) | 0], r0 = ROOF_COL[(R() * ROOF_COL.length) | 0], wc = col.set(b.c || w0).clone(), rc = col.set(b.rc || r0).clone();   // c, rc: a known colour
    for (let i = 0; i < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length]; ar += x0 * z1 - x1 * z0; }
    if (ar < 0) pts = pts.slice().reverse();   // counter-clockwise in (east, north): the normal below points out
    for (let i = 0; i < pts.length; i++) { const [e0, n0] = pts[i], [e1, n1] = pts[(i + 1) % pts.length], L = Math.hypot(e1 - e0, n1 - n0); if (L < .05) continue;
      // outward normal in (x, z) = (e, -n)
      const nx = (n1 - n0) / L, nz = (e1 - e0) / L;
      const A = [e0, base, -n0], B = [e1, base, -n1], Cc = [e1, top, -n1], D = [e0, top, -n0], hb = top - base;
      quad(A, B, Cc, D, nx, 0, nz, [s, 0, 1], [s + L, 0, 1], [s + L, hb, 1], [s, hb, 1], wc); s += L; }
    if (b.r) {   // gable over the oriented rectangle: ridge along u, at the middle of v
      const [ux, un, vx, vn] = b.o.slice(0, 4).map(v => v / 1000), [u0, u1, v0, v1] = b.o.slice(4).map(v => v / 10), r = b.r / 10, vm = (v0 + v1) / 2;
      const W = (uu, vv, y) => [ux * uu + vx * vv, y, -(un * uu + vn * vv)];
      const a0 = W(u0, v0, top), a1 = W(u1, v0, top), m0 = W(u0, vm, r), m1 = W(u1, vm, r), b0 = W(u0, v1, top), b1 = W(u1, v1, top);
      const slope = (p, q, w) => { const e1 = new THREE.Vector3(...q).sub(new THREE.Vector3(...p)), e2 = new THREE.Vector3(...w).sub(new THREE.Vector3(...p)), nn = e1.cross(e2).normalize(); if (nn.y < 0) nn.negate(); return nn; };
      const n1 = slope(a0, a1, m0), n2 = slope(b0, b1, m0), R0 = () => [0, 0, 0];
      quad(a0, a1, m1, m0, n1.x, n1.y, n1.z, R0(), R0(), R0(), R0(), rc); quad(b1, b0, m0, m1, n2.x, n2.y, n2.z, R0(), R0(), R0(), R0(), rc);
      const gn = new THREE.Vector3(-ux, 0, un).normalize(), gw = p => [0, p[1] - base, 1];
      tri(a0, m0, b0, [gn.x, 0, gn.z], gw, wc); tri(b1, m1, a1, [-gn.x, 0, -gn.z], gw, wc);
    } else {
      const flat = pts.map(([e, n]) => new THREE.Vector2(e, n)); let tris; try { tris = THREE.ShapeUtils.triangulateShape(flat, []); } catch (e) { tris = []; }
      for (const [i, j, l] of tris) { const v = [pts[i], pts[j], pts[l]].map(([e, n]) => [e, top, -n]); const cr = (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) - (v[1][2] - v[0][2]) * (v[2][0] - v[0][0]);
        tri(...(cr < 0 ? v : [v[0], v[2], v[1]]), [0, 1, 0], () => [0, 0, 0], rc); } } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  G.setAttribute('facade', new THREE.Float32BufferAttribute(F, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.computeBoundingSphere();
  const me = new THREE.Mesh(G, facadeMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85 }), { storey: 2.8, u }));
  me.castShadow = true; me.receiveShadow = true; return me;
}

// the building the flat is in: boxes in the model's frame, its walls clad in wood like the rest of the block, roofs grey.
// cut: a height to slice the whole block at, like the flat's walls in the cut-away views; the section is roof grey.
function block(site, u, cut = Infinity) {
  const storey = site.frame.storey, lift = storey * 20, W = { P: [], N: [], F: [], UV: [] }, Rf = { P: [], N: [], F: [], UV: [] };
  const face = (o, a, b, c, d, n, wall, ua, ub) => { for (const [p, i] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]]) { o.P.push(...p); o.N.push(...n);
      const along = i === 0 || i === 3 ? ua : ub; o.F.push(wall ? along : 0, wall ? p[1] + lift : 0, wall); o.UV.push(wall ? along : p[0], wall ? p[1] : p[2]); } };
  for (const bx of site.block) { const [x0, z0, x1, z1, y0] = bx.map(v => v / 100), y1 = Math.min(bx[5] / 100, cut); if (y1 <= y0) continue;
    face(W, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], 1, x0, x1);
    face(W, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], 1, -x1, -x0);
    face(W, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], 1, -z1, -z0);
    face(W, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], 1, z0, z1);
    face(Rf, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], 0, 0, 0);
    if (y0 > -.1) face(Rf, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], 0, 0, 0); }
  const mesh = (o, m) => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(o.P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3));
    G.setAttribute('facade', new THREE.Float32BufferAttribute(o.F, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(o.UV, 2)); G.computeBoundingSphere();
    const me = new THREE.Mesh(G, m); me.castShadow = me.receiveShadow = true; return me; };
  const g = new THREE.Group();
  g.add(mesh(W, facadeMat(surfMat('clad', '#ffffff'), { storey, span: 2.4, u })), mesh(Rf, facadeMat(new THREE.MeshStandardMaterial({ color: '#55585b', roughness: .9 }), { storey, u })));
  return g;
}

// a crown: a ball with lumps (a few big bulges and smaller ones), smooth-shaded, so a wood reads as a canopy
// leaves: a fine, uneven ripple on the crown's surface and darker hollows between clumps
function leafMat() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9 });
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vL;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vL = position;');
    s.fragmentShader = 'varying vec3 vL;\nfloat lh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\nfloat ln(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);\n  return mix(mix(mix(lh(i), lh(i + vec3(1,0,0)), f.x), mix(lh(i + vec3(0,1,0)), lh(i + vec3(1,1,0)), f.x), f.y), mix(mix(lh(i + vec3(0,0,1)), lh(i + vec3(1,0,1)), f.x), mix(lh(i + vec3(0,1,1)), lh(i + vec3(1,1,1)), f.x), f.y), f.z); }\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n  float clump = ln(vL * 3.1), leaf = ln(vL * 14.);\n  diffuseColor.rgb *= .62 + .46 * clump + .22 * (leaf - .5);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  { float e = .07; vec3 q = vL * 9.; vec3 gr = vec3(ln(q + vec3(e,0,0)) - ln(q - vec3(e,0,0)), ln(q + vec3(0,e,0)) - ln(q - vec3(0,e,0)), ln(q + vec3(0,0,e)) - ln(q - vec3(0,0,e))) / (2. * e);\n    normal = normalize(normal - (viewMatrix * vec4(gr * .22, 0.)).xyz); }');
  };
  m.customProgramCacheKey = () => 'leaves'; return m;
}

let g0;
function lumpy() {
  g0 = new THREE.IcosahedronGeometry(1, 2);   // 162 vertices: thousands of trees on a phone g0.deleteAttribute('normal'); g0.deleteAttribute('uv');
  const g = THREE.mergeVertices(g0), p = g.attributes.position, v = new THREE.Vector3(), R = rng(11);
  const bumps = Array.from({ length: 9 }, () => [new THREE.Vector3(R() - .5, R() - .4, R() - .5).normalize(), .1 + R() * .14]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let k = 1;
    for (const [d, a] of bumps) k += a * Math.max(0, v.dot(d)) ** 3;
    k += .05 * Math.sin(v.x * 9.1 + v.y * 5.3) * Math.sin(v.z * 8.7 - v.y * 4.1); if (v.y < -.3) k *= .9 + .1 * (1 + v.y);
    p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
  g.computeVertexNormals(); return g;
}

function trees(site) {
  const T = b64(site.trees), n = T.length / 4, R = rng(7), g = new THREE.Group();
  const tg = new THREE.CylinderGeometry(.1, .16, 1, 6); tg.translate(0, .5, 0);
  const trunks = new THREE.InstancedMesh(tg, mat('#5a4b3e', { roughness: 1 }), n), crowns = new THREE.InstancedMesh(lumpy(), leafMat(), n);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  const GR = ['#4d7a33', '#5f8c3b', '#40692e', '#6e9643', '#4a7330', '#5a8538'], CON = ['#2f4f2b', '#36572f', '#2a4727'], conif = [], tint = [];   // birch, oak and rowan; spruce and pine darker
  for (let i = 0; i < n; i++) { const e = T[i * 4] / 10, nn = T[i * 4 + 1] / 10, y = T[i * 4 + 2] / 10, h = T[i * 4 + 3] / 10, conifer = R() < .45;
    const cr = conifer ? Math.min(3.2, .6 + h * .15) : Math.min(5, 1 + h * .23), ch = conifer ? h * .8 : Math.min(h * .72, cr * 2.3), th = h - ch;   // crowns wide enough to meet in a wood
    M.compose(V.set(e, y - .2, -nn), Q.identity(), Sc.set(1 + h * .03, th + ch * .3, 1 + h * .03)); trunks.setMatrixAt(i, M);
    Q.setFromAxisAngle(Y, R() * 6.28); M.compose(V.set(e, y + th + ch / 2, -nn), Q, Sc.set(cr, ch / 2, cr * (.85 + R() * .3))); crowns.setMatrixAt(i, M);
    crowns.setColorAt(i, C.set(conifer ? CON[i % CON.length] : GR[i % GR.length]).offsetHSL(0, 0, (R() - .5) * .06)); conif.push(conifer); tint.push(C.clone()); }
  for (const m of [trunks, crowns]) { m.castShadow = true; m.receiveShadow = false; m.computeBoundingSphere(); g.add(m); }
  const FROST = new THREE.Color('#c9d3d6'), BARE = new THREE.Color('#7d756c'), RUST = new THREE.Color('#b9823e');
  g.userData.season = (w, a) => { tint.forEach((t, i) => { C.copy(t); if (conif[i]) C.lerp(FROST, w * .3); else C.lerp(RUST, a * .7).lerp(BARE, w); crowns.setColorAt(i, C); }); crowns.instanceColor.needsUpdate = true; };
  return g;
}

/* buildSite(scene, stage, url, { coarse }) → { ready, setSeason(month), setNight(k), horizon, site } */
export function buildSite(scene, stage, url, { coarse = false } = {}) {
  const root = new THREE.Group(), local = new THREE.Group(); root.add(local); scene.add(root);
  const sky = new THREE.Group(), skyLocal = new THREE.Group(); sky.add(skyLocal);
  const u = { uNight: { value: 0 }, uSnow: { value: 0 } }, gu = { uSnow: { value: 0 } };
  let cutWanted = Infinity;
  const api = { root, site: null, horizon: null, setSeason() {}, setNight(k) { u.uNight.value = k; }, setCut(y = Infinity) { cutWanted = y; } };
  const fars = [];   // the hill rings in the sky, each with its base colours and heights, for the snow
  const WINTER = [.75, .65, .35, .1, 0, 0, 0, 0, 0, 0, .15, .45], AUTUMN = [0, 0, 0, 0, 0, 0, 0, 0, .3, 1, .4, 0];
  let month = 5;
  api.setSeason = m => { month = m; const w = WINTER[m], a = AUTUMN[m]; u.uSnow.value = w * .9; gu.uSnow.value = w * .85; for (const g of root.userData.trees || []) g.userData.season(w, a);
    for (const { me: far, base: farBase } of fars) { const c = far.geometry.attributes.color, S = new THREE.Color('#e8edf1'); for (let i = 0; i < c.count; i++) { const y = far.userData.h[i]; const k = w * (y > 180 ? 1 : y > 60 ? .6 : .2); c.setXYZ(i, farBase[i * 3] + (S.r - farBase[i * 3]) * k, farBase[i * 3 + 1] + (S.g - farBase[i * 3 + 1]) * k, farBase[i * 3 + 2] + (S.b - farBase[i * 3 + 2]) * k); } c.needsUpdate = true; }
    if (fars.length) stage.redrawSky();
    stage.invalidate(true); };
  api.ready = (async () => {
    const site = await (await fetch(url)).json(); api.site = site; const F = site.frame, cen = F.centre;
    root.rotation.y = sky.rotation.y = F.north * Math.PI / 180; local.position.set(-F.origin[0], 0, F.origin[1]); skyLocal.position.copy(local.position);
    root.updateMatrixWorld(true); sky.updateMatrixWorld(true);
    const [Rn, Rm, Rf, Rv] = site.rings, hm = b64(Rm.h), hf = b64(Rf.h), hv = Rv && b64(Rv.h);
    const S = coarse ? 1024 : 2048;
    const [tn, tm] = await Promise.all([paint(site, site.cover[0], Rn.half, cen, S, true), paint(site, site.cover[1], Rm.half, cen, S, false)]);
    const near = ringMesh(Rn, cen, groundMat(tn, gu), { slope: true, inner: (P, n) => pinEdges(P, n, sampler(Rm, cen, hm)) });
    near.me.receiveShadow = true; local.add(near.me);
    const holeN = [cen[0] - Rn.half, -(cen[1] + Rn.half), cen[0] + Rn.half, -(cen[1] - Rn.half)];
    const mid = ringMesh(Rm, cen, groundMat(tm, gu), { slope: true, hole: holeN, inner: (P, n) => pinEdges(P, n, sampler(Rf, cen, hf)) }); local.add(mid.me);
    // sea: a still surface at sea level over the low ground; land stands above it
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(2 * Rm.half, 2 * Rm.half), waterMat('#1c4a68', gu)); sea.rotation.x = -Math.PI / 2; sea.position.set(cen[0], -F.floor + .12, -cen[1]); local.add(sea);
    // the hills, into the sky
    const holeM = [cen[0] - Rm.half, -(cen[1] + Rm.half), cen[0] + Rm.half, -(cen[1] - Rm.half)];
    // forest green low down, heath and bare rock higher up (Folgefonna's plateau at 1600 m)
    const AIR = new THREE.Color('#4f6788');
    const hills = (R, opts) => { const fr = ringMesh(R, cen, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), opts);
      const cnt = fr.n * fr.n, col = new Float32Array(cnt * 3), cc = new THREE.Color(), Rr = rng(3), hs = new Float32Array(cnt);
      for (let k = 0; k < cnt; k++) { const y = fr.P[k * 3 + 1] + F.floor; hs[k] = y; if (y < .5) cc.set(COVER_COL[3]); else { cc.set('#3f5c30').lerp(new THREE.Color('#6f7656'), Math.min(1, Math.max(0, (y - 300) / 250))).lerp(new THREE.Color('#8f8e88'), Math.min(1, Math.max(0, (y - 600) / 300))); cc.offsetHSL(0, 0, (Rr() - .5) * .04); }
        // the air between: ridges turn blue with distance, as across the fjord on a clear day
        const dist = Math.hypot(fr.P[k * 3] - cen[0], fr.P[k * 3 + 2] + cen[1]); cc.lerp(AIR, .8 * THREE.MathUtils.smoothstep(dist, 2500, 32000));
        col.set([cc.r, cc.g, cc.b], k * 3); }
      fr.me.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); fr.me.userData.h = hs; fars.push({ me: fr.me, base: col.slice() }); skyLocal.add(fr.me); return fr; };
    const holeF = [cen[0] - Rf.half, -(cen[1] + Rf.half), cen[0] + Rf.half, -(cen[1] - Rf.half)];
    hills(Rf, { hole: holeM, inner: hv ? (P, n) => pinEdges(P, n, sampler(Rv, cen, hv)) : null });
    if (Rv) hills(Rv, { hole: holeF });
    const farSea = new THREE.Mesh(new THREE.PlaneGeometry(2 * (Rv || Rf).half, 2 * (Rv || Rf).half), mat('#2a5878', { roughness: .25 })); farSea.rotation.x = -Math.PI / 2; farSea.position.set(cen[0], -F.floor + .1, -cen[1]); skyLocal.add(farSea);
    stage.setBackdrop(sky, { fogNear: 900, fogFar: 32000 });
    local.add(buildings(site, u));
    const tr = trees(site); local.add(tr); root.userData.trees = [tr];
    // the block is in the model's frame already; one copy per cut height, made when first asked for
    const cuts = new Map(); let shown = null;
    api.setCut = (y = Infinity) => { let b = cuts.get(y); if (!b) { b = block(site, u, y); cuts.set(y, b); scene.add(b); } if (shown && shown !== b) shown.visible = false; b.visible = true; shown = b; stage.invalidate(true); };
    api.setCut(cutWanted);
    api.horizon = site.horizon.map(v => v / 10); stage.setHorizon(api.horizon);
    api.setSeason(month); stage.invalidate(true);
    return api;
  })();
  return api;
}
