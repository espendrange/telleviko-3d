// The page as an iPhone sees it (390 x 844, touch): shots/phone-*.png, and a walk with the thumb stick that must move you.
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
const x0 = vp.width * .2, y0 = vp.height * .75;
await T('touchStart', [{ x: x0, y: y0, id: 1 }]); for (let i = 1; i <= 6; i++) { await T('touchMove', [{ x: x0, y: y0 - i * 9, id: 1 }]); await p.waitForTimeout(30); }
await p.waitForTimeout(1200); await p.screenshot({ path: `shots/phone-${tag}walk.png` }); await T('touchEnd', []);
const after = await p.evaluate(() => window.Telleviko.where());
// look: drag the right thumb to the left
const yaw0 = await p.evaluate(() => window.Telleviko.where());
await T('touchStart', [{ x: vp.width * .8, y: vp.height * .5, id: 2 }]); for (let i = 1; i <= 5; i++) { await T('touchMove', [{ x: vp.width * .8 - i * 20, y: vp.height * .5, id: 2 }]); await p.waitForTimeout(30); } await T('touchEnd', []);
await p.waitForTimeout(400); await p.screenshot({ path: `shots/phone-${tag}look.png` });
console.log('walked from', JSON.stringify(before), 'to', JSON.stringify(after), 'stick hidden after:', await p.evaluate(() => getComputedStyle(document.getElementById('stick')).display));
await b.close();
