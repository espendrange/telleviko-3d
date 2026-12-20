// Pictures of the model for checking it: serves the folder, opens it in headless Edge on the GPU, and saves shots.
//   node tools/shot.mjs                      overview, plan and every named view, June 19:00
//   node tools/shot.mjs terrace balcony      only these (view ids, or 'overview', 'plan', 'site', 'full')
//   node tools/shot.mjs --month 11 --hour 13 terrace
// Prints the console errors the page logged, and the path of each picture (shots/<name>.jpg).
import { chromium } from 'playwright-core';
import http from 'http';
import fs from 'fs';
import path from 'path';

const root = path.resolve(new URL('..', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const args = process.argv.slice(2), opt = { month: 5, hour: 19 }, want = [];
for (let i = 0; i < args.length; i++) { if (args[i].startsWith('--')) opt[args[i].slice(2)] = +args[++i]; else want.push(args[i]); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0].split('#')[0]) === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const url = `http://127.0.0.1:${server.address().port}/`;
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1400, height: 860 } }), errors = [];
p.on('response', r => { if (r.status() >= 400) errors.push('http ' + r.status() + ' ' + r.url()); }); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errors.push('pageerror: ' + e.message));
await p.goto(url); await p.waitForFunction(() => window.Telleviko, null, { timeout: 60000 }); await p.evaluate(() => window.Telleviko.ready);
await p.evaluate(({ month, hour }) => window.Telleviko.setTime(month, hour), opt);
fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
const VIEW_IDS = (await import('../plans/h2-402.js')).VIEWS.map(v => v.id);
const shots = want.length ? want : ['overview', 'plan', ...VIEW_IDS];
for (const s of shots) {
  if (s === 'overview') await p.evaluate(() => { window.Telleviko.walls(false); window.Telleviko.overview(26, 24, -12); });
  else if (s === 'full') await p.evaluate(() => { window.Telleviko.overview(34, 18, -22); window.Telleviko.walls(true); });
  else if (s === 'site') await p.evaluate(() => { window.Telleviko.walls(true); window.Telleviko.overview(60, 70, -140); });
  else if (s === 'plan') await p.evaluate(() => { window.Telleviko.walls(false); window.Telleviko.setMode('plan'); });
  else { const id = s; await p.evaluate(id => window.Telleviko.goTo(id), id); }
  await p.waitForTimeout(1500);
  const name = s, f = path.join(root, 'shots', name + '.jpg');
  await p.screenshot({ path: f, type: 'jpeg', quality: 85 }); console.log('shots/' + name + '.jpg');
}
if (errors.length) console.log('page said:\n  ' + [...new Set(errors)].slice(0, 20).join('\n  '));
await b.close(); server.close();
