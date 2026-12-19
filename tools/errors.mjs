// Loads the page and prints its errors and how far it got: node tools/errors.mjs
import { chromium } from 'playwright-core';
console.log('launch'); const b = await chromium.launch({ channel: 'msedge', headless: true, timeout: 30000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); p.on('pageerror', e => console.log('pageerror', e.message)); p.on('console', m => m.type() === 'error' && console.log('console', m.text()));
console.log('goto'); await p.goto('http://127.0.0.1:8765/', { timeout: 30000, waitUntil: 'commit' }); console.log('loaded');
await p.waitForTimeout(12000); console.log('ready:', await Promise.race([p.evaluate(() => !!window.Telleviko), new Promise(r => setTimeout(() => r('frozen'), 5000))])); await b.close();
