// A guided, cinematic walk through the flat that ends with the camera rising over the terrace into the sunset.
// Keyframes give the eye's position and the way it looks; both run on a Hermite spline whose tangents are scaled by
// the time between keys, so the speed changes smoothly through every key and eases in and out at the ends.

const K = (t, x, z, h, lx, ly, lz) => ({ t, p: [x, z, h], l: [lx, ly, lz] });
// One continuous glide: [x, z, eye height] and a point it looks toward, in the model's metres (x right, z down the drawing).
// In the bedrooms the eye looks into the open room, never at the wall beside it, and turns where there is room to.
const KEYS = [
  K(0, 6.85, 4.55, 1.62, 6.85, 1.35, 8),          // outside the front door
  K(3.5, 6.85, 5.35, 1.62, 6.85, 1.45, 9),        // the door swings open
  K(7, 6.85, 6.9, 1.62, 6.9, 1.4, 10.5),          // down the hall
  K(8.6, 7.15, 7.5, 1.62, 7.1, 1.35, 11),         // keeping out of the way of the bathroom's door
  K(10.6, 7.4, 8.1, 1.6, 4.6, 1.1, 7.95),         // a glance into the bathroom, as its door swings open
  K(13, 7.1, 8.8, 1.62, 7.45, 1.3, 12.0),          // on down the hall
  K(16, 6.95, 9.95, 1.62, 3.0, 1.2, 10.3),        // round into the corridor
  K(19, 5.6, 10.0, 1.62, 2.0, 1.1, 11.0),
  K(22, 4.7, 10.3, 1.62, 2.4, .9, 12.8),          // into the main bedroom
  K(25.5, 4.1, 11.1, 1.62, 2.6, .8, 13.4),        // the bed and the window
  K(29, 3.9, 11.5, 1.62, 1.0, 1.1, 11.3),         // turning slowly round the room
  K(32, 3.45, 10.75, 1.6, 3.0, 1.05, 8.0),        // to its en-suite
  K(35, 3.5, 11.05, 1.62, 3.1, 1.05, 8.0),
  K(37, 4.1, 10.55, 1.62, 6.9, 1.35, 8.9),       // and round, out of the door
  K(39, 5.05, 9.97, 1.62, 7.5, 1.3, 10.0),
  K(41, 5.7, 9.7, 1.62, 5.95, 1.0, 13.5),       // bedroom 2
  K(44, 5.9, 11.4, 1.6, 6.6, .9, 13.9),
  K(47, 6.05, 11.9, 1.6, 6.5, 1.1, 14.6),       // the bed under the window
  K(50.5, 5.75, 9.75, 1.6, 6.3, 1.0, 13.8),         // backing out, still looking in
  K(54, 6.3, 9.6, 1.62, 9.6, 1.2, 9.6),         // round to the living room
  K(57, 7.25, 9.3, 1.62, 9.6, 1.3, 10.6),       // through to the living room
  K(61, 8.7, 9.55, 1.62, 10.9, 1.15, 11.7),
  K(65.5, 9.7, 10.15, 1.58, 9.0, .85, 12.7),        // the sofa
  K(70.5, 10.9, 10.3, 1.6, 11.8, 1.0, 7.4),         // round to the kitchen
  K(75, 12.5, 9.75, 1.6, 10.6, 1.15, 6.8),      // the kitchen
  K(79.5, 12.95, 9.0, 1.6, 14.3, .8, 7.9),          // the dining table
  K(84, 13.05, 6.6, 1.62, 14.8, 1.4, 4.7),      // past it, to the library door
  K(88, 14.8, 5.75, 1.62, 13.7, 1.25, 3.4),     // into the library
  K(91, 14.85, 5.85, 1.62, 14.2, 1.2, 3.0),
  K(95, 14.6, 7.0, 1.62, 17.5, 1.3, 9.0),       // turn to the light from the terrace
  K(99.5, 15.4, 8.55, 1.62, 19.5, 1.2, 9.2),        // through the sliding door
  K(104.5, 17.3, 8.75, 1.58, 22, 1.1, 10.2),         // out on the terrace
  K(110.5, 19.0, 9.1, 1.58, 24, 1.0, 11.5),          // the view
  K(117.5, 19.8, 9.5, 3.8, 30, 2.2, 14.5),           // rise at the terrace's edge, clear of the pergola, still on the fjord
  K(127.5, 15.5, 4.5, 8.0, 42, 1.0, 20),            // drift back and up over the flat's roof
  K(137.5, 10.0, -2.0, 11.0, 41, 0, 22),           // the flat, the terrace and the fjord in the last light
];
// each key's view as an angle: turning by angle pans round smoothly, where gliding the looked-at point from one side of
// the eye to the other swung it to face the nearest wall on the way
{ let prev = null; for (const k of KEYS) { const dx = k.l[0] - k.p[0], dy = k.l[1] - k.p[2], dz = k.l[2] - k.p[1];
  let yaw = Math.atan2(-dx, -dz); if (prev !== null) yaw = prev + Math.atan2(Math.sin(yaw - prev), Math.cos(yaw - prev)); prev = yaw;
  k.v = [...k.p, yaw, Math.atan2(dy, Math.hypot(dx, dz))]; } }
