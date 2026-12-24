// Softer, more lifelike builds for the pieces the flat uses, replacing the block versions of furniture.js and
// telleviko.js: rounded upholstery with a woven fabric, cushions that sit on a frame, made beds, a curved toilet bowl,
// leafy plants. Only build() changes; sizes, colours and flags stay with the catalogue entries.
// Same rules: build(g, w, d, it) stands on y = 0, the front faces +z.
import * as THREE from '../engine/three.js';
import { mat, shade, canvasTex } from '../engine/materials.js';
import { add, cyl } from '../engine/geometry.js';
import { rng } from '../engine/util.js';
import { CAT } from './furniture.js';

// a rounded box standing on y; r is clamped so thin parts stay valid
function rb(g, w, h, d, r, m, x = 0, y = 0, z = 0) {
  const k = Math.max(.001, Math.min(r, w / 2, h / 2, d / 2) - .001);
  return add(g, new THREE.RoundedBoxGeometry(w, h, d, 3, k), m, x, y + h / 2, z);
}

// woven fabric: a fine basket weave as colour and relief, with a little sheen at grazing angles
let weaveT = null;
const weave = () => weaveT || (weaveT = (() => { const t = canvasTex(128, 128, (c, w, h) => { const R = rng(11);
  c.fillStyle = '#f4f4f4'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const on = ((x + y) / 4) % 2, v = 228 + (on ? 18 : 0) + R() * 9 | 0; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(x, y, on ? 4 : 3, on ? 3 : 4); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 7); return t; })());
const fabrics = {};
function fabric(c, o = {}) {
  const k = c + JSON.stringify(o); if (fabrics[k]) return fabrics[k];
  const m = new THREE.MeshPhysicalMaterial({ map: weave(), bumpMap: weave(), bumpScale: .6, roughness: .92, sheen: .6, sheenRoughness: .7, sheenColor: new THREE.Color(shade(c, .25)), ...o });
  m.color = new THREE.Color(c); return fabrics[k] = m;
}
const LEG = '#2b2622', OAKLEG = '#b58a5c', OAKLEG2 = '#cfae84';
// a tapered round leg, splayed a little outward
function leg(g, x, z, h, c = LEG, r0 = .022, r1 = .014, splay = 0) {
  const me = add(g, new THREE.CylinderGeometry(r1, r0, h, 12), c, x, h / 2, z); me.rotation.z = -Math.sign(x) * splay; me.rotation.x = Math.sign(z) * splay; return me;
}

/* ---------------- living ---------------- */
function cornerSofa(g, w, d, it) {
  const F = fabric(it.color), C = fabric(shade(it.color, .05)), side = it.chaise === 'left' ? -1 : 1, S = .9, cw = .9, cx = side * (w / 2 - cw / 2);
  const zSeat = -d / 2 + S / 2, zCh = -d / 2 + S + (d - S) / 2 - .01;
  for (const [x, z] of [[-w / 2 + .08, -d / 2 + .08], [w / 2 - .08, -d / 2 + .08], [-side * (w / 2 - .08), -d / 2 + S - .08], [cx - cw / 2 + .08, d / 2 - .08], [cx + cw / 2 - .08, d / 2 - .08]]) leg(g, x, z, .1, LEG, .02, .016);
  rb(g, w, .22, S, .04, F, 0, .1, zSeat); rb(g, cw, .22, d - S + .02, .04, F, cx, .1, zCh);           // the frame: seat and chaise
  rb(g, w, .5, .17, .06, F, 0, .3, -d / 2 + .085);                                                     // back frame
  rb(g, .2, .5, S, .06, F, -side * (w / 2 - .1), .1, zSeat);                                           // the arm at the far end
  // seat cushions along the back, one long one on the chaise; back cushions leaning on the frame
  const iw = w - .2 - cw, n = 2, x0 = -side * (w / 2 - .2);
  for (let i = 0; i < n; i++) { const x = x0 + side * iw * (i + .5) / n;
    rb(g, iw / n - .015, .16, S - .19, .07, C, x, .31, -d / 2 + .17 + (S - .17) / 2);
    rb(g, iw / n - .03, .44, .2, .09, C, x, .4, -d / 2 + .25).rotation.x = -.16; }
  rb(g, cw - .04, .16, d - .19, .07, C, cx, .31, -d / 2 + .17 + (d - .17) / 2);
  rb(g, cw - .05, .44, .2, .09, C, cx, .4, -d / 2 + .25).rotation.x = -.16;
  // throw pillows: one by the arm, one in the corner
  const P1 = rb(g, .44, .42, .14, .1, fabric('#cdbb9c'), x0 + side * .32, .45, -d / 2 + .42); P1.rotation.set(-.3, side * .15, side * .06);
  const P2 = rb(g, .4, .38, .13, .1, fabric('#6e7d70'), cx - side * .05, .45, -d / 2 + .42); P2.rotation.set(-.3, -side * .2, -side * .05);
}

// a small two-seater: slim arms, two seat and two back cushions, a pillow in one corner
function sofa(g, w, d, it) {
  const F = fabric(it.color), C = fabric(shade(it.color, .05)), arm = .14, iw = w - 2 * arm;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(g, sx * (w / 2 - .08), sz * (d / 2 - .08), .14, OAKLEG, .022, .015, .08);
  rb(g, w, .2, d, .04, F, 0, .13, 0); rb(g, w, .5, .16, .06, F, 0, .3, -d / 2 + .08);
  for (const s of [-1, 1]) { rb(g, arm, .44, d - .02, .06, F, s * (w / 2 - arm / 2), .14, .01);
    rb(g, iw / 2 - .01, .15, d - .18, .06, C, s * iw / 4, .32, .08);
    rb(g, iw / 2 - .02, .42, .18, .08, C, s * iw / 4, .42, -d / 2 + .24).rotation.x = -.16; }
  rb(g, .4, .38, .13, .1, fabric('#cdbb9c'), iw / 2 - .22, .46, -d / 2 + .41).rotation.set(-.3, -.2, -.05);
}

function armchair(g, w, d, it) {
  const F = fabric(it.color), C = fabric(shade(it.color, .05));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(g, sx * (w / 2 - .07), sz * (d / 2 - .07), .17, OAKLEG, .022, .015, .08);
  rb(g, w, .18, d, .04, F, 0, .16, 0);
  for (const s of [-1, 1]) rb(g, .14, .42, d - .02, .06, F, s * (w / 2 - .07), .16, .01);
  rb(g, w, .52, .16, .06, F, 0, .3, -d / 2 + .08).rotation.x = -.1;
  rb(g, w - .3, .14, d - .24, .06, C, 0, .33, .06);
  rb(g, w - .3, .38, .15, .07, C, 0, .44, -d / 2 + .22).rotation.x = -.18;
}

function rug(g, w, d, it) {
  const key = 'rug' + it.color;
  const t = fabrics[key] || (fabrics[key] = canvasTex(512, 512 * d / w | 0, (c, W, H) => { const R = rng(5), base = new THREE.Color(it.color);
    c.fillStyle = it.color; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) { const k = (R() - .5) * .08; c.fillStyle = `rgba(${k > 0 ? 255 : 0},${k > 0 ? 255 : 0},${k > 0 ? 255 : 0},${Math.abs(k)})`; c.fillRect(R() * W, R() * H, 2, 2); }
    c.strokeStyle = '#' + base.clone().offsetHSL(0, 0, -.12).getHexString(); c.lineWidth = 6; c.strokeRect(22, 22, W - 44, H - 44); c.lineWidth = 2; c.strokeRect(34, 34, W - 68, H - 68); }));
  const me = rb(g, w, .012, d, .006, new THREE.MeshStandardMaterial({ map: t, roughness: 1 })); me.castShadow = false;
}

