// Telleviko H2-402: the empty flat on its real hillside. Overview (orbit), Plan (from above, oriented like the sales
// drawing) and Walk (first person). Built by engine/flat.js from plans/h2-402.geo.json (tools/trace.mjs), surroundings
// by engine/site.js from site/site.json (tools/site/build.cjs).
import * as THREE from '../engine/three.js';
import { createStage } from '../engine/stage.js';
import { buildSite } from '../engine/site.js';
import { buildFlat, slab } from '../engine/flat.js';
import { surfMat, mat, setFurnishing } from '../engine/materials.js';
import { esc } from '../engine/util.js';
import { SITE, LOW, VIEWS, SPAWN, BALCONY, LANDING, PAINTS, ROOM_PAINT } from '../plans/h2-402.js';
import { CAT, ctx } from '../catalog/telleviko.js';
import '../catalog/real.js';
import '../catalog/bath.js';   // the bathrooms dressed as the prospectus's page 24
import '../catalog/terrace.js';
import '../catalog/decor.js';
import { createTour } from './tour.js';
import { createTapWalk } from './tapwalk.js';
import { createStepBack } from './stepback.js';
import { createLamps } from './lamps.js';
import { windowLights } from '../engine/windowlight.js';
import { buildFrontDoor } from './frontdoor.js';
import { buildSlidingDoor } from './slidingdoor.js';
import { buildSwingDoor } from './swingdoor.js';
import { mergeByMaterial } from '../engine/merge.js';   // the softer builds replace the block ones
import { FURNITURE } from '../plans/h2-402-furniture.js';

const $ = id => document.getElementById(id);
const geo = await (await fetch('plans/h2-402.geo.json')).json(), H = geo.H;
const CEN = { x: 10, z: 13 };
const canvas = $('c'), stage = createStage(canvas, { site: SITE, center: CEN }), { scene } = stage;
const land = buildSite(scene, stage, 'site/site.json', { coarse: matchMedia('(pointer:coarse)').matches });
const B = buildFlat(scene, geo, { balcony: BALCONY, low: LOW });
const winLight = windowLights(scene, geo, B.roomAt, r => r.kind !== 'out');

/* furniture: each piece from the catalogue, turned and placed; the solid ones are walls for the walker */
ctx.H = H; ctx.wall = B.paint.living;   // the plasterboard over the kitchen cabinets is painted with the walls
// before WALL_SEGS: the landing's walls are walls, not furniture that goes when the flat is shown empty
const door = buildFrontDoor(scene, geo, B, LANDING, H), sliding = geo.openings.filter(o => o.pocket).map(o => buildSlidingDoor(o, B)), swings = geo.openings.filter(o => o.swing).map(o => buildSwingDoor(o, B, door));
const furn = new THREE.Group(), hanging = [], WALL_SEGS = B.SEG.length; scene.add(furn);
for (const it of FURNITURE) { const c = CAT[it.type]; if (!c) { console.warn('no catalogue type', it.type); continue; }
  const w = it.w ?? c.w, d = it.d ?? c.d, g = new THREE.Group(), inner = new THREE.Group(); setFurnishing(true); c.build(inner, w, d, { color: c.col, ...it }, c.h); setFurnishing(false); mergeByMaterial(inner); g.add(inner); g.userData.type = it.type;
  g.position.set(it.x, it.y || 0, it.z); g.rotation.y = -it.rot * Math.PI / 180; furn.add(g); if (c.h > 2) hanging.push(g);
  if (c.pass || c.flat || c.h < .3) continue;
  const a = -it.rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), q = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([lx, lz]) => [it.x + lx * ca + lz * sa, it.z - lx * sa + lz * ca]);
  for (let i = 0; i < 4; i++) B.SEG.push([...q[i], ...q[(i + 1) % 4]]); }
// what stands indoors is lit as the rooms are, also when you look in from the terrace
{ const inside = new Set([...B.inside, ...door.mats, ...[...sliding, ...swings].flatMap(s => s.mats)]); for (const g of furn.children) { const r = B.roomAt(g.position.x, g.position.z); if (!r || r.kind === 'out') continue;
    g.traverse(o => { if (o.material) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial) inside.add(m); }); }
  stage.setInsideMaterials(inside); }
