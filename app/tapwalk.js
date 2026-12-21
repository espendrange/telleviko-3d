// Tap to walk (touch screens, Walk mode): a tap on the floor, or on something standing on it, glides you there,
// turning you the way you go, round walls, door frames and furniture on the shortest way. Holding the walk button or dragging to look takes over again.
import * as THREE from '../engine/three.js';

export function createTapWalk({ scene, B, inside, targets, player, redirect = p => p }) {
  // where you can stand, on a grid over the flat and its terraces: inside a room or a doorway, and clear of every
  // collision line (walls, door leaves, furniture) by about your radius. Built again when the furniture is toggled.
  const C = .15, R = player.r - .03, xs = B.rooms.flatMap(r => r.poly.map(p => p[0])), zs = B.rooms.flatMap(r => r.poly.map(p => p[1]));
  const X0 = Math.min(...xs) - .5, Z0 = Math.min(...zs) - .5, NX = Math.ceil((Math.max(...xs) + .5 - X0) / C), NZ = Math.ceil((Math.max(...zs) + .5 - Z0) / C);
  let free = null, builtFor = -1;
  const cx = i => X0 + (i + .5) * C, cz = j => Z0 + (j + .5) * C;
  function build() {
    free = new Uint8Array(NX * NZ);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) free[j * NX + i] = inside(cx(i), cz(j)) ? 1 : 0;
    for (const [ax, az, bx, bz] of B.SEG) {
      const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1e-9;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - R - X0) / C)), i1 = Math.min(NX - 1, Math.floor((Math.max(ax, bx) + R - X0) / C));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - R - Z0) / C)), j1 = Math.min(NZ - 1, Math.floor((Math.max(az, bz) + R - Z0) / C));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const px = cx(i), pz = cz(j); let t = ((px - ax) * dx + (pz - az) * dz) / L; t = t < 0 ? 0 : t > 1 ? 1 : t;
        if (Math.hypot(px - ax - t * dx, pz - az - t * dz) < R) free[j * NX + i] = 0; }
    }
    builtFor = B.SEG.length;
  }
  const cell = (x, z) => [Math.floor((x - X0) / C), Math.floor((z - Z0) / C)];
  const ok = (i, j) => i >= 0 && j >= 0 && i < NX && j < NZ && free[j * NX + i] === 1;
  // the free cell nearest a point, within reach
  function nearest(x, z, reach = 4) { const [i, j] = cell(x, z); let best = null, bd = Infinity;
    for (let dj = -reach; dj <= reach; dj++) for (let di = -reach; di <= reach; di++) if (ok(i + di, j + dj)) { const d = di * di + dj * dj; if (d < bd) { bd = d; best = [i + di, j + dj]; } }
    return best; }
  // a straight walk between two points stays on free cells
  function clear(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (C / 2)); for (let k = 0; k <= n; k++) { const [i, j] = cell(ax + (bx - ax) * k / n, az + (bz - az) * k / n); if (!ok(i, j)) return false; } return true; }
  // A* over the grid, eight ways, then pulled straight: each point is the farthest one still in plain sight
  function route(x0, z0, x1, z1) {
    if (builtFor !== B.SEG.length) build();
    const s = nearest(x0, z0, 3), g = nearest(x1, z1); if (!s || !g) return null;
    const S = s[1] * NX + s[0]; let G = g[1] * NX + g[0], near = S, nearH = Infinity; const cost = new Float32Array(NX * NZ).fill(Infinity), from = new Int32Array(NX * NZ).fill(-1), done = new Uint8Array(NX * NZ), open = new Heap();
    const h = k => Math.hypot(k % NX - g[0], Math.floor(k / NX) - g[1]); cost[S] = 0; open.push(0, S);
    while (open.size) {
      const k = open.pop(); if (done[k]) continue; done[k] = 1; if (k === G) break; const hk = h(k); if (hk < nearH) { nearH = hk; near = k; }
      const i = k % NX, j = Math.floor(k / NX);
      for (const [di, dj, w] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]]) {
        if (!ok(i + di, j + dj) || (di && dj && (!ok(i + di, j) || !ok(i, j + dj)))) continue;
        const n = (j + dj) * NX + i + di, c = cost[k] + w; if (!done[n] && c < cost[n]) { cost[n] = c; from[n] = k; open.push(c + h(n), n); } }
    }
    // out of reach (boxed in by furniture): as close as you can get
    const reached = G === S || from[G] >= 0; if (!reached) { if (near === S) return null; G = near; }
    const pts = []; for (let k = G; k !== S && k >= 0; k = from[k]) pts.unshift([cx(k % NX), cz(Math.floor(k / NX))]);
    if (reached) { pts.push([x1, z1]); if (!clear(...pts[pts.length - 2] || [x0, z0], x1, z1)) pts.pop(); }
    const out = []; let [ax, az] = [x0, z0], k = 0;
    while (k < pts.length) { let far = k; for (let q = pts.length - 1; q > k; q--) if (clear(ax, az, ...pts[q])) { far = q; break; } out.push(pts[far]); [ax, az] = pts[far]; k = far + 1; }
    return out;
  }

  // built while the page is idle, so the first tap does not wait for it
  (self.requestIdleCallback || (f => setTimeout(f, 2000)))(() => { if (builtFor !== B.SEG.length) build(); });

  const ring = new THREE.Mesh(new THREE.RingGeometry(.17, .23, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .85, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false; ring.renderOrder = 2; scene.add(ring);
  const rc = new THREE.Raycaster(), v2 = new THREE.Vector2();
  let path = null, best = Infinity, since = 0, t = 0, why = '', looking = false;   // looking: you look around yourself, the walk no longer turns you

  // the raycaster tests hidden objects too: the cut-away walls of the overview are still there in Walk mode
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  // the floor point under a tap: the first thing hit that is not glass; a wall (or nothing) is no target
  function pick(px, py, cam) {
    v2.set(px / innerWidth * 2 - 1, -(py / innerHeight) * 2 + 1); rc.setFromCamera(v2, cam);
    for (const h of rc.intersectObjects(targets(), true)) {
      const m = [].concat(h.object.material)[h.face && h.face.materialIndex || 0] || h.object.material;
      if (!shown(h.object) || (m && m.transparent && m.opacity < .5)) continue;
      const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : null;
      if (n && Math.abs(n.y) < .5 && h.point.y > .15) { // a vertical face: a wall stops the tap, furniture leads to its foot
        if (!inside(h.point.x, h.point.z)) return null; }
      return inside(h.point.x, h.point.z) ? [h.point.x, h.point.z] : null;
    }
    return null;
  }

  return {
    get active() { return !!path; },
    get why() { return why; },
    path: () => path && path.map(p => p.map(v => v.toFixed(2)).join(',')).join(' '),
    tap(px, py, cam) {
      const p = pick(px, py, cam); if (p) return this.go(...redirect(p)); why = 'no floor'; return false;
    },
    // walk to a floor point, as a tap there would
    go(...p) {
      // somewhere walkable but in no room (the landing outside the front door) counts as a place too
      const spot = (x, z) => B.roomAt(x, z) || (inside(x, z) ? { id: 'landing', kind: 'hall' } : null);
      const here = player.room || spot(player.x, player.z), there = spot(...p); if (!here || !there) { why = 'no room'; return false; }
      if (Math.hypot(p[0] - player.x, p[1] - player.z) < .35) { why = 'here'; return false; }
      const via = route(player.x, player.z, ...p); if (!via || !via.length) { why = `no way ${here.id} > ${there.id}`; return false; } why = `${here.id} > ${there.id} in ${via.length}`;
      path = via; looking = false; best = Infinity; since = 0;
      ring.position.set(p[0], (there.kind === 'out' ? -.03 : 0) + .012, p[1]); ring.visible = true; return true;
    },
    stop() { path = null; ring.visible = false; },
    // a drag to look during a walk: keep walking, leave the view to you
    look() { if (path) looking = true; },
    // the way to go this frame as a unit vector [x, z], or null when there is nowhere to go; turns the player
    step(dt) {
      t += dt; if (ring.visible) ring.material.opacity = .55 + .3 * Math.sin(t * 5);
      if (!path) return null;
      let [tx, tz] = path[0], dx = tx - player.x, dz = tz - player.z, d = Math.hypot(dx, dz);
      while (d < (path.length > 1 ? .2 : .12)) { path.shift(); if (!path.length) { this.stop(); return null; } [tx, tz] = path[0]; dx = tx - player.x; dz = tz - player.z; d = Math.hypot(dx, dz); best = Infinity; since = 0; }
      // no closer for a second: something stands in the way, so stop rather than push at it
      if (d < best - .05) { best = d; since = 0; } else if ((since += dt) > 1) { this.stop(); return null; }
      // slow down for the last half metre; while the walk turns you, also until you face the way
      let ease = Math.min(1, d / .5 + .25);
      if (!looking) { const want = Math.atan2(-dx, -dz); let a = want - player.yaw; a = Math.atan2(Math.sin(a), Math.cos(a));
        player.yaw += Math.sign(a) * Math.min(Math.abs(a), dt * 3);
        player.pitch += (-.08 - player.pitch) * Math.min(1, dt * 2);
        ease *= Math.max(.25, Math.cos(Math.min(Math.abs(a), 1.4))); }
      return [dx / d * ease, dz / d * ease];
    },
  };
}

// a binary min-heap of (priority, value)
class Heap {
  constructor() { this.p = []; this.v = []; }
  get size() { return this.p.length; }
  push(p, v) { const P = this.p, V = this.v; let i = P.length; P.push(p); V.push(v);
    while (i > 0) { const u = (i - 1) >> 1; if (P[u] <= p) break; P[i] = P[u]; V[i] = V[u]; i = u; } P[i] = p; V[i] = v; }
  pop() { const P = this.p, V = this.v, top = V[0], lp = P.pop(), lv = V.pop(), n = P.length; if (!n) return top;
    let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && P[c + 1] < P[c]) c++; if (P[c] >= lp) break; P[i] = P[c]; V[i] = V[c]; i = c; }
    P[i] = lp; V[i] = lv; return top; }
}
