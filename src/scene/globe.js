import * as THREE from 'three';
import land from '../assets/land.webp?url';

const LL = (lo, la, r = 1) => { const a = la * Math.PI / 180, o = lo * Math.PI / 180; return new THREE.Vector3(r * Math.cos(a) * Math.sin(o), r * Math.sin(a), r * Math.cos(a) * Math.cos(o)); };
// sea lanes as rough waypoints (illustrative)
const HUB = [56.3, 26.6];
const LANES = [
  [HUB, [58.6, 24.5], [60, 20], [55, 14], [46, 12], [43.3, 12.6], [39, 19], [34, 27], [32.5, 30], [32.3, 31.6], [24, 34], [12, 36.8], [-1, 36.4], [-6, 36], [-10, 38], [-9.6, 44], [-5, 48.7], [1.6, 51], [4, 52]],
  [HUB, [58.6, 24.5], [62, 20], [72, 10], [80, 5.4], [92, 5.6], [97, 5.2], [101, 2.6], [104, 1.1], [107, 5], [112, 12], [117, 20], [121, 25.5], [122.5, 31]],
  [HUB, [58.6, 24.5], [64, 21], [70, 19.5], [72.6, 18.9]],
  [HUB, [58.6, 24.5], [60, 19], [54, 6], [45, -4], [40, -5], [39.6, -6.6]],
  [HUB, [58.6, 24.5], [62, 14], [58, -8], [50, -26], [34, -34], [18, -35.6], [4, -26], [-20, -18], [-36, -20], [-44, -24.5]],
  [[104, 1.1], [106, -6], [112, -20], [115.5, -32]],
  [[122.5, 31], [130, 30], [141, 34], [165, 42], [180, 45]],
];
export class Globe {
  constructor() {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, .01, 50);
    const tex = this.tex = new THREE.TextureLoader().load(land); tex.anisotropy = 8; tex.wrapS = THREE.RepeatWrapping;
    this.u = { tL: { value: tex }, uT: { value: 0 }, uA: { value: 1 } };
    const spin = this.spin = new THREE.Group(); this.scene.add(spin);
    spin.add(new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64).rotateY(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.u,
      vertexShader: 'varying vec2 vUv; varying vec3 vN,vV,vO; void main(){ vUv=uv; vO=position; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vV=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`varying vec2 vUv; varying vec3 vN,vV,vO; uniform sampler2D tL; uniform float uT;
      float h(vec2 p){ vec3 a=fract(p.xyx*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      float fb(vec2 p){ return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08; }
      void main(){ vec3 N=normalize(vN); vec4 L=texture2D(tL,vUv); float ld=smoothstep(.4,.6,L.r); float nd=max(dot(N,vV),0.);
        vec3 S=normalize(vec3(-.62,.55,.5)); float day=smoothstep(-.35,.9,dot(N,S));
        vec2 q=vUv*vec2(90.,45.); float t=fb(q), tx=fb(q+vec2(.12,0.))-fb(q-vec2(.12,0.));
        vec3 sea=mix(vec3(.006,.022,.055),vec3(.022,.085,.18),day)*(.75+.5*fb(q*.35)); sea+=vec3(.02,.09,.15)*L.g*(1.-ld)*(.4+day);
        vec3 lc=mix(vec3(.022,.042,.066),vec3(.12,.165,.20),day)*(.55+.9*t)*(1.-tx*2.6);
        float coast=smoothstep(.0,.5,fwidth(L.r)*2.2)*.35;
        vec3 c=mix(sea,lc,ld)+vec3(.20,.42,.58)*coast*(.25+day*.75);
        // sparse harbour lights on the night side
        vec2 g=vUv*vec2(520.,260.); vec2 gi=floor(g); float cl=step(.945,h(gi))*smoothstep(.45,.62,L.g)*smoothstep(.95,.7,L.g)*ld; float dt=smoothstep(.5,.0,length(fract(g)-.5));
        c+=vec3(1.,.72,.42)*cl*dt*(1.-day)*1.5;
        vec3 R=reflect(-S,N); c+=vec3(.35,.62,.9)*pow(max(dot(R,vV),0.),26.)*.34*(1.-ld)*(.7+.6*t);
        float cloud=smoothstep(.56,.82,fb(q*.42+vec2(uT*.02,0.)+fb(q*.8)*1.1)); c=mix(c,vec3(.36,.50,.64)*(.12+.8*day),cloud*.42);
        float f=pow(1.-nd,3.2); c+=vec3(.10,.42,.78)*f*(.55+.9*day); c*=smoothstep(0.,.25,nd)*.35+.65;
        gl_FragColor=vec4(c,1.); }` })));
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v; void main(){ v=(uv-.5)*5.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; void main(){ float r=length(v); float d=r-1.; float dir=.62+.38*dot(normalize(v),normalize(vec2(-.7,.7))); float a=(exp(-max(d,0.)*5.2)*.42+exp(-max(d,0.)*26.)*.62)*smoothstep(-.05,.012,d)*dir*smoothstep(2.5,1.2,r); gl_FragColor=vec4(vec3(.10,.42,.80)*a,1.); }' })); this.halo.position.z = -.12; this.scene.add(this.halo);
    this.lm = [];
    LANES.forEach((L, i) => {
      const c = new THREE.CatmullRomCurve3(L.map(([a, b]) => LL(a, b, 1.006)), false, 'centripetal'), n = 160, pts = c.getSpacedPoints(n).map((p, j) => p.normalize().multiplyScalar(1.006 + .035 * Math.sin(Math.PI * j / n)));
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: this.u.uT, uO: { value: i * .37 }, uL: { value: c.getLength() } }, vertexShader: 'varying float u; varying float k; void main(){ u=uv.x; vec4 w=modelMatrix*vec4(position,1.); k=smoothstep(-.05,.3,dot(normalize(w.xyz),normalize(cameraPosition))); gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: 'varying float u,k; uniform float uT,uO,uL; void main(){ float h=fract(uT*.09/uL+uO); float d=h-u; d+=step(d,0.); float tr=exp(-d*uL*3.4); float grow=smoothstep(0.,.02,clamp(uT*.45-uO*.4,0.,1.)-u); vec3 c=vec3(.38,.80,.96)*(.36+tr*1.5)+vec3(1.)*exp(-d*uL*26.); gl_FragColor=vec4(c*grow*k,1.); }' });
      spin.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, .0021, 5), m)); this.lm.push(m);
    });
    // stars, faint
    const sp = []; for (let i = 0; i < 500; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(20); if (v.z < 0) sp.push(...v); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); this.scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#7fa6c8', size: 1.4, sizeAttenuation: false, transparent: true, opacity: .5 })));
    this.dir = LL(...[60, 17]);
  }
  /** k: 0 orbit → 1 dived in */
  update(t, k, aspect, phone, ptr) {
    this.u.uT.value = t;
    const yaw = -(58 - 6 * Math.sin(t * .05)) * Math.PI / 180, e = k * k * (3 - 2 * k), z = Math.pow(k, 2.2);
    this.spin.rotation.set(.32 + e * -.02 + ptr.y * .03, yaw + ptr.x * .06, 0);
    const D = phone ? 7.7 : 4.55; this.cam.aspect = aspect; this.cam.position.set(0, (1 - e) * (phone ? -.12 : -.04), D + (1.10 - D) * z); this.cam.lookAt(0, this.cam.position.y * (1 - e), 0); this.cam.rotation.z = e * -.35; this.cam.updateProjectionMatrix();
  }
}
/** Full-screen cloud layer the camera falls through. */
export function cloudVeil(noise) {
  const m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { tN: { value: noise }, uK: { value: 0 }, uAsp: { value: 1.6 } },
    vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: /* glsl */`varying vec2 v; uniform sampler2D tN; uniform float uK,uAsp; void main(){ vec2 p=v*vec2(uAsp,1.); float a=0.; vec3 c=vec3(0.); float dens=sin(3.14159*clamp(uK,0.,1.)); dens=pow(dens,.8);
      for(int i=0;i<4;i++){ float f=fract(uK*1.55+float(i)*.25); float z=mix(1.7,.10,f*f*.35+f*.65); vec2 u=p*z*.34+float(i)*vec2(.37,.61); float n=texture2D(tN,u).r*.75+texture2D(tN,u*2.7+.3).r*.3+(texture2D(tN,u*7.).b-.5)*.14; float w=sin(3.14159*f); float d=smoothstep(1.02-dens*.82,1.25-dens*.42,n)*w;
        vec3 s=mix(vec3(.10,.22,.38),vec3(.62,.76,.90),smoothstep(.35,.95,n)); c=mix(c,s,d*.9); a=a+(1.-a)*d; }
      float full=smoothstep(.78,1.,dens); c=mix(c,vec3(.30,.44,.60)*(.8+.4*texture2D(tN,p*.12+uK*.2).r),full*(1.-a)); a=max(a,full); gl_FragColor=vec4(c/max(a,.001)*min(a,1.),a); }` });
  m.fragmentShader = m.fragmentShader.replace('c/max(a,.001)*min(a,1.)', 'c');
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q); return { scene: s, u: m.uniforms };
}
