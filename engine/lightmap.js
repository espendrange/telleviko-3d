// Baked light for the flat's walls, floors and ceilings: the light that bounces round the rooms, worked out once by a
// path tracer (tools/bake.py, in Blender) and stored in two textures, one for the sky's light through the windows
// and one for the lamps'. The sun stays live (its patches move with the time of day); so does everything on the
// furniture. A baked surface takes no other live light: the lamps and window lights would light it twice.
//
// Every baked triangle gets a place in one shared texture (uv1). The layout is worked out here, the same way when
// exporting for the bake and when the page loads, from the same geometry; a check number catches a flat that has
// changed since the bake.
import * as THREE from './three.js';

const PAD = 3;   // texels between charts: the bake bleeds its edges this far, so filtering never reaches a neighbour

// The surfaces that get baked light: each mesh and, for a mesh of several materials, which of them.
export function bakeTargets(B) {
  const out = [], indoor = r => r && r.kind !== 'out';
  const paints = new Set([...Object.values(B.paint), B.reveal].filter(Boolean));
  for (const me of B.floors.children) if (me.isMesh && indoor(me.userData.room)) out.push({ me, mats: null });
  B.walls.traverse(me => { if (me.isMesh && Array.isArray(me.material) && me.material.some(m => paints.has(m))) out.push({ me, mats: new Set(me.material.map((m, i) => paints.has(m) ? i : -1).filter(i => i >= 0)) }); });
  const ceil = new Set(Object.values(B.ceilPaint)); B.ceiling.traverse(me => { if (me.isMesh && ceil.has(me.material)) out.push({ me, mats: null }); });
  return out;
}

// world-space triangles of a target, with whether each is baked
function triangles({ me, mats }) {
  me.updateWorldMatrix(true, false);
  const g = me.geometry.index ? me.geometry.toNonIndexed() : me.geometry, P = g.attributes.position, n = P.count / 3, v = new THREE.Vector3(), tris = [];
  const matOf = new Int32Array(n).fill(0); for (const gr of g.groups) for (let t = gr.start / 3; t < (gr.start + gr.count) / 3; t++) matOf[t] = gr.materialIndex;
  for (let t = 0; t < n; t++) { const p = []; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(P, t * 3 + k).applyMatrix4(me.matrixWorld); p.push([v.x, v.y, v.z]); } tris.push({ p, on: !mats || mats.has(matOf[t]) }); }
  return { g, tris };
}

// Lays out every baked triangle of the targets in a size x size texture: coplanar triangles that touch form one chart,
// flattened along their normal and packed in rows. Sets uv1 on each target's geometry (made non-indexed) and returns
// the texel size in metres and the check number.
export function layoutLightmap(targets, size = 2048) {
  const charts = [], all = [];
  for (const t of targets) { const { g, tris } = triangles(t); if (g !== t.me.geometry) t.me.geometry = g; all.push({ t, tris });
    // charts within this mesh: by plane, then joined where triangles share a corner
    const byPlane = new Map();
    tris.forEach((tr, i) => { if (!tr.on) return; const [a, b, c] = tr.p, e1 = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), e2 = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), n = e1.cross(e2);
      if (n.lengthSq() < 1e-12) { tr.on = false; return; } n.normalize(); tr.n = n; const d = n.dot(new THREE.Vector3(...a));
      const key = [n.x, n.y, n.z].map(x => Math.round(x * 50)).join() + '|' + Math.round(d * 50); if (!byPlane.has(key)) byPlane.set(key, []); byPlane.get(key).push(i); });
    for (const list of byPlane.values()) {
      const parent = list.map((_, k) => k), find = k => parent[k] === k ? k : (parent[k] = find(parent[k])), corner = new Map();
      list.forEach((i, k) => { for (const q of tris[i].p) { const ck = q.map(x => Math.round(x * 1000)).join(); if (corner.has(ck)) parent[find(k)] = find(corner.get(ck)); else corner.set(ck, k); } });
      const groups = new Map(); list.forEach((i, k) => { const r = find(k); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(i); });
      for (const idx of groups.values()) charts.push({ tris: idx.map(i => tris[i]) });
    }
  }
  // flatten each chart: u along a direction in its plane, v the other; its size in metres
  let area = 0;
  for (const c of charts) { const n = c.tris[0].n, up = Math.abs(n.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), u = new THREE.Vector3().crossVectors(up, n).normalize(), w = new THREE.Vector3().crossVectors(n, u);
    let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
    for (const tr of c.tris) tr.q = tr.p.map(p => { const pu = u.x * p[0] + u.y * p[1] + u.z * p[2], pv = w.x * p[0] + w.y * p[1] + w.z * p[2]; u0 = Math.min(u0, pu); v0 = Math.min(v0, pv); u1 = Math.max(u1, pu); v1 = Math.max(v1, pv); return [pu, pv]; });
    Object.assign(c, { u0, v0, w: u1 - u0, h: v1 - v0 }); area += (c.w + .05) * (c.h + .05); }
  // texel size: shrink until everything fits; rows of charts, tallest first
  let texel = Math.sqrt(area / (size * size)) * 1.05, placed = false;
  const order = charts.slice().sort((a, b) => b.h - a.h || b.w - a.w);
  while (!placed) { let x = 0, y = 0, row = 0; placed = true;
    for (const c of order) { const cw = Math.ceil(c.w / texel) + 2 * PAD, ch = Math.ceil(c.h / texel) + 2 * PAD;
      if (x + cw > size) { x = 0; y += row; row = 0; } if (y + ch > size || cw > size) { placed = false; break; }
      c.x = x + PAD; c.y = y + PAD; x += cw; row = Math.max(row, ch); }
    if (!placed) texel *= 1.04; }
  for (const c of charts) for (const tr of c.tris) tr.uv = tr.q.map(([pu, pv]) => [(c.x + (pu - c.u0) / texel) / size, (c.y + (pv - c.v0) / texel) / size]);
  let check = 0;
  for (const { t, tris } of all) { const uv = new Float32Array(tris.length * 6); tris.forEach((tr, i) => { if (tr.uv) for (let k = 0; k < 3; k++) { uv[i * 6 + k * 2] = tr.uv[k][0]; uv[i * 6 + k * 2 + 1] = tr.uv[k][1]; check += tr.uv[k][0] * 7 + tr.uv[k][1] * 3; } });
    t.me.geometry.setAttribute('uv1', new THREE.BufferAttribute(uv, 2)); t.tris = tris; }
  return { texel, charts: charts.length, check: Math.round(check * 1000) };
}
