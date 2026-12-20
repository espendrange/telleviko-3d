// Tap-to-walk routes without tapping: node tools/walkto.mjs "x,z>x,z" ...   (start > goal; prints the time taken and where you end up)
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 900, height: 600 } }); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto('http://127.0.0.1:8765/'); await p.waitForFunction(() => window.Telleviko?.ready, null, { timeout: 90000 }); await p.evaluate(() => window.Telleviko.ready);
for (const arg of process.argv.slice(2)) {
  const [a, g] = arg.split('>').map(s => s.split(',').map(Number));
  await p.evaluate(a => window.Telleviko.goTo({ x: a[0], z: a[1], yaw: 0, pitch: 0 }), a); await p.waitForTimeout(400);
  const r = await p.evaluate(g => window.Telleviko.walkTo(g[0], g[1]), g); const t0 = Date.now(); let w, last = '';
  for (let i = 0; i < 60; i++) { await p.waitForTimeout(500); w = await p.evaluate(() => window.Telleviko.where()); const s = w.slice(0, 2).join(','); if (s === last) break; last = s; }
  console.log(arg, '·', r.join(' '), '· end', w.slice(0, 3).join(' '), `· ${((Date.now() - t0) / 1000).toFixed(1)}s`, '· off', Math.hypot(w[0] - g[0], w[1] - g[1]).toFixed(2));
}
await b.close();
