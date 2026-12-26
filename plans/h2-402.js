// Telleviko H2-402: the plan data the tracer (tools/trace.mjs) and the model read.
// Drawing metres: u right, v down, from the top-left of refs/h2-402-plan.jpg (the sales drawing, Arkitektgruppen Cubus,
// 10.01.2025, 1:100 on A4 landscape). The walls come from the drawing's black; what is here is what the drawing does
// not say on its own.
export const PX = 1600 / 29.7;   // A4 landscape at 1:100: 1600 px across 297 mm, so 53.87 px a metre (the traced room areas agree)
export const H = 2.65;           // living room, kitchen, bedrooms: 2650 on HTH's kitchen drawings ('ca. 260 (5) cm', prospectus p. 36)
export const LOW = { wet: 2.4 };  // lowered ceilings by kind of room: 2400 on HTH's drawings of both bathrooms
export const DOOR = 2.1;         // interior door head

// the part of the drawing that is the plan (the title block, inset and locator below it are not)
export const REGION = [[1.41, 1.20], [21.85, 1.20], [21.85, 13.01], [11.74, 13.01], [11.74, 14.99], [1.41, 14.99]];
export const EXCLUDE = [];

// parts of the black with their own height: the outdoor store on the terrace, then the terrace's parapet (solid at the
// bottom, glass above, as the renders show round the roof terraces)
const TERRACE_EDGE = [[16.18, 1.20], [21.85, 1.20], [21.85, 12.94], [11.60, 12.94], [11.60, 12.02], [20.79, 12.02], [20.79, 2.12], [16.18, 2.12]];
export const ZONES = [
  { id: 'shed', poly: [[16.18, 4.07], [17.08, 4.07], [17.08, 6.11], [16.18, 6.11]], y1: 2.3 },
  { id: 'parapet', poly: TERRACE_EDGE, y1: .35, glass: 1.1 },
];

// openings: a and b roughly on the wall's line, either side of the gap (the tracer finds the jambs and the wall's
// thickness). sill and head in metres: the drawing only gives widths, heights are typical new-build values.
const win = (id, a, b, sill = .8, head = 2.3) => ({ id, kind: 'win', a, b, sill, head });
const slide = (id, a, b) => ({ id, kind: 'slide', a, b, sill: 0, head: 2.4 });      // glazed sliding door to outside
const door = (id, a, b, o = {}) => ({ id, kind: 'door', a, b, sill: 0, head: DOOR, ...o });
export const OPENINGS = [
  // to the roof terrace: the library's window, the living room's window and sliding door on the east, two windows south
  win('lib-e', [15.94, 2.69], [15.94, 3.82], 0.4, 2.3),
  win('liv-e', [15.94, 6.12], [15.94, 7.305], 0.1, 2.4),       // 1200, then 107 to the sliding door's 2400 (HTH)
  slide('liv-slide', [15.94, 7.412], [15.94, 9.79]),
  win('liv-t1', [12.83, 10.11], [13.99, 10.11], 0.1, 2.4),
  win('liv-t2', [14.11, 10.11], [15.27, 10.11], 0.1, 2.4),
  // the living room's other windows, and the bedrooms'
  win('liv-e2', [11.34, 13.41], [11.34, 14.26], 0.1, 2.4),
  win('liv-s', [9.82, 14.61], [10.99, 14.61], 0.1, 2.4),
  win('sov15-s', [3.75, 14.61], [4.89, 14.61], 0.8, 2.3),
  win('sov9-s', [5.33, 14.61], [6.51, 14.61], 0.8, 2.3),
  // doors
  door('front', [6.32, 6.55], [7.34, 6.55], { front: true }),      // from the stair landing
  door('bath1', [6.14, 7.43], [6.14, 8.33], { swing: true }),       // opens out into the hall as you come to it: app/swingdoor.js
  door('bath2', [2.69, 9.34], [3.58, 9.34], { into: 'sov15' }),    // the en-suite: out into the main bedroom, hinged at the a end
  door('sov15', [5.02, 9.43], [5.02, 10.35]),
  door('sov9', [5.29, 10.95], [6.11, 10.95]),
  door('bod', [7.78, 6.90], [7.78, 7.71]),
  door('gang-living', [7.78, 8.91], [7.78, 9.83]),
  door('lib-living', [14.32, 5.34], [15.34, 5.34], { pocket: true }),   // sliding, into the wall at the a end (the arrow)
];
// walls the tracer misses: the one the library's door slides into is drawn as thin lines round a slot
export const WALLS = [[[13.2, 5.2532], [14.29, 5.2532], [14.29, 5.4202], [13.2, 5.4202]]];
// Where HTH's working drawings (kitchen revision 10, bathrooms revisions 4 and 6, September 2026) differ from the sales
// drawing: rectangles [x0, z0, x1, z1] filled with wall (1) or cleared (0) in this order. Their sizes are measured from the
// walls that stay put: the outer walls, the hall's side of the bathroom wall and the kitchen's long wall.
export const EDITS = [
  [1, 1.90, 6.55, 6.12, 9.35], [1, 2.50, 9.20, 2.668, 9.3926],     // both bathrooms closed, then cut out again
  [0, 4.396, 6.69, 6.0514, 9.29], [0, 4.058, 8.28, 4.5, 9.29],     // Bad 1: 1655 x 2600, the shower's alcove 1010 wide and 1993 deep
  [0, 1.9676, 6.94, 3.899, 9.29], [0, 1.9676, 6.79, 2.968, 7.1],   // Bad 2: 1931 x 2350, 2500 at the shower's 1000
  [0, 6.03, 7.414, 6.24, 8.344], [0, 2.668, 9.27, 3.598, 9.42],    // their doors, 930 each
  [0, 13.0, 4.8262, 13.128, 5.46],                                 // the tall units' recess 3438 wide
  [1, 7.85, 8.426, 9.6896, 8.526], [0, 7.8891, 8.526, 9.73, 8.70], // the sink wall 3700 long, its end the store's wall
];

