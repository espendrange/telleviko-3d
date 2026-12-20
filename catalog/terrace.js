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
    const m = mat(it.color, { roughness: .85 }), y = 2.45;
    for (const z of [-d / 2 + .06, 0, d / 2 - .06]) box(g, .1, y, .1, m, w / 2 - .06, 0, z);
    for (const x of [-w / 2 + .05, w / 2 - .06]) box(g, .08, .2, d, m, x, y - .2, 0);
    for (let z = -d / 2 + .1; z <= d / 2 - .05; z += .45) box(g, w, .14, .045, m, 0, y, z); } },
};
for (const k in X) CAT[k] = X[k];
