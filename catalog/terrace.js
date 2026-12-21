// The roof terrace of H2-402 as its drawing has it: two sun loungers and a pergola of slats over the living room's
// glazing. Same rules as the other catalogues: build(g, w, d, it) stands on y = 0, the front faces +z.
import * as THREE from '../engine/three.js';
import { mat } from '../engine/materials.js';
import { add } from '../engine/geometry.js';
import { CAT } from './telleviko.js';

const box = (g, w, h, d, m, x, y, z) => add(g, new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z);

const X = {
  // a teak lounger with a cushion, its back raised at the head end (-z)
  lounger: { name: 'Sun lounger', grp: 'Outdoor', w: .7, d: 1.95, h: .75, col: '#a58b6d', build(g, w, d, it) {
    const wood = mat(it.color, { roughness: .8 }), pad = mat('#e6e0d4', { roughness: 1 }), back = .62;
    for (const sx of [-1, 1]) { box(g, .05, .3, d, wood, sx * (w / 2 - .03), .02, 0); for (const sz of [-1, 1]) box(g, .05, .05, .05, wood, sx * (w / 2 - .03), 0, sz * (d / 2 - .05)); }
    box(g, w - .08, .03, d - back, wood, 0, .3, back / 2); box(g, w - .1, .06, d - back - .04, pad, 0, .33, back / 2);
    const b = new THREE.Group(); b.position.set(0, .33, -d / 2 + back); b.rotation.x = -.85; g.add(b);
    box(b, w - .08, .03, back, wood, 0, 0, -back / 2); box(b, w - .1, .06, back - .04, pad, 0, .03, -back / 2); } },
  // a pergola: posts on its open (+x) side, beams on both long sides, slats across at 45 cm, 2.45 m up
  pergola: { name: 'Pergola', grp: 'Outdoor', w: 2.9, d: 6.1, h: 2.6, pass: true, flat: true, col: '#6e5a48', build(g, w, d, it) {
    const m = mat(it.color, { roughness: .85 }), y = 2.4, px = w / 2 - .45;
    for (const z of [-d / 2 + .3, 0, d / 2 - .3]) box(g, .12, y, .12, m, px, 0, z);
    box(g, .1, .24, d, m, -w / 2 + .05, y - .1, 0); box(g, .12, .24, d, m, px, y - .1, 0);
    for (let z = -d / 2 + .1; z <= d / 2 - .05; z += .6) box(g, w, .22, .08, m, 0, y + .14, z);
    // it.flowers: a climbing bougainvillea-like plant over the corner at -z
    if (it.flowers) { let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, leaf = mat('#3f6a2e', { roughness: 1 }), fl = [mat('#c060c8', { roughness: .9 }), mat('#d58ad8', { roughness: .9 }), mat('#a04fb0', { roughness: .9 })];
      for (let i = 0; i < 160; i++) { const x = px + (r() - .35) * 1.3, z = -d / 2 + .3 + (r() - .5) * 1.0, yy = y + .12 + r() * .3 - (i < 50 ? r() * 1.9 : 0); add(g, new THREE.IcosahedronGeometry(.035 + r() * .045, 0), i % 5 < 3 ? leaf : fl[i % 3], x, yy, z); } } } },
  // a hanging egg chair (the render's): rattan shell open at the front, grey cushion, on a curved stand from behind
  eggchair: { name: 'Hanging egg chair', grp: 'Outdoor', w: 1.0, d: 1.0, h: 2.0, col: '#b58a55', build(g, w, d, it) {
    const steel = mat('#3a3b3d', { roughness: .4, metalness: .6 }), cane = mat(it.color, { roughness: .9, side: THREE.DoubleSide, transparent: true, opacity: .9 }), pad = mat('#b9b9b6', { roughness: 1 });
    add(g, new THREE.CylinderGeometry(.42, .42, .03, 28), steel, 0, .015, .02);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, .03, -.38), new THREE.Vector3(0, 1.2, -.5), new THREE.Vector3(0, 1.85, -.3), new THREE.Vector3(0, 1.95, 0)]);
    add(g, new THREE.TubeGeometry(curve, 24, .025, 8), steel, 0, 0, 0);
    add(g, new THREE.CylinderGeometry(.008, .008, .32, 6), steel, 0, 1.79, 0);
    const shell = add(g, new THREE.SphereGeometry(.5, 28, 18, Math.PI * .35, Math.PI * 1.3, 0, Math.PI * .9), cane, 0, 1.0, 0); shell.rotation.y = Math.PI; shell.scale.set(1, 1.15, .9);
    add(g, new THREE.SphereGeometry(.36, 20, 12), pad, 0, .82, -.04).scale.set(1, .45, .95);
    add(g, new THREE.SphereGeometry(.2, 16, 10), mat('#5c5f63', { roughness: 1 }), .08, 1.05, -.22).scale.set(1, .8, .5); } },
  // a kettle grill on a cart with a shelf
  bbq: { name: 'Kettle grill', grp: 'Outdoor', w: 1.1, d: .6, h: 1.05, col: '#1e1f21', build(g, w, d, it) {
    const k = mat(it.color, { roughness: .35, metalness: .3 }), steel = mat('#a7aaad', { roughness: .4, metalness: .6 }), shelf = mat('#e9e9e6', { roughness: .7 });
    for (const [x, z] of [[-.45, -.22], [-.45, .22], [.2, -.22], [.2, .22]]) add(g, new THREE.CylinderGeometry(.018, .018, .75, 8), steel, x, .375, z);
    box(g, .75, .03, .5, shelf, -.12, .1, 0); box(g, .4, .03, .5, shelf, -.33, .75, 0);
    add(g, new THREE.SphereGeometry(.3, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), k, .2, .95, 0);
    add(g, new THREE.SphereGeometry(.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), k, .2, .96, 0).scale.y = .8;
    add(g, new THREE.CylinderGeometry(.04, .04, .03, 12), steel, .2, 1.2, 0); } },
  // a big pale planter with ornamental grass, its plumes buff at the tips
  grassplanter: { name: 'Planter with grass', grp: 'Outdoor', w: .7, d: .7, h: 1.6, col: '#d8d6d0', build(g, w, d, it) {
    box(g, w, .6, d, mat(it.color, { roughness: .9 }), 0, 0, 0); box(g, w - .06, .015, d - .06, mat('#4a3b2e', { roughness: 1 }), 0, .6, 0);
    const blade = mat('#8f9a5c', { roughness: 1, side: THREE.DoubleSide }), plume = mat('#d8cba4', { roughness: 1, side: THREE.DoubleSide });
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) { const h = .6 + r() * .55, p = new THREE.Group(); p.position.set((r() - .5) * (w - .15), .61, (r() - .5) * (d - .15)); p.rotation.set((r() - .5) * .7, r() * 6.3, (r() - .5) * .7); g.add(p);
      add(p, new THREE.PlaneGeometry(.025, h), blade, 0, h / 2, 0); if (i % 3 === 0) add(p, new THREE.PlaneGeometry(.06, .3), plume, 0, h + .1, 0); } } },
  // a low round table, a slice of wood on a dark base
  roundtable: { name: 'Round coffee table', grp: 'Outdoor', w: .7, d: .7, h: .4, col: '#b8916a', build(g, w, d, it) {
    add(g, new THREE.CylinderGeometry(w / 2, w / 2 - .02, .07, 32), mat(it.color, { roughness: .7 }), 0, .36, 0); add(g, new THREE.CylinderGeometry(.08, .14, .33, 16), mat('#3a3633', { roughness: .6 }), 0, .165, 0); } },
  // a square upholstered pouf
  pouf: { name: 'Pouf', grp: 'Outdoor', w: .75, d: .75, h: .4, col: '#d4ccbd', build(g, w, d, it) { box(g, w, .4, d, mat(it.color, { roughness: 1 }), 0, 0, 0); } },
};
for (const k in X) CAT[k] = X[k];
