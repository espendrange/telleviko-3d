// The kitchen the buyers ordered from HTH, after HTH's own two perspectives of it (August 2026):
// taupe fronts with short steel edge handles, a pale marbled stone worktop, and an island with a hob and its extractor.
// The two perspectives were solved against each other for the sizes: the island's top is 1.3 x 2.1 m.
// Same rules as furniture.js: build(g, w, d, it) stands on y = 0, the front faces +z.
import * as THREE from '../engine/three.js';
import { mat, shade, CHROME } from '../engine/materials.js';
import { add, box, cyl } from '../engine/geometry.js';
import { ctx } from './furniture.js';

// heights they share: the plinth's top, the worktop's underside and top, the wall cabinets' underside, the top of every door
const PL = .16, UN = .9, WT = .92, UP = 1.47, DT = 2.27;
export const TAUPE = '#a49788', STONE = '#dcdad3', MARBLE = '#d8d2c7';
const FT = .019, GAP = .004, JD = .003;   // a front's thickness, the joint between fronts and its depth: deeper, the lit edges showed as pale lines
const front = c => mat(c, { roughness: .6, detail: 'none' }), stone = () => mat(MARBLE, { roughness: .34, detail: 'stone' });
const steel = () => mat('#dddcd8', { roughness: .4, metalness: .15 }), dark = () => mat('#453f39', { roughness: .8, detail: 'none' }), black = () => mat('#131415', { roughness: .22, detail: 'none' });
const joint = c => mat(shade(c, -.45), { roughness: .9, detail: 'none' });
const top = () => (ctx.H || 2.6) - .005;

// a front between x0 and x1, y0 and y1, its back on the plane z, facing s * z
const door = (g, c, x0, x1, y0, y1, z, s = 1) => box(g, x1 - x0 - GAP, y1 - y0 - GAP, FT, front(c), (x0 + x1) / 2, y0 + GAP / 2, z + s * FT / 2);
// the handles: a flat strip folded over a front's edge, and the same strip upright on the tall doors
const lip = (g, x, y, z, s = 1) => { box(g, .16, .003, .036, steel(), x, y - .003, z + s * .018); box(g, .16, .016, .003, steel(), x, y - .017, z + s * .036); };
const bar = (g, x, y0, y1, z) => { box(g, .003, y1 - y0, .036, steel(), x, y0, z + .018); box(g, .014, y1 - y0, .003, steel(), x, y0, z + .036); };
// three drawers, a shallow one over two deep
const DRAWERS = [PL, .465, .77, UN];
const drawers = (g, c, x0, x1, z, s = 1) => { for (let i = 0; i < 3; i++) { door(g, c, x0, x1, DRAWERS[i], DRAWERS[i + 1], z, s); lip(g, (x0 + x1) / 2, DRAWERS[i + 1] - .002, z + s * FT, s); } };
// an air grille of the fridge and freezer: a steel frame with fine slats
const grille = (g, x, y, z, w = .5, h = .075) => { box(g, w, h, .012, steel(), x, y, z + .006); const S = mat('#8b8a86', { roughness: .6, detail: 'none' });
  for (let i = 0; i < 6; i++) box(g, w - .03, .004, .002, S, x, y + .012 + i * (h - .028) / 5, z + .013); };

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

