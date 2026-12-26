// Materials: a cache of plain PBR materials by colour, a few shared special ones, and procedural surfaces
// (wood, tile, stone ...) drawn on canvases at load, so the page ships no texture files.
// Colours are sRGB hex strings everywhere; three's colour management turns them linear.
import * as THREE from './three.js';
import { rng } from './util.js';

export const lin = c => new THREE.Color(c);
export const setCol = (m, c) => { m.color.set(c); };

const cache = {};
// detail is guessed only while furniture is built: on the site's terrain and blocks it cost a lot of pixels for nothing
let furnishing = false;
export const setFurnishing = on => { furnishing = on; };
export function mat(c, o = {}) {
  const k = c + JSON.stringify(o) + (furnishing ? '+' : '');
  if (!cache[k]) {
    const { detail, ...p } = o, kind = detail || (furnishing ? guessDetail(c, Object.assign({ roughness: .82, metalness: 0 }, p)) : 'none');
    const m = kind === 'fabric' ? new THREE.MeshPhysicalMaterial(Object.assign({ roughness: .82, metalness: 0, sheen: .6, sheenRoughness: .75 }, p)) : new THREE.MeshStandardMaterial(Object.assign({ roughness: .82, metalness: 0 }, p));
    m.color = lin(c); if (kind === 'fabric') m.sheenColor = lin(c).lerp(new THREE.Color(1, 1, 1), .35);
    if (kind !== 'none') addDetail(m, kind); cache[k] = m; }
  return cache[k];
}

