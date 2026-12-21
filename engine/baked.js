// The baked light (engine/lightmap.js, tools/bake.py) put on the flat's walls, floors and ceilings.
// A baked surface keeps the live sun (and its shadows) and takes its other light from the two lightmaps: the sky's,
// scaled with the daylight, and the lamps', scaled with how bright the lamps are. The live lamps, window lights and
// bounce light still light the furniture, but are cut out of these surfaces' shaders: they would light them twice.
import * as THREE from './three.js';
import { bakeTargets, layoutLightmap } from './lightmap.js';

// a block of a shader chunk from its #if to the matching #endif
function cut(src, start) {
  const i = src.indexOf(start); if (i < 0) return src;
  let depth = 0, j = i;
  for (const line of src.slice(i).split('\n')) { const t = line.trim(); j += line.length + 1;
    if (t.startsWith('#if')) depth++; else if (t.startsWith('#endif') && --depth === 0) break; }
  return src.slice(0, i) + src.slice(j);
}
let BEGIN = null;
const begin = () => BEGIN ??= ['#if ( NUM_POINT_LIGHTS > 0 )', '#if ( NUM_SPOT_LIGHTS > 0 )', '#if ( NUM_RECT_AREA_LIGHTS > 0 )', '#if ( NUM_HEMI_LIGHTS > 0 )'].reduce(cut, THREE.ShaderChunk.lights_fragment_begin);
const MAPS = `
#if defined( RE_IndirectDiffuse )
  { vec3 s = texture2D( lightMap, vLightMapUv ).rgb, l = texture2D( lmLamp, vLightMapUv ).rgb;
    // a gentle curve: a room with one window is many times darker than one with a wall of glass, and the eye adapts to
    // both; taken straight, the bedrooms were brown caves next to the living room
    irradiance += pow( s * s * uSky + l * l * uLamp * uLampTint, vec3( uComp ) ) * PI; }
#endif`;

// Loads bake/*.webp and puts them on the flat; null (and the live lighting as before) if there is no bake, or the
// flat has changed since it was made.
export async function applyBake(B, base = 'bake/') {
  const meta = await Promise.all(['sky', 'lamps'].map(k => fetch(base + k + '.json').then(r => r.ok ? r.json() : null).catch(() => null)));
  if (meta.some(m => !m)) return null;
  const targets = bakeTargets(B), info = layoutLightmap(targets, 2048);
  if (meta.some(m => m.check !== info.check)) { console.warn('bake is stale: the flat changed since it was baked; run tools/bake-export.mjs and tools/bake.py'); return null; }
  const load = k => new Promise((ok, no) => new THREE.TextureLoader().load(base + k + '.webp', t => { t.colorSpace = THREE.NoColorSpace; t.channel = 1; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; ok(t); }, undefined, no));
  const [sky, lamp] = await Promise.all([load('sky'), load('lamps')]);
  const U = { lmLamp: { value: lamp }, uSky: { value: 0 }, uLamp: { value: 0 }, uLampTint: { value: new THREE.Color(1, 1, 1) }, uComp: { value: .7 } }, clones = new Map();
  const bake = m => { if (clones.has(m)) return clones.get(m);
    const c = m.clone(); c.lightMap = sky; c.envMap = null; if (c.emissive) c.emissiveIntensity = 0;
    c.onBeforeCompile = s => { Object.assign(s.uniforms, U);
      s.fragmentShader = 'uniform sampler2D lmLamp;\nuniform float uSky, uLamp, uComp;\nuniform vec3 uLampTint;\n' + s.fragmentShader
        .replace('#include <lights_fragment_begin>', begin()).replace('#include <lights_fragment_maps>', MAPS); };
    c.customProgramCacheKey = () => 'baked'; clones.set(m, c); return c; };
  for (const t of targets) {
    if (Array.isArray(t.me.material)) t.me.material = t.me.material.map((m, i) => t.mats && !t.mats.has(i) ? m : bake(m));
    else t.me.material = bake(t.me.material);
  }
  // the page sets paint colours on these: point it at the copies
  for (const id in B.paint) if (clones.has(B.paint[id])) B.paint[id] = clones.get(B.paint[id]);
  for (const id in B.ceilPaint) if (clones.has(B.ceilPaint[id])) B.ceilPaint[id] = clones.get(B.ceilPaint[id]);
  const max = { sky: meta[0].max, lamp: meta[1].max };
  return {
    materials: [...clones.values()], texel: info.texel,
    // sky: the daylight's strength on the sky's bake; lamp: the lamps' on theirs, tint: their colour as the eye sees it
    set(sky, lamp, tint, comp = .7) { U.uSky.value = sky * max.sky; U.uLamp.value = lamp * max.lamp; U.uComp.value = comp; if (tint) U.uLampTint.value.copy(tint); },
  };
}
