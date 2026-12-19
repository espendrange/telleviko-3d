// What is under screen points, seen from a view: node tools/pick.mjs <view> <pitch> x,y [x,y ...]   (1000 x 640 window)
import { chromium } from 'playwright-core';
const [view, pitch, ...pts] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1000, height: 640 } }); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto('http://127.0.0.1:8765/'); await p.waitForFunction(() => window.Telleviko?.pick, null, { timeout: 60000 }); await p.evaluate(() => window.Telleviko.ready);
await p.evaluate(([v, pt]) => { window.Telleviko.goTo(v); window.Telleviko.look(+pt); }, [view, pitch]); await p.waitForTimeout(1500);
for (const s of pts) { const [x, y] = s.split(',').map(Number); console.log(s, JSON.stringify(await p.evaluate(([x, y]) => window.Telleviko.pick(x, y), [x, y]))); }
await p.screenshot({ path: 'shots/pick.png' }); await b.close();
