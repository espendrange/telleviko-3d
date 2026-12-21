// Writes bake/scene.json from the running page for tools/bake.py: node tools/bake-export.mjs
import { chromium } from 'playwright-core';
import fs from 'fs';
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto('http://127.0.0.1:8765/?nobake'); await p.waitForFunction(() => window.Telleviko?.ready, null, { timeout: 120000 }); await p.evaluate(() => window.Telleviko.ready);
const s = await p.evaluate(() => window.Telleviko.bakeExport()); fs.mkdirSync('bake', { recursive: true }); fs.writeFileSync('bake/scene.json', s);
const j = JSON.parse(s); console.log('texel', j.texel.toFixed(4), 'charts', j.charts, 'check', j.check, 'receiver tris', j.receivers.reduce((a, r) => a + r.P.length / 9, 0), 'occluder tris', j.occluders.reduce((a, r) => a + r.P.length / 9, 0), 'lights', j.lights.length, (s.length / 1e6).toFixed(1) + ' MB');
await b.close();
