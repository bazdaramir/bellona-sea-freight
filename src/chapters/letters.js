import { gsap } from 'gsap';
// Persian letters are joined. To let single letters rise without breaking the script, every piece keeps
// its joined shape with zero-width joiners. The plain text is restored as soon as the motion ends.
const DUAL = /[بپتثجچحخسشصضطظعغفقکكگلمنهیيئـ]/, RIGHT = /[اآأإؤدذرزژوة]/, MARK = /[\u064B-\u0652\u0670]/, Z = '\u200D';
function units(word) {
  const u = [];
  for (const ch of word) {
    if (MARK.test(ch) && u.length) u[u.length - 1] += ch;
    else if (u.length && u[u.length - 1][0] === 'ل' && /[اآأإ]/.test(ch) && u[u.length - 1].length === 1) u[u.length - 1] += ch; // keep لا whole
    else u.push(ch);
  }
  const fwd = (s) => { const c = s.replace(/[\u064B-\u0652\u0670]/g, ''); return DUAL.test(c[c.length - 1]); }, back = (s) => DUAL.test(s[0]) || RIGHT.test(s[0]);
  return u.map((s, i) => (i && fwd(u[i - 1]) && back(s) ? Z : '') + s + (i < u.length - 1 && fwd(s) && back(u[i + 1]) ? Z : ''));
}
export function rise(el, { delay = 0, stagger = 0.03 } = {}) {
  const text = el.dataset.t ?? (el.dataset.t = el.textContent);
  el._tl?.kill();
  const vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true');
  vis.innerHTML = text.split(' ').map((w) => `<span class="sp-w">${units(w).map((l) => `<span class="sp-l">${l}</span>`).join('')}</span>`).join(' ');
  const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = text;
  el.replaceChildren(sr, vis);
  el._tl = gsap.from(vis.querySelectorAll('.sp-l'), { yPercent: 125, rotate: 4, duration: 1.05, ease: 'power4.out', stagger, delay, onComplete: () => { el.textContent = text; } });
}
