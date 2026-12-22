import { fa } from './fa.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

/** Everything that works with and without the 3D sea. hooks lets the live scene react. */
export function wire(C, hooks = {}) {
  // accordion
  const qs = $$('.acc button');
  qs.forEach((b) => b.addEventListener('click', () => { const open = b.getAttribute('aria-expanded') !== 'true'; qs.forEach((o) => o.setAttribute('aria-expanded', String(o === b && open))); }));
  // tips
  const panel = $('#panel'), tips = C.chapters[4].tips; let from;
  $$('[data-tip]').forEach((b) => {
    const i = +b.dataset.tip;
    b.addEventListener('click', () => { $('#panel-n').textContent = `${fa(i + 1)} / ${fa(tips.length)}`; $('#panel-t').textContent = tips[i].t; $('#panel-d').textContent = tips[i].d; from = b; panel.showModal(); hooks.tip?.(i); });
    for (const e of ['pointerenter', 'focus']) b.addEventListener(e, () => hooks.hot?.(i)); for (const e of ['pointerleave', 'blur']) b.addEventListener(e, () => hooks.hot?.(-1));
  });
  for (const d of $$('dialog')) { d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }); d.addEventListener('close', () => { hooks.closed?.(d.id); if (d === panel) from?.focus({ preventScroll: true }); }); }
  // container types (radio group: arrows move)
  const types = $$('[data-type]'), data = C.chapters[2];
  const pick = (b, focus) => {
    types.forEach((o) => { const on = o === b; o.setAttribute('aria-checked', String(on)); o.tabIndex = on ? 0 : -1; }); if (focus) b.focus({ preventScroll: true });
    const t = data.types.find((x) => x.id === b.dataset.type), v = $('#spec-v'); v.classList.toggle('wrap', !t.volume);
    v.replaceChildren(...(t.volume ? [Object.assign(document.createElement('b'), { textContent: t.volume }), ` ${data.unit}`] : [t.volumeText])); $('#spec-c').textContent = t.cargo; hooks.type?.(t.id);
  };
  types.forEach((b, i) => { b.addEventListener('click', () => pick(b)); b.addEventListener('keydown', (e) => { const s = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 }[e.key]; if (s) { e.preventDefault(); e.stopPropagation(); pick(types[(i + s + types.length) % types.length], true); } }); });
  // quote form: validates, sends nothing
  const form = $('#quote-form'), F = C.chapters[7].form, done = $('.done');
  const check = (el) => {
    const v = el.value.trim(); let m = '';
    if (!v) m = F.required; else if (el.name === 'contact') { const d = v.replace(/[۰-۹]/g, (c) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d) && !/^\+?[\d\s()-]{8,18}$/.test(d)) m = F.badContact; }
    el.setAttribute('aria-invalid', String(!!m)); $(`#e-${el.name}`).textContent = m; return !m;
  };
  const inputs = $$('input', form);
  inputs.forEach((i) => i.addEventListener('input', () => { if (i.getAttribute('aria-invalid') === 'true') check(i); }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); const bad = inputs.filter((i) => !check(i)); if (bad.length) return bad[0].focus({ preventScroll: true });
    await hooks.sent?.();
    const p = Object.assign(document.createElement('p'), { textContent: F.done }), b = document.createElement('button'); b.type = 'button'; b.className = 'pill'; b.innerHTML = `<span>${F.again}</span><i class="dot"></i>`;
    b.addEventListener('click', () => { form.reset(); inputs.forEach((i) => i.removeAttribute('aria-invalid')); done.classList.remove('on'); $('.crate').hidden = false; hooks.again?.(); });
    done.replaceChildren(p, b); done.classList.add('on'); if (!hooks.sent) $('.crate').hidden = true;
  });
}
