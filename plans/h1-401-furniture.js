// Furniture for H1-401, placed where the sales drawing draws it (dashed outlines: loose furniture; the kitchen and
// bathroom fittings solid), in the colours of the prospectus's interior pictures (November 2026: the cognac sofa,
// rattan chair and glass globes of page 23 (sofa grey, table rectangular with dark blue upholstered chairs: the
// buyers' choice), the HTH "glatt beige" kitchen of
// page 42, the bathroom of page 24). The terrace and balcony sets are not on the drawing: they follow the cover.
//
// Units are the model's: metres, x right and z down the drawing. rot is degrees clockwise seen from above; at 0 the
// front faces +z (down the drawing), 90 faces -x, 180 faces -z (the terrace), 270 faces +x.
// The bedroom wing is skewed: its south walls fall about 9-12 degrees, so pieces there carry those angles.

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
const table = { x: 14.78, z: 15.56, rot: 74.7, w: 2.5, d: 1.0 };
const terraceTable = { x: 12.9, z: 3.2, rot: 0, w: 1.1, d: 1.1 };

export const FURNITURE = [
  /* living room: L sofa facing the terrace, round table, rattan chair, TV on the north wall */
  P('cornersofa', 10.735, 9.515, 180, { w: 2.85, d: 1.77, color: '#8e8f91', chaise: 'right' }),
  P('rug', 10.9, 8.75, 0, { w: 2.6, d: 1.8, color: '#d9ccb4' }),
  P('coffeeround', 10.97, 8.82, 0, { w: .85, d: .85, color: '#2f2a26' }),
  P('lounge', 12.04, 7.94, 50.6, { color: '#5a3a24' }),
  P('tvbench', 10.72, 6.98, 0, { w: 1.8, d: .42, color: '#5e3d26' }),
  P('tv', 10.72, 6.86, 0, { w: 1.45, y: .45 }),
  P('floorlamp', 12.45, 10.15, 0, { color: '#2a2a2a' }),
  P('plant', 13.95, 7.05, 0, { w: .55, d: .55, color: '#c9b9a0' }),

  /* kitchen: L run on the west and south walls with the sink, fridge column; the hob is on the island (the buyers'
     choice; the drawing has it on the west run), the stools on the island's living-room side */
  P('counter', 9.48, 13.22, 270, { w: 2.12, d: .6, color: KITCHEN }),
  P('counter', 10.635, 14.565, 180, { w: 2.91, d: .57, color: KITCHEN, sink: -.495 }),
  P('uppers', 10.95, 14.68, 180, { w: 2.25, d: .35, color: KITCHEN }),
  P('tallunit', 12.39, 14.565, 180, { w: .6, d: .57, color: KITCHEN }),
  P('hood', 11.35, 12.76, 0, { color: KITCHEN }),
  P('island', 11.70, 12.66, 0, { w: 1.98, d: .8, color: KITCHEN, hob: -.35 }),
  P('barstool', 11.1, 11.98, 0, { color: '#5a3a24' }),
  P('barstool', 11.7, 11.98, 0, { color: '#5a3a24' }),
  P('barstool', 12.3, 11.98, 0, { color: '#5a3a24' }),
  P('globes', 12.05, 12.66, 0, { w: .9, n: 2, color: '#f3e7d0' }),

  /* dining: a rectangular table for ten along the slanted east wall, dark blue upholstered chairs pushed in */
  P('dining', table.x, table.z, table.rot, { w: table.w, d: table.d, color: WALNUT }),
  ...around(table, 4, true, NAVY, 'parsons', .1),
  P('globes', table.x, table.z, table.rot, { w: 1.6, n: 4, color: '#f3e7d0' }),

  /* library: two reading chairs and a low table, books on the south wall */
  P('armchair', 6.5, 8.49, 228, { color: '#b9a48a' }),
  P('armchair', 7.62, 8.74, 180, { color: '#7d6a55' }),
  P('coffee', 7.28, 7.79, 0, { w: .9, d: .6, color: WALNUT }),
  P('bookshelf', 4.85, 9.2, 180, { w: .75, d: .33, color: WHITE }),
  P('bookshelf', 5.62, 9.2, 180, { w: .75, d: .33, color: WHITE }),
  P('floorlamp', 5.6, 7.1, 0, { color: '#2a2a2a' }),

  /* hall: a wardrobe across its north end and one along its west wall; a bench in the entrance */
  P('wardrobe', 8.05, 9.93, 0, { w: 1.85, d: .56, color: WHITE }),
  P('wardrobe', 7.42, 14.09, 270, { w: 2.7, d: .57, color: WHITE }),
  P('bench', 6.0, 12.45, 180, { w: 1.0, d: .36, color: WALNUT }),

  /* bedroom 3 (8.3 m²): wardrobe on the north wall, a 90 bed along the south wall, head to the west */
  P('wardrobe', 6.24, 16.15, 0, { w: 1.2, d: .6, color: WHITE }),
  P('bed90', 7.33, 19.08, 257, { w: .9, d: 2.0, color: '#b8ab95' }),
  /* bedroom 2 (12.9 m²): wardrobe on the north wall, a 160 bed with its head to the south wall */
  P('wardrobe', 7.65, 19.97, 350.2, { w: 2.4, d: .6, color: WHITE }),
  P('bed160', 8.55, 22.03, 171, { w: 1.6, d: 2.1, color: '#a9a291' }),
  P('nightstand', ...at(8.55, 22.03, 171, -1.05, -.8), 171, { color: WHITE }),
  P('nightstand', ...at(8.55, 22.03, 171, 1.05, -.8), 171, { color: WHITE }),
  /* main bedroom (15.4 m²): a 180 bed, head to the south wall; wardrobe on the south wall by the door */
  P('bed180', 15.95, 20.25, 169, { w: 1.8, d: 2.1, color: '#cdbfa8' }),
  P('nightstand', ...at(15.95, 20.25, 169, -1.15, -.8), 169, { color: WALNUT }),
  P('nightstand', ...at(15.95, 20.25, 169, 1.15, -.8), 169, { color: WALNUT }),
  P('wardrobe', 13.93, 21.565, 167.7, { w: 2.0, d: .55, color: WHITE }),

  /* bathroom (7.4 m²): washing machine and toilet on the north wall, bathtub on the east, vanity on the south */
  P('washer', 9.71, 15.78, 0),
  P('toilet', 11.17, 15.83, 0),
  P('bathtub', 12.46, 16.4, 344.3, { w: .82, d: 1.7 }),
  P('vanity', 10.35, 17.6, 167.3, { w: .8, d: .45 }),
  /* dressed as page 24: green towels and robe, soaps and a candle on the basin, a trailing plant, rattan, black fittings */
  P('towels', 11.1, 17.6, 167.3),
  P('robe', 11.8, 17.38, 167.3),
  P('soaps', 10.14, 17.78, 167.3, { y: .87 }),
  P('plantshelf', 9.98, 15.62, 0),
  P('basket', 11.75, 15.8, 0),
  P('brush', 10.85, 15.6, 0),
  /* en-suite (5.2 m²): shower in the north-west corner, toilet beside it, vanity on the south wall */
  P('shower', 10.87, 20.3, 350, { w: .9, d: .9 }),
  P('toilet', 11.83, 20.02, 350),
  P('vanity', 12.35, 22.0, 171, { w: .7, d: .45 }),
  P('robe', 10.86, 21.45, 256),
  P('towels', 10.99, 22.12, 256),
  P('soaps', 12.17, 22.16, 171, { y: .87 }),
  P('brush', 12.12, 19.88, 350),

  /* roof terrace: a lounge set looking at the fjord, a table for four by the living room */
  P('outsofa', 4.6, 4.45, 180, { w: 2.1, d: .85, color: '#8f8a82' }),
  P('outtable', 4.6, 3.35, 0, { w: 1.0, d: .6, color: '#6b6560' }),
  P('outchair', 3.1, 3.3, 270, { color: '#8f8a82' }),
  P('outchair', 6.1, 3.3, 90, { color: '#8f8a82' }),
  P('dininground', terraceTable.x, terraceTable.z, 0, { w: 1.1, d: 1.1, color: '#a58b6d' }),
  ...around(terraceTable, 2, false, { color: '#7d7870', w: .5, d: .5 }),
  P('planter', 2.4, 1.05, 0, { w: 1.2, d: .4, color: '#4d4a46' }),
  P('planter', 9.0, 1.05, 0, { w: 1.2, d: .4, color: '#4d4a46' }),
  P('planter', 15.0, 1.05, 0, { w: 1.2, d: .4, color: '#4d4a46' }),

  /* balcony off the main bedroom: two chairs and a small table facing out */
  P('outchair', 18.45, 17.95, 255.5, { w: .65, d: .65, color: '#8f8a82' }),
  P('outchair', 18.85, 19.35, 255.5, { w: .65, d: .65, color: '#8f8a82' }),
  P('sidetable', 18.7, 18.65, 0, { w: .4, d: .4, color: '#4d4a46' }),
];
