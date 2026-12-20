// Builds site/site.json and the ground-cover PNGs for the Telleviko model from Kartverket (terrain, surface, building
// outlines) and OpenStreetMap. Run: node tools/site/build.cjs .   (after fetch.cjs; fit.cjs gives NORTH and O)
// Telleviko is not built yet: its nine blocks are planned outlines in FKB (pink), and the lidar has the hillside.
const fs = require('fs'), path = require('path');
const { C, utm, decode, grid, inPoly, area, grayPng } = require('./lib.cjs');
const { contours, area2 } = require('./contour.cjs');
const OUT = process.argv[2]; fs.mkdirSync(path.join(OUT, 'site'), { recursive: true });

/* ---- frame: where the flat sits. World = metres east/north of the address point (Tellevikbakken 38, H1); H2-402 is in H2. */
const NORTH = 45.3;                 // compass bearing of the drawing's up (fit.mjs: the drawing's floor-4 inset on H2's FKB outline)
const O = [-20.26, 39.02];          // the drawing's (0,0), metres east/north of the address point
const STOREY = 3.0;
const t = NORTH * Math.PI / 180, EX = [Math.sin(t + Math.PI / 2), Math.cos(t + Math.PI / 2)], NZ = [-Math.sin(t), -Math.cos(t)];
const toWorld = (x, z) => [O[0] + x * EX[0] + z * NZ[0], O[1] + x * EX[1] + z * NZ[1]];
const toModel = (e, n) => { const de = e - O[0], dn = n - O[1]; return [de * EX[0] + dn * EX[1], de * NZ[0] + dn * NZ[1]]; };
const CEN = toWorld(11.5, 8);       // rings and textures centre on the flat
const TERRACE = [18.4, 7.0];        // where the horizon is measured from: the middle of the roof terrace

const dtm1 = grid('dtm_1m.tif', 800, 1), dom1 = grid('dom_1m.tif', 800, 1), dtm2 = grid('dtm_2m.tif', 1500, 2), dom2 = grid('dom_2m.tif', 1500, 2);
const dtm5 = grid('dtm_mid.tif', 1500, 5), dtm50 = grid('dtm_far.tif', 15000, 50), dtm200 = grid('dtm_vfar.tif', 48000, 200);
const ground = (e, n) => { let v = dtm1.at(e, n); if (!Number.isFinite(v)) v = dtm2.at(e, n); if (!Number.isFinite(v)) v = dtm5.at(e, n); if (!Number.isFinite(v)) v = dtm50.at(e, n); if (!Number.isFinite(v)) v = dtm200.at(e, n); return Number.isFinite(v) ? v : 0; };
const surf = (e, n) => { let v = dom1.at(e, n); if (!Number.isFinite(v)) v = dom2.at(e, n); return v; };
const dm = v => Math.round(v * 10);

