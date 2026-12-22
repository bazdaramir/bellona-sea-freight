import * as THREE from 'three';
import { Kit, steel, PALETTE, glowPoints } from './kit.js';

// Drop a model at src/assets/ship.glb and it replaces the coded ship at build time.
const GLB = import.meta.glob('../assets/ship.glb', { query: '?url', import: 'default', eager: true });

const hb = (x) => 2.6 * Math.pow(THREE.MathUtils.clamp((x + 15) / 7.2, 0, 1), 0.5) * (x > 12 ? 1 - (x - 12) * 0.035 : 1);
export const CONT = { l: 1.86, w: 0.405, h: 0.43 };
const DECK = 1.2;

function hull() {
  const xs = []; for (let i = 0; i <= 60; i++) xs.push(-15 + 30 * Math.pow(i / 60, 1.35));
  const L = [ // [height, breadth factor at bow, colour]
    [-0.6, 0.35, '#A8381F'], [0.34, 0.62, '#C8472A'], [0.36, 0.62, '#0E2036'], [DECK, 0.94, '#12294a'], [DECK + 0.32, 1.0, '#173259'],
  ];
  const pos = [], col = [], c = new THREE.Color();
  const P = (i, j, s) => {
    const x = xs[i], f = L[j], bow = THREE.MathUtils.smoothstep(x, -15, -6), b = hb(x) * THREE.MathUtils.lerp(f[1], 1, bow);
    const rake = (1 - bow) * (1 - f[1]) * 1.6;
    return [x + rake, f[0] + (1 - THREE.MathUtils.smoothstep(x, -15, -9)) * (j > 2 ? 0.45 : 0), s * b];
  };
  const quad = (a, b, d, e, k, flip) => { const t = flip ? [a, d, b, b, d, e] : [a, b, d, b, e, d]; t.forEach((v) => { pos.push(...v); c.set(k).toArray(col, col.length); }); };
  for (const s of [-1, 1]) for (let i = 0; i < 60; i++) for (let j = 0; j < 4; j++) quad(P(i, j, s), P(i + 1, j, s), P(i, j + 1, s), P(i + 1, j + 1, s), L[j + 1][2] && L[Math.min(j + (j === 1 ? 1 : 0), 4)][2], s < 0);
  for (let j = 0; j < 4; j++) quad(P(60, j, 1), P(60, j, -1), P(60, j + 1, 1), P(60, j + 1, -1), L[j][2], false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}
function deck() {
  const s = new THREE.Shape(); const n = 40;
  for (let i = 0; i <= n; i++) { const x = -14.85 + 29.8 * Math.pow(i / n, 1.4); s[i ? 'lineTo' : 'moveTo'](x, hb(x) * 0.95); }
  for (let i = n; i >= 0; i--) { const x = -14.85 + 29.8 * Math.pow(i / n, 1.4); s.lineTo(x, -hb(x) * 0.95); }
  const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); return g;
}

export class Ship {
  constructor() {
    this.group = new THREE.Group();   // yaw
    this.body = new THREE.Group();    // roll, pitch
    this.group.add(this.body);
    this.lampMats = [];
    this.build();
    const url = Object.values(GLB)[0];
    if (url) import('three/addons/loaders/GLTFLoader.js').then(({ GLTFLoader }) => new GLTFLoader().load(url, (g) => {
      const b = new THREE.Box3().setFromObject(g.scene), size = b.getSize(new THREE.Vector3());
      const w = new THREE.Group(); g.scene.position.sub(b.getCenter(new THREE.Vector3())).setY(-b.min.y); w.add(g.scene);
      if (size.z > size.x) w.rotation.y = Math.PI / 2;
      w.scale.setScalar(30 / Math.max(size.x, size.z)); w.position.y = -0.4;
      w.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
      this.coded.visible = false; this.body.add(w);
    }));
  }

