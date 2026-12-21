// Small things that make the flat a home: books, a vase of dried stems, a fruit bowl, candles on a tray, a trailing
// plant, a throw on the bed. Same rules as the other catalogues: build(g, w, d, it) stands on y = 0, the front faces +z;
// place one on a table with it.y (the table's height).
import * as THREE from '../engine/three.js';
import { mat } from '../engine/materials.js';
import { add } from '../engine/geometry.js';
import { rng } from '../engine/util.js';
import { CAT } from './furniture.js';

const box = (g, w, h, d, m, x, y, z) => add(g, new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z);
const BOOKS = ['#2f4a5a', '#b9a27f', '#7a3b2e', '#d9d3c4', '#3e5a45', '#c58b5a', '#1f2328', '#9aa5a0'];

const X = {
  // a stack of coffee-table books, a little turned on each other
  books: { name: 'Book stack', grp: 'Decor', w: .32, d: .25, h: .12, pass: true, flat: true, col: '#2f4a5a', build(g, w, d, it) {
    const R = rng(Math.round((it.x || 1) * 71 + (it.z || 1) * 13)), n = it.n || 3; let y = 0;
    for (let i = 0; i < n; i++) { const t = .025 + R() * .025, s = 1 - i * .08, b = box(g, w * s, t, d * s, mat(BOOKS[(R() * BOOKS.length) | 0], { roughness: .7 }), 0, y, 0); b.rotation.y = (R() - .5) * .3; y += t; } } },
  // a matte ceramic vase with dried stems and pale plumes
  vase: { name: 'Vase with dried stems', grp: 'Decor', w: .16, d: .16, h: .6, pass: true, flat: true, col: '#d8d0c2', build(g, w, d, it) {
    const prof = [[0, 0], [.05, 0], [.075, .06], [.08, .14], [.06, .22], [.035, .26], [.04, .28]].map(([x, y]) => new THREE.Vector2(x * w / .16, y * (it.tall ? 1.6 : 1)));
    add(g, new THREE.LatheGeometry(prof, 28), mat(it.color, { roughness: .9 }), 0, 0, 0);
    const top = prof[prof.length - 1].y, stem = mat('#a88d64', { roughness: 1 }), plume = mat('#e6dcc6', { roughness: 1 }), R = rng(5);
    for (let i = 0; i < 9; i++) { const h = .25 + R() * .3, a = R() * 6.3, lean = .12 + R() * .2, s = new THREE.Group(); s.position.y = top - .05; s.rotation.set(Math.cos(a) * lean, 0, Math.sin(a) * lean); g.add(s);
      add(s, new THREE.CylinderGeometry(.002, .003, h, 4), stem, 0, h / 2, 0); if (i % 2 === 0) add(s, new THREE.SphereGeometry(.03, 8, 6), plume, 0, h + .04, 0).scale.set(.6, 1.8, .6); } } },
  // a shallow bowl with oranges and green apples
  bowl: { name: 'Fruit bowl', grp: 'Decor', w: .32, d: .32, h: .14, pass: true, flat: true, col: '#e9e4da', build(g, w, d, it) {
    const r = w / 2; add(g, new THREE.LatheGeometry([[0, 0], [r * .45, 0], [r * .85, .04], [r, .08], [r * .96, .085], [r * .8, .045], [0, .03]].map(([x, y]) => new THREE.Vector2(x, y)), 32), mat(it.color, { roughness: .5 }), 0, 0, 0);
    const R = rng(9); for (let i = 0; i < 6; i++) { const a = i * 1.1 + R(), q = i < 5 ? r * .45 : 0, o = i % 3 === 2;
      add(g, new THREE.SphereGeometry(o ? .036 : .04, 16, 12), mat(o ? '#8fb14a' : '#e8862a', { roughness: .55 }), Math.cos(a) * q, .07 + (i === 5 ? .05 : 0), Math.sin(a) * q); } } },
  // three pillar candles on a round tray
  candles: { name: 'Candles on a tray', grp: 'Decor', w: .26, d: .26, h: .16, pass: true, flat: true, col: '#2b2724', build(g, w, d, it) {
    add(g, new THREE.CylinderGeometry(w / 2, w / 2, .015, 32), mat(it.color, { roughness: .4, metalness: .3 }), 0, .0075, 0);
    const wax = mat('#f3ede2', { roughness: .7 }); for (const [x, z, h] of [[-.05, -.03, .14], [.05, -.02, .1], [0, .06, .07]]) add(g, new THREE.CylinderGeometry(.035, .035, h, 20), wax, x, .015 + h / 2, z); } },
  // a small pot with a plant trailing over its edge, for a shelf or a sill
  trailing: { name: 'Trailing plant', grp: 'Decor', w: .2, d: .2, h: .3, pass: true, flat: true, col: '#e3ddd2', build(g, w, d, it) {
    add(g, new THREE.CylinderGeometry(.08, .06, .13, 20), mat(it.color, { roughness: .8 }), 0, .065, 0);
    const R = rng(Math.round((it.x || 1) * 31)), leaf = [mat('#3f6b3a', { roughness: .8 }), mat('#5a8a4d', { roughness: .8 })];
    for (let i = 0; i < 70; i++) { const a = R() * 6.3, out = R(), y = out < .5 ? .13 + R() * .12 : .13 - (out - .5) * (it.drop || .5), q = out < .5 ? R() * .07 : .08 + R() * .03;
      add(g, new THREE.SphereGeometry(.018 + R() * .01, 6, 4), leaf[i % 2], Math.cos(a) * q, y, Math.sin(a) * q).scale.set(1, .4, 1); } } },
  // a knitted throw folded across the foot of a bed
  throw: { name: 'Throw', grp: 'Decor', w: 1.5, d: .5, h: .05, pass: true, flat: true, col: '#c9b8a0', build(g, w, d, it) {
    const m = mat(it.color, { roughness: 1, detail: 'fabric' }); box(g, w, .03, d, m, 0, 0, 0);
    for (const s of [-1, 1]) { const f = box(g, .03, .28, d, m, s * (w / 2 + .01), -.27, 0); f.castShadow = false; } } },
};
for (const k in X) CAT[k] = X[k];
