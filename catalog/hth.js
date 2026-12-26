// The kitchen the buyers ordered from HTH, after HTH's working drawings (revision 10, September 2026): taupe fronts
// with short dark edge handles, a pale marbled stone worktop, two lit glass cabinets, and an island with a hob drawing down.
// The drawings' measures are used as printed; what they leave open is measured off them.
// Same rules as furniture.js: build(g, w, d, it) stands on y = 0, the front faces +z.
import * as THREE from '../engine/three.js';
import { mat, shade, CHROME } from '../engine/materials.js';
import { add, box, cyl } from '../engine/geometry.js';
import { ctx } from './furniture.js';

// heights they share: the plinth's top (166), the worktop's underside and top (704, 20), the wall cabinets' underside (523 + 1), the top of every door (864)
const PL = .166, UN = .87, WT = .89, UP = 1.414, DT = 2.278, P = .016;   // P: an end panel's thickness
export const TAUPE = '#a49788', STONE = '#dcdad3', MARBLE = '#d8d2c7';
const FT = .019, GAP = .004, JD = .003;   // a front's thickness, the joint between fronts and its depth: deeper, the lit edges showed as pale lines
const front = c => mat(c, { roughness: .6, detail: 'none' }), stone = () => mat(MARBLE, { roughness: .34, detail: 'stone' });
const steel = () => mat('#3d3935', { roughness: .45, metalness: .35 }), dark = () => mat('#453f39', { roughness: .8, detail: 'none' }), black = () => mat('#131415', { roughness: .22, detail: 'none' });
const pale = () => mat('#dddcd8', { roughness: .4, metalness: .15 });
const joint = c => mat(shade(c, -.45), { roughness: .9, detail: 'none' });
const top = () => (ctx.H || 2.65) - .005;
// the boxed-in strip over the cabinets is the builder's plasterboard, painted as the room's walls
const plaster = () => ctx.wall || mat('#e3ddcd', { roughness: .9, detail: 'none' });

// a front between x0 and x1, y0 and y1, its back on the plane z, facing s * z
const door = (g, c, x0, x1, y0, y1, z, s = 1) => box(g, x1 - x0 - GAP, y1 - y0 - GAP, FT, front(c), (x0 + x1) / 2, y0 + GAP / 2, z + s * FT / 2);
// the handles: a flat strip folded over a front's edge, and the same strip upright on the tall doors
const lip = (g, x, y, z, s = 1) => { box(g, .16, .003, .036, steel(), x, y - .003, z + s * .018); box(g, .16, .016, .003, steel(), x, y - .017, z + s * .036); };
const bar = (g, x, y0, y1, z) => { box(g, .003, y1 - y0, .036, steel(), x, y0, z + .018); box(g, .014, y1 - y0, .003, steel(), x, y0, z + .036); };
// three drawers, a shallow one over two deep
const DRAWERS = [PL, .486, .742, UN];   // 128 over 256 and 320
const drawers = (g, c, x0, x1, z, s = 1, lips = 3) => { for (let i = 0; i < 3; i++) { door(g, c, x0, x1, DRAWERS[i], DRAWERS[i + 1], z, s); if (i < lips) lip(g, (x0 + x1) / 2, DRAWERS[i + 1] - .002, z + s * FT, s); } };
// an air grille of the fridge and freezer: a frame with fine slats, white in the plasterboard, dark in the plinth
const grille = (g, x, y, z, F, S, w = .46, h = .08) => { box(g, w, h, .012, F, x, y, z + .006);
  for (let i = 0; i < 6; i++) box(g, w - .03, .004, .002, S, x, y + .012 + i * (h - .028) / 5, z + .013); };
// a drawer in the plinth, a finger notch at the top of its front
const plinthDrawer = (g, c, x0, x1, z) => { for (const x of [x0, x1]) box(g, .003, PL - .004, .002, joint(c), x, 0, z + .001); box(g, .11, .018, .002, dark(), (x0 + x1) / 2, PL - .02, z + .001); };

// light thrown on a surface: one shape per kind, shared by every lamp
const sprite = (key, w, h, paint) => { if (!sprite[key]) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  sprite[key] = new THREE.MeshBasicMaterial({ map: t, color: '#fff0da', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); } return sprite[key]; };
// a spot close to a wall: the scallop, bright just under its rounded top and fading down
const scallop = () => sprite('scallop', 64, 64, (x, w, h) => { const im = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = (i + .5) / w * 2 - 1, v = (j + .5) / h, half = .92 * Math.sqrt(Math.max(0, v - .06)), e = half > 0 ? Math.max(0, 1 - (u / half) ** 2) : 0;
    const a = Math.min(1, e * 1.15) * Math.min(1, (v - .06) * 9) * (1 - v * .75) * .6, k = (j * w + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = Math.max(0, a) * 255; } x.putImageData(im, 0, 0); });
