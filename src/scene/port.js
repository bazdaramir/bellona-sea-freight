import * as THREE from 'three';
import { Kit, steel, PALETTE, glowPoints } from './kit.js';
import { at, LENGTH } from '../voyage.js';
import { CONT } from './ship.js';
import { ACCENT } from '../config.js';

const EDGE = -3.7, TOP = 1.15; // quay face and level, relative to the docked ship
export class Port {
  constructor(ship) {
    const e = at(LENGTH), G = this.group = new THREE.Group(); G.position.set(e.x, 0, e.z);
    this.slot = ship.slot8.clone();
    const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(91);

    // apron: painted concrete drawn once on a canvas
    const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const x = c.getContext('2d'); // 260 x 65 units
    const U = 2048 / 260; x.fillStyle = '#3d4348'; x.fillRect(0, 0, 2048, 512);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '190,200,205'},${rnd() * .05})`; x.fillRect(rnd() * 2048, rnd() * 512, rnd() * 160, rnd() * 26); }
    x.fillStyle = 'rgba(0,0,0,.22)'; for (let i = 0; i < 260; i += 6) x.fillRect(i * U, 0, 1, 512); for (let j = 0; j < 65; j += 6) x.fillRect(0, j * U, 2048, 1);
    x.fillStyle = '#4b5257'; x.fillRect(0, 512 - 1.0 * U, 2048, U); x.fillStyle = '#c9a24a'; x.fillRect(0, 512 - 1.25 * U, 2048, 2);
    x.fillStyle = '#23282c'; for (const z of [1.7, 9.3]) x.fillRect(0, 512 - z * U, 2048, 3);                // crane rails
    x.fillStyle = 'rgba(230,232,228,.65)'; for (const z of [3.2, 5.0, 6.8]) for (let i = 0; i < 260; i += 3) x.fillRect(i * U, 512 - z * U, 1.5 * U, 1.4);
    x.fillStyle = '#33393e'; for (const z of [13, 24, 35, 46]) x.fillRect(0, 512 - z * U, 2048, 2.8 * U);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 65).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: .95 }));
    ground.position.set(-68, TOP, EDGE - 32.5); ground.receiveShadow = true; G.add(ground);

    const k = new Kit();
    k.box(260, 2.4, .5, -68, TOP - 1.2, EDGE - .24, '#596167'); k.box(260, .1, .35, -68, TOP + .05, EDGE - .2, '#b9a56a');
    for (let i = -196; i <= 58; i += 4) { k.box(.5, 1.2, .34, i, TOP - .7, EDGE + .1, '#12171a'); k.cyl(.13, .16, .28, i + 2, TOP + .15, EDGE - .5, '#c9a24a'); }
    // sheds
    for (const [sx, sz, w, d] of [[-74, -40, 34, 13], [34, -43, 40, 14], [-126, -40, 40, 12]]) { k.box(w, 3.2, d, sx, TOP + 1.6, sz, '#68747b'); k.box(w * 1.01, .1, .3, sx, TOP + 3.3, sz, '#9aa5aa'); for (let i = -w / 2 + 2; i < w / 2; i += 3) k.box(.9, .06, d * .7, sx + i, TOP + 3.23, sz, '#8b979d'); }
    // trucks waiting under the cranes
    for (let i = 0; i < 9; i++) { const X = -44 + i * 10.6 + rnd() * 3, Z = EDGE - (i % 2 ? 4.1 : 5.9); k.box(1.86, .42, .41, X, TOP + .42, Z, PALETTE[[0, 2, 3, 5, 4][i % 5]]); k.box(2.3, .1, .36, X - .1, TOP + .14, Z, '#14181b'); k.box(.42, .42, .4, X - 1.25, TOP + .32, Z, '#d9dee0'); }
    G.add(k.mesh(steel({ grime: .5 })));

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
