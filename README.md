# Telleviko H2-402

A walkable 3D model of the flat H2-402 (Hus 2, floor 4, Telleviko in Os, Bjørnafjorden) on its real hillside, furnished
and in the wall colours chosen. Open `index.html` from any static server; on a phone or tablet tap where you want to go
and drag to look around, and *Add to Home Screen* makes it an app.

- `index.html`, `app/main.js`: the viewer (Overview, Plan, Walk, the real sun for Os, touch controls).
- `engine/`: three.js stage, materials and site from the apartment-3d project; `flat.js` builds walls, floors and openings from the traced plan.
- `plans/h2-402.js`: what the sales drawing says (region, openings, rooms, areas, views). `node tools/trace.mjs` (needs the sales drawing in `refs/`, not in this repo) makes `plans/h2-402.geo.json` and `shots/trace.png`. `plans/h2-402-furniture.js`: the furniture.
- `tools/site/`: `fetch.cjs` (Kartverket terrain, FKB, OSM into `cache/`), `fit.mjs` (places the plan in H2 through the drawing's 1:500 inset of floor 4, and writes the rest of the floor to `plans/h2-402.rest.json`), `build.cjs` (makes `site/site.json`).
- `node tools/shot.mjs [view ...]`: headless pictures into `shots/`.

Guesses: floor 4 at 21.4 m above sea level (floor 1 at the uphill ground, three storeys of 3 m below), window sills and heads, neighbour heights from storey counts.

Terrain and buildings © Kartverket (CC BY 4.0), map data © OpenStreetMap contributors (ODbL), floor plan traced from the
sales drawing © Arkitektgruppen Cubus.

The kitchen, both bathrooms and the ceiling heights (2.65 m, 2.40 m in the bathrooms) follow HTH's dimensioned working drawings of September 2026. Where their walls differ from the sales drawing, `EDITS` in `plans/h2-402.js` corrects the trace; run `node tools/trace.mjs` after changing it.
