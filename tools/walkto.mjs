// Stands at a named view, holds W for a while, prints where you end up: node tools/walkto.mjs <view> [seconds] [yaw]
import { chromium } from 'playwright-core';
const [view, secs = 3, yaw] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1200, height: 760 } }); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto('http://127.0.0.1:8765/'); await p.waitForFunction(() => window.Telleviko?.walk, null, { timeout: 60000 }); await p.evaluate(() => window.Telleviko.ready);
await p.evaluate(([v, y]) => window.Telleviko.goTo(v, y), [view, yaw === undefined ? undefined : +yaw]);
console.log('start', await p.evaluate(() => window.Telleviko.where()));
await p.keyboard.down('w'); await p.waitForTimeout(secs * 1000); await p.keyboard.up('w');
console.log('end  ', await p.evaluate(() => window.Telleviko.where()));
await p.screenshot({ path: `shots/walk-${view}.jpg`, type: 'jpeg', quality: 80 }); await b.close();