const pool = () => sprite('pool', 64, 64, (x, w, h) => { const r = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,.3)'); r.addColorStop(.5, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, w, h); });
const fade = () => sprite('fade', 4, 64, (x, w, h) => { const r = x.createLinearGradient(0, 0, 0, h); r.addColorStop(0, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, w, h); });
const lit = (g, m, w, h, x, y, z, rx = 0, ry = 0) => { const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); me.position.set(x, y, z); me.rotation.set(rx, ry, 0); me.renderOrder = 2; g.add(me); };
const LED = () => mat('#fff6e6', { emissive: '#fff3dd', emissiveIntensity: 1.4 });
// a small spot under a wall cabinet at x, the wall's face at z = zw
const spot = (g, x, zw) => { box(g, .07, .006, .05, LED(), x, UP - .006, zw + .17); lit(g, scallop(), .84, UP - WT, x, (UP + WT) / 2, zw + .012); lit(g, pool(), .6, .5, x, WT + .003, zw + .27, -Math.PI / 2); };

// a black under-counter wine cooler, .14 to .867 m up, its front at z = zf facing -z: a lit black cabinet, bottles lying on
// racks with their necks to you, behind a black-framed glass door
function wineCooler(g, cx, zf, w, dp) {
  const K = mat('#121314', { roughness: .4 }), RACK = mat('#a9753f', { roughness: .6 }), STEELM = mat('#8f9496', { metalness: .8, roughness: .35 });
  const y0 = .14, y1 = .867, t = .018, b = (sx, sy, sz, m, x, y, z) => box(g, sx, sy, sz, m, cx + x, y, zf + z);
  for (const s of [-1, 1]) b(t, y1 - y0, dp, K, s * (w - t) / 2, y0, dp / 2);
  b(w, t, dp, K, 0, y0, dp / 2); b(w, .05, dp, K, 0, y1 - .05, dp / 2); b(w, y1 - y0, t, K, 0, y0, dp - t / 2);
  b(w - .08, .006, .012, mat('#fff1d8', { emissive: '#ffe2b4', emissiveIntensity: 1.6 }), 0, y1 - .057, .06);   // the light strip under the top
  const iw = w - 2 * t, n = 4, rows = 5, y = r => y0 + .045 + r * .128, GLASSES = ['#7a2433', '#3f6a35', '#cbb468', '#5a1d28'].map(c => mat(c, { roughness: .2 })), FOIL = ['#8a1f2b', '#c2a14d', '#20262b', '#d8d4c8'].map(c => mat(c, { roughness: .4, metalness: .3 }));
  for (let r = 0; r < rows; r++) {
    b(iw, .016, .014, RACK, 0, y(r) - .014, .03); for (let i = 0; i <= n; i++) b(.005, .005, .38, STEELM, (iw - .01) * (i / n - .5), y(r) - .004, .225); b(iw, .005, .005, STEELM, 0, y(r) - .004, .4);   // open wire racks with a beech front, so the bottles show from above
    for (let i = 0; i < n; i++) { if ((r * 5 + i * 3) % 11 === 7) continue;                             // a couple of empty places
      const x = -iw / 2 + iw * (i + .5) / n, k = (r + i * 2 + (r >> 1)) % 4, cyx = (rad0, rad1, len, m, z) => { const me = add(g, new THREE.CylinderGeometry(rad0, rad1, len, 14), m, cx + x, y(r) + .034, zf + z); me.rotation.x = Math.PI / 2; };
      cyx(.036, .036, .2, GLASSES[k], .265); cyx(.036, .014, .05, GLASSES[k], .14); cyx(.0145, .0145, .09, FOIL[k], .075); } }   // body, shoulder, foiled neck
  // the door
  const f = .028, z = -.012; for (const s of [-1, 1]) b(f, y1 - y0 - .006, .024, K, s * (w / 2 - f / 2 - .002), y0 + .003, z);
  b(w - .004, f, .024, K, 0, y0 + .003, z); b(w - .004, f + .012, .024, K, 0, y1 - f - .015, z);
  const pane = b(w - 2 * f, y1 - y0 - 2 * f, .006, new THREE.MeshPhysicalMaterial({ color: '#39424a', transparent: true, opacity: .16, roughness: .05, depthWrite: false }), 0, y0 + f, z); pane.castShadow = false;
  b(w - .06, .014, .014, K, 0, y1 - .034, -.05); for (const s of [-1, 1]) b(.012, .012, .03, K, s * (w / 2 - .06), y1 - .033, -.035);   // the handle along its top
}

