import * as THREE from 'three';
import { Kit, steel } from './kit.js';
import { at, segs, BUOY_GAP } from '../voyage.js';
import { ACCENT } from '../config.js';

export class Buoys {
  constructor() {
    this.group = new THREE.Group(); this.items = [];
    const S = segs[3]; this.d = [0, 1, 2, 3, 4].map((i) => S.d0 + 2 + i * BUOY_GAP);
    const k = new Kit(), A = '#d9dee0', B = '#33424f';
    k.cyl(1.05, .92, .55, 0, .2, 0, B, 0, 24); k.cyl(1.08, 1.08, .12, 0, .42, 0, '#8a949e', 0, 24); k.cyl(.9, .9, .06, 0, .5, 0, '#55636e', 0, 24);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4; k.beam([Math.cos(a) * .72, .5, Math.sin(a) * .72], [Math.cos(a) * .22, 2.5, Math.sin(a) * .22], .07, A); const b = a + Math.PI / 2; k.beam([Math.cos(a) * .52, 1.3, Math.sin(a) * .52], [Math.cos(b) * .52, 1.3, Math.sin(b) * .52], .05, A); }
    k.cyl(.3, .3, .1, 0, 2.5, 0, A); k.cyl(.17, .21, .3, 0, 2.62, 0, '#2a3741', 0, 16);
    // float collar in painted segments, fenders, lifting eyes, solar panels, vent
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; k.box(.17, .05, .5, Math.cos(a) * .97, .49, Math.sin(a) * .97, i % 2 ? '#dfe4e4' : '#2f4354', [0, -a, 0]); }
    k.add(new THREE.TorusGeometry(1.08, .07, 8, 40).rotateX(Math.PI / 2), '#171c20', { p: [0, .3, 0] });
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4 + Math.PI / 4; k.box(.05, .34, .46, Math.cos(a) * .50, 1.75, Math.sin(a) * .50, '#16324e', [0, -a, .55]); k.box(.03, .38, .50, Math.cos(a) * .47, 1.73, Math.sin(a) * .47, '#cfd6d8', [0, -a, .55]); k.cyl(.05, .05, .14, Math.cos(a) * .72, .58, Math.sin(a) * .72, '#d0a63f', 0, 10); }
    k.box(.34, .22, .28, .28, .64, -.3, '#7d8a92'); k.cyl(.09, .09, .16, -.35, .6, .3, '#b9c2c5', 0, 12);
    const geo = k.geometry(), mat = steel({ grime: .35 });
    this.d.forEach((d, i) => {
      const r = at(d), g = new THREE.Group(); g.position.set(r.x, 0, r.z + 8.4); g.rotation.y = i;
      const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.scale.setScalar(1.5); g.add(m);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(.24, 20, 14), new THREE.MeshBasicMaterial({ color: '#55636e' })); cap.position.y = 4.2; cap.scale.setScalar(1.4); g.add(cap);
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(19, 19).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { uOn: { value: 0 }, uT: { value: 0 }, uS: { value: i } },
        vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `varying vec2 v; uniform float uOn,uT,uS; void main(){ float d=length(v); float w=0.;
          for(int i=0;i<3;i++){ float k=fract(uT*.22+float(i)/3.+uS*.3); w+=smoothstep(.022,.0,abs(d-k*.85-.13))*(1.-k)*(1.-k); }
          float foam=smoothstep(.05,.0,abs(d-.155))*.5; float glow=exp(-d*d*9.)*uOn;
          vec3 c=vec3(.75,.9,1.)*(w*.35+foam)+vec3(1.,.42,.21)*(glow*.55+w*.75*uOn); float a=clamp(w*(.35+.4*uOn)+foam+glow*.55,0.,1.)*smoothstep(1.,.8,d); gl_FragColor=vec4(c/max(a,.001)*a,a); }`,
      })); halo.position.y = .12; halo.renderOrder = -2; g.add(halo);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: ACCENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); gl.scale.setScalar(6); gl.position.y = 4.3; gl.renderOrder = 21; g.add(gl);
      this.group.add(g); this.items.push({ g, m, cap, halo, gl, on: 0 });
    });
    // dotted course line
    const pts = [], dd = [];
    for (let d = S.d0 - 34; d < S.d1 + 34; d += 1.5) { const r = at(d); pts.push(r.x, .15, r.z); dd.push(d); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); lg.setAttribute('d', new THREE.Float32BufferAttribute(dd, 1));
    this.line = new THREE.Points(lg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uD: { value: 0 }, uPx: { value: 900 }, uA: { value: new THREE.Vector2(S.d0 - 34, S.d1 + 34) } },
      vertexShader: 'attribute float d; uniform float uD,uPx; uniform vec2 uA; varying float a; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=max(3.,.42*uPx/-mv.z); a=(d>uD?.85:0.)*smoothstep(uA.x,uA.x+14.,d)*smoothstep(uA.y,uA.y-14.,d); }',
      fragmentShader: 'varying float a; void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(.84,.95,1.,a*smoothstep(.5,.38,r)); }',
    })); this.line.frustumCulled = false; this.line.renderOrder = -1; this.group.add(this.line);
  }
  update(t, dist, px) {
    this.group.visible = dist > this.d[0] - 150 && dist < this.d[4] + 150;
    if (!this.group.visible) return -1;
    let active = -1; this.d.forEach((d, i) => { if (dist >= d - 9) active = i; });
    if (dist > this.d[4] + 16) active = 5;
    this.items.forEach((o, i) => {
      const on = i === active ? 1 : i < active ? .22 : 0; o.on += (on - o.on) * .08;
      o.m.rotation.set(Math.sin(t * .9 + i) * .09, 0, Math.cos(t * .7 + i * 2) * .09); o.g.position.y = Math.sin(t * .8 + i * 1.3) * .12;
      o.cap.material.color.set('#66757f').lerp(new THREE.Color(ACCENT), Math.min(1, o.on * 1.6)); o.gl.material.opacity = o.on * (.75 + .25 * Math.sin(t * 3));
      o.halo.material.uniforms.uOn.value = o.on; o.halo.material.uniforms.uT.value = t;
    });
    this.line.material.uniforms.uD.value = dist + 15; this.line.material.uniforms.uPx.value = px;
    return active;
  }
}
let _g; export function glowTex() {
  if (_g) return _g; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.12, 'rgba(255,255,255,.7)'); g.addColorStop(.4, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return (_g = new THREE.CanvasTexture(c));
}
