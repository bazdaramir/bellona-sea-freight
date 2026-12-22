import * as THREE from 'three';
import { pass, VERT_FS } from './noise.js';

// Simulation window, in world units, relative to the ship (which heads to -X).
export const SIM = { x0: -28, z0: -38, w: 152, h: 76 };

const FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform sampler2D tS, tNoise; uniform vec2 uRes, uShift, uResid, uFlow; uniform vec4 uWin;
uniform float uDt, uSpeed, uC, uYaw, uTime, uShip; uniform vec4 uPtr; uniform float uRain;
// x height, y velocity, z foam, w churn (aerated turquoise water)
vec4 S(vec2 u){ return (u.x<0.||u.y<0.||u.x>1.||u.y>1.) ? vec4(0.) : texture2D(tS,u); }
float hash(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
void main(){
  vec2 px = 1./uRes;
  vec2 u = vUv + uShift;
  vec2 p = uWin.xy + vUv*uWin.zw - uResid;            // position relative to ship
  float cy=cos(uYaw), sy=sin(uYaw);
  vec2 q = vec2(cy*p.x - sy*p.y, sy*p.x + cy*p.y);     // ship-local: bow at -15
  vec4 c = S(u);
  vec4 l=S(u-vec2(px.x,0.)), r=S(u+vec2(px.x,0.)), d=S(u-vec2(0.,px.y)), t=S(u+vec2(0.,px.y));
  float lap = l.x+r.x+d.x+t.x-4.*c.x;
  float dx = uWin.z*px.x;
  float v = c.y + uC*uC*lap/(dx*dx)*uDt;
  v += (l.y+r.y+d.y+t.y-4.*c.y)*.035;
  v *= exp(-uDt*.32);
  float h = (c.x + v*uDt)*exp(-uDt*.14);
  // foam drifts apart a little and dissolves; churn spreads more slowly
  vec4 blur = (l+r+d+t)*.25;
  float foam = mix(c.z, blur.z, .035);
  float churn = mix(c.w, blur.w, .10);
  foam *= exp(-uDt*.30); foam = max(0., foam - uDt*.016);
  churn *= exp(-uDt*.20);

  float sp = clamp(uSpeed/12.,0.,1.6)*uShip;
  vec2 wp = p + uFlow;
  float n = texture2D(tNoise, wp*.06).b, n2 = texture2D(tNoise, wp*.021+uTime*.05).r;
  // half breadth of the hull along its length
  float hb = 2.75*pow(clamp((q.x+15.4)/7.5,0.,1.),.55);
  float aft = step(q.x,15.2);
  float side = abs(q.y)-hb;
  // displacement: bow pushes water aside, the hull drags a trough
  v += uDt*sp*26.*exp(-dot(q-vec2(-14.6,0.),q-vec2(-14.6,0.))*.32);
  v -= uDt*sp*13.*exp(-(pow(q.x-15.5,2.)*.16+q.y*q.y*.22));
  h *= 1.-.5*smoothstep(.0,-.8,side)*aft*step(-15.4,q.x)*uShip;
  // bow foam: thrown out on both sides, thins toward midship
  float bow = smoothstep(1.0+.9*n2,.0,abs(side-.15))*smoothstep(-16.6,-14.8,q.x)*smoothstep(-3.+6.*n2,-13.5,q.x);
  // skirt along the hull
  float skirt = smoothstep(.55,.05,abs(side-.05))*step(-15.,q.x)*aft*smoothstep(.45,.75,n)*.7;
  // propeller wash
  float st = smoothstep(2.3+n2*.8,.7,abs(q.y))*smoothstep(14.4,15.6,q.x)*smoothstep(19.,16.,q.x);
  float add = max(max(bow*(.75+.6*n), skirt), st*(.7+.7*n));
  foam = max(foam, clamp(add*min(1.,.35+sp),0.,1.15));
  // the two arms of the V: torn foam that peels off the bow and is left behind
  float ax = q.x+14.6, an = texture2D(tNoise, wp*.045+.2).r, reach = 20.+26.*min(sp,1.);
  float arm = abs(q.y)-(.75+ax*(.30-.05*min(sp,1.)));
  float armW = .22+.022*ax;
  float ar = smoothstep(armW*2.,0.,abs(arm+(an-.5)*1.4))*step(0.,ax)*smoothstep(reach,reach*.25,ax)*smoothstep(.34,.62,an);
  foam = max(foam, ar*.95*min(1.,.45+sp)*uShip);
  v += uDt*sp*7.*ar;
  churn = max(churn, clamp((st*1.1+bow*.35)*min(1.,.4+sp),0.,1.));
  // breaking crests of the V
  float crest = smoothstep(.16,.42,h)*smoothstep(.35,.7,n);
  foam = max(foam, crest*.62*uShip);
  // pointer: only a faint ripple
  vec2 pp = p-uPtr.xy; v += uDt*uPtr.z*exp(-dot(pp,pp)*1.6);
  // keep the edges quiet
  vec2 e = smoothstep(vec2(0.),vec2(.04),vUv)*smoothstep(vec2(0.),vec2(.04),1.-vUv);
  float ed = e.x*e.y;
  gl_FragColor = vec4(clamp(h,-2.,2.)*mix(.9,1.,ed), clamp(v,-14.,14.)*mix(.9,1.,ed), foam*mix(.97,1.,ed), churn);
}`;

export class Wake {
  constructor(renderer, noise, res = 512) {
    this.renderer = renderer;
    this.sim = new THREE.Vector2();
    this.resid = new THREE.Vector2();
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT_FS, fragmentShader: FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        tS: { value: null }, tNoise: { value: noise }, uRes: { value: new THREE.Vector2() },
        uShift: { value: new THREE.Vector2() }, uResid: { value: this.resid }, uFlow: { value: new THREE.Vector2() },
        uWin: { value: new THREE.Vector4(SIM.x0, SIM.z0, SIM.w, SIM.h) },
        uDt: { value: 0.016 }, uSpeed: { value: 4 }, uC: { value: 1 }, uYaw: { value: 0 }, uTime: { value: 0 },
        uShip: { value: 1 }, uRain: { value: 0 }, uPtr: { value: new THREE.Vector4() },
      },
    });
    this.setResolution(res);
  }

  setResolution(res) { // res = short side; the window is 2:1
    if (this.res === res) return;
    this.res = res;
    this.a?.dispose(); this.b?.dispose();
    const mk = () => new THREE.WebGLRenderTarget(res * 2, res, {
      type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    });
    this.a = mk(); this.b = mk();
    this.mat.uniforms.uRes.value.set(res * 2, res);
    this.reset = true;
  }

  get texture() { return this.a.texture; }

  /** flow = total distance the ship has sailed over the water (world xz) */
  step(dt, flow, speed, yaw, time, ptr) {
    const u = this.mat.uniforms, tx = SIM.w / (this.res * 2);
    if (this.reset) {
      for (const t of [this.a, this.b]) { this.renderer.setRenderTarget(t); this.renderer.setClearColor(0, 0); this.renderer.clear(); }
      this.renderer.setRenderTarget(null);
      this.sim.set(Math.round(flow.x / tx) * tx, Math.round(flow.y / tx) * tx);
      this.reset = false;
    }
    const nx = Math.round(flow.x / tx) * tx, nz = Math.round(flow.y / tx) * tx;
    u.uShift.value.set((nx - this.sim.x) / SIM.w, (nz - this.sim.y) / SIM.h);
    this.sim.set(nx, nz);
    this.resid.set(flow.x - nx, flow.y - nz);
    u.uFlow.value.copy(flow);
    u.uDt.value = Math.min(dt, 1 / 40);
    u.uSpeed.value = speed; u.uYaw.value = yaw; u.uTime.value = time;
    u.uC.value = Math.min(4.2, 0.36 * speed + 0.35) * (this.res < 200 ? 1 : 1);
    if (ptr) u.uPtr.value.copy(ptr);
    u.tS.value = this.a.texture;
    pass(this.renderer, this.mat, this.b);
    [this.a, this.b] = [this.b, this.a];
  }
}