const lamps = createLamps({ scene, stage, B, furn, H });
const FURN_SEGS = B.SEG.splice(WALL_SEGS), furnSegs = on => { B.SEG.length = WALL_SEGS; if (on) B.SEG.push(...FURN_SEGS); };
let furnished = true; furnSegs(true);

/* the chosen wall colours, against the builder's white */
let painted = true;
// tiled walls (the bathrooms) keep their tiles
function applyPaint() { for (const id in B.paint) { if (B.paint[id].map) continue; const p = painted && PAINTS[ROOM_PAINT[id]], hex = p ? p.hex : '#f2f0eb'; B.paint[id].color.set(hex); const c = B.ceilPaint[id]; if (c) { c.color.set(hex); c.emissive.set(hex); } } stage.invalidate(true); }
applyPaint();
$('wPaint').onclick = () => { painted = !painted; applyPaint(); $('wPaint').classList.toggle('on', painted); $('wPaint').textContent = painted ? 'Chosen colours' : 'White walls'; };
$('wFurn').onclick = () => { furnished = !furnished; furn.visible = furnished; furnSegs(furnished); $('wFurn').classList.toggle('on', furnished); $('wFurn').textContent = furnished ? 'Furnished' : 'Empty'; stage.invalidate(true); };

/* the rest of H2 round the flat: floors 1-3 under its outline, and the rest of floor 4 (the stair core, the neighbours'
   flats) from the drawing's 1:500 inset (tools/site/fit.mjs) */
const below = new THREE.Group(), core = new THREE.Group(); scene.add(below, core);
const rest = await (await fetch('plans/h2-402.rest.json')).json();
land.ready.then(() => {
  const home = land.site.home, clad = B.facade, top = mat('#55595c', { roughness: .9 }), deck = surfMat('concrete', '#9e9a92');
  const add = (g, m) => { const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true; below.add(me); return me; };
  add(slab(home.outline, [], home.ground - .5, -.06), [deck, clad]);     // floors 1-3; their roof is floor 4's floor
  for (const P of rest) { const c = add(slab(P, [], 0, H + 1.15), [surfMat('sedum', '#ffffff'), clad]); below.remove(c); core.add(c); }
  add(slab(LANDING, [], H, H + 1.15), [mat('#f2f0eb'), clad]);              // the landing's ceiling
  stage.invalidate(true);
}, e => console.warn('site', e));

/* cameras */
const persp = new THREE.PerspectiveCamera(42, 1, .3, 6000), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 400), eye = new THREE.PerspectiveCamera(72, 1, .05, 6000);
eye.rotation.order = 'YXZ';
const cP = new THREE.OrbitControls(persp, canvas), cO = new THREE.OrbitControls(ortho, canvas);
cP.target.set(CEN.x, 0, CEN.z); { const k = Math.min(2.4, Math.max(1, 1.3 * innerHeight / innerWidth)); persp.position.set(CEN.x + 16 * k, 22 * k, CEN.z - 26 * k); }   // a phone held upright stands further back to fit the flat's width cP.enableDamping = true; cP.maxPolarAngle = Math.PI * .49; cP.minDistance = 4; cP.maxDistance = 900;
cO.enableRotate = false; cO.target.set(CEN.x, 0, CEN.z); ortho.position.set(CEN.x, 60, CEN.z + .001); ortho.up.set(0, 0, -1); cO.screenSpacePanning = true; cO.enableDamping = true;
let mode = 'overview', cam = persp, wallLow = true;
const lensFor = (w, h) => w < h ? 90 : 72;
function resize() { const w = innerWidth, h = innerHeight; persp.aspect = eye.aspect = w / h; eye.fov = lensFor(w, h);   // upright, a wider angle so a room is more than a slice
  persp.updateProjectionMatrix(); eye.updateProjectionMatrix();
  const s = 15; ortho.left = -s * w / h; ortho.right = s * w / h; ortho.top = s; ortho.bottom = -s; ortho.updateProjectionMatrix(); stage.resize(); }
addEventListener('resize', resize); resize();

/* sun and season */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function setTime() { const m = +$('month').value, h = +$('hour').value; $('monthO').textContent = MONTHS[m]; $('hourO').textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
  const s = stage.setTime(m, h); land.setSeason(m); lamps.setDay(s.day); }
$('month').oninput = $('hour').oninput = setTime;

