import * as THREE from 'three';
import { Kit, steel, PALETTE, glowPoints } from './kit.js';
import { at, LENGTH } from '../voyage.js';
import { CONT } from './ship.js';
import { ACCENT } from '../config.js';

const EDGE = -3.7, TOP = 1.15; // quay face and level, relative to the docked ship
/** cast slabs with joints, stains and worn aggregate; keeps its grain at any distance */
function concrete(map) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: .93 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vG; float ch(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
      float cn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(ch(i),ch(i+vec2(1,0)),f.x),mix(ch(i+vec2(0,1)),ch(i+1.),f.x),f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec2 sl=vG/3.; vec2 id=floor(sl), e=abs(fract(sl)-.5)*3.; float w=max(.022,fwidth(vG.x)*.6); float jt=smoothstep(1.5-w*2.2,1.5-w*.6,max(e.x,e.y));
      float n=cn(vG*.35)*.5+cn(vG*1.3)*.28+cn(vG*5.1)*.14+cn(vG*17.)*.08; float wet=smoothstep(.56,.74,cn(vG*vec2(.16,.30)+7.)*.7+n*.3);
      diffuseColor.rgb*=(.70+.60*n)*(.90+.20*ch(id))*(1.-.42*jt); diffuseColor.rgb*=mix(1.,.62,wet); float crack=smoothstep(.035,.0,abs(cn(vG*.9+3.)-.5))*step(.72,ch(id+5.)); diffuseColor.rgb*=1.-.35*crack;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.66,wet);');
  };
  return m;
}
export class Port {
  constructor(ship) {
    const e = at(LENGTH), G = this.group = new THREE.Group(); G.position.set(e.x, 0, e.z);
    this.slot = ship.slot8.clone();
    const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(91);

    // apron: painted concrete drawn once on a canvas
    const c = document.createElement('canvas'); c.width = 4096; c.height = 1024; const x = c.getContext('2d'); x.scale(2, 2); // 260 x 65 units
    const U = 2048 / 260; x.fillStyle = '#3d4348'; x.fillRect(0, 0, 2048, 512);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '190,200,205'},${rnd() * .05})`; x.fillRect(rnd() * 2048, rnd() * 512, rnd() * 160, rnd() * 26); }
    x.fillStyle = 'rgba(0,0,0,.22)'; for (let i = 0; i < 260; i += 6) x.fillRect(i * U, 0, 1, 512); for (let j = 0; j < 65; j += 6) x.fillRect(0, j * U, 2048, 1);
    x.fillStyle = '#4b5257'; x.fillRect(0, 512 - 1.0 * U, 2048, U); x.fillStyle = '#c9a24a'; x.fillRect(0, 512 - 1.25 * U, 2048, 2);
    x.fillStyle = '#23282c'; for (const z of [1.7, 9.3]) x.fillRect(0, 512 - z * U, 2048, 3);                // crane rails
    x.fillStyle = 'rgba(230,232,228,.65)'; for (const z of [3.2, 5.0, 6.8]) for (let i = 0; i < 260; i += 3) x.fillRect(i * U, 512 - z * U, 1.5 * U, 1.4);
    x.fillStyle = '#33393e'; for (const z of [13, 24, 35, 46]) x.fillRect(0, 512 - z * U, 2048, 2.8 * U);
    // painted ground plan: lane arrows, crossings, bay numbers' boxes, hatch zones, tyre marks
    const zy = (z) => 512 - z * U; x.lineCap = 'round';
    for (let i = 0; i < 70; i++) { const X = rnd() * 2048, z = [3.6, 4.4, 5.4, 6.2, 12, 14.4, 23.2, 25.6][Math.floor(rnd() * 8)], L = 60 + rnd() * 240; x.strokeStyle = `rgba(8,10,12,${.10 + rnd() * .16})`; x.lineWidth = 1.1; for (const o of [0, 2.2]) { x.beginPath(); x.moveTo(X, zy(z) + o); x.bezierCurveTo(X + L * .3, zy(z) + o, X + L * .6, zy(z) + o + (rnd() - .5) * 9, X + L, zy(z) + o + (rnd() - .5) * 5); x.stroke(); } }
    x.fillStyle = 'rgba(232,234,230,.62)'; for (const [z, d] of [[4.1, -1], [5.9, 1]]) for (let i = 9; i < 260; i += 22) { const X = i * U, Y = zy(z); x.fillRect(X - 6, Y - .6, 12, 1.2); x.beginPath(); x.moveTo(X + d * 11, Y); x.lineTo(X + d * 5, Y - 3); x.lineTo(X + d * 5, Y + 3); x.fill(); }
    for (let i = 20; i < 260; i += 41) for (let j = 0; j < 7; j++) x.fillRect((i + j * .62) * U, zy(7.4), .34 * U, 4.6 * U);
    x.strokeStyle = 'rgba(214,176,84,.72)'; x.lineWidth = 1; for (let i = 2; i < 258; i += 16) { x.strokeRect(i * U, zy(11.6), 11 * U, 1.7 * U); x.save(); x.beginPath(); x.rect(i * U, zy(11.6), 3 * U, 1.7 * U); x.clip(); for (let j = -2; j < 5; j += .5) { x.beginPath(); x.moveTo((i + j) * U, zy(11.6)); x.lineTo((i + j + 1.7) * U, zy(9.9)); x.stroke(); } x.restore(); }
    for (const z of [17.2, 28.2, 39.2]) for (let i = 1; i < 260; i += 2.02) { x.strokeStyle = 'rgba(225,228,224,.20)'; x.lineWidth = .7; x.strokeRect(i * U, zy(z + 3.7), 1.9 * U, 3 * U); }
    for (let i = 0; i < 90; i++) { const g = x.createRadialGradient(0, 0, 0, 0, 0, 1), r = 4 + rnd() * 15; g.addColorStop(0, `rgba(6,8,10,${.16 + rnd() * .2})`); g.addColorStop(1, 'rgba(6,8,10,0)'); x.save(); x.translate(rnd() * 2048, zy(1 + rnd() * 34)); x.scale(r * 1.8, r); x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore(); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 65).rotateX(-Math.PI / 2), concrete(tex));
    ground.position.set(-68, TOP, EDGE - 32.5); ground.receiveShadow = true; G.add(ground);

    const k = new Kit();
    k.box(260, 2.4, .5, -68, TOP - 1.2, EDGE - .24, '#596167'); k.box(260, .1, .35, -68, TOP + .05, EDGE - .2, '#b9a56a');
    for (let i = -196; i <= 58; i += 4) { k.box(.5, 1.2, .34, i, TOP - .7, EDGE + .1, '#12171a'); k.cyl(.13, .16, .28, i + 2, TOP + .15, EDGE - .5, '#c9a24a'); }
    // sheds
    for (const [sx, sz, w, d] of [[-74, -40, 34, 13], [34, -43, 40, 14], [-126, -40, 40, 12]]) { k.box(w, 3.2, d, sx, TOP + 1.6, sz, '#68747b'); k.box(w * 1.01, .1, .3, sx, TOP + 3.3, sz, '#9aa5aa'); for (let i = -w / 2 + 2; i < w / 2; i += 3) k.box(.9, .06, d * .7, sx + i, TOP + 3.23, sz, '#8b979d'); }
    // trucks waiting under the cranes
    for (let i = 0; i < 9; i++) { const X = -44 + i * 10.6 + rnd() * 3, Z = EDGE - (i % 2 ? 4.1 : 5.9); k.box(1.86, .42, .41, X, TOP + .42, Z, PALETTE[[0, 2, 3, 5, 4][i % 5]]); k.box(2.3, .1, .36, X - .1, TOP + .14, Z, '#14181b'); k.box(.42, .42, .4, X - 1.25, TOP + .32, Z, '#d9dee0'); }
    // quay furniture: ladders, power boxes, bins, light masts, cones, parked reach stackers, hatch covers landed on the apron
    for (let i = -190; i < 56; i += 8) { k.box(.32, 1.6, .05, i + 1, TOP - .9, EDGE + .05, '#c9a24a'); k.box(.5, .34, .3, i + 4.4, TOP + .17, EDGE - 1.15, '#9fb0b8'); k.box(.42, .02, .22, i + 4.4, TOP + .35, EDGE - 1.15, '#d5dde0'); }
    for (let i = -190; i <= 52; i += 12) for (const [dx, z] of [[0, -11.2], [6, -22.3], [3, -33.4]]) { const X = i + dx, Z = EDGE + z; k.cyl(.07, .12, 3.5, X, TOP + 1.75, Z, '#aeb9be', 0, 8); k.box(1.5, .07, .12, X, TOP + 3.5, Z, '#c8d0d3'); for (const e of [-.6, 0, .6]) k.box(.3, .1, .26, X + e, TOP + 3.46, Z, '#e8e4d2'); k.box(.6, .4, .6, X, TOP + .2, Z, '#d0a63f'); }
    for (const X of [-61, -27, -4, 18.5, 41]) for (let j = 0; j < 3; j++) { const Z = EDGE - 10.75; k.box(3.3, .1, 1.35, X + (j % 2) * .1, TOP + .08 + j * .14, Z + j * .05, ['#7a4436', '#8a4d3b', '#6d3d31'][j]); for (let r = -1.3; r < 1.4; r += .65) k.box(.06, .05, 1.3, X + r, TOP + .15 + j * .14, Z + j * .05, '#5a3229'); }
    for (const [X, Z, a] of [[-19, -8.1, .3], [12, -14.2, 2.8], [33, -8.4, .1], [-48, -14, 3.0]]) { const g2 = new Kit(); g2.box(1.9, .5, .85, 0, .42, 0, '#d98a2b'); g2.box(.55, .5, .6, -.35, .85, 0, '#20282e'); g2.box(.5, .04, .55, -.35, 1.12, 0, '#e9e4d8'); for (const e of [-.62, .62]) for (const s of [-.42, .42]) g2.cyl(.24, .24, .2, e, .24, s, '#14181b', [Math.PI / 2, 0, 0], 14); g2.beam([-.7, 1.2, .1], [1.6, 1.5, .1], .16, '#d98a2b'); g2.box(.2, .12, 1.7, 1.65, 1.35, .1, '#c9a24a'); k.add(new THREE.BufferGeometry().copy(g2.geometry()), '#fff', { p: [X, TOP, EDGE + Z], r: [0, a, 0] }); const src = g2.geometry().attributes.color, dst = k.g[k.g.length - 1].attributes.color; dst.copyArray(src.array); }
    for (let i = 0; i < 26; i++) { const X = -60 + rnd() * 110, Z = EDGE - (2.1 + rnd() * .6); k.cyl(.02, .09, .22, X, TOP + .11, Z, '#e8703a', 0, 8); }
    for (let i = 0; i < 16; i++) { const X = -78 + i * 8.3 + rnd() * 4, Z = EDGE - 13.4 - (i % 3 === 0 ? 11 : 0), d = i % 2 ? 1 : -1; k.box(2.3, .09, .34, X, TOP + .16, Z, '#1a1f23'); k.box(.44, .44, .4, X - d * 1.28, TOP + .34, Z, i % 4 ? '#dfe4e5' : '#8d2f22'); k.box(.10, .16, .36, X - d * 1.46, TOP + .46, Z, '#0e181f'); if (i % 3) k.box(1.86, .42, .41, X + .04 * d, TOP + .43, Z, PALETTE[[0, 2, 3, 4, 5][i % 5]]); }
    // rubber-tyred gantries straddling the stacks
    for (const [X, z0] of [[-46, -17.2], [-15, -17.2], [16, -17.2], [43, -17.2], [-30, -28.2], [4, -28.2], [30, -28.2]]) { const Z = EDGE + z0 + 3.7 - 1.35 - 2.35, A = '#d8b04a', B2 = '#b58f36', zf = Z + 2.3, zb = Z - 2.3, H = 3.5; for (const sx of [-1.25, 1.25]) { for (const z of [zf, zb]) { k.box(.2, H, .2, X + sx, TOP + H / 2, z, A); k.box(.5, .3, .26, X + sx, TOP + .16, z, '#171c20'); } k.box(.24, .3, 4.9, X + sx, TOP + H, Z, A); k.beam([X + sx, TOP + .8, zb], [X + sx, TOP + H, zb + 1.2], .08, B2); } for (const z of [zf, zb]) { k.box(2.7, .22, .2, X, TOP + H, z, A); k.box(2.7, .14, .14, X, TOP + .55, z, B2); } k.box(2.3, .24, .8, X, TOP + H + .22, Z + .5, '#4a565d'); k.box(.5, .42, .5, X + .7, TOP + H - .2, Z + 1.0, '#e9e4d8'); k.box(.8, .4, .5, X + 1.25, TOP + .85, zb - .3, '#6d7a80'); }
    G.add(k.mesh(steel({ grime: .5, plate: .35 })));

    // yard stacks
    const im = [], inst = steel({ ribs: 44, grime: .5, vertexColors: false, frame: .028 });
    for (const z0 of [-17.2, -28.2, -39.2]) for (let b = -52; b <= 28; b++) {
      if (b % 7 === 0 || (z0 < -39 && ((b > -44 && b < -10) || b > 6))) continue; const col = rnd();
      for (let r = 0; r < 6; r++) { const T = Math.floor(rnd() * 4.3); for (let t = 0; t < T; t++) im.push([b * 2.02, TOP + CONT.h * (t + .5), z0 - 3.4 + r * .47, rnd() < .5 ? Math.floor(col * 6) : Math.floor(rnd() * 6)]); }
    }
    this.yard = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), inst, im.length); this.yardN = im.length;
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), cc = new THREE.Color();
    im.sort(() => rnd() - .5).forEach((o, i) => { this.yard.setMatrixAt(i, M.compose(new THREE.Vector3(o[0], o[1], o[2]), q, new THREE.Vector3(CONT.l, CONT.h, CONT.w))); this.yard.setColorAt(i, cc.set(o[3] === 1 ? '#a34a2c' : PALETTE[o[3]]).multiplyScalar(.75 + rnd() * .25)); });
    this.yard.castShadow = this.yard.receiveShadow = true; G.add(this.yard);

    // ship-to-shore gantries ------------------------------------------------
    const crane = () => { const g = new Kit(), A = '#cfd8dc', B = '#8fa0aa', zf = -1.7, zb = -9.3, H = 9.2;
      for (const sx of [-2.1, 2.1]) { for (const z of [zf, zb]) { g.box(.36, H, .36, sx, H / 2, z, A); g.box(.9, .4, .5, sx, .2, z, '#2a3136'); } g.box(.3, .34, 8, sx, H, (zf + zb) / 2, A); g.beam([sx, .6, zb], [sx, H * .72, zf], .14, B); g.box(.26, .26, 7.6, sx, H * .45, (zf + zb) / 2, A); }
      for (const z of [zf, zb]) g.box(4.4, .34, .34, 0, H, z, A);
      g.box(4.2, .3, .3, 0, H * .45, zb, A);
      for (const s of [-.42, .42]) { g.box(.17, .36, 21, s, H + .5, -3.7, A); }
      for (let z = -14; z <= 6.6; z += 1.05) { g.box(.86, .08, .08, 0, H + .66, z, B); g.beam([-.42, H + .66, z], [.42, H + .66, z + 1.05], .05, B); }
      for (const s of [-.42, .42]) { g.beam([s, H + 1.02, -14], [s, H + 1.02, 6.6], .035, '#e4e9eb'); g.box(.24, .03, 20.6, s * 1.75, H + .5, -3.7, '#7b8a92'); g.beam([s * 2.05, H + .86, -14], [s * 2.05, H + .86, 6.6], .025, '#d9b34e'); } for (let i = 0; i < 9; i++) g.box(.5, .03, .18, -2.1 - .32 * (i % 2), .8 + i * .95, zb, '#d9b34e'); g.box(.9, .06, .9, 0, H + 4.25, zf - .6, '#d9b34e'); for (const z of [zf, zb]) for (const sx of [-2.1, 2.1]) { g.box(1.5, .22, .3, sx, .32, z, '#d9b34e'); for (const e of [-.5, -.17, .17, .5]) g.cyl(.12, .12, .2, sx + e, .12, z, '#15191c', [Math.PI / 2, 0, 0], 10); } for (let i = -1; i <= 1; i++) g.box(.5, .12, .5, i * .7, H + 1.76, zb - 1.4, '#59666d');
      g.box(2.4, 1.2, 3.0, 0, H + 1.0, zb - 1.4, '#e8e0d0'); g.box(1.6, .1, 2.2, 0, H + 1.65, zb - 1.4, '#7f8c93');  // machine house
      g.beam([-.3, H + .5, zf], [0, H + 4.2, zf - .6], .16, A); g.beam([.3, H + .5, zf], [0, H + 4.2, zf - .6], .16, A);
      for (const z of [5.8, 2]) g.beam([0, H + 4.2, zf - .6], [0, H + .7, z], .06, B); g.beam([0, H + 4.2, zf - .6], [0, H + .7, zb], .06, B);
      return g.geometry(); };
    const cg = crane(), cm = steel({ grime: .3 });
    this.cranes = [-34, -11.5, this.slot.x, 26, 50, -58, -84].map((X) => { const m = new THREE.Mesh(cg, cm); m.position.set(X, TOP, EDGE); m.castShadow = m.receiveShadow = true; G.add(m); return m; });
    // working trolley, cables, spreader
    this.trolley = new THREE.Group(); const tk = new Kit(); tk.box(1.1, .35, 1.0, 0, 0, 0, '#33424f'); tk.box(.5, .5, .5, .75, -.3, 0, '#e8e0d0'); this.trolley.add(tk.mesh(cm)); G.add(this.trolley);
    this.spreader = new THREE.Group(); const sk = new Kit(); sk.box(1.9, .1, .1, 0, 0, .15, '#c9a24a'); sk.box(1.9, .1, .1, 0, 0, -.15, '#c9a24a'); sk.box(.12, .1, .44, .9, 0, 0, '#c9a24a'); sk.box(.12, .1, .44, -.9, 0, 0, '#c9a24a'); this.spreader.add(sk.mesh(cm)); G.add(this.spreader);
    this.cables = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(.035, 1, .035), new THREE.MeshBasicMaterial({ color: '#0c1216' })); G.add(m); return m; });
    const om = steel({ ribs: 44, grime: .25, vertexColors: false, frame: .03, color: ACCENT }); om.emissive.set(ACCENT); om.emissiveIntensity = .22;
    this.box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), om); this.box.scale.set(CONT.l, CONT.h, CONT.w); this.box.castShadow = true; G.add(this.box);

    // lights ------------------------------------------------------------------
    const L = [], W = '#ffcf8f', pools = [];
    for (let i = -190; i <= 52; i += 12) { L.push([i, TOP + 3.6, EDGE - 11.2, 3.2, W]); pools.push([i, EDGE - 11.2, 8]); L.push([i + 6, TOP + 3.6, EDGE - 22.3, 2.6, W]); pools.push([i + 6, EDGE - 22.3, 7.5]); L.push([i + 3, TOP + 3.6, EDGE - 33.4, 2.4, '#fff0d8']); pools.push([i + 3, EDGE - 33.4, 7]); L.push([i, TOP + .4, EDGE - .5, .8, W]); L.push([i + 6, TOP + .4, EDGE - .5, .8, W]); }
    for (const c2 of this.cranes) { const X = c2.position.x; for (const z of [5.6, 2.6, -.4, -5, -9]) { L.push([X - .5, TOP + 9.4, EDGE + z, 1.7, '#fff3dc'], [X + .5, TOP + 9.4, EDGE + z, 1.7, '#fff3dc']); } L.push([X, TOP + 13.6, EDGE - 2.3, 2.2, '#ff3a28', .3 + Math.abs(X % 1)]); pools.push([X, EDGE - 5.4, 7.5]); }
    this.lamps = glowPoints(L); G.add(this.lamps);
    const pg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 1 } },
      vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 v; uniform float uOn; void main(){ float d=dot(v,v); gl_FragColor=vec4(vec3(1.,.70,.38)*.34*exp(-d*3.6)*smoothstep(1.,.6,d)*uOn,1.); }' });
    const pi = new THREE.InstancedMesh(pg, pm, pools.length); pools.forEach((p, i) => pi.setMatrixAt(i, M.compose(new THREE.Vector3(p[0], TOP + .06, p[1]), q, new THREE.Vector3(p[2] * 2, 1, p[2] * 2)))); pi.renderOrder = 5; pi.frustumCulled = false; G.add(pi); this.pools = pm;
    this.pt = [new THREE.PointLight('#ffd9a0', 0, 34, 1.3), new THREE.PointLight('#ffd9a0', 0, 34, 1.3)]; this.pt[0].position.set(-11, 11, 0); this.pt[1].position.set(8, 11, 0); G.add(...this.pt);
    this.lift = 0; this.world = new THREE.Vector3();
  }

  /** k: 0 on deck → 1 hanging in front of the viewer. target: world point where the form will open. */
  update(t, vis, lights, px, k) {
    this.group.visible = vis; if (!vis) return;
    this.lamps.material.uniforms.uOn.value = lights; this.lamps.material.uniforms.uPx.value = px; this.lamps.material.uniforms.uTime.value = t; this.pools.uniforms.uOn.value = lights;
    this.pt.forEach((p) => (p.intensity = lights * 90));
    const ss = (a, b, x) => { x = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
    const lower = ss(0, .22, k), up = ss(.26, .52, k), s = this.slot;
    const topY = TOP + 9.2, zR = s.z, hook = THREE.MathUtils.lerp(topY - 1.4, s.y + .28, lower);
    let y = THREE.MathUtils.lerp(s.y, topY - 1.9, up);
    this.box.position.set(s.x, y, zR);
    this.box.rotation.set(0, Math.sin(t * .7) * .04 * up, 0);
    this.trolley.position.set(s.x, topY + .1, zR);
    const hy = up > 0 ? Math.min(y + .28, topY - 1.4) : hook; this.spreader.position.set(s.x, hy, zR); this.spreader.visible = true;
    this.cables.forEach((c, i) => { const h = topY - hy; c.scale.y = h; c.position.set(s.x + (i % 2 ? .6 : -.6), hy + h / 2, zR + (i > 1 ? .14 : -.14)); });
  }
}