export const HTH = {
  // the base units along the long wall, left to right: it.units = [[kind, width], ...]: drawers, sink (drawers under a
  // bowl), door (a dishwasher's or cupboard's single front); an end panel to the floor on the left, a filler at the corner
  hthrun: { name: 'Kitchen base units', grp: 'Kitchen', w: 2.99, d: .625, h: WT, col: TAUPE, build(g, w, d, it) {
    const c = it.color, F = front(c), z = d / 2 - FT - .005, x0 = -w / 2, zj = z + FT - JD, dp = zj + d / 2, zc = (zj - d / 2) / 2, zp = z - .05;
    box(g, P, UN, d - .005, F, x0 + P / 2, 0, -.0025);
    box(g, w - P, PL, .02, F, P / 2, 0, zp - .01);
    const units = []; { let x = x0 + P; for (const [kind, wd] of it.units) { units.push([kind, x, x + wd]); x += wd; } if (w / 2 - x > .005) units.push(['filler', x, w / 2]); }
    const sink = units.find(u => u[0] === 'sink'), sx = sink && (sink[1] + sink[2]) / 2, sw = .55, sd = .44, by = WT - .2;
    // the cabinets' bodies: under the sink's bowl the body stops short of it
    for (const [kind, a, b] of units) box(g, b - a, (kind === 'sink' ? by - .01 : UN) - PL, dp, joint(c), (a + b) / 2, PL, zc);
    if (sink) box(g, sink[2] - sink[1], UN - by, .01, joint(c), sx, by, zj - .005);
    for (const [kind, a, b] of units) {
      if (kind === 'filler') box(g, b - a, UN - PL, FT, F, (a + b) / 2, PL, z + FT / 2);
      else if (kind === 'door') { door(g, c, a, b, PL, UN, z); lip(g, (a + b) / 2, UN - .002, z + FT); }
      else drawers(g, c, a, b, z, 1, kind === 'sink' ? 2 : 3); }
    for (let i = 0; i < 3; i++) plinthDrawer(g, c, x0 + P + i * .5, x0 + P + (i + 1) * .5, zp);   // under the drawers: three 50 cm drawers in the plinth
    // the worktop is laid round the sink's hole
    const S = stone(), T = WT - UN; if (!sink) box(g, w, T, d, S, 0, UN, 0);
    else { const a = sx - sw / 2, b = sx + sw / 2, sz = .0, K = mat('#202123', { roughness: .5, detail: 'none' });
      box(g, a - x0, T, d, S, (x0 + a) / 2, UN, 0); box(g, w / 2 - b, T, d, S, (b + w / 2) / 2, UN, 0);
      for (const s of [-1, 1]) box(g, sw, T, d / 2 - sd / 2 + s * -sz, S, sx, UN, s * (d / 2 + sd / 2) / 2 + sz / 2);
      // the black sink: one bowl
      box(g, sw, .004, sd, K, sx, by, sz); for (const s of [-1, 1]) { box(g, sw, .195, .004, K, sx, by, sz + s * (sd / 2 - .002)); box(g, .004, .195, sd, K, sx + s * (sw / 2 - .002), by, sz); }
      cyl(g, .035, .035, .004, CHROME, sx, by + .004, sz, 20);
      cyl(g, .014, .016, .3, CHROME, sx, WT, -d / 2 + .045, 14); box(g, .022, .022, .2, CHROME, sx, WT + .29, -d / 2 + .135); } } },

  // the wall cabinets over it and a splashback under them: it.units their widths from the left, it.glass which of them are
  // glass; a filler, then the run goes it.corner on into the room's corner. Over them the builder's plasterboard
  hthuppers: { name: 'Wall cabinets', grp: 'Kitchen', w: 3.05, d: .341, h: 2.6, pass: true, col: TAUPE, build(g, w, d, it) {
    const c = it.color, F = front(c), k = it.corner || 0, x0 = -w / 2, x1 = w / 2 + k, z = d / 2 - FT, wl = x1 - x0, glass = it.glass || [];
    const body = (a, b) => { box(g, b - a, DT - UP - .02, d - JD, joint(c), (a + b) / 2, UP + .01, -JD / 2); box(g, b - a, .018, d - FT, F, (a + b) / 2, UP - .001, -FT / 2); };
    let x = x0; it.units.forEach((wd, i) => { const a = x, b = x += wd, m = (a + b) / 2;
      if (glass.includes(i)) vitrine(g, c, a, b, d); else { body(a + (i ? 0 : P), b); door(g, c, a + (i ? 0 : P), b, UP, DT, z); }
      box(g, .16, .003, .036, steel(), m, UP - .002, z + .022); spot(g, m, -d / 2); });
    body(x, x1); box(g, w / 2 - x, DT - UP, FT, F, (x + w / 2) / 2, UP, z + FT / 2);   // the filler
    box(g, P, DT - UP, d, F, x0 + P / 2, UP, 0);
    box(g, wl, top() - DT, d, plaster(), (x0 + x1) / 2, DT, 0);
    box(g, wl, UP - WT, .01, front(STONE), (x0 + x1) / 2, WT, -d / 2 + .005); } },

  // the short wall, corner to corner (3438): a corner cupboard with a wall cabinet over it as deep as the tall units, then
  // the tall units: fridge 600, oven and microwave 600, larder 500, freezer 600, and an 80 filler
  hthtall: { name: 'Tall units', grp: 'Kitchen', w: 3.438, d: .619, h: 2.6, col: TAUPE, build(g, w, d, it) {
    const c = it.color, F = front(c), x0 = -w / 2, z = d / 2 - FT, zb = -d / 2, t0 = x0 + 1.058, X = [t0, t0 + .6, t0 + 1.2, t0 + 1.7, t0 + 2.3], ux = x0 + .341, bx = x0 + .62;
    box(g, w, PL, .02, F, 0, 0, z - .06);
    box(g, t0 - x0, UN - PL, d - JD, joint(c), (x0 + t0) / 2, PL, -JD / 2); box(g, t0 - .4 - bx, UN - PL, FT, F, (bx + t0 - .4) / 2, PL, z + FT / 2);
    door(g, c, t0 - .4, t0, PL, UN, z); lip(g, t0 - .2, UN - .002, z + FT);
    box(g, t0 - x0, WT - UN, d + .005, stone(), (x0 + t0) / 2, UN, .0025);
    box(g, t0 - ux, DT - UP - .02, d - JD, joint(c), (ux + t0) / 2, UP + .01, -JD / 2); box(g, t0 - ux, .018, d - FT, F, (ux + t0) / 2, UP - .001, -FT / 2);
    box(g, t0 - .6 - ux, DT - UP, FT, F, (ux + t0 - .6) / 2, UP, z + FT / 2); door(g, c, t0 - .6, t0, UP, DT, z); box(g, .16, .003, .036, steel(), t0 - .3, UP - .002, z + .022);
    box(g, t0 - x0, UP - WT, .01, front(STONE), (x0 + t0) / 2, WT, zb + .005); spot(g, t0 - .3, zb);
    // the plasterboard to the ceiling runs the whole wall, level with the tall fronts
    box(g, w, top() - DT, d, plaster(), 0, DT, 0);
    // the tall units
    box(g, w / 2 - t0, DT - PL, d - JD, joint(c), (t0 + w / 2) / 2, PL, -JD / 2);
    box(g, w / 2 - X[4], DT - PL, FT, F, (X[4] + w / 2) / 2, PL, z + FT / 2);
    for (const i of [0, 2, 3]) { door(g, c, X[i], X[i + 1], PL, UN, z); door(g, c, X[i], X[i + 1], UN, DT, z); bar(g, X[i] + .012, UN + .01, UN + .21, z + FT); }
    for (const i of [0, 3]) { grille(g, (X[i] + X[i + 1]) / 2, DT + .05, d / 2, pale(), mat('#8b8a86', { roughness: .6, detail: 'none' })); grille(g, (X[i] + X[i + 1]) / 2, .06, z - .05, steel(), mat('#1c1b1a', { roughness: .8, detail: 'none' })); }
    // the oven tower: two drawers, the oven, the microwave, a panel, a cupboard
    const U = .6, a = X[1], b = X[2], m = a + U / 2, K = black(), zk = z + FT + .002, OV = .742, MW = OV + .595, MT = MW + .385, LD = 1.79, pane = mat('#4a4f52', { roughness: .12, metalness: .25 }), print = mat('#b9bbba', { roughness: .5 });
    for (const [p, q] of [[PL, .486], [.486, OV]]) { door(g, c, a, b, p, q, z); lip(g, m, q - .002, z + FT); }
    box(g, U - .006, .59, FT + .002, K, m, OV, z + FT / 2 + .001); box(g, .44, .29, .002, pane, m, OV + .1, zk); box(g, .4, .003, .003, print, m, OV + .24, zk + .001);
    box(g, .5, .012, .03, K, m, OV + .455, zk + .02); box(g, U - .006, .004, .003, mat('#050505'), m, OV + .48, zk);
    for (const s of [-1, 1]) { const kn = cyl(g, .02, .022, .024, pale(), m + s * .17, 0, 0, 20); kn.rotation.x = Math.PI / 2; kn.position.set(m + s * .17, OV + .54, zk + .012); }
    box(g, .1, .026, .002, mat('#26343a', { roughness: .1 }), m, OV + .527, zk);
    box(g, U - .006, .38, FT + .002, K, m, MW, z + FT / 2 + .001); box(g, .26, .14, .002, pane, m - .07, MW + .125, zk); box(g, .003, .37, .003, mat('#050505'), b - .125, MW + .005, zk);
    { const kn = cyl(g, .018, .02, .022, pale(), 0, 0, 0, 20); kn.rotation.x = Math.PI / 2; kn.position.set(b - .064, MW + .19, zk + .011); } box(g, .07, .022, .002, print, b - .064, MW + .29, zk); for (const s of [-1, 1]) box(g, .02, .01, .002, print, b - .064 + s * .022, MW + .09, zk);
    box(g, U - GAP, LD - MT, FT, F, m, MT, z + FT / 2); door(g, c, a, b, LD, DT, z); lip(g, m, LD + .005, z + FT); } },

  // the island, taupe as the cabinets (the family's word). Toward the cook (+z): 400, 1000 and 500 of drawers, the hob over the
  // 1000, a drawer in the plinth under the 500. On the other side three doors without handles, .3 m in under the top, and at
  // the -x end (by the ovens) a wine cooler that comes out to the top's edge. The hob's extractor draws down in the middle of
  // it (the family's choice)
  hthisland: { name: 'Kitchen island', grp: 'Kitchen', w: 1.932, d: 1.23, h: WT, col: TAUPE, build(g, w, d, it) {
    const c = it.color, F = front(c), x0 = -w / 2, x1 = w / 2, z1 = d / 2 - .01, zf = z1 - FT, zd = -d / 2 + .3, zk = zd + FT, zw = -d / 2 + .03, WW = .4, xw = x0 + P + WW, xd = xw + P, bz = zk + .3;   // zd: the doors' face, zw: the cooler's, xd: where the doors start
    box(g, w, WT - UN, d, stone(), 0, UN, 0);
    box(g, P, UN, z1 + d / 2 - .01, F, x0 + P / 2, 0, (z1 - d / 2 + .01) / 2); box(g, P, UN, z1 - zd, F, x1 - P / 2, 0, (z1 + zd) / 2); box(g, P, UN, bz - (-d / 2 + .01), F, xw + P / 2, 0, (bz - d / 2 + .01) / 2);
    box(g, w - 2 * P, UN - PL, zf + FT - JD - bz, joint(c), 0, PL, (zf + FT - JD + bz) / 2); box(g, x1 - P - xd, UN - PL, .3 + FT - JD, joint(c), (xd + x1 - P) / 2, PL, zk + (.3 - FT + JD) / 2);
    const zp = zf - .05; box(g, w - 2 * P, PL, .02, F, 0, 0, zp - .01); box(g, x1 - P - xd, PL, .02, F, (xd + x1 - P) / 2, 0, zk + .05); box(g, WW, .135, .02, F, x0 + P + WW / 2, 0, zw + .04);
    let x = x0 + P; for (const u of [.4, 1.0, .5]) { drawers(g, c, x, x + u, zf, 1, u === 1 ? 2 : 3); x += u; }
    plinthDrawer(g, c, x - .5, x, zp); box(g, .7, .012, .002, dark(), x0 + P + .9, .09, zp + .001);   // and the slot the hob's air leaves by
    { const s = (x1 - P - xd) / 3; for (let i = 0; i < 3; i++) door(g, c, xd + i * s, xd + (i + 1) * s, PL, UN, zk, -1); }
    wineCooler(g, x0 + P + WW / 2, zw, WW, bz - zw);
    // a light strip under the fronts, washing down the plinth and out on the floor
    const pw = x1 - P - xd, px = (xd + x1 - P) / 2; box(g, pw - .04, .006, .012, LED(), px, PL - .007, zk + .025); lit(g, fade(), pw, PL, px, PL / 2, zk + .038, 0, Math.PI); lit(g, floorFade(), pw, .5, px, .006, zk + .04 - .25, Math.PI / 2);
    { const K = black(), hz = z1 - .07 - .26, hx = x0 + P + .9; box(g, .9, .005, .52, K, hx, WT, hz);
      for (const s of [-1, 1]) for (const [b, r] of [[.115, .09], [-.115, .105]]) add(g, new THREE.TorusGeometry(r, .0015, 6, 40), '#4b4c4e', hx + s * .26, WT + .005, hz + b).rotation.x = Math.PI / 2;
      // the extractor: it draws the steam down through a slot in the middle of the glass, a slatted black grate lying in it
      const V = mat('#050506', { roughness: .9, detail: 'none' }), R = mat('#3a3b3d', { roughness: .45, metalness: .4 }), vw = .13, vd = .42, y = WT + .005;
      box(g, vw, .001, vd, V, hx, y, hz); for (const s of [-1, 1]) { box(g, .008, .006, vd, R, hx + s * (vw / 2 - .004), y, hz); box(g, vw - .016, .006, .008, R, hx, y, hz + s * (vd / 2 - .004)); }
      for (let i = 1; i < 6; i++) box(g, .006, .005, vd - .016, R, hx - vw / 2 + vw * i / 6, y, hz); }
    box(g, .06, .003, .16, mat('#a9aaa8', { roughness: .35, metalness: .5 }), x1 - .1, WT, -.045); } },   // sockets let into the top, at the end away from the ovens
};
// a glass wall cabinet between a and b: black aluminium frame, clear glass, glass shelves, veneered in the fronts' colour and lit from inside
function vitrine(g, c, a, b, d) {
  const V = mat(shade(c, .06), { roughness: .6, detail: 'none', emissive: '#ffe2b8', emissiveIntensity: .1 }), K = mat('#1b1b1c', { roughness: .4, metalness: .3 }), m = (a + b) / 2, w = b - a, t = .016, h = DT - UP, zf = d / 2 - FT, dp = zf + d / 2, zc = (zf - d / 2) / 2, f = .022;
  for (const x of [a + t / 2, b - t / 2]) box(g, t, h, dp, V, x, UP, zc);
  box(g, w, t, dp, V, m, UP, zc); box(g, w, t, dp, V, m, DT - t, zc); box(g, w, h, .008, V, m, UP, -d / 2 + .004);
  const G = new THREE.MeshPhysicalMaterial({ color: '#cfdcd8', transparent: true, opacity: .3, roughness: .05, depthWrite: false }), pane = new THREE.MeshPhysicalMaterial({ color: '#9aa5a5', transparent: true, opacity: .1, roughness: .04, depthWrite: false });
  for (let i = 1; i < 4; i++) { const y = UP + h * i / 4; box(g, w - 2 * t, .006, dp - .03, G, m, y, zc).castShadow = false; box(g, w - 2 * t, .006, .002, mat('#b4c9c1', { roughness: .2 }), m, y, zf - .014); }   // the shelf's edge catches the light
  box(g, .07, .006, .05, LED(), m, DT - t - .006, zc); lit(g, scallop(), w - .06, h - .04, m, UP + h / 2, -d / 2 + .012);
  box(g, w - GAP, f, FT, K, m, UP + GAP / 2, zf + FT / 2); box(g, w - GAP, f, FT, K, m, DT - f - GAP / 2, zf + FT / 2); for (const x of [a + f / 2 + GAP / 2, b - f / 2 - GAP / 2]) box(g, f, h - GAP, FT, K, x, UP + GAP / 2, zf + FT / 2);
  box(g, w - 2 * f, h - 2 * f, .005, pane, m, UP + f, zf + FT / 2).castShadow = false;
}
// the same fade lying on the floor, soft at its ends too
const floorFade = () => { const m = sprite('floor', 64, 64, (x, w, h) => { const im = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, u = (i + .5) / w, v = (j + .5) / h; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = 75 * (1 - v) ** 2 * Math.min(1, Math.min(u, 1 - u) * 8); } x.putImageData(im, 0, 0); });
  m.side = THREE.DoubleSide; return m; };