/* walls cut low in the overview, so the rooms read from above */
function applyWalls() { const cut = wallLow && mode !== 'walk'; B.walls.scale.y = core.scale.y = cut ? .42 : 1; B.ceiling.visible = mode === 'walk' || (!wallLow && mode === 'overview'); for (const g of hanging) g.visible = !cut;
  below.visible = true; stage.invalidate(true); }
$('wCut').onclick = () => { wallLow = true; $('wCut').classList.add('on'); $('wFull').classList.remove('on'); applyWalls(); };
$('wFull').onclick = () => { wallLow = false; $('wFull').classList.add('on'); $('wCut').classList.remove('on'); applyWalls(); };
$('wInfo').onclick = () => { const n = $('note'); n.style.display = n.style.display === 'block' ? 'none' : 'block'; };

/* room labels */
const labels = B.rooms.filter(r => r.id !== 'shed').map(r => { const el = document.createElement('div'); el.className = 'label'; el.innerHTML = `<b>${esc(r.en)}</b><span>${r.listed.toFixed(1)} m²</span>`; $('labels').appendChild(el); return { r, el }; });
const _v = new THREE.Vector3();
function placeLabels() { const show = mode !== 'walk'; for (const { r, el } of labels) { if (!show) { el.style.display = 'none'; continue; }
    _v.set(r.centre[0], mode === 'plan' ? 0 : .3, r.centre[1]).project(cam); const vis = _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1;
    const near = mode === 'plan' || cam.position.distanceTo(cP.target) < 70;
    el.style.display = vis && near ? 'block' : 'none'; el.style.left = (_v.x + 1) / 2 * innerWidth + 'px'; el.style.top = (1 - _v.y) / 2 * innerHeight + 'px'; } }

/* walking */
const player = { x: SPAWN.x, z: SPAWN.z, yaw: SPAWN.yaw, pitch: SPAWN.pitch, r: .25, h: 1.62, safe: [SPAWN.x, SPAWN.z], room: null, bob: 0 };
const keys = {};
function pushSeg(p, ax, az, bx, bz, r) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1e-9; let t = ((p.x - ax) * dx + (p.z - az) * dz) / L; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + t * dx, qz = az + t * dz, ex = p.x - qx, ez = p.z - qz, d = Math.hypot(ex, ez); if (d < r && d > 1e-6) { p.x += ex / d * (r - d); p.z += ez / d * (r - d); } }
function resolve(p, r) { for (let i = 0; i < 3; i++) for (const s of B.SEG) { if (Math.abs(s[0] - p.x) > 4 && Math.abs(s[2] - p.x) > 4) continue; pushSeg(p, s[0], s[1], s[2], s[3], r); }
  for (const d of [door, ...swings]) { const ds = d.closedSeg(); if (ds) pushSeg(p, ...ds, r); }
  if (!inside(p.x, p.z)) { p.x = player.safe[0]; p.z = player.safe[1]; } else player.safe = [p.x, p.z]; }
