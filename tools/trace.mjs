// Turns the sales drawing into wall polygons. The drawing's walls are solid black, so the walls are its dark pixels with
// thin strokes (text, furniture, door swings, window lines) taken away. Openings and rooms come from plans/h2-402.js.
// Output: plans/h2-402.geo.json, in drawing metres (u right, v down, from the image's top-left corner), and
// shots/trace.png, the drawing with what was found drawn over it.
//   node tools/trace.mjs
import { chromium } from 'playwright-core';
import fs from 'fs';
import { PX, REGION, EXCLUDE, ZONES, OPENINGS, ROOMS, BARRIERS, WALLS, EDITS, H } from '../plans/h2-402.js';

const root = new URL('../', import.meta.url), img = 'data:image/jpeg;base64,' + fs.readFileSync(new URL('refs/h2-402-plan.jpg', root)).toString('base64');
const b = await chromium.launch({ channel: 'msedge', headless: true }), page = await b.newPage();
const { W, Hh, data } = await page.evaluate(async img => {
  const im = new Image(); im.src = img; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data, m = new Uint8Array(c.width * c.height);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4] < 90 && d[i * 4 + 1] < 90 && d[i * 4 + 2] < 90 ? 1 : 0;
  let s = ''; for (let i = 0; i < m.length; i += 8192) s += String.fromCharCode(...m.subarray(i, i + 8192)); return { W: c.width, Hh: c.height, data: btoa(s) };
}, img);
let M = Uint8Array.from(Buffer.from(data, 'base64'));
const at = (u, v) => { const x = Math.floor(u * PX), y = Math.floor(v * PX); return x >= 0 && y >= 0 && x < W && y < Hh ? M[y * W + x] : 0; };
const inPoly = ([x, z], P) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, c] = P[i], [d, e] = P[j]; if ((c > z) !== (e > z) && x < (d - a) * (z - c) / (e - c) + a) s = !s; } return s; };

/* clean: only inside the drawing's plan region, then an opening that removes strokes thinner than 5 px (6.5 cm) */
for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const p = [(x + .5) / PX, (y + .5) / PX]; if (!inPoly(p, REGION) || EXCLUDE.some(E => inPoly(p, E))) M[y * W + x] = 0; }
const morph = (src, r, erode) => { const t = new Uint8Array(src.length), o = new Uint8Array(src.length);
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { let v = erode ? 1 : 0; for (let k = -r; k <= r; k++) { const xx = x + k, s = xx < 0 || xx >= W ? 0 : src[y * W + xx]; if (erode ? !s : s) { v = erode ? 0 : 1; break; } } t[y * W + x] = v; }
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { let v = erode ? 1 : 0; for (let k = -r; k <= r; k++) { const yy = y + k, s = yy < 0 || yy >= Hh ? 0 : t[yy * W + x]; if (erode ? !s : s) { v = erode ? 0 : 1; break; } } o[y * W + x] = v; }
  return o; };
M = morph(morph(M, 2, true), 2, false);
// drop small leftovers (bits of bold text)
{ const seen = new Uint8Array(M.length); for (let i = 0; i < M.length; i++) { if (!M[i] || seen[i]) continue; const st = [i], comp = []; seen[i] = 1;
    while (st.length) { const k = st.pop(); comp.push(k); const x = k % W, y = (k - x) / W; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= Hh) continue; const q = yy * W + xx; if (M[q] && !seen[q]) { seen[q] = 1; st.push(q); } } }
    if (comp.length < 600) for (const k of comp) M[k] = 0; } }

for (const P of WALLS) for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (inPoly([(x + .5) / PX, (y + .5) / PX], P)) M[y * W + x] = 1;
for (const [v, x0, z0, x1, z1] of EDITS) for (let y = Math.round(z0 * PX); y < Math.round(z1 * PX); y++) for (let x = Math.round(x0 * PX); x < Math.round(x1 * PX); x++) M[y * W + x] = v;

