// Pieces the Rådal catalogue (furniture.js) lacks, in the look of the Telleviko prospectus (November 2026):
// an L sofa, a rattan lounge chair, the HTH kitchen ("glatt beige") and the bathroom fittings.
// Same rules as furniture.js: build(g, w, d, it) stands on y = 0, the front faces +z.
import * as THREE from '../engine/three.js';
import { mat, shade, canvasTex, WHITE, CHROME } from '../engine/materials.js';
import { add, box, cyl, legs4, tube } from '../engine/geometry.js';
import { CAT, ctx } from './furniture.js';
// a vertical fade, white at the top to nothing at the bottom, for light washing down a surface
let _glow; const glowTex = () => { if (_glow) return _glow; const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 4, 128);
  _glow = new THREE.CanvasTexture(c); _glow.colorSpace = THREE.SRGBColorSpace; return _glow; };

const TOP = '#8d8b86', TOPM = mat('#8d8b86', { roughness: .32 }), STEEL_ = '#9fa4a6', CERAMIC = mat('#f7f7f4', { roughness: .15 });
const handle = (g, x, y, z, w = .16) => box(g, w, .012, .02, '#8c8a86', x, y, z);
const glass = () => new THREE.MeshPhysicalMaterial({ color: '#eef4f5', transparent: true, opacity: .18, roughness: .05 });

// it.chaise: 'right' (default) or 'left' end of the sofa, seen from the front, carries a chaise of the given depth
function cornerSofa(g, w, d, it) {
  const c = it.color, seat = .88, cw = .85, side = it.chaise === 'left' ? -1 : 1, cx = side * (w / 2 - cw / 2);
  legs4(g, w - .1, d - .1, .08, '#2b2622', .02, .05);
  const z0 = -d / 2 + seat / 2;
  box(g, w, .3, seat, c, 0, .08, z0); box(g, w, .42, .2, c, 0, .38, -d / 2 + .1);              // seat and back along the back
  box(g, cw, .3, d - seat, c, cx, .08, z0 + seat / 2 + (d - seat) / 2);                          // the chaise
  box(g, .16, .2, seat, c, -side * (w / 2 - .08), .38, z0);                                       // arm at the far end
  const cush = shade(c, .06), n = 3, iw = w - .16 - cw;
  for (let i = 0; i < n; i++) { const x = -side * (w / 2 - .16) + side * iw * (i + .5) / n; box(g, iw / n - .03, .1, seat - .26, cush, x, .38, z0 + .06); box(g, iw / n - .05, .34, .13, cush, x, .44, -d / 2 + .27).rotation.x = -.12; }
  box(g, cw - .04, .1, d - .26, cush, cx, .38, .06); box(g, cw - .06, .34, .13, cush, cx, .44, -d / 2 + .27).rotation.x = -.12;
}

// the render's lounge chair: a low teak frame, sloping arms, seat and back of woven cane on the frame
let caneT = null;
const caneTex = () => caneT || (caneT = (() => { const t = canvasTex(128, 128, (c, w, h) => {
  c.fillStyle = '#5b4128'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { const on = ((x + y) / 16) % 2;
    const g = on ? c.createLinearGradient(x, 0, x + 16, 0) : c.createLinearGradient(0, y, 0, y + 16);
    g.addColorStop(0, '#9c7a52'); g.addColorStop(.5, '#d3b184'); g.addColorStop(1, '#9c7a52'); c.fillStyle = g;
    c.fillRect(x + (on ? 1 : 2), y + (on ? 2 : 1), on ? 14 : 12, on ? 12 : 14); } });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return t; })());
