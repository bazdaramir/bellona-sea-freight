import * as THREE from 'three';
// One scroll progress value (0..1) → route position, chapter, local progress.
const HOLD = [ // [viewport heights held, world distance sailed while the text is pinned]
  [0.8, 0], [1.9, 16], [1.8, 0], [3.4, 96], [3.8, 130], [1.5, 22], [1.4, 8], [1.0, 0],
];
export const TRAVEL_VH = 1.25, TRAVEL = 110, N = 8;
export const BUOY_GAP = 23, TIP_GAP = 25;

export const segs = [];
{ let vh = 0, d = 0;
  HOLD.forEach(([h, run], i) => {
    segs.push({ ch: i, a: vh, b: vh + h, d0: d, d1: d + run }); vh += h; d += run;
    if (i < N - 1) { vh += TRAVEL_VH; d += i === 6 ? 175 : TRAVEL; }
  });
}
export const TOTAL_VH = segs[N - 1].b, LENGTH = segs[N - 1].d1;

const pts = [], n = 15;
const Z = [0, 0, 10, 20, 12, -6, -14, -2, 12, 22, 12, -4, -8, 0, 0, 0];
for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3(-LENGTH * i / n, 0, Z[i]));
export const route = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
route.arcLengthDivisions = 600;
const RL = route.getLength();
const _p = new THREE.Vector3(), _t = new THREE.Vector3();
export function at(d) { // distance → {x,z,yaw}; extrapolates at both ends
  const u = THREE.MathUtils.clamp(d / LENGTH, 0, 1); route.getPointAt(u, _p); route.getTangentAt(u, _t);
  const over = d - u * LENGTH, k = RL / LENGTH;
  return { x: _p.x + _t.x * over * k, z: _p.z + _t.z * over * k, tx: _t.x, tz: _t.z, yaw: Math.atan2(_t.z, -_t.x) };
}
const ss = (x) => x * x * (3 - 2 * x);
export function locate(p) {
  const v = THREE.MathUtils.clamp(p, 0, 1) * TOTAL_VH;
  for (let i = 0; i < N; i++) {
    const s = segs[i];
    if (v <= s.b || i === N - 1) { const k = THREE.MathUtils.clamp((v - s.a) / (s.b - s.a), 0, 1); return { ch: i, hold: true, k, cf: i, dist: s.d0 + (s.d1 - s.d0) * k }; }
    const nx = segs[i + 1];
    if (v < nx.a) { const k = (v - s.b) / (nx.a - s.b), e = ss(k); return { ch: k < .5 ? i : i + 1, hold: false, k, cf: i + e, dist: s.d1 + (nx.d0 - s.d1) * e }; }
  }
}
/** Signed distance (world units) between the ship and the window in which chapter i is pinned. */
export function offset(i, dist) { const s = segs[i]; return dist < s.d0 ? dist - s.d0 : dist > s.d1 ? dist - s.d1 : 0; }
/** progress value for chapter i, at fraction k of its hold */
export function progressOf(i, k = 0.35) { const s = segs[i]; return (s.a + (s.b - s.a) * k) / TOTAL_VH; }
