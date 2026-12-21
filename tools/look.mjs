// A picture from any spot: node tools/look.mjs x z yaw [pitch] [name]   -> shots/<name>.png
// AT=month,hour sets the time first (AT=0,23.5: January, half past eleven at night)
import { chromium } from 'playwright-core';
const [x, z, yaw, pitch = 0, name = 'look'] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1100, height: 700 } }); p.on('pageerror', e => console.log('pageerror', e.message));
if (process.env.INIT) await p.addInitScript(process.env.INIT);
// Q=?nobake: the live lighting alone; BAKEK=sky,lamp: the baked light's strengths
await p.goto('http://127.0.0.1:8765/' + (process.env.Q || '')); await p.waitForFunction(() => window.Telleviko?.ready, null, { timeout: 90000 }); await p.evaluate(() => window.Telleviko.ready);
if (process.env.AT) { const [m, h] = process.env.AT.split(','); await p.evaluate(([m, h]) => { const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }; set('month', m); set('hour', h); }, [m, h]); }
if (process.env.BAKEK) await p.evaluate(k => { const [s, l] = k.split(',').map(Number); const [, , c] = k.split(',').map(Number); Object.assign(window.Telleviko.bakeK, { sky: s, lamp: l }, c ? { comp: c } : {}); }, process.env.BAKEK);
if (process.env.STEP) await p.evaluate(i => window.Telleviko.step(i), +process.env.STEP);   // STEP=4: the ladder's step without AO while moving
await p.evaluate(v => window.Telleviko.goTo(v), { x: +x, z: +z, yaw: +yaw, pitch: +pitch }); await p.waitForTimeout(1800);
await p.screenshot({ path: `shots/${name}.png` }); await b.close(); console.log(`shots/${name}.png`);
