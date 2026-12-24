// The library's sliding door, standing open: slid into the wall beside it, its edge and pull in sight.
import * as THREE from '../engine/three.js';
import { mat } from '../engine/materials.js';

const LAP = .03, SHOWS = .07;      // how far the leaf would reach into the wall when shut, and what stays in sight open, for the hand

// o: an opening whose a end is the side the wall takes the leaf in
export function buildSlidingDoor(o, B) {
  const dx = (o.b[0] - o.a[0]) / o.w, dz = (o.b[1] - o.a[1]) / o.w;
  const g = new THREE.Group(); g.position.set(o.a[0], 0, o.a[1]); g.rotation.y = -Math.atan2(dz, dx); B.walls.add(g);   // with the walls, so it is cut low with them
  const white = mat('#f3f2ed', { roughness: .45 }), steel = mat('#b9bbbd', { metalness: .9, roughness: .3 }), track = mat('#8f9193', { metalness: .6, roughness: .4 });
  const w = o.w - .03 + LAP, h = o.head - .04, leaf = new THREE.Group(); g.add(leaf);
  const box = (m, sx, sy, sz, x, y, z, parent = leaf) => { const me = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; parent.add(me); };
  box(white, w, h, .04, w / 2 - LAP, h / 2 + .006, 0);
  for (const s of [-1, 1]) box(steel, .03, .22, .008, w - LAP - .04, 1.02, s * .022);   // flush pulls: a lever would not go into the wall
  box(track, o.w - .06, .004, .02, o.w / 2, .004, 0, g);
  leaf.position.x = -(w - LAP - SHOWS);
  return { mats: [white, steel, track] };
}
