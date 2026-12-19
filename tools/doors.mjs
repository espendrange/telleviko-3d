// Walks through every door and sliding door both ways and says which ones let you through.
//   node tools/doors.mjs [url]     (default: the local server, node tools/serve.mjs)
import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto(process.argv[2] || 'http://127.0.0.1:8765/'); await p.waitForFunction(() => window.Telleviko?.walk, null, { timeout: 60000 });
const res = await p.evaluate(() => { const T = window.Telleviko, out = [];
  for (const o of T.openings) { const q = o.kind === 'slide' ? .75 : .5, mx = o.a[0] + (o.b[0] - o.a[0]) * q, mz = o.a[1] + (o.b[1] - o.a[1]) * q, dx = o.b[0] - o.a[0], dz = o.b[1] - o.a[1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L, k = o.t / 2 + .6;
    const A = [mx + nx * k, mz + nz * k], B = [mx - nx * k, mz - nz * k], ra = T.roomAt(...A), rb = T.roomAt(...B);
    const f = T.walk(...A, ...B), g = T.walk(...B, ...A);
    out.push(`${f[2] === rb && g[2] === ra ? 'ok   ' : 'STUCK'} ${o.id}: ${ra} <-> ${rb}  (ended in ${f[2]} / ${g[2]})`); }
  return out; });
console.log(res.join('\n')); await b.close();
