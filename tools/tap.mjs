// Tap to walk, as an iPhone (390 x 844): from a view or a spot, tap a screen point and see where you end up.
// DRAG=1 also drags to look around a second into the walk.
// node tools/tap.mjs <view | x,z,yaw> <px> <py> [seconds]   -> shots/tap-before.png, shots/tap-after.png
import { chromium } from 'playwright-core';
const [from, px, py, secs = 6] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await ctx.newPage(); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto(process.env.URL || 'http://127.0.0.1:8765/'); await p.waitForFunction(() => window.Telleviko?.ready, null, { timeout: 90000 }); await p.evaluate(() => window.Telleviko.ready);
const v = from.includes(',') ? (([x, z, yaw]) => ({ x, z, yaw, pitch: -.15 }))(from.split(',').map(Number)) : from;
await p.evaluate(v => window.Telleviko.goTo(v), v); await p.waitForTimeout(1200); await p.screenshot({ path: 'shots/tap-before.png' });
const before = await p.evaluate(() => window.Telleviko.where());
const cdp = await ctx.newCDPSession(p);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: +px, y: +py, id: 1 }] }); await p.waitForTimeout(80);
await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
// DRAG=1: a second in, drag sideways to look around, as you would on the way
if (process.env.DRAG) { await p.waitForTimeout(1000); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: 400, id: 2 }] });
  for (let k = 1; k <= 10; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 300 - k * 20, y: 400, id: 2 }] }); await p.waitForTimeout(30); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); console.log('dragged at', (await p.evaluate(() => window.Telleviko.where())).join(' ')); }
const trail = []; for (let i = 0; i < secs * 2; i++) { await p.waitForTimeout(500); trail.push((await p.evaluate(() => window.Telleviko.where())).slice(0, 4).join(' ')); }
await p.screenshot({ path: 'shots/tap-after.png' }); console.log('from', before.join(' '), '·', await p.evaluate(() => window.Telleviko.tapWhy()), '· path', await p.evaluate(() => window.Telleviko.tapPath())); console.log(trail.join(' | ')); await b.close();
