// Builds the flat from what tools/trace.mjs found in the sales drawing: wall layers (outlines with holes, each with a
// height interval), openings, rooms and the roof outline. Walls can run at any angle, so everything here works with
// polygons rather than axis-aligned boxes. Model frame: x = drawing u (m), z = drawing v (m), y up from the floor.
//
// Every wall face is given to the room it faces, so each room has its own paint material (B.paint[roomId]); faces
// toward the outside or the terrace get the facade cladding.
import * as THREE from './three.js';
import { mat, surfMat, paintMat, GLASS } from './materials.js';
import { inPoly, polyArea, centroid } from './util.js';

const WHITE = '#f2f0eb', FRAME = '#a8683c', RAIL = '#3b3d3f',   // frames: the warm wood of the prospectus pictures (pages 12, 23)
      SILL = '#d9d6cf', FACADE = '#8d7d6a', ROOF = '#3e3f41', CEIL = '#fbfbf9';
const shapeOf = (outer, holes = []) => { const s = new THREE.Shape(outer.map(([x, z]) => new THREE.Vector2(x, -z))); for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z)))); return s; };
// a plan outline (with holes) extruded from y0 to y1; plan [x, z] as everywhere else
export function slab(outer, holes, y0, y1) {
  const g = new THREE.ExtrudeGeometry(shapeOf(outer, holes), { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return g;
}

export function buildFlat(scene, geo, extra) {
  const H = geo.H, rooms = geo.rooms.filter(r => r.poly).map(r => ({ ...r, poly: r.poly.map(p => [p[0], p[1]]) }));
  if (extra.balcony) rooms.push({ ...extra.balcony, area: polyArea(extra.balcony.poly) });
  rooms.forEach((r, i) => { r.i = i; r.area = r.area || polyArea(r.poly); r.centre = centroid(r.poly); });
  const roomAt = (x, z) => { let best = null; for (const r of rooms) if (inPoly([x, z], r.poly) && (!best || r.area < best.area)) best = r; return best; };
  const indoor = r => r && r.kind !== 'out';

  /* floors: oak indoors, beige Paleo tiles in the bathrooms, decking outside, concrete in the stores */
  const floors = new THREE.Group(); scene.add(floors);
  const FLOOR = { living: 'oak', bed: 'oak', hall: 'oak', wet: 'paleo', store: 'concrete', out: 'deck' };
  const floorMats = {};
  for (const r of rooms) { const k = FLOOR[r.kind] || 'oak', m = floorMats[k] || (floorMats[k] = surfMat(k, k === 'deck' ? '#a08a70' : '#ffffff'));
    const g = new THREE.ShapeGeometry(shapeOf(r.poly)); g.rotateX(-Math.PI / 2); const me = new THREE.Mesh(g, m); me.position.y = r.kind === 'out' ? -.03 : .002; me.receiveShadow = true; me.userData.room = r; r.mesh = me; floors.add(me); }
  // under the floors, so there is no gap under thin walls or at the edges
  { const g = new THREE.ShapeGeometry(shapeOf(geo.foot)); g.rotateX(-Math.PI / 2); const me = new THREE.Mesh(g, mat('#b8b3aa')); me.position.y = -.05; me.receiveShadow = true; floors.add(me); }

  /* walls: every layer extruded; side faces sorted by what they face */
  const walls = new THREE.Group(); scene.add(walls);
  // the bathrooms are tiled to the ceiling; every other room is painted
  const paint = {}, wetWall = surfMat('paleo'); for (const r of rooms) if (indoor(r)) paint[r.id] = r.kind === 'wet' ? wetWall : paintMat(WHITE);
  const facade = surfMat('clad', FACADE), cap = mat('#77756f'), reveal = paintMat(WHITE), glassM = GLASS;
  const matList = [facade, cap, reveal, ...rooms.filter(indoor).map(r => paint[r.id])], matIx = new Map(matList.map((m, i) => [m, i]));
  // each side triangle goes to the room 12 cm in front of it (or the facade); tops and bottoms are caps
  const groupsOf = matList.map(() => []), glassGeos = [], e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
  const TOP = Math.max(...geo.layers.map(L => L.y1));
  for (const L of geo.layers) for (const s of L.shapes) {
    const g = slab(s.o, s.h, L.y0, L.y1); if (L.glass) { glassGeos.push(g); continue; }
    const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array;
    for (let t = 0; t < P.length / 9; t++) {
      const k = t * 9; e1.set(P[k + 3] - P[k], P[k + 4] - P[k + 1], P[k + 5] - P[k + 2]); e2.set(P[k + 6] - P[k], P[k + 7] - P[k + 1], P[k + 8] - P[k + 2]); n.crossVectors(e1, e2).normalize();
      let m = cap;
      // the underside of a lintel and the top of a sill are seen: paint them, only the hidden top and foot of the walls stay cap
      if (Math.abs(n.y) >= .5) { const y = P[k + 1], x = (P[k] + P[k + 3] + P[k + 6]) / 3, z = (P[k + 2] + P[k + 5] + P[k + 8]) / 3; if (y > .05 && y < TOP - .05 && inPoly([x, z], geo.roof)) m = reveal; }
      // in an opening (no room in front, but inside the storey's roof outline): the reveal round a window or door
      if (Math.abs(n.y) < .5) { const x = (P[k] + P[k + 3] + P[k + 6]) / 3 + n.x * .12, z = (P[k + 2] + P[k + 5] + P[k + 8]) / 3 + n.z * .12, r = roomAt(x, z); m = indoor(r) ? paint[r.id] : !r && inPoly([x, z], geo.roof) ? reveal : facade; }
      groupsOf[matIx.get(m)].push([P.subarray(k, k + 9), N.subarray(k, k + 9), U.subarray(t * 6, t * 6 + 6)]);
    }
  }
  // one geometry, triangles ordered so each material is one draw group
  { const Wg = new THREE.BufferGeometry(), P2 = [], N2 = [], U2 = []; let start = 0;
    groupsOf.forEach((list, mi) => { for (const [p, q, u] of list) { P2.push(...p); N2.push(...q); U2.push(...u); } Wg.addGroup(start, list.length * 3, mi); start += list.length * 3; });
    Wg.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); Wg.setAttribute('normal', new THREE.Float32BufferAttribute(N2, 3)); Wg.setAttribute('uv', new THREE.Float32BufferAttribute(U2, 2));
    const me = new THREE.Mesh(Wg, matList); me.castShadow = me.receiveShadow = true; walls.add(me); }
  for (const g of glassGeos) { const me = new THREE.Mesh(g, glassM); walls.add(me); }

  /* windows and glazed doors: a pane in the middle of the wall and a dark frame round it */
  const frameM = mat(FRAME, { roughness: .55 }), railM = mat(RAIL, { roughness: .5 }), sillM = mat(SILL), panes = new THREE.Group(); walls.add(panes);
  const along = (o, s, k, y) => { const d = [(o.b[0] - o.a[0]) / o.w, (o.b[1] - o.a[1]) / o.w], nn = [-d[1], d[0]]; return new THREE.Vector3(o.a[0] + d[0] * s + nn[0] * k, y, o.a[1] + d[1] * s + nn[1] * k); };
  const bar = (o, s0, s1, y0, y1, th, m, k = 0) => { const me = new THREE.Mesh(new THREE.BoxGeometry(s1 - s0, y1 - y0, th), m); const c = along(o, (s0 + s1) / 2, k, (y0 + y1) / 2); me.position.copy(c); me.rotation.y = -Math.atan2(o.b[1] - o.a[1], o.b[0] - o.a[0]); me.castShadow = m !== GLASS; me.receiveShadow = true; panes.add(me); return me; };
  for (const o of geo.openings) {
    if (o.kind === 'slide') {
      // drawn half open, so the way out shows: the fixed pane at the a end, the moving one parked behind it
      const f = .085, y1 = o.head, h = o.w / 2 + .03;
      for (const k of [0, .06]) { bar(o, 0, h, f, y1 - f, .02, GLASS, k); bar(o, 0, f, 0, y1, .05, frameM, k); bar(o, h - f, h, 0, y1, .05, frameM, k); bar(o, 0, h, y1 - f, y1, .05, frameM, k); bar(o, 0, h, 0, f, .05, frameM, k); }
      bar(o, 0, o.w, 0, .02, o.t * .8, frameM); bar(o, 0, o.w, y1 - .02, y1, o.t * .8, frameM);   // threshold and head track
    } else if (o.kind === 'win') {
      const f = .085, y0 = o.sill, y1 = o.head, nv = Math.max(1, Math.round(o.w / (o.kind === 'slide' ? 1.2 : 1.0)));
      bar(o, 0, o.w, y0 + f, y1 - f, .02, GLASS);
      bar(o, 0, o.w, y0, y0 + f, .07, frameM); bar(o, 0, o.w, y1 - f, y1, .07, frameM); bar(o, 0, f, y0, y1, .07, frameM); bar(o, o.w - f, o.w, y0, y1, .07, frameM);
      for (let i = 1; i < nv; i++) { const sv = o.w * i / nv; bar(o, sv - .03, sv + .03, y0, y1, .07, frameM); }
      if (y0 > .05) for (const side of [-1, 1]) { const r = roomAt(...(() => { const p = along(o, o.w / 2, side * (o.t / 2 + .15), 0); return [p.x, p.z]; })()); if (indoor(r)) bar(o, -.03, o.w + .03, y0 - .02, y0, o.t / 2 - .01, sillM, side * o.t / 4); }
    } else {
      // interior doors: a light lining round the opening
      const lin = mat('#ecebe6'), t = o.t + .02;
      // it laps 5 mm into the wall, so no face of it lies in a face of the wall (they would fight and shimmer)
      bar(o, -.005, .03, 0, o.head + .005, t, lin); bar(o, o.w - .03, o.w + .005, 0, o.head + .005, t, lin); bar(o, 0, o.w, o.head - .03, o.head + .005, t, lin);
    }
  }

  /* ceilings, seen only from inside; the roof and the parts of the building around the flat */
  const ceiling = new THREE.Group(); ceiling.visible = false; scene.add(ceiling);
  for (const r of rooms) { if (!indoor(r)) continue; const g = new THREE.ShapeGeometry(shapeOf(r.poly)); g.rotateX(-Math.PI / 2); const me = new THREE.Mesh(g, mat(CEIL, { side: THREE.DoubleSide })); me.position.y = H - .002; me.receiveShadow = true; me.castShadow = true; ceiling.add(me); }
  const roof = new THREE.Mesh(slab(geo.roof, [], H, H + .45), [mat(ROOF, { roughness: .9 }), facade]); roof.castShadow = roof.receiveShadow = true; ceiling.add(roof);
  const shed = geo.rooms.find(r => r.id === 'shed'); if (shed && shed.poly) { const m = new THREE.Mesh(slab(shed.poly.map(p => [p[0], p[1]]), [], 2.3, 2.4), mat(ROOF)); m.castShadow = true; walls.add(m); }

  if (extra.balcony) { const P = extra.balcony.poly, slabM = new THREE.Mesh(slab(P, [], -.3, -.03), [mat('#55595c'), facade]); slabM.castShadow = slabM.receiveShadow = true; walls.add(slabM);
    for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
      const g = new THREE.Mesh(new THREE.BoxGeometry(L, .95, .02), GLASS); g.position.set((ax + bx) / 2, .5, (az + bz) / 2); g.rotation.y = ry; walls.add(g);
      const t = new THREE.Mesh(new THREE.BoxGeometry(L, .04, .05), railM); t.position.set((ax + bx) / 2, 1.0, (az + bz) / 2); t.rotation.y = ry; t.castShadow = true; walls.add(t); } }

  /* collision: every wall outline above knee height, the windows closed, the balcony's open sides */
  const SEG = [];
  for (const L of geo.layers) { if (L.y1 < .3 && !L.id.includes(':sill')) continue; if (L.y0 > 1.2) continue; for (const s of L.shapes) for (const P of [s.o, ...s.h]) for (let i = 0; i < P.length; i++) SEG.push([...P[i], ...P[(i + 1) % P.length]]); }
  for (const o of geo.openings) if (o.kind === 'win') SEG.push([o.a[0], o.a[1], o.b[0], o.b[1]]);
    else if (o.kind === 'slide') SEG.push([o.a[0], o.a[1], (o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2]);
  if (extra.balcony) { const P = extra.balcony.poly; for (let i = 0; i < P.length - 1; i++) SEG.push([...P[i], ...P[i + 1]]); }

  return { rooms, roomAt, floors, walls, ceiling, paint, facade, SEG, daylight: daylight(geo, rooms, roomAt) };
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
