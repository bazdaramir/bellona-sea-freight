// npm run stills — renders the per-chapter still images and the Open Graph image from the live scene.
import { chromium } from 'playwright-core'; import fs from 'fs';
const U = process.env.URL || 'http://localhost:5173/', K = [0, .4, .6, .5, .5, .45, .5, .5, .9]; fs.mkdirSync('public/stills', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const conv = await b.newPage();
const webp = async (buf, w, q, type = 'image/webp') => Buffer.from((await conv.evaluate(async ([d, w, q, type]) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * i.height / i.width); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL(type, q); }, [buf.toString('base64'), w, q, type])).split(',')[1], 'base64');
const jobs = [0, 1, 2, 3, 4, 5, 6, 7, 8, 'og'];
const run = async () => { for (let j; (j = jobs.shift()) !== undefined;) { const og = j === 'og', i = og ? 1 : j; const p = await b.newPage({ viewport: og ? { width: 1200, height: 630 } : { width: 1600, height: 1000 } });
  await p.goto(`${U}?q=2${i ? `&ch=${i}&k=${K[i]}` : ''}`); await p.waitForSelector('html[data-ready]', { state: 'attached', timeout: 30000 }); await p.waitForTimeout(i ? 6500 : 4000);
  if (!og) await p.addStyleTag({ content: '#bar,#chapters,#coords,#quick,#hint,#foot,.intro-in,#shade{display:none!important}' }); else await p.addStyleTag({ content: '#menu-btn,#sound,#progress,#coords,#quick,#hint,.ch .pill,.ch .num{display:none!important}.ch .main{bottom:56px!important;width:80vw!important}.ch h2{font-size:92px!important}.ch .text{max-width:none!important;font-size:24px!important}' });
  await p.waitForTimeout(150); const s = await p.screenshot(); fs.writeFileSync(og ? 'public/og.jpg' : `public/stills/${j}.webp`, await webp(s, og ? 1200 : 1440, og ? .86 : .68, og ? 'image/jpeg' : 'image/webp')); await p.close(); } };
await Promise.all([run(), run(), run(), run()]); await b.close(); for (const f of fs.readdirSync('public/stills')) console.log(f, fs.statSync('public/stills/' + f).size); console.log('og', fs.statSync('public/og.jpg').size);