/* ---- Telleviko: the planned outlines (pink in FKB), one per block. Storeys from the unit list (H7-9 not on sale yet). */
const fk = JSON.parse(fs.readFileSync(path.join(__dirname, 'cache/fkb_wide.json'))), fim = decode(fs.readFileSync(path.join(__dirname, 'cache/fkb_wide.png')));
const pinkM = new Uint8Array(fk.W * fk.H); for (let i = 0; i < pinkM.length; i++) { const r = fim.rgb[i * 3], g = fim.rgb[i * 3 + 1], b = fim.rgb[i * 3 + 2]; pinkM[i] = r > 200 && r - g > 25 && r - b > 25 ? 1 : 0; }
const pxToWorld = ([x, y]) => [fk.x0 + x / fk.S - C.E, fk.y1 - y / fk.S - C.N];
const PINK = contours(pinkM, fk.W, fk.H, 1.2).filter(l => area2(l) < 0 && -area2(l) / fk.S / fk.S > 20).map(l => l.map(pxToWorld));
const cOf = P => [P.reduce((a, p) => a + p[0], 0) / P.length, P.reduce((a, p) => a + p[1], 0) / P.length];
// which block is which: the drawing's locator sketch, north up (H9 top left ... H4 bottom)
const HOUSES = { 1: [4, -1], 2: [-29, 32], 3: [-47, 15], 4: [-49, -20], 5: [-50, 57], 6: [-90, 29], 7: [-110, 63], 8: [-82, 81], 9: [-111, 94] };   // outline centroids; the square at (-27,-3) is not a house
const FLOORS = { 1: 4, 2: 4, 3: 3, 4: 3, 5: 5, 6: 3, 7: 3, 8: 3, 9: 3 };
// cladding as in the renders (green and brown wood panels); sedum roofs on houses 2, 3, 4 and 6 (the prospectus)
const CLAD = { 1: '#b39373', 2: '#b39373', 3: '#8a6b55', 4: '#6f8b73', 5: '#9b7a5f', 6: '#7b6150', 7: '#86a08a', 8: '#8d6c56', 9: '#7d9a83' }, SEDUM = { 2: 1, 3: 1, 4: 1, 6: 1 };
const blocks = PINK.map(P => { const c = cOf(P); let best = null; for (const [h, q] of Object.entries(HOUSES)) { const d = Math.hypot(c[0] - q[0], c[1] - q[1]); if (!best || d < best.d) best = { h: +h, d }; } return { P, c, house: best.d < 6 ? best.h : 0 }; });
const HOME = blocks.find(b => b.house === 2); if (!HOME) throw new Error('no outline for H2');
const inBlock = (e, n) => inPoly([e, n], HOME.P);
// Floor 4's floor above sea level. No levels are published: as for the other blocks, floor 1 meets the ground on the
// uphill side (the outline's 80th percentile of the lidar ground) and there are three storeys of about 3.0 m below.
const FLOOR = (() => { const gs = HOME.P.map(p => ground(...p)).sort((x, y) => x - y); return Math.round((gs[Math.floor(gs.length * .8)] + 3 * STOREY) * 10) / 10; })();
console.log('H2: ground', HOME.P.map(p => ground(...p)).sort((x, y) => x - y).filter((v, i, a) => i % Math.ceil(a.length / 6) === 0).map(v => v.toFixed(1)).join(' '), '-> floor 4 at', FLOOR);
console.log('telleviko', blocks.map(b => 'H' + b.house + '@' + b.c.map(v => v.toFixed(0)).join(',')).join(' '));
// the site as a whole: the blocks' hull and a margin; inside it the old canopy is gone and the ground is laid as lawn
const hull = (() => { const pts = blocks.flatMap(b => b.P).sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = []; for (const p of pts) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.slice().reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  const h = lo.slice(0, -1).concat(up.slice(0, -1)), c = cOf(h); return h.map(([e, n]) => { const d = Math.hypot(e - c[0], n - c[1]); return [e + (e - c[0]) / d * 6, n + (n - c[1]) / d * 6]; }); })();
const inSite = (e, n) => inPoly([e, n], hull);
const BLOCK = [];

/* ---- OSM */
const osm = JSON.parse(fs.readFileSync(path.join(__dirname, 'cache/osm.json'))).elements;
const P = g => g.map(q => { const [e, n] = utm(q.lat, q.lon); return [e - C.E, n - C.N]; });
const enc = pts => { const o = []; let pe = 0, pn = 0; for (const [e, n] of pts) { const a = dm(e), b = dm(n); o.push(a - pe, b - pn); pe = a; pn = b; } return o; };
const rings = e => { if (e.type === 'way') return e.geometry ? [{ role: 'outer', pts: P(e.geometry) }] : [];
  if (e.type === 'relation') return (e.members || []).filter(m => m.geometry && (m.role === 'outer' || m.role === 'inner')).map(m => ({ role: m.role, pts: P(m.geometry) }));
  return []; };
