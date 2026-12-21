// One mesh per material within a piece of furniture: a chair of eight parts in two materials draws in two calls, not eight.
// The flat had 1650 furniture meshes and 600 draw calls, and on a laptop the calls, not the pixels, were the frame.
// Merged in the piece's own frame, so the wood grain (drawn from object-space positions) still runs along the piece.
// Glowing parts stay apart: a lamp's light is placed at its glowing meshes, and lamps dim their own copies.
import * as THREE from './three.js';

const glows = m => m.userData.glow !== undefined || (m.emissive && m.emissive.getHex() !== 0);
const ATTRS = ['position', 'normal', 'uv'];

export function mergeByMaterial(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), groups = new Map();
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || glows(o.material) || !o.visible) return;
    const a = o.geometry.attributes, has = ATTRS.filter(k => a[k]);
    if (!a.position || !a.normal || Object.keys(a).some(k => !ATTRS.includes(k)) || o.geometry.morphAttributes.position) return;
    const key = `${o.material.uuid} ${o.castShadow} ${o.receiveShadow} ${has.join()} ${o.renderOrder}`;
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o);
  });
  let saved = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geos = list.map(o => { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const k of Object.keys(g.attributes)) if (!ATTRS.includes(k)) g.deleteAttribute(k);
      g.clearGroups(); return g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); });
    const merged = THREE.mergeGeometries(geos); if (!merged) continue;
    const m = new THREE.Mesh(merged, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.renderOrder = list[0].renderOrder;
    for (const o of list) o.removeFromParent();
    root.add(m); saved += list.length - 1;
  }
  return saved;
}
