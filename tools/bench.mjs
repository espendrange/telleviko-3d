// Frame cost on each step of the quality ladder: node tools/bench.mjs [x z yaw] (AT=month,hour; VP=1280x800)
// The time is per forced frame with the GPU waited for, so it is what the frame costs, not the 60 Hz the screen caps it at.
import { chromium } from 'playwright-core';
const [x = 12.5, z = 9.5, yaw = -1.2] = process.argv.slice(2).map(Number), [w, h] = (process.env.VP || '1280x800').split('x').map(Number);
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto('http://127.0.0.1:8765/' + (process.env.Q || '')); await p.waitForFunction(() => window.Telleviko?.ready, null, { timeout: 120000 }); await p.evaluate(() => window.Telleviko.ready);
if (process.env.AT) { const [m, hr] = process.env.AT.split(','); await p.evaluate(([m, h]) => { const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }; set('month', m); set('hour', h); }, [m, hr]); }
await p.evaluate(v => window.Telleviko.goTo(v), { x, z, yaw, pitch: 0 }); await p.waitForTimeout(2500);
for (const s of (process.env.STEPS || '0,3,4').split(',').map(Number)) { const st = await p.evaluate(i => window.Telleviko.step(i), s); await p.waitForTimeout(500);
  const r = await p.evaluate(() => window.Telleviko.bench(40)); console.log(`step ${s} ${JSON.stringify(st)}: ${r.ms} ms`, JSON.stringify(r.lights)); }
await b.close();