// relation members come as separate ways: join them into closed rings
function join(rs) { const out = [], pool = rs.map(r => ({ ...r, pts: r.pts.slice() }));
  while (pool.length) { let r = pool.shift(); let guard = 0;
    while (Math.hypot(r.pts[0][0] - r.pts[r.pts.length - 1][0], r.pts[0][1] - r.pts[r.pts.length - 1][1]) > .5 && guard++ < 500) {
      const end = r.pts[r.pts.length - 1], k = pool.findIndex(q => q.role === r.role && (Math.hypot(q.pts[0][0] - end[0], q.pts[0][1] - end[1]) < .5 || Math.hypot(q.pts[q.pts.length - 1][0] - end[0], q.pts[q.pts.length - 1][1] - end[1]) < .5));
      if (k < 0) break; const q = pool.splice(k, 1)[0]; const pts = Math.hypot(q.pts[0][0] - end[0], q.pts[0][1] - end[1]) < .5 ? q.pts : q.pts.slice().reverse(); r.pts.push(...pts.slice(1)); }
    out.push(r); }
  return out; }
const AREA = { grass: 'grass', park: 'grass', garden: 'grass', playground: 'play', village_green: 'grass', meadow: 'grass', recreation_ground: 'grass', cemetery: 'grass',
  wood: 'wood', forest: 'wood', scrub: 'scrub', heath: 'scrub', wetland: 'wet', water: 'water', riverbank: 'water', sand: 'sand', beach: 'sand', bare_rock: 'rock', cliff: null,
  pitch: 'pitch', track: 'trackfield', parking: 'paved', pedestrian: 'paved', residential: 'res', retail: 'paved2', commercial: 'paved2', industrial: 'paved2', farmland: 'farm', construction: 'sand', school: 'res', kindergarten: 'res' };
const ROADW = { motorway: 11, trunk: 10, primary: 8.5, secondary: 7.5, tertiary: 6.5, unclassified: 5.5, residential: 5.5, living_street: 4.5, service: 3.5, motorway_link: 6, trunk_link: 6, primary_link: 6,
  pedestrian: 4, footway: 2, cycleway: 2.5, path: 1.5, track: 2.5, steps: 2, platform: 3 };
