// Full-screen nautical chart: the eight chapters are ports on one route (right to left).
const DESK = [[92, 60], [80, 38], [68, 62], [55.5, 43], [43, 66], [31, 40], [19.500, 60], [8, 34]];
const PHONE = [[78, 27], [30, 34], [70, 42.500], [26, 51], [72, 59.500], [28, 68], [70, 76.500], [30, 86]];
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const blob = (cx, cy, r, ph) => { let d = ''; for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2, k = r * (1 + .20 * Math.sin(a * 2 + ph) + .12 * Math.sin(a * 5 + ph * 2.3) + .05 * Math.sin(a * 11 + ph * 4)); d += (i ? 'L' : 'M') + (cx + Math.cos(a) * k * 1.35).toFixed(1) + ' ' + (cy + Math.sin(a) * k).toFixed(1); } return d + 'Z'; };
export function drawMap(progressCh) {
  const W = innerWidth, H = innerHeight, phone = W < 760, P = (phone ? PHONE : DESK).map(([x, y]) => [x / 100 * W, y / 100 * H]);
  document.querySelectorAll('#map li button').forEach((b, i) => { b.style.right = W - P[i][0] + 'px'; b.style.top = P[i][1] + 'px'; b.toggleAttribute('aria-current', i === Math.round(progressCh)); });
  let route = `M${P[0]}`; for (let i = 0; i < 7; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(7, i + 2)]; route += `C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2}`; }
  seed = 5; let s = ''; const step = phone ? 78 : 120;
  for (let x = W / 2 % step; x < W; x += step) s += `<path d="M${x} 0V${H}" class="g"/>`; for (let y = H / 2 % step; y < H; y += step) s += `<path d="M0 ${y}H${W}" class="g"/>`;
  const isl = phone ? [[.08, .42, 40], [.95, .33, 34], [.95, .70, 44], [.06, .80, 34]] : [[.70, .20, 74], [.30, .86, 84], [.88, .90, 60], [.03, .84, 92], [.45, .17, 40]];
  for (const [x, y, r] of isl) { const ph = rnd() * 6; for (let k = 5; k >= 1; k--) s += `<path d="${blob(x * W, y * H, r + k * k * 5 + k * 9, ph)}" class="d"/>`; s += `<path d="${blob(x * W, y * H, r, ph)}" class="l"/>`; }
  for (let i = 0; i < (phone ? 26 : 80); i++) s += `<text x="${rnd() * W}" y="${rnd() * H}" class="s">${Math.floor(12 + rnd() * 90)}</text>`;
  const cx = phone ? W * .83 : W * .565, cy = phone ? H * .935 : H * .83, R = phone ? 26 : 62; s += `<g class="c"><circle cx="${cx}" cy="${cy}" r="${R}"/><circle cx="${cx}" cy="${cy}" r="${R * .72}"/>`; for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16, q = i % 8 ? (i % 4 ? .92 : .8) : .2; s += `<path d="M${cx + Math.sin(a) * R * q} ${cy - Math.cos(a) * R * q}L${cx + Math.sin(a) * R} ${cy - Math.cos(a) * R}"/>`; } s += `<path d="M${cx} ${cy - R * 1.18}l${R * .12} ${R * .3}h${-R * .24}Z" fill="#8FE3F5"/></g>`;
  const svg = document.querySelector('#chart'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = `<style>.g{stroke:#8FE3F5;opacity:.08}.d{fill:none;stroke:#8FE3F5;opacity:.17}.l{fill:#0d2c4b;stroke:#8FE3F5;stroke-opacity:.6}.s{fill:#8FE3F5;opacity:.28;font:11px "DM Mono",monospace}.c{fill:none;stroke:#8FE3F5;opacity:.5}</style>${s}<path d="${route}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.500" stroke-linecap="round" stroke-dasharray=".1 9"/><path id="gone" d="${route}" fill="none" stroke="#fff" stroke-width="2.500"/><path id="mship" d="M-15 0C-9-6-2-6 13-6V6C-2 6-9 6-15 0Z" fill="#fff"/>`;
  const g = svg.querySelector('#gone'), L = g.getTotalLength(); // length at current chapter
  let lo = 0, hi = L; const i0 = Math.min(6, Math.floor(progressCh)), f = progressCh - i0, tx = P[i0][0] + (P[i0 + 1][0] - P[i0][0]) * f;
  if (phone) { lo = hi = L * progressCh / 7; } else for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; g.getPointAtLength(m).x > tx ? (lo = m) : (hi = m); }
  g.setAttribute('stroke-dasharray', `${lo} ${L}`); const a = g.getPointAtLength(lo), b = g.getPointAtLength(Math.min(L, lo + 2)), c = b.x === a.x && b.y === a.y ? 180 : Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI; svg.querySelector('#mship').setAttribute('transform', `translate(${a.x} ${a.y - 22}) rotate(${c - 180})`);
}
