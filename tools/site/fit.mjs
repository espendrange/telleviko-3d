// Places H2-402 on the site. The flat is only part of floor 4, so its own outline cannot be fitted to the building's:
// the sales drawing's 1:500 inset of the whole floor (the flat in pink) is the link.
//  1. the traced flat (plans/h2-402.geo.json), scaled 1:5, slid over the inset's pink: where the flat sits on the floor
//  2. the inset's floor outline fitted onto H2's planned outline in Kartverket's FKB (cache/fkb_wide.png): rotation and offset
// Prints NORTH and O for build.cjs and the plan, and writes the rest of floor 4 (the floor minus the flat) as REST
// polygons in drawing metres. Picture: shots/fit.png.   node tools/site/fit.mjs
import { chromium } from 'playwright-core';
import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { decode } = require('./pngdec.cjs'), { grayPng } = require('./lib.cjs'), { contours, area2 } = require('./contour.cjs');
const C = require('./cache/centre.json');
const root = new URL('../../', import.meta.url), geo = JSON.parse(fs.readFileSync(new URL('plans/h2-402.geo.json', root))), { LANDING } = await import('../../plans/h2-402.js');
const PX = 1600 / 29.7, INSET = [13.0, 15.0, 19.9, 18.8];   // the inset's box on the drawing, drawing metres
const inPoly = ([x, z], P) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, c] = P[i], [d, e] = P[j]; if ((c > z) !== (e > z) && x < (d - a) * (z - c) / (e - c) + a) s = !s; } return s; };

/* the inset's pixels: dark (walls) and pink (the flat) */
const b = await chromium.launch({ channel: 'msedge', headless: true }), page = await b.newPage();
const img = 'data:image/jpeg;base64,' + fs.readFileSync(new URL('refs/h2-402-plan.jpg', root)).toString('base64');
const x0 = Math.floor(INSET[0] * PX), y0 = Math.floor(INSET[1] * PX), W = Math.ceil((INSET[2] - INSET[0]) * PX), H = Math.ceil((INSET[3] - INSET[1]) * PX);
const rgb = Uint8Array.from(await page.evaluate(async ({ img, x0, y0, W, H }) => { const im = new Image(); im.src = img; await im.decode();
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.drawImage(im, -x0, -y0); return Array.from(g.getImageData(0, 0, W, H).data); }, { img, x0, y0, W, H }));
await b.close();
const dark = new Uint8Array(W * H), pink = new Uint8Array(W * H);
for (let i = 0; i < W * H; i++) { const r = rgb[i * 4], g = rgb[i * 4 + 1], bl = rgb[i * 4 + 2]; dark[i] = r < 110 && g < 110 && bl < 110 ? 1 : 0; pink[i] = r > 200 && r - g > 20 && bl - g > -5 && g > 150 ? 1 : 0; }
const toM = i => [(x0 + i % W + .5) / PX, (y0 + Math.floor(i / W) + .5) / PX];   // pixel -> drawing metres (inset's own)
// the floor: everything not reached from the box's edge without crossing a (slightly thickened) wall
const thick = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) if (dark[i]) { const x = i % W, y = (i - x) / W; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H) thick[yy * W + xx] = 1; } }
const out = new Uint8Array(W * H), st = []; for (let x = 0; x < W; x++) st.push(x, (H - 1) * W + x); for (let y = 0; y < H; y++) st.push(y * W, y * W + W - 1);
while (st.length) { const k = st.pop(); if (out[k] || thick[k]) continue; out[k] = 1; const x = k % W; if (x > 0) st.push(k - 1); if (x < W - 1) st.push(k + 1); if (k >= W) st.push(k - W); if (k < W * (H - 1)) st.push(k + W); }
const floor = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) floor[i] = out[i] ? 0 : 1;