function wovenChair(g, w, d, it) {
  const F = mat(it.color, { roughness: .6, detail: 'wood' }), cane = new THREE.MeshStandardMaterial({ map: caneTex(), bumpMap: caneTex(), bumpScale: 1.5, roughness: .85, side: THREE.DoubleSide });
  const r = .02, zf = d / 2 - .06, zb = -d / 2 + .08, ya = .52;
  for (const s of [-1, 1]) { const x = s * (w / 2 - .03);
    tube(g, [x, 0, zf], [x, ya, zf - .1], r, F); tube(g, [x, 0, zb + .12], [x, .36, zb], r, F);
    tube(g, [x, .36, zb], [x, .78, zb - .14], r * .9, F);
    tube(g, [x, ya, zf - .02], [x, ya - .06, zb + .02], r * 1.3, F);
    tube(g, [x, .3, zf - .04], [x, .24, zb + .06], r * .8, F); }
  tube(g, [-w / 2 + .03, .3, zf - .04], [w / 2 - .03, .3, zf - .04], r * .8, F); tube(g, [-w / 2 + .03, .78, zb - .14], [w / 2 - .03, .78, zb - .14], r * .8, F);
  const seat = add(g, new THREE.PlaneGeometry(w - .08, d - .16), cane, 0, .28, .02); seat.rotation.x = -Math.PI / 2 + .1;
  const back = add(g, new THREE.PlaneGeometry(w - .08, .48), cane, 0, .56, zb - .07); back.rotation.x = -.3;
  const pad = mat('#d9cfc0', { roughness: .95 }); add(g, new THREE.BoxGeometry(w - .14, .07, d - .3), pad, 0, .33, .05).rotation.x = .1;
  add(g, new THREE.BoxGeometry(.4, .3, .1), mat('#8a5a3a', { detail: 'leather', roughness: .6 }), 0, .55, zb + .02).rotation.x = -.3;
}

