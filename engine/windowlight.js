// Daylight through the windows of the room you stand in.
//
// Indoors the rooms are lit by a uniform room environment, which leaves every wall equally bright. Real rooms are
// bright by the windows and fall off away from them. A few rectangle lights, one in each of the room's biggest
// windows and facing in, give that gradient. They cast no shadows and would light the floor of the next room
// through a wall, so only the room you stand in and the room you look into get them: one each, or both in your room. The pool has a fixed size, so changing
// rooms never recompiles a shader.
import * as THREE from './three.js';

const N = 2, SKY = new THREE.Color('#dfe7f0');
// nits per unit of daylight: tuned by eye so the wall facing a window reads about a stop brighter than the far wall
const K = 9;
// daylight comes in from the sky above, down onto the floor and the lower walls: a panel facing straight in lit the
// ceiling by the window brightest of all. Tilted down 50 degrees, the ceiling falls behind it.
const TILT = 1.2;

export function windowLights(scene, geo, roomAt, indoor) {
  THREE.RectAreaLightUniformsLib.init();
  const lights = Array.from({ length: N }, () => { const L = new THREE.RectAreaLight(SKY, 0, 1, 1); L.visible = true; scene.add(L); return L; });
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
  // a change of room fades the lights out, moves them and fades them in: a jump read as flicker at doorways
  let room, want, level = 0;
  const big = id => wins.filter(w => w.room === id).sort((a, b) => b.w * b.h - a.w * a.h);
  const place = key => { const [id, ahead] = key.split('|'), mine = ahead && ahead !== id && big(ahead).length ? [big(id)[0] || big(ahead)[1], big(ahead)[0]] : big(id);
    lights.forEach((L, i) => { const w = mine[i]; L.userData.on = !!w; if (!w) return;
      L.width = w.w; L.height = w.h; L.position.set(w.x, w.y, w.z); L.lookAt(w.x + w.nx, w.y - TILT, w.z + w.nz); }); };
  return {
    // room: the id of the room you stand in, or undefined when in a doorway (keep the last), or null (outdoors, not walking);
    // day: the scene's daylight, 0-1. Returns whether it is still fading (the caller keeps drawing).
    update(roomId, day, dt, ahead) {
      if (roomId !== undefined) want = roomId && roomId + '|' + (ahead || roomId);
      const goal = want === room && room ? 1 : 0;
      level = goal > level ? Math.min(goal, level + dt * 2.5) : Math.max(goal, level - dt * 4);
      if (level === 0 && want !== room) { room = want; if (room) place(room); }
      for (const L of lights) L.intensity = L.userData.on ? K * day * level * level : 0;
      return level !== (want === room && room ? 1 : 0) || want !== room;
    },
  };
}
