// Fits the traced storey (plans/h1-401.geo.json foot) onto H1's outline in Kartverket's FKB (cache/fkb_h1.png, 16 px a
// metre round Tellevikbakken 38): the rotation and offset with the most overlap. Prints NORTH and O for build.cjs.
const fs = require('fs'), path = require('path'), { decode } = require('./pngdec.cjs');
const geo = JSON.parse(fs.readFileSync(path.join(__dirname, '../../plans/h1-401.geo.json'))), FOOT = geo.foot;
const im = decode(fs.readFileSync(path.join(__dirname, 'cache/fkb_h1.png'))), S = 16, E0 = -27992 - 30, N1 = 6709349 + 35, C = { E: -27992, N: 6709349 };
const W = im.W || im.width, Hh = im.H || im.height, px = im.rgb, step = px.length / (W * Hh);
const pink = new Uint8Array(W * Hh); let np = 0; for (let i = 0; i < W * Hh; i++) { const r = px[i * step], g = px[i * step + 1], b = px[i * step + 2]; if (r > 200 && r - g > 25 && r - b > 25) { pink[i] = 1; np++; } }
const inPoly = ([x, z], P) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, c] = P[i], [d, e] = P[j]; if ((c > z) !== (e > z) && x < (d - a) * (z - c) / (e - c) + a) s = !s; } return s; };
// sample the drawing's footprint on a 0.25 m grid
const us = FOOT.map(p => p[0]), vs = FOOT.map(p => p[1]); let pts = [];
// the stair and lift core west of the entrance is blank on the drawing; the 1:500 inset shows it (u 1.8-5.2, v 9.6-15.4)
const CORE = [[1.8, 9.6], [5.2, 9.6], [5.2, 15.4], [4.9, 15.4]];
for (let u = Math.min(...us); u < Math.max(...us); u += .25) for (let v = Math.min(...vs); v < Math.max(...vs); v += .25) if (inPoly([u, v], FOOT) || inPoly([u, v], CORE)) pts.push([u, v]);
const all0 = pts.length; const cu = pts.reduce((a, p) => a + p[0], 0) / pts.length, cv = pts.reduce((a, p) => a + p[1], 0) / pts.length;
let pe = 0, pn = 0; for (let i = 0; i < W * Hh; i++) if (pink[i]) { pe += (i % W) / S + E0; pn += N1 - Math.floor(i / W) / S; } pe /= np; pn /= np;
// only the outline round the address point (the window also catches a corner of the next block)
{ const keep = new Uint8Array(W * Hh), st = [Math.round((N1 - C.N) * S) * W + Math.round((C.E - E0) * S)]; np = 0; pe = 0; pn = 0;
  while (st.length) { const k = st.pop(); if (keep[k] || !pink[k]) continue; keep[k] = 1; np++; pe += (k % W) / S + E0; pn += N1 - Math.floor(k / W) / S; const x = k % W; if (x > 0) st.push(k - 1); if (x < W - 1) st.push(k + 1); if (k >= W) st.push(k - W); if (k < W * (Hh - 1)) st.push(k + W); }
  pink.set(keep); pe /= np; pn /= np; }
const pinkArea = np / S / S;
// world of a drawing point for bearing t (of drawing up) with the footprint's centroid at (ce, cn)
const score = (t, ce, cn) => { const r = t * Math.PI / 180, ux = [Math.sin(r + Math.PI / 2), Math.cos(r + Math.PI / 2)], vz = [-Math.sin(r), -Math.cos(r)]; let hit = 0;
  for (const [u, v] of pts) { const du = u - cu, dv = v - cv, e = ce + du * ux[0] + dv * vz[0], n = cn + du * ux[1] + dv * vz[1], x = Math.round((e - E0) * S), y = Math.round((N1 - n) * S); if (x >= 0 && y >= 0 && x < W && y < Hh && pink[y * W + x]) hit++; }
  return (hit - 3 * (pts.length - hit)) / pts.length; };   // the storey and its core stand inside the ground outline: the floors below are larger (terraced)
let best = { s: -1 };
const all = pts; pts = all.filter((p, i) => i % 4 === 0);   // coarse: every 4th sample, every degree, offsets ±12 m
for (let t = 0; t < 360; t += 1) for (let j = -24; j <= 24; j++) for (let k = -24; k <= 24; k++) { const s = score(t, pe + j * .5, pn + k * .5); if (s > best.s) best = { s, t, ce: pe + j * .5, cn: pn + k * .5 }; }
pts = all;
for (const [dt, dd, n] of [[1, .5, 3], [.25, .2, 3], [.05, .05, 3]]) { const b0 = { ...best };
  for (let i = -n; i <= n; i++) for (let j = -n * 2; j <= n * 2; j++) for (let k = -n * 2; k <= n * 2; k++) { const t = b0.t + i * dt, ce = b0.ce + j * dd, cn = b0.cn + k * dd, s = score(t, ce, cn); if (s > best.s) best = { s, t, ce, cn }; } }
// O: where the drawing's (0,0) lands, metres east/north of the address point
const r = best.t * Math.PI / 180, ux = [Math.sin(r + Math.PI / 2), Math.cos(r + Math.PI / 2)], vz = [-Math.sin(r), -Math.cos(r)];
const O = [best.ce - cu * ux[0] - cv * vz[0] - C.E, best.cn - cu * ux[1] - cv * vz[1] - C.N];
// picture: FKB pink, the fitted storey in blue
{ const { grayPng } = require('./lib.cjs'); const g = Buffer.alloc(W * Hh); for (let i = 0; i < W * Hh; i++) g[i] = pink[i] ? 170 : 255;
  for (const [u, v] of pts) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const du = u + a * .0625 - cu, dv = v + b * .0625 - cv, e = best.ce + du * ux[0] + dv * vz[0], n = best.cn + du * ux[1] + dv * vz[1], x = Math.round((e - E0) * S), y = Math.round((N1 - n) * S); if (x >= 0 && y >= 0 && x < W && y < Hh) g[y * W + x] = pink[y * W + x] ? 60 : 110; }
  fs.writeFileSync(path.join(__dirname, '../../shots/fit.png'), grayPng(W, Hh, g)); }
console.log(JSON.stringify({ score: +best.s.toFixed(3), north: +best.t.toFixed(2), O: O.map(v => +v.toFixed(2)), footArea: pts.length * .0625, fkbArea: pinkArea }));
