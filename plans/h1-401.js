// Telleviko H1-401: the plan data the tracer (tools/trace.mjs) and the model read.
// Drawing metres: u right, v down, from the top-left of refs/h1-401-plan.jpg (the sales drawing, Arkitektgruppen Cubus,
// 05.05.2025, 1:100 on A4). The drawing's up is about south-south-east: the roof terrace faces the fjord.
// The walls come from the drawing's black; what is here is what the drawing does not say on its own.
export const PX = 1600 / 21.0;   // A4 at 1:100: 1600 px across 210 mm, so 76.19 px a metre (the traced room areas agree)
export const H = 2.7;            // ceiling: the ad says "ekstra stor takhøyde"; the drawing has no section, so a guess
export const DOOR = 2.1;         // interior door head

// the part of the drawing that is the plan
export const REGION = [[1.6, .6], [16.9, .6], [16.9, 3.3], [17.2, 3.3], [17.2, 13.5], [19.8, 16.5], [19.8, 21.5], [11.6, 23.6], [8.3, 23.6], [8.3, 24.4], [6.6, 24.4], [4.6, 22], [4.6, 15.2], [1.6, 9.8]];
export const EXCLUDE = [];

// parts of the black with their own height, taken in this order: the outdoor shed on the terrace, then the terrace's
// parapet (solid at the bottom, glass above: the renders show glass railings round the roof terraces)
const TERRACE_EDGE = [[1.6, .6], [16.9, .6], [16.9, 3.3], [17.2, 3.3], [17.2, 13.3], [16.22, 13.3], [16.22, 6.2], [1.6, 6.2]];
export const ZONES = [
  { id: 'shed', poly: [[2.9, 5.3], [5.0, 5.3], [5.0, 6.24], [2.9, 6.24]], y1: 2.3 },
  { id: 'parapet', poly: TERRACE_EDGE, y1: .35, glass: 1.1 },
];

// openings: a and b roughly on the wall's line, either side of the gap (the tracer finds the jambs and the wall's
// thickness; t overrides the thickness where the probe beside a jamb runs into a wall junction). sill and head: heights in metres. The drawing only gives widths: heights are typical new-build values.
const win = (id, a, b, sill = .8, head = 2.3) => ({ id, kind: 'win', a, b, sill, head });
const slide = (id, a, b) => ({ id, kind: 'slide', a, b, sill: 0, head: 2.4 });      // glazed sliding door to outside
const door = (id, a, b, o = {}) => ({ id, kind: 'door', a, b, sill: 0, head: DOOR, ...o });
export const OPENINGS = [
  // to the roof terrace, north side of the library and the living room
  win('lib-win', [5.10, 6.5], [6.07, 6.5], .1, 2.4),
  slide('lib-slide', [6.30, 6.5], [8.90, 6.5]),
  win('liv-n', [12.10, 6.5], [14.05, 6.5], .1, 2.4),
  // the living room's east facade, angled: the sliding door to the terrace, then two tall windows
  { ...slide('liv-slide', [14.32, 6.90], [14.95, 8.68]), t: .5 },
  win('liv-e1', [15.08, 9.82], [15.45, 11.04], .1, 2.4),
  win('liv-e2', [16.09, 13.95], [16.65, 15.82], .1, 2.4),
  // bedrooms and bathrooms
  slide('main-balcony', [17.19, 17.90], [17.77, 20.08]),
  win('sov8-w', [5.56, 17.38], [5.97, 18.91]),
  win('sov13-w', [6.39, 20.92], [6.69, 22.21]),
  { ...win('sov13-s', [9.94, 23.17], [11.01, 23.00]), t: .5 },
  win('bath2-s', [11.13, 22.90], [11.80, 22.79], 1.2, 2.3),
  // doors
  door('front', [5.17, 10.0], [5.17, 11.25], { front: true }),      // from the lift and stair landing
  door('entre-inner', [7.04, 10.4], [7.04, 11.65]),
  door('entre-living', [9.09, 10.7], [9.09, 11.85]),
  door('entre-gang', [7.70, 15.75], [8.78, 15.47]),
  door('bath1', [9.31, 16.20], [9.60, 17.24]),
  door('living-gang', [13.30, 17.60], [13.58, 18.55], { t: .17 }),
  door('sov8', [7.84, 16.91], [8.25, 17.86], { t: .17 }),
  door('sov13', [8.94, 19.81], [9.94, 19.55]),
  door('sov15', [12.28, 18.94], [13.23, 18.68]),
  door('bath2', [12.47, 20.45], [12.73, 21.39]),
  door('bod', [4.29, 6.95], [4.29, 7.95], { pocket: true }),        // sliding into the wall (the arrows)
  door('lib-living', [9.07, 6.95], [9.07, 8.15], { pocket: true }),
];