// a black under-counter wine cooler, .1 to .88 m up, its front at z = zf facing -z: a lit black cabinet, bottles lying on
// racks with their necks to you, behind a black-framed glass door
function wineCooler(g, cx, zf, w, dp) {
  const K = mat('#121314', { roughness: .4 }), RACK = mat('#a9753f', { roughness: .6 }), STEELM = mat('#8f9496', { metalness: .8, roughness: .35 });
  const y0 = .1, y1 = .88, t = .018, b = (sx, sy, sz, m, x, y, z) => box(g, sx, sy, sz, m, cx + x, y, zf + z);
  for (const s of [-1, 1]) b(t, y1 - y0, dp, K, s * (w - t) / 2, y0, dp / 2);
  b(w, t, dp, K, 0, y0, dp / 2); b(w, .05, dp, K, 0, y1 - .05, dp / 2); b(w, y1 - y0, t, K, 0, y0, dp - t / 2);
  b(w - .08, .006, .012, mat('#fff1d8', { emissive: '#ffe2b4', emissiveIntensity: 1.6 }), 0, y1 - .057, .06);   // the light strip under the top
  const iw = w - 2 * t, n = 4, rows = 5, y = r => y0 + .045 + r * .137, GLASSES = ['#7a2433', '#3f6a35', '#cbb468', '#5a1d28'].map(c => mat(c, { roughness: .2 })), FOIL = ['#8a1f2b', '#c2a14d', '#20262b', '#d8d4c8'].map(c => mat(c, { roughness: .4, metalness: .3 }));
  for (let r = 0; r < rows; r++) {
    b(iw, .016, .014, RACK, 0, y(r) - .014, .03); for (let i = 0; i <= n; i++) b(.005, .005, .38, STEELM, (iw - .01) * (i / n - .5), y(r) - .004, .225); b(iw, .005, .005, STEELM, 0, y(r) - .004, .4);   // open wire racks with a beech front, so the bottles show from above
    for (let i = 0; i < n; i++) { if ((r * 5 + i * 3) % 11 === 7) continue;                             // a couple of empty places
      const x = -iw / 2 + iw * (i + .5) / n, k = (r + i * 2 + (r >> 1)) % 4, cyx = (rad0, rad1, len, m, z) => { const me = add(g, new THREE.CylinderGeometry(rad0, rad1, len, 14), m, cx + x, y(r) + .034, zf + z); me.rotation.x = Math.PI / 2; };
      cyx(.036, .036, .2, GLASSES[k], .265); cyx(.036, .014, .05, GLASSES[k], .14); cyx(.0145, .0145, .09, FOIL[k], .075); } }   // body, shoulder, foiled neck
  // the door
  const f = .028, z = -.012; for (const s of [-1, 1]) b(f, y1 - y0 - .006, .024, K, s * (w / 2 - f / 2 - .002), y0 + .003, z);
  b(w - .004, f, .024, K, 0, y0 + .003, z); b(w - .004, f + .012, .024, K, 0, y1 - f - .015, z);
  const pane = b(w - 2 * f, y1 - y0 - 2 * f, .006, new THREE.MeshPhysicalMaterial({ color: '#39424a', transparent: true, opacity: .16, roughness: .05, depthWrite: false }), 0, y0 + f, z); pane.castShadow = false;
  b(.014, .42, .014, K, w / 2 - .02, .3, -.05); for (const yy of [.33, .67]) b(.012, .012, .03, K, w / 2 - .02, yy, -.035);
}

