// node tools/bake-earth.mjs <folder>  — turns the public-domain source maps into the small textures of the globe.
// The folder is `example/` of the npm package three-globe 2.45.7 (NASA Blue Marble, relief, night lights; Natural Earth III clouds).
import { chromium } from 'playwright-core'; import fs from 'fs'; import path from 'path';
const dir = process.argv[2], src = (f) => `data:image/${f.endsWith('png') ? 'png' : 'jpeg'};base64,` + fs.readFileSync(path.join(dir, f)).toString('base64');
const b = await chromium.launch({ channel: 'chrome' }); const p = await b.newPage();
const bake = async (out, file, W, H, mode, q) => {
  const url = await p.evaluate(async ([s, W, H, mode, q]) => {
    const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, W, H);
    if (mode === 'lights') { const d = x.getImageData(0, 0, W, H), a = d.data; for (let k = 0; k < a.length; k += 4) { const v = Math.max(0, a[k] - a[k + 2] * .62 - 10) * 2.1; a[k] = a[k + 1] = a[k + 2] = Math.min(255, v); } x.putImageData(d, 0, 0); }
    return c.toDataURL('image/webp', q);
  }, [src(file), W, H, mode, q]);
  const o = `src/assets/earth-${out}.webp`; fs.writeFileSync(o, Buffer.from(url.split(',')[1], 'base64')); console.log(o, fs.statSync(o).size);
};
await bake('color', 'img/earth-blue-marble.jpg', 2048, 1024, '', .72);
await bake('relief', 'img/earth-topology.png', 2048, 1024, '', .8);
await bake('lights', 'img/earth-night.jpg', 2048, 1024, 'lights', .6);
await bake('clouds', 'clouds/clouds.png', 3072, 1536, '', .6);
await b.close();