const RK = { motorway: 0, trunk: 0, primary: 0, secondary: 0, tertiary: 1, unclassified: 1, residential: 1, living_street: 1, service: 1, motorway_link: 0, trunk_link: 0, primary_link: 0, pedestrian: 2, footway: 2, cycleway: 2, platform: 2, path: 3, track: 3, steps: 4 };
const B = [], R = [], A = [], RAIL = [];
for (const e of osm) { const tg = e.tags || {};
  if (tg.building && tg.building !== 'roof' && e.type !== 'node') {
    const rs = join(rings(e)).filter(r => r.role === 'outer' && r.pts.length > 3); if (!rs.length) continue; const pts = rs[0].pts.slice(0, -1);
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cn = pts.reduce((a, p) => a + p[1], 0) / pts.length; if (Math.abs(cx) > 1500 || Math.abs(cn) > 1500) continue;
    if (inSite(cx, cn) || pts.filter(p => inSite(...p)).length > pts.length / 2) continue;
    const gs = pts.map(p => ground(...p)).filter(Number.isFinite), g0 = Math.min(...gs); const xs = pts.map(p => p[0]), ns = pts.map(p => p[1]);
    const ss = []; const step = Math.abs(cx) < 790 && Math.abs(cn) < 790 ? 1 : 2;
    for (let x = Math.min(...xs) + .5; x < Math.max(...xs); x += step) for (let n = Math.min(...ns) + .5; n < Math.max(...ns); n += step) if (inPoly([x, n], pts)) { const s = surf(x, n); if (Number.isFinite(s)) ss.push(s); }
    if (!ss.length) { const s = surf(cx, cn); if (Number.isFinite(s)) ss.push(s); }
    ss.sort((a, b) => a - b); const q = f => ss[Math.min(ss.length - 1, Math.floor(f * ss.length))];
    const lv = +tg['building:levels'] || (tg.building === 'apartments' ? 4 : tg.building === 'garage' || tg.building === 'shed' ? 1 : 2);
    let top = ss.length ? q(.8) : g0 + lv * 3; if (top - g0 < 2.2) top = g0 + Math.max(2.5, Math.min(lv * 3, 6));
    const rec = { p: enc(pts), b: dm(g0 - .5 - FLOOR), t: dm(top - FLOOR) };
    // a gable where the lidar shows a ridge: a pitched roof over the outline's oriented rectangle (u along the ridge,
    // v at right angles to it)
    const ar = Math.abs(area(pts));
    if (ss.length > 8 && ar < 400 && q(.95) - q(.3) > 1.2) {
      let best = null; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < .5) continue; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], v = [-u[1], u[0]];
        const pu = pts.map(p => p[0] * u[0] + p[1] * u[1]), pv = pts.map(p => p[0] * v[0] + p[1] * v[1]); const A2 = (Math.max(...pu) - Math.min(...pu)) * (Math.max(...pv) - Math.min(...pv)); if (!best || A2 < best.A) best = { A: A2, u, v, u0: Math.min(...pu), u1: Math.max(...pu), v0: Math.min(...pv), v1: Math.max(...pv) }; }
      if (best && ar / best.A > .82) { if (best.u1 - best.u0 < best.v1 - best.v0) { best = { u: best.v, v: [-best.u[0], -best.u[1]], u0: best.v0, u1: best.v1, v0: -best.u1, v1: -best.u0 }; }
        rec.t = dm(q(.25) - FLOOR); rec.r = dm(q(.97) - FLOOR); rec.o = [best.u, best.v].flat().map(v => Math.round(v * 1000)).concat([best.u0, best.u1, best.v0, best.v1].map(dm)); } }
    B.push(rec); continue; }
  if (tg.highway && e.type === 'way' && e.geometry && ROADW[tg.highway] && tg.area !== 'yes' && tg.tunnel !== 'yes' && tg.tunnel !== 'building_passage' && tg.covered !== 'yes') {
    R.push({ k: RK[tg.highway], w: Math.round((+tg.width || ROADW[tg.highway]) * 10), p: enc(P(e.geometry)) }); continue; }
  if (tg.railway === 'light_rail' && e.type === 'way' && e.geometry && tg.tunnel !== 'yes') { RAIL.push(enc(P(e.geometry))); continue; }
  const kind = AREA[tg.leisure] || AREA[tg.landuse] || AREA[tg.natural] || (tg.amenity === 'parking' ? 'paved' : null) || (tg['area:highway'] ? 'paved' : null) || (tg.amenity && AREA[tg.amenity]) || (tg.highway === 'pedestrian' && tg.area === 'yes' ? 'paved' : null);
  if (kind && e.type !== 'node') { if (tg.parking === 'underground' || tg.location === 'underground') continue;
    const rs = join(rings(e)).filter(r => r.pts.length > 3); if (!rs.length) continue; if (e.type === 'way' && !e.geometry) continue;
    A.push({ k: kind, r: rs.map(r => enc(r.pts)) }); } }
// the other Telleviko blocks: flat roofs at their storeys above the ground on their uphill side
// The numbered ones are drawn as Telleviko blocks (engine/blocks.js): floor 1 at the uphill ground, wood-clad storeys,
// balconies; H1, in front of H2-402's terrace, with its real top floor from the H1-401 drawing (h1-top.json).
const TB = [], H1TOP = JSON.parse(fs.readFileSync(path.join(__dirname, 'h1-top.json')));
{ const r = H1TOP.north * Math.PI / 180, ex = [Math.sin(r + Math.PI / 2), Math.cos(r + Math.PI / 2)], nz = [-Math.sin(r), -Math.cos(r)];
  H1TOP.world = P => P.map(([x, z]) => [H1TOP.O[0] + x * ex[0] + z * nz[0], H1TOP.O[1] + x * ex[1] + z * nz[1]]); }
