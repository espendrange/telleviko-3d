// The way in: the landing outside the front door, the door with the owners' name on it, a door mat, and the door
// swinging open into the hall as you come up to it. The visit starts out here.
import * as THREE from '../engine/three.js';
import { mat, paintMat, canvasTex } from '../engine/materials.js';

const NAMES = 'Grethe & Jørn Ove';
const OPEN = 1.55, REACH = .95;   // how far the door swings (rad), and how close you come before it opens (m)

const inPoly = ([x, z], P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };

export function buildFrontDoor(scene, geo, B, LANDING, H) {
  const o = geo.openings.find(q => q.front), g = new THREE.Group(); scene.add(g);
  const mats = [];
  const boxAt = (m, w, h, d, x, y, z, parent = g) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; parent.add(me); return me; };

  /* the landing: stone floor, painted walls round it; the flat's own wall gets a painted face, the door cut out */
  const xs = LANDING.map(p => p[0]), zs = LANDING.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const floorM = mat('#a19d96', { roughness: .6 }), wallM = paintMat('#ecebe6'); mats.push(floorM, wallM);
  boxAt(floorM, x1 - x0 + .2, .04, z1 - z0 + .3, (x0 + x1) / 2, -.02, (z0 + z1) / 2 + .1);
  // the walls stand 4 cm inside the landing's outline: the neighbouring block's clad sides end on that outline, and a
  // painted face in the same plane fought them (a flickering hatch)
  const IN = .04;
  boxAt(wallM, x1 - x0 + .2, H, .1, (x0 + x1) / 2, H / 2, z0 - .05 + IN);
  for (const [x, s] of [[x0, 1], [x1, -1]]) boxAt(wallM, .1, H, z1 - z0 + .3, x - s * .05 + s * IN, H / 2, (z0 + z1) / 2 + .1);
  const zf = o.a[1] - o.t / 2 - .006, ua = Math.min(o.a[0], o.b[0]), ub = Math.max(o.a[0], o.b[0]);
  boxAt(wallM, ua - x0, H, .012, (x0 + ua) / 2, H / 2, zf); boxAt(wallM, x1 - ub, H, .012, (ub + x1) / 2, H / 2, zf);
  boxAt(wallM, ub - ua, H - o.head, .012, (ua + ub) / 2, o.head + (H - o.head) / 2, zf);
  B.SEG.push([x0, z0, x1, z0], [x0, z0, x0, z1], [x1, z0, x1, z1]);
  // its own painted ceiling just under the old slab, which is lit as outdoors and read cold blue
  boxAt(wallM, x1 - x0, .01, z1 - z0 + .1, (x0 + x1) / 2, H - .012, (z0 + z1) / 2 + .05);
  // a round ceiling light over the door: the landing has no window, and lit only by the rooms' fill it read muddy
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .05, 32), new THREE.MeshStandardMaterial({ color: '#fffaf0', emissive: '#fff3dc', emissiveIntensity: 1.2 }));
  lamp.position.set((o.a[0] + o.b[0]) / 2, H - .025, (z0 + z1) / 2); g.add(lamp);
  const bulb = new THREE.PointLight('#ffe9c8', 3.5, 5, 2); bulb.position.set(lamp.position.x, H - .25, lamp.position.z); g.add(bulb);

  /* the door: hinged at the a end, swinging into the hall; anthracite on the landing side, white inside */
  const dx = o.b[0] - o.a[0], dz = o.b[1] - o.a[1], L = Math.hypot(dx, dz), r0 = Math.atan2(-dz, dx), lw = o.w - .06;
  const pivot = new THREE.Group(); pivot.position.set(o.a[0] + dx / L * .03, 0, o.a[1] + dz / L * .03); pivot.rotation.y = r0; g.add(pivot);
  const mid = [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2], lz = [Math.sin(r0), Math.cos(r0)];
  const hallSide = (() => { const r = B.roomAt(mid[0] + lz[0] * .5, mid[1] + lz[1] * .5); return r ? 1 : -1; })(), out = -hallSide;
  const inM = mat('#f1f0eb', { roughness: .45 }), outM = mat('#5d6062', { roughness: .35 }), edgeM = mat('#d9d8d3', { roughness: .5 }), steel = mat('#b9bbbd', { metalness: .9, roughness: .3 });
  mats.push(inM, outM, edgeM, steel);
  const faces = [edgeM, edgeM, edgeM, edgeM, hallSide > 0 ? inM : outM, hallSide > 0 ? outM : inM];
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(lw, o.head - .035, .055), faces); leaf.position.set(lw / 2, (o.head - .035) / 2 + .005, 0); leaf.castShadow = leaf.receiveShadow = true; pivot.add(leaf);
  for (const s of [-1, 1]) { boxAt(steel, .16, .02, .02, lw - .14, 1.02, s * .06, pivot); boxAt(steel, .04, .07, .012, lw - .08, 1.02, s * .034, pivot); }
  boxAt(steel, .025, .025, .06, lw / 2, 1.55, 0, pivot);   // the peephole
  // the name sign, brushed steel, on the landing side
  const signT = canvasTex(640, 160, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#c8cacb'); gr.addColorStop(.5, '#e6e7e7'); gr.addColorStop(1, '#bfc1c2'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.globalAlpha = .08; for (let y = 0; y < h; y += 2) { c.fillStyle = y % 4 ? '#000' : '#fff'; c.fillRect(0, y, w, 1); } c.globalAlpha = 1;
    c.fillStyle = '#26292b'; c.font = '600 64px "Segoe UI", Helvetica, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(NAMES, w / 2, h / 2 + 4); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(.34, .085), new THREE.MeshStandardMaterial({ map: signT, metalness: .5, roughness: .35 }));
  sign.position.set(lw / 2, 1.42, out * .0285); if (out < 0) sign.rotation.y = Math.PI; pivot.add(sign); mats.push(sign.material);

  /* the door mat: coir with a dark border, on the landing in front of the door */
  const matT = canvasTex(320, 210, (c, w, h) => { c.fillStyle = '#9c7a4c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const v = 120 + Math.random() * 70 | 0; c.fillStyle = `rgba(${v},${v * .78 | 0},${v * .5 | 0},.5)`; c.fillRect(Math.random() * w, Math.random() * h, 2, 1 + Math.random() * 3); }
    c.strokeStyle = '#3a3029'; c.lineWidth = 18; c.strokeRect(9, 9, w - 18, h - 18); });
  const doorMat = new THREE.Mesh(new THREE.BoxGeometry(.95, .015, .62), new THREE.MeshStandardMaterial({ map: matT, roughness: 1 }));
  doorMat.position.set(mid[0], .0075, mid[1] + out * lz[1] * (o.t / 2 + .4) + out * lz[0] * 0); doorMat.rotation.y = r0; doorMat.receiveShadow = true; g.add(doorMat); mats.push(doorMat.material);

  /* opening: once you come close it swings open and stays open, but for the while the bathroom's door needs the room it stands in */
  let angle = 0, goal = 0, held = false, was = 0;
  const seg = [o.a[0], o.a[1], o.b[0], o.b[1]];
  return {
    mats, group: g,
    onLanding: (x, z) => inPoly([x, z], LANDING),
    // the shut door as a wall: null once it is open far enough to pass
    closedSeg: () => angle < .9 ? seg : null,
    open() { goal = OPEN; },
    // shut (and kept shut) while on; tells whether it is out of the way yet
    makeWay(on) { if (on !== held) { held = on; if (on) { was = goal; goal = 0; } else goal = was; } return angle < .9; },
    // a tap on the door (or the mat) means "go in": a point a metre into the hall
    redirect(p) { const d = Math.abs((p[0] - mid[0]) * lz[0] + (p[1] - mid[1]) * lz[1]), along = Math.abs((p[0] - mid[0]) * Math.cos(r0) - (p[1] - mid[1]) * Math.sin(r0));
      return d < .75 && along < o.w / 2 + .1 ? [mid[0] + lz[0] * hallSide * 1.1, mid[1] + lz[1] * hallSide * 1.1] : p; },
    // returns whether it is still moving (the caller keeps drawing)
    update(px, pz, dt) {
      if (!goal && !held && Math.hypot(px - mid[0], pz - mid[1]) < REACH) goal = OPEN;
      if (angle === goal) return false;
      angle = goal ? Math.min(goal, angle + dt * 1.8 * (1.15 - angle / OPEN)) : Math.max(0, angle - dt * 2.2); if (Math.abs(goal - angle) < .002) angle = goal;
      pivot.rotation.y = r0 - hallSide * angle; return true;
    },
  };
}
