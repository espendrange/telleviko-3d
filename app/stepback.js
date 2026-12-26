// Pinch in Walk mode (or the scroll wheel): in pulls the camera back from where you stand and widens the lens a little,
// out narrows the lens to look closer. A wider lens alone shows too little of a kitchen from a one-metre aisle and
// stretches its edges. The camera leaves you behind: at eye height it passes over an island you could not walk through.
// It stays where the pinch left it, so looking around turns on the spot rather than swinging round you.
import * as THREE from '../engine/three.js';

const BACK = 3, WIDER = 10, CLOSER = 3, R = .16, STEP = .05, PAST = .75;   // metres, degrees, times, the camera's clearance, the sweep's step, the widest thing passed (clearance included)
const Y0 = 1.45, Y1 = 1.8, C = .06;                            // what stands at eye height stops it

export function createStepBack({ B, furn, inside, wallSegs, furnished, player }) {
  let z = 0, z0 = 0, dir = null, limit = 0, fresh = true, tall = null;   // z: -1 all the way back, 0 as you stand, 1 closest
  const off = { x: 0, z: 0 }, to = { x: 0, z: 0 }; let lens = 0;

  // the cells of a grid that some furniture fills at eye height, read once from its triangles: outlines alone would
  // make the island and the table walls
  function readTall() {
    tall = new Set(); const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], m = new THREE.Matrix4(); furn.updateMatrixWorld(true);
    furn.traverse(o => { if (!o.isMesh) return; const g = o.geometry, P = g.attributes.position, I = g.index, n = I ? I.count : P.count;
      for (let c = 0; c < (o.isInstancedMesh ? o.count : 1); c++) {
        if (o.isInstancedMesh) { o.getMatrixAt(c, m); m.premultiply(o.matrixWorld); } else m.copy(o.matrixWorld);
        for (let i = 0; i + 2 < n; i += 3) {
          for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(m);
          if (Math.max(v[0].y, v[1].y, v[2].y) < Y0 || Math.min(v[0].y, v[1].y, v[2].y) > Y1) continue;
          const x0 = Math.floor(Math.min(v[0].x, v[1].x, v[2].x) / C), x1 = Math.floor(Math.max(v[0].x, v[1].x, v[2].x) / C), q0 = Math.floor(Math.min(v[0].z, v[1].z, v[2].z) / C), q1 = Math.floor(Math.max(v[0].z, v[1].z, v[2].z) / C);
          for (let a = x0; a <= x1; a++) for (let b = q0; b <= q1; b++) tall.add(a + ',' + b); } } });
  }
  function walled(x, zz) {
    if (!inside(x, zz)) return true;
    for (const [ax, az, bx, bz] of wallSegs()) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1e-9; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (zz - az) * dz) / L));
      if (Math.hypot(x - ax - t * dx, zz - az - t * dz) < R) return true; }
    return false;
  }
  function filled(x, zz) {
    if (furnished()) { if (!tall) readTall(); const n = Math.ceil(R / C), i = Math.floor(x / C), j = Math.floor(zz / C);
      for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (Math.hypot(a, b) * C <= R && tall.has((i + a) + ',' + (j + b))) return true; }
    return false;
  }
  // how far back the camera can go the way you look now: up to a wall, a cabinet or the doorway of the room
  // you are in (from the next room you would see mostly the wall between), past a hanging lamp but never into it
  function aim() { dir = [Math.sin(player.yaw), Math.cos(player.yaw)]; limit = 0;
    for (let d = STEP; d <= BACK + 1e-6; d += STEP) { const x = player.x + dir[0] * d, q = player.z + dir[1] * d; const r = B.roomAt(x, q); if ((r && player.room && r !== player.room) || walled(x, q) || d - limit > PAST) break; if (!filled(x, q)) limit = d; } }
  (self.requestIdleCallback || (f => setTimeout(f, 3000)))(() => { if (!tall) readTall(); });

  const api = {
    get z() { return z; },
    get offset() { return off; },
    get limit() { return limit; },
    // looking closer, a drag turns you as much less as things look bigger
    get turn() { return lens > 0 ? 1 / CLOSER ** lens : 1; },
    // the lens in degrees, from the one the screen's shape asks for
    fov(base) { if (lens <= 0) return base - WIDER * lens; return 2 * Math.atan(Math.tan(base * Math.PI / 360) / CLOSER ** lens) * 180 / Math.PI; },
    begin() { z0 = z; fresh = true; },
    // the fingers' spread against where they started: a pinch to two fifths goes all the way
    // and one gesture never runs through your own view, so home is easy to find
    pinch(ratio) { const v = z0 + Math.log(ratio) / Math.log(2.5); this.set(z0 < 0 ? Math.min(0, v) : z0 > 0 ? Math.max(0, v) : v); },
    set(v) { v = Math.max(-1, Math.min(1, v));
      if (v < 0 && (z >= 0 || !dir || (fresh && v < z))) aim(); fresh = false;   // pulling back again after a look round goes the new way
      z = v; },
    end() { if (Math.abs(z) < .08) z = 0; },
    // back to your own eyes: gliding as you walk off, or at once
    reset(now = false) { z = 0; dir = null; if (now) { off.x = off.z = lens = 0; } },
    step(dt) {
      const d = z < 0 && dir ? Math.min(limit, -z * BACK) : 0; to.x = d ? dir[0] * d : 0; to.z = d ? dir[1] * d : 0;
      const k = 1 - Math.exp(-dt * 9), near = (a, b) => Math.abs(b - a) < .001 ? b : a + (b - a) * k;   // it lands, so a still view is still
      off.x = near(off.x, to.x); off.z = near(off.z, to.z); lens = near(lens, z);
    },
  };
  return api;
}