/* 1. the flat on the inset: indoor rooms (pink) at 1:5, offset only */
const indoor = geo.rooms.filter(r => r.poly && r.kind !== 'out' && r.id !== 'shed');
const pts = []; for (let u = 0; u < 24; u += .2) for (let v = 0; v < 12; v += .2) if (indoor.some(r => inPoly([u, v], r.poly))) pts.push([u, v]);
const pinkAt = (a, c) => { const x = Math.floor(a * PX) - x0, y = Math.floor(c * PX) - y0; return x >= 0 && y >= 0 && x < W && y < H && pink[y * W + x]; };
let best = { s: -1 };
for (let tu = 14.5; tu < 16; tu += .01) for (let tv = 14.5; tv < 16; tv += .01) { let s = 0; for (const [u, v] of pts) s += pinkAt(tu + u / 5, tv + v / 5) ? 1 : -1; if (s > best.s) best = { s, tu, tv }; }
const T = [best.tu, best.tv]; console.log('flat on the inset', T.map(v => v.toFixed(3)), 'pink hit', (best.s / pts.length).toFixed(3));
const toFlat = ([a, c]) => [(a - T[0]) * 5, (c - T[1]) * 5];   // inset metres -> the flat's drawing metres (true size)

/* 2. the floor onto H2's outline in FKB (8 px a metre round the site) */
const fk = JSON.parse(fs.readFileSync(new URL('cache/fkb_wide.json', import.meta.url))), fim = decode(fs.readFileSync(new URL('cache/fkb_wide.png', import.meta.url)));
const FW = fk.W, FH = fk.H, fp = new Uint8Array(FW * FH); for (let i = 0; i < FW * FH; i++) { const r = fim.rgb[i * 3], g = fim.rgb[i * 3 + 1], bl = fim.rgb[i * 3 + 2]; fp[i] = r > 200 && r - g > 25 && r - bl > 25 ? 1 : 0; }
const pxOf = (e, n) => [Math.round((e + C.E - fk.x0) * fk.S), Math.round((fk.y1 - (n + C.N)) * fk.S)];
{ const keep = new Uint8Array(FW * FH), [sx, sy] = pxOf(-29, 32), s2 = [sy * FW + sx]; let n = 0;   // H2's outline: the pink round its centroid
  if (!fp[s2[0]]) throw new Error('no FKB outline at H2');
  while (s2.length) { const k = s2.pop(); if (keep[k] || !fp[k]) continue; keep[k] = 1; n++; const x = k % FW; if (x > 0) s2.push(k - 1); if (x < FW - 1) s2.push(k + 1); if (k >= FW) s2.push(k - FW); if (k < FW * (FH - 1)) s2.push(k + FW); }
  fp.set(keep); console.log('FKB H2 outline', (n / fk.S / fk.S).toFixed(0), 'm²'); }
let fpts = []; for (let i = 0; i < W * H; i += 1) if (floor[i]) fpts.push(toFlat(toM(i)));
console.log('floor 4 from the inset', (fpts.length / PX / PX * 25).toFixed(0), 'm²');
const fc = [fpts.reduce((a, p) => a + p[0], 0) / fpts.length, fpts.reduce((a, p) => a + p[1], 0) / fpts.length];
let pe = 0, pn = 0, np = 0; for (let i = 0; i < FW * FH; i++) if (fp[i]) { pe += (i % FW) / fk.S + fk.x0 - C.E; pn += fk.y1 - Math.floor(i / FW) / fk.S - C.N; np++; } pe /= np; pn /= np;
const axes = t => { const r = t * Math.PI / 180; return [[Math.sin(r + Math.PI / 2), Math.cos(r + Math.PI / 2)], [-Math.sin(r), -Math.cos(r)]]; };
const score = (P, t, ce, cn) => { const [ux, vz] = axes(t); let hit = 0;
  for (const [u, v] of P) { const du = u - fc[0], dv = v - fc[1], [x, y] = pxOf(ce + du * ux[0] + dv * vz[0], cn + du * ux[1] + dv * vz[1]); if (x >= 0 && y >= 0 && x < FW && y < FH && fp[y * FW + x]) hit++; }
  return (2 * hit - P.length) / P.length; };