Object.assign(CAT, {
  cornersofa: { name: 'Corner sofa with chaise', grp: 'Living', w: 2.85, d: 1.75, h: .82, col: '#8a4b2d', build: cornerSofa },
  lounge: { name: 'Woven lounge chair', grp: 'Living', w: .68, d: .8, h: .78, col: '#5a3a24', build: wovenChair },

  // fully upholstered dining chair (the buyers' picture): straight padded back, thick seat, dark tapered legs
  parsons: { name: 'Upholstered dining chair', grp: 'Dining', w: .47, d: .56, h: .95, pass: true, col: '#283453', build(g, w, d, it) {
    const F = mat(it.color, { roughness: .95 }), L = '#1b1a19';
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, new THREE.CylinderGeometry(.016, .022, .44, 4), L, sx * (w / 2 - .035), .22, sz * (d / 2 - .045)).rotation.y = Math.PI / 4;
    add(g, new THREE.BoxGeometry(w, .11, d - .03), F, 0, .495, .015);
    const back = add(g, new THREE.BoxGeometry(w - .01, .46, .07), F, 0, .77, -d / 2 + .035); back.rotation.x = -.06; } },
  // kitchen base run: it.hob, it.sink = their centres along the run (local x), it.dw = the dishwasher's
  counter: { name: 'Kitchen base units', grp: 'Kitchen', w: 2.4, d: .6, h: .92, col: '#d8cbb8', build(g, w, d, it) {
    const F = it.color; box(g, w, .1, d - .06, '#3a3836', 0, 0, -.03); box(g, w, .78, d - .02, F, 0, .1, -.01); box(g, w + .01, .03, d + .01, TOP, 0, .89, 0).material = TOPM;
    const n = Math.max(1, Math.round(w / .6)); for (let i = 0; i < n; i++) { const x = -w / 2 + w * (i + .5) / n; box(g, w / n - .006, .76, .004, F, x, .11, d / 2 - .01); handle(g, x, .82, d / 2); }
    if (it.hob !== undefined) { box(g, .58, .006, .5, '#141414', it.hob, .92, 0); for (const [a, b] of [[-.14, -.11], [.14, -.11], [-.14, .11], [.14, .11]]) add(g, new THREE.TorusGeometry(.08, .004, 6, 24), '#3a3a3a', it.hob + a, .925, b).rotation.x = Math.PI / 2; }
    if (it.sink !== undefined) { box(g, .5, .006, .4, '#1f1f20', it.sink, .918, -.02).material = mat('#1f1f20', { roughness: .55 }); cyl(g, .012, .012, .3, CHROME, it.sink, .92, -d / 2 + .08, 10); box(g, .02, .02, .2, CHROME, it.sink, 1.2, -d / 2 + .17); } } },
  tallunit: { name: 'Fridge column', grp: 'Kitchen', w: .6, d: .6, h: 2.25, col: '#d8cbb8', build(g, w, d, it) {
    box(g, w, 2.25, d - .02, it.color, 0, 0, -.01); box(g, w - .006, .004, .004, shade(it.color, -.2), 0, 1.2, d / 2); handle(g, w / 2 - .05, 1.0, d / 2, .012).scale.y = 30; handle(g, w / 2 - .05, 1.5, d / 2, .012).scale.y = 30; } },
  // a wall of full-height units, left to right: it.mods = [[kind, width], ...]; pantry, oven (with a microwave over it), fridge2 (double doors)
  tallwall: { name: 'Tall units', grp: 'Kitchen', w: 2.7, d: .6, h: 2.25, col: '#d8cbb8', build(g, w, d, it) {
    const F = it.color, line = shade(F, -.2), z = d / 2, T = (ctx.H || 2.6) - .005, GL = '#16181a';   // to the ceiling
    box(g, w, .1, d - .06, '#3a3836', 0, 0, -.03); box(g, w, T - .1, d - .02, F, 0, .1, -.01);
    const door = (x, wd, y0, y1) => { box(g, wd - .006, y1 - y0 - .006, .004, F, x, y0 + .003, z); box(g, wd, .004, .006, line, x, y1, z); };
    const vbar = (x, y, len) => { const h = handle(g, x, y, z + .005, .012); h.scale.y = len / .04; };
    let x0 = -w / 2;
    for (const [kind, wd] of it.mods || [['pantry', w]]) { const x = x0 + wd / 2;
      if (kind === 'pantry') { door(x, wd, .1, 1.45); door(x, wd, 1.45, T); vbar(x0 + wd - .05, 1.15, .4); vbar(x0 + wd - .05, 1.75, .4); }
      if (kind === 'oven') { door(x, wd, .1, .78); handle(g, x, .7, z); box(g, wd - .04, .58, .01, GL, x, .82, z); box(g, wd - .1, .025, .03, '#9a9da0', x, 1.33, z + .02);
        box(g, wd - .04, .36, .01, GL, x, 1.44, z); box(g, wd - .1, .02, .03, '#9a9da0', x, 1.76, z + .02); door(x, wd, 1.84, T); handle(g, x, 1.9, z); }
      if (kind === 'fridge2') { box(g, .004, T - .1, .006, line, x, .1, z); door(x - wd / 4, wd / 2, .1, T); door(x + wd / 4, wd / 2, .1, T); vbar(x - .04, 1.15, .7); vbar(x + .04, 1.15, .7); }
      box(g, .004, T - .1, .006, line, x0 + wd, .1, z); x0 += wd; } } },
  uppers: { name: 'Wall cabinets', grp: 'Kitchen', w: 2.4, d: .35, h: 2.25, pass: true, col: '#d8cbb8', build(g, w, d, it) {
    // from 1.5 m to the ceiling: a row of tall doors and a row of short ones over them
    const top = (ctx.H || 2.6) - .005, ln = shade(it.color, -.2), split = Math.min(top - .3, 2.22);
    box(g, w, top - 1.5, d, it.color, 0, 1.5, 0); box(g, w, .004, .004, ln, 0, split, d / 2);
    const n = Math.max(1, Math.round(w / .6)); for (let i = 1; i < n; i++) box(g, .004, top - 1.51, .004, ln, -w / 2 + i * w / n, 1.51, d / 2);
    box(g, w - .02, .01, .02, '#fff6e0', 0, 1.49, d / 2 - .04).material = mat('#fff3d6', { emissive: '#fff3d6', emissiveIntensity: .6 });
    // the strip's light: a warm wash down the wall behind the worktop and a pool on the worktop, brightest at the strip
    const wash = (W, H, x, y, z, rx) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: glowTex(), color: '#ffd9a0', transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.position.set(x, y, z); m.rotation.x = rx; m.renderOrder = 2; g.add(m); return m; };
    wash(w - .04, .56, 0, 1.2, -d / 2 + .003, 0);
    const pool = wash(w - .04, .6, 0, .932, -d / 2 + .3, -Math.PI / 2); pool.material = pool.material.clone(); pool.material.opacity = .3; } },
  // the cupboards face the cook (+z), the overhang on the back (-z) is for stools; it.hob = the hob's centre along x
  island: { name: 'Kitchen island', grp: 'Kitchen', w: 2.0, d: .8, h: .92, col: '#d8cbb8', build(g, w, d, it) {
    const cd = d - .25, cz = d / 2 - cd / 2; box(g, w - .1, .1, cd - .06, '#3a3836', 0, 0, cz - .03); box(g, w - .1, .78, cd, it.color, 0, .1, cz); box(g, w, .04, d, TOP, 0, .88, 0).material = TOPM;
    const n = 3; for (let i = 0; i < n; i++) { const x = -(w - .1) / 2 + (w - .1) * (i + .5) / n; box(g, (w - .1) / n - .006, .76, .004, it.color, x, .11, d / 2 + .002); handle(g, x, .8, d / 2 + .01); }
    if (it.hob !== undefined) { box(g, .58, .006, .5, '#141414', it.hob, .92, .1); for (const [a, b] of [[-.14, -.11], [.14, -.11], [-.14, .11], [.14, .11]]) add(g, new THREE.TorusGeometry(.08, .004, 6, 24), '#3a3a3a', it.hob + a, .925, .1 + b).rotation.x = Math.PI / 2; } } },
  // a big island: cupboards on both long sides (+z the cook's, -z the far side with a wine cooler at it.wine along x),
  // the top running on past the cupboards at the +x end by it.over for stools; it.hob = the hob's centre along x
  island2: { name: 'Kitchen island, both sides', grp: 'Kitchen', w: 2.2, d: 1.0, h: .92, col: '#d8cbb8', build(g, w, d, it) {
    const F = it.color, ov = it.over || 0, cw = w - ov, cx = -w / 2 + cw / 2;
    box(g, cw - .1, .1, d - .12, '#3a3836', cx, 0, 0); box(g, cw, .78, d - .04, F, cx, .1, 0); box(g, w, .04, d, TOP, 0, .88, 0).material = TOPM;
    const side = (s, n, wine) => { for (let i = 0; i < n; i++) { const x = cx - cw / 2 + cw * (i + .5) / n, z = s * (d / 2 - .019);
      if (i === wine) { box(g, cw / n - .03, .7, .008, '#1b1d1f', x, .14, z - s * .25); box(g, cw / n - .03, .7, .008, '#2a2e30', x, .14, z).material = mat('#2a2e30', { transparent: true, opacity: .35, roughness: .05 }); for (let r = 0; r < 5; r++) for (let b = 0; b < 4; b++) cyl(g, .035, .035, .02, ['#4a1820', '#2d3a1c', '#5a1c24'][(r + b) % 3], x - .15 + b * .1, .22 + r * .13, z - s * .04, 8).rotation.x = Math.PI / 2;
        box(g, .02, .5, .02, '#9a9da0', x + s * (cw / n / 2 - .06), .3, z + s * .02); continue; }
      box(g, cw / n - .006, .76, .004, F, x, .11, z + s * .004); handle(g, x, .8, s * (d / 2 - .01)).rotation.y = s > 0 ? 0 : Math.PI; } };
    side(1, 3, -1); side(-1, 3, it.wine ?? -1);
    if (it.hob !== undefined) { box(g, .58, .006, .5, '#141414', it.hob, .92, .1); for (const [a, b] of [[-.14, -.11], [.14, -.11], [-.14, .11], [.14, .11]]) add(g, new THREE.TorusGeometry(.08, .004, 6, 24), '#3a3a3a', it.hob + a, .925, .1 + b).rotation.x = Math.PI / 2; } } },
  hood: { name: 'Ceiling extractor', grp: 'Kitchen', w: .9, d: .5, h: 2.7, pass: true, flat: true, col: '#d8cbb8', build(g, w, d, it) { box(g, w, .08, d, it.color, 0, (ctx.H || 2.7) - .09, 0); } },

  toilet: { name: 'Wall-hung toilet', grp: 'Bath', w: .38, d: .55, h: .42, col: '#f7f7f4', build(g, w, d, it) {
    add(g, new THREE.BoxGeometry(w, .32, d - .05), CERAMIC, 0, .27, .02).scale.set(1, 1, 1); add(g, new THREE.CylinderGeometry(w / 2, w / 2 - .03, .05, 24), CERAMIC, 0, .44, .1).scale.z = 1.25;
    box(g, .24, .16, .01, '#d9d9d6', 0, 1.0, -d / 2 + .005); } },
  vanity: { name: 'Vanity with basin and LED mirror', grp: 'Bath', w: .8, d: .46, h: .9, col: '#f4f3ef', build(g, w, d, it) {
    box(g, w, .4, d, it.color, 0, .45, 0); box(g, w - .006, .004, .004, shade(it.color, -.15), 0, .65, d / 2); add(g, new THREE.BoxGeometry(w - .02, .02, d - .02), CERAMIC, 0, .86, 0);
    cyl(g, .012, .015, .18, '#b89a5a', 0, .86, -d / 2 + .07, 10); box(g, .015, .015, .12, '#b89a5a', 0, 1.03, -d / 2 + .12);
    box(g, w, .8, .02, mat('#dfe8ec', { metalness: 1, roughness: .05 }), 0, 1.15, -d / 2 + .01); for (const s of [-1, 1]) box(g, .03, .7, .006, mat('#fffaf0', { emissive: '#fffaf0', emissiveIntensity: 1.2 }), s * (w / 2 - .06), 1.2, -d / 2 + .025); } },
  bathtub: { name: 'Bathtub', grp: 'Bath', w: .8, d: 1.7, h: .58, col: '#f7f7f4', build(g, w, d, it) {
    const c = it.color, r = .07; box(g, w, .4, d, c); add(g, new THREE.BoxGeometry(w - 2 * r, .01, d - 2 * r), mat('#e9ecec', { roughness: .15 }), 0, .405, 0);   // the basin, hollow to .4
    for (const s of [-1, 1]) { box(g, w, .18, r, c, 0, .4, s * (d / 2 - r / 2)); box(g, r, .18, d, c, s * (w / 2 - r / 2), .4, 0); }
    cyl(g, .018, .018, .12, CHROME, 0, .58, -d / 2 + .035, 10); } },
  shower: { name: 'Walk-in shower with glass wall', grp: 'Bath', w: .9, d: .9, h: 2.0, pass: true, flat: true, col: '#8d8a84', build(g, w, d, it) {
    box(g, w, .006, d, it.color, 0, 0, 0); add(g, new THREE.BoxGeometry(w * .75, 2.0, .01), glass(), w / 8, 1.0, d / 2 - .01); box(g, w * .75, .012, .012, '#1e1e1e', w / 8, 2.0, d / 2 - .01);
    cyl(g, .012, .012, 1.9, '#1e1e1e', -w / 2 + .08, 0, -d / 2 + .06, 8); cyl(g, .12, .12, .01, '#1e1e1e', -w / 2 + .22, 2.05, -d / 2 + .2, 24); } },
  washer: { name: 'Washing machine', grp: 'Bath', w: .6, d: .6, h: .85, col: '#1f2124', build(g, w, d, it) {
    box(g, w, .85, d, it.color); add(g, new THREE.TorusGeometry(.17, .03, 10, 32), '#4a4d52', 0, .42, d / 2); add(g, new THREE.CircleGeometry(.15, 32), mat('#2c3138', { roughness: .1 }), 0, .42, d / 2 + .002); } },
  globes: { name: 'Glass globe pendants', grp: 'Lights', w: .9, d: .5, h: 2.7, pass: true, flat: true, col: '#f3e7d0', build(g, w, d, it) {
    // opal glass: milky, not see-through (see-through, the shading of whatever lay behind was painted onto them)
    const H = ctx.H || 2.7, M = mat(it.color, { emissive: '#ffe9c4', emissiveIntensity: .5, roughness: .3 });
    const n = it.n || 3; for (let i = 0; i < n; i++) { const x = n > 1 ? -w / 2 + w * i / (n - 1) : 0, y = 1.75 + ((i * 7) % 3) * .08; cyl(g, .004, .004, H - y - .12, '#2a2a2a', x, y + .12, 0, 4); add(g, new THREE.SphereGeometry(.12, 20, 14), M, x, y, 0); } } },
});

export { CAT, ctx };
