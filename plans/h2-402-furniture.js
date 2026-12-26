// Furniture for H2-402, placed where the sales drawing draws it (dashed outlines: loose furniture; the kitchen and
// bathroom fittings solid), in the colours the buyers chose for the flat they looked at first (grey corner sofa,
// rectangular walnut table with dark blue upholstered chairs, the HTH kitchen as ordered, catalog/hth.js) and the prospectus's pictures
// (the bathroom of page 24). The drawing's round table for ten is a
// rectangular one here, as they asked.
//
// Units are the model's: metres, x right and z down the drawing. rot is degrees clockwise seen from above; at 0 the
// front faces +z (down the drawing), 90 faces -x, 180 faces -z, 270 faces +x (the terrace).

const rad = Math.PI / 180;
// a point at local (lx, lz) of a piece at (x, z) turned rot degrees
const at = (x, z, rot, lx, lz) => { const a = -rot * rad; return [x + lx * Math.cos(a) + lz * Math.sin(a), z - lx * Math.sin(a) + lz * Math.cos(a)]; };
let n = 0;
const P = (type, x, z, rot = 0, o = {}) => ({ id: `${type}-${++n}`, type, x: +x.toFixed(3), z: +z.toFixed(3), rot: ((rot % 360) + 360) % 360, ...o });

// chairs round a table: count along each long side, one at each end when ends is true
// gap: from the table's edge to the chair's centre (small = pushed in under the table)
function around(t, perSide, ends, chair, type = 'chair', gap = .3) {
  const out = [], { x, z, rot, w, d } = t;
  for (let i = 0; i < perSide; i++) { const lx = -w / 2 + w * (i + .5) / perSide;
    for (const s of [-1, 1]) { const [cx, cz] = at(x, z, rot, lx * .92, s * (d / 2 + gap)); out.push(P(type, cx, cz, rot + (s < 0 ? 0 : 180), chair)); } }
  if (ends) for (const s of [-1, 1]) { const [cx, cz] = at(x, z, rot, s * (w / 2 + gap), 0); out.push(P(type, cx, cz, rot + (s < 0 ? 270 : 90), chair)); }
  return out;
}

const WALNUT = '#6b4a31', WHITE = '#f1efe9';
const table = { x: 14.25, z: 7.92, rot: 90, w: 2.0, d: 1.0 };   // 40 cm north of the drawing's spot: the way from the living room out to the terrace runs past its south end
const vanity1 = [5.541, 9.0415, 180], vanity2 = [2.216, 8.79, 270];

