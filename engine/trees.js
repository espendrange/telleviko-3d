// Trees the way games draw them: a crown of leaf cards (small quads with a picture of a leaf cluster, cut out by
// its alpha) around a dark inner mass, so a crown is dense in the middle and airy and ragged at its edge. The
// cards' normals point out from the crown's middle, not along the cards, so a crown is lit like one soft volume:
// a sunny side and a shaded side, not a scatter of flat planes. Conifers are tiers of drooping needle sprays.
// The leaf pictures are drawn here on a canvas; colour comes from each tree's tint (season, species).
import * as THREE from './three.js';
import { rng } from './util.js';

// one leaf cluster or needle spray, light grey on transparent: the tree's tint colours it
function cardTexture(kind) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), R = rng(kind === 'needle' ? 5 : 9);
  if (kind === 'leaf') {
    for (let i = 0; i < 230; i++) {
      const a = R() * 6.283, r = Math.sqrt(R()) * S * .44, x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r * .92;
      const sun = .55 + .45 * R() - (r / S) * .2, len = 18 + R() * 16;
      g.save(); g.translate(x, y); g.rotate(R() * 6.283);
      g.fillStyle = `hsl(${70 + R() * 30}, ${22 + R() * 20}%, ${Math.round(sun * 88)}%)`;
      g.beginPath(); g.ellipse(0, 0, len, len * (.42 + R() * .15), 0, 0, 6.283); g.fill();
      g.strokeStyle = 'rgba(40,50,30,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-len * .9, 0); g.lineTo(len * .9, 0); g.stroke(); g.restore();
    }
  } else {
    // a branch from the left edge (the trunk) outwards, drooping at its tip, with needles both ways
    g.lineCap = 'round';
    for (let b = 0; b < 3; b++) {
      const y0 = S * (.35 + b * .15), sag = S * (.1 + R() * .08);
      for (let k = 0; k < 140; k++) { const t = k / 140, x = 8 + t * (S - 24), y = y0 + sag * t * t + (R() - .5) * 4, w = (1 - t * .6) * (16 + R() * 10);
        g.strokeStyle = `hsl(${95 + R() * 25}, ${25 + R() * 15}%, ${Math.round((50 + R() * 40) * (1 - t * .25))}%)`; g.lineWidth = 3;
        for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w * .35, y + s * w * (.55 + R() * .3)); g.stroke(); } }
    }
  }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.mipmaps = mips(c); t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

// The smaller copies a card is drawn from at a distance, made here: a plain average spreads the leaves' alpha over
// the whole card, and the cut-out then shows it as a grey square. Each level keeps the share of pixels that pass
// the cut-out that the full picture has (alpha-test coverage preservation).
const CUT = .45;
function mips(c) {
  const out = [c], cover = d => { let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > CUT * 255) k++; return k / (d.length / 4); };
  const want = cover(c.getContext('2d').getImageData(0, 0, c.width, c.height).data);
  for (let S = c.width / 2; S >= 1; S /= 2) {
    const m = document.createElement('canvas'); m.width = m.height = S; const g = m.getContext('2d'); g.drawImage(out[out.length - 1], 0, 0, S, S);
    const im = g.getImageData(0, 0, S, S), d = im.data, a0 = Uint8ClampedArray.from({ length: d.length / 4 }, (_, i) => d[i * 4 + 3]);
    let lo = 0, hi = 8; for (let it = 0; it < 18; it++) { const k = (lo + hi) / 2; let n = 0; for (const a of a0) if (a * k > CUT * 255) n++; if (n / a0.length > want) hi = k; else lo = k; }
    for (let i = 0; i < a0.length; i++) d[i * 4 + 3] = Math.min(255, a0[i] * (lo + hi) / 2);
    g.putImageData(im, 0, 0); out.push(m);
  }
  return out;
}

// cards, lit as the volume they make up: each card's normal is its corner's direction from the crown's middle
function cardMat(tex) {
  const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: CUT, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .85 });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>',
    'float faceDirection = 1.0;\n  vec3 normal = normalize( vNormal );\n  vec3 nonPerturbedNormal = normal;'); };
  m.customProgramCacheKey = () => 'cards'; return m;
}

