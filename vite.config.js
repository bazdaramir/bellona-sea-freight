import { defineConfig } from 'vite';
import fs from 'node:fs';
import { page } from './src/chapters/template.js';
import { BRAND } from './src/config.js';

const prerender = () => ({
  name: 'prerender-fa',
  transformIndexHtml: { order: 'pre', handler(html) {
    const C = JSON.parse(fs.readFileSync('src/content.fa.json', 'utf8'));
    return html.replaceAll('<!--title-->', C.meta.title).replaceAll('<!--desc-->', C.meta.description).replace('<!--og-->', (process.env.SITE_URL || '') + '/og.jpg').replace('<!--app-->', () => page(C, BRAND));
  } },
  handleHotUpdate({ file, server }) { if (file.endsWith('content.fa.json') || file.endsWith('template.js')) server.ws.send({ type: 'full-reload' }); },
});
export default defineConfig({ base: process.env.BASE_PATH || '/', plugins: [prerender()], build: { target: 'es2022', chunkSizeWarningLimit: 900 } });
