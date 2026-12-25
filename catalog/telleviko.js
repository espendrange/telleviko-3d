// Pieces the Rådal catalogue (furniture.js) lacks, in the look of the Telleviko prospectus (November 2026):
// an L sofa, a rattan lounge chair, and the bathroom fittings. The kitchen is in hth.js.
// Same rules as furniture.js: build(g, w, d, it) stands on y = 0, the front faces +z.
import * as THREE from '../engine/three.js';
import { mat, shade, canvasTex, WHITE, CHROME } from '../engine/materials.js';
import { add, box, cyl, legs4, tube } from '../engine/geometry.js';
import { CAT, ctx } from './furniture.js';
import { HTH } from './hth.js';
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

Object.assign(CAT, HTH, {
  cornersofa: { name: 'Corner sofa with chaise', grp: 'Living', w: 2.85, d: 1.75, h: .82, col: '#8a4b2d', build: cornerSofa },
  lounge: { name: 'Woven lounge chair', grp: 'Living', w: .68, d: .8, h: .78, col: '#5a3a24', build: wovenChair },

  // a 43 inch TV on a low foot, for a bench (it.y = the bench's height)
  tv43: { name: 'TV 43"', grp: 'Living', w: .96, d: .2, h: .64, pass: true, col: '#151515', build(g, w, d, it) {
    box(g, w, .56, .035, it.color, 0, .07, 0); add(g, new THREE.BoxGeometry(w - .02, .54, .004), mat('#10171c', { roughness: .25 }), 0, .35, .019);
    for (const s of [-1, 1]) box(g, .02, .07, d, '#2a2b2d', s * w * .32, 0, 0); } },
  // a desk with a 27 inch screen on a stand, keyboard and mouse; you sit at the front (+z)
  workdesk: { name: 'Desk with a computer screen', grp: 'Work', w: 1.3, d: .62, h: .75, col: '#6b4a31', build(g, w, d, it) {
    const M = mat(it.color, { roughness: .5, detail: 'wood' }), K = '#1c1d1f', S = '#a9acae';
    add(g, new THREE.BoxGeometry(w, .03, d), M, 0, .735, 0); add(g, new THREE.BoxGeometry(w - .16, .1, .02), M, 0, .67, -d / 2 + .06);
    legs4(g, w, d, .72, K, .05, .035);
    const z = -d / 2 + .17; box(g, .22, .01, .17, S, 0, .75, z - .02); box(g, .045, .3, .02, S, 0, .75, z - .05);
    box(g, .615, .365, .025, K, 0, .87, z);
    // the screen is on: a quiet desktop picture, glowing no more than paper in daylight
    const T = canvasTex(512, 288, (c, W, H) => { const s = c.createLinearGradient(0, 0, 0, H); s.addColorStop(0, '#7fa3bd'); s.addColorStop(.6, '#dfe3dc'); s.addColorStop(1, '#5f7f92'); c.fillStyle = s; c.fillRect(0, 0, W, H);
      for (const [y, a, col] of [[150, 34, '#8ea3ab'], [185, 24, '#5f7b80'], [215, 14, '#3f5a5c']]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 8) c.lineTo(x, y - a * Math.sin(x / 70 + y) - a * .4 * Math.sin(x / 23 + y * 2)); c.lineTo(W, H); c.fill(); }
      c.fillStyle = 'rgba(20,28,32,.55)'; c.fillRect(0, H - 14, W, 14); });
    add(g, new THREE.PlaneGeometry(.597, .336), new THREE.MeshBasicMaterial({ map: T, color: '#c4c4c4' }), 0, 1.055, z + .0135).castShadow = false;
    box(g, .43, .014, .125, '#d9dadb', -.02, .75, .1); box(g, .41, .004, .105, '#f2f2f1', -.02, .764, .1);
    add(g, new THREE.SphereGeometry(.03, 16, 10), '#f2f2f1', .29, .755, .11).scale.set(1, .6, 1.7); } },

  // fully upholstered dining chair (the buyers' picture): straight padded back, thick seat, dark tapered legs
  parsons: { name: 'Upholstered dining chair', grp: 'Dining', w: .47, d: .56, h: .95, pass: true, col: '#283453', build(g, w, d, it) {
    const F = mat(it.color, { roughness: .95 }), L = '#1b1a19';
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, new THREE.CylinderGeometry(.016, .022, .44, 4), L, sx * (w / 2 - .035), .22, sz * (d / 2 - .045)).rotation.y = Math.PI / 4;
    add(g, new THREE.BoxGeometry(w, .11, d - .03), F, 0, .495, .015);
    const back = add(g, new THREE.BoxGeometry(w - .01, .46, .07), F, 0, .77, -d / 2 + .035); back.rotation.x = -.06; } },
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
