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
for (const k in X) CAT[k] = X[k];

// the vanity's mirror reflects the room, rendered only while you stand near it; LED strips both sides
const plain = CAT.vanity.build;
CAT.vanity.build = (g, w, d, it) => {
  plain(g, w, d, it);
  g.traverse(o => { if (o.isMesh && o.position.y > 1.1) o.visible = false; });   // the plain build's metal slab and strips
  const mirror = new THREE.Reflector(new THREE.PlaneGeometry(w - .01, .79), { textureWidth: 512, textureHeight: 512, color: 0xd8dde0, clipBias: .003 });
  mirror.position.set(0, 1.15, -d / 2 + .022); g.add(mirror);
  const draw = mirror.onBeforeRender, P = new THREE.Vector3();   // each reflection is a second render of the scene: skip it from other rooms
  mirror.onBeforeRender = (r, s, c, ...a) => { mirror.getWorldPosition(P); if (c.position.distanceTo(P) < 3.5) draw.call(mirror, r, s, c, ...a); };
  for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(.025, .66, .004), mat('#fffaf0', { emissive: '#fff6e6', emissiveIntensity: 2 }), s * (w / 2 - .07), 1.15, -d / 2 + .025);
};
export { ctx };
