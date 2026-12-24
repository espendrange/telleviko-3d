// The library's sliding door: shut, it slides into the wall beside it as you come up to it, and shuts again behind you.
import * as THREE from '../engine/three.js';
import { mat } from '../engine/materials.js';

const REACH = 1.15, LEAVE = 1.5;   // how close you come before it opens, how far you go before it shuts (m)
const LAP = .03, SHOWS = .07;      // how far the shut leaf reaches into the wall, and what stays in sight when open, for the hand

// o: an opening whose a end is the side the wall takes the leaf in
export function buildSlidingDoor(o, B) {
  const dx = (o.b[0] - o.a[0]) / o.w, dz = (o.b[1] - o.a[1]) / o.w, mid = [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2];
  const g = new THREE.Group(); g.position.set(o.a[0], 0, o.a[1]); g.rotation.y = -Math.atan2(dz, dx); B.walls.add(g);   // with the walls, so it is cut low with them
  const white = mat('#f3f2ed', { roughness: .45 }), steel = mat('#b9bbbd', { metalness: .9, roughness: .3 }), track = mat('#8f9193', { metalness: .6, roughness: .4 });
  const w = o.w - .03 + LAP, h = o.head - .04, leaf = new THREE.Group(); g.add(leaf);
  const box = (m, sx, sy, sz, x, y, z, parent = leaf) => { const me = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; parent.add(me); };
  box(white, w, h, .04, w / 2 - LAP, h / 2 + .006, 0);
  for (const s of [-1, 1]) box(steel, .03, .22, .008, w - LAP - .04, 1.02, s * .022);   // flush pulls: a lever would not go into the wall
  box(track, o.w - .06, .004, .02, o.w / 2, .004, 0, g);
  const travel = w - LAP - SHOWS, seg = [...o.a, ...o.b];
  // from the door: along the wall from its middle, and out from the wall
  const local = (x, z) => [(x - mid[0]) * dx + (z - mid[1]) * dz, -(x - mid[0]) * dz + (z - mid[1]) * dx];
  let open = 0, goal = 0;
  return {
    mats: [white, steel, track],
    closedSeg: () => open < .8 ? seg : null,
    // a tap on the shut door means "go through": a point on the side you are not on
    redirect(p, from) { const [u, k] = local(...p); if (open > .8 || Math.abs(u) > o.w / 2 || Math.abs(k) > o.t / 2 + .05) return p;
      const s = local(from.x, from.z)[1] > 0 ? -.85 : .85; return [mid[0] - dz * s, mid[1] + dx * s]; },
    // returns whether it moved (the caller keeps drawing)
    update(x, z, dt) {
      const [u, k] = local(x, z), d = Math.hypot(Math.max(0, Math.abs(u) - o.w / 2), k);
      if (d < REACH) goal = 1; else if (d > LEAVE) goal = 0;
      if (open === goal) return false;
      open = goal > open ? Math.min(goal, open + dt * 2) : Math.max(goal, open - dt * 1.2);
      leaf.position.x = -travel * open * open * (3 - 2 * open); return true;
    },
  };
}
