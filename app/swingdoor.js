// The hall bathroom's door. It opens out into the hall, as the drawings have it, and standing open it would block half the
// hall: so it is shut, swings open as you turn or walk toward it, and shuts again behind you. It is hinged at the a end.
import * as THREE from '../engine/three.js';
import { mat } from '../engine/materials.js';

const OPEN = 1.5, NEAR = 1.3, FAR = 1.5;   // how far it swings (rad); how close you come before it opens, and how far off it shuts (m)

export function buildSwingDoor(o, B, front) {
  const dx = (o.b[0] - o.a[0]) / o.w, dz = (o.b[1] - o.a[1]) / o.w, n = [-dz, dx], mid = [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2];
  const r = B.roomAt(mid[0] + n[0] * (o.t / 2 + .3), mid[1] + n[1] * (o.t / 2 + .3)), out = r && r.kind === 'wet' ? -1 : 1;   // the side it opens to
  const r0 = Math.atan2(-dz, dx), lw = o.w - .066, face = out * (o.t / 2 - .02);
  const pivot = new THREE.Group(); pivot.position.set(o.a[0] + dx * .033 + n[0] * face, 0, o.a[1] + dz * .033 + n[1] * face); pivot.rotation.y = r0; B.walls.add(pivot);   // with the walls, so it is cut low with them
  const white = mat('#f5f4f0', { roughness: .45 }), steel = mat('#b9bbbd', { metalness: .9, roughness: .3 });
  const box = (m, sx, sy, sz, x, y, z) => { const me = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; pivot.add(me); };
  box(white, lw, o.head - .04, .04, lw / 2, (o.head - .04) / 2 + .006, 0);
  for (const s of [-1, 1]) { box(steel, .02, .02, .04, lw - .07, 1.01, s * .04); box(steel, .12, .02, .02, lw - .11, 1.01, s * .06); }

  let angle = 0, goal = 0, px = null, pz = null;
  const across = (x, z) => ((x - mid[0]) * n[0] + (z - mid[1]) * n[1]) * out, side = (x, z) => (x - mid[0]) * dx + (z - mid[1]) * dz;   // out from the wall into the hall; along the wall from the door's middle
  return {
    mats: [white, steel],
    closedSeg: () => angle < .9 ? [...o.a, ...o.b] : null,
    // a tap on the shut door means "to the other side"
    redirect(p, player) { if (angle > .3 || Math.abs(across(p[0], p[1])) > o.t / 2 + .12 || Math.abs(side(p[0], p[1])) > o.w / 2) return p;
      const k = across(player.x, player.z) > 0 ? -.75 : .75; return [mid[0] + n[0] * out * k, mid[1] + n[1] * out * k]; },
    // player: null when nobody walks (the overview): shut. Returns whether it is still moving
    update(player, dt) {
      let want = false;
      if (player) { const { x, z, yaw } = player, ex = mid[0] - x, ez = mid[1] - z, D = Math.hypot(ex, ez), sd = Math.abs(side(x, z)), cr = across(x, z);
        const looks = D < .05 || (-Math.sin(yaw) * ex - Math.cos(yaw) * ez) / D > .88, step = px === null ? 0 : Math.hypot(x - px, z - pz);
        const comes = step > 1e-3 && ((x - px) * ex + (z - pz) * ez) / (step * D) > .8 && sd < .4 && Math.abs(cr) < NEAR;   // toward it, not past it
        const inIt = Math.abs(cr) < .45 && sd < o.w / 2 + .1;
        want = inIt || (goal ? D < FAR && (looks || comes || D < .75) : D < NEAR && (looks || comes));
        px = x; pz = z; } else px = null;
      const clear = front.makeWay(want || angle > .3); goal = want && (clear || angle > 0) ? OPEN : 0;
      if (angle === goal) return false;
      angle = goal ? Math.min(goal, angle + dt * 3 * (1.15 - angle / OPEN)) : Math.max(0, angle - dt * 2);
      pivot.rotation.y = r0 - out * angle; return true;
    },
  };
}
