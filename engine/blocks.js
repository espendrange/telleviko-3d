// The other Telleviko blocks as the renders show them: storeys clad in wood boards, a slab band at each floor, tall
// windows in reddish frames, glass balconies on the sides facing the fjord, glass railings round roof terraces.
// H1 (in front of H2-402's terrace) has its real top floor: the outline, the enclosed part, the stair core and the
// balcony traced from the H1-401 drawing. Coordinates: world metres (east, north) of site.json, y from H2's floor 4.
import * as THREE from './three.js';
import { surfMat } from './materials.js';

const dec = a => { const o = []; let e = 0, n = 0; for (let i = 0; i < a.length; i += 2) { e += a[i] / 10; n += a[i + 1] / 10; o.push([e, n]); } return o; };
const ccw = P => { let a = 0; for (let i = 0; i < P.length; i++) { const [x0, z0] = P[i], [x1, z1] = P[(i + 1) % P.length]; a += x0 * z1 - x1 * z0; } return a < 0 ? P.slice().reverse() : P; };

// windows (facade = metres along, metres above floor 1, 1 on walls): framed, a slab band at each storey, lit at night
function cladMat(color, u, storey) {
  const m = surfMat('clad', color);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = 'attribute vec3 facade;\nvarying vec3 vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vF = facade;');
    s.fragmentShader = 'varying vec3 vF;\nuniform float uNight;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  float lit = 0.;
  { vec2 cell = vec2(vF.x / 2.6, vF.y / ${storey.toFixed(2)}), f = fract(cell), id = floor(cell), aa = fwidth(cell) * 1.2;
    float on = step(.5, vF.z) * step(0., vF.y);
    float box = (smoothstep(.17 - aa.x, .17 + aa.x, f.x) - smoothstep(.83 - aa.x, .83 + aa.x, f.x)) * (smoothstep(.16 - aa.y, .16 + aa.y, f.y) - smoothstep(.88 - aa.y, .88 + aa.y, f.y));
    float pane = (smoothstep(.2 - aa.x, .2 + aa.x, f.x) - smoothstep(.8 - aa.x, .8 + aa.x, f.x)) * (smoothstep(.18 - aa.y, .18 + aa.y, f.y) - smoothstep(.86 - aa.y, .86 + aa.y, f.y));
    float fade = 1. - smoothstep(.2, .6, max(aa.x, aa.y));
    box *= on * fade; pane *= on * fade;
    float band = (1. - smoothstep(.0, .045 + aa.y, f.y)) * step(.5, vF.z);
    float hh = fract(sin(dot(id, vec2(127.1, 311.7))) * 43758.5453);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.56, .55, .52), band * 0.);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24, .11, .08), box - pane);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.05, .06, .07), vec3(.2, .24, .27), hh), pane);
    roughnessFactor = mix(roughnessFactor, .08, pane);
    lit = pane * step(.62, hh) * uNight; }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vec3(1., .78, .52) * lit * .55;');
  };
  m.customProgramCacheKey = () => 'tclad' + storey; return m;
}

