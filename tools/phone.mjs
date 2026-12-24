// The page as an iPhone sees it (390 x 844, touch): shots/phone-*.png; a tap on the floor ahead must walk you there, a drag must turn you, and there is no walk button.
// node tools/phone.mjs [landscape]
import { chromium } from 'playwright-core';
const land = process.argv[2] === 'landscape', vp = land ? { width: 844, height: 390 } : { width: 390, height: 844 };
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const p = await ctx.newPage(); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto(process.env.URL || 'http://127.0.0.1:8765/'); await p.waitForFunction(() => window.Telleviko?.ready, null, { timeout: 90000 }); await p.evaluate(() => window.Telleviko.ready);
console.log('coarse', await p.evaluate(() => matchMedia('(pointer:coarse)').matches));
await p.waitForTimeout(1500); const tag = land ? 'land-' : ''; await p.screenshot({ path: `shots/phone-${tag}overview.png` });
await p.tap('#gear'); await p.tap('#mWalk'); await p.tap('#gear'); await p.waitForTimeout(800);
const cdp = await ctx.newCDPSession(p), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
const before = await p.evaluate(() => window.Telleviko.where());
console.log('walk button', await p.locator('#walkBtn').count() ? 'STILL THERE' : 'gone');
await T('touchStart', [{ x: vp.width * .5, y: vp.height * .75, id: 1 }]); await p.waitForTimeout(60); await T('touchEnd', []);
await p.waitForTimeout(1200); await p.screenshot({ path: `shots/phone-${tag}walk.png` }); await p.waitForTimeout(4000);
const after = await p.evaluate(() => window.Telleviko.where());
// look: drag the right thumb to the left
const yaw0 = await p.evaluate(() => window.Telleviko.where());
await T('touchStart', [{ x: vp.width * .8, y: vp.height * .5, id: 2 }]); for (let i = 1; i <= 5; i++) { await T('touchMove', [{ x: vp.width * .8 - i * 20, y: vp.height * .5, id: 2 }]); await p.waitForTimeout(30); } await T('touchEnd', []);
await p.waitForTimeout(400); await p.screenshot({ path: `shots/phone-${tag}look.png` });
console.log('walked from', JSON.stringify(before), 'to', JSON.stringify(after), ...await p.evaluate(([a, y]) => { const w = window.Telleviko.where(); return ['turned', y[3] !== w[3], 'stopped there', a[0] === w[0] && a[1] === w[1]]; }, [after, yaw0]));
await b.close();
