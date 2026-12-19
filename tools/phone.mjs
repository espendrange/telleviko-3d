// The page as an iPhone sees it (390 x 844, touch): shots/phone-*.png; holding the walk button must move you, a drag must turn you.
// node tools/phone.mjs [landscape]
import { chromium } from 'playwright-core';
const land = process.argv[2] === 'landscape', vp = land ? { width: 844, height: 390 } : { width: 390, height: 844 };
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await ctx.newPage(); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto(process.env.URL || 'http://127.0.0.1:8765/'); await p.waitForFunction(() => window.Telleviko?.ready, null, { timeout: 90000 }); await p.evaluate(() => window.Telleviko.ready);
console.log('coarse', await p.evaluate(() => matchMedia('(pointer:coarse)').matches));
await p.waitForTimeout(1500); const tag = land ? 'land-' : ''; await p.screenshot({ path: `shots/phone-${tag}overview.png` });
await p.tap('#mWalk'); await p.waitForTimeout(800);
const cdp = await ctx.newCDPSession(p), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
const before = await p.evaluate(() => window.Telleviko.where());
const bb = await p.locator('#walkBtn').boundingBox(), x0 = bb.x + bb.width / 2, y0 = bb.y + bb.height / 2;
await T('touchStart', [{ x: x0, y: y0, id: 1 }]); await p.waitForTimeout(1500); await p.screenshot({ path: `shots/phone-${tag}walk.png` }); await T('touchEnd', []);
await p.waitForTimeout(300);
const after = await p.evaluate(() => window.Telleviko.where());
// look: drag the right thumb to the left
const yaw0 = await p.evaluate(() => window.Telleviko.where());
await T('touchStart', [{ x: vp.width * .8, y: vp.height * .5, id: 2 }]); for (let i = 1; i <= 5; i++) { await T('touchMove', [{ x: vp.width * .8 - i * 20, y: vp.height * .5, id: 2 }]); await p.waitForTimeout(30); } await T('touchEnd', []);
await p.waitForTimeout(400); await p.screenshot({ path: `shots/phone-${tag}look.png` });
console.log('walked from', JSON.stringify(before), 'to', JSON.stringify(after), ...await p.evaluate(([a, y]) => { const w = window.Telleviko.where(); return ['turned', y[3] !== w[3], 'stood still after release', a[0] === w[0] && a[1] === w[1]]; }, [after, yaw0]));
await b.close();