export const HTH = {
  // the base units along the long wall, left to right: it.units = [[kind, width], ...]: drawers, sink (a false front over
  // two deep ones), door (a dishwasher's or cupboard's single front); an end panel to the floor on the left
  hthrun: { name: 'Kitchen base units', grp: 'Kitchen', w: 3.17, d: .61, h: .92, col: TAUPE, build(g, w, d, it) {
    const c = it.color, z = d / 2 - FT - .005, x0 = -w / 2, zj = z + FT - JD, dp = zj + d / 2, zc = (zj - d / 2) / 2;
    box(g, .02, UN, d - .005, front(c), x0 + .01, 0, -.0025);
    box(g, w - .02, PL, .02, dark(), .01, 0, z - .06); box(g, w - .02, UN - PL, dp, joint(c), .01, PL, zc);
    let x = x0 + .02; for (const [kind, wd] of it.units) { const x1 = x + wd;
      if (kind === 'door') { door(g, c, x, x1, PL, UN, z); lip(g, (x + x1) / 2, UN - .002, z + FT); } else drawers(g, c, x, x1, z);
      x = x1; }
    // the worktop is laid round the sink's hole
    const S = stone(), T = WT - UN; if (it.sink === undefined) box(g, w, T, d, S, 0, UN, 0);
    else { const sw = .66, sd = .42, sz = .0, a = it.sink - sw / 2, b = it.sink + sw / 2, K = mat('#202123', { roughness: .5, detail: 'none' });
      box(g, a - x0, T, d, S, (x0 + a) / 2, UN, 0); box(g, w / 2 - b, T, d, S, (b + w / 2) / 2, UN, 0);
      box(g, sw, T, d / 2 + sz - sd / 2, S, it.sink, UN, (-d / 2 + sz - sd / 2) / 2); box(g, sw, T, d / 2 - sz - sd / 2, S, it.sink, UN, (d / 2 + sz + sd / 2) / 2);
      // the black sink: a flat drainer on the left, the bowl on the right
      const bw = .36; box(g, sw - bw, .004, sd, K, a + (sw - bw) / 2, WT - .012, sz); for (let i = 0; i < 5; i++) box(g, sw - bw - .06, .003, .006, K, a + (sw - bw) / 2, WT - .008, sz - .13 + i * .065);
      box(g, bw, .004, sd, K, b - bw / 2, WT - .19, sz); for (const s of [-1, 1]) { box(g, bw, .185, .004, K, b - bw / 2, WT - .19, sz + s * (sd / 2 - .002)); box(g, .004, .178, sd, K, b - bw / 2 + s * (bw / 2 - .002), WT - .19, sz); }
      cyl(g, .035, .035, .004, CHROME, b - bw / 2, WT - .186, sz, 20);
      cyl(g, .014, .016, .3, CHROME, b - bw / 2, WT, -d / 2 + .055, 14); box(g, .022, .022, .2, CHROME, b - bw / 2, WT + .29, -d / 2 + .145); } } },

  // the wall cabinets over it, a splashback under them and a boxed-in strip to the ceiling: n doors, the right end
  // running it.corner on into the room's corner
  hthuppers: { name: 'Wall cabinets', grp: 'Kitchen', w: 3.17, d: .35, h: 2.6, pass: true, col: TAUPE, build(g, w, d, it) {
    const c = it.color, k = it.corner || 0, x0 = -w / 2, x1 = w / 2 + k, z = d / 2 - FT, n = it.n || 5, wl = x1 - x0;
    box(g, wl - .02, DT - UP - .02, d - JD, joint(c), (x0 + x1) / 2 + .01, UP + .01, -JD / 2); box(g, wl - .02, .018, d - FT, front(c), (x0 + x1) / 2 + .01, UP - .001, -FT / 2); box(g, .02, DT - UP, d, front(c), x0 + .01, UP, 0);
    box(g, wl, top() - DT, d, front(c), (x0 + x1) / 2, DT, 0);
    const a = x0 + .02, b = w / 2; for (let i = 0; i < n; i++) { const u = a + (b - a) * i / n, v = a + (b - a) * (i + 1) / n; door(g, c, u, v, UP, DT, z); box(g, .16, .003, .036, steel(), (u + v) / 2, UP - .002, z + .022); }
    box(g, wl, UP - WT, .01, front(STONE), (x0 + x1) / 2, WT, -d / 2 + .005);
    for (let i = 0; i < n; i++) spot(g, a + (b - a) * (i + .5) / n, -d / 2); } },

  // the short wall, corner to corner: a corner cupboard with a wall cabinet over it (from x = it.from, where the long wall's
  // run ends, to the tall units), then four 60 cm tall units (fridge, oven and microwave, larder, freezer) and an open niche
  hthtall: { name: 'Tall units', grp: 'Kitchen', w: 3.335, d: .6, h: 2.6, col: TAUPE, build(g, w, d, it) {
    const c = it.color, x0 = -w / 2, z = d / 2 - FT, N = it.niche || .14, U = .6, t0 = w / 2 - N - 4 * U, zb = -d / 2, bx = x0 + .61, ux = x0 + .35;
    // the corner: the cabinet up there is as deep as the tall units, so the fronts and the strip over them run on without a step
    box(g, w, PL, .02, dark(), 0, 0, z - .06);
    box(g, t0 - x0, UN - PL, d - JD, joint(c), (x0 + t0) / 2, PL, -JD / 2); door(g, c, bx, t0, PL, UN, z); lip(g, (bx + t0) / 2, UN - .002, z + FT);
    box(g, t0 - x0, WT - UN, d + .005, stone(), (x0 + t0) / 2, UN, .0025);
    box(g, t0 - ux, DT - UP - .02, d - JD, joint(c), (ux + t0) / 2, UP + .01, -JD / 2); box(g, t0 - ux, .018, d - FT, front(c), (ux + t0) / 2, UP - .001, -FT / 2);
    door(g, c, ux, ux + .06, UP, DT, z); door(g, c, ux + .06, t0, UP, DT, z); box(g, .16, .003, .036, steel(), (ux + .06 + t0) / 2, UP - .002, z + .022);   // as deep as the tall units, its front level with theirs; a filler strip in the corner
    box(g, t0 - x0, UP - WT, .01, front(STONE), (x0 + t0) / 2, WT, zb + .005); spot(g, (ux + t0) / 2, zb);
    // the strip to the ceiling runs the whole wall, level with the tall fronts
    box(g, w, top() - DT, d, front(c), 0, DT, 0);
    // the tall units
    box(g, 4 * U, DT - PL, d - JD, joint(c), t0 + 2 * U, PL, -JD / 2);
    const X = i => t0 + i * U;
    for (const i of [0, 2, 3]) { door(g, c, X(i), X(i + 1), PL, UN, z); door(g, c, X(i), X(i + 1), UN, DT, z); }
    bar(g, X(1) - .012, UN + .01, UN + .24, z + FT); bar(g, X(1) - .012, UN - .24, UN - .01, z + FT);
    bar(g, X(2) + .012, UN - .24, UN - .01, z + FT); bar(g, X(3) - .012, UN + .01, UN + .24, z + FT); bar(g, X(3) + .012, UN - .24, UN - .01, z + FT);
    for (const i of [0, 3]) { grille(g, X(i) + U / 2, DT + .05, d / 2); grille(g, X(i) + U / 2, .04, z - .05); }
    // the oven tower: two drawers, the oven, the microwave, a cupboard
    const a = X(1), b = X(2), m = a + U / 2, K = black(), zk = z + FT + .002, OV = UN + .005, MW = OV + .595, MT = MW + .385, pane = mat('#4a4f52', { roughness: .12, metalness: .25 }), print = mat('#b9bbba', { roughness: .5 });
    for (const [p, q] of [[PL, .53], [.53, UN]]) { door(g, c, a, b, p, q, z); lip(g, m, q - .002, z + FT); }
    box(g, U - .006, .59, FT + .002, K, m, OV, z + FT / 2 + .001); box(g, .44, .29, .002, pane, m, OV + .1, zk); box(g, .4, .003, .003, print, m, OV + .24, zk + .001);
    box(g, .5, .012, .03, K, m, OV + .455, zk + .02); box(g, U - .006, .004, .003, mat('#050505'), m, OV + .48, zk);
    for (const s of [-1, 1]) { const kn = cyl(g, .02, .022, .024, steel(), m + s * .17, 0, 0, 20); kn.rotation.x = Math.PI / 2; kn.position.set(m + s * .17, OV + .54, zk + .012); }
    box(g, .1, .026, .002, mat('#26343a', { roughness: .1 }), m, OV + .527, zk);
    box(g, U - .006, .38, FT + .002, K, m, MW, z + FT / 2 + .001); box(g, .26, .14, .002, pane, m - .07, MW + .125, zk); box(g, .003, .37, .003, mat('#050505'), b - .125, MW + .005, zk);
    { const kn = cyl(g, .018, .02, .022, steel(), 0, 0, 0, 20); kn.rotation.x = Math.PI / 2; kn.position.set(b - .064, MW + .19, zk + .011); } box(g, .07, .022, .002, print, b - .064, MW + .29, zk); for (const s of [-1, 1]) box(g, .02, .01, .002, print, b - .064 + s * .022, MW + .09, zk);
    box(g, U - GAP, .05, FT, front(c), m, MT, z + FT / 2); door(g, c, a, b, MT + .05, DT, z); lip(g, m, MT + .055, z + FT);
    // the niche: open shelves in the same taupe, dark at the back
    const nx = w / 2 - N, t = .016, nd = .45, D = front(shade(c, -.25)); box(g, N, DT - PL, .01, dark(), nx + N / 2, PL, z + FT - nd);
    for (const xx of [nx + t / 2, w / 2 - t / 2]) box(g, t, DT - PL, nd, D, xx, PL, z + FT - nd / 2);
    for (let i = 0; i <= 7; i++) box(g, N - 2 * t, t, nd - .02, D, nx + N / 2, PL + (DT - PL - t) * i / 7, z + FT - nd / 2 - .01); } },

  // the island, taupe as the cabinets (the family's word; HTH's perspectives show it paler): drawers toward the cook (+z), fronts without handles and a wine cooler (at the +x end) on the
  // other side, where the top runs on .29 m past them; the hob with its extractor in the middle of it, drawing down (the family's choice; HTH's perspectives show one standing up)
  hthisland: { name: 'Kitchen island', grp: 'Kitchen', w: 2.1, d: 1.3, h: .92, col: TAUPE, build(g, w, d, it) {
    const c = it.color, F = front(c), z1 = d / 2 - .01, z0 = -d / 2 + .29, P = .02, x0 = -w / 2 + .005, x1 = w / 2 - .005, zf = z1 - FT, zk = z0 + FT, WW = .42, WD = .5, xw = x1 - P - WW, bz = zk + WD;
    box(g, w, WT - UN, d, stone(), 0, UN, 0);
    for (const x of [x0 + P / 2, x1 - P / 2]) box(g, P, UN, z1 - z0, F, x, 0, (z0 + z1) / 2);
    box(g, x1 - x0 - 2 * P, UN - PL, zf + FT - JD - bz, joint(c), 0, PL, (zf + FT - JD + bz) / 2); box(g, xw - x0 - P, UN - PL, WD + FT - JD, joint(c), (x0 + P + xw) / 2, PL, zk + (WD - FT + JD) / 2);
    box(g, x1 - x0 - 2 * P, PL, .02, F, 0, 0, zf - .06); box(g, xw - x0 - P, PL, .02, F, (x0 + P + xw) / 2, 0, zk + .05); box(g, WW, .115, .02, F, xw + WW / 2, 0, zk + .01);
    let x = x0 + P; for (const u of [.555, .94, .555]) { drawers(g, c, x, x + u, zf); x += u; }
    for (let i = 0, a = x0 + P, s = (xw - a) / 3; i < 3; i++) door(g, c, a + i * s, a + (i + 1) * s, PL, UN, zk, -1);
    const wc = new THREE.Group(); wc.position.y = .017; g.add(wc); wineCooler(wc, xw + WW / 2, z0 + .012, WW, WD);
    // a light strip under the fronts, washing down the plinth and out on the floor
    const pw = xw - x0 - P; box(g, pw - .04, .006, .012, LED(), x0 + P + pw / 2, PL - .007, zk + .025); lit(g, fade(), pw, PL, x0 + P + pw / 2, PL / 2, zk + .038, 0, Math.PI); lit(g, floorFade(), pw, .5, x0 + P + pw / 2, .006, zk + .04 - .25, Math.PI / 2);
    if (it.hob !== undefined) { const K = black(), hz = z1 - .07 - .26, hx = it.hob; box(g, .9, .005, .52, K, hx, WT, hz);
      for (const s of [-1, 1]) for (const [b, r] of [[.115, .09], [-.115, .105]]) add(g, new THREE.TorusGeometry(r, .0015, 6, 40), '#4b4c4e', hx + s * .26, WT + .005, hz + b).rotation.x = Math.PI / 2;
      // the extractor: it draws the steam down through a slot in the middle of the glass, a slatted black grate lying in it
      const V = mat('#050506', { roughness: .9, detail: 'none' }), R = mat('#3a3b3d', { roughness: .45, metalness: .4 }), vw = .13, vd = .42, y = WT + .005;
      box(g, vw, .001, vd, V, hx, y, hz); for (const s of [-1, 1]) { box(g, .008, .006, vd, R, hx + s * (vw / 2 - .004), y, hz); box(g, vw - .016, .006, .008, R, hx, y, hz + s * (vd / 2 - .004)); }
      for (let i = 1; i < 6; i++) box(g, .006, .005, vd - .016, R, hx - vw / 2 + vw * i / 6, y, hz); }
    box(g, .16, .003, .06, mat('#a9aaa8', { roughness: .35, metalness: .5 }), -w / 2 + .17, WT, -.03); } },   // sockets let into the top
};
// the same fade lying on the floor, soft at its ends too
const floorFade = () => { const m = sprite('floor', 64, 64, (x, w, h) => { const im = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, u = (i + .5) / w, v = (j + .5) / h; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = 75 * (1 - v) ** 2 * Math.min(1, Math.min(u, 1 - u) * 8); } x.putImageData(im, 0, 0); });
  m.side = THREE.DoubleSide; return m; };