/* openings: find the wall's centre line and thickness just beside each jamb, and the jambs along it */
const ops = OPENINGS.map(o => {
  const [a, c] = [o.a, o.b], L = Math.hypot(c[0] - a[0], c[1] - a[1]), d = [(c[0] - a[0]) / L, (c[1] - a[1]) / L], n = [-d[1], d[0]], m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
  // across the wall at a point: the black run through (or nearest to) the line
  const across = p => { const s = []; for (let t = -.45; t <= .45; t += .005) s.push([t, at(p[0] + n[0] * t, p[1] + n[1] * t)]); let best = null, cur = null;
    for (const [t, v] of s) { if (v && !cur) cur = [t, t]; if (v) cur[1] = t; if ((!v || t >= .45) && cur) { if (!best || Math.abs((cur[0] + cur[1]) / 2) < Math.abs((best[0] + best[1]) / 2)) best = cur; cur = null; } }
    return best; };
  // jambs: walk from the middle along the line until the wall starts
  const walk = sgn => { for (let t = 0; t < L; t += .005) { const p = [m[0] + d[0] * t * sgn, m[1] + d[1] * t * sgn]; let hit = 0; for (let k = -.04; k <= .04; k += .01) hit |= at(p[0] + n[0] * k, p[1] + n[1] * k); if (hit) return t; } return L / 2; };
  const t0 = walk(-1), t1 = walk(1), j0 = [m[0] - d[0] * t0, m[1] - d[1] * t0], j1 = [m[0] + d[0] * t1, m[1] + d[1] * t1];
  const r0 = across([j0[0] - d[0] * .06, j0[1] - d[1] * .06]), r1 = across([j1[0] + d[0] * .06, j1[1] + d[1] * .06]);
  const rr = [r0, r1].filter(Boolean).sort((p, q) => (p[1] - p[0]) - (q[1] - q[0])), lo = o.t ? rr[0][0] : Math.min(...rr.map(r => r[0])), hi = o.t ? rr[0][1] : Math.max(...rr.map(r => r[1])), off = (lo + hi) / 2, th = o.t || hi - lo;
  const P = (p, k) => [p[0] + n[0] * k, p[1] + n[1] * k];
  const A = P(j0, off), B = P(j1, off), quad = [P(A, -th / 2), P(B, -th / 2), P(B, th / 2), P(A, th / 2)];
  return { ...o, a: A, b: B, t: +th.toFixed(3), w: +Math.hypot(B[0] - A[0], B[1] - A[1]).toFixed(3), quad };
});

/* layers: each a mask with a height interval, polygonised */
const fill = (mask, P, v = 1) => { const xs = P.map(p => p[0] * PX), ys = P.map(p => p[1] * PX);
  for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(Hh - 1, Math.ceil(Math.max(...ys))); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs))); x <= Math.min(W - 1, Math.ceil(Math.max(...xs))); x++) if (inPoly([(x + .5) / PX, (y + .5) / PX], P)) mask[y * W + x] = v; };
const wallsAll = M.slice(); for (const o of ops) fill(wallsAll, o.quad, 0);
const layers = [];
for (const z of ZONES) {   // zones: parts of the mask with their own height (parapets round the terrace, ...)
  const m = new Uint8Array(M.length); for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (wallsAll[k] && inPoly([(x + .5) / PX, (y + .5) / PX], z.poly)) { m[k] = 1; wallsAll[k] = 0; } }
  layers.push({ id: z.id, y0: z.y0 ?? 0, y1: z.y1, mask: m }); if (z.glass) layers.push({ id: z.id + ':glass', y0: z.y1, y1: z.glass, mask: m, glass: true }); }
layers.unshift({ id: 'walls', y0: 0, y1: H, mask: wallsAll });
for (const o of ops) {
  if (o.sill > 0) { const m = new Uint8Array(M.length); fill(m, o.quad); layers.push({ id: o.id + ':sill', y0: 0, y1: o.sill, mask: m }); }
  if (o.head < (o.top ?? H)) { const m = new Uint8Array(M.length); fill(m, o.quad); layers.push({ id: o.id + ':head', y0: o.head, y1: o.top ?? H, mask: m }); } }