function plant(g, w, d, it) {
  const R = rng(Math.round((it.x || 1) * 97 + (it.z || 1) * 31));
  const pot = new THREE.LatheGeometry([[0, 0], [w * .3, 0], [w * .36, .05], [w * .4, .38], [w * .42, .4], [w * .4, .41], [w * .37, .39], [0, .37]].map(([x, y]) => new THREE.Vector2(x, y)), 32);
  add(g, pot, mat(it.color, { roughness: .6 }), 0, 0, 0); cyl(g, w * .37, w * .37, .01, '#3b2f25', 0, .375, 0, 24);
  const greens = ['#3f6b3a', '#4d7d44', '#5a8a4d', '#35602f'], leafG = new THREE.SphereGeometry(1, 10, 6), stemM = mat('#5d6b3c');
  for (let i = 0; i < 26; i++) {
    const a = R() * 6.28, up = .25 + R() * .9, len = .16 + R() * .12, h = .45 + R() * .75, reach = .05 + R() * .2;
    const piv = new THREE.Group(); piv.position.set(Math.cos(a) * reach * .3, h, Math.sin(a) * reach * .3); piv.rotation.y = -a; g.add(piv);
    const leaf = new THREE.Mesh(leafG, mat(greens[i % 4], { roughness: .55, side: THREE.DoubleSide })); leaf.scale.set(len * .45, .008, len); leaf.position.set(0, 0, len * .9); leaf.castShadow = true;
    const tilt = new THREE.Group(); tilt.rotation.x = -up; tilt.add(leaf); piv.add(tilt);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(.004, .006, h - .36, 4), stemM); st.position.set(piv.position.x / 2, .36 + (h - .36) / 2, piv.position.z / 2); g.add(st);
  }
}

