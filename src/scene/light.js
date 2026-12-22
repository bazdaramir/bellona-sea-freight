import * as THREE from 'three';
// Eight moments of one voyage; everything in between is interpolated, never cut.
// Colours are display (sRGB) values. sun = direction of the sun on the water plane, el = height.
const K = [
  { // 1 morning
    deep: '#020b18', near: '#0b2a52', glint: '#f2f8ff', sky: '#8db8e6', glintAmt: 1.0, sun: [-.92, -.86], el: 1.0, key: '#ffeeda', keyI: 3.1, hemi: '#8fb4de', gnd: '#0b1d33', hemiI: 1.15,
    swell: 1, rain: 0, cloud: .8, mist: .5, lights: 0, day: 1, shadow: 2.4, minor: 1 },
  { // 2 noon
    deep: '#03101f', near: '#0d335f', glint: '#ffffff', sky: '#9cc6ee', glintAmt: 1.1, sun: [-.7, -1.0], el: 1.7, key: '#ffffff', keyI: 3.4, hemi: '#a4c6ea', gnd: '#0b1d33', hemiI: 1.25,
    swell: .9, rain: 0, cloud: 1, mist: .75, lights: 0, day: 1, shadow: 1.5, minor: 1 },
  { // 3 early afternoon
    deep: '#030f1e', near: '#0c2f59', glint: '#fffdf6', sky: '#96c0ea', glintAmt: .95, sun: [-.85, -.85], el: 1.25, key: '#fff4e4', keyI: 3.4, hemi: '#9cc0e8', gnd: '#10233a', hemiI: 1.3,
    swell: .8, rain: 0, cloud: .5, mist: .2, lights: 0, day: 1, shadow: 1.9, minor: 1 },
  { // 4 late afternoon
    deep: '#030d1a', near: '#0a2a4d', glint: '#fff0d6', sky: '#86aed4', glintAmt: 1.0, sun: [-1.0, -.72], el: .85, key: '#ffe3bd', keyI: 3.0, hemi: '#86abd2', gnd: '#0b1d33', hemiI: 1.05,
    swell: 1, rain: 0, cloud: .8, mist: .45, lights: 0, day: .9, shadow: 2.7, minor: 1 },
  { // 5 storm
    deep: '#02080f', near: '#0c2434', glint: '#b9d0dc', sky: '#7f9aa9', glintAmt: .30, sun: [-.8, -.9], el: 1.3, key: '#b4c6d2', keyI: 1.15, hemi: '#8ba2b2', gnd: '#0a141c', hemiI: 1.15,
    swell: 2.5, rain: 1, cloud: 1.1, mist: 1.25, lights: .5, day: .45, shadow: 1.2, minor: 1.5 },
  { // 6 sunset
    deep: '#040d1a', near: '#12304a', glint: '#ffb873', sky: '#d99a78', glintAmt: 1.25, sun: [-1.15, -.52], el: .5, key: '#ff9f5c', keyI: 3.4, hemi: '#6f8bb0', gnd: '#1a1f30', hemiI: .8,
    swell: 1.1, rain: 0, cloud: .5, mist: .4, lights: .35, day: .7, shadow: 4.2, minor: 1 },
  { // 7 night
    deep: '#01050c', near: '#051a30', glint: '#a9c8ec', sky: '#3d5f86', glintAmt: .34, sun: [-.8, -.9], el: 1.2, key: '#7fa4d6', keyI: .55, hemi: '#2f4a6c', gnd: '#04080f', hemiI: .55,
    swell: .8, rain: 0, cloud: .4, mist: .3, lights: 1, day: .12, shadow: 1.8, minor: 1.1 },
  { // 8 port lights
    deep: '#01060d', near: '#06192b', glint: '#ffd6a0', sky: '#4a6481', glintAmt: .22, sun: [-.7, -1.0], el: 1.3, key: '#a9bedc', keyI: .7, hemi: '#3c5472', gnd: '#0a0d12', hemiI: .7,
    swell: .55, rain: 0, cloud: .2, mist: .3, lights: 1, day: .1, shadow: 1.5, minor: 1 },
];
const COLS = ['deep', 'near', 'glint', 'sky', 'key', 'hemi', 'gnd'];
const raw = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => v / 255); };
const T = K.map((k) => { const o = { ...k }; COLS.forEach((c) => (o[c] = raw(k[c]))); return o; });

export function lightAt(cf, out = {}) {
  const i = Math.min(T.length - 2, Math.floor(cf)), f = cf - i, a = T[i], b = T[i + 1];
  for (const k in a) out[k] = Array.isArray(a[k]) ? a[k].map((v, j) => v + (b[k][j] - v) * f) : a[k] + (b[k] - a[k]) * f;
  return out;
}
export const toColor = (c, a) => c.setRGB(a[0], a[1], a[2]);                                   // raw, for own shaders
export const toLight = (c, a) => c.setRGB(a[0], a[1], a[2], THREE.SRGBColorSpace);             // for built-in lights