// pixel-edge contours, filled on the left, joined into loops, then Douglas-Peucker
function contours(m) {
  const next = new Map(), key = (x, y) => y * (W + 1) + x, E = [];
  const f = (x, y) => x >= 0 && y >= 0 && x < W && y < Hh && m[y * W + x];
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { if (!f(x, y)) continue;
    if (!f(x, y - 1)) E.push([x + 1, y, x, y]); if (!f(x, y + 1)) E.push([x, y + 1, x + 1, y + 1]);
    if (!f(x - 1, y)) E.push([x, y, x, y + 1]); if (!f(x + 1, y)) E.push([x + 1, y + 1, x + 1, y]); }
  for (const e of E) { const k = key(e[0], e[1]); if (!next.has(k)) next.set(k, []); next.get(k).push(e); }
  const used = new Set(), loops = [];
  for (const e0 of E) { if (used.has(e0)) continue; const loop = []; let e = e0;
    while (e && !used.has(e)) { used.add(e); loop.push([e[0], e[1]]); const cand = (next.get(key(e[2], e[3])) || []).filter(q => !used.has(q)); e = cand.length > 1 ? cand.find(q => (q[2] - q[0]) * (e[3] - e[1]) - (q[3] - q[1]) * (e[2] - e[0]) > 0) || cand[0] : cand[0]; }
    if (loop.length > 3) loops.push(loop); }
  return loops.map(l => dp(l, 1.3)).filter(l => l.length > 2).map(l => l.map(([x, y]) => [+(x / PX).toFixed(4), +(y / PX).toFixed(4)]));
}
function dp(pts, eps) { // closed loop: split at the two farthest points
  const far = (P, a, b) => { let best = -1, bi = -1; const [ax, ay] = P[a], [bx, by] = P[b], L = Math.hypot(bx - ax, by - ay) || 1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((bx - ax) * (ay - P[i][1]) - (ax - P[i][0]) * (by - ay)) / L; if (d > best) { best = d; bi = i; } } return [best, bi]; };
  const rec = (P, a, b, out) => { const [d, i] = far(P, a, b); if (d > eps) { rec(P, a, i, out); rec(P, i, b, out); } else out.push(P[a]); };
  let i2 = 0, best = 0; for (let i = 0; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]); if (d > best) { best = d; i2 = i; } }
  const P = pts.concat([pts[0]]), out = []; rec(P, 0, i2, out); rec(P, i2, P.length - 1, out); return out; }
const area2 = P => { let a = 0; for (let i = 0; i < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length]; a += x0 * y1 - x1 * y0; } return a / 2; };
// outer loops and their holes, for extrusion
function shapes(loops) { const outer = loops.filter(l => area2(l) < 0), holes = loops.filter(l => area2(l) > 0);   // image y runs down: outer loops come out negative
  const S = outer.map(o => ({ o, h: [] })); for (const h of holes) { const own = S.filter(s => inPoly(h[0], s.o)).sort((p, q) => Math.abs(area2(p.o)) - Math.abs(area2(q.o)))[0]; if (own) own.h.push(h); }
  return S.filter(s => Math.abs(area2(s.o)) > .004); }

const out = { px: PX, H, layers: layers.map(l => ({ id: l.id, y0: l.y0, y1: l.y1, glass: !!l.glass, shapes: shapes(contours(l.mask)) })), openings: ops.map(({ quad, ...o }) => o), rooms: [] };