function quad(o, c, t, b, n) {
  const k = o.P.length / 3;
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const p = c.clone().addScaledVector(t, u).addScaledVector(b, v); o.P.push(p.x, p.y, p.z);
    const nn = n ? n(p) : p.clone().normalize(); o.N.push(nn.x, nn.y, nn.z); o.U.push((u + 1) / 2, (v + 1) / 2);
  }
  o.I.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
const geo = o => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(o.P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(o.U, 2)); G.setIndex(o.I); return G; };

// a broadleaf crown in a unit ball: cards spread through it, most near its surface, a few bulges
function broadCrown() {
  const o = { P: [], N: [], U: [], I: [] }, R = rng(21), d = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 56; i++) {
    d.set(R() * 2 - 1, R() * 1.7 - .7, R() * 2 - 1).normalize(); const r = .5 + .42 * Math.sqrt(R());
    const c = d.clone().multiplyScalar(r), s = .26 + R() * .14;
    n.copy(d).add(new THREE.Vector3(R() - .5, R() - .5, R() - .5).multiplyScalar(1.4)).normalize();
    t.crossVectors(n, Math.abs(n.y) > .9 ? new THREE.Vector3(1, 0, 0) : up).normalize(); b.crossVectors(n, t);
    const a = R() * 6.283; const tt = t.clone().multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)), bb = n.clone().cross(tt);
    quad(o, c, tt.multiplyScalar(s), bb.multiplyScalar(s), p => p.clone().normalize().add(d.clone().multiplyScalar(.4)).normalize());
  }
  return geo(o);
}

// a conifer in a unit box (y -1..1): tiers of sprays from the trunk out, wide at the bottom, drooping
function coniferCrown() {
  const o = { P: [], N: [], U: [], I: [] }, R = rng(23);
  for (let k = 0; k < 11; k++) {
    const y = -1 + k * .19, rad = (1 - (y + 1) / 2.1) * 1.05, m = Math.max(3, Math.round(rad * 8));
    if (rad < .2) break;   // the tip is the core's: sprays this short show as squares
    for (let j = 0; j < m; j++) {
      const a = (j + R() * .6 + k * .37) / m * 6.283, dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const c = dir.clone().multiplyScalar(rad / 2).setY(y - rad * .12), side = new THREE.Vector3(-dir.z, 0, dir.x);
      const along = dir.clone().multiplyScalar(rad / 2).setY(-rad * .18), across = side.multiplyScalar(.16 + rad * .16).setY(.04);
      quad(o, c, along, across, p => new THREE.Vector3(p.x, .5 + (p.y + 1) * .2, p.z).normalize());
    }
  }
  return geo(o);
}

// what you see through the gaps: a dark lumpy mass inside the cards
function core(kind) {
  if (kind === 'conifer') { const g = new THREE.ConeGeometry(.55, 1.8, 10, 1, true); g.translate(0, -.1, 0); return g; }
  const g0 = new THREE.IcosahedronGeometry(.56, 1); g0.deleteAttribute('normal'); g0.deleteAttribute('uv');
  const g = THREE.mergeVertices(g0), p = g.attributes.position, v = new THREE.Vector3(), R = rng(13);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(.75 + R() * .45); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}

