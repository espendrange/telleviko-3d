// Pinch in Walk mode at phone size, against real touches: shots/pinch-<place>-{0,back,close}.png and pass/fail lines.
// node tools/pinch.mjs   (the page served at URL, default http://127.0.0.1:8765/)
import { chromium } from 'playwright-core';
import fs from 'fs';
fs.mkdirSync('shots', { recursive: true });
const land = process.argv[2] === 'landscape', vp = land ? { width: 844, height: 390 } : { width: 390, height: 844 }, tag = land ? 'land-' : '';
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await ctx.newPage(); let bad = 0; p.on('pageerror', e => { bad++; console.log('pageerror', e.message); });
await p.goto(process.env.URL || 'http://127.0.0.1:8765/'); await p.waitForFunction(() => window.Telleviko?.ready, null, { timeout: 90000 }); await p.evaluate(() => window.Telleviko.ready); await p.waitForTimeout(1500);
const cdp = await ctx.newCDPSession(p), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
const cx = vp.width / 2, cy = vp.height / 2, two = d => [{ x: cx - d / 2, y: cy, id: 1 }, { x: cx + d / 2, y: cy, id: 2 }];
async function pinch(from, to) { await T('touchStart', two(from).slice(0, 1)); await T('touchStart', two(from)); for (let i = 1; i <= 8; i++) { await T('touchMove', two(from + (to - from) * i / 8)); await p.waitForTimeout(25); }
  await T('touchEnd', two(to).slice(1)); await T('touchEnd', []); await p.waitForTimeout(1500); }
const back = () => p.evaluate(() => window.Telleviko.back()), where = () => p.evaluate(() => window.Telleviko.where());
const ok = (name, yes, more = '') => { if (!yes) bad++; console.log(yes ? 'ok  ' : 'FAIL', name, more); };
const shot = n => p.screenshot({ path: `shots/pinch-${tag}${n}.png` });
const PLACES = { cabinets: { x: 10.75, z: 7.0, yaw: Math.PI / 2, pitch: -.15 }, tall: { x: 11.4, z: 5.95, yaw: 0, pitch: -.1 }, bathroom: { x: 5.2, z: 8.2, yaw: 0, pitch: -.3 }, ensuite: 'ensuite', bedroom: 'bedroom', living: 'living', terrace: 'terrace' };
for (const [name, v] of Object.entries(PLACES)) {
  await p.evaluate(v => window.Telleviko.goTo(v), v); let at = ''; do { at = '' + await where(); await p.waitForTimeout(900); } while (at !== '' + await where());   // a view close to a wall is pushed clear of it first
  await shot(name + '-0');
  const w0 = await where(), f0 = (await back()).fov; await pinch(300, 110); const s = await back(), w1 = await where(); await shot(name + '-back');
  ok(name + ': pinch in pulls back', s.z === -1 && s.fov > f0 && Math.abs(Math.hypot(...s.off) - s.limit) < .01, JSON.stringify(s));
  ok(name + ': you neither turned nor walked', '' + w0 === '' + w1, w0 + ' > ' + w1);
}
await p.evaluate(v => window.Telleviko.goTo(v), PLACES.cabinets); await p.waitForTimeout(600); await pinch(300, 110); const a = await back(), wa = await where();
await T('touchStart', [{ x: cx, y: cy, id: 3 }]); for (let i = 1; i <= 6; i++) { await T('touchMove', [{ x: cx + i * 15, y: cy, id: 3 }]); await p.waitForTimeout(30); } await T('touchEnd', []); await p.waitForTimeout(500);
const c = await back(); ok('looking round while back turns on the spot', '' + c.eye === '' + a.eye && (await where())[3] !== wa[3], c.eye);
await pinch(110, 300); const d = await back(); ok('spreading comes home', d.z === 0 && !d.off[0] && !d.off[1], JSON.stringify(d));
await pinch(110, 300); const e = await back(); await shot('close'); ok('spreading on looks closer', e.z === 1 && e.fov < 45 && !e.off[0], JSON.stringify(e));
await p.evaluate(v => window.Telleviko.goTo(v), PLACES.living); await p.waitForTimeout(600); await pinch(300, 110); const g = await where();
await T('touchStart', [{ x: cx, y: vp.height * .75, id: 4 }]); await p.waitForTimeout(60); await T('touchEnd', []); await p.waitForTimeout(4000);
const h = await back(), i = await where(); ok(land ? 'a tap where you stand gives your own eyes back' : 'a tap walks on, with your own eyes again', h.z === 0 && !h.off[0] && !h.off[1] && (land || g[0] !== i[0] || g[1] !== i[1]), g + ' > ' + i + ' ' + JSON.stringify(h));
await b.close(); console.log(bad ? bad + ' failed' : 'all passed'); process.exit(bad ? 1 : 0);
