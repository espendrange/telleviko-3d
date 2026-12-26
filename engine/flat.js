// Builds the flat from what tools/trace.mjs found in the sales drawing: wall layers (outlines with holes, each with a
// height interval), openings, rooms and the roof outline. Walls can run at any angle, so everything here works with
// polygons rather than axis-aligned boxes. Model frame: x = drawing u (m), z = drawing v (m), y up from the floor.
//
// Every wall face is given to the room it faces, so each room has its own paint material (B.paint[roomId]); faces
// toward the outside or the terrace get the facade cladding.
import * as THREE from './three.js';
import { mat, surfMat, paintMat, GLASS } from './materials.js';
import { inPoly, polyArea, centroid } from './util.js';

const WHITE = '#f2f0eb', FRAME = '#6b3a2c', RAIL = '#3b3d3f',   // frames: the warm wood of the prospectus pictures (pages 12, 23)
      SILL = '#d9d6cf', FACADE = '#ad9887', ROOF = '#3e3f41', CEIL = '#fbfbf9';
const shapeOf = (outer, holes = []) => { const s = new THREE.Shape(outer.map(([x, z]) => new THREE.Vector2(x, -z))); for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z)))); return s; };
// a plan outline (with holes) extruded from y0 to y1; plan [x, z] as everywhere else
export function slab(outer, holes, y0, y1) {
  const g = new THREE.ExtrudeGeometry(shapeOf(outer, holes), { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return g;
}

export function buildFlat(scene, geo, extra) {
  const area = P => P.reduce((a, q, i) => { const r = P[(i + 1) % P.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0) / 2;
  const H = geo.H, rooms = geo.rooms.filter(r => r.poly).map(r => ({ ...r, poly: r.poly.map(p => [p[0], p[1]]) }));
  if (extra.balcony) rooms.push({ ...extra.balcony, area: polyArea(extra.balcony.poly) });
  rooms.forEach((r, i) => { r.i = i; r.area = r.area || polyArea(r.poly); r.centre = centroid(r.poly); });
  const roomAt = (x, z) => { let best = null; for (const r of rooms) if (inPoly([x, z], r.poly) && (!best || r.area < best.area)) best = r; return best; };
  const indoor = r => r && r.kind !== 'out';

  /* floors: oak indoors, beige Paleo tiles in the bathrooms, decking outside, concrete in the stores */
  const floors = new THREE.Group(); scene.add(floors);
  // the deck boards run along the front wall, as the renders lay them
  const deckTurn = (k, m) => { if (k !== 'deck') return m; const t = m.map.clone(); t.center.set(.5, .5); t.rotation = Math.PI / 2; t.needsUpdate = true; m.map = t; if (m.bumpMap) m.bumpMap = t; return m; };
  const FLOOR = { living: 'oak', bed: 'oak', hall: 'oak', wet: 'paleo', store: 'concrete', out: 'deck' };
  const floorMats = {};
  for (const r of rooms) { const k = FLOOR[r.kind] || 'oak', m = floorMats[k] || (floorMats[k] = deckTurn(k, surfMat(k, k === 'deck' ? '#cf9d72' : k === 'oak' ? '#f0dcc4' : '#ffffff')));   // oak: the warm light oak of the prospectus
    const g = new THREE.ShapeGeometry(shapeOf(r.poly)); g.rotateX(-Math.PI / 2); const me = new THREE.Mesh(g, m); me.position.y = r.kind === 'out' ? -.03 : .002; me.receiveShadow = true; me.userData.room = r; r.mesh = me; floors.add(me); }
  // under the floors, so there is no gap under thin walls or at the edges
  { const g = new THREE.ShapeGeometry(shapeOf(geo.foot)); g.rotateX(-Math.PI / 2); const me = new THREE.Mesh(g, mat('#b8b3aa')); me.position.y = -.05; me.receiveShadow = true; floors.add(me); }

  /* walls: every layer extruded; side faces sorted by what they face */
  const walls = new THREE.Group(); scene.add(walls);
  // the bathrooms are tiled to the ceiling; every other room is painted
  const paint = {}, wetWall = surfMat('paleo'); for (const r of rooms) if (indoor(r)) paint[r.id] = r.kind === 'wet' ? wetWall : paintMat(WHITE);
  const facade = surfMat('clad', FACADE), planks = surfMat('planks', '#ad9887'), cap = mat('#9aa3a8', { roughness: .45, metalness: .3 }), reveal = paintMat(WHITE), glassM = GLASS;
  const inside = new Set([reveal, ...Object.values(paint), ...rooms.filter(indoor).map(r => floorMats[FLOOR[r.kind] || 'oak'])]);   // lit as rooms, see stage.lightInside
  const matList = [facade, planks, cap, reveal, ...rooms.filter(indoor).map(r => paint[r.id])], matIx = new Map(matList.map((m, i) => [m, i]));
  // each side triangle goes to the room 12 cm in front of it (or the facade); tops and bottoms are caps
  const groupsOf = matList.map(() => []), glassGeos = [], e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
  const TOP = Math.max(...geo.layers.map(L => L.y1)), railings = [];
  // The trace draws a lintel or sill with one end a little slanted (up to 2 cm), which left a wedge of gap against the
  // wall beside it, the wall's painted end showing through as a light line: square each to its opening's frame, a
  // centimetre into the walls at both ends (a flush seam still let a hairline of light through).
  const opById = new Map(geo.openings.map(o => [o.id, o]));
  for (const L of geo.layers) { const o = opById.get(L.id.split(':')[0]); if (!o || !/:(head|sill)$/.test(L.id)) continue;
    const d = [(o.b[0] - o.a[0]) / o.w, (o.b[1] - o.a[1]) / o.w], nn = [-d[1], d[0]];
    L.shapes = L.shapes.map(s => { const u = s.o.map(p => (p[0] - o.a[0]) * d[0] + (p[1] - o.a[1]) * d[1]), v = s.o.map(p => (p[0] - o.a[0]) * nn[0] + (p[1] - o.a[1]) * nn[1]);
      const u0 = Math.min(...u) - .01, u1 = Math.max(...u) + .01, v0 = Math.min(...v), v1 = Math.max(...v), at = (uu, vv) => [o.a[0] + d[0] * uu + nn[0] * vv, o.a[1] + d[1] * uu + nn[1] * vv];
      const r = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
      return { o: s.o.length && ((r[1][0] - r[0][0]) * (r[2][1] - r[0][1]) - (r[1][1] - r[0][1]) * (r[2][0] - r[0][0]) > 0) === (area(s.o) > 0) ? r : r.reverse(), h: [] }; }); }
  for (const L of geo.layers) for (const s of L.shapes) {
    if (L.glass && L.id.startsWith('parapet')) { railings.push([s.o, L.y0, L.y1]); continue; }
    const g = slab(s.o, s.h, L.y0, L.y1); if (L.glass) { glassGeos.push(g); continue; }
    const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array;
    for (let t = 0; t < P.length / 9; t++) {
      const k = t * 9; e1.set(P[k + 3] - P[k], P[k + 4] - P[k + 1], P[k + 5] - P[k + 2]); e2.set(P[k + 6] - P[k], P[k + 7] - P[k + 1], P[k + 8] - P[k + 2]); n.crossVectors(e1, e2).normalize();
      let m = cap;
      // the underside of a lintel and the top of a sill are seen: paint them, only the hidden top and foot of the walls stay cap
      if (Math.abs(n.y) >= .5) { const y = P[k + 1], x = (P[k] + P[k + 3] + P[k + 6]) / 3, z = (P[k + 2] + P[k + 5] + P[k + 8]) / 3; if (y > .05 && y < TOP - .05 && inPoly([x, z], geo.roof)) m = reveal; }
      // in an opening (no room in front, but inside the storey's roof outline): the reveal round a window or door
      if (Math.abs(n.y) < .5) { const x = (P[k] + P[k + 3] + P[k + 6]) / 3 + n.x * .12, z = (P[k + 2] + P[k + 5] + P[k + 8]) / 3 + n.z * .12, r = roomAt(x, z); m = indoor(r) ? paint[r.id] : !r && inPoly([x, z], geo.roof) ? reveal : r && r.kind === 'out' && n.x > .7 && x > 15.5 ? planks : facade; }   // planks only on the front (east) walls onto the terrace, as drawn
      groupsOf[matIx.get(m)].push([P.subarray(k, k + 9), N.subarray(k, k + 9), U.subarray(t * 6, t * 6 + 6)]);
    }
  }
  // one geometry, triangles ordered so each material is one draw group
  { const Wg = new THREE.BufferGeometry(), P2 = [], N2 = [], U2 = []; let start = 0;
    groupsOf.forEach((list, mi) => { for (const [p, q, u] of list) { P2.push(...p); N2.push(...q); U2.push(...u); } Wg.addGroup(start, list.length * 3, mi); start += list.length * 3; });
    Wg.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); Wg.setAttribute('normal', new THREE.Float32BufferAttribute(N2, 3)); Wg.setAttribute('uv', new THREE.Float32BufferAttribute(U2, 2));
    const me = new THREE.Mesh(Wg, matList); me.castShadow = me.receiveShadow = true; walls.add(me); }
  for (const g of glassGeos) { const me = new THREE.Mesh(g, glassM); walls.add(me); }
  // The terrace railing as in the renders: sheets of faintly smoky glass between posts so slim they almost vanish, a
  // light line along the glass's top edge, and a flat handrail in the frames' red-brown. The drawing gives it as a strip outline over the parapet: an inner and an outer path,
  // joined by the two end caps; the railing runs down the middle.
  { const railM = mat(FRAME, { roughness: .42, metalness: .35 }), SPAN = 1.3, edgeM = mat('#dfe6e3', { roughness: .2 }),
      paneM = new THREE.MeshStandardMaterial({ color: '#7d8783', transparent: true, opacity: .22, roughness: .05, metalness: .1, depthWrite: false });
    const put = (geom, m, x, y, z, ry = 0) => { const me = new THREE.Mesh(geom, m); me.position.set(x, y, z); me.rotation.y = ry; me.castShadow = !m.transparent; me.receiveShadow = true; walls.add(me); return me; };
    for (const [P, y0, y1] of railings) {
      const n = P.length / 2, A = P.slice(1, n + 1), Bp = [...P.slice(n + 1), P[0]].reverse(), C = A.map((a, i) => [(a[0] + Bp[i][0]) / 2, (a[1] + Bp[i][1]) / 2]);
      const top = y1, base = y0, postG = new THREE.BoxGeometry(.012, top - base, .03);
      for (let i = 0; i < C.length - 1; i++) {
        const [ax, az] = C[i], [bx, bz] = C[i + 1], L = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax), k = Math.max(1, Math.ceil(L / SPAN)), st = L / k;
        put(new THREE.BoxGeometry(L + .07, .035, .07), railM, (ax + bx) / 2, top, (az + bz) / 2, ry);
        put(new THREE.BoxGeometry(L, .012, .016), edgeM, (ax + bx) / 2, top - .07, (az + bz) / 2, ry);
        for (let j = 0; j <= k; j++) { if (j === 0 && i > 0) continue; const t = j / k; put(postG, railM, ax + (bx - ax) * t, (base + top) / 2, az + (bz - az) * t, ry); }
        for (let j = 0; j < k; j++) { const t = (j + .5) / k; put(new THREE.BoxGeometry(st - .024, top - base - .08, .012), paneM, ax + (bx - ax) * t, (base + top) / 2 - .01, az + (bz - az) * t, ry); }
      }
    } }

  /* windows and glazed doors: a pane in the middle of the wall and a dark frame round it */
  const leafSegs = [], leafM = mat('#f5f4f0', { roughness: .45 }), frontM = mat('#e9e7e2', { roughness: .5 }), steelM = mat('#b9bbbd', { metalness: .9, roughness: .3 });
  const frameM = mat(FRAME, { roughness: .55 }), railM = mat(RAIL, { roughness: .5 }), sillM = mat(SILL), panes = new THREE.Group(); walls.add(panes);
  const along = (o, s, k, y) => { const d = [(o.b[0] - o.a[0]) / o.w, (o.b[1] - o.a[1]) / o.w], nn = [-d[1], d[0]]; return new THREE.Vector3(o.a[0] + d[0] * s + nn[0] * k, y, o.a[1] + d[1] * s + nn[1] * k); };
  const bar = (o, s0, s1, y0, y1, th, m, k = 0) => { const me = new THREE.Mesh(new THREE.BoxGeometry(s1 - s0, y1 - y0, th), m); const c = along(o, (s0 + s1) / 2, k, (y0 + y1) / 2); me.position.copy(c); me.rotation.y = -Math.atan2(o.b[1] - o.a[1], o.b[0] - o.a[0]); me.castShadow = m !== GLASS; me.receiveShadow = true; panes.add(me); return me; };
  // which side of an opening is outdoors: +1 if the room 15 cm out along its normal is not indoors
  const outSide = o => { const p = along(o, o.w / 2, o.t / 2 + .15, 0); return indoor(roomAt(p.x, p.z)) ? -1 : 1; };
  // openings side by side in one wall leave a strip of wall too thin to trace: put it back, painted inside, clad outside
  for (const o of geo.openings) for (const q of geo.openings) { if (o === q || !['win', 'slide'].includes(o.kind) || !['win', 'slide'].includes(q.kind)) continue;
    const d = [(o.b[0] - o.a[0]) / o.w, (o.b[1] - o.a[1]) / o.w], par = p => (p[0] - o.a[0]) * d[0] + (p[1] - o.a[1]) * d[1], off = p => (p[0] - o.a[0]) * -d[1] + (p[1] - o.a[1]) * d[0];
    if (Math.abs(off(q.a)) > .05 || Math.abs(off(q.b)) > .05) continue; const s0 = o.w, s1 = Math.min(par(q.a), par(q.b)); if (s1 <= s0 || s1 - s0 > .35) continue;
    const so = outSide(o), inR = roomAt(...(() => { const p = along(o, o.w / 2, -so * (o.t / 2 + .15), 0); return [p.x, p.z]; })()), inM = (inR && paint[inR.id]) || reveal;
    const m = new THREE.Mesh(new THREE.BoxGeometry(s1 - s0 + .02, H + 1.15, o.t), [reveal, reveal, reveal, reveal, so > 0 ? facade : inM, so > 0 ? inM : facade]);
    m.position.copy(along(o, (s0 + s1) / 2, 0, (H + 1.15) / 2)); m.rotation.y = -Math.atan2(o.b[1] - o.a[1], o.b[0] - o.a[0]); m.castShadow = m.receiveShadow = true; walls.add(m); }
  for (const o of geo.openings) {
    const ko = ['win', 'slide'].includes(o.kind) ? outSide(o) * (o.t / 2 - (o.kind === 'slide' ? .14 : .08)) : 0;   // set near the outer face, the deep reveal inside
    if (o.kind === 'slide') {
      // drawn half open, so the way out shows: the fixed pane at the a end, the moving one parked behind it
      const f = .065, y1 = o.head, h = o.w / 2 + .03;
      for (const k of [ko, ko - Math.sign(ko) * .06]) { bar(o, 0, h, f, y1 - f, .02, GLASS, k); bar(o, 0, f, 0, y1, .05, frameM, k); bar(o, h - f, h, 0, y1, .05, frameM, k); bar(o, 0, h, y1 - f, y1, .05, frameM, k); bar(o, 0, h, 0, f, .05, frameM, k); }
      bar(o, 0, o.w, 0, .02, o.t * .8, frameM); bar(o, 0, o.w, y1 - .02, y1, o.t * .8, frameM);   // threshold and head track
    } else if (o.kind === 'win') {
      const f = .06, y0 = o.sill, y1 = o.head, nv = Math.max(1, Math.round(o.w / 1.0)), k = ko;
      bar(o, 0, o.w, y0 + f, y1 - f, .02, GLASS, k);
      bar(o, 0, o.w, y0, y0 + f, .07, frameM, k); bar(o, 0, o.w, y1 - f, y1, .07, frameM, k); bar(o, 0, f, y0, y1, .07, frameM, k); bar(o, o.w - f, o.w, y0, y1, .07, frameM, k);
      for (let i = 1; i < nv; i++) { const sv = o.w * i / nv; bar(o, sv - .025, sv + .025, y0, y1, .07, frameM, k); }
      // the sill inside, from the frame to the room
      if (y0 > .05) { const si = -Math.sign(ko), dep = o.t - .1; bar(o, -.03, o.w + .03, y0 - .02, y0, dep + .03, sillM, si * (o.t / 2 - dep / 2 + .02)); }
    } else {
      // interior doors: a light lining round the opening
      const lin = mat('#ecebe6'), t = o.t + .004;   // 2 mm proud of the wall: a deeper step shows as a ragged line in the ambient occlusion
      // it laps 5 mm into the wall, so no face of it lies in a face of the wall (they would fight and shimmer)
      // its 1 cm edges are too thin for the sun's shadow map: they would show a ragged dark line, so they take no part in it
      for (const me of [bar(o, -.005, .03, 0, o.head + .005, t, lin), bar(o, o.w - .03, o.w + .005, 0, o.head + .005, t, lin), bar(o, 0, o.w, o.head - .03, o.head + .005, t, lin)]) me.castShadow = me.receiveShadow = false;
      if (!o.pocket && !o.swing && o.w < 1.2) doorLeaf(o);   // swing: app/swingdoor.js
    }
  }

  /* door leaves: smooth white, a steel lever. The front door is app/frontdoor.js's; the others stand open
     at a right angle into the room they serve (bedroom, bathroom, store before a living room before a hall), hinged at the jamb
     nearer a wall. An opening can say itself which room it opens into; then it is hinged at its a end */
  function doorLeaf(o) {
    const lw = o.w - .06, at = (u, k) => { const p = along(o, u, k, 0); return [p.x, p.z]; }, sideRoom = k => roomAt(...at(o.w / 2, k * (o.t / 2 + .3)));
    if (o.front) return;   // the front door opens as you come up to it: app/frontdoor.js
    const A = sideRoom(1), B = sideRoom(-1), serves = r => !r ? -1 : ['wet', 'bed', 'store'].includes(r.kind) ? 2 : r.kind === 'hall' ? 0 : 1;   // never into a hall or corridor if it can open into a room
    const side = o.into ? (A && A.id === o.into ? 1 : -1) : serves(A) !== serves(B) ? (serves(A) > serves(B) ? 1 : -1) : ((A && A.area) || 0) <= ((B && B.area) || 0) ? 1 : -1, room = side > 0 ? A : B;
    // the hinge goes at the jamb where a wall runs on past it into the room, so the open leaf lies along that wall
    const walled = u => !(room && inPoly(at(u, side * (o.t / 2 + .45)), room.poly));
    const hingeB = walled(o.w + .25) && !walled(-.25), uh = !o.into && hingeB ? o.w - .05 : .05;
    bar(o, uh - .02, uh + .02, .005, o.head - .035, lw, leafM, side * (o.t / 2 + lw / 2 + .005));
    const kh = side * (o.t / 2 + lw - .07); for (const f of [-1, 1]) { bar(o, uh + f * .02, uh + f * .06, 1.0, 1.02, .02, steelM, kh); bar(o, uh + f * .05, uh + f * .07, 1.0, 1.02, .12, steelM, kh + side * .05); }
    const p0 = at(uh, side * o.t / 2), p1 = at(uh, side * (o.t / 2 + lw)); leafSegs.push([...p0, ...p1]);
  }

  /* skirting: a white board along the foot of every painted wall, broken at doorways */
  { const parts = [], skM = mat('#f4f3ef', { roughness: .5 }), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    for (const r of rooms) { if (!indoor(r) || r.kind === 'wet') continue; const P = r.poly;
      for (let i = 0; i < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length], L = Math.hypot(bx - ax, bz - az); if (L < .05) continue;
        const d = [(bx - ax) / L, (bz - az) / L]; let nn = [-d[1], d[0]]; const mid = [(ax + bx) / 2 + nn[0] * .05, (az + bz) / 2 + nn[1] * .05]; if (!inPoly(mid, P)) nn = [-nn[0], -nn[1]];
        let cuts = [];
        for (const o of geo.openings) { if (o.sill > .05) continue; const off = q => (q[0] - ax) * nn[0] + (q[1] - az) * nn[1], par = q => (q[0] - ax) * d[0] + (q[1] - az) * d[1];
          if (Math.abs(off(o.a)) > o.t / 2 + .12 || Math.abs(off(o.b)) > o.t / 2 + .12) continue; cuts.push([Math.min(par(o.a), par(o.b)) - .035, Math.max(par(o.a), par(o.b)) + .035]); }
        cuts.sort((p, q) => p[0] - q[0]); let s0 = 0; const runs = []; for (const [c0, c1] of cuts) { if (c0 > s0) runs.push([s0, Math.min(c0, L)]); s0 = Math.max(s0, c1); } if (s0 < L) runs.push([s0, L]);
        for (const [u0, u1] of runs) { if (u1 - u0 < .04) continue; const g = new THREE.BoxGeometry(u1 - u0, .07, .012); const um = (u0 + u1) / 2;
          Q.setFromAxisAngle(Y, -Math.atan2(d[1], d[0])); M.compose(new THREE.Vector3(ax + d[0] * um + nn[0] * .006, .035, az + d[1] * um + nn[1] * .006), Q, new THREE.Vector3(1, 1, 1)); g.applyMatrix4(M); parts.push(g); } } }
    inside.add(skM); if (parts.length) { const me = new THREE.Mesh(THREE.mergeGeometries(parts), skM); me.receiveShadow = true; walls.add(me); } }

  /* ceilings, seen only from inside; the roof and the parts of the building around the flat */
  const ceiling = new THREE.Group(); ceiling.visible = false; scene.add(ceiling);
  const ceilM = mat(CEIL, { side: THREE.DoubleSide, emissive: CEIL, emissiveIntensity: .32 });
  // drawn a hair behind in depth: across 40 km of view the depth buffer is coarse at 2 m, and a ceiling meeting a wall won it along
  // the corner as a bright, shimmering line
  Object.assign(ceilM, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });   // the light the floor, walls and lamps throw back up: a real white ceiling never reads mid-grey
  const lampM = mat('#ffffff', { emissive: '#fff3dc', emissiveIntensity: 1.6 }), rimM = mat('#dcdcda', { metalness: .6, roughness: .35 }), lampG = new THREE.CylinderGeometry(.045, .045, .006, 20), rimG = new THREE.CylinderGeometry(.055, .055, .004, 20);
  // recessed downlights in the halls, corridor, bathrooms and the whole living room and kitchen (they have spots throughout), on a grid kept clear of the walls
  // only the bathrooms' are lowered here (extra.low, by kind of room): their outlines are cut square and meet the walls. The hall's traced one
  // does not, and showed a ragged step
  const ceilY = r => (extra.low || {})[r.kind] || H;
  const downlights = [];
  for (const r of rooms) { if (!indoor(r) || !(['hall', 'wet'].includes(r.kind) || r.id === 'living')) continue; const xs = r.poly.map(p => p[0]), zs = r.poly.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const nx = Math.max(1, Math.round((x1 - x0) / 1.5)), nz = Math.max(1, Math.round((z1 - z0) / 1.5));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + (x1 - x0) * (i + .5) / nx, z = z0 + (z1 - z0) * (j + .5) / nz;
      if (!inPoly([x, z], r.poly) || [[.4, 0], [-.4, 0], [0, .4], [0, -.4]].some(([dx, dz]) => !inPoly([x + dx, z + dz], r.poly))) continue;
      const a = new THREE.Mesh(rimG, rimM), b = new THREE.Mesh(lampG, lampM); a.position.set(x, ceilY(r) - .004, z); b.position.set(x, ceilY(r) - .006, z); ceiling.add(a, b); downlights.push({ x, z, y: ceilY(r) - .01, room: r.id }); } }
  // each ceiling is painted with its room's walls (main.js sets the colour with the paint); tiled rooms get the tile's beige
  const ceilPaint = {};
  for (const r of rooms) { if (!indoor(r)) continue; // with a strip 6 cm out under every edge, into the walls: the traced room stops a little short of their faces and the roof's dark underside showed
    const parts = [new THREE.ShapeGeometry(shapeOf(r.poly))], P = r.poly;
    for (let i = 0; i < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length], L = Math.hypot(bx - ax, bz - az); if (L < .02) continue;
      let nx = -(bz - az) / L * .06, nz = (bx - ax) / L * .06; const ex = (bx - ax) / L * .03, ez = (bz - az) / L * .03;
      if (inPoly([(ax + bx) / 2 + nx * .3, (az + bz) / 2 + nz * .3], P)) { nx = -nx; nz = -nz; }   // outward only: overlapping the ceiling it flickered
      const c4 = [[ax - ex, az - ez], [bx + ex, bz + ez], [bx + ex + nx, bz + ez + nz], [ax - ex + nx, az - ez + nz]], q = new THREE.BufferGeometry(), pos = [], uv = [];
      for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(c4[k][0], -c4[k][1], 0); uv.push(c4[k][0], -c4[k][1]); }
      q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(Array(18).fill(0).map((_, k) => k % 3 === 2 ? 1 : 0), 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); parts.push(q); }
    const g = THREE.mergeGeometries(parts.map(x => x.index ? x.toNonIndexed() : x)); g.rotateX(-Math.PI / 2);
    const m = ceilPaint[r.id] = ceilM.clone(); if (r.kind === 'wet') { m.color.set('#f3f1ec'); m.emissive.set('#f3f1ec'); } const me = new THREE.Mesh(g, m); me.position.y = ceilY(r) - .002; me.receiveShadow = true; me.castShadow = true; ceiling.add(me); }
  /* the roof as the renders: the walls run on 1 m over the ceiling to a parapet with a grey metal cap round a sedum roof;
     sides onto the terrace in planks, the rest in panels */
  const RT = H + .95, PT = RT + .2;
  const sided = (g, top) => { const G = g.toNonIndexed(), P = G.attributes.position.array, idx = { top: [], fac: [], pl: [] };
    for (let t = 0; t < P.length / 9; t++) { const k = t * 9; e1.set(P[k + 3] - P[k], P[k + 4] - P[k + 1], P[k + 5] - P[k + 2]); e2.set(P[k + 6] - P[k], P[k + 7] - P[k + 1], P[k + 8] - P[k + 2]); n.crossVectors(e1, e2).normalize();
      if (n.y < -.5) continue; if (n.y > .5) { idx.top.push(t); continue; } const r = roomAt((P[k] + P[k + 3] + P[k + 6]) / 3 + n.x * .15, (P[k + 2] + P[k + 5] + P[k + 8]) / 3 + n.z * .15); (r && r.kind === 'out' && n.x > .7 && (P[k] + P[k + 3] + P[k + 6]) / 3 > 15.5 ? idx.pl : idx.fac).push(t); }
    const order = [...idx.top, ...idx.fac, ...idx.pl], out = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) { const A = G.attributes[name], sz = A.itemSize, arr = new Float32Array(order.length * 3 * sz); order.forEach((t, i) => arr.set(A.array.subarray(t * 3 * sz, (t + 1) * 3 * sz), i * 3 * sz)); out.setAttribute(name, new THREE.BufferAttribute(arr, sz)); }
    out.addGroup(0, idx.top.length * 3, 0); out.addGroup(idx.top.length * 3, idx.fac.length * 3, 1); out.addGroup((idx.top.length + idx.fac.length) * 3, idx.pl.length * 3, 2);
    const me = new THREE.Mesh(out, [top, facade, planks]); me.castShadow = me.receiveShadow = true; return me; };
  // the outline moved in by d (mitred corners; the roof is a plain rectilinear outline)
  // the traced outline has jogs of a few cm: dropped first, or the mitres there shoot out as spikes
  const simple = Pp => { let Q = Pp.slice(); for (let pass = 0; pass < 4; pass++) { const o = []; for (let i = 0; i < Q.length; i++) { const a = Q[(i + Q.length - 1) % Q.length], p = Q[i], b = Q[(i + 1) % Q.length];
      const u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v); if (lu < .15 || lv < .15 || Math.abs(u[0] * v[1] - u[1] * v[0]) / (lu * lv) < .17) continue; o.push(p); } if (o.length === Q.length) break; Q = o; } return Q; };
  const inset = (P0, d) => { const Pp = simple(P0); let A = 0; for (let i = 0; i < Pp.length; i++) { const [x0, z0] = Pp[i], [x1, z1] = Pp[(i + 1) % Pp.length]; A += x0 * z1 - x1 * z0; } const sg = A > 0 ? 1 : -1;
    return Pp.map((p, i) => { const a = Pp[(i + Pp.length - 1) % Pp.length], b = Pp[(i + 1) % Pp.length], nm = (u, v) => { const L = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; return [-sg * (v[1] - u[1]) / L, sg * (v[0] - u[0]) / L]; };
      const n1 = nm(a, p), n2 = nm(p, b), m = [n1[0] + n2[0], n1[1] + n2[1]], dd = m[0] * n1[0] + m[1] * n1[1] || 1; const k = Math.min(Math.abs(d / dd), 1.5 * Math.abs(d)) * Math.sign(d / dd); return [p[0] + m[0] * k, p[1] + m[1] * k]; }); };
  const sedum = surfMat('sedum', '#ffffff'), metal = mat('#9aa3a8', { roughness: .45, metalness: .3 });
  ceiling.add(sided(slab(geo.roof, [], H, RT), sedum));
  const ring = sided(slab(geo.roof, [inset(geo.roof, .3)], RT, PT), metal); ceiling.add(ring);
  { const cp = new THREE.Mesh(slab(inset(geo.roof, -.03), [inset(geo.roof, .33)], PT, PT + .03), metal); cp.castShadow = cp.receiveShadow = true; ceiling.add(cp); }   // the cap, lapping the walls
  // the outdoor store is part of the box in the renders: clad up to the parapet, capped
  const shed = geo.rooms.find(r => r.id === 'shed'); if (shed && shed.poly) { const xs = shed.poly.map(p => p[0]), zs = shed.poly.map(p => p[1]), x0 = Math.min(...xs) - .1, x1 = Math.max(...xs) + .1, z0 = Math.min(...zs) - .1, z1 = Math.max(...zs) + .1;
    ceiling.add(sided(slab([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], [], 2.3, PT + .03), metal)); }
  // a skylight on the roof over the hall: a low upstand with a clear dome
  { const sk = new THREE.Group(); sk.position.set(6.9, RT, 8.3); ceiling.add(sk);
    const up = new THREE.Mesh(new THREE.BoxGeometry(1.3, .35, 1.3), metal); up.position.y = .175; up.castShadow = true; sk.add(up);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(.55, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#cfe6f0', transparent: true, opacity: .55, roughness: .05 })); dome.position.y = .35; dome.scale.y = .45; sk.add(dome); }

  if (extra.balcony) { const P = extra.balcony.poly, slabM = new THREE.Mesh(slab(P, [], -.3, -.03), [mat('#55595c'), facade]); slabM.castShadow = slabM.receiveShadow = true; walls.add(slabM);
    for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
      const g = new THREE.Mesh(new THREE.BoxGeometry(L, .95, .02), GLASS); g.position.set((ax + bx) / 2, .5, (az + bz) / 2); g.rotation.y = ry; walls.add(g);
      const t = new THREE.Mesh(new THREE.BoxGeometry(L, .04, .05), railM); t.position.set((ax + bx) / 2, 1.0, (az + bz) / 2); t.rotation.y = ry; t.castShadow = true; walls.add(t); } }

  /* collision: every wall outline above knee height, the windows closed, the balcony's open sides */
  const SEG = [];
  for (const L of geo.layers) { if (L.y1 < .3 && !L.id.includes(':sill')) continue; if (L.y0 > 1.2) continue; for (const s of L.shapes) for (const P of [s.o, ...s.h]) for (let i = 0; i < P.length; i++) SEG.push([...P[i], ...P[(i + 1) % P.length]]); }
  for (const o of geo.openings) if (o.kind === 'win') SEG.push([o.a[0], o.a[1], o.b[0], o.b[1]]);
    else if (o.kind === 'slide') SEG.push([o.a[0], o.a[1], (o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2]);
  SEG.push(...leafSegs);
  if (extra.balcony) { const P = extra.balcony.poly; for (let i = 0; i < P.length - 1; i++) SEG.push([...P[i], ...P[i + 1]]); }

  for (const m of [...Object.values(ceilPaint), lampM, rimM, leafM, frontM, steelM, mat('#ecebe6'), sillM]) inside.add(m);
  return { rooms, roomAt, floors, walls, ceiling, ceilPaint, ceilM, paint, inside, downlights, downlightM: lampM, facade, SEG, daylight: daylight(geo, rooms, roomAt) };
}

// How much daylight reaches each room, 0 to 1: its glazing to the outside over its floor (15% of the floor reads fully
// daylit), or a share of a neighbour's through a doorway. Scales the indoor ambient light.
function daylight(geo, rooms, roomAt) {
  const glass = {}, links = [], out = r => !r || r.kind === 'out';
  for (const o of geo.openings) {
    const d = [(o.b[0] - o.a[0]) / o.w, (o.b[1] - o.a[1]) / o.w], n = [-d[1], d[0]], m = [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2], k = o.t / 2 + .2;
    const A = roomAt(m[0] + n[0] * k, m[1] + n[1] * k), B = roomAt(m[0] - n[0] * k, m[1] - n[1] * k);
    if (o.kind !== 'door') { for (const [r, q] of [[A, B], [B, A]]) if (!out(r) && out(q)) glass[r.id] = (glass[r.id] || 0) + o.w * (o.head - o.sill); }
    else if (!out(A) && !out(B) && A !== B) links.push([A.id, B.id]);
  }
  const own = {}; for (const r of rooms) own[r.id] = r.kind === 'out' ? 1 : Math.min(1, (glass[r.id] || 0) / (r.area * .15));
  // two passes: light reaches the windowless entrance through the hall; never below .5: windowless rooms have their downlights on
  const f = { ...own }; for (let i = 0; i < 2; i++) for (const [a, b] of links) { f[a] = Math.max(f[a], f[b] * .4); f[b] = Math.max(f[b], f[a] * .4); }
  for (const k in f) f[k] = Math.max(.5, f[k]);
  return f;
}
