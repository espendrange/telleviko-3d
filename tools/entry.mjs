// The way in: the page opens on the landing at the front door; walking in opens the door. node tools/entry.mjs
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1100, height: 700 } }); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto('http://127.0.0.1:8765/'); await p.waitForFunction(() => window.Telleviko?.ready, null, { timeout: 120000 }); await p.evaluate(() => window.Telleviko.ready);
await p.waitForTimeout(2500); console.log('start', location => 0, await p.evaluate(() => location.hash)); await p.screenshot({ path: 'shots/entry-1.png' });
console.log('walk', await p.evaluate(() => window.Telleviko.walkTo(6.85, 8.2)));
await p.waitForTimeout(9000); await p.screenshot({ path: 'shots/entry-2.png' });
console.log('at', await p.evaluate(() => window.Telleviko.tapPath ? 'ok' : ''), await p.evaluate(() => location.hash));
await b.close();
