// Their own photos for the walls. Loaded with the code, not after it: the page draws only when something changes,
// so a picture that arrived late would not show until you moved.
import * as THREE from '../engine/three.js';

async function load(src) {
  const img = new Image(); img.src = new URL(src, import.meta.url).href;
  try { await img.decode(); } catch { return null; }
  const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  return { tex: t, ratio: img.naturalHeight / img.naturalWidth };
}

const NAMES = ['wedding', 'couple', 'baby', 'streetart', 'bryggen', 'hearts'];
const loaded = await Promise.all(NAMES.map(n => load(`../photos/${n}.jpg`)));
export const PHOTOS = Object.fromEntries(NAMES.map((n, i) => [n, loaded[i]]));