// a doorway lies in the wall's thickness, in no room: standing in a door or an open sliding door is allowed too
const WAYS = geo.openings.filter(o => o.sill < .05);
function inDoorway(x, z) { for (const o of WAYS) { const [ax, az] = o.a, [bx, bz] = o.b, dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    const t = ((x - ax) * dx + (z - az) * dz) / (L * L), d = Math.abs((x - ax) * dz - (z - az) * dx) / L; if (t > 0 && t < 1 && d < o.t / 2 + .35) return true; } return false; }
const inside = (x, z) => !!B.roomAt(x, z) || inDoorway(x, z) || door.onLanding(x, z);
const touch = { move: null, look: null, mx: 0, mz: 0 };
const tapWalk = createTapWalk({ scene, B, inside, targets: () => [B.floors, furn, B.walls, door.group], player, redirect: p => swings.reduce((q, s) => s.redirect(q, player), door.redirect(p)) });
const back = createStepBack({ B, furn, inside, player, furnished: () => furnished, wallSegs: () => { const w = B.SEG.slice(0, WALL_SEGS); for (const q of [door, ...swings]) { const d = q.closedSeg(); if (d) w.push(d); } return w; } });
function stepPlayer(dt) {
  let mx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + touch.mx, mz = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) + touch.mz;
  const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
  const sp = keys.shift ? 2.8 : 1.4, sy = Math.sin(player.yaw), cy = Math.cos(player.yaw);
  let dx = (-sy * mz + cy * mx) * sp * dt, dz = (-cy * mz - sy * mx) * sp * dt, moving = ml > .05;
  if (moving) tapWalk.stop(); else { const w = tapWalk.step(dt); if (w) { dx = w[0] * sp * dt; dz = w[1] * sp * dt; moving = Math.hypot(...w) > .05; } }   // a tapped spot, when no key or button walks
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .05));
  for (let i = 0; i < n; i++) { player.x += dx / n; player.z += dz / n; resolve(player, player.r); }
  if (moving) { player.bob += dt * sp * 5.5; back.reset(); }
  back.step(dt);
  placeEye();
}
// keep: hold the room you were in when the eye is in none (the tour's crane shot over the terrace)
function placeEye(keep = false) {
  // in a doorway you are still in the room you came from: its light holds until you are through
  const r = B.roomAt(player.x, player.z) || (keep || inDoorway(player.x, player.z) ? player.room : null); if (r !== player.room) { player.room = r; roomLight(); if (r) { const t = $('roomTag'); const pc = painted && PAINTS[ROOM_PAINT[r.id]]; t.textContent = `${r.en} · ${r.listed.toFixed(1)} m²${pc ? ' · ' + pc.name : ''}`; t.style.display = 'block'; clearTimeout(t._t); t._t = setTimeout(() => t.style.display = 'none', 2200); } }
  tourWhere();
  const f = back.fov(lensFor(innerWidth, innerHeight)); if (Math.abs(f - eye.fov) > 1e-4) { eye.fov = f; eye.updateProjectionMatrix(); }
  eye.position.set(player.x + back.offset.x, (r && r.kind === 'out' ? -.03 : 0) + player.h + Math.sin(player.bob) * .015, player.z + back.offset.z); eye.rotation.set(player.pitch, player.yaw, 0);
}
// one steady light in every room (lamps on where there is little window): adapting per room read as lights going up and
// down at each door. Only stepping outside changes it.
// the tour starts at the front door: its button shows only while you stand outside it
function tourWhere() { document.body.classList.toggle('away', mode !== 'walk' || !!player.room); }
function roomLight() { const r = player.room; stage.setDaylight(1, mode === 'walk' && !!r && r.kind === 'out'); }
addEventListener('keydown', e => { const k = e.key.toLowerCase(); keys[k] = true; if (e.target.tagName === 'INPUT') return;
  if (!e.ctrlKey && !e.metaKey) { if (k === '1') setMode('overview'); if (k === '2') setMode('plan'); if (k === '3') setMode('walk'); } });
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const coarse = matchMedia('(pointer:coarse)').matches;
canvas.addEventListener('click', () => { if (mode === 'walk' && !tour.active && !document.body.classList.contains('toured') && !coarse && document.pointerLockElement !== canvas) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} } });
addEventListener('mousemove', e => { if (mode !== 'walk' || document.pointerLockElement !== canvas) return; const k = .0022 * back.turn; player.yaw -= e.movementX * k; player.pitch = Math.max(-1.4, Math.min(1.4, player.pitch - e.movementY * k)); });
// two fingers pinch (app/stepback.js) and never turn you or start a walk: after a pinch, looking waits for a new touch
const fingers = new Map(); let pinch0 = 0;
const spread = () => { const [a, b] = fingers.values(); return Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)); };
canvas.addEventListener('wheel', e => { if (mode !== 'walk' || tour.active) return; e.preventDefault(); back.begin(); back.set(back.z - e.deltaY * (e.deltaMode ? 33 : 1) * (e.ctrlKey ? .01 : .0015)); }, { passive: false });
// touch and mouse without pointer lock: a drag anywhere looks around; on touch screens the walk button walks
canvas.addEventListener('pointerdown', e => { if (mode !== 'walk' || document.pointerLockElement === canvas) return; const s = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), yaw: player.yaw, pitch: player.pitch };
  canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, s);
  if (fingers.size === 1) touch.look = s;
  else if (fingers.size === 2) { const l = touch.look; if (l && s.t0 - l.t0 < 300) { player.yaw = l.yaw; player.pitch = l.pitch; }   // the first finger of a pinch may have slid before the second landed
    touch.look = null; tapWalk.stop(); pinch0 = spread(); back.begin(); } });
