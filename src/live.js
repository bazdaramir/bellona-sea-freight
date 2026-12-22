import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { wire } from './ui/forms.js';
import { drawMap } from './ui/map.js';
import { Sound } from './ui/sound.js';
import { fa } from './ui/fa.js';
import { rise } from './chapters/letters.js';
import { TYPES } from './scene/box.js';
import { locate, offset, progressOf, segs, TOTAL_VH, LENGTH } from './voyage.js';

gsap.registerPlugin(ScrollTrigger);
const root = document.documentElement, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const Q = new URLSearchParams(location.search), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sst = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

export async function start(C) {
  history.scrollRestoration = 'manual'; root.classList.add('pre');
  // loader: the number is the share of real start-up work that is finished
  const lp = $('#lp'), path = $('#lpath'), lship = $('#lship'), len = path.getTotalLength(), shown = { v: 0 };
  const paint = () => { lp.textContent = fa(Math.round(shown.v)); path.style.strokeDashoffset = 100 - shown.v; const a = path.getPointAtLength(len * shown.v / 100), b = path.getPointAtLength(Math.min(len, len * shown.v / 100 + 2)); if (a.x !== b.x) lship.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI - 180})`); };
  const load = (v) => new Promise((r) => { gsap.to(shown, { v, duration: .35, ease: 'power1.out', overwrite: true, onUpdate: paint }); setTimeout(r, 30); });
  paint(); await load(8);
  const fonts = Promise.race([Promise.all([document.fonts.load('900 80px "Vazirmatn Variable"', 'دریا'), document.fonts.load('400 14px "DM Mono"')]), new Promise((r) => setTimeout(r, 4000))]);
  const { Stage } = await import('./scene/index.js'); await load(38);
  await fonts; await load(50);
  const S = new Stage($('#sea')); await load(74);
  await Promise.all([S.r.compileAsync(S.scene, S.cam).catch(() => {}), S.globe.tex.image ? 0 : new Promise((r) => { const t = setInterval(() => { if (S.globe.tex.image) { clearInterval(t); r(); } }, 40); setTimeout(r, 5000); })]); await load(92);
  // warm the pipeline so the first dive does not hitch
  S.mode = 'sea'; for (const p of [progressOf(7), progressOf(4), progressOf(2), 0]) { S.update(1 / 60, locate(p)); S.render(); } S.lift = 0; S.lastDist = undefined;
  S.mode = 'globe'; S.update(1 / 60, locate(0)); S.render(); await load(100);

  // scroll → one progress value ------------------------------------------------
  const track = $('#track'), H = () => (track.style.height = TOTAL_VH * innerHeight + innerHeight + 'px'); H();
  let vw = innerWidth, vh = innerHeight, P = 0, sailing = false, started = false;
  const lenis = new Lenis({ lerp: .085, wheelMultiplier: .9, touchMultiplier: 1.25, prevent: (n) => n.closest?.('dialog[open]') || (n.closest?.('.acc') && n.closest('.acc').scrollHeight > n.closest('.acc').clientHeight + 2) });
  lenis.on('scroll', ScrollTrigger.update); ScrollTrigger.config({ ignoreMobileResize: true });
  const st = ScrollTrigger.create({ trigger: track, start: 'top top', end: 'bottom bottom', onUpdate: (s) => { P = s.progress; if (P > .012) root.classList.add('moved'); } });
  lenis.stop(); scrollTo(0, 0);
  const sail = (i, k) => {
    if (!started) return begin(true).then(() => sail(i, k));
    const y = progressOf(i, k ?? [.1, .92, .5, .06, .06, .45, .45, .8][i]) * (st.end - st.start), d = Math.abs(y - lenis.scroll) / (st.end - st.start);
    sailing = true; return new Promise((r) => lenis.scrollTo(y, { duration: clamp(1.3 + d * 3.8, 1.3, 4.6), easing: (t) => (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2), force: true, lock: true, onComplete: () => { sailing = false; r(); } }));
  };

  // the dive -------------------------------------------------------------------
  let beginning; S.veilK = 0; S.arrive = 0;
  function begin(fast) {
    if (beginning) return beginning; const T = fast ? .75 : 1, v = { k: 0 };
    return (beginning = new Promise((res) => {
      gsap.timeline({ onComplete: () => { $('#intro').classList.add('gone'); } })
        .to('.intro-in', { opacity: 0, scale: 1.18, duration: .55 * T, ease: 'power2.in' }, 0)
        .to(S, { dive: 1, duration: 1.35 * T, ease: 'power2.in' }, 0)
        .to(v, { k: 1, duration: 1.75 * T, ease: 'none', onUpdate: () => { S.veilK = v.k; } }, .55 * T)
        .call(() => { S.mode = 'sea'; S.lastDist = undefined; S.wake.reset = true; gsap.to(S, { arrive: 1, duration: 2.35 * T, ease: 'power1.inOut' }); }, null, 1.42 * T)
        .call(() => (fast ? null : opening()), null, 3.35 * T).call(() => { if (fast) go(); }, null, 3.0 * T);
      const go = () => { if (started) return; started = true; root.classList.remove('pre'); lenis.start(); res(); };
      skipTo = go;
    }));
  }
  // one closed container is thrown up at us and past us, then the voyage continues
  let skipTo, beatTl;
  function opening() {
    const b = S.beat, s = S.box.s; b.on = true; s.door = 0;
    beatTl = gsap.timeline({ onComplete: () => { b.on = false; b.cam = b.lift = b.turn = b.pass = 0; s.door = 0; beatTl = null; skipTo(); } })
      .to(b, { cam: 1, duration: 1.35, ease: 'power2.inOut' }, 0)
      .to(b, { lift: 1, duration: 1.75, ease: 'power3.out' }, 1.05).to(b, { turn: 1, duration: .95, ease: 'power1.inOut' }, 1.05)
      .to(b, { cam: 0, duration: 1.3, ease: 'power2.inOut' }, 2.35)
      .to(b, { pass: 1, duration: 1.05, ease: 'power2.in' }, 2.95);
  }
  const hurry = () => { if (beatTl && beatTl.time() > .3) beatTl.timeScale(3.5); };
  for (const t of ['wheel', 'pointerdown', 'keydown']) addEventListener(t, hurry, { passive: true });
  $('#start').addEventListener('click', () => begin());
  let ty; const kick = (e) => { if (beginning || root.classList.contains('loading') || $('dialog[open]')) return; if (e.type === 'touchstart') { ty = e.touches[0].clientY; return; } if (e.type === 'touchmove' && Math.abs(e.touches[0].clientY - ty) < 24) return; if (e.type === 'keydown' && !['ArrowDown', 'PageDown', 'End'].includes(e.key)) return; if (e.type === 'wheel' && e.deltaY <= 0) return; begin(); };
  for (const t of ['wheel', 'touchstart', 'touchmove', 'keydown']) addEventListener(t, kick, { passive: true });

  // chapters ---------------------------------------------------------------------
  const chs = $$('.ch').map((el, i) => ({ el, i, h2: $('h2', el), in: false })), facts = $$('.facts li'), steps = $$('.steps li'), tipL = $$('.tips li'), crate = $('.crate');
  let cur = -1, sentUp = false, horned = false;
  function layoutChapters(loc) {
    const V = S.view, ppu = V.ppu, c = Math.cos(V.roll), s = -Math.sin(V.roll); let vis = 0;
    for (const o of chs) {
      const off = offset(o.i, loc.dist), a = Math.abs(off), op = started ? 1 - sst(16, 40, a) : 0; vis = Math.max(vis, op);
      const on = op > .001; if (on !== o.on) { o.on = on; o.el.classList.toggle('on', on); }
      const act = a < 12 && on; if (act !== o.act) { o.act = act; o.el.classList.toggle('act', act); }
      if (on) { o.el.style.setProperty('--o', op.toFixed(3)); o.el.style.setProperty('--x', (off * ppu * c).toFixed(1) + 'px'); o.el.style.setProperty('--y', (off * ppu * s).toFixed(1) + 'px'); }
      const inn = a < 26 && on; if (inn !== o.in) { o.in = inn; o.el.classList.toggle('in', inn); if (inn) rise(o.h2); }
    }
    $('#shade').style.setProperty('--t', vis.toFixed(3));
    const near = loc.ch; if (near !== cur) { cur = near; root.dataset.ch = near; }
    const k1 = loc.cf === 1 ? loc.k : loc.cf > 1 ? 1 : 0; facts.forEach((f, i) => f.classList.toggle('on', k1 > .1 + i * .24));
    if (chs[3].on) steps.forEach((li, i) => { const g = S.buoys.items[i].g.position, w = S.world.position, p = S.project(g.x + w.x, 0, g.z + w.z), ph = S.phone, a = S.activeBuoy; const hw = ph ? 88 : 116; li.style.setProperty('--x', (ph ? clamp(p.x, hw, S.w - hw) : p.x).toFixed(1) + 'px'); li.style.setProperty('--y', (p.y + (ph ? 26 : 38)).toFixed(1) + 'px'); li.classList.toggle('vis', p.x > hw - 12 && p.x < S.w - hw + 12); li.classList.toggle('on', i === a || (a === 5 && i === 4)); });
    if (chs[4].on) tipL.forEach((li, i) => { const m = S.islands.tips[i], w = S.world.position, p = S.project(m.position.x + w.x, 0, m.position.z + w.z), hw = 74; li.style.setProperty('--x', p.x.toFixed(1) + 'px'); li.style.setProperty('--y', (p.y - 22 + (S.phone ? 26 : 0)).toFixed(1) + 'px'); li.classList.toggle('vis', p.x > hw && p.x < S.w - hw && a4()); });
    // finale
    const at8 = loc.cf > 6.985 && started; S.finaleGoal = at8 && !sentUp ? 1 : 0; if (loc.cf < 6.5 && sentUp && S.fexit === 1) { sentUp = false; S.fexit = 0; $('.done').classList.remove('on'); crate.dataset.state = 'closed'; crate.hidden = false; } const show = S.finale > .985 && at8 && !sentUp;
    if (show && crate.dataset.state === 'closed') { crate.dataset.state = 'ready'; gsap.killTweensOf(S.fbox.s); gsap.to(S.fbox.s, { door: 1, duration: 2.5, ease: 'none', onUpdate: () => { if (S.fbox.s.door > .62 && crate.dataset.state === 'ready') crate.dataset.state = 'open'; } }); }
    if (!at8 && !sentUp && crate.dataset.state !== 'closed') { crate.dataset.state = 'closed'; gsap.killTweensOf(S.fbox.s); gsap.to(S.fbox.s, { door: 0, duration: .7 }); }
    if (at8 && !horned) { horned = true; snd.horn(); } if (loc.cf < 6) horned = false;
  }
  const a4 = () => Math.abs(offset(4, S.dist)) < 14;
  const cratePos = () => { // where the crane should bring the container so it matches the form
    const r = crate.offsetWidth ? crate : null; if (!r) return; const par = crate.offsetParent.getBoundingClientRect(); void par; S.formR = { x: crate.offsetLeft, y: crate.offsetTop, w: crate.offsetWidth, h: crate.offsetHeight };
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // shared widgets ------------------------------------------------------------------
  let hotLock = -1;
  wire(C, {
    hot: (i) => { if (hotLock < 0) S.hot = i; }, tip: (i) => { hotLock = S.hot = i; lenis.stop(); }, closed: () => { hotLock = S.hot = -1; if (started && !sailing) lenis.start(); $('#menu-btn').setAttribute('aria-expanded', 'false'); },
    type: (id) => morph(id),
    sent: async () => { crate.dataset.state = 'closing'; await wait(250); gsap.killTweensOf(S.fbox.s); await gsap.to(S.fbox.s, { door: 0, duration: 2, ease: 'none' }); await gsap.to(S, { fexit: 1, duration: 2, ease: 'sine.in' }); sentUp = true; S.finale = 0; },
    again: () => { crate.dataset.state = 'closed'; S.fexit = 0; S.finale = 0; sentUp = false; },
  });
  function morph(id) {
    const T = TYPES[id], s = S.box.s, col = new s.color.constructor(T.color); gsap.killTweensOf(s); gsap.killTweensOf(s.color);
    gsap.timeline().to(s, { door: 0, duration: .45, ease: 'power2.inOut' }, 0).to(s, { l: T.l, h: T.h, duration: 1, ease: 'expo.inOut' }, .2).to(s, { reefer: T.reefer || 0, open: T.open || 0, flat: T.flat || 0, duration: .9, ease: 'power3.inOut' }, .3).to(s.color, { r: col.r, g: col.g, b: col.b, duration: .8 }, .3).to(s, { door: 1, duration: 2.3, ease: 'none' }, 1.15);
    gsap.to(S, { boxSpin: '+=' + Math.PI * 2, duration: 1.9, ease: 'expo.inOut', overwrite: 'auto' });
  }
  let opened = false;

  // chrome -----------------------------------------------------------------------------
  const snd = new Sound(), sb = $('#sound'); sb.addEventListener('click', async () => { const on = await snd.toggle(); sb.setAttribute('aria-pressed', on); $('span', sb).textContent = on ? C.ui.soundOn : C.ui.soundOff; });
  const map = $('#map'); $('#menu-btn').addEventListener('click', () => { lenis.stop(); map.showModal(); drawMap(locate(P).cf); $('#menu-btn').setAttribute('aria-expanded', 'true'); });
  $$('[data-goto]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); if (map.open) map.close(); if (started) lenis.start(); sail(+b.dataset.goto); }));
  $('#logo').addEventListener('click', (e) => { e.preventDefault(); if (started) sail(0, 0); }); $('.skip').addEventListener('click', (e) => { e.preventDefault(); sail(7).then(() => $('#f-from').focus({ preventScroll: true })); });
  addEventListener('keydown', (e) => {
    if (!started || $('dialog[open]') || e.target.closest?.('input,[role=radio]') || e.ctrlKey || e.metaKey || e.altKey) return;
    const loc = locate(P), i = loc.hold ? loc.ch : loc.cf; let to;
    if (['ArrowLeft', 'PageDown'].includes(e.key)) to = Math.min(7, Math.floor(i) + 1); else if (['ArrowRight', 'PageUp'].includes(e.key)) to = Math.max(0, Math.ceil(i) - 1); else if (e.key === 'Home') to = 0; else if (e.key === 'End') to = 7;
    if (to !== undefined) { e.preventDefault(); sail(to); }
  });
  document.addEventListener('focusin', (e) => { const s = e.target.closest?.('.ch'); if (!s || !e.target.matches(':focus-visible')) return; const i = +s.dataset.i; const t = e.target.dataset.tip; if (sailing) return;
    if (t !== undefined) { const sg = segs[4], k = (2.5 + t * 25) / (sg.d1 - sg.d0); if (!e.target.closest('li').classList.contains('vis')) sail(4, clamp(k, .02, .98)); } else if (locate(P).ch !== i) sail(i); });
  addEventListener('pointermove', (e) => { S.ptrN = { x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }; S.ptrGoal = S.ptrN; S.ptrOn = Math.min(1, (S.ptrOn || 0) + .25); }, { passive: true });
  addEventListener('resize', () => { if (innerWidth === vw && Math.abs(innerHeight - vh) < 140) return; const p = P; vw = innerWidth; vh = innerHeight; H(); S.resize(); ScrollTrigger.refresh(); lenis.resize(); lenis.scrollTo(p * (st.end - st.start), { immediate: true, force: true }); if (map.open) drawMap(locate(P).cf); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { gsap.ticker.sleep(); if (snd.on) snd.a.suspend(); } else { gsap.ticker.wake(); last = performance.now(); warm = 40; if (snd.on) snd.a.resume(); } });

  // quality from measured frame time -------------------------------------------------------
  const forced = Q.get('q'); let q = forced !== null ? +forced : S.phone ? 1 : 2, warm = 90, acc = 0, cnt = 0, ups = 0; if (q !== 2 || forced !== null) S.setQuality(q); root.dataset.q = q;
  const measure = (ms) => { if (forced !== null || S.mode === 'globe' || document.hidden) return; if (warm-- > 0) return; acc += Math.min(ms, 120); if (++cnt < 75) return; const m = acc / cnt; acc = cnt = 0; if (m > 23 && q > 0) { S.setQuality(--q); root.dataset.q = q; warm = 60; } else if (m < 10 && q < 2 && ups < 1) { ups++; S.setQuality(++q); root.dataset.q = q; warm = 60; } };

  // main loop ---------------------------------------------------------------------------
  const ll = $('#ll'); let last = performance.now(), tick = 0, loc = locate(0); const prog = $('#progress');
  const frame = (time) => {
    const now = performance.now(), ms = now - last; last = now; const dt = Math.min(ms / 1000, .05);
    lenis.raf(time * 1000); loc = locate(P);
    if (S.ptrGoal) { S.ptr.x += (S.ptrGoal.x - S.ptr.x) * .04; S.ptr.y += (S.ptrGoal.y - S.ptr.y) * .04; }
    S.boxTarget = S.phone ? { x: .0, y: .10 } : { x: -.55, y: -.26 };
    const at3 = loc.cf === 2 && started; if (at3 && !opened && S.lift > .9) { opened = true; gsap.to(S.box.s, { door: 1, duration: 2.4, ease: 'none' }); } if (!at3 && opened && S.lift < .5) { opened = false; S.box.s.door = 0; }
    if (loc.cf > 6 && tick % 30 === 0) cratePos();
    S.update(dt, loc); if (S.mode !== 'globe') { layoutChapters(loc); snd.update(S.speed, S.L); }
    S.render(); measure(ms);
    if (tick++ % 6 === 0) { prog.style.setProperty('--p', P.toFixed(4)); const u = loc.dist / LENGTH, la = 24.4 - u * 21 + Math.sin(u * 9) * 1.3, lo = 61.2 + u * 41, hd = ((270 + (S.yaw || 0) * 57.3) % 360 + 360) % 360; const f = (v, a, b) => `${Math.floor(Math.abs(v)).toString().padStart(2, '0')}°${((Math.abs(v) % 1) * 60).toFixed(2).padStart(5, '0')}′${v < 0 ? b : a}`; ll.innerHTML = `${f(la, 'N', 'S')} ${f(lo, 'E', 'W')}<span class="hd"> · HDG ${hd.toFixed(0).padStart(3, '0')}°</span>`; }
  };
  gsap.ticker.lagSmoothing(0); gsap.ticker.add(frame);

  await wait(250); root.classList.remove('loading');
  $$('#h1 > span').forEach((s, i) => rise(s, { delay: .25 + i * .22 })); gsap.from('.intro-in > :not(h1)', { opacity: 0, y: 20, duration: 1, delay: .9, stagger: .12, ease: 'power3.out' });

  // for tests and stills: ?ch=1..8&k=0..1 jumps straight to a chapter
  window.__voyage = { S, sail, begin, locate: () => locate(P), jump: (i, k) => { const y = progressOf(i, k) * (st.end - st.start); lenis.scrollTo(y, { immediate: true, force: true }); ScrollTrigger.update(); } };
  if (Q.has('ch')) { beginning = Promise.resolve(); started = true; S.mode = 'sea'; S.arrive = 1; $('#intro').classList.add('gone'); root.classList.remove('pre'); lenis.start(); const i = +Q.get('ch') - 1; window.__voyage.jump(i, +(Q.get('k') ?? [.4, .95, .5, .5, .45, .5, .5, .9][i])); }
  root.dataset.ready = '1';
}