for (const b of blocks) { if (b === HOME) continue; const gs = b.P.map(p => ground(...p)).sort((x, y) => x - y), g0 = gs[0], gHi = gs[Math.floor(gs.length * .8)];
  if (b.house) { const rec = { h: b.house, p: enc(b.P), b: dm(g0 - .5 - FLOOR), f1: dm(gHi - FLOOR), n: FLOORS[b.house], c: CLAD[b.house], rc: SEDUM[b.house] ? '#8d8a52' : '#3e3f41' };
    if (b.house === 1) { rec.f1 = dm(20.5 - 3 * STOREY - FLOOR); for (const k of ['foot', 'roof', 'core', 'balcony']) rec[k] = enc(H1TOP.world(H1TOP[k])); }   // H1's floor 4 at 20.5 m, as fitted for H1-401
    TB.push(rec); continue; }
  B.push({ p: enc(b.P), b: dm(g0 - .5 - FLOOR), t: dm(gHi + (b.house ? FLOORS[b.house] : 1) * STOREY + .5 - FLOOR), c: CLAD[b.house] || '#8f8578', rc: SEDUM[b.house] ? '#8d8a52' : '#3e3f41' }); }
// big areas first, so small ones paint over them
const aOf = a => Math.abs(area((() => { const o = []; let e = 0, n = 0; for (let i = 0; i < a.r[0].length; i += 2) { e += a.r[0][i]; n += a.r[0][i + 1]; o.push([e, n]); } return o; })()));
A.sort((p, q) => aOf(q) - aOf(p));
A.push({ k: 'grass', r: [enc(hull)] });   // the finished site is lawns between the blocks (the renders); it paints last
console.log('osm', B.length, 'buildings', R.length, 'roads', A.length, 'areas', RAIL.length, 'rail');

/* ---- terrain rings: elevations in decimetres relative to the floor, row by row from the north-west */
function ring(half, res) { const n = Math.round(2 * half / res) + 1, a = new Int16Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const e = CEN[0] - half + i * res, nn = CEN[1] + half - j * res; a[j * n + i] = dm(ground(e, nn) - FLOOR); }
  return { half, res, n, h: Buffer.from(a.buffer).toString('base64') }; }
const RINGS = [ring(120, 1), ring(1450, 10), ring(14800, 148), ring(47600, 400)];   // the last: the mountain ranges beyond the fjord

/* ---- ground cover: 0 open, 1 low growth, 2 trees, 3 sea. PNGs centred on the flat */
function cover(file, half, res, dtm, dom) { const n = Math.round(2 * half / res), px = Buffer.alloc(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const e = CEN[0] - half + (i + .5) * res, nn = CEN[1] + half - (j + .5) * res; let g = dtm.at(e, nn), s = dom.at(e, nn); if (!Number.isFinite(g)) g = ground(e, nn); if (!Number.isFinite(s)) s = g;
    const h = s - g; px[j * n + i] = g < .35 ? 3 : h > 3 ? 2 : h > .6 ? 1 : 0; }
  fs.writeFileSync(path.join(OUT, 'site', file), grayPng(n, n, px)); return { file: 'site/' + file, half, res, n }; }
const COVER = [cover('cover-near.png', 120, .5, dtm1, dom1), cover('cover-mid.png', 1450, 2.5, dtm2, dom2)];

