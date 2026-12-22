// Artificial light, with a fixed budget.
//
// Every light three.js knows about is paid for in every lit pixel, and changing how many there are recompiles
// every shader. So lamps don't each own a light: they register as emitters, and a fixed pool of lights is
// handed to the emitters that matter most for the view. Lamps that don't get one still glow.
//
// Emitters are photometric: lumens and colour temperature, as printed on the bulb's box. A point source spreads
// its lumens over the whole sphere, a spot over its cone; three.js takes candela. The scene's daylight is not
// in lux, so one factor, PHOTO, maps candela to the scene's units (set so a white wall lit by a room's lamps and their bounce sits just under white at night exposure).
//
// Light bounced off walls and ceiling is most of what you see in a white room at night, and a real-time renderer
// has none. The classic room estimate stands in for it: indirect illuminance E = Φ·ρ / (A·(1 − ρ)), Φ the lamps'
// lumens, A the room's surface area, ρ its average reflectance. It is applied as one soft hemisphere light.
const RHO = .6, NONE = {};
import * as THREE from './three.js';

const PHOTO = .006;
export const candela = e => e.lm / (e.kind === 'spot' ? 2 * Math.PI * (1 - Math.cos(e.angle / 2)) : 4 * Math.PI);

// colour of a black body at k kelvin, as sRGB (Tanner Helland's fit; good from 1000 to 12000 K)
export function kelvin(k, out = new THREE.Color()) {
  const t = k / 100, c = v => Math.min(255, Math.max(0, v)) / 255;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return out.setRGB(c(r), c(g), c(b), THREE.SRGBColorSpace);
}

// Eyes and cameras adapt to the light they are in: by daylight a 2700 K bulb looks orange, at night the same
// bulb looks white. Light colours are taken relative to a white point that the caller moves with the daylight.
const WHITE = new THREE.Color(1, 1, 1);
export function lightColor(k, white = WHITE, out = new THREE.Color()) {
  kelvin(k, out); out.r /= white.r; out.g /= white.g; out.b /= white.b;
  return out.multiplyScalar(1 / Math.max(out.r, out.g, out.b));
}

// Glowing materials. Built-in fixtures (an LED mirror) share one per colour and follow the master switch;
// a lamp item gets its own copies (dress), so it can be dimmed and switched alone.
const shared = new Map();   // material -> full emissive intensity
let master = false;
const cache = {};
export function lampMat(c, k = 1, o = {}) {
  const key = c + k + JSON.stringify(o);
  if (!cache[key]) {
    const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: .8, emissive: c }, o)); m.color.set(c);
    m.userData.glow = k; shared.set(m, k); cache[key] = m;
  }
  const m = cache[key]; m.emissiveIntensity = master ? k : 0; return m;
}

