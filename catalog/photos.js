// Their own photos for the walls. Loaded with the code, not after it: the page draws only when something changes,
// so a picture that arrived late would not show until you moved.
import * as THREE from '../engine/three.js';

async function load(src) {
  const img = new Image(); img.src = new URL(src, import.meta.url).href;
  try { await img.decode(); } catch { return null; }
  const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
  return { tex: t, ratio: img.naturalHeight / img.naturalWidth };
}

const [wedding, couple, baby, streetart] = await Promise.all(['wedding', 'couple', 'baby', 'streetart'].map(n => load(`../photos/${n}.jpg`)));
export const PHOTOS = { wedding, couple, baby, streetart };