/* ---- trees: tops of the canopy (surface minus terrain), away from buildings, within 700 m */
const TR = []; { const half = 700, n = 2 * half, chm = new Float32Array(n * n), bmask = new Uint8Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const e = CEN[0] - half + i + .5, nn = CEN[1] + half - j - .5; const g = dtm1.at(e, nn), s = dom1.at(e, nn); chm[j * n + i] = Number.isFinite(g) && Number.isFinite(s) ? s - g : 0; }
  const stamp = pts => { const xs = pts.map(p => p[0]), ns = pts.map(p => p[1]); for (let e = Math.floor(Math.min(...xs)) - 2; e <= Math.max(...xs) + 2; e++) for (let nn = Math.floor(Math.min(...ns)) - 2; nn <= Math.max(...ns) + 2; nn++) {
      const i = Math.floor(e - (CEN[0] - half)), j = Math.floor(CEN[1] + half - nn); if (i < 0 || j < 0 || i >= n || j >= n) continue;
      let near = inPoly([e, nn], pts); if (!near) for (const [dx, dz] of [[-1.5, 0], [1.5, 0], [0, 1.5], [0, -1.5]]) if (inPoly([e + dx, nn + dz], pts)) { near = true; break; } if (near) bmask[j * n + i] = 1; } };
  for (const b of B) { const o = []; let e = 0, nn = 0; for (let i = 0; i < b.p.length; i += 2) { e += b.p[i] / 10; nn += b.p[i + 1] / 10; o.push([e, nn]); } if (Math.hypot(o[0][0] - CEN[0], o[0][1] - CEN[1]) < half + 50) stamp(o); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const e = CEN[0] - half + i + .5, nn = CEN[1] + half - j - .5; if (inSite(e, nn)) bmask[j * n + i] = 1; }
  for (let j = 2; j < n - 2; j++) for (let i = 2; i < n - 2; i++) { const k = j * n + i, h = chm[k]; if (h < 3 || h > 40 || bmask[k]) continue;
    let top = true, sum = 0; for (let dj = -2; dj <= 2 && top; dj++) for (let di = -2; di <= 2; di++) { const v = chm[k + dj * n + di]; if (v > h || (v === h && (dj < 0 || (dj === 0 && di < 0)))) { top = false; break; } if (Math.abs(di) <= 1 && Math.abs(dj) <= 1) sum += v; }
    if (!top || sum / 9 < h * .55) continue;
    const e = CEN[0] - half + i + .5, nn = CEN[1] + half - j - .5, r = Math.hypot(e - CEN[0], nn - CEN[1]); if (r > 450 && (i * 7 + j * 13) % 2) continue;   // thinner further out
    TR.push(dm(e), dm(nn), dm(dtm1.at(e, nn) - FLOOR), dm(h)); }
  // a wood's canopy has fewer high points than trees: fill it, one tree in each 5 m where the canopy stands and
  // none was found within 4.2 m
  const cell = new Map(), key = (e, nn) => Math.floor(e / 5) + ',' + Math.floor(nn / 5);
  for (let i = 0; i < TR.length; i += 4) { const e = TR[i] / 10, nn = TR[i + 1] / 10, k = key(e, nn); (cell.get(k) || cell.set(k, []).get(k)).push([e, nn]); }
  const taken = (e, nn) => { for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const p of cell.get((Math.floor(e / 5) + dx) + ',' + (Math.floor(nn / 5) + dz)) || []) if (Math.hypot(p[0] - e, p[1] - nn) < 4.2) return true; return false; };
  let filled = 0;
  for (let j = 3; j < n - 3; j += 5) for (let i = 3; i < n - 3; i += 5) { const k = j * n + i, h = chm[k]; if (h < 5 || h > 35 || bmask[k]) continue;
    const e = CEN[0] - half + i + .5, nn = CEN[1] + half - j - .5; if (taken(e, nn) || Math.hypot(e - CEN[0], nn - CEN[1]) < 40) continue;   // the scan predates the blocks: their building site had trees
    TR.push(dm(e), dm(nn), dm(dtm1.at(e, nn) - FLOOR), dm(h)); filled++; }
  console.log('wood filled with', filled); }
