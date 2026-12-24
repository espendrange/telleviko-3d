// From above: node tools/aerial.mjs px py pz tx tz [name]   (camera at p, looking at (tx, 0, tz); model frame)
import { chromium } from 'playwright-core';
const [px, py, pz, tx, tz, name = 'aerial'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1100, height: 700 } }); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto('http://127.0.0.1:8765/'); await p.waitForFunction(() => window.Telleviko?.ready, null, { timeout: 90000 }); await p.evaluate(() => window.Telleviko.ready);
if (process.env.AT) { const [m, h] = process.env.AT.split(','); await p.evaluate(([m, h]) => { const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }; set('month', m); set('hour', h); }, [m, h]); }
await p.evaluate(a => window.Telleviko.aerial(...a), [px, py, pz, tx, tz].map(Number)); if (process.env.FULL) await p.evaluate(() => document.getElementById('wFull').click()); await p.waitForTimeout(2500);
await p.screenshot({ path: `shots/${name}.png` }); await b.close(); console.log(`shots/${name}.png`);
