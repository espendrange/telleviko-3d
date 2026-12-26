// The bathrooms as the prospectus dresses them (page 24): deep green terry towels and robe, green glass soap
// bottles with brass pumps, a candle, a trailing plant on a black wire shelf, a rattan basket, black fittings, and
// a mirror that reflects the room. Same rules as the other catalogues: build(g, w, d, it) stands on y = 0 (or on it.y),
// the front faces +z, the back is against the wall.
import * as THREE from '../engine/three.js';
import { mat, canvasTex } from '../engine/materials.js';
import { add, cyl } from '../engine/geometry.js';
import { rng } from '../engine/util.js';
import { CAT, ctx } from './telleviko.js';

const BLACK = mat('#1d1d1f', { roughness: .45, metalness: .5 }), BRASS = mat('#c9a24a', { metalness: 1, roughness: .28 });
const GREEN = '#1f4a33';

// terry towelling: soft loops, as colour and relief
let terryT = null;
const terry = () => terryT || (terryT = (() => { const t = canvasTex(128, 128, (c, w, h) => { const R = rng(31);
  c.fillStyle = '#d8d8d8'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2200; i++) { const v = 170 + R() * 85 | 0; c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.arc(R() * w, R() * h, .8 + R() * 1.4, 0, 6.283); c.fill(); }
  for (let y = 0; y < h; y += 16) { c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(0, y, w, 2); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t; })());
const towelM = c => new THREE.MeshPhysicalMaterial({ color: c, map: terry(), bumpMap: terry(), bumpScale: 1.2, roughness: 1, sheen: .8, sheenRoughness: .9, sheenColor: new THREE.Color('#6f9a80') });

// a cloth hanging over a bar: two layers with a rounded fold on top
function drape(g, w, h, m, x, y, z) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, -h); s.lineTo(-w / 2, -h); s.lineTo(-w / 2, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: true, bevelThickness: .006, bevelSize: .006, bevelSegments: 2 });
  for (const dz of [-.022, .012]) add(g, geo, m, x, y, z + dz);
  const fold = add(g, new THREE.CylinderGeometry(.022, .022, w + .01, 16), m, x, y, z); fold.rotation.z = Math.PI / 2;
}