export class LampPool {
  constructor(scene, { points = 4, spots = 4 } = {}) {
    this.emitters = []; this.on = false; this.items = new Map(); this.at = null; this.white = kelvin(6500); this.wk = 6500;
    const mk = L => { L.castShadow = false; L.visible = false; scene.add(L); return L; };
    this.points = Array.from({ length: points }, () => mk(new THREE.PointLight('#fff', 0, 8, 2)));
    this.spots = Array.from({ length: spots }, () => { const L = mk(new THREE.SpotLight('#fff', 0, 9, .8, 1, 2)); scene.add(L.target); return L; });
    this.bounce = mk(new THREE.HemisphereLight('#fff', '#fff', 0)); this.surface = {}; this.bounceGoal = 0;
    this.lit = () => true;   // the caller's room switches: whether a lamp item's room has its lights on
  }
  // surfaces: room id -> floor + walls + ceiling area (m²), for the bounce estimate
  setRooms(surfaces) { this.surface = surfaces; this.at = null; }
  // emitters: {x, y, z, lm, k, kind: 'point'|'spot', angle (full cone, rad), on, room}
  setEmitters(list) { this.emitters = list; this.at = null; }
  // the master switch: the "Lamps" button. Hiding the pool when off saves its cost in daylight;
  // it recompiles shaders once per switch, not per frame.
  setOn(on) {
    this.on = master = on;
    for (const [m, k] of shared) m.emissiveIntensity = on ? k : 0;
    for (const L of [...this.points, ...this.spots, this.bounce]) L.visible = on;
    if (!on) { for (const L of [...this.points, ...this.spots]) { L.userData.e = L.userData.next = null; L.userData.f = 0; L.intensity = 0; } this.bounce.intensity = 0; }
    for (const [g, it] of this.items) this.level(g, it);
    this.at = null;
  }
  // a lamp item's own glow: copies of its glowing materials, brightness following its lumens (ref: the
  // lumens its glow was drawn for)
  dress(g, it, ref) {
    const done = new Map();
    g.traverse(o => { if (o.isMesh && o.material.userData.glow !== undefined) { if (!done.has(o.material)) done.set(o.material, o.material.clone()); o.material = done.get(o.material); } });
    g.userData.glow = [...done.values()]; g.userData.ref = ref; this.items.set(g, it); this.level(g, it);
  }
  forget(g) { this.items.delete(g); }
  // white balance, in kelvin: 6500 by daylight, the lamps' own warmth at night
  setWhite(k) {
    if (Math.abs(k - this.wk) < 50) return false; this.wk = k; kelvin(k, this.white);
    for (const [g, it] of this.items) this.level(g, it); this.at = null; return true;
  }
  level(g, it) {
    const lv = master && it.on !== false && this.lit(it) ? Math.min(2.5, Math.sqrt(it.lm / g.userData.ref)) : 0, col = lightColor(it.k, this.white);
    for (const m of g.userData.glow) { m.emissive.copy(col); m.emissiveIntensity = m.userData.glow * lv; }
  }
  // Hand the pool to the emitters that light the view most: brightest over distance, own room first. A light
  // changes lamp only when another is clearly better, and fades out and in when it does: switching outright shows
  // as pools of light popping while you move. Call every frame; returns true while anything is still fading.
  update(camPos, camRoom, dt, own = camRoom) {
    if (!this.on) return false;
    if (!this.at || this.at.distanceToSquared(camPos) >= .25 || this.room !== camRoom || this.own !== own) { this.at = camPos.clone(); this.room = camRoom; this.own = own; this.assign(camPos, camRoom, own); }
    let busy = false; const k = Math.min(1, dt / .35);
    for (const L of [...this.points, ...this.spots]) {
      const u = L.userData, goal = u.next ? 0 : u.e ? 1 : 0;
      if (u.f !== goal) { u.f = goal > u.f ? Math.min(goal, u.f + k) : Math.max(goal, u.f - k); busy = true; }
      if (u.next && u.f === 0) { u.e = u.next === NONE ? null : u.next; u.next = null; this.aim(L); busy = true; }
      L.intensity = u.e ? candela(u.e) * PHOTO * u.f : 0;
    }
    const b = this.bounce, d = this.bounceGoal - b.intensity;
    // eased, and settled within 1%: easing on to 1e-4 kept every frame drawing for 2.5 s after each change of room
    if (Math.abs(d) > Math.max(1e-4, this.bounceGoal * .01)) { b.intensity += d * Math.min(1, dt * 3); busy = true; } else b.intensity = this.bounceGoal;
    return busy;
  }
  aim(L) {
    const e = L.userData.e; if (!e) return;
    L.position.set(e.x, e.y, e.z); lightColor(e.k, this.white, L.color); L.distance = e.reach ?? Math.min(12, 2.5 + Math.sqrt(e.lm) * .2);   // reach: lights cast no shadows, so a short one keeps a room's light out of the next
    if (L.isSpotLight) { L.angle = e.angle / 2; L.target.position.set(e.x + (e.aim ? e.aim[0] : 0), e.y - 1, e.z + (e.aim ? e.aim[1] : 0)); L.target.updateMatrixWorld(); }
  }
  // In a room (own: where you stand, camRoom: where you look), only its lamps and those of the room you look into
  // light: lights cast no shadows, so another room's lamp would shine through the wall. Theirs still glow.
  assign(camPos, camRoom, own = camRoom) {
    const score = e => candela(e) / (1 + (e.x - camPos.x) ** 2 + (e.y - camPos.y) ** 2 + (e.z - camPos.z) ** 2) * (camRoom && e.room !== camRoom ? .25 : 1);
    const live = this.emitters.filter(e => e.on !== false && e.lm > 0 && (!camRoom || e.room === camRoom || e.room === own)).map(e => [e, score(e)]).sort((a, b) => b[1] - a[1]);
    for (const [pool, kind] of [[this.points, 'point'], [this.spots, 'spot']]) {
      const list = live.filter(([e]) => e.kind === kind), byId = new Map(list.map(([e, s]) => [e.id, [e, s]]));
      const cut = list.length >= pool.length ? list[pool.length - 1][1] * .6 : 0, kept = new Set(), free = [];
      for (const L of pool) {
        const u = L.userData; u.f ??= 0;
        const cur = u.e && byId.get(u.e.id);
        if (cur && cur[1] >= cut) { u.e = cur[0]; u.next = null; kept.add(u.e.id); this.aim(L); } else free.push(L);
      }
      const want = list.map(([e]) => e).filter(e => !kept.has(e.id)).slice(0, pool.length - kept.size);
      // a dark light takes its new lamp at once and fades in; a lit one fades out first (to nothing, if none is wanted)
      free.forEach((L, i) => { const u = L.userData, e = want[i] || null; if (!u.e || u.f === 0) { u.e = e; u.next = null; this.aim(L); } else u.next = e || NONE; });
    }
    // bounce: in a room, its own lamps over its own surfaces; seen from outside, the whole flat
    // the room you stand in and the one you look into together, so looking through a door doesn't dim where you stand
    const inRoom = live.map(a => a[0]).filter(e => !camRoom || e.room === camRoom || e.room === own), lm = inRoom.reduce((a, e) => a + e.lm, 0);
    const area = camRoom ? (this.surface[camRoom] || 60) + (own && own !== camRoom ? this.surface[own] || 0 : 0) : Object.values(this.surface).reduce((a, b) => a + b, 0) || 60;
    const kk = lm ? inRoom.reduce((a, e) => a + e.k * e.lm, 0) / lm : 2700;
    this.bounceGoal = lm * RHO / (area * (1 - RHO)) * PHOTO;
    lightColor(kk, this.white, this.bounce.color); this.bounce.groundColor.copy(this.bounce.color).multiplyScalar(.55);
  }
}
