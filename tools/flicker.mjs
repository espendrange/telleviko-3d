// Holds W from a view and logs where you are and the light state every 100 ms: node tools/flicker.mjs <view> [seconds]
import { chromium } from 'playwright-core';
const [view = 'hall', secs = 6] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1200, height: 760 } }); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto('http://127.0.0.1:8765/'); await p.waitForFunction(() => window.Telleviko?.light, null, { timeout: 60000 }); await p.evaluate(() => window.Telleviko.ready);
await p.evaluate(v => window.Telleviko.goTo(v), view); await p.waitForTimeout(800);
await p.keyboard.down('w'); for (let i = 0; i < secs * 10; i++) { const r = await p.evaluate(() => [window.Telleviko.where(), window.Telleviko.light()]); console.log(JSON.stringify(r)); await p.waitForTimeout(100); } await p.keyboard.up('w');
await b.close();
