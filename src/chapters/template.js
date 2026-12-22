// Pure functions: content JSON → HTML. Runs at build time (vite.config.js), so all copy ships as real HTML.
export const fa = (n, pad = 0) => String(n).padStart(pad, '0').replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const pill = (t, attrs = '', tag = 'button') => `<${tag} class="pill" ${attrs}><span>${t}</span><i class="dot" aria-hidden="true"></i></${tag}>`;

const extra = {
  'why-sea': (c) => `<ul class="side facts">${c.facts.map((f) => `<li><strong>${f.t}</strong></li>`).join('')}</ul>`,
  steps: (c) => `<ol class="steps">${c.steps.map((s, i) => `<li><b>${fa(i + 1)}</b><h3>${s.t}</h3><p>${s.d}</p></li>`).join('')}</ol>`,
  tips: (c) => `<ul class="tips">${c.tips.map((t, i) => `<li><button type="button" data-tip="${i}" aria-haspopup="dialog"><b>${fa(i + 1)}</b><span>${t.t}</span></button><p class="tip-text">${t.d}</p></li>`).join('')}</ul>`,
  compare: (c) => `<div class="side cmp"><table><caption class="sr">${c.title}</caption><thead><tr>${c.cols.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${c.rows.map((r) => `<tr><th scope="row">${r.m}</th>${r.v.map(([w, n], i) => `<td data-h="${c.cols[i + 1]}"><span>${w}</span><i class="bar" aria-hidden="true" style="--n:${n}"></i></td>`).join('')}<td class="for">${r.f}</td></tr>`).join('')}</tbody></table></div>`,
  faq: (c) => `<div class="side acc">${c.faq.map((f, i) => `<div class="qa"><h3><button type="button" id="q${i}" aria-expanded="${i === 0}" aria-controls="a${i}"><span>${f.q}</span><i aria-hidden="true"></i></button></h3><div class="ans" id="a${i}" role="region" aria-labelledby="q${i}"><div><p>${f.a}</p></div></div></div>`).join('')}</div>`,
  quote: (c) => {
    const f = c.form, fld = (n, extraA = '') => `<div class="f"><label for="f-${n}">${f[n]}</label><input id="f-${n}" name="${n}" placeholder="${f[n + 'Ph']}" required autocomplete="off" aria-describedby="e-${n}" ${extraA}><small id="e-${n}" class="err"></small></div>`;
    return `<div class="side crate" data-state="closed"><div class="crate-in"><form id="quote-form" novalidate>${['from', 'to', 'kind', 'size', 'name', 'contact'].map((n) => fld(n)).join('')}${pill(f.submit, 'type="submit"')}</form></div></div>
      <div class="side done" role="status" aria-live="polite"></div>`;
  },
};
const inner = {
  container: (c) => `<div class="types" role="radiogroup" aria-label="${c.label}">${c.types.map((t, i) => `<button type="button" role="radio" aria-checked="${i === 1}" tabindex="${i === 1 ? 0 : -1}" data-type="${t.id}">${t.name}</button>`).join('')}</div>
    <dl class="spec" aria-live="polite"><div><dt>${c.volume}</dt><dd id="spec-v"><b>${c.types[1].volume}</b> ${c.unit}</dd></div><div><dt>${c.cargo}</dt><dd id="spec-c">${c.types[1].cargo}</dd></div></dl>`,
};

export function page(C, B) {
  const u = C.ui;
  return `
<a class="skip" href="#quote">${u.skip}</a>
<div id="loader" role="status"><svg viewBox="0 0 600 160" aria-hidden="true"><defs><mask id="lm"><path id="lpath" d="M570 118C470 20 390 30 318 84S150 150 30 46" pathLength="100" stroke="#fff" stroke-width="12" fill="none"/></mask></defs><path d="M570 118C470 20 390 30 318 84S150 150 30 46" class="lr" mask="url(#lm)"/><circle cx="570" cy="118" r="5"/><circle cx="30" cy="46" r="5" class="end"/><path id="lship" d="M-11 0C-7-4-2-4 9-4V4C-2 4-7 4-11 0Z"/></svg><p><b id="lp">۰</b><span>٪</span></p><small>${u.loading}</small></div>
<canvas id="sea" aria-hidden="true"></canvas>
<div id="shade" aria-hidden="true"></div>
<header id="bar">
  <button type="button" id="sound" aria-pressed="false"><i aria-hidden="true"><b></b><b></b><b></b><b></b></i><span>${u.soundOff}</span></button>
  <a id="logo" href="#top" aria-label="${B.title}"><b>${B.fa}</b><small lang="en" dir="ltr">${B.en}</small></a>
  <button type="button" id="menu-btn" aria-haspopup="dialog" aria-expanded="false"><span>${u.chapters}</span><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 9h10M7 12h10M7 15h10"/></svg></i></button>
  <div id="progress" aria-hidden="true"><i></i><svg viewBox="-12 -5 24 10"><path d="M-11 0C-7-4-2-4 10-4V4C-2 4-7 4-11 0Z"/></svg></div>
</header>
<main id="top">
  <section id="intro" aria-labelledby="h1"><img class="still" src="/stills/0.webp" alt="" loading="lazy">
    <div class="intro-in"><p class="kicker"><i class="sq" aria-hidden="true"></i>${C.intro.label}</p><h1 id="h1"><span>${C.intro.line1}</span> <span>${C.intro.line2}</span></h1>${C.intro.text ? `<p class="lead">${C.intro.text}</p>` : ''}${pill(C.intro.button, 'type="button" id="start"')}</div>
  </section>
  <div id="track" aria-hidden="true"></div>
  <div id="chapters">${C.chapters.map((c, i) => `
  <section class="ch ch-${i + 1}" id="${c.id}" data-i="${i}" aria-labelledby="t${i}"><img class="still" src="/stills/${i + 1}.webp" alt="" loading="lazy">
    <div class="ch-in"><div class="main"><div class="head"><p class="num"><i class="sq" aria-hidden="true"></i>${u.chapter} ${fa(i + 1, 2)}</p><p class="label">${c.label}</p></div><h2 id="t${i}">${c.title}</h2>${c.text ? `<p class="text">${c.text}</p>` : ''}${inner[c.id]?.(c) || ''}${c.button ? pill(c.button, 'href="#quote" data-goto="7"', 'a') : ''}</div>${extra[c.id]?.(c) || ''}</div>
  </section>`).join('')}
  </div>
</main>
<footer id="foot"><p>${u.footer}</p></footer>
<div id="coords" aria-hidden="true"><span dir="ltr" id="ll"></span><em>${u.demo}</em></div>
<p id="hint" aria-hidden="true"><span>${u.scroll}</span></p>
<a id="quick" class="pill sm" href="#quote" data-goto="7"><span>${u.quote}</span><i class="dot" aria-hidden="true"></i></a>
<dialog id="map" aria-label="${u.mapTitle}"><div class="map-in"><svg id="chart" aria-hidden="true"></svg><div class="map-head"><h2>${u.mapTitle}</h2></div><button type="button" class="x" data-close aria-label="${u.close}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
  <ol>${C.chapters.map((c, i) => `<li><button type="button" data-goto="${i}"><i aria-hidden="true"></i><small>${u.chapter} ${fa(i + 1, 2)}</small><span>${c.port}</span></button></li>`).join('')}</ol></div></dialog>
<dialog id="panel" aria-labelledby="panel-t"><button type="button" class="x" data-close aria-label="${u.close}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button><p class="num"><i class="sq" aria-hidden="true"></i><span id="panel-n"></span></p><h2 id="panel-t"></h2><p id="panel-d"></p></dialog>`;
}