/* ---------------- dining and kitchen ---------------- */
// their chairs: a thick boxy seat cushion and a tall straight back, all in dark blue woven fabric, on square light oak legs
function parsons(g, w, d, it) {
  const F = fabric(it.color), L = mat(OAKLEG2, { roughness: .6 }), s = .045, seat = .47, zb = -d / 2 + .05;
  for (const sx of [-1, 1]) rb(g, s, seat - .1, s, .004, L, sx * (w / 2 - .04), 0, d / 2 - .06);    // front legs, under the cushion
  for (const sx of [-1, 1]) rb(g, s, seat - .1, s, .004, L, sx * (w / 2 - .04), 0, zb);              // back legs, carried up inside the back
  rb(g, w, .12, d - .04, .035, F, 0, seat - .12, .02);                                                // the seat cushion
  const back = rb(g, w - .01, .52, .085, .03, F, 0, seat - .04, zb); back.rotation.x = -.05;         // the back, from under the seat to ~97 cm
}

// their table: solid light oak, the staves of the top running across its short side
let oakTopT = null;
const oakTop = () => oakTopT || (oakTopT = canvasTex(1024, 512, (c, W, H) => { const R = rng(7), n = 20, bw = W / n;
  for (let i = 0; i < n; i++) { const v = .92 + R() * .14; c.fillStyle = `rgb(${206 * v | 0},${181 * v | 0},${146 * v | 0})`; c.fillRect(i * bw, 0, bw + 1, H);
    for (let k = 0; k < 9; k++) { const x = i * bw + R() * bw, a = .04 + R() * .08; c.strokeStyle = `rgba(110,80,50,${a})`; c.lineWidth = .6 + R() * 1.4; c.beginPath(); c.moveTo(x, 0);
      for (let y = 0; y <= H; y += 32) c.lineTo(Math.min(i * bw + bw, Math.max(i * bw, x + Math.sin(y * .01 + k) * 1.5)), y); c.stroke(); }
    for (let k = 0; k < 14; k++) { c.fillStyle = `rgba(235,210,170,${.08 + R() * .1})`; c.fillRect(i * bw + R() * bw, R() * H, 2 + R() * 6, 1); }   // the oak's flecks
    c.fillStyle = 'rgba(90,65,40,.18)'; c.fillRect(i * bw, 0, 1, H); } }));   // the glue lines between staves
