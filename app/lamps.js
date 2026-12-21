// The flat's lamps, always on: the glass globes over the island and the dining table, the
// floor lamps, the bedside lamps and the recessed downlights. Each is an emitter for the engine's LampPool (a few
// real lights handed to the lamps nearest the view, plus each room's bounced light); their glow follows the switch.
// The ceilings' own glow stands in for daylight thrown back up from the floor, so it fades with the day.
import * as THREE from '../engine/three.js';
import { LampPool } from '../engine/lights.js';

// lumens and colour temperature, as on the bulb's box
const LAMP = { globes: { lm: 450, k: 2700 }, floorlamp: { lm: 806, k: 2700 }, nightstand: { lm: 250, k: 2700 } };
const DOWN = { lm: 200, k: 3000, angle: 70 * Math.PI / 180 };
const CEIL_GLOW = .32;
// the engine's photometric scale was set for another flat's night exposure; here the lamps need this much more to
// light the room the way the bulbs would
const GAIN = 4;

export function createLamps({ scene, stage, B, furn, H }) {
  const pool = new LampPool(scene, { points: 4, spots: 4 });
  const polyArea = p => Math.abs(p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
  const perimeter = p => p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + Math.hypot(r[0] - q[0], r[1] - q[1]); }, 0);
  pool.setRooms(Object.fromEntries(B.rooms.filter(r => r.kind !== 'out').map(r => [r.id, 2 * polyArea(r.poly) + perimeter(r.poly) * H])));

  // a lamp item's emitter sits at the middle of its glowing parts; its glow materials switch with it
  const emitters = [], glows = new Map(), v = new THREE.Vector3();
  scene.updateMatrixWorld(true);
  for (const g of furn.children) {
    const spec = LAMP[g.userData.type]; if (!spec) continue;
    const at = new THREE.Vector3(); let n = 0;
    g.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) { const k = m.userData.glow ?? (m.emissive && m.emissive.getHex() ? m.emissiveIntensity : 0); if (!(k > 0)) continue;
      if (!glows.has(m)) glows.set(m, k); o.getWorldPosition(v); at.add(v); n++; } });
    if (!n) continue; at.divideScalar(n);
    const r = B.roomAt(at.x, at.z); if (!r) continue;
    emitters.push({ id: g.uuid, x: at.x, y: at.y, z: at.z, lm: GAIN * spec.lm * (g.userData.type === 'globes' ? n : 1), k: spec.k, kind: 'point', room: r.id });
  }
  const wet = new Set(B.rooms.filter(r => r.kind === 'wet').map(r => r.id));   // a bathroom is lit for washing and make-up: twice the hall's
  B.downlights.forEach((d, i) => emitters.push({ id: 'down' + i, ...d, ...DOWN, lm: GAIN * DOWN.lm * (wet.has(d.room) ? 2 : 1), kind: 'spot' }));
  glows.set(B.downlightM, B.downlightM.emissiveIntensity);
  // a room's own daylight (its floor of .5 is light borrowed through a door): a windowless bathroom's lamps are its only light
  for (const e of emitters) { e.full = e.lm; e.sun = Math.max(0, Math.min(1, ((B.daylight[e.room] ?? 1) - .5) / .5)); }
  pool.setEmitters(emitters);

  const ceilings = [B.ceilM, ...Object.values(B.ceilPaint)];
  return {
    emitters: () => emitters,
    pool,
    debug: () => ({ on: pool.on, emitters: emitters.map(e => `${e.id.slice(0, 6)} ${e.room} ${e.lm}lm y${e.y.toFixed(2)}`), lights: [...pool.points, ...pool.spots].map(L => L.userData.e ? `${L.userData.e.room}:${L.intensity.toFixed(2)}` : '-'), bounce: +pool.bounce.intensity.toFixed(3), fill: stage.state.fill, exp: stage.debug() }),
    // after a change of time: white balance follows the daylight, ceilings' glow fades with the day
    setDay(day) {
      // by day the eye is adapted to daylight: lamps are a warm accent, not the light of the room. Their output and the
      // white point both move less than a camera's would, or a 2700 K bulb would wash a sunny room orange.
      pool.setWhite(2850 + 1300 * day); for (const e of emitters) e.lm = e.full * (1 - .6 * day * e.sun); pool.at = null;
      const on = true; if (on !== pool.on) pool.setOn(on);   // always on: the rooms read lived-in, by day too
      for (const [m, k] of glows) m.emissiveIntensity = on ? k * (2.2 - 1.2 * day) : 0;
      for (const m of ceilings) m.emissiveIntensity = CEIL_GLOW * day;
      stage.invalidate();
    },
    // every frame: hand the lights to the lamps that matter for the view; returns true while lights still fade
    update(pos, room, dt, own = room) {
      const busy = pool.update(pos, room, dt, own);
      stage.state.fill = pool.on ? pool.bounce.intensity * .06 : 0;
      if (busy) stage.invalidate();
      return busy;
    },
  };
}