// rooms: a seed point in each; the tracer floods the floor from it with every opening closed. listed: the drawing's m².
export const ROOMS = [
  { id: 'living', name: 'Stue / kjøkken', en: 'Living room and kitchen', kind: 'living', seed: [12.0, 10.0], listed: 60.0 },
  { id: 'library', name: 'Bibliotek', en: 'Library', kind: 'living', seed: [5.6, 8.6], listed: 12.3 },
  { id: 'bod', name: 'Bod', en: 'Storage', kind: 'store', seed: [2.8, 8.0], listed: 5.2 },
  { id: 'lobby', name: 'Entré', en: 'Entrance', kind: 'hall', seed: [6.0, 12.2], listed: 4.6 },
  { id: 'hall', name: 'Entré', en: 'Hall', kind: 'hall', seed: [8.0, 12.2], listed: 11.3 },
  { id: 'gang', name: 'Gang', en: 'Corridor', kind: 'hall', seed: [10.0, 18.6], listed: 9.9 },
  { id: 'bath1', name: 'Bad', en: 'Bathroom', kind: 'wet', seed: [11.0, 16.8], listed: 7.4 },
  { id: 'sov8', name: 'Soverom', en: 'Bedroom 3', kind: 'bed', seed: [6.6, 17.6], listed: 8.3 },
  { id: 'sov13', name: 'Soverom', en: 'Bedroom 2', kind: 'bed', seed: [8.4, 21.6], listed: 12.9 },
  { id: 'sov15', name: 'Hovedsoverom', en: 'Main bedroom', kind: 'bed', seed: [15.0, 19.9], listed: 15.4 },
  { id: 'bath2', name: 'Bad', en: 'En-suite bathroom', kind: 'wet', seed: [11.5, 21.6], listed: 5.2 },
  { id: 'terrace', name: 'Takterrasse', en: 'Roof terrace', kind: 'out', seed: [8.0, 3.0], listed: 71.5 },
  { id: 'shed', name: 'Utebod', en: 'Outdoor store', kind: 'store', seed: [3.9, 5.85], listed: 1.2 },
];
// the balcony has only a railing on the drawing (thin lines), so its outline is given: outer corners of the slab
export const BALCONY = { id: 'balcony', name: 'Balkong', en: 'Balcony', kind: 'out', listed: 4.5, poly: [[17.28, 17.46], [18.80, 17.11], [19.56, 20.05], [18.04, 20.43]] };
// lines that close a room where the drawing leaves it open (none needed so far)
export const BARRIERS = [];

// where it is, for the sun: Telleviko, Os (CET with summer time). north: the compass bearing of the drawing's up,
// fitted to H1's planned outline in Kartverket's FKB (tools/site/fit.cjs)
export const SITE = { lat: 60.1757, lon: 5.4605, tz: 1, dst: true, north: 162.6 };
// the stair and lift core west of the entrance (blank on the sales drawing, drawn on its 1:500 inset)
export const CORE = [[1.8, 9.65], [5.05, 9.65], [5.05, 15.35], [4.75, 15.35], [1.8, 13.2]];
// places to stand: x, z in drawing metres; yaw in radians, 0 looks up the drawing (south-south-east, the fjord),
// positive turns left; pitch in radians
export const VIEWS = [
  { id: 'terrace', name: 'Roof terrace: the view', x: 10.4, z: 4.2, yaw: -.3, pitch: -.16 },
  { id: 'terrace-door', name: 'Out the terrace door', x: 8.3, z: 7.35, yaw: 0, pitch: -.05 },
  { id: 'living', name: 'Living room', x: 10.35, z: 11.55, yaw: -.95, pitch: -.1 },
  { id: 'kitchen', name: 'Kitchen from the sofa', x: 14.2, z: 8.2, yaw: 2.55, pitch: -.1 },
  { id: 'library', name: 'Library', x: 5.0, z: 8.3, yaw: -1.25, pitch: -.08 },
  { id: 'hall', name: 'Front door and hall', x: 5.7, z: 10.7, yaw: -1.8, pitch: -.08 },
  { id: 'bedroom', name: 'Main bedroom', x: 12.95, z: 19.55, yaw: -1.62, pitch: -.08 },
  { id: 'bathroom', name: 'Bathroom', x: 10.1, z: 16.85, yaw: -1.05, pitch: -.35 },
  { id: 'balcony', name: 'Balcony', x: 18.6, z: 18.9, yaw: -1.57, pitch: -.04 },
];
export const SPAWN = VIEWS[5];

// Wall colours the buyers chose (Dec 2026): Jotun 1931 Kokos in the hallways and the living room, Jotun 1140 Sand in
// the bedrooms. Hex values are Jotun's on-screen approximations (paintdb.com); the real paint reads warmer in daylight.
// Rooms not listed keep the builder's white; wet rooms are tiled.
export const PAINTS = { kokos: { name: 'Jotun 1931 Kokos', hex: '#e3ddcd' }, sand: { name: 'Jotun 1140 Sand', hex: '#cfc5b4' } };
export const ROOM_PAINT = { living: 'kokos', lobby: 'kokos', hall: 'kokos', gang: 'kokos', sov8: 'sand', sov13: 'sand', sov15: 'sand' };