const X = {
  // a black towel bar with a folded towel over it, and a hand towel
  towels: { name: 'Towel bar with towels', grp: 'Bath', w: .6, d: .1, h: 1.1, pass: true, flat: true, col: GREEN, build(g, w, d, it) {
    const y = it.bar || 1.05, z = -d / 2 + .06, m = towelM(it.color);
    for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(.02, .04, .06), BLACK, s * w / 2, y, -d / 2 + .03);
    const bar = add(g, new THREE.CylinderGeometry(.009, .009, w, 12), BLACK, 0, y, z); bar.rotation.z = Math.PI / 2;
    drape(g, w * .62, .55, m, -w * .12, y, z); drape(g, w * .3, .36, m, w * .3, y, z + .006); } },
  // a bathrobe on a black hook: shoulders, body flaring a little, sleeves, belt
  robe: { name: 'Bathrobe on a hook', grp: 'Bath', w: .55, d: .2, h: 1.8, pass: true, flat: true, col: GREEN, build(g, w, d, it) {
    const m = towelM(it.color), top = 1.72, z = -d / 2 + .1;
    add(g, new THREE.BoxGeometry(.05, .05, .05), BLACK, 0, top + .06, -d / 2 + .025); add(g, new THREE.BoxGeometry(.012, .012, .07), BLACK, 0, top + .04, -d / 2 + .06);
    const prof = [[.0, 0], [.18, .02], [.22, .1], [.21, .3], [.2, .6], [.22, .9], [.25, 1.05], [.2, 1.07], [0, 1.07]].map(([r, y]) => new THREE.Vector2(r, y));
    const body = add(g, new THREE.LatheGeometry(prof, 28), m, 0, top - 1.07, z); body.scale.set(1, 1, .38); body.rotation.x = Math.PI;
    body.position.y = top; body.position.z = z;
    for (const s of [-1, 1]) { const sl = add(g, new THREE.CylinderGeometry(.06, .075, .58, 14), m, s * .2, top - .38, z + .03); sl.rotation.z = s * .1; }
    add(g, new THREE.CylinderGeometry(.24, .24, .05, 24), m, 0, top - .55, z).scale.set(1, 1, .42);
    const tie = add(g, new THREE.BoxGeometry(.05, .32, .02), m, .1, top - .72, z + .1); tie.rotation.z = .12;
    const col = add(g, new THREE.TorusGeometry(.12, .035, 10, 24, Math.PI), m, 0, top - .06, z + .03); col.rotation.z = Math.PI; } },
  // green glass soap and lotion with brass pumps, and a candle in green glass, on the basin's top (it.y)
  soaps: { name: 'Soap bottles and candle', grp: 'Bath', w: .3, d: .1, h: .2, pass: true, flat: true, col: '#1d5a3c', build(g, w, d, it) {
    const glassM = new THREE.MeshPhysicalMaterial({ color: it.color, roughness: .08, metalness: 0, clearcoat: 1, transparent: true, opacity: .86 });
    for (const [x, h, r] of [[-.11, .15, .032], [-.04, .11, .03]]) { add(g, new THREE.CylinderGeometry(r, r, h, 20), glassM, x, h / 2, 0); cyl(g, .012, .014, .03, BRASS, x, h, 0, 12); const sp = add(g, new THREE.BoxGeometry(.008, .008, .035), BRASS, x, h + .03, .015); sp.rotation.x = .2; }
    add(g, new THREE.CylinderGeometry(.035, .032, .075, 20), glassM, .1, .0375, 0);
    add(g, new THREE.SphereGeometry(.008, 8, 6), mat('#ffd9a0', { emissive: '#ffb050', emissiveIntensity: 2.5 }), .1, .085, 0); } },
  // a black wire shelf on the wall with a bowl, and a plant trailing over its edge
  plantshelf: { name: 'Wall shelf with trailing plant', grp: 'Bath', w: .42, d: .24, h: .3, pass: true, flat: true, col: '#4f8a3a', build(g, w, d, it) {
    const y = it.at || 1.55, R = rng(41), leafM = mat(it.color, { roughness: .6, side: THREE.DoubleSide }), leaf2 = mat('#7fae52', { roughness: .6, side: THREE.DoubleSide });
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(g, new THREE.BoxGeometry(.008, .25, .008), BLACK, sx * w / 2, y + .125, sz * d / 2 - (sz < 0 ? 0 : .01));
    for (const yy of [y, y + .25]) { for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(w, .008, .008), BLACK, 0, yy, s * (d / 2 - .005)); for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(.008, .008, d), BLACK, s * w / 2, yy, 0); }
    const bowl = add(g, new THREE.SphereGeometry(.13, 20, 10, 0, 6.283, Math.PI / 2, Math.PI / 2), mat('#1e1e1e', { roughness: .5, side: THREE.DoubleSide }), 0, y + .13, 0); bowl.scale.y = .8;
    // spider-plant tufts upward, and long runners hanging down past the shelf
    for (let i = 0; i < 48; i++) { const a = R() * 6.283, L = .14 + R() * .18, l = add(g, new THREE.PlaneGeometry(.009, L), R() < .5 ? leafM : leaf2, Math.cos(a) * .05, y + .13 + L / 2 * .8, Math.sin(a) * .05); l.rotation.set(Math.sin(a) * .7, a, Math.cos(a) * .7); }
    for (let k = 0; k < 9; k++) { const a = R() * 6.283, x0 = Math.cos(a) * .12, z0 = Math.sin(a) * .1 + .02, len = .25 + R() * .45;
      for (let j = 0; j < 14; j++) { const t = j / 13, l = add(g, new THREE.PlaneGeometry(.012, .09), R() < .5 ? leafM : leaf2, x0 * (1 + t * .5), y + .1 - t * len, z0 + t * .04); l.rotation.set(R() - .5, R() * 6, R() - .5); } } } },
  // a lidded rattan basket on the floor
  basket: { name: 'Rattan basket', grp: 'Bath', w: .34, d: .34, h: .42, round: true, col: '#a87444', build(g, w, d, it) {
    const t = canvasTex(64, 64, (c, W, H) => { c.fillStyle = '#8f5f34'; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) { c.fillStyle = (x + y) / 8 % 2 ? '#c08a55' : '#a87444'; c.beginPath(); c.ellipse(x + 4, y + 4, 4, 3, 0, 0, 6.283); c.fill(); } });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 4); const m = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2, roughness: .95 });
    add(g, new THREE.CylinderGeometry(w / 2, w / 2 * .92, .36, 28), m, 0, .18, 0); add(g, new THREE.CylinderGeometry(w / 2 + .01, w / 2 + .01, .04, 28), m, 0, .38, 0); add(g, new THREE.SphereGeometry(.025, 10, 8), m, 0, .41, 0); } },
  // a black toilet brush in its holder
  brush: { name: 'Toilet brush', grp: 'Bath', w: .1, d: .1, h: .4, round: true, pass: true, col: '#1d1d1f', build(g, w, d, it) {
    cyl(g, .045, .042, .14, BLACK, 0, 0, 0, 20); cyl(g, .007, .007, .26, BLACK, 0, .14, 0, 8); } },
};
// HTH's cabinets, after their working drawings: everything hangs with its underside 254 up, on small round knobs
const LO = .254, KNOB = mat('#c9c9c6', { metalness: .8, roughness: .3 }), CERAMIC = mat('#f7f7f4', { roughness: .12 }), GREY = mat('#d9d8d3', { roughness: .5 });
const slabAt = (g, sx, sy, sz, m, x, y, z) => { const me = add(g, new THREE.BoxGeometry(sx, sy, sz), m, x, y + sy / 2, z); return me; };
const knob = (g, x, y, z) => { const k = add(g, new THREE.CylinderGeometry(.013, .01, .022, 18), KNOB, x, y, z + .011); k.rotation.x = Math.PI / 2; };
// a cabinet w wide from y0 to y1, its fronts cut at the heights in cuts; knobs: [x, y]
function cabinet(g, w, d, c, y0, y1, cuts, knobs) {
  const M = mat(c, { roughness: .6, ...(c === '#f1f0ec' ? {} : { detail: 'wood' }) }), J = mat('#4a4640', { roughness: .9 }), zf = d / 2 - .019, ys = [y0, ...cuts, y1];
  slabAt(g, w, y1 - y0, d - .019, M, 0, y0, -.0095); slabAt(g, w - .004, y1 - y0 - .004, .004, J, 0, y0 + .002, zf);
  for (let i = 0; i < ys.length - 1; i++) slabAt(g, w, ys[i + 1] - ys[i] - .004, .017, M, 0, ys[i] + .002, zf + .0105);
  for (const [x, y] of knobs) knob(g, x, y, d / 2); }
