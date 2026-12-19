// The home-screen icon: the flat from above, 512 x 512, no panels: node tools/icon.mjs
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 512, height: 512 } });
await p.goto('http://127.0.0.1:8765/'); await p.waitForFunction(() => window.Telleviko?.ready, null, { timeout: 90000 }); await p.evaluate(() => window.Telleviko.ready);
await p.addStyleTag({ content: '.panel, #labels, #credit { display: none !important; }' });
await p.evaluate(() => { const T = window.Telleviko, [x, z] = [10, 12]; T.setTime?.(5, 17); T.overview(x + 10, 21, z - 19, x, z); });
await p.waitForTimeout(2500); await p.screenshot({ path: 'icon.png' }); await b.close(); console.log('icon.png');
