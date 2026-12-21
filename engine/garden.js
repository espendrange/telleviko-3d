// The grounds round the Telleviko blocks (site.garden, from tools/site/build.cjs): round shrubs, clumps of
// ornamental grass, clipped hedges. Instanced, so a few hundred plants cost three draw calls.
import * as THREE from './three.js';
import { rng } from './util.js';

const dec4 = a => { const o = []; for (let i = 0; i < a.length; i += 4) o.push(a.slice(i, i + 4).map(v => v / 10)); return o; };

// a clump of grass: thin arching blades, pale at the tips
function grassClump() {
  const R = rng(5), geos = [];
  for (let i = 0; i < 32; i++) { const h = .55 + R() * .5, G = new THREE.PlaneGeometry(.085, h, 1, 3), p = G.attributes.position;
    for (let k = 0; k < p.count; k++) { const t = (p.getY(k) + h / 2) / h; p.setZ(k, t * t * .35); p.setX(k, p.getX(k) * (1 - t * .8)); }
    G.translate(0, h / 2, 0); G.rotateX(-.08 - R() * .25); G.rotateY(R() * 6.28); geos.push(G); }
  const G = THREE.mergeGeometries(geos), col = [], p = G.attributes.position, a = new THREE.Color('#3f5f2c'), b = new THREE.Color('#9fae6a'), c = new THREE.Color();
  for (let k = 0; k < p.count; k++) { c.copy(a).lerp(b, Math.min(1, p.getY(k) / 1.0) ** 2); col.push(c.r, c.g, c.b); }
  G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); G.computeVertexNormals(); return G;
}

export function garden(site) {
  const g = new THREE.Group(), gd = site.garden; if (!gd) return g;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color(), R = rng(21);
  // shrubs: lumpy balls, sitting a little into the ground
  const sh = dec4(gd.s), sg0 = new THREE.IcosahedronGeometry(1, 2); sg0.deleteAttribute('normal'); sg0.deleteAttribute('uv');
  const sg = THREE.mergeVertices(sg0), sp = sg.attributes.position; for (let k = 0; k < sp.count; k++) { V.fromBufferAttribute(sp, k); V.multiplyScalar(.85 + R() * .3); sp.setXYZ(k, V.x, V.y * .8, V.z); } sg.computeVertexNormals();
  const shrubs = new THREE.InstancedMesh(sg, new THREE.MeshStandardMaterial({ roughness: .95 }), sh.length), SH = ['#4f7337', '#5d8440', '#3f6430', '#6b8a3e', '#56703a'];
  sh.forEach(([e, n, y, s], i) => { Q.setFromAxisAngle(Y, R() * 6.28); M.compose(V.set(e, y + s * .55, -n), Q, S.set(s, s, s * (.8 + R() * .4))); shrubs.setMatrixAt(i, M); shrubs.setColorAt(i, C.set(SH[i % SH.length]).offsetHSL(0, 0, (R() - .5) * .06)); });
  // grass clumps
  const gr = dec4(gd.g), grass = new THREE.InstancedMesh(grassClump(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }), gr.length);
  gr.forEach(([e, n, y, s], i) => { Q.setFromAxisAngle(Y, R() * 6.28); M.compose(V.set(e, y - .02, -n), Q, S.set(s * 1.6, s * 1.5, s * 1.6)); grass.setMatrixAt(i, M); });
  // hedges: clipped boxes 0.9 m high, 0.7 m deep, along each run
  const hd = []; for (let i = 0; i < gd.h.length; i += 6) hd.push(gd.h.slice(i, i + 6).map(v => v / 10));
  const hg = new THREE.BoxGeometry(1, 1, 1); hg.translate(0, .5, 0);
  const hedges = new THREE.InstancedMesh(hg, new THREE.MeshStandardMaterial({ color: '#3d5f2e', roughness: 1 }), hd.length);
  hd.forEach(([e0, n0, e1, n1, y0, y1], i) => { const L = Math.hypot(e1 - e0, n1 - n0); Q.setFromAxisAngle(Y, Math.atan2(n1 - n0, e1 - e0)); M.compose(V.set((e0 + e1) / 2, Math.min(y0, y1) - .1, -(n0 + n1) / 2), Q, S.set(L, .9 + Math.abs(y1 - y0), .7)); hedges.setMatrixAt(i, M); });
  for (const m of [shrubs, grass, hedges]) { m.castShadow = m !== grass; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m); }
  return g;
}