// Plain colours read as plastic. Wood gets a grain and fabric a weave and a soft sheen, drawn in the shader from the
// object's own coordinates (metres), so no piece needs UVs. Which is which is guessed from colour and roughness;
// a caller can say { detail: 'wood' | 'fabric' | 'leather' | 'stone' | 'none' }.
function guessDetail(c, o) {
  if (o.metalness > .2 || o.transparent || o.emissive) return 'none';
  const h = {}; lin(c).getHSL(h, THREE.SRGBColorSpace);
  if (h.h > .02 && h.h < .13 && h.s > .25 && h.l > .08 && h.l < .55 && o.roughness < .9) return 'wood';
  if (o.roughness >= .9) return 'fabric';
  return 'none';
}
const DETAIL_GLSL = `
varying vec3 vOP; varying vec3 vON;
float dh(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float dn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(dh(i), dh(i + vec3(1,0,0)), f.x), mix(dh(i + vec3(0,1,0)), dh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(dh(i + vec3(0,0,1)), dh(i + vec3(1,0,1)), f.x), mix(dh(i + vec3(0,1,1)), dh(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
const DETAIL = {
  wood: `{ vec3 p = vOP; float c = p.y + p.z, w = dn(p * vec3(.7, 5., 5.)) * 9. + dn(p * vec3(3., 30., 30.)) * 1.2;
    float t = c * 260. + w; float line = pow(.5 + .5 * sin(t), 8.); float fade = clamp(1.6 - fwidth(t) * .5, 0., 1.);
    float fig = dn(vec3(p.x * 1.2, c * 22. + w * .1, 3.));
    diffuseColor.rgb *= 1. + fade * (.05 - .3 * line) + .3 * (fig - .5); }`,
  fabric: `{ vec3 p = vOP, a = abs(vON); vec2 uv = a.x > a.y && a.x > a.z ? p.yz : a.y > a.z ? p.xz : p.xy;
    vec2 q = uv * 900.; float fade = clamp(1.6 - max(fwidth(q.x), fwidth(q.y)) * .7, 0., 1.);
    float weave = sin(q.x) * sin(q.y) * .5 + .5 * sin(q.x + 1.57 * step(0., sin(q.y * .5)));
    diffuseColor.rgb *= .97 + fade * .06 * weave + .1 * (dn(p * 18.) - .5) + .05 * (dn(p * 140.) - .5); }`,
  // a honed marble-like stone: soft clouds, a few thin grey-brown veins wandering through them, fine grain close up
  stone: `{ vec3 p = vOP + 3.7; float c1 = dn(p * 2.6), c2 = dn(p * 7.3 + 5.), c3 = dn(p * 19.);
    vec3 q = p + .22 * vec3(c2 - .5, c3 - .5, c1 - .5);
    float n1 = dn(q * vec3(2.1, 2.1, 3.4) + 11.) + .18 * (c3 - .5), n2 = dn(q * vec3(5.2, 5.2, 3.6) + 29.) + .15 * (c2 - .5);
    float v1 = pow(clamp(1. - abs(n1 - .5) * 9., 0., 1.), 2.) * smoothstep(.3, .7, c2), v2 = pow(clamp(1. - abs(n2 - .5) * 14., 0., 1.), 2.) * smoothstep(.4, .75, c1);
    float grain = (dn(p * 420.) - .5) * clamp(1.5 - max(fwidth(p.x), fwidth(p.z)) * 420., 0., 1.);
    diffuseColor.rgb *= 1. + .16 * (c1 - .5) + .1 * (c2 - .5) + .05 * (c3 - .5) + .1 * grain;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.56, .52, .47), clamp(.6 * v1 + .4 * v2, 0., 1.)); }`,
  leather: `{ vec3 p = vOP; float n = dn(p * 60.) * .6 + dn(p * 160.) * .4; diffuseColor.rgb *= .93 + .12 * n + .08 * (dn(p * 4.) - .5); }`,
};
function addDetail(m, kind) {
  m.customProgramCacheKey = () => 'detail-' + kind;
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + DETAIL_GLSL).replace('#include <map_fragment>', '#include <map_fragment>\n' + DETAIL[kind]);
  };
}

// lighten or darken an sRGB hex colour, in sRGB terms (as a designer would pick it)
export function shade(c, l) {
  const k = new THREE.Color().setHex(parseInt(c.slice(1), 16), THREE.LinearSRGBColorSpace);
  k.offsetHSL(0, 0, l, THREE.LinearSRGBColorSpace);
  return '#' + k.getHexString(THREE.LinearSRGBColorSpace);
}

export const OAK = '#c9a57a', BLACK = '#262626', WHITE = '#f2f1ec', STEEL = '#b9c0c4';
// clear glass: neutral, and only a faint sky reflection, so a room seen through it keeps its own colours
export const GLASS = new THREE.MeshPhysicalMaterial({ color: lin('#f4f6f6'), transparent: true, opacity: .12, roughness: .02, metalness: 0, reflectivity: .5, envMapIntensity: .9, clearcoat: 0, depthWrite: false, side: THREE.DoubleSide });
export const CHROME = new THREE.MeshStandardMaterial({ color: lin('#e2e5e8'), metalness: .9, roughness: .22 });
export const MIRROR = new THREE.MeshStandardMaterial({ color: lin('#dfe8ec'), metalness: 1, roughness: .05 });
// something that glows: lamp shades, LED strips, screens. Strength is relative to the lamp being on.
export const glow = (c, k = 1) => mat(c, { emissive: c, emissiveIntensity: k });

let maxAniso = 8;
export const setMaxAnisotropy = n => { maxAniso = n; };

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/* ---------- procedural surfaces: 1 uv unit = 1 metre; m = metres per texture repeat ---------- */
function grain(c, S, R, amp) {
  const im = c.getImageData(0, 0, S, S), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (R() - .5) * amp; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  c.putImageData(im, 0, 0);
}
function planks(c, S, R, hue, sat, lum, N) {
  const ph = S / N;
  for (let i = 0; i < N; i++) {
    const n = R() < .5 ? 2 : 3, len = S / n, off = R() * S;
    for (let k = 0; k < n; k++) {
      const x = (off + k * len) % S, L = R() * 12 - 6, col = `hsl(${(hue + R() * 6).toFixed(1)},${(sat + R() * 10).toFixed(1)}%,${(lum + L).toFixed(1)}%)`, lines = [];
      for (let g = 0; g < 26; g++) lines.push([i * ph + R() * ph, R() * 6.28, .5 + R() * 3, `rgba(${60 + R() * 40 | 0},${40 + R() * 24 | 0},20,${(.04 + R() * .1).toFixed(3)})`, .5 + R() * 1.6, .004 + R() * .01]);
      for (const xx of [x, x - S]) {
        c.save(); c.beginPath(); c.rect(xx, i * ph, len, ph); c.clip(); c.fillStyle = col; c.fillRect(xx, i * ph, len, ph);
        for (const [y, a, amp, st, lw, fq] of lines) { c.strokeStyle = st; c.lineWidth = lw; c.beginPath(); for (let s = 0; s <= len; s += 16) { const yy = y + Math.sin(a + s * fq) * amp; s ? c.lineTo(xx + s, yy) : c.moveTo(xx, yy); } c.stroke(); }
        c.fillStyle = 'rgba(50,35,20,.4)'; c.fillRect(xx, i * ph, 2, ph); c.restore();
      }
    }
    c.fillStyle = 'rgba(50,35,20,.4)'; c.fillRect(0, i * ph, S, 2);
  }
  grain(c, S, R, 10);
}
function tiles(c, S, R, grout, n, v0, vr) {
  c.fillStyle = grout; c.fillRect(0, 0, S, S); const t = S / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = v0 + R() * vr | 0; c.fillStyle = `rgb(${v},${v},${v - 2})`; c.fillRect(i * t + 2, j * t + 2, t - 4, t - 4); }
  grain(c, S, R, 8);
}
// rough: base roughness; bump: relief from the texture's own shading
export const SURF = {
  oak: { m: 4.4, S: 2048, rough: .5, bump: .01, draw: (c, S, R) => planks(c, S, R, 38, 14, 87, 22) },
  smoked: { m: 4.4, S: 2048, rough: .5, bump: .01, draw: (c, S, R) => planks(c, S, R, 26, 26, 44, 22) },
  walnut: { m: 4.4, S: 2048, rough: .45, bump: .01, draw: (c, S, R) => planks(c, S, R, 22, 34, 33, 22) },
  deck: { m: 2, S: 512, rough: .8, bump: .02, draw(c, S, R) { planks(c, S, R, 30, 22, 48, 14); c.fillStyle = 'rgba(20,15,10,.55)'; for (let i = 0; i < 14; i++) c.fillRect(0, i * S / 14, S, 4); } },
  herring: {
    m: 1.2, S: 1024, rough: .5, bump: .01, draw(c, S, R) {
      c.fillStyle = '#8a6d4c'; c.fillRect(0, 0, S, S); const L = S / 2.2, W = L / 5;
      for (let row = -4; row < 12; row++) for (let col = -2; col < 8; col++) for (const side of [0, 1]) {
        const x0 = col * W * 2 + row * W, y0 = row * W * 2 + (side ? W : 0);
        c.save(); c.translate(((x0 % S) + S) % S, ((y0 % S) + S) % S); c.rotate(side ? -Math.PI / 4 : Math.PI / 4); const L2 = R() * 10 - 5; c.fillStyle = `hsl(${32 + R() * 5},${36 + R() * 8}%,${66 + L2}%)`;
        for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { c.save(); c.translate(ox, oy); c.fillRect(0, 0, L, W - 2); c.restore(); }
        c.restore();
      }
      grain(c, S, R, 10);
    }
  },
  tile: { m: 1.2, S: 512, rough: .35, bump: .02, draw: (c, S, R) => tiles(c, S, R, '#9a9995', 4, 182, 10) },
  midtile: { m: 1.2, S: 512, rough: .4, bump: .02, draw: (c, S, R) => tiles(c, S, R, '#6a6a67', 2, 122, 10) },
  dark: { m: 1.2, S: 512, rough: .4, bump: .02, draw: (c, S, R) => tiles(c, S, R, '#2c2c2b', 2, 72, 12) },
  stone: { m: 1.6, S: 512, rough: .7, bump: .02, draw: (c, S, R) => tiles(c, S, R, '#7c7a74', 2, 150, 24) },
  // large-format 60 x 120 cm porcelain, light neutral grey, fine pale grout (as in both bathrooms)
  walltile: { m: 1.2, S: 512, rough: .3, bump: .01, draw(c, S, R) { c.fillStyle = '#b4b4b1'; c.fillRect(0, 0, S, S); for (let i = 0; i < 2; i++) { const v = 168 + R() * 6 | 0; c.fillStyle = `rgb(${v},${v + 1},${v + 1})`; c.fillRect(i * S / 2 + 1, 1, S / 2 - 2, S - 2); } grain(c, S, R, 4); } },
  // Paleo 60 x 60 cm porcelain in beige (the bathrooms, floor and walls): a soft stone mottle, thin pale grout
  paleo: { m: 1.2, S: 1024, rough: .45, bump: .006, draw(c, S, R) {
    c.fillStyle = '#d9d2c5'; c.fillRect(0, 0, S, S); const t = S / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const L = 77 + R() * 2.5; c.fillStyle = `hsl(38,${17 + R() * 3}%,${L}%)`; c.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
      for (let k = 0; k < 160; k++) { const x = i * t + 2 + R() * (t - 4), y = j * t + 2 + R() * (t - 4), r = 20 + R() * 70; c.fillStyle = `hsla(36,16%,${R() < .5 ? 72 : 82}%,${.012 + R() * .02})`; c.beginPath(); c.arc(x, y, Math.min(r, x - i * t - 2, i * t + t - 2 - x, y - j * t - 2, j * t + t - 2 - y), 0, 7); c.fill(); } }
    grain(c, S, R, 5); } },
  carpet: { m: 1, S: 512, rough: .97, bump: .006, draw(c, S, R) { c.fillStyle = '#b8b2a6'; c.fillRect(0, 0, S, S); grain(c, S, R, 40); } },
  // a sedum roof in autumn, as the renders: green with drifts of orange and rust red
  sedum: { m: 6, S: 512, rough: 1, bump: .03, draw(c, S, R) { c.fillStyle = '#6f7d3e'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 420; i++) { const k = R(); c.fillStyle = k < .6 ? `hsla(${70 + R() * 20},${30 + R() * 15}%,${28 + R() * 14}%,.45)` : k < .85 ? `hsla(${30 + R() * 10},${45 + R() * 15}%,${40 + R() * 10}%,.28)` : `hsla(${10 + R() * 10},${40 + R() * 15}%,${34 + R() * 8}%,.25)`;
      const x = R() * S, y = R() * S, r = 3 + R() * 12; for (const dx of [0, -S, S]) for (const dy of [0, -S, S]) { c.beginPath(); c.ellipse(x + dx, y + dy, r * 1.3, r, R() * 3, 0, 7); c.fill(); } }
    grain(c, S, R, 30); } },
  // narrow vertical planks, the cladding round the roof terraces in the renders
  planks: { m: 3, S: 512, rough: .8, bump: .025, draw(c, S, R) { const n = 30, w = S / n; for (let i = 0; i < n; i++) { c.fillStyle = `hsl(${26 + R() * 5},${14 + R() * 8}%,${70 + R() * 10}%)`; c.fillRect(i * w, 0, w, S); c.fillStyle = 'rgba(40,28,20,.45)'; c.fillRect(i * w, 0, 1.5, S); } grain(c, S, R, 12); } },
  // fibre-cement panels as the Telleviko renders: 0.6 m wide, 1.2-3 m tall, staggered, thin dark joints, a mottled concrete-like face
  clad: { m: 4.8, S: 1024, rough: .8, bump: .02, draw(c, S, R) { const cols = 8, w = S / cols, px = S / 4.8;
    c.fillStyle = '#d9d2ca'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < cols; i++) { let y = R() * S; const y0 = y; do { const h = (1.2 + R() * 1.8) * px, ye = Math.min(y + h, y0 + S); const l = 76 + R() * 9;
        c.fillStyle = `hsl(${26 + R() * 6},${10 + R() * 6}%,${l}%)`; for (const o of [0, -S]) c.fillRect(i * w, y + o, w, ye - y);
        for (let k = 0; k < 14; k++) { c.fillStyle = `hsla(30,10%,${R() < .5 ? 60 : 92}%,${.04 + R() * .05})`; const bx = i * w + R() * w, by = y + R() * (ye - y), r = 8 + R() * 30; for (const o of [0, -S]) { c.beginPath(); c.ellipse(bx, by + o, r * 1.6, r, 0, 0, 7); c.fill(); } }
        c.fillStyle = 'rgba(45,35,28,.45)'; for (const o of [0, -S]) c.fillRect(i * w, ye - 1 + o, w, 2); y = ye; } while (y < y0 + S - 1);
      c.fillStyle = 'rgba(45,35,28,.45)'; c.fillRect(i * w, 0, 2, S); }
    grain(c, S, R, 10); } },
  concrete: { m: 2.5, S: 256, rough: .9, bump: .006, draw(c, S, R) { c.fillStyle = '#b4b2ac'; c.fillRect(0, 0, S, S); grain(c, S, R, 22); } },
  // painted plaster: almost white noise, used as a faint relief so walls aren't perfectly flat CG
  plaster: { m: 1.5, S: 256, rough: .9, bump: .004, draw(c, S, R) { c.fillStyle = '#ffffff'; c.fillRect(0, 0, S, S); grain(c, S, R, 14); } },
};
export const registerSurface = (name, spec) => { SURF[name] = spec; };

const surfTex = {};
export function surface(name) {
  if (surfTex[name]) return surfTex[name];
  const sp = SURF[name], cv = document.createElement('canvas'); cv.width = cv.height = sp.S;
  const c = cv.getContext('2d', { willReadFrequently: true }); sp.draw(c, sp.S, rng(name.length * 977 + name.charCodeAt(0)));
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / sp.m, 1 / sp.m); t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace;
  return surfTex[name] = t;
}
export function surfMat(name, color = '#ffffff', o = {}) {
  const sp = SURF[name], t = surface(name);
  const m = new THREE.MeshStandardMaterial(Object.assign({ map: t, roughness: sp.rough }, sp.bump ? { bumpMap: t, bumpScale: sp.bump } : {}, o));
  m.color = lin(color); return m;
}
// a painted wall: flat colour with the plaster relief, no colour texture, so any paint colour reads true
export function paintMat(color) {
  const t = surface('plaster');
  const m = new THREE.MeshStandardMaterial({ roughness: .9, bumpMap: t, bumpScale: SURF.plaster.bump });
  m.color = lin(color); return m;
}