// far off, a crown is a lumpy ball (a conifer a cone): leaf cards there would cost an iPad thousands of quads
// for what reads as canopy anyway
function farCrown(kind) {
  if (kind === 'conifer') { const g = new THREE.ConeGeometry(.85, 2, 7); return g; }
  // 20 faces: 280 m off a crown is a few pixels, and there are thousands of them (80 faces each cost 230k triangles a frame)
  const g0 = new THREE.IcosahedronGeometry(1, 0); g0.deleteAttribute('normal'); g0.deleteAttribute('uv');
  const g = THREE.mergeVertices(g0), p = g.attributes.position, v = new THREE.Vector3(), R = rng(17);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(.85 + R() * .3); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
const NEAR = 280;   // metres from the flat within which trees have leaf cards

export function trees(site, b64) {
  const T = b64(site.trees), n = T.length / 4, R = rng(7), g = new THREE.Group(), cen = site.frame.centre;
  const kindOf = []; for (let i = 0; i < n; i++) { const con = R() < .4, near = Math.hypot(T[i * 4] / 10 - cen[0], T[i * 4 + 1] / 10 - cen[1]) < NEAR; kindOf.push((con ? 'conifer' : 'broad') + (near ? '' : 'Far')); }
  const count = k => kindOf.filter(x => x === k).length;
  const tg = new THREE.CylinderGeometry(.09, .16, 1, 6); tg.translate(0, .5, 0);
  // only near trees have trunks: far off they are thinner than a pixel, and 6500 of them cost 155k triangles a frame
  const nNear = kindOf.filter(k => !k.endsWith('Far')).length;
  const trunks = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: '#4f4338', roughness: 1 }), nNear);
  const coreM = new THREE.MeshStandardMaterial({ color: '#5e6b52', roughness: 1, flatShading: true }), farM = new THREE.MeshStandardMaterial({ color: '#d0d6c8', roughness: .95 });   // the shade inside a crown; far crowns a touch lighter
  const parts = {
    broad: [new THREE.InstancedMesh(broadCrown(), cardMat(cardTexture('leaf')), count('broad')), new THREE.InstancedMesh(core('broad'), coreM, count('broad'))],
    conifer: [new THREE.InstancedMesh(coniferCrown(), cardMat(cardTexture('needle')), count('conifer')), new THREE.InstancedMesh(core('conifer'), coreM, count('conifer'))],
    broadFar: [new THREE.InstancedMesh(farCrown('broad'), farM, count('broadFar'))],
    coniferFar: [new THREE.InstancedMesh(farCrown('conifer'), farM, count('coniferFar'))],
  };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
  const GR = ['#5b8a3a', '#6c9a42', '#4f7d33', '#7aa64a', '#56843a', '#679440'], CON = ['#35592e', '#3d6334', '#2f5029'];
  const R2 = rng(8), slots = [], tint = [], ix = { broad: 0, conifer: 0, broadFar: 0, coniferFar: 0 }; let ti = 0;
  for (let i = 0; i < n; i++) {
    const e = T[i * 4] / 10, nn = T[i * 4 + 1] / 10, y = T[i * 4 + 2] / 10, h = T[i * 4 + 3] / 10, kind = kindOf[i], conifer = kind.startsWith('conifer');
    const cr = conifer ? Math.min(3.2, .7 + h * .16) : Math.min(5, 1 + h * .24), ch = conifer ? h * .85 : Math.min(h * .72, cr * 2.2), th = h - ch;
    if (!kind.endsWith('Far')) { M.compose(V.set(e, y - .2, -nn), Q.identity(), Sc.set(1 + h * .025, th + ch * .35, 1 + h * .025)); trunks.setMatrixAt(ti++, M); }
    Q.setFromAxisAngle(Y, R2() * 6.28); M.compose(V.set(e, y + th + ch / 2, -nn), Q, Sc.set(cr, ch / 2, cr * (.85 + R2() * .3)));
    const j = ix[kind]++; for (const m of parts[kind]) m.setMatrixAt(j, M);
    C.set(conifer ? CON[i % CON.length] : GR[i % GR.length]).offsetHSL((R2() - .5) * .03, 0, (R2() - .5) * .08);
    for (const m of parts[kind]) m.setColorAt(j, C); slots.push([kind, j]); tint.push(C.clone());
  }
  const all = Object.values(parts).flat();
  for (const m of [trunks, ...all]) { m.castShadow = !m.parent && !parts.broadFar.includes(m) && !parts.coniferFar.includes(m); m.receiveShadow = m !== trunks; m.computeBoundingSphere(); g.add(m); }
  const FROST = new THREE.Color('#c9d3d6'), BARE = new THREE.Color('#7d756c'), RUST = new THREE.Color('#c08a3e');
  g.userData.season = (w, a) => {
    tint.forEach((t, i) => { const [kind, j] = slots[i]; C.copy(t); if (kind.startsWith('conifer')) C.lerp(FROST, w * .3); else C.lerp(RUST, a * .7).lerp(BARE, w); for (const m of parts[kind]) m.setColorAt(j, C); });
    for (const m of all) if (m.instanceColor) m.instanceColor.needsUpdate = true;
  };
  return g;
}