/* rooms: flood fill of the open floor, openings and barriers closed */
const bar = M.slice(); for (const o of ops) fill(bar, o.quad, 1);
for (const B of BARRIERS) { const [a, c] = B, L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = [-(c[1] - a[1]) / L * .02, (c[0] - a[0]) / L * .02]; fill(bar, [[a[0] - n[0], a[1] - n[1]], [c[0] - n[0], c[1] - n[1]], [c[0] + n[0], c[1] + n[1]], [a[0] + n[0], a[1] + n[1]]]); }
const roomMasks = [];
for (const r of ROOMS) { const m = new Uint8Array(M.length), st = [Math.floor(r.seed[1] * PX) * W + Math.floor(r.seed[0] * PX)]; let n = 0;
  while (st.length) { const k = st.pop(); if (m[k] || bar[k]) continue; m[k] = 1; n++; const x = k % W, y = (k - x) / W; if (x < 1 || y < 1 || x >= W - 1 || y >= Hh - 1) { n = -1e9; break; } st.push(k + 1, k - 1, k + W, k - W); }
  const poly = n > 0 ? contours(m).sort((p, q) => Math.abs(area2(q)) - Math.abs(area2(p)))[0] : null, A = n / PX / PX;
  roomMasks.push(m); out.rooms.push({ ...r, poly, area: +A.toFixed(2) }); }
{ const all = M.slice(); for (const o of ops) fill(all, o.quad, 1); for (const m of roomMasks) for (let i = 0; i < m.length; i++) if (m[i]) all[i] = 1;
  out.foot = contours(all).sort((p, q) => Math.abs(area2(q)) - Math.abs(area2(p)))[0];
  // the roof: the storey's full-height walls and its indoor rooms (not the terrace, the parapet or the shed)
  const roof = layers[0].mask.slice(); for (const o of ops) fill(roof, o.quad, 1); ROOMS.forEach((r, i) => { if (r.kind !== 'out' && r.id !== 'shed') { const m = roomMasks[i]; for (let k = 0; k < m.length; k++) if (m[k]) roof[k] = 1; } });
  for (const z of ZONES) for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (inPoly([(x + .5) / PX, (y + .5) / PX], z.poly)) roof[y * W + x] = 0;
  out.roof = contours(roof).filter(l => area2(l) < 0).sort((p, q) => area2(p) - area2(q))[0]; }
fs.writeFileSync(new URL('plans/h2-402.geo.json', root), JSON.stringify(out));

/* the check picture: walls red, sills/heads blue, openings green, rooms tinted with measured vs listed area */
const png = await page.evaluate(async ({ img, out }) => {
  const im = new Image(); im.src = img; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const S = out.px, path = P => { g.beginPath(); P.forEach(([u, v], i) => i ? g.lineTo(u * S, v * S) : g.moveTo(u * S, v * S)); g.closePath(); };
  const cols = ['hsla(200,80%,50%,.18)', 'hsla(40,90%,50%,.2)', 'hsla(120,70%,45%,.18)', 'hsla(300,70%,50%,.16)', 'hsla(0,80%,55%,.14)'];
  out.rooms.forEach((r, i) => { if (!r.poly) return; g.fillStyle = cols[i % cols.length]; path(r.poly); g.fill(); });
  for (const l of out.layers) for (const s of l.shapes) { g.lineWidth = 2; g.strokeStyle = l.id === 'walls' ? 'rgba(255,0,0,.9)' : l.id.includes(':') ? 'rgba(0,90,255,.9)' : 'rgba(255,140,0,.9)'; for (const P of [s.o, ...s.h]) { path(P); g.stroke(); } }
  for (const o of out.openings) { g.strokeStyle = o.kind === 'door' ? 'lime' : o.kind === 'win' ? 'cyan' : 'magenta'; g.lineWidth = 4; g.beginPath(); g.moveTo(o.a[0] * S, o.a[1] * S); g.lineTo(o.b[0] * S, o.b[1] * S); g.stroke();
    g.fillStyle = '#003'; g.font = 'bold 15px sans-serif'; g.fillText(o.id + ' ' + o.w.toFixed(2) + '/' + o.t.toFixed(2), (o.a[0] + o.b[0]) / 2 * S + 6, (o.a[1] + o.b[1]) / 2 * S - 6); }
  g.font = 'bold 18px sans-serif'; for (const r of out.rooms) { g.fillStyle = r.poly && Math.abs(r.area - r.listed) / r.listed < .05 ? '#060' : '#c00'; g.fillText(`${r.id} ${r.area} / ${r.listed}`, r.seed[0] * S - 40, r.seed[1] * S + 40); }
  return c.toDataURL('image/png').split(',')[1]; }, { img, out });
fs.writeFileSync(new URL('shots/trace.png', root), Buffer.from(png, 'base64'));
console.log(JSON.stringify({ layers: out.layers.length, foot: Math.abs(area2(out.foot)).toFixed(1), roof: Math.abs(area2(out.roof)).toFixed(1), rooms: out.rooms.map(r => [r.id, r.area, r.listed, r.poly ? r.poly.length : null]), openings: out.openings.map(o => [o.id, o.w, o.t]) }));
await b.close();
