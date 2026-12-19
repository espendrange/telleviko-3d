// Holds W from a view and saves a frame every 120 ms (shots/burst-N.png), and the mean brightness of each: node tools/burst.mjs <view> [n] [pitch]
import { chromium } from 'playwright-core';
import fs from 'fs';
const [view = 'living', n = 8, pitch] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto('http://127.0.0.1:8765/'); await p.waitForFunction(() => window.Telleviko?.light, null, { timeout: 60000 }); await p.evaluate(() => window.Telleviko.ready);
await p.evaluate(([v, pt]) => { window.Telleviko.goTo(v); if (pt !== undefined) window.Telleviko.look(+pt); }, [view, pitch]); await p.waitForTimeout(1200);
await p.keyboard.down('w');
for (let i = 0; i < n; i++) { await p.screenshot({ path: `shots/burst-${i}.png` }); await p.waitForTimeout(120); }
await p.keyboard.up('w'); await b.close(); console.log('shots/burst-0..' + (n - 1) + '.png');
