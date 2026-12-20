// Crops the floor plan with a metre grid, so wall positions can be read off it.
// node tools/crop.mjs <u0> <v0> <u1> <v1> [scale]   (drawing metres: px / 76.2 from the image's top-left)
import { chromium } from 'playwright-core';
import fs from 'fs';
const [u0, v0, u1, v1, sc = 4] = process.argv.slice(2).map(Number), PX = 76.2;
const img = 'data:image/jpeg;base64,' + fs.readFileSync(new URL('../refs/h2-402-plan.jpg', import.meta.url)).toString('base64');
const b = await chromium.launch({ channel: 'msedge', headless: true }), p = await b.newPage();
const out = await p.evaluate(async ({ img, u0, v0, u1, v1, sc, PX }) => {
  const im = new Image(); im.src = img; await im.decode();
  const W = Math.round((u1 - u0) * PX * sc), H = Math.round((v1 - v0) * PX * sc), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, u0 * PX, v0 * PX, (u1 - u0) * PX, (v1 - v0) * PX, 0, 0, W, H);
  g.font = '12px sans-serif';
  for (let u = Math.ceil(u0 * 10) / 10; u <= u1; u = Math.round((u + .1) * 10) / 10) { const x = (u - u0) * PX * sc, major = Math.abs(u * 2 - Math.round(u * 2)) < 1e-6;
    g.strokeStyle = major ? 'rgba(255,0,0,.7)' : 'rgba(0,140,255,.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); if (major) { g.fillStyle = 'red'; g.fillText(u.toFixed(1), x + 2, 12); } }
  for (let v = Math.ceil(v0 * 10) / 10; v <= v1; v = Math.round((v + .1) * 10) / 10) { const y = (v - v0) * PX * sc, major = Math.abs(v * 2 - Math.round(v * 2)) < 1e-6;
    g.strokeStyle = major ? 'rgba(255,0,0,.7)' : 'rgba(0,140,255,.35)'; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); if (major) { g.fillStyle = 'red'; g.fillText(v.toFixed(1), 2, y - 2); } }
  return c.toDataURL('image/png').split(',')[1];
}, { img, u0, v0, u1, v1, sc, PX });
const f = `shots/crop-${u0}-${v0}.png`; fs.writeFileSync(new URL('../' + f, import.meta.url), Buffer.from(out, 'base64')); console.log(f); await b.close();
