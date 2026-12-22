import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE } from './kit.js';
import { BRAND, ACCENT } from '../config.js';

// The hero container: modelled in metres from real parts (pressed panels, frames, seals, hinges, lock rods).
export const TYPES = {
  c20: { l: 6.06, h: 2.59, color: PALETTE[2] }, c40: { l: 12.19, h: 2.59, color: PALETTE[0] }, c40hc: { l: 12.19, h: 2.9, color: PALETTE[3] },
  reefer: { l: 12.19, h: 2.9, color: '#e4e7e6', reefer: 1 }, open: { l: 12.19, h: 2.59, color: PALETTE[3], open: 1 }, flat: { l: 12.19, h: 2.59, color: PALETTE[4], flat: 1 },
};
const W = 2.44, H0 = 2.59, LMAX = 12.19;
const clamp = THREE.MathUtils.clamp, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

const NOISE = /* glsl */`
float hh(vec3 p){ p=fract(p*.3183099+vec3(.11,.17,.13)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float hn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float hf(vec3 p){ return hn(p)*.5+hn(p*2.13+3.1)*.26+hn(p*4.4+7.7)*.15+hn(p*9.1+1.3)*.09; }`;

/** Worn, painted steel. Back faces become the pale inside of the box. */
function heroSteel(half, { color = '#fff', wear = 1, metal = .0, rough = .52, inside = true, map = null } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: THREE.DoubleSide, map, envMapIntensity: .9 });
  m.shadowSide = THREE.DoubleSide;
  m.userData.u = { uHalf: { value: half }, uWear: { value: wear }, uIn: { value: inside ? 1 : 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = rest;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; uniform vec3 uHalf; uniform float uWear,uIn; float hRust, hBump, hAo; ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 P=vP; vec3 e=uHalf-abs(P); float lo=min(e.x,min(e.y,e.z)), hi=max(e.x,max(e.y,e.z)), edge=max(e.x+e.y+e.z-lo-hi,0.);
      bool back=!gl_FrontFacing; float ins=back?uIn:0.;
      float a=hf(P*1.7), b=hf(P*6.3+4.), c=hn(P*38.);
      float drip=hn(vec3(P.x*8.5,P.y*.55,P.z*8.5))*.65+hn(vec3(P.x*23.,P.y*1.1,P.z*23.))*.35;
      float low=smoothstep(.55,.0,P.y+uHalf.y), wearE=smoothstep(.16,.0,edge);
      if(ins>.5){ diffuseColor.rgb=mix(vec3(.36,.375,.36),diffuseColor.rgb,.10); }
      vec3 paint=diffuseColor.rgb*(.84+.30*a)*(.95+.10*c);
      paint=mix(paint,paint*.60+vec3(.012,.010,.008),smoothstep(.44,.72,drip*.7+a*.35)*.85*uWear);        // washed-down grime
      paint=mix(paint,mix(paint,vec3(.62,.60,.56),.45),smoothstep(.66,.80,b)*.45*uWear);                    // chalked, sun-bleached paint
      hRust=smoothstep(.635,.735,b*.55+a*.32+wearE*.13+low*.10+c*.10)*uWear;
      float halo=smoothstep(.52,.70,b*.55+a*.32+wearE*.20+low*.12)*uWear;
      paint=mix(paint,paint*vec3(.78,.55,.42),halo*.5);
      vec3 rust=mix(vec3(.050,.020,.011),vec3(.135,.050,.020),hn(P*21.));
      diffuseColor.rgb=mix(paint,rust,hRust);
      float scr=smoothstep(.80,.86,hn(vec3(P.x*2.2,P.y*46.,P.z*2.2)))*smoothstep(.5,.7,a); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.54,.52),scr*.35*uWear);
      hAo=mix(1.,mix(.34,1.,smoothstep(0.,.55,edge)),ins)*mix(1.,mix(.50,1.,smoothstep(-uHalf.x*1.05,uHalf.x*.9,P.x)),ins);
      hBump=(hf(P*1.1)*.030+hRust*(.002+.004*hn(P*70.))+b*.004);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(mix(roughnessFactor+(b-.5)*.30,.96,hRust),.2,1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-hRust;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec2 dh=vec2(dFdx(hBump),dFdy(hBump)); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dh.x*r1+dh.y*r2); normal=normalize(abs(det)*normal-g*1.0); }`)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=hAo; reflectedLight.directDiffuse*=mix(1.,hAo,.55); reflectedLight.indirectSpecular*=hAo*(1.-hRust*.7);');
  };
  return m;
}

/** Pressed sheet: trapezoid ribs along x, spanning y, pushed out along z. */
function pressed(len, hgt, { flat = .072, slope = .068, depth = .036 } = {}) {
  const px = [], per = (flat + slope) * 2, n = Math.floor(len / per); let x = -n * per / 2; px.push([-len / 2, depth], [x, depth]);
  for (let i = 0; i < n; i++) { px.push([x + flat * .5, depth], [x + flat * .5 + slope, 0], [x + flat * 1.5 + slope, 0], [x + flat * 1.5 + slope * 2, depth], [x + per, depth]); x += per; } px.push([len / 2, depth]);
  const pos = []; for (let i = 0; i < px.length - 1; i++) { const [a, za] = px[i], [b, zb] = px[i + 1]; if (b - a < 1e-5) continue; const y = hgt / 2; pos.push(a, -y, za, b, -y, zb, a, y, za, b, -y, zb, b, y, zb, a, y, za); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
const withRest = (g, M) => { const p = g.attributes.position.clone(); if (M) p.applyMatrix4(M); g.setAttribute('rest', p); return g; };

function plywood() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d'); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 10; i++) { const w = 204.8, k = r(); x.fillStyle = `rgb(${104 + k * 34},${76 + k * 24},${48 + k * 16})`; x.fillRect(i * w, 0, w, 512);
    for (let j = 0; j < 130; j++) { x.strokeStyle = `rgba(${r() < .5 ? '40,24,12' : '190,150,105'},${.04 + r() * .10})`; x.lineWidth = .6 + r() * 1.6; const y = r() * 512; x.beginPath(); x.moveTo(i * w, y); x.bezierCurveTo(i * w + 60, y + r() * 14 - 7, i * w + 140, y + r() * 14 - 7, i * w + w, y + r() * 8 - 4); x.stroke(); }
    x.fillStyle = 'rgba(10,6,3,.85)'; x.fillRect(i * w - 1.5, 0, 3, 512); for (let y = 24; y < 512; y += 58) for (const q of [10, w - 10]) { x.fillStyle = '#22180f'; x.beginPath(); x.arc(i * w + q, y, 2.6, 0, 7); x.fill(); } }
  for (let j = 0; j < 90; j++) { x.strokeStyle = `rgba(22,16,12,${.05 + r() * .16})`; x.lineWidth = 1 + r() * 7; const y = 60 + r() * 392, a = r() * 2048; x.beginPath(); x.moveTo(a, y); x.lineTo(a + 200 + r() * 900, y + r() * 50 - 25); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function decal(draw, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
  x.globalCompositeOperation = 'destination-out'; let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 900; i++) { x.globalAlpha = r() * .7; x.beginPath(); x.arc(r() * w, r() * h, r() ** 4 * 9, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); }

let env; function environment(renderer) { // small procedural sky so steel has something to reflect
  if (env) return env; const s = new THREE.Scene(), p = new THREE.PMREMGenerator(renderer);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 d; void main(){ vec3 n=normalize(d); vec3 c=mix(vec3(.02,.06,.12),vec3(.36,.52,.72),smoothstep(-.25,.7,n.y)); c+=vec3(.8,.86,.9)*exp(-n.y*n.y*24.)*.5; c+=vec3(6.,5.2,4.2)*smoothstep(.93,.985,dot(n,normalize(vec3(-.55,.62,-.55)))); c+=vec3(1.2,1.4,1.6)*smoothstep(.86,.95,dot(n,normalize(vec3(.7,.6,.4)))); gl_FragColor=vec4(c,1.); }' })));
  env = p.fromScene(s, .02).texture; p.dispose(); return env;
}

export class DemoBox {
  constructor(renderer, color = PALETTE[0]) {
    const g = this.group = new THREE.Group(); this.s = { l: LMAX, h: H0, reefer: 0, open: 0, flat: 0, door: 0, color: new THREE.Color(color) }; this.maxAngle = 2.0; this.cargo = true;
    const half = this.half = new THREE.Vector3(LMAX / 2, H0 / 2, W / 2), E = environment(renderer), mat = (o) => { const m = heroSteel(half, o); m.envMap = E; return m; };
    this.skin = mat({}); this.frame = mat({ inside: false, wear: .95, rough: .58 }); this.zinc = mat({ color: '#b9c1c4', metal: .75, rough: .42, inside: false, wear: .55 }); this.cast = mat({ color: '#6d7479', metal: .35, rough: .6, inside: false, wear: .9 });
    this.rubber = new THREE.MeshStandardMaterial({ color: '#0c0e10', roughness: .85 }); this.dark = new THREE.MeshStandardMaterial({ color: '#0a0d10', roughness: .7 }); this.wood = new THREE.MeshStandardMaterial({ map: plywood(), roughness: .78, envMap: E, envMapIntensity: .35 });
    const add = (geo, m, p = g, x = 0, y = 0, z = 0) => { if (m.userData.u && !geo.attributes.rest) withRest(geo, new THREE.Matrix4().makeTranslation(x, y, z)); const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    const RB = (w, h, d, r = .014) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));
    // side walls and roof share the sheet technique; x is clamped when the length morphs
    const mkSheet = (geo, M, z0) => { geo.applyMatrix4(M); withRest(geo); const o = add(geo, this.skin); o.userData.base = geo.attributes.position.array.slice(); o.userData.z0 = z0; return o; };
    const wh = H0 - .30; this.sheets = [
      mkSheet(pressed(LMAX - .22, wh), new THREE.Matrix4().makeTranslation(0, .02, W / 2 - .062), 1),
      mkSheet(pressed(LMAX - .22, wh), new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, .02, -W / 2 + .062), -1)];
    this.roof = mkSheet(pressed(LMAX - .22, W - .14, { flat: .105, slope: .028, depth: .02 }), new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, H0 / 2 - .055, 0), 0);
    this.end = add(withRest(pressed(W - .24, H0 - .3).applyMatrix4(new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(-LMAX / 2 + .07, .02, 0))), this.skin);
    this.floor = add(new THREE.BoxGeometry(1, .03, W - .12), this.wood); this.under = add(withRest(new THREE.BoxGeometry(1, .10, W - .1), new THREE.Matrix4().makeScale(LMAX, 1, 1)), this.cast);
    this.rails = []; for (const y of [1, -1]) for (const z of [1, -1]) this.rails.push(Object.assign(add(withRest(RB(1, y > 0 ? .075 : .15, .075), new THREE.Matrix4().makeScale(LMAX, 1, 1).setPosition(0, y * (H0 / 2 - .05), z * (W / 2 - .04))), this.frame), { q: [y, z] }));
    // end frames, castings with their oval holes
    this.ends = [1, -1].map((sx) => { const e = new THREE.Group(); g.add(e); for (const z of [1, -1]) add(withRest(RB(.13, H0 - .2, .13), new THREE.Matrix4().makeTranslation(sx * (LMAX / 2 - .07), 0, z * (W / 2 - .066))), this.frame, e, 0, 0, z * (W / 2 - .066)); return e; });
    this.beams = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, y]) => Object.assign(add(withRest(RB(.12, .115, W - .26), new THREE.Matrix4().makeTranslation(sx * (LMAX / 2 - .07), y * (H0 / 2 - .06), 0)), this.frame), { q: [sx, y] }));
    this.corners = []; const oval = new THREE.CapsuleGeometry(.030, .038, 4, 10).rotateZ(Math.PI / 2);
    for (const sx of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) { const c = new THREE.Group(); c.q = [sx, y, z]; g.add(c); add(withRest(RB(.178, .118, .162, .012), new THREE.Matrix4().makeTranslation(sx * (LMAX / 2 - .09), y * (H0 / 2 - .06), z * (W / 2 - .08))), this.cast, c); for (const [p, r] of [[[0, y * .0592, 0], [Math.PI / 2, 0, 0]], [[0, 0, z * .0812], [0, 0, 0]], [[sx * .0892, 0, 0], [0, Math.PI / 2, 0]]]) { const o = add(oval, this.dark, c, ...p); o.rotation.set(...r); o.scale.z = .06; if (p[1]) { o.scale.set(1, .06, 1); o.rotation.set(0, 0, 0); } o.castShadow = false; } this.corners.push(c); }
    this.sill = add(RB(.02, .05, W - .3, .004), this.zinc, g);

    // doors ------------------------------------------------------------------
    const dw = (W - .27) / 2, dh = H0 - .27;
    this.doors = [-1, 1].map((s) => {
      const p = new THREE.Group(), d = new THREE.Group(); g.add(p); p.add(d); const zc = -s * dw / 2, T = new THREE.Matrix4(), R = (x, y, z) => T.makeTranslation(LMAX / 2, y, s * (W / 2 - .135) + z).clone();
      const bar = (w, h, dp, x, y, z, m = this.frame) => add(withRest(RB(w, h, dp, .008), R(x, y, z)), m, d, x, y, z);
      bar(.058, dh, .085, 0, 0, -s * .046); bar(.058, dh, .085, 0, 0, -s * (dw - .046)); bar(.058, .1, dw - .17, 0, dh / 2 - .05, zc); bar(.058, .13, dw - .17, 0, -dh / 2 + .065, zc);
      // pressed panel: wide horizontal swages
      const pg = pressed(dh - .22, dw - .165, { flat: .235, slope: .035, depth: .03 }).applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.PI / 2)).applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2)); withRest(pg, R(0, 0, zc)); add(pg, this.skin, d, -.012, .015, zc);
      // rubber seal
      for (const [h, w, y, z] of [[dh + .03, .03, 0, .012], [dh + .03, .03, 0, -(dw - .004)], [.03, dw, dh / 2 + .004, -dw / 2], [.03, dw, -dh / 2 - .004, -dw / 2]]) add(new THREE.BoxGeometry(.034, h, w), this.rubber, d, -.012, y, s * z);
      // hinges
      for (const y of [-.86, -.30, .30, .86]) { add(withRest(new THREE.CylinderGeometry(.021, .021, .13, 12)), this.zinc, p, .042, y * dh / 2 * 1.02, s * .012); bar(.012, .085, .17, .036, y * dh / 2 * 1.02, -s * .085, this.zinc); }
      // lock rods with cams, guides and handles
      const rods = [.24, .74].map((f) => { const z = -s * dw * f, r = new THREE.Group(); r.position.set(.066, 0, z); d.add(r);
        add(withRest(new THREE.CylinderGeometry(.0175, .0175, dh + .10, 14)), this.zinc, r); for (const y of [1, -1]) { add(withRest(RB(.05, .035, .085, .008)), this.zinc, r, -.008, y * (dh / 2 + .045), 0); bar(.055, .085, .10, .05, y * (dh / 2 - .16), z, this.zinc); bar(.05, .06, .085, .05, y * dh * .17, z, this.zinc); }
        const hl = add(withRest(RB(.014, .034, .43, .006)), this.zinc, r, .026, -.30, -s * .20); hl.castShadow = true; add(withRest(RB(.035, .07, .06, .008)), this.zinc, r, .016, -.30, 0); bar(.045, .06, .05, .045, -.30, z - s * .37, this.cast); return r; });
      return { p, d, rods, s };
    });
    // markings
    const F = "'Vazirmatn Variable',sans-serif", white = 'rgba(232,234,230,.86)';
    this.logo = decal((x, w, h) => { x.fillStyle = white; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = `800 ${h * .62}px 'Vazirmatn Variable',Arial,sans-serif`; x.fillText(BRAND.en, 10, h * .55); x.textAlign = 'right'; x.font = `900 ${h * .70}px ${F}`; x.fillText(BRAND.fa, w - 14, h * .44); }, 2048, 300);
    this.marks = [1, -1].map((s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(6.4, .94), this.logo); m.position.set(0, .28, s * (W / 2 - .0225)); if (s < 0) m.rotation.y = Math.PI; g.add(m); return m; });
    const code = decal((x, w, h) => { x.fillStyle = white; x.textAlign = 'center'; x.font = `800 ${h * .30}px 'Vazirmatn Variable',Arial`; x.fillText(BRAND.en, w / 2, h * .36); x.font = `900 ${h * .34}px ${F}`; x.fillText(BRAND.fa, w / 2, h * .80); }, 640, 380);
    const dm = new THREE.Mesh(new THREE.PlaneGeometry(.60, .36), code); dm.rotation.y = Math.PI / 2; dm.position.set(.0215, .74, -dw * .49); this.doors[1].d.add(dm); this.doorMark = dm;
    const warn = decal((x, w, h) => { x.fillStyle = '#d9b23c'; for (let i = -h; i < w; i += h * .9) { x.beginPath(); x.moveTo(i, h); x.lineTo(i + h * .45, h); x.lineTo(i + h * 1.45, 0); x.lineTo(i + h, 0); x.fill(); } }, 512, 40); const wm = new THREE.Mesh(new THREE.PlaneGeometry(W - .5, .07), warn); wm.rotation.y = Math.PI / 2; g.add(wm); this.warn = wm;

    // reefer unit, tarpaulin bows, cargo
    this.unit = new THREE.Group(); g.add(this.unit); add(withRest(RB(.34, 2.2, W - .28, .04)), this.zinc, this.unit, -.14, .02, 0); for (const [y, r] of [[.52, .42], [.52, .42]]) { const f = add(new THREE.CylinderGeometry(r, r, .03, 32).rotateZ(Math.PI / 2), this.dark, this.unit, -.322, y, (y === .52 ? .48 : -.48) * (this._f = -(this._f || 1))); void f; } for (let i = 0; i < 9; i++) add(new THREE.BoxGeometry(.02, .045, 1.7), this.dark, this.unit, -.322, -.25 - i * .085, 0);
    this.bows = Array.from({ length: 8 }, () => add(withRest(new THREE.CylinderGeometry(.022, .022, W - .1, 10).rotateX(Math.PI / 2)), this.zinc));
    this.pipes = [[-.62, .5], [.62, .5], [0, 1.45]].map(([z, y]) => { const m = add(withRest(new THREE.CylinderGeometry(.56, .56, 9.4, 36, 1, true).rotateZ(Math.PI / 2)), this.cast); m.q = [z, y]; return m; });
    const cardC = document.createElement('canvas'); cardC.width = cardC.height = 256; { const x = cardC.getContext('2d'); x.fillStyle = '#a97f52'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(${i % 2 ? '70,44,20' : '230,196,150'},.05)`; x.fillRect(Math.random() * 256, Math.random() * 256, 60, 1.5); } x.fillStyle = 'rgba(214,190,150,.75)'; x.fillRect(0, 110, 256, 34); x.strokeStyle = 'rgba(50,30,14,.8)'; x.lineWidth = 5; x.strokeRect(0, 0, 256, 256); } const ct = new THREE.CanvasTexture(cardC); ct.colorSpace = THREE.SRGBColorSpace; const card = new THREE.MeshStandardMaterial({ map: ct, roughness: .9 });
    this.crates = []; for (let k = 0; k < 5; k++) for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const m = add(new RoundedBoxGeometry(.70, .60, .68, 1, .012), card); m.q = [k, j, i]; m.rotation.y = ((i * 7 + j * 5 + k * 3) % 5 - 2) * .012; this.crates.push(m); }
    this.layout(true);
  }

  layout(force) {
    const s = this.s, l = s.l, h = s.h, hy = h / H0, y0 = -h / 2, side = 1 - s.flat;
    this.half.set(l / 2, h / 2, W / 2); this.skin.color.copy(s.color).multiplyScalar(s.reefer > .5 ? .74 : .66); this.frame.color.copy(s.color).multiplyScalar(s.reefer > .5 ? .62 : .50); this.skin.userData.u.uWear.value = 1 - s.reefer * .7;
    const key = l.toFixed(3) + s.reefer.toFixed(3);
    if (force || key !== this.key) { this.key = key; const lim = l / 2 - .11, k = 1 - s.reefer * .85;
      for (const o of [...this.sheets, this.roof]) { const p = o.geometry.attributes.position, b = o.userData.base, z0 = o.userData.z0; for (let i = 0; i < p.count; i++) { p.array[i * 3] = clamp(b[i * 3], -lim, lim); if (z0) p.array[i * 3 + 2] = z0 * (W / 2 - .026 - (W / 2 - .026 - Math.abs(b[i * 3 + 2])) * k); } p.needsUpdate = true; o.geometry.attributes.rest.array.set(p.array); o.geometry.attributes.rest.needsUpdate = true; o.geometry.computeBoundingSphere(); } }
    for (const o of this.sheets) { o.visible = side > .02; o.scale.y = hy * side; o.position.y = -(1 - side) * h * .46; }
    const rf = (1 - s.open) * side; this.roof.visible = rf > .02; this.roof.scale.x = rf; this.roof.position.set(-(l / 2) * (1 - rf), (h - H0) / 2, 0);
    this.end.position.x = (LMAX - l) / 2; this.end.scale.y = hy; this.end.visible = !(this.through && s.door > .02);
    this.floor.scale.x = l - .2; this.floor.position.y = y0 + .165; this.under.scale.x = l - .1; this.under.position.y = y0 + .09;
    for (const r of this.rails) { r.scale.x = l - .3; r.position.set(0, r.q[0] * (h / 2 - (r.q[0] > 0 ? .042 : .078)), r.q[1] * (W / 2 - .04)); r.visible = r.q[0] < 0 || side > .3; }
    this.ends.forEach((e, i) => { e.position.x = (i ? -1 : 1) * (l / 2 - .07); e.scale.y = hy; }); for (const b of this.beams) b.position.set(b.q[0] * (l / 2 - .07), b.q[1] * (h / 2 - .06), 0);
    for (const c of this.corners) c.position.set(c.q[0] * (l / 2 - .088), c.q[1] * (h / 2 - .058), c.q[2] * (W / 2 - .08)); this.sill.position.set(l / 2 - .02, y0 + .15, 0); this.warn.position.set(l / 2 - .0085, h / 2 - .06, 0); this.warn.visible = s.reefer < .5;

    // door movement: rods unlock first, then the first leaf, then the second; heavy, with a small settle
    const k = s.door, lock = ss(0, .24, k), swing = (a, b) => { const x = clamp((k - a) / (b - a), 0, 1), e = x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; return e + Math.sin(clamp((x - .72) / .28, 0, 1) * Math.PI * 2) * .012 * (1 - x); };
    const A = [swing(.32, 1), swing(.18, .86)];
    this.doors.forEach((d, i) => { d.p.visible = side > .3; d.p.position.set(l / 2 - .055, .008, d.s * (W / 2 - .135)); d.p.scale.y = hy; d.p.rotation.y = -d.s * A[i] * this.maxAngle; d.rods.forEach((r, j) => { r.rotation.y = d.s * ss(j * .05, .19 + j * .05, k) * (1 - ss(.30, .6, k) * .75) * 1.75; }); });
    this.jolt = Math.sin(lock * Math.PI) * .004 + Math.sin(clamp((k - .2) / .7, 0, 1) * Math.PI) * .012; this.opened = Math.max(...A);
    const mk = 1 - s.flat; for (const m of this.marks) { m.visible = mk > .5; m.scale.setScalar(Math.min(1, l / 9)); }
    this.logo.color.set(s.reefer > .5 ? '#0b2a52' : '#fff'); this.doorMark.material.color.copy(this.logo.color);
    this.unit.visible = s.reefer > .05; this.unit.position.x = -l / 2 + .06; this.unit.scale.set(Math.max(.01, s.reefer), 1, 1);
    this.bows.forEach((b, j) => { b.visible = s.open > .5; b.position.set(-l / 2 + (j + .6) * l / 8.2, h / 2 - .05 + .02, 0); });
    this.pipes.forEach((p) => { p.visible = s.flat > .3; p.scale.setScalar(Math.max(.01, s.flat)); p.position.set(.1, y0 + .18 + p.q[1] + .06, p.q[0]); });
    const on = this.cargo && (k > .02 || s.open > .3) && s.flat < .3; for (const c of this.crates) { const [a, j, i] = c.q; c.visible = on && l / 2 - .8 - a * .74 > -l / 2 + .4; c.position.set(l / 2 - .85 - a * .74 - (j === 2 && a === 0 ? .5 : 0), y0 + .185 + .30 + j * .605, (i - 1) * .715); if (j === 2 && (a === 0)) c.visible = false; }
  }
  setEnv(v) { for (const m of [this.skin, this.frame, this.zinc, this.cast]) m.envMapIntensity = v; this.wood.envMapIntensity = v * .4; }
}
export { ACCENT };
