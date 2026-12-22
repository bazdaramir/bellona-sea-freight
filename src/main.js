import C from './content.fa.json';
import { wire } from './ui/forms.js';
import { drawMap } from './ui/map.js';

const root = document.documentElement, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];

function flat() { // reduced motion, no WebGL, or a failed start: a plain, complete document
  root.className = 'flat js'; wire(C);
  const go = (i) => $$('.ch')[i].scrollIntoView();
  $$('[data-goto]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); $('#map').close(); go(+b.dataset.goto); }));
  $('#start').addEventListener('click', () => go(0));
  $('#menu-btn').addEventListener('click', () => { $('#map').showModal(); const i = $$('.ch').findIndex((s) => s.getBoundingClientRect().bottom > innerHeight * .4); drawMap(Math.max(0, i)); });
  const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('seen')), { threshold: .08 }); $$('.ch-in').forEach((e) => io.observe(e));
}
if (root.classList.contains('live')) import('./live.js').then((m) => m.start(C)).catch((e) => { console.warn('Falling back to still version:', e); document.querySelector('#loader')?.remove(); flat(); });
else flat();