// the vanity: two drawers (256 over 320) under a basin 836 wide with its top 850 up, and over it a mirror cabinet with two doors,
// 704 high from it.mirror up, a light along its top. The mirrors reflect the room, rendered only while you stand near them
X.vanity = { name: 'Vanity with basin and mirror cabinet', grp: 'Bath', w: .8, d: .497, h: .85, col: '#f1f0ec', build(g, w, d, it) {
  cabinet(g, w, d - .012, it.color, LO, .83, [.574], [[0, .79], [0, .535]]);
  // the basin: a slab with a shallow rectangular bowl let into it
  const bw = .5, bd = .3, W = w + .036, bz = .03, y = .83, t = .02;
  for (const s of [-1, 1]) slabAt(g, (W - bw) / 2, t, d, CERAMIC, s * (W + bw) / 4, y, 0);
  slabAt(g, bw, t, d / 2 + bz - bd / 2, CERAMIC, 0, y, (-d / 2 + bz - bd / 2) / 2); slabAt(g, bw, t, d / 2 - bz - bd / 2, CERAMIC, 0, y, (d / 2 + bz + bd / 2) / 2);
  slabAt(g, bw, .003, bd, mat('#e4e5e2', { roughness: .15 }), 0, y + .001, bz); add(g, new THREE.CylinderGeometry(.02, .02, .003, 20), KNOB, 0, y + .005, bz);
  cyl(g, .012, .015, .18, BRASS, 0, .85, -d / 2 + .05, 12); slabAt(g, .015, .015, .13, BRASS, 0, 1.02, -d / 2 + .105);
  const y0 = it.mirror || 1.29, h = .704, md = .17, zm = -d / 2 + md; slabAt(g, w, h, md - .002, GREY, 0, y0, -d / 2 + md / 2 - .001);
  const mirror = new THREE.Reflector(new THREE.PlaneGeometry(w - .004, h - .004), { textureWidth: 512, textureHeight: 512, color: 0xd8dde0, clipBias: .003 });
  mirror.position.set(0, y0 + h / 2, zm + .001); g.add(mirror);
  const draw = mirror.onBeforeRender, V = new THREE.Vector3();   // each reflection is a second render of the scene: skip it from other rooms
  mirror.onBeforeRender = (r, s, c, ...a) => { mirror.getWorldPosition(V); if (c.position.distanceTo(V) < 3.5) draw.call(mirror, r, s, c, ...a); };
  slabAt(g, .003, h, .002, mat('#3a3a3a'), 0, y0, zm + .003);   // where its two doors meet
  slabAt(g, w, .018, md + .03, mat('#2a2a2b', { roughness: .4, metalness: .4 }), 0, y0 + h + .012, -d / 2 + (md + .03) / 2); slabAt(g, w - .04, .006, .02, mat('#fffaf0', { emissive: '#fff6e6', emissiveIntensity: 2 }), 0, y0 + h + .006, zm + .015); } };
// the tall cabinet beside it: two doors, 1728 high, the knobs on the vanity's side
X.bathtall = { name: 'Tall bathroom cabinet', grp: 'Bath', w: .4, d: .339, h: 1.98, col: '#f1f0ec', build(g, w, d, it) { const m = 1.13; cabinet(g, w, d, it.color, LO, 1.982, [m], [[-w / 2 + .04, m + .04], [-w / 2 + .04, m - .04]]); } };
for (const k in X) CAT[k] = X[k];
export { ctx };