// rooms: a seed point in each; the tracer floods the floor from it with every opening closed. listed: the drawing's m².
export const ROOMS = [
  { id: 'living', name: 'Stue / kjøkken', en: 'Living room and kitchen', kind: 'living', seed: [10.32, 9.19], listed: 46.1 },
  { id: 'library', name: 'Bibliotek / sov', en: 'Library', kind: 'living', seed: [14.43, 4.10], listed: 8.3 },
  { id: 'bod', name: 'Bod', en: 'Storage', kind: 'store', seed: [8.49, 8.20], listed: 2.5 },
  { id: 'gang', name: 'Gang', en: 'Hall', kind: 'hall', seed: [6.93, 8.77], listed: 8.1 },
  { id: 'bath1', name: 'Bad', en: 'Bathroom', kind: 'wet', seed: [5.44, 8.49], listed: 4.1 },
  { id: 'bath2', name: 'Bad', en: 'En-suite bathroom', kind: 'wet', seed: [2.69, 8.77], listed: 5.1 },
  { id: 'sov15', name: 'Hovedsoverom', en: 'Main bedroom', kind: 'bed', seed: [3.54, 11.31], listed: 15.1 },
  { id: 'sov9', name: 'Soverom', en: 'Bedroom 2', kind: 'bed', seed: [6.51, 12.73], listed: 8.9 },
  { id: 'terrace', name: 'Takterrasse', en: 'Roof terrace', kind: 'out', seed: [18.39, 7.78], listed: 59.3 },
  { id: 'shed', name: 'Utebod', en: 'Outdoor store', kind: 'store', seed: [16.58, 5.09], listed: 1.2 },
];
// the corridor outside the front door, towards the stairs (the inset): left open in the rest of floor 4
export const LANDING = [[5.2, 4.95], [8.9, 4.95], [8.9, 6.42], [5.2, 6.42]];
export const BALCONY = null;   // H2-402 has the roof terrace only
// the living room's glazing to the terrace: its mullions are thinner than the tracer keeps
export const BARRIERS = [[[15.94, 1.70], [15.94, 10.32]], [[11.17, 10.11], [15.98, 10.11]]];

// where it is, for the sun: Telleviko, Os (CET with summer time). north: the compass bearing of the drawing's up,
// from tools/site/fit.cjs (the drawing's 1:500 inset of floor 4 fitted onto H2's outline in Kartverket's FKB)
export const SITE = { lat: 60.1760, lon: 5.4600, tz: 1, dst: true, north: 45.3 };
// the rest of floor 4 round the flat (the stair core, the neighbouring flats), from the inset: set by fit.cjs
export const CORE = [];
// places to stand: x, z in drawing metres; yaw in radians, 0 looks up the drawing, positive turns left; pitch in radians
export const VIEWS = [
  { id: 'landing', name: 'Outside the front door', x: 6.85, z: 5.2, yaw: 3.14, pitch: -0.12 },
  { id: 'terrace', name: 'Roof terrace: the view', x: 19.6, z: 9.2, yaw: -2.05, pitch: -0.06 },
  { id: 'terrace-door', name: 'Out the terrace door', x: 15.45, z: 9.6, yaw: -1.57, pitch: -0.05 },
  { id: 'living', name: 'Living room', x: 10.3, z: 9.2, yaw: 2.8, pitch: -0.12 },
  { id: 'kitchen', name: 'Kitchen', x: 13.0, z: 9.4, yaw: 1.0, pitch: -0.1 },
  { id: 'library', name: 'Library', x: 14.75, z: 4.95, yaw: 0.25, pitch: -0.14 },
  { id: 'hall', name: 'Front door and hall', x: 6.86, z: 7.07, yaw: 3.14, pitch: -0.08 },
  { id: 'bedroom', name: 'Main bedroom', x: 4.5, z: 10.0, yaw: 2.68, pitch: -0.1 },
  { id: 'bathroom', name: 'Bathroom', x: 5.75, z: 7.6, yaw: 2.75, pitch: -0.2 },
  { id: 'ensuite', name: 'En-suite bathroom', x: 3.6, z: 8.75, yaw: 1.15, pitch: -0.2 },
];
export const SPAWN = VIEWS[0];   // the visit starts on the landing, at the front door

// Wall colours the buyers chose (Dec 2026): Jotun 1931 Kokos in the hall and the living room, Jotun 1140 Sand in
// the bedrooms. Hex values are Jotun's on-screen approximations (paintdb.com); the real paint reads warmer in daylight.
// Rooms not listed keep the builder's white; wet rooms are tiled.
export const PAINTS = { kokos: { name: 'Jotun 1931 Kokos', hex: '#e3ddcd' }, sand: { name: 'Jotun 1140 Sand', hex: '#cfc5b4' } };
export const ROOM_PAINT = { living: 'kokos', gang: 'kokos', library: 'sand', sov15: 'sand', sov9: 'sand' };