const END = KEYS[KEYS.length - 1].t;
// the hour: a late afternoon inside, the sun going down once you are out on the terrace
const MONTH = 7, HOURS = [[0, 19.4], [98.5, 20.1], [END, 21.3]];   // August: the sky over the fjord turns pink about 21:20

function hermite(keys, get, t, n) {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], dt = b.t - a.t, u = Math.min(1, Math.max(0, (t - a.t) / dt));
  const tan = j => { const k = keys[j], p = keys[Math.max(0, j - 1)], q = keys[Math.min(keys.length - 1, j + 1)]; if (j === 0 || j === keys.length - 1) return get(k).map(() => 0); return get(q).map((v, c) => (v - get(p)[c]) / (q.t - p.t)); };
  const ma = tan(i), mb = tan(i + 1), u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  return Array.from({ length: n }, (_, c) => h00 * get(a)[c] + h10 * dt * ma[c] + h01 * get(b)[c] + h11 * dt * mb[c]);
}
const lerpHour = t => { let i = 0; while (i < HOURS.length - 2 && t > HOURS[i + 1][0]) i++; const [t0, h0] = HOURS[i], [t1, h1] = HOURS[i + 1], u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0))); return h0 + (h1 - h0) * u * u * (3 - 2 * u); };

// place(x, z, h, yaw, pitch): put the eye there; setTime(month, hour); openDoor(); onStop(ended)
export function createTour({ place, setTime, openDoor, onStop }) {
  let t = 0, active = false, held = false, doorDone = false, lastHour = -1;
  function pose(at) {
    const [x, z, h, yaw, pitch] = hermite(KEYS, k => k.v, at, 5);
    place(x, z, h, yaw, pitch);
    const hr = Math.round(lerpHour(at) * 60) / 60; if (hr !== lastHour) { lastHour = hr; setTime(MONTH, hr); }   // a minute at a time: each change re-renders the sky
    if (!doorDone && at > 1.2) { doorDone = true; openDoor(); }
  }
  return {
    get active() { return active; }, get t() { return t; }, END,
    start() { t = 0; doorDone = false; lastHour = -1; active = true; held = false; pose(0); },
    hold(on) { held = on; },   // the opening from black: posed at the start, not moving yet
    step(dt) { if (!active || held) return; t = Math.min(END, t + dt); pose(t); if (t >= END) { active = false; onStop(true); } },
    stop() { if (!active) return; active = false; onStop(false); },
    at(s) { t = s; doorDone = s > 1.2; if (doorDone) openDoor(); pose(s); active = false; },   // for tools: jump to a moment and hold it
  };
}
