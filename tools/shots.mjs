// npm run shots -- [desktop|phone|all] [chapters e.g. 1,3,8] [outDir]   (dev server must run on :5173, or set URL=)
import { chromium } from 'playwright-core'; import fs from 'fs';
const [mode = 'all', list = '1,2,3,4,5,6,7,8', out = 'screenshots'] = process.argv.slice(2); const U = process.env.URL || 'http://localhost:5173/'; fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const V = { desktop: { width: 1440, height: 900 }, phone: { width: 390, height: 844 } };
const jobs = Object.keys(V).filter((m) => mode === 'all' || m === mode).flatMap((m) => list.split(',').map((c) => [m, c]));
const run = async () => { for (let j; (j = jobs.shift());) { const [m, c] = j, [ch, k] = c.split('@'); const p = await b.newPage({ viewport: V[m], deviceScaleFactor: m === 'phone' ? 2 : 1, hasTouch: m === 'phone', isMobile: m === 'phone' });
  p.on('console', (e) => ['error', 'warning'].includes(e.type()) && console.log(m, c, e.text().slice(0, 600))); let dead = 0; p.on('pageerror', (e) => { dead = 1; console.log(m, c, e.stack.slice(0, 600)); });
  await p.goto(`${U}?q=2${ch === '0' ? '' : `&ch=${ch}${k ? `&k=${k}` : ''}`}`); for (let i = 0; i < 80 && !dead; i++) { if (await p.evaluate(() => document.documentElement.dataset.ready)) break; await p.waitForTimeout(200); } if (dead) { await p.close(); continue; } await p.waitForTimeout(ch === '8' ? 10500 : ch === '0' ? 4500 : 7500); await p.screenshot({ path: `${out}/${m}-${ch.padStart(2, '0')}.png` }); await p.close(); } };
await Promise.all([run(), run(), run(), run()]); await b.close();