canvas.addEventListener('pointermove', e => { if (mode !== 'walk') return;
  const g = fingers.get(e.pointerId); if (g && !touch.look) { g.x = e.clientX; g.y = e.clientY; if (pinch0 && fingers.size === 2) back.pinch(spread() / pinch0); return; }
  if (touch.look && e.pointerId === touch.look.id && Math.hypot(e.clientX - touch.look.x0, e.clientY - touch.look.y0) > 10) tapWalk.look();   // look around while a tapped walk goes on
  if (touch.look && e.pointerId === touch.look.id) { const k = .004 * back.turn; player.yaw += (e.clientX - touch.look.x) * k; player.pitch = Math.max(-1.4, Math.min(1.4, player.pitch + (e.clientY - touch.look.y) * k)); touch.look.x = e.clientX; touch.look.y = e.clientY; }
});
// a quick tap that hardly moved, on a touch screen: walk there
const endTouch = e => { fingers.delete(e.pointerId); if (pinch0 && fingers.size < 2) { pinch0 = 0; back.end(); } const l = touch.look; if (coarse && l && e.pointerId === l.id && e.type === 'pointerup' && performance.now() - l.t0 < 350 && Math.hypot(e.clientX - l.x0, e.clientY - l.y0) < 10) { if (!tapWalk.tap(e.clientX, e.clientY, eye) && tapWalk.why === 'here') back.reset(); }   /* where you stand already: back to your own eyes */ if (touch.look && e.pointerId === touch.look.id) touch.look = null;  };
canvas.addEventListener('pointerup', endTouch); canvas.addEventListener('pointercancel', endTouch);

/* modes and places */
const HINT = { overview: coarse ? 'One finger: turn · pinch: zoom · two fingers: move' : 'Drag to orbit · scroll to zoom · right-drag to pan', plan: coarse ? 'One finger: move · pinch: zoom' : 'Drag to pan · scroll to zoom · the drawing\'s orientation: the terrace faces the fjord',
  walk: coarse ? 'Tap where you want to go · drag to look around · pinch to step back' : 'Click to look around · <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> walk · <kbd>Shift</kbd> faster · scroll to step back · <kbd>Esc</kbd> release the mouse' };
function setMode(m) { if (m === mode) return; if (mode === 'walk' && document.pointerLockElement) document.exitPointerLock(); mode = m;
  cam = m === 'plan' ? ortho : m === 'walk' ? eye : persp; cP.enabled = m === 'overview'; cO.enabled = m === 'plan';
  ['Over', 'Plan', 'Walk'].forEach(k => $('m' + k).classList.toggle('on', m === (k === 'Over' ? 'overview' : k.toLowerCase())));
  stage.setInterior(m === 'walk'); document.body.classList.toggle('walk', m === 'walk'); $('cross').style.display = m === 'walk' && !coarse ? 'block' : 'none'; if (m !== 'walk') { touch.mz = 0; tapWalk.stop(); } $('hint').innerHTML = HINT[m];
  back.reset(true); fingers.clear(); pinch0 = 0; touch.look = null;
  tourWhere(); door.group.visible = m === 'walk';   // the landing walls hid the hall from above
  if (m === 'walk') { player.room = null; } roomLight(); applyWalls(); }
$('mOver').onclick = () => setMode('overview'); $('mPlan').onclick = () => setMode('plan'); $('mWalk').onclick = () => setMode('walk');
function goTo(v) { player.x = v.x; player.z = v.z; player.safe = [v.x, v.z]; player.yaw = v.yaw; player.pitch = v.pitch; setMode('walk'); back.reset(true); player.room = null; stepPlayer(0); history.replaceState(null, '', '#' + v.id); }

/* the tour */
const tour = createTour({
  place(x, z, h, yaw, pitch) { player.x = x; player.z = z; player.h = h; player.yaw = yaw; player.pitch = pitch; player.bob = 0; placeEye(true); },
  setTime: (m, h) => { $('month').value = m; $('hour').value = h; setTime(); },
  openDoor: () => door.open(),
  onStop(ended) { document.body.classList.remove('touring'); if (ended) { document.body.classList.add('toured'); return; }
    player.h = 1.62; if (!inside(player.x, player.z) || !B.roomAt(player.x, player.z)) { player.x = player.safe[0]; player.z = player.safe[1]; } stepPlayer(0); },
});
// the tour opens from black: the time it takes builds every material's GPU program, so nothing first seen through a
// window (the other blocks, the fjord's reflections) stops the camera on the way
let warmed = null;
// as the screen draws them, and as the bathroom mirrors do: a mirror draws into its own image, unlit by the screen's
// tone mapping, and each material needs a second program for that (three seconds on a phone at the first mirror)
function warmUp() { const R = stage.renderer, jobs = [R.compileAsync(scene, eye)], prev = R.getRenderTarget();
  const mirror = []; scene.traverse(o => { if (o.isMesh && o.getRenderTarget) mirror.push(o); });
  if (mirror.length) { R.setRenderTarget(mirror[0].getRenderTarget()); jobs.push(R.compileAsync(scene, eye)); R.setRenderTarget(prev); }   // the programs are made at the call; only the waiting is async
  return Promise.all(jobs).catch(() => {}); }
