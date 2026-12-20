// Downloads what build.cjs reads into tools/site/cache/: Kartverket's terrain (DTM) and surface (DOM) heights,
// its FKB building outlines around the block, and OpenStreetMap's buildings, roads and land use.
// Run: node tools/site/fetch.cjs   (Tellevikbakken 38, 5209 Os: H1's registered address; the block is not built yet,
// so FKB has it as a planned outline and the lidar has the hillside as it was)
// Overpass mirrors are often busy; it tries several. NiB orthophotos need a login, so they are not used.
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, 'cache'); fs.mkdirSync(DIR, { recursive: true });
const ADDRESS = process.argv[2] || 'Tellevikbakken 38', KOMMUNE = '4624';   // Bjørnafjorden
const UA = { 'User-Agent': 'apartment-model/1.0' };

async function get(url, opts = {}) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url, { ...opts, headers: { ...UA, ...(opts.headers || {}) } });
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    console.warn(r.status, url.slice(0, 100)); await new Promise(ok => setTimeout(ok, 4000 * (i + 1)));
  }
  throw new Error('failed: ' + url.slice(0, 120));
}
// a square of heights around the address, half metres either side, res metres a pixel (pixel-is-area, as lib.grid reads it)
async function wcs(file, cov, E, N, half, res) {
  const W = Math.round(2 * half / res), kind = cov.includes('DOM') ? 'dom' : 'dtm';
  const url = `https://wcs.geonorge.no/skwms1/wcs.hoyde-${kind}-nhm-25833?service=WCS&version=1.0.0&request=GetCoverage&coverage=${cov}&crs=EPSG:25833` +
    `&bbox=${E - half},${N - half},${E + half},${N + half}&width=${W}&height=${W}&format=GeoTIFF&interpolation=bilinear`;
  fs.writeFileSync(path.join(DIR, file), await get(url)); console.log(file);
}

(async () => {
  // the API names its point lat/lon whatever the projection: in EPSG:25833 lat is north and lon east
  const find = async crs => JSON.parse(await get(`https://ws.geonorge.no/adresser/v1/sok?sok=${encodeURIComponent(ADDRESS)}&kommunenummer=${KOMMUNE}&utkoordsys=${crs}&treffPerSide=1`)).adresser[0];
  const a = await find(25833), g = await find(4258); if (!a) throw new Error('address not found');
  const E = a.representasjonspunkt.lon, N = a.representasjonspunkt.lat; fs.writeFileSync(path.join(DIR, 'centre.json'), JSON.stringify({ E, N }));
  console.log(a.adressetekst, E, N);
  for (const [f, half, res] of [['1m', 800, 1], ['2m', 1500, 2]]) { await wcs(`dtm_${f}.tif`, 'NHM_DTM_25833', E, N, half, res); await wcs(`dom_${f}.tif`, 'NHM_DOM_25833', E, N, half, res); }
  await wcs('dtm_mid.tif', 'NHM_DTM_25833', E, N, 1500, 5); await wcs('dtm_far.tif', 'NHM_DTM_25833', E, N, 15000, 50);
  // the mountains across Bjørnafjorden and beyond (Tysnes, Varaldsøy, Kvinnherad, Stord): 48 km either way
  await wcs('dtm_vfar.tif', 'NHM_DTM_25833', E, N, 48000, 200);
  // FKB outlines as a raster, 8 px a metre over the whole Telleviko site (all nine blocks are planned outlines, pink)
  const S = 8, x0 = E - 150, x1 = E + 60, y0 = N - 80, y1 = N + 140, W = (x1 - x0) * S, H = (y1 - y0) * S;
  fs.writeFileSync(path.join(DIR, 'fkb_wide.png'), await get(`https://wms.geonorge.no/skwms1/wms.fkb?service=WMS&version=1.3.0&request=GetMap&layers=fkb_bygning&styles=&crs=EPSG:25833&bbox=${x0},${y0},${x1},${y1}&width=${W}&height=${H}&format=image/png`));
  fs.writeFileSync(path.join(DIR, 'fkb_wide.json'), JSON.stringify({ x0, y1, S, W, H })); console.log('fkb_wide.png');
  // OSM around: the bounding box of ±1.5 km
  const lat = g.representasjonspunkt.lat, lon = g.representasjonspunkt.lon, dLat = 1560 / 111320, dLon = dLat / Math.cos(lat * Math.PI / 180);
  const B = [lat - dLat, lon - dLon, lat + dLat, lon + dLon].map(v => v.toFixed(5)).join(',');
  const q = `[out:json][timeout:180];(way["building"](${B});relation["building"](${B});way["highway"](${B});way["landuse"](${B});relation["landuse"]["type"="multipolygon"](${B});` +
    `way["natural"](${B});relation["natural"]["type"="multipolygon"](${B});way["leisure"](${B});way["amenity"="parking"](${B});way["waterway"](${B});way["railway"](${B});` +
    `way["man_made"="bridge"](${B});way["area:highway"](${B}););out body geom;`;
  for (const m of ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter']) {
    try { const b = await get(m, { method: 'POST', body: new URLSearchParams({ data: q }) }); JSON.parse(b); fs.writeFileSync(path.join(DIR, 'osm.json'), b); console.log('osm.json', b.length); return; }
    catch (e) { console.warn(m, e.message); }
  }
  throw new Error('no Overpass mirror answered');
})().catch(e => { console.error(e.message); process.exit(1); });