// Telleviko park: the lidar is older than the park, and has the trees cleared for its lawn. The lawn runs from the
// road down to the water as far as the boathouse (48,-159); the wood on the point beyond it stands. One tree in eight
// stays, young: the birches along the paths.
{ const dec = a => { const o = []; let e = 0, n = 0; for (let i = 0; i < a.length; i += 2) { e += a[i] / 10; n += a[i + 1] / 10; o.push([e, n]); } return o; };
  const park = A.filter(a => a.k === 'grass').map(a => dec(a.r[0])).find(P => inPoly([50, -120], P));
  if (park) { const out = []; let k = 0, cut = 0;
    for (let i = 0; i < TR.length; i += 4) { const e = TR[i] / 10, nn = TR[i + 1] / 10;
      if (nn > -150 && inPoly([e, nn], park)) { if (k++ % 8) { cut++; continue; } out.push(TR[i], TR[i + 1], TR[i + 2], Math.min(TR[i + 3], 50)); continue; }
      out.push(TR[i], TR[i + 1], TR[i + 2], TR[i + 3]); }
    // the point beyond the boathouse is a tall, dense wood (the park's own photos), thinner in the scan: plant it
    let planted = 0; const R = (i => () => (i = (i * 16807) % 2147483647) / 2147483647)(97);
    for (let nn = -150; nn > -230; nn -= 4.5) for (let e = -10; e < 125; e += 4.5) { const pe = e + (R() - .5) * 3, pn = nn + (R() - .5) * 3;
      if (!inPoly([pe, pn], park) || dtm1.at(pe, pn) < 1.5) continue;
      let free = true; for (let i = 0; i < out.length && free; i += 4) if (Math.hypot(out[i] / 10 - pe, out[i + 1] / 10 - pn) < 3.5) free = false;
      if (!free) continue; out.push(dm(pe), dm(pn), dm(dtm1.at(pe, pn) - FLOOR), dm(9 + R() * 7)); planted++; }
    TR.length = 0; TR.push(...out); console.log('park lawn: cleared', cut, 'trees; the point planted with', planted); } else console.warn('park not found'); }
console.log('trees', TR.length / 4);

/* ---- horizon from the terrace: highest angle per degree of azimuth (surface model near, terrain far) */
/* ---- the grounds round the blocks, as the developer's render: lawn with round shrubs and clumps of ornamental grass,
   low hedges along the buildings, a few young trees. Inside the site, clear of the blocks and the roads. */
const GARDEN = { s: [], g: [], h: [] };
{ let seed = 113; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const decP = a => { const o = []; let e = 0, n = 0; for (let i = 0; i < a.length; i += 2) { e += a[i] / 10; n += a[i + 1] / 10; o.push([e, n]); } return o; };
  const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const roads = R.map(r => ({ w: r.w / 20, P: decP(r.p) })), outl = blocks.map(b => b.P);
  const clear = (p, m) => { for (const P of outl) { if (inPoly(p, P)) return false; for (let i = 0; i < P.length; i++) if (segD(p, P[i], P[(i + 1) % P.length]) < m) return false; }
    for (const r of roads) for (let i = 0; i < r.P.length - 1; i++) if (segD(p, r.P[i], r.P[i + 1]) < r.w + 1.2) return false; return true; };
  const hx = hull.map(p => p[0]), hn = hull.map(p => p[1]), pick = () => [Math.min(...hx) + rnd() * (Math.max(...hx) - Math.min(...hx)), Math.min(...hn) + rnd() * (Math.max(...hn) - Math.min(...hn))];
  const y = p => dm(ground(...p) - FLOOR);
  for (let i = 0, k = 0; i < 6000 && k < 420; i++) { const p = pick(); if (!inSite(...p) || !clear(p, 2.2)) continue; k++;
    if (rnd() < .55) { // a bed: a shrub with grass clumps round it
      GARDEN.s.push(dm(p[0]), dm(p[1]), y(p), dm(.5 + rnd() * .8));
      for (let j = 0, m = 1 + Math.floor(rnd() * 3); j < m; j++) { const a = rnd() * 6.28, q = [p[0] + Math.cos(a) * (1 + rnd()), p[1] + Math.sin(a) * (1 + rnd())]; if (clear(q, 1.5)) GARDEN.g.push(dm(q[0]), dm(q[1]), y(q), dm(.35 + rnd() * .3)); } }
    else if (rnd() < .93) GARDEN.g.push(dm(p[0]), dm(p[1]), y(p), dm(.35 + rnd() * .35));
    else if (!(() => { for (let i = 0; i < TR.length; i += 4) if (Math.hypot(TR[i] / 10 - p[0], TR[i + 1] / 10 - p[1]) < 5) return true; return false; })()) TR.push(dm(p[0]), dm(p[1]), y(p), dm(5 + rnd() * 3)); }
  // hedges along about half the block walls, 1.3 m out
  for (const P of outl) { const c = P.reduce((a, q) => [a[0] + q[0] / P.length, a[1] + q[1] / P.length], [0, 0]);
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 4 || rnd() < .45) continue;
      let nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if ((m[0] - c[0]) * nx + (m[1] - c[1]) * nz < 0) { nx = -nx; nz = -nz; }
      const p0 = [a[0] + (b[0] - a[0]) * .15 + nx * 1.3, a[1] + (b[1] - a[1]) * .15 + nz * 1.3], p1 = [a[0] + (b[0] - a[0]) * .85 + nx * 1.3, a[1] + (b[1] - a[1]) * .85 + nz * 1.3];
      if (!clear(p0, .9) || !clear(p1, .9) || !inSite(...p0)) continue;
      GARDEN.h.push(dm(p0[0]), dm(p0[1]), dm(p1[0]), dm(p1[1]), y(p0), y(p1)); } }
  console.log('garden: shrubs', GARDEN.s.length / 4, 'grass', GARDEN.g.length / 4, 'hedges', GARDEN.h.length / 6); }