async function startTour() { $('menu').classList.remove('open'); $('gear').classList.remove('on'); if (document.pointerLockElement) document.exitPointerLock();
  setMode('walk'); back.reset(true); document.body.classList.remove('toured'); document.body.classList.add('touring', 'tourSeen', 'black'); tour.start(); tour.hold(true);
  warmed = warmed || Promise.race([warmUp(), new Promise(r => setTimeout(r, 6000))]);
  await Promise.all([warmed, new Promise(r => setTimeout(r, 900))]);
  if (!document.body.classList.contains('touring')) return;
  document.body.classList.remove('black'); tour.hold(false); }
$('tourBtn').onclick = startTour; $('tourMenu').onclick = startTour; $('tourAgain').onclick = startTour;
// a tap, click or key during the tour stops it where it is; after it, the first touch clears the closing caption
addEventListener('pointerdown', e => { if (tour.active && !e.target.closest('button')) tour.stop(); else if (!e.target.closest('button')) document.body.classList.remove('toured'); }, true);
addEventListener('keydown', () => { if (tour.active) tour.stop(); }, true);

/* compass: north in the model's frame is the sun's azimuth 0 (engine/stage.js) */
const NORTH = new THREE.Vector2(Math.sin(-SITE.north * Math.PI / 180), -Math.cos(-SITE.north * Math.PI / 180)), _f = new THREE.Vector3();
function compass() { let a; if (mode === 'plan') a = Math.atan2(NORTH.x, -NORTH.y); else { cam.getWorldDirection(_f); const fa = Math.atan2(_f.x, -_f.z), na = Math.atan2(NORTH.x, -NORTH.y); a = na - fa; }
  $('compass').firstElementChild.style.transform = `rotate(${a * 180 / Math.PI}deg)`; }

/* start */
setTime(); stage.snapExposure(); stage.fitShadow(CEN.x, CEN.z - 2, 17); applyWalls();
$('hint').innerHTML = HINT[mode];
$('gear').onclick = () => { const o = $('menu').classList.toggle('open'); $('gear').classList.toggle('on', o); };
canvas.addEventListener('pointerdown', () => { $('menu').classList.remove('open'); $('gear').classList.remove('on'); });
{ let ht; const showHint = () => { const h = $('hint'); h.style.opacity = 1; clearTimeout(ht); ht = setTimeout(() => h.style.opacity = 0, 7000); }; showHint(); for (const id of ['mOver', 'mPlan', 'mWalk']) $(id).addEventListener('click', showHint); }
const start = VIEWS.find(v => '#' + v.id === location.hash);
if (window.__diag) { window.__diag.log('modules loaded, building'); import('./diag.js').then(m => m.diag(canvas)); land.ready.then(() => window.__diag.log('ready'), e => window.__diag.log('site failed: ' + e)); }
land.ready.finally(() => { $('load').style.display = 'none'; goTo(start || SPAWN); if (start && start.id !== 'landing') door.open(); });
let last = performance.now();
function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (tour.active) tour.step(dt); else if (mode === 'walk') stepPlayer(dt); else if (mode === 'overview') cP.update(); else cO.update();
  // every lamp and window light is on all the time, wherever you stand: only the time of day changes them
  lamps.update(eye.position, null, dt);
  winLight.update(null, stage.state.day);
  { let m = door.update(player.x, player.z, dt); for (const s of swings) m = s.update(mode === 'walk' ? player : null, dt) || m; if (m) stage.invalidate(true); }
  stage.frame(cam); placeLabels(); compass(); }
requestAnimationFrame(loop);

