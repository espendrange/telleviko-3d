// Geometry helpers. Builders take a parent group and add meshes to it; positions are metres, y up.
// Plan polygons are [x, z] pairs: shapes are drawn in x/-z and laid flat.
import * as THREE from './three.js';
import { mat, CHROME } from './materials.js';

export function add(g, geo, m, x, y, z) {
  const me = new THREE.Mesh(geo, typeof m === 'string' ? mat(m) : m);
  me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; g.add(me); return me;
}
// boxes and cylinders stand on y (their base), not on their centre
export const box = (g, w, h, d, c, x = 0, y = 0, z = 0) => add(g, new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z);
export const cyl = (g, rt, rb, h, c, x = 0, y = 0, z = 0, seg = 24) => add(g, new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y + h / 2, z);
export function legs4(g, w, d, h, c, inset = .05, t = .04) { for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, t, h, t, c, sx * (w / 2 - inset), 0, sz * (d / 2 - inset)); }
export function tube(g, a, b, r = .011, m = CHROME) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
  const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 6), m); me.position.copy(A).add(B).multiplyScalar(.5);
  me.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); me.castShadow = true; g.add(me); return me;
}

const shape = pts => { const s = new THREE.Shape(); pts.forEach(([x, z], i) => i ? s.lineTo(x, -z) : s.moveTo(x, -z)); return s; };
// a plan polygon extruded up by h from y
export function prism(pts, h, y, m) {
  const me = new THREE.Mesh(new THREE.ExtrudeGeometry(shape(pts), { depth: h, bevelEnabled: false }), typeof m === 'string' ? mat(m) : m);
  me.rotation.x = -Math.PI / 2; me.position.y = y; me.castShadow = me.receiveShadow = true; return me;
}
export function flatPoly(pts, y, m) {
  const me = new THREE.Mesh(new THREE.ShapeGeometry(shape(pts)), m);
  me.rotation.x = -Math.PI / 2; me.position.y = y; me.receiveShadow = true; return me;
}

// Merge everything under root into one mesh per material: static parts of a building go from
// thousands of draw calls to a few dozen.
export function bake(root) {
  root.updateMatrixWorld(true); const buckets = new Map();
  root.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const k = o.material.uuid; if (!buckets.has(k)) buckets.set(k, { m: o.material, gs: [], cast: false });
    const b = buckets.get(k); b.gs.push(g); b.cast = b.cast || o.castShadow;
  });
  const out = new THREE.Group();
  for (const { m, gs, cast } of buckets.values()) {
    let n = 0; for (const g of gs) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
    for (const g of gs) { const c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); U.set(g.attributes.uv.array.subarray(0, c * 2), o * 2); o += c; g.dispose(); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.BufferAttribute(U, 2)); G.computeBoundingSphere();
    const me = new THREE.Mesh(G, m); me.castShadow = cast && !m.transparent; me.receiveShadow = true; out.add(me);
  }
  return out;
}

// A real mirror: renders the scene seen in it, only while it is on screen. Faces +z; about 300 px per metre.
export function mirror(w, h) {
  const px = v => Math.min(1024, Math.max(128, Math.round(v * 300)));
  return new THREE.Reflector(new THREE.PlaneGeometry(w, h), { color: '#c4c8ca', textureWidth: px(w), textureHeight: px(h), clipBias: .003, multisample: 0 });
}
