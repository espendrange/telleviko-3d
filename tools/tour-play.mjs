// Plays the whole tour as a desktop (or `phone`) and reports frame times and freezes: node tools/tour-play.mjs [phone]
import { chromium } from 'playwright-core';
const mob = process.argv[2] === 'phone';
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await b.newContext(mob ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 720 } });
const p = await ctx.newPage(); p.on('pageerror', e => console.log('pageerror', e.message));
await p.goto('http://127.0.0.1:8765/'); await p.waitForFunction(() => window.Telleviko?.ready, null, { timeout: 120000 }); await p.evaluate(() => window.Telleviko.ready); await p.waitForTimeout(1500);
const tag = mob ? 'ph' : 'dt';
await p.screenshot({ path: `shots/play-${tag}-start.png` });
await p.evaluate(() => { const f = window.__f = []; let l = performance.now(); window.__slow = []; const t0 = l; (function r(n) { f.push(n - l); if (n - l > 60) { const d = window.Telleviko.light(); window.__slow.push(((n - t0) / 1000).toFixed(1) + 's:' + Math.round(n - l) + '[step ' + d.step + ' ao ' + d.ao + ' progs ' + window.Telleviko.progs() + ']'); } l = n; requestAnimationFrame(r); })(l); });
await (mob ? p.tap('#tourBtn') : p.click('#tourBtn'));
await p.waitForTimeout(128000); await p.screenshot({ path: `shots/play-${tag}-end.png` });
console.log(tag, await p.evaluate(() => { const f = window.__f.slice(30).sort((a, b) => a - b), q = k => f[Math.floor(f.length * k)].toFixed(1); return 'slow ' + window.__slow.join(' ') + ` frames ${f.length} median ${q(.5)}ms p95 ${q(.95)}ms p99 ${q(.99)}ms max ${f[f.length - 1].toFixed(0)}ms; body ${document.body.className}`; }));
await b.close();
