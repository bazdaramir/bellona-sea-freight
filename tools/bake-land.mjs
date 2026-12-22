// Rasterises Natural Earth land (public domain) into src/assets/land.webp: R = land, G = soft distance to coast.
import { chromium } from 'playwright-core'; import fs from 'fs'; import { feature } from 'topojson-client';
const topo = JSON.parse(fs.readFileSync('node_modules/world-atlas/land-50m.json')); const geo = feature(topo, topo.objects.land);
const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage();
const url = await p.evaluate((g) => {
  const W = 2048, H = 1024, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const a = mk(), x = a.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff';
  const polys = g.features ? g.features.flatMap((f) => f.geometry.coordinates) : g.geometry.coordinates;
  x.beginPath(); for (const poly of polys) for (const r of poly) { r.forEach(([lo, la], i) => x[i ? 'lineTo' : 'moveTo']((lo + 180) / 360 * W, (90 - la) / 180 * H)); x.closePath(); } x.fill('evenodd');
  const bl = mk(), y = bl.getContext('2d'); y.filter = 'blur(9px)'; y.drawImage(a, 0, 0);
  const A = x.getImageData(0, 0, W, H), B = y.getImageData(0, 0, W, H); for (let i = 0; i < A.data.length; i += 4) { A.data[i + 1] = B.data[i]; A.data[i + 2] = 0; } x.putImageData(A, 0, 0);
  return a.toDataURL('image/webp', .82);
}, geo);
fs.mkdirSync('src/assets', { recursive: true }); fs.writeFileSync('src/assets/land.webp', Buffer.from(url.split(',')[1], 'base64')); console.log(fs.statSync('src/assets/land.webp').size); await b.close();