function diningTable(g, w, d, it) {
  const top = new THREE.MeshStandardMaterial({ map: oakTop(), roughness: .55 }), edge = mat(OAKLEG2, { roughness: .6 });
  add(g, new THREE.BoxGeometry(w, .035, d), [edge, edge, top, edge, edge, edge], 0, .7225, 0);   // top face: u along w, v along d, so the grain runs across
  rb(g, w - .2, .08, d - .16, .006, edge, 0, .625, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(g, .065, .625, .065, .006, edge, sx * (w / 2 - .12), 0, sz * (d / 2 - .1));
}

function barstool(g, w, d, it) {
  const M = mat('#2a2522', { metalness: .6, roughness: .4 }), S = mat(it.color, { roughness: .55 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(g, sx * .15, sz * .15, .66, M, .012, .011, .05);
  const ring = add(g, new THREE.TorusGeometry(.17, .008, 6, 4), M, 0, .26, 0); ring.rotation.set(Math.PI / 2, 0, Math.PI / 4);
  rb(g, .4, .07, .38, .03, S, 0, .64, 0);
  rb(g, .38, .2, .045, .02, S, 0, .74, -.18).rotation.x = -.12;
}

/* ---------------- bedrooms ---------------- */
function bed(g, w, d, it) {
  const base = fabric('#e2e0da'), head = fabric(it.color), duvet = fabric('#f4f2ed', { sheen: .3 }), pillow = fabric('#fbfaf7', { sheen: .3 }), throwM = fabric(w > 1.2 ? '#8f7a62' : '#7d8a8f');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(g, sx * (w / 2 - .08), sz * (d / 2 - .1), .07, LEG, .02, .018);
  rb(g, w, .28, d - .04, .03, base, 0, .06, .02);                                                     // the base
  rb(g, w - .03, .2, d - .12, .07, mat('#f7f6f2', { roughness: .9 }), 0, .32, .05);                   // the mattress
  rb(g, w + .1, 1.08, .1, .04, head, 0, .04, -d / 2 - .03);                                          // headboard
  const L = d * .7, zc = d / 2 - L / 2 + .02;                                                         // the duvet over the lower part
  rb(g, w + .04, .09, L, .045, duvet, 0, .5, zc);
  for (const s of [-1, 1]) rb(g, .03, .3, L, .015, duvet, s * (w / 2 + .03), .22, zc);
  rb(g, w + .1, .3, .03, .015, duvet, 0, .22, d / 2 + .04);
  rb(g, w + .05, .1, .16, .05, duvet, 0, .51, d / 2 - L + .1);                                       // folded back at the top
  const np = w > 1.2 ? 2 : 1, pw = (w - .12) / np;
  for (let i = 0; i < np; i++) { const p = rb(g, pw - .05, .17, .44, .085, pillow, -w / 2 + .06 + pw * (i + .5), .5, -d / 2 + .3); p.rotation.x = -.35; }
  if (np === 2) { const c = rb(g, .45, .34, .12, .08, fabric(it.color), 0, .56, -d / 2 + .5); c.rotation.x = -.35; }
  // a throw across the foot, over the edges
  rb(g, w + .12, .025, .5, .012, throwM, 0, .59, d / 2 - .34);
  for (const s of [-1, 1]) rb(g, .02, .3, .5, .01, throwM, s * (w / 2 + .055), .3, d / 2 - .34);
}

function nightstand(g, w, d, it) {
  const B = mat(it.color, { roughness: .5 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(g, sx * (w / 2 - .04), sz * (d / 2 - .04), .13, OAKLEG, .015, .012);
  rb(g, w, .38, d, .012, B, 0, .12, 0);
  rb(g, w - .04, .002, .004, .001, mat(shade(it.color, -.3)), 0, .3, d / 2);
  rb(g, .1, .012, .014, .006, mat('#8c8a86', { metalness: .7, roughness: .35 }), 0, .4, d / 2 + .005);
  // a small lamp and a book
  cyl(g, .05, .06, .02, '#2b2b2b', -w / 2 + .12, .5, -.04, 20); cyl(g, .008, .008, .22, '#2b2b2b', -w / 2 + .12, .52, -.04, 8);
  add(g, new THREE.CylinderGeometry(.08, .1, .13, 24, 1, true), mat('#efe9dc', { emissive: '#ffe7c2', emissiveIntensity: .35, side: THREE.DoubleSide }), -w / 2 + .12, .76, -.04);
  rb(g, .15, .025, .21, .004, mat('#7a3b34'), .08, .5, .04).rotation.y = .3;
}

/* ---------------- bathrooms ---------------- */
function toilet(g, w, d, it) {
  const C = mat('#f7f7f4', { roughness: .12 }), prof = [[0, .12], [.08, .121], [.13, .15], [.165, .22], [.18, .31], [.182, .38], [.175, .39], [0, .39]].map(([x, y]) => new THREE.Vector2(x, y));
  const bowl = add(g, new THREE.LatheGeometry(prof, 32), C, 0, 0, -d / 2 + .3); bowl.scale.z = 1.4;
  rb(g, .3, .25, .14, .05, C, 0, .14, -d / 2 + .07);                                                  // where it meets the wall
  const seat = add(g, new THREE.CylinderGeometry(.18, .18, .025, 32), mat('#fbfbf9', { roughness: .2 }), 0, .405, -d / 2 + .3); seat.scale.z = 1.4;
  rb(g, .24, .16, .012, .006, mat('#e4e4e1', { roughness: .3 }), 0, .92, -d / 2 + .006);
  for (const s of [-1, 1]) rb(g, .09, .11, .004, .003, mat('#cfcfcc', { roughness: .25 }), s * .05, .945, -d / 2 + .013);
}

// a built-in tub: a tiled apron, a rounded rim, and the basin drawn as the inside of a rounded box
function bathtub(g, w, d, it, h = .58) {
  const C = mat('#f7f7f4', { roughness: .12 }), rim = .07;
  for (const s of [-1, 1]) { rb(g, w, h, .03, .01, C, 0, 0, s * (d / 2 - .015)); rb(g, .03, h, d, .01, C, s * (w / 2 - .015), 0, 0); }
  for (const s of [-1, 1]) { rb(g, w, .03, rim, .014, C, 0, h - .03, s * (d / 2 - rim / 2)); rb(g, rim, .03, d, .014, C, s * (w / 2 - rim / 2), h - .03, 0); }
  const basin = new THREE.Mesh(new THREE.RoundedBoxGeometry(w - 2 * rim, h - .1, d - 2 * rim, 4, .12), new THREE.MeshStandardMaterial({ color: '#f7f7f4', roughness: .12, side: THREE.BackSide }));
  basin.position.set(0, .1 + (h - .1) / 2, 0); basin.receiveShadow = true; g.add(basin);
  cyl(g, .018, .018, .16, mat('#d8dadb', { metalness: .9, roughness: .2 }), 0, h, -d / 2 + .035, 12);   // the tap at the head end
}

/* ---------------- terrace and balcony ---------------- */
function outdoor(g, w, d, it, n) {
  const T = mat(it.color, { roughness: .7 }), C = fabric('#e6e1d6'), arm = .09;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rb(g, .06, .3, .06, .01, T, sx * (w / 2 - .03), 0, sz * (d / 2 - .03));
  for (const s of [-1, 1]) rb(g, arm, .06, d, .02, T, s * (w / 2 - arm / 2), .58, 0);
  for (let i = 0; i < 4; i++) rb(g, w - 2 * arm, .025, (d - .1) / 4 - .015, .008, T, 0, .28, -d / 2 + .05 + (d - .1) * (i + .5) / 4);  // slatted seat
  rb(g, w, .06, .05, .015, T, 0, .64, -d / 2 + .025); rb(g, w, .04, .05, .012, T, 0, .3, -d / 2 + .025);
  const iw = (w - 2 * arm) / n;
  for (let i = 0; i < n; i++) { const x = -w / 2 + arm + iw * (i + .5);
    rb(g, iw - .015, .12, d - .12, .05, C, x, .31, .04);
    rb(g, iw - .03, .4, .15, .07, C, x, .4, -d / 2 + .12).rotation.x = -.2; }
}

function planter(g, w, d, it) {
  const R = rng(Math.round((it.x || 1) * 53 + (it.z || 1) * 17)), greens = ['#3f6b3a', '#4d7d44', '#5a8a4d', '#456f3c', '#6b8f52'];
  rb(g, w, .5, d, .02, mat(it.color, { roughness: .8 }), 0, 0, 0);
  rb(g, w - .06, .015, d - .06, .005, '#3b2f25', 0, .5, 0);
  const geo = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 22; i++) { const r = .07 + R() * .09, x = (R() - .5) * (w - .16), z = (R() - .5) * (d - .1), y = .5 + r * .6 + R() * .22;
    const m = add(g, geo, mat(greens[i % 5], { roughness: .9, flatShading: true }), x, y, z); m.scale.set(r, r * (.8 + R() * .5), r); m.rotation.set(R() * 3, R() * 3, 0); }
}

function chair(g, w, d, it) {
  const c = it.color || '#262626', M = mat(c, { roughness: .5 }), F = fabric(shade(c, .35));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) leg(g, sx * .19, sz * .19, .45, M, .014, .012, .03);
  rb(g, .45, .04, .43, .015, M, 0, .44, 0); rb(g, .4, .03, .38, .012, F, 0, .48, .01);
  rb(g, .43, .26, .025, .01, M, 0, .62, -.205).rotation.x = -.1;
  for (const s of [-1, 1]) rb(g, .025, .38, .025, .008, M, s * .19, .45, -.2);
}

const OVER = {
  cornersofa: cornerSofa, sofa, armchair, rug, plant, parsons, dining: diningTable, barstool,
  bed90: bed, bed160: bed, bed180: bed, nightstand, toilet, bathtub, planter, chair,
  outsofa: (g, w, d, it) => outdoor(g, w, d, it, 2), outchair: (g, w, d, it) => outdoor(g, w, d, it, 1),
};
for (const k in OVER) if (CAT[k]) CAT[k].build = OVER[k];