const HZ = []; { const [oe, on] = toWorld(...TERRACE), h0 = FLOOR + 1.6;
  for (let az = 0; az < 360; az++) { const a = az * Math.PI / 180, de = Math.sin(a), dn = Math.cos(a); let best = -2;
    for (let r = 15; r < 47600; r += 1 + r * .012) { const e = oe + de * r, n = on + dn * r; if (inBlock(e, n)) continue;
      let h = inSite(e, n) ? ground(e, n) : r < 790 ? dom1.at(e, n) : r < 1490 ? dom2.at(e, n) : r < 14800 ? dtm50.at(e, n) + 8 : dtm200.at(e, n) + 8; if (!Number.isFinite(h)) continue;
      const el = Math.atan2(h - h0 - r * r / (2 * 6371000) * .87, r) * 180 / Math.PI; if (el > best) best = el; }
    HZ.push(Math.round(best * 10)); } }
console.log('horizon south', HZ[180] / 10, 'sw', HZ[225] / 10, 'max', Math.max(...HZ) / 10);

const site = { v: 1, attribution: 'Terrain, surface and building outlines © Kartverket; map data © OpenStreetMap contributors (ODbL)',
  frame: { north: NORTH, origin: O, floor: FLOOR, centre: CEN.map(v => Math.round(v * 100) / 100), storey: STOREY },
  // H2's own outline in the model's frame (drawing metres) and the ground under it, for the floors below the flat
  home: { outline: HOME.P.map(p => toModel(...p).map(v => Math.round(v * 100) / 100)), ground: Math.round((Math.min(...HOME.P.map(p => ground(...p))) - FLOOR) * 100) / 100 },
  rings: RINGS, cover: COVER, block: BLOCK, buildings: B, telleviko: TB, garden: GARDEN, roads: R, areas: A, rail: RAIL,
  trees: Buffer.from(Int16Array.from(TR).buffer).toString('base64'), horizon: HZ };
const json = JSON.stringify(site); fs.writeFileSync(path.join(OUT, 'site', 'site.json'), json);
console.log('site.json', (json.length / 1024).toFixed(0), 'KB', COVER.map(c => c.file + ' ' + (fs.statSync(path.join(OUT, c.file)).size / 1024).toFixed(0) + 'KB').join(', '));
