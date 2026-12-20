// Furniture for H2-402, placed where the sales drawing draws it (dashed outlines: loose furniture; the kitchen and
// bathroom fittings solid), in the colours the buyers chose for the flat they looked at first (grey corner sofa,
// rectangular walnut table with dark blue upholstered chairs, the hob on the island) and the prospectus's pictures
// (the HTH "glatt beige" kitchen of page 42, the bathroom of page 24). The drawing's round table for ten is a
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

const KITCHEN = '#d8cbb8', WALNUT = '#6b4a31', WHITE = '#f1efe9', NAVY = { color: '#283453' };
const table = { x: 14.25, z: 8.32, rot: 90, w: 2.2, d: .95 };
const terraceTable = { x: 19.13, z: 11.06, rot: 0, w: 1.9, d: .8 };
const vanity1 = [5.65, 6.93, 0], vanity2 = [4.08, 8.78, 90];

export const FURNITURE = [
  /* living room (the south part): corner sofa on the west wall facing the TV on the east wall, its chaise to the south */
  P('cornersofa', 9.02, 12.58, 270, { w: 3.0, d: 2.0, color: '#8e8f91', chaise: 'left' }),
  P('rug', 9.75, 12.0, 90, { w: 2.4, d: 1.8, color: '#d9ccb4' }),
  P('coffee', 9.6, 11.95, 90, { w: 1.2, d: .65, color: '#2f2a26' }),
  P('lounge', 10.2, 10.65, 25, { color: '#5a3a24' }),
  P('tvbench', 10.88, 11.6, 90, { w: 1.8, d: .42, color: '#5e3d26' }),
  P('tv', 11.0, 11.6, 90, { w: 1.45, y: .45 }),
  P('floorlamp', 8.3, 10.75, 0, { color: '#2a2a2a' }),
  P('plant', 10.75, 14.0, 0, { w: .55, d: .55, color: '#c9b9a0' }),

  /* kitchen: the north wall full-height units (pantry, oven tower, double fridge, pantry) from the worktop's corner;
     the sink run on the west wall with wall cabinets over it; the big island with cupboards both sides and a wine cooler toward the dining table, the hob on it, two stools at its south end */
  P('counter', 10.01, 5.13, 0, { w: .6, d: .6, color: KITCHEN }),
  P('tallwall', 11.665, 5.13, 0, { w: 2.71, d: .6, color: KITCHEN, mods: [['pantry', .6], ['oven', .6], ['fridge2', .91], ['pantry', .6]] }),
  P('uppers', 9.885, 6.695, 270, { w: 3.73, d: .35, color: KITCHEN }),
  P('counter', 10.01, 7.0, 270, { w: 3.13, d: .6, color: KITCHEN, sink: -.39 }),
  P('island2', 11.83, 7.6, 90, { w: 2.2, d: 1.0, over: .35, color: KITCHEN, hob: -.175, wine: 2 }),
  P('hood', 11.83, 7.425, 90, { color: KITCHEN }),
  P('barstool', 11.6, 8.97, 180, { color: '#5a3a24' }),
  P('barstool', 12.06, 8.97, 180, { color: '#5a3a24' }),
  P('globes', 11.83, 7.6, 90, { w: 1.3, n: 2, color: '#f3e7d0' }),

  /* dining by the glazing to the terrace: a walnut table for eight, dark blue upholstered chairs pushed in, none at the ends */
  P('dining', table.x, table.z, table.rot, { w: table.w, d: table.d, color: WALNUT }),
  ...around(table, 4, false, NAVY, 'parsons', .1),
  P('globes', table.x, table.z, table.rot, { w: 1.6, n: 4, color: '#f3e7d0' }),

  /* library: two reading chairs and a side table by the window, books on the west wall */
  P('armchair', 13.96, 2.55, 295, { color: '#b9a48a' }),
  P('armchair', 14.03, 3.6, 215, { color: '#7d6a55' }),
  P('sidetable', 14.65, 2.85, 0, { w: .45, d: .45, color: WALNUT }),
  P('bookshelf', 13.39, 4.12, 270, { w: .75, d: .33, color: WHITE }),
  P('bookshelf', 13.39, 4.87, 270, { w: .75, d: .33, color: WHITE }),
  P('floorlamp', 13.5, 2.25, 0, { color: '#2a2a2a' }),

  /* hall: the wardrobe the drawing has across its south end */
  P('wardrobe', 7.08, 10.58, 180, { w: 1.3, d: .6, color: WHITE }),

  /* main bedroom (15.1 m²): wardrobe along the west wall by the door, a 160 bed with its head to the west wall */
  P('wardrobe', 2.27, 10.61, 270, { w: 2.4, d: .6, color: WHITE }),
  P('bed160', 3.02, 13.05, 270, { w: 1.6, d: 2.1, color: '#cdbfa8' }),
  P('nightstand', ...at(3.02, 13.05, 270, -1.03, -.83), 270, { color: WALNUT }),
  P('nightstand', ...at(3.02, 13.05, 270, 1.03, -.83), 270, { color: WALNUT }),
  /* bedroom 2 (8.9 m²): wardrobe on the east wall, a 90 bed along it, head to the north */
  P('wardrobe', 7.41, 11.67, 90, { w: 1.1, d: .6, color: WHITE }),
  P('bed90', 7.27, 13.35, 0, { w: .9, d: 2.0, color: '#b8ab95' }),
  P('nightstand', 6.55, 12.6, 0, { color: WHITE }),

  /* bathroom (4.1 m²): washing machine and vanity on the north wall, toilet on the west, shower in the south-west corner */
  P('washer', 4.77, 7.0, 0),
  P('vanity', ...vanity1, { w: .7, d: .45 }),
  P('toilet', 4.75, 7.87, 270),
  P('shower', 4.9, 8.79, 180, { w: .85, d: .85 }),
  /* dressed as page 24: green towels and robe, soaps and a candle on the basin, a trailing plant, rattan, black fittings */
  P('towels', 6.0, 8.75, 90),
  P('soaps', ...at(...vanity1, .2, -.13), vanity1[2], { y: .87 }),
  P('plantshelf', 4.77, 6.82, 0),
  P('brush', 4.6, 8.2, 270),
  /* en-suite (5.1 m²): shower in the north-east corner, toilet and vanity on the east side */
  P('shower', 3.4, 7.24, 0, { w: .87, d: .87 }),
  P('toilet', 3.56, 7.92, 90),
  P('vanity', ...vanity2, { w: .8, d: .45 }),
  P('robe', 2.07, 7.6, 270),
  P('towels', 2.02, 8.5, 270),
  P('soaps', ...at(...vanity2, .2, -.13), vanity2[2], { y: .87 }),
  P('basket', 2.25, 8.95, 0),
  P('brush', 3.6, 8.45, 90),

  /* roof terrace: two loungers in the north corner, the pergola over the living room's glazing, a table for six */
  P('lounger', 18.05, 3.0, 20, { color: '#a58b6d' }),
  P('lounger', 19.65, 3.0, 340, { color: '#a58b6d' }),
  P('sidetable', 18.85, 2.55, 0, { w: .4, d: .4, color: '#4d4a46' }),
  P('pergola', 17.65, 7.25, 0, { w: 2.9, d: 6.1, color: '#6e5a48' }),
  P('dining', terraceTable.x, terraceTable.z, 0, { w: terraceTable.w, d: terraceTable.d, color: '#a58b6d' }),
  ...around(terraceTable, 2, true, { color: '#7d7870', w: .5, d: .5 }),
  P('outsofa', 20.45, 7.2, 90, { w: 2.1, d: .85, color: '#8f8a82' }),
  P('outtable', 19.55, 7.2, 90, { w: 1.0, d: .6, color: '#6b6560' }),
  P('planter', 12.5, 12.05, 0, { w: 1.2, d: .4, color: '#4d4a46' }),
  P('planter', 16.6, 2.2, 0, { w: 1.0, d: .4, color: '#4d4a46' }),
  P('planter', 20.75, 9.5, 90, { w: 1.2, d: .4, color: '#4d4a46' }),
];