  build() {
    const g = this.coded = new THREE.Group(); this.body.add(g);
    const paint = steel({ grime: 0.45 });
    const hullM = steel({ grime: 0.4, roughness: 0.55 }); hullM.side = THREE.DoubleSide;
    const h = new THREE.Mesh(hull(), hullM); h.castShadow = h.receiveShadow = true; g.add(h);

    const W = '#dfe3e4', G = '#5b666c', D = '#7b3b2e', K = '#262d33', Y = '#c9a24a', LG = '#98a3a8';
    const k = new Kit();
    k.add(deck(), '#6f3a30', { p: [0, DECK, 0] });
    // forecastle, raised deck with breakwater, anchor gear, winches
    const fs = new THREE.Shape(); for (let i = 0; i <= 14; i++) { const x = -14.7 + 2.9 * i / 14; fs[i ? 'lineTo' : 'moveTo'](x, hb(x) * 0.93); } for (let i = 14; i >= 0; i--) { const x = -14.7 + 2.9 * i / 14; fs.lineTo(x, -hb(x) * 0.93); }
    k.add(new THREE.ExtrudeGeometry(fs, { depth: 0.4, bevelEnabled: false }).rotateX(-Math.PI / 2), '#59686b', { p: [0, DECK, 0] });
    const f = DECK + 0.4;
    k.box(0.1, 0.5, 3.0, -11.75, f + 0.1, 0, W); k.beam([-11.75, f + .1, 1.5], [-11.2, f + .1, 1.95], .1, W); k.beam([-11.75, f + .1, -1.5], [-11.2, f + .1, -1.95], .1, W);
    for (const s of [-1, 1]) {
      k.cyl(.16, .16, .5, -12.9, f + .2, s * .55, K, [Math.PI / 2, 0, 0]); k.box(.42, .16, .34, -12.9, f + .08, s * .95, G);
      k.beam([-12.9, f + .1, s * .5], [-13.9, f + .08, s * .42], .07, K);
      k.cyl(.07, .07, .2, -13.6, f + .1, s * .85, Y); k.cyl(.07, .07, .2, -12.3, f + .1, s * 1.45, Y);
    }
    k.cyl(.05, .08, 1.9, -13.2, f + .95, 0, W); k.box(.06, .06, .8, -13.2, f + 1.5, 0, W); k.box(.5, .35, .5, -12.35, f + .17, 0, LG);
    // hatch covers, lashing bridges, side walkways
    this.bays = []; const pitch = 2.13;
    for (let b = 0; b < 9; b++) {
      const x = -10.05 + b * pitch, w = Math.min(hb(x - 0.9), hb(x + .9)) * 0.93;
      this.bays.push({ x, across: Math.floor((w * 2) / (CONT.w + 0.02)) });
      k.box(1.95, .22, w * 1.94, x, DECK + .11, 0, '#4b585d');
      for (let i = -1; i <= 1; i++) k.box(1.97, .03, .05, x, DECK + .23, i * w * .6, '#39444a');
      k.box(.09, 1.02, w * 2.02, x + pitch / 2, DECK + .5, 0, '#7d8a90'); k.box(.17, .04, w * 2.04, x + pitch / 2, DECK + 1.02, 0, '#a5b0b4');
    }
    for (const s of [-1, 1]) for (let x = -7.5; x < 14.8; x += .6) k.box(.03, .22, .03, x, DECK + .4, s * hb(x) * .965, W);
    // superstructure
    const bx = 10.35;
    k.box(1.55, 1.7, 4.5, bx, DECK + .85, 0, W); k.box(1.35, .45, 4.3, bx, DECK + 1.92, 0, W); k.box(1.18, .5, 3.7, bx, DECK + 2.4, 0, '#eef0f0');
    k.box(.72, .32, 5.5, bx - .22, DECK + 2.78, 0, '#e9ecec');            // bridge wings
    k.box(.05, .17, 5.2, bx - .6, DECK + 2.80, 0, '#0b1820');              // windows
    k.box(1.0, .07, 3.4, bx, DECK + 2.98, 0, '#6d8f86');                   // green roof deck
    for (const s of [-1, 1]) { k.box(.5, .05, .55, bx - .22, DECK + 2.97, s * 2.45, '#6d8f86'); k.box(.95, .24, .3, bx + .5, DECK + 1.85, s * 2.28, '#c4552f'); k.box(.8, .1, .2, bx + .5, DECK + 2.0, s * 2.28, '#e4d9c6'); }
    k.cyl(.05, .09, 1.5, bx + .15, DECK + 3.6, 0, W); k.box(.08, .05, 1.5, bx + .15, DECK + 3.7, 0, W); k.cyl(.17, .17, .22, bx + .1, DECK + 3.15, .75, W); k.cyl(.17, .17, .22, bx + .1, DECK + 3.15, -.75, W); k.cyl(.26, .26, .2, bx - .1, DECK + 3.1, 1.25, '#f4f5f5'); k.box(.3, .1, .3, bx + .32, DECK + 3.05, -1.2, LG);
    // engine casing and funnel
    k.box(1.5, 1.3, 2.3, 12.15, DECK + .65, 0, '#d6dadb'); k.box(.95, 1.5, 1.25, 12.2, DECK + 1.95, 0, '#15304f'); k.box(.97, .3, 1.27, 12.2, DECK + 2.2, 0, W);
    for (const [a, b] of [[-.2, -.3], [-.2, .3], [.2, 0]]) k.cyl(.12, .12, .35, 12.2 + a, DECK + 2.8, b, K);
    for (const s of [-1, 1]) { k.cyl(.17, .17, .3, 12.3, DECK + 1.4, s * .92, LG); k.box(.6, .5, .5, 11.6, DECK + .3, s * 1.9, LG); }
    // stern mooring deck
    k.box(1.5, .06, 4.3, 14.0, DECK + .05, 0, '#51605f');
    for (const s of [-1, 1]) { k.cyl(.17, .17, .6, 13.9, DECK + .28, s * .9, K, [Math.PI / 2, 0, 0]); k.box(.4, .2, .3, 13.9, DECK + .15, s * 1.4, G); k.cyl(.07, .07, .2, 14.5, DECK + .15, s * 1.7, Y); k.cyl(.07, .07, .2, 13.4, DECK + .15, s * 2.1, Y); }
    k.cyl(.03, .03, .9, 14.75, DECK + .5, 0, W);
    // deck cranes store
    k.beam([12.9, DECK + 1.2, -1.8], [14.3, DECK + 1.5, -1.8], .1, Y); k.cyl(.12, .14, 1.2, 12.9, DECK + .6, -1.8, Y);
    g.add(k.mesh(paint));

    // containers -----------------------------------------------------------
    const geo = new THREE.BoxGeometry(1, 1, 1), mat = steel({ ribs: 44, grime: 0.55, vertexColors: false, frame: 0.028 });
    const items = []; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const weights = [0.24, 0.1, 0.24, 0.16, 0.14, 0.12];
    const pick = () => { let r = rnd(); for (let i = 0; i < 6; i++) if ((r -= weights[i]) < 0) return i; return 0; };
    const tiersBy = [1, 2, 3, 2, 3, 2, 2, 3, 2];
    this.bays.forEach((b, bi) => {
      let run = pick(), left = 0;
      for (let i = 0; i < b.across; i++) {
        const z = (i - (b.across - 1) / 2) * (CONT.w + .02);
        const T = tiersBy[bi] - (rnd() < .2 ? 1 : 0);
        for (let t = 0; t < T; t++) {
          if (left-- <= 0) { run = pick(); left = Math.floor(rnd() * 2.2); }
          const y = DECK + .24 + CONT.h * (t + .5) + .01 * t, ci = t === T - 1 ? pick() : run;
          if (rnd() < .3) for (const e of [-1, 1]) items.push({ x: b.x + e * CONT.l * .252, y, z, l: CONT.l * .492, c: rnd() < .6 ? ci : pick(), t });
          else items.push({ x: b.x, y, z, l: CONT.l, c: ci, t });
        }
      }
    });
    // the one that lifts off in chapter 3 (top tier, amidships) and the orange one of the finale
    this.slot = new THREE.Vector3(this.bays[4].x, DECK + .24 + CONT.h * 3.52, 3 * (CONT.w + .02));
    this.slot8 = new THREE.Vector3(this.bays[5].x, DECK + .24 + CONT.h * 2.52, 0);
    const im = this.containers = new THREE.InstancedMesh(geo, mat, items.length);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    items.sort((a, b) => a.t - b.t); // lowest quality drops the top tier first
    items.forEach((o, i) => { im.setMatrixAt(i, M.compose(new THREE.Vector3(o.x, o.y, o.z), q, new THREE.Vector3(o.l, CONT.h, CONT.w))); c.set(PALETTE[o.c]).offsetHSL((rnd() - .5) * .02, (rnd() - .5) * .12, (rnd() - .5) * .07); if (o.c !== 1) c.multiplyScalar(.95); im.setColorAt(i, c); });
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; g.add(im);
    this.total = items.length;

    // lights ---------------------------------------------------------------
    const warm = '#ffd9a0', L = [];
    for (let z = -2.4; z <= 2.41; z += .48) L.push([bx - .72, DECK + 2.8, z, .55, warm]);
    for (const s2 of [-1, 1]) { for (let x = -9; x < 9; x += 2.13) L.push([x, DECK + 1.15, s2 * hb(x) * .98, 1.0, warm]); L.push([bx, DECK + 1.9, s2 * 2.4, 1.5, warm], [13.6, DECK + .6, s2 * 1.7, 1.3, warm], [-12.5, f + .6, s2 * .9, 1.2, warm]); }
    L.push([bx + .15, DECK + 4.4, 0, 1.6, '#ffffff'], [-13.2, f + 1.9, 0, 1.5, '#ffffff'], [bx - .2, DECK + 2.9, 2.75, 1.3, '#ff4030'], [bx - .2, DECK + 2.9, -2.75, 1.3, '#38ffa0'], [14.8, DECK + 1, 0, 1.2, '#ffffff']);
    this.lamps = glowPoints(L.map((l) => (l[3] *= 1.7, l))); this.body.add(this.lamps);
    this.pl = [new THREE.PointLight('#ffcf90', 0, 16, 1.4), new THREE.PointLight('#ffcf90', 0, 14, 1.4)];
    this.pl[0].position.set(-4, 7, 0); this.pl[1].position.set(8.4, 7.5, 0); this.body.add(...this.pl);
  }

  setQuality(q) { this.containers.count = q === 0 ? Math.floor(this.total * .72) : this.total; }

  update(t, yaw, lights, swell, px) {
    this.group.rotation.y = yaw;
    this.body.rotation.x = Math.sin(t * .55) * .012 * swell + Math.sin(t * .23) * .008 * swell;
    this.body.rotation.z = Math.sin(t * .41 + 1) * .005 * swell;
    this.body.position.y = Math.sin(t * .5) * .04 * swell;
    this.lamps.material.uniforms.uOn.value = lights; this.lamps.material.uniforms.uPx.value = px; this.lamps.visible = lights > .01;
    this.pl[0].intensity = lights * 34; this.pl[1].intensity = lights * 40;
  }
}