export function tellevikoBlocks(site, u) {
  const S = site.frame.storey, g = new THREE.Group();
  const walls = new Map(), flats = { roof: [], deck: [], sedum: [] }, parts = { slab: [], glass: [], rail: [], coping: [] };
  const wallsOf = c => { if (!walls.has(c)) walls.set(c, { P: [], N: [], F: [], UV: [] }); return walls.get(c); };
  // a prism's walls, from y0 to y1
  const prism = (P, y0, y1, c, f1) => { const o = wallsOf(c); let s = 0; P = ccw(P);
    for (let i = 0; i < P.length; i++) { const [e0, n0] = P[i], [e1, n1] = P[(i + 1) % P.length], L = Math.hypot(e1 - e0, n1 - n0); if (L < .05) continue;
      const nx = (n1 - n0) / L, nz = (e1 - e0) / L, q = [[e0, y0, -n0, s], [e1, y0, -n1, s + L], [e1, y1, -n1, s + L], [e0, y1, -n0, s]];
      for (const k of [0, 1, 2, 0, 2, 3]) { const [x, y, z, a] = q[k]; o.P.push(x, y, z); o.N.push(nx, 0, nz); o.F.push(a, y - f1, 1); o.UV.push(a, y); }
      s += L; } };
  const cap = (P, y, list) => list.push({ P, y });
  // traced outlines have jogs of a few cm and runs of collinear points: a box per edge then overlaps its neighbour
  // along the same face, and the two fight (a crawling hatch). Drop them before building runs along an outline.
  const simple = P0 => { let Q = P0.slice(); for (let pass = 0; pass < 4; pass++) { const o = []; for (let i = 0; i < Q.length; i++) { const a = Q[(i + Q.length - 1) % Q.length], p = Q[i], b = Q[(i + 1) % Q.length];
      const u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v); if (lu < .15 || lv < .15 || Math.abs(u[0] * v[1] - u[1] * v[0]) / (lu * lv) < .17) continue; o.push(p); } if (o.length === Q.length || o.length < 3) break; Q = o; } return Q; };
  // a box between two plan points (a run along a, b), w across, from y0 up h
  const run = (list, a, b, w, y0, h, off = 0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .05) return; const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const G = new THREE.BoxGeometry(L, h, w); G.rotateY(Math.atan2(d[1], d[0])); G.translate((a[0] + b[0]) / 2 - d[1] * off, y0 + h / 2, -((a[1] + b[1]) / 2 + d[0] * off)); list.push(G); };
  // a glass railing round an edge loop (inside the edge), with a dark top rail
  const railing = (P, y, skipInside) => { P = simple(ccw(P)); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (skipInside && skipInside(a, b)) continue;
    run(parts.glass, a, b, .02, y + .01, .99, .08); run(parts.rail, a, b, .05, y + 1.0, .05, .08); } };
  // the roof's edge as on H2: the walls carried 30 cm above the roof, its inner face grey, and a grey metal coping
  // over the top with a lip outside the cladding. A bare wall ending at the roof made the blocks read as cubes.
  const UP = .3, parapet = (P, y) => { P = simple(ccw(P)); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length];
    run(parts.coping, a, b, .25, y - .02, UP + .02, .125); run(parts.coping, a, b, .33, y + UP, .05, .145); } };
  const inPoly = ([x, z], P) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, c] = P[i], [d, e] = P[j]; if ((c > z) !== (e > z) && x < (d - a) * (z - c) / (e - c) + a) r = !r; } return r; };
  // balconies on the edges facing the fjord (outward normal between east-south-east and west-south-west)
  const balconies = (P, floors, f1) => { P = ccw(P);
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 5) continue;
      const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], nrm = [d[1], -d[0]], bear = (Math.atan2(nrm[0], nrm[1]) * 180 / Math.PI + 360) % 360; if (bear < 100 || bear > 260) continue;
      const k = Math.floor((L - 1) / 5.5); for (let j = 0; j < k; j++) { const t = (j + .5) * L / k, c = [a[0] + d[0] * t, a[1] + d[1] * t];
        const p = (s, o) => [c[0] + d[0] * s + nrm[0] * o, c[1] + d[1] * s + nrm[1] * o], W = 1.5, D = 1.5;
        for (const fl of floors) { const y = f1 + fl * S - .2;
          run(parts.slab, p(-W, D / 2), p(W, D / 2), D, y, .2);
          for (const [q0, q1] of [[p(-W, D), p(W, D)], [p(-W, .02), p(-W, D)], [p(W, .02), p(W, D)]]) { run(parts.glass, q0, q1, .02, y + .21, .99, .03); run(parts.rail, q0, q1, .05, y + 1.2, .05, .03); } } } } };

  for (const t of site.telleviko || []) {
    const P = dec(t.p), base = t.b / 10, f1 = t.f1 / 10, c = '#ad9887';   // the same taupe fibre-cement panels on every block (the renders)
    if (t.foot) {   // H1: floors 1-2 on the outline, floor 3 under the top floor's outline, floor 4 set back with its terrace
      const foot = dec(t.foot), roof = dec(t.roof), core = dec(t.core), bal = dec(t.balcony), f3 = f1 + 2 * S, f4 = f1 + 3 * S;
      prism(P, base, f3, c, f1); cap(P, f3, flats.deck); railing(P, f3, (a, b) => inPoly([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], foot));
      prism(foot, f3, f4, c, f1); cap(foot, f4, flats.deck); railing(foot, f4 + .35);
      prism(roof, f4, f4 + 3.1 + UP, c, f1); cap(roof, f4 + 3.1, flats.roof); parapet(roof, f4 + 3.1);
      prism(core, f3, f4 + 3.4, '#6f6a64', f1); cap(core, f4 + 3.4, flats.roof);
      { const loop = simple(ccw(foot)); for (let i = 0; i < loop.length; i++) run(parts.slab, loop[i], loop[(i + 1) % loop.length], .2, f4, .35, .1); }   // the terrace's solid parapet
      cap(bal, f4 - .03, flats.deck); railing(bal, f4);
      balconies(P, [1], f1);
    } else {
      const top = f1 + t.n * S;
      prism(P, base, top + .4 + UP, c, f1); cap(P, top + .4, t.rc === '#8d8a52' ? flats.sedum : flats.roof); parapet(P, top + .4);
      balconies(P, Array.from({ length: t.n - 1 }, (_, i) => i + 1), f1);
    }
  }
  for (const [c, o] of walls) { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(o.P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3));
    G.setAttribute('facade', new THREE.Float32BufferAttribute(o.F, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(o.UV, 2)); G.computeBoundingSphere();
    const me = new THREE.Mesh(G, cladMat(c, u, S)); me.castShadow = me.receiveShadow = true; g.add(me); }
  const capMesh = (list, m) => { const geos = list.map(({ P, y }) => { const sh = new THREE.Shape(ccw(P).map(([e, n]) => new THREE.Vector2(e, n))), G = new THREE.ShapeGeometry(sh); G.rotateX(-Math.PI / 2); G.translate(0, y, 0); return G; });
    if (!geos.length) return; const me = new THREE.Mesh(THREE.mergeGeometries(geos), m); me.receiveShadow = true; me.castShadow = true; g.add(me); };
  capMesh(flats.roof, new THREE.MeshStandardMaterial({ color: '#4a4c4e', roughness: .9 }));
  capMesh(flats.sedum, surfMat('sedum', '#ffffff'));   // sedum roofs (the prospectus)
  capMesh(flats.deck, new THREE.MeshStandardMaterial({ color: '#8f8a82', roughness: .9 }));
  const partMesh = (list, m, shadow) => { if (!list.length) return; const me = new THREE.Mesh(THREE.mergeGeometries(list), m); me.castShadow = shadow; me.receiveShadow = true; g.add(me); };
  partMesh(parts.slab, new THREE.MeshStandardMaterial({ color: '#d9d6cf', roughness: .8 }), true);
  partMesh(parts.coping, new THREE.MeshStandardMaterial({ color: '#9aa3a8', roughness: .45, metalness: .3 }), true);   // H2's cap
  partMesh(parts.rail, new THREE.MeshStandardMaterial({ color: '#2b2a29', roughness: .5, metalness: .4 }), true);
  partMesh(parts.glass, new THREE.MeshPhysicalMaterial({ color: '#c9dadd', transparent: true, opacity: .28, roughness: .05, metalness: 0, depthWrite: false, side: THREE.DoubleSide }), false);
  return g;
}
