// Daylight through the windows of the room you stand in.
//
// Indoors the rooms are lit by a uniform room environment, which leaves every wall equally bright. Real rooms are
// bright by the windows and fall off away from them. A few rectangle lights, one in each of the room's biggest
// windows and facing in, give that gradient. They cast no shadows and would light the floor of the next room
// through a wall, so only the room you stand in and the room you look into get them: one each, or both in your room. The pool has a fixed size, so changing
// rooms never recompiles a shader.
import * as THREE from './three.js';

const SKY = new THREE.Color('#dfe7f0');
// nits per unit of daylight: tuned by eye so the wall facing a window reads about a stop brighter than the far wall
const K = 9;
// daylight comes in from the sky above, down onto the floor and the lower walls: a panel facing straight in lit the
// ceiling by the window brightest of all. Tilted down 50 degrees, the ceiling falls behind it.
const TILT = 1.2;
// the spot: how far outside the glass it sits, its half-angle, and candela per nit of the window it replaces
const BACK = 2.5, ANGLE = 1.25, GAIN = .15;

export function windowLights(scene, geo, roomAt, indoor) {
  // each window: its room, its inner face's centre, its inward normal, its size
  const wins = [];
  for (const o of geo.openings) {
    if (!['win', 'slide'].includes(o.kind)) continue;
    const dx = o.b[0] - o.a[0], dz = o.b[1] - o.a[1], L = Math.hypot(dx, dz), n = [-dz / L, dx / L], m = [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2];
    let r = null, s = 1;
    for (const k of [1, -1]) { const q = roomAt(m[0] + k * n[0] * (o.t / 2 + .2), m[1] + k * n[1] * (o.t / 2 + .2)); if (q && indoor(q)) { r = q; s = k; break; } }
    if (!r) continue;
    const off = o.t / 2 + .02, y0 = Math.max(o.sill, .05);
    wins.push({ room: r.id, x: m[0] + s * n[0] * off, z: m[1] + s * n[1] * off, nx: s * n[0], nz: s * n[1], w: o.w, h: o.head - y0, y: (y0 + o.head) / 2 });
  }
  // one light in every window, always on: lights handed from room to room as you walked made the rooms change around you
  // Each light costs shader time in every lit pixel: a room gets its biggest window's, and the second biggest when it
  // has a wall of them. A soft wide spot 2.5 m outside the glass stands in for the window (closer, it lit the window's
  // own reveals and sill white): area lights gave the
  // same gradient but each added seconds of shader compiling at start.
  const rooms = new Map(); for (const w of wins) rooms.set(w.room, [...(rooms.get(w.room) || []), w]);
  const used = [...rooms.values()].flatMap(ws => ws.sort((a, b) => b.w * b.h - a.w * a.h).slice(0, ws.length >= 4 ? 2 : 1));
  const lights = used.map(w => { const L = new THREE.SpotLight(SKY, 0, 9, ANGLE, 1, 2); L.castShadow = false;
    L.position.set(w.x - w.nx * BACK, w.y + .2, w.z - w.nz * BACK); L.target.position.set(w.x + w.nx, w.y - TILT, w.z + w.nz);
    L.userData.k = w.w * w.h * (1 + BACK) ** 2; scene.add(L, L.target); return L; });
  let shown = -1;
  return {
    // day: the scene's daylight, 0-1; the other arguments are kept for the caller and ignored
    update(roomId, day) { if (day === shown) return false; shown = day; for (const L of lights) L.intensity = K * GAIN * day * L.userData.k; return false; },
  };
}