let fb = { s: -2 }; const coarse = fpts.filter((p, i) => i % 9 === 0);
for (let t = 0; t < 360; t++) for (let j = -16; j <= 16; j++) for (let k = -16; k <= 16; k++) { const s = score(coarse, t, pe + j * .5, pn + k * .5); if (s > fb.s) fb = { s, t, ce: pe + j * .5, cn: pn + k * .5 }; }
for (const [dt, dd, n] of [[.5, .25, 3], [.1, .1, 3], [.02, .04, 3]]) { const b0 = { ...fb }; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) { const t = b0.t + i * dt, ce = b0.ce + j * dd, cn = b0.cn + k * dd, s = score(coarse, t, ce, cn); if (s > fb.s) fb = { s, t, ce, cn }; } }
const [ux, vz] = axes(fb.t), O = [fb.ce - fc[0] * ux[0] - fc[1] * vz[0], fb.cn - fc[0] * ux[1] - fc[1] * vz[1]];
console.log(JSON.stringify({ score: +fb.s.toFixed(3), north: +fb.t.toFixed(2), O: O.map(v => +v.toFixed(2)) }));

/* the rest of floor 4: the floor minus the flat (its walls and terrace included), as drawing-metre polygons */
const flatM = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) if (floor[i]) { const p = toFlat(toM(i)); if (inPoly(p, geo.foot)) flatM[i] = 1; }
// a square erosion or dilation of radius r
const morph = (m, r, erode) => { const o = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = erode ? 1 : 0;
  for (let d = -r; d <= r && (erode ? v : !v); d++) for (let e = -r; e <= r; e++) { const xx = x + e, yy = y + d, s = xx >= 0 && yy >= 0 && xx < W && yy < H ? m[yy * W + xx] : 0; if (erode ? !s : s) { v = erode ? 0 : 1; break; } }
  o[y * W + x] = v; } return o; };
// what is left round the flat's own outline is a ring of wall thickness and fit error: opened away
let rest = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) rest[i] = floor[i] && !flatM[i] ? 1 : 0;
for (let i = 0; i < W * H; i++) if (rest[i] && inPoly(toFlat(toM(i)), LANDING)) rest[i] = 0;   // the corridor outside the front door
rest = morph(morph(rest, 3, true), 3, false);
// the opening also cut wedges between the rest and the flat's box, which showed as gaps in the roof: give back what lies
// within 1.2 m of the box (not round the terrace, where it would stand as a wall)
{ const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const R = geo.roof, T = geo.rooms.find(r => r.kind === 'out').poly, dist = (p, Q) => { let m = 1e9; for (let i = 0; i < Q.length; i++) m = Math.min(m, segD(p, Q[i], Q[(i + 1) % Q.length])); return m; };
  const near = p => dist(p, R) < 1.2 && dist(p, T) > 1.5 && !inPoly(p, T);
  for (let i = 0; i < W * H; i++) if (!rest[i] && floor[i] && !flatM[i]) { const p = toFlat(toM(i)); if (!inPoly(p, LANDING) && !inPoly(p, geo.foot) && near(p)) rest[i] = 1; } }
// the fill must not leave a sliver standing along the terrace's parapet
rest = morph(morph(rest, 2, true), 2, false);
const REST = contours(rest, W, H, 1.0).filter(l => area2(l) < 0 && -area2(l) / PX / PX * 25 > 3).map(l => l.map(([x, y]) => toFlat([(x0 + x) / PX, (y0 + y) / PX]).map(v => +v.toFixed(2))));
console.log('REST', REST.length, 'polygons', REST.map(P => (-area2(P)).toFixed(0) + ' m²').join(', '));
fs.writeFileSync(new URL('plans/h2-402.rest.json', root), JSON.stringify(REST));
// picture: FKB pink grey, the fitted floor dark, the flat black
{ const S = fk.S, g = Buffer.alloc(FW * FH); for (let i = 0; i < FW * FH; i++) g[i] = fp[i] ? 200 : 255;
  for (let i = 0; i < W * H; i++) if (floor[i]) { const [u, v] = toFlat(toM(i)); const [x, y] = pxOf(O[0] + u * ux[0] + v * vz[0], O[1] + u * ux[1] + v * vz[1]); for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) { const k = (y + a) * FW + x + c; if (k >= 0 && k < g.length) g[k] = flatM[i] ? 0 : 110; } }
  const [cx, cy] = pxOf(-29, 32), R = 240, sub = Buffer.alloc(R * 2 * R * 2); for (let y = 0; y < 2 * R; y++) for (let x = 0; x < 2 * R; x++) sub[y * 2 * R + x] = g[(cy - R + y) * FW + cx - R + x];
  fs.writeFileSync(new URL('shots/fit.png', root), grayPng(2 * R, 2 * R, sub)); }
