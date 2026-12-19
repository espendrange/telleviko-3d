# Telleviko H1-401

A walkable 3D model of the flat H1-401 (Hus 1, top floor, Telleviko in Os, Bjørnafjorden) on its real hillside, furnished
and in the wall colours chosen. Open `index.html` from any static server; on a phone or tablet the left thumb walks and
the right thumb looks around, and *Add to Home Screen* makes it an app.

- `index.html`, `app/main.js`: the viewer (Overview, Plan, Walk, the real sun for Os, touch controls).
- `engine/`: three.js stage, materials and site from the apartment-3d project; `flat.js` builds walls, floors and openings from the traced plan.
- `plans/h1-401.js`: what the sales drawing says (region, openings, rooms, areas, views). `node tools/trace.mjs` (needs the sales drawing in `refs/`, not in this repo) makes `plans/h1-401.geo.json` and `shots/trace.png`.
- `tools/site/`: `fetch.cjs` (Kartverket terrain, FKB, OSM into `cache/`), `fit.cjs` (places the plan in H1's outline), `build.cjs` (makes `site/site.json`).
- `node tools/shot.mjs [view ...]`: headless pictures into `shots/`.

Guesses: floor 4 at 20.5 m above sea level, ceilings 2.7 m and flat (the prospectus says Hus 1 has a sloped roof; the sections are not online), window sills and heads, neighbour heights from storey counts.

Terrain and buildings © Kartverket (CC BY 4.0), map data © OpenStreetMap contributors (ODbL), floor plan traced from the
sales drawing © Arkitektgruppen Cubus.