// for tools/shot.mjs: stand somewhere and say when the picture is ready
window.Telleviko = { lamps: () => lamps.debug(), aerial: (px, py, pz, tx, tz) => { setMode('overview'); persp.position.set(px, py, pz); cP.target.set(tx, 0, tz); cP.update(); stage.invalidate(true); }, tapWhy: () => tapWalk.why, tapPath: () => tapWalk.path(), walkTo: (x, z) => { const t = performance.now(), ok = tapWalk.go(x, z); return [ok, tapWalk.why, Math.round(performance.now() - t) + 'ms']; }, goTo: (id, yaw) => { const v = typeof id === 'object' ? { id: 'here', pitch: 0, ...id } : VIEWS.find(v => v.id === id); goTo(yaw === undefined ? v : { ...v, yaw }); }, where: () => [+player.x.toFixed(2), +player.z.toFixed(2), (player.room || {}).id, +player.yaw.toFixed(2)], back: () => ({ z: +back.z.toFixed(2), off: [+back.offset.x.toFixed(2), +back.offset.z.toFixed(2)], limit: +back.limit.toFixed(2), fov: +eye.fov.toFixed(1), eye: eye.position.toArray().map(v => +v.toFixed(2)) }), light: () => stage.debug(), look: pitch => { player.pitch = pitch; },
  pick: (px, py) => { const rc = new THREE.Raycaster(), v = new THREE.Vector2(px / innerWidth * 2 - 1, -(py / innerHeight) * 2 + 1); rc.setFromCamera(v, cam);
    return rc.intersectObjects(scene.children, true).slice(0, 3).map(h => { let o = h.object, path = []; while (o) { path.push((o.name || o.type) + (o.isInstancedMesh ? '#' + h.instanceId : '')); o = o.parent; } return { d: +h.distance.toFixed(1), p: h.point.toArray().map(v => +v.toFixed(1)), path: path.slice(0, 4).join('<'), geo: h.object.geometry.type, mat: h.object.material?.type || (h.object.material?.[0]?.type) }; }); }, setMode, setTime: (m, h) => { $('month').value = m; $('hour').value = h; setTime(); }, ready: land.ready,
  overview: (x, y, z, tx = CEN.x, tz = CEN.z) => { setMode('overview'); persp.position.set(x, y, z); cP.target.set(tx, 0, tz); cP.update(); }, walls: full => (full ? $('wFull') : $('wCut')).click(),
  walk: (x0, z0, x1, z1) => { const p = { x: x0, z: z0 }; player.safe = [x0, z0]; const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .04);
    for (let i = 1; i <= n; i++) { p.x += (x1 - x0) / n; p.z += (z1 - z0) / n; resolve(p, player.r); } return [p.x, p.z, (B.roomAt(p.x, p.z) || {}).id]; },
  openings: geo.openings.filter(o => o.sill < .05).map(o => ({ id: o.id, a: o.a, b: o.b, t: o.t, kind: o.kind })), roomAt: (x, z) => (B.roomAt(x, z) || {}).id, rooms: B.rooms.map(r => [r.id, r.area]) };
// for tools/bench.mjs: ms per forced frame (the GPU waited for), with some kinds of light hidden
window.Telleviko.step = i => stage.setStep(i);
window.Telleviko.progs = (names) => names ? stage.renderer.info.programs.map(p => p.name + '|' + p.cacheKey) : stage.renderer.info.programs.length;
window.Telleviko.tourAt = s => { startTour(); tour.at(s); document.body.classList.remove('black'); };   // tools: the tour's frame at s seconds, held
window.Telleviko.bench = (n = 30, hide = []) => {
  const gl = stage.renderer.getContext(), px = new Uint8Array(4), off = [];
  scene.traverse(o => { if (o.isLight && o.visible && hide.some(h => o['is' + h])) { o.visible = false; off.push(o); } });
  const once = () => { stage.invalidate(); stage.frame(cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  for (let i = 0; i < 5; i++) once();
  const t = performance.now(); for (let i = 0; i < n; i++) once(); const ms = (performance.now() - t) / n;
  for (const o of off) o.visible = true; stage.invalidate(true);
  const count = {}; scene.traverse(o => { if (o.isLight && o.visible) count[o.type] = (count[o.type] || 0) + 1; });
  return { ms: +ms.toFixed(2), lights: count, light: stage.debug() };
};