export const FURNITURE = [
  /* living room (the south part): corner sofa on the west wall facing the TV on the east wall, its chaise to the south */
  P('cornersofa', 9.02, 12.58, 270, { w: 3.0, d: 2.0, color: '#8e8f91', chaise: 'left' }),
  P('art', 8.04, 12.2, 270, { w: 1.3, photo: 'bryggen', canvas: true, cy: 1.55, color: '#1c2633' }),   // their Bryggen by night over the sofa
  P('rug', 9.75, 12.0, 90, { w: 2.4, d: 1.8, color: '#d9ccb4' }),
  P('coffee', 9.6, 11.95, 90, { w: 1.2, d: .65, color: '#2f2a26' }),
  P('tvbench', 10.88, 11.6, 90, { w: 1.8, d: .42, color: '#5e3d26' }),
  P('tv', 11.0, 11.6, 90, { w: 1.45, y: .45 }),
  P('floorlamp', 8.3, 10.75, 0, { color: '#2a2a2a' }),
  P('plant', 10.75, 14.0, 0, { w: .55, d: .55, color: '#c9b9a0' }),
  /* dressed: books and candles on the coffee table, a vase of dried stems and a trailing plant on the TV bench */
  P('books', 9.5, 11.65, 80, { y: .4 }),
  P('candles', 9.68, 12.3, 0, { y: .4 }),
  P('vase', 10.9, 12.3, 0, { y: .48, tall: true }),
  P('trailing', 10.9, 10.95, 0, { y: .48 }),

  /* kitchen, after HTH's working drawings (revision 10): from the corner of the two walls at (9.6896, 4.8262), the short
     wall's 3438 of corner and tall units; the sink run, ending 3615 down the long wall, its wall cabinets at 3599; the island
     1100 from the run and 1135 from the tall units (cabinet to cabinet), its wine cooler at the end by the ovens */
  P('hthtall', 11.4086, 5.1357, 0),
  P('hthrun', 10.0021, 6.946, 270, { w: 2.99, units: [['drawers', .5], ['drawers', 1.0], ['sink', .6], ['door', .6], ['door', .25]] }),
  P('hthuppers', 9.8601, 6.9002, 270, { w: 3.05, corner: .549, units: [.6, .6, .6, .6, .575], glass: [2, 3] }),
  P('hthisland', 11.975, 7.541, 90),
  P('globes', 11.975, 7.541, 90, { w: 1.2, n: 2, color: '#f3e7d0' }),
  P('bowl', 12.2, 8.12, 0, { y: .89 }),
  P('trailing', 9.96, 8.2, 0, { y: .89, drop: .3 }),
  P('photoframe', 9.86, 5.75, 270, { w: .19, y: .89, photo: 'baby', color: '#1e1e1e' }),   // the baby, standing on the counter by the wall

  /* dining by the glazing to the terrace: their own 2 x 1 m light oak table, three dark blue upholstered chairs pushed in fully on each side, none at the ends */
  P('dining', table.x, table.z, table.rot, { w: table.w, d: table.d, color: '#c8a77c' }),
  ...around(table, 3, false, { color: '#272a3a' }, 'parsons', -.18),   // pushed in until the backs touch the table's edge
  P('globes', table.x, table.z, table.rot, { w: 1.6, n: 4, color: '#f3e7d0' }),
  P('posy', table.x, table.z + .25, 0, { y: .74 }),
  P('candles', table.x, table.z - .45, 0, { y: .74, color: '#b08d57' }),

  /* library: a small sofa on the west wall facing the TV on the east wall, books beside it, and a desk on the north wall,
     its screen side-on to the window so neither glares */
  P('sofa', 13.67, 4.38, 270, { w: 1.55, d: .86, color: '#7d8a80' }),
  P('tvbench', 15.53, 4.53, 90, { w: 1.1, d: .32, color: WALNUT }),
  P('tv43', 15.56, 4.53, 90, { y: .48 }),
  P('rug', 14.72, 4.3, 90, { w: 1.5, d: 1.0, color: '#d9ccb4' }),
  P('bookshelf', 13.39, 2.36, 270, { w: .75, d: .33, color: WHITE }),
  P('bookshelf', 13.39, 3.11, 270, { w: .75, d: .33, color: WHITE }),
  P('workdesk', 15.0, 2.27, 0, { color: WALNUT }),
  P('officechair', 14.95, 2.92, 172, { color: '#4a4f55' }),
  P('floorlamp', 13.95, 2.2, 0, { color: '#2a2a2a' }),
  P('art', 15.0, 1.98, 0, { w: .75, land: true, style: 'arch', cy: 1.72, color: '#2a2622' }),
  P('art', 13.25, 4.38, 270, { w: .6, photo: 'streetart', cy: 1.65, color: '#1e1e1e' }),   // the girl with wings, over the library sofa
  P('trailing', 14.5, 2.12, 0, { y: .75 }),

  /* hall: the wardrobe the drawing has across its south end */
  P('wardrobe', 7.08, 10.58, 180, { w: 1.3, d: .6, color: WHITE }),
  P('art', 7.7, 8.33, 90, { w: .38, photo: 'wedding', cy: 1.5, color: '#1e1e1e' }),   // their wedding photo, where you come in
  P('art', 6.24, 8.85, 270, { w: .3, photo: 'couple', cy: 1.5, color: '#1e1e1e' }),   // and across the hall, a smaller one
  P('coatrack', 7.45, 6.85, 0),

  /* main bedroom (15.1 m²): wardrobe along the west wall by the door, a 160 bed with its head to the west wall */
  P('wardrobe', 2.27, 10.61, 270, { w: 2.4, d: .6, color: WHITE }),
  P('bed160', 3.02, 13.05, 270, { w: 1.6, d: 2.1, color: '#cdbfa8' }),
  P('nightstand', ...at(3.02, 13.05, 270, -1.03, -.83), 270, { color: WALNUT }),
  P('nightstand', ...at(3.02, 13.05, 270, 1.03, -.83), 270, { color: WALNUT }),
  P('art', 1.99, 13.05, 270, { w: 1.1, land: true, style: 'water', cy: 1.55, color: '#2a2622' }),
  P('tablelamp', ...at(3.02, 13.05, 270, -1.03, -.83), 0, { y: .5 }),
  P('tablelamp', ...at(3.02, 13.05, 270, 1.03, -.83), 0, { y: .5 }),
  P('grass', 4.72, 14.12, 0),
  /* bedroom 2 (8.9 m²): wardrobe on the east wall, a 90 bed along it, head to the north */
  P('wardrobe', 7.41, 11.67, 90, { w: 1.1, d: .6, color: WHITE }),
  P('bed90', 7.27, 13.35, 0, { w: .9, d: 2.0, color: '#b8ab95' }),
  P('nightstand', 6.55, 12.6, 0, { color: WHITE }),
  P('art', 5.14, 12.45, 270, { w: .6, photo: 'hearts', cy: 1.5, color: '#1e1e1e' }),   // the children watering the heart tree
  P('tablelamp', 6.55, 12.6, 0, { y: .5 }),
  P('ruground', 6.0, 13.5, 0, { w: 1.1, d: 1.1, color: '#d8cdb8' }),

  /* bathroom, HTH's Bad 1: washing machine by the door, toilet on the west wall, shower in the south-west
     alcove, and on the south wall the vanity with wooden fronts under a mirror cabinet */
  P('washer', 5.751, 6.99, 0),
  P('vanity', ...vanity1, { color: '#a08468', mirror: 1.299 }),
  P('toilet', 4.671, 7.766, 270),
  P('shower', 4.508, 8.84, 270),
  /* dressed as the prospectus's page 24: green towels and robe, soaps and a candle on the basin, a trailing plant, rattan, black fittings */
  P('towels', 4.9, 6.74, 0),
  P('soaps', ...at(...vanity1, .27, -.15), vanity1[2], { y: .85 }),
  P('plantshelf', 5.75, 6.81, 0),
  P('brush', 4.48, 8.14, 270),
  /* en-suite, HTH's Bad 2: white vanity and tall cabinet on the west wall, shower in the north-west corner,
     toilet on the boxed-out north wall */
  P('shower', 2.418, 7.24, 0),
  P('toilet', 3.528, 7.215, 0),
  P('vanity', ...vanity2, { mirror: 1.278 }),
  P('bathtall', 2.1371, 8.15, 270),
  P('robe', 3.8, 8.05, 90),
  P('towels', 3.85, 8.8, 90),
  P('soaps', ...at(...vanity2, .27, -.15), vanity2[2], { y: .85 }),
  P('basket', 3.7, 8.45, 0),
  P('brush', 3.15, 7.03, 0),

  /* roof terrace as the developer's render of this flat: a pergola over the sliding doors, a lounge corner in the middle facing
     the fjord with a pouf and a round table, a hanging egg chair in the passage, the grill in the north corner, grass in planters */
  P('pergola', 17.67, 8.1, 0, { w: 3.0, d: 4.4, color: '#55473f', flowers: true }),
  P('cornersofa', 19.25, 8.7, 270, { w: 2.6, d: 1.7, chaise: 'right', color: '#bfb6a6' }),
  P('roundtable', 20.35, 8.1, 0, { color: '#b8916a' }),
  P('pouf', 19.45, 6.55, 0, { color: '#bfb6a6' }),
  P('eggchair', 12.6, 11.35, 0, { color: '#c9a777' }),
  P('bbq', 20.45, 2.75, 270, { color: '#1e1f21' }),
  P('grassplanter', 20.5, 4.6, 0, { color: '#d8d6d0' }),
  P('grassplanter', 16.75, 11.7, 0, { color: '#d8d6d0' }),
  P('plant', 17.0, 10.0, 0, { w: .7, d: .7, color: '#d8d6d0' }),
];
