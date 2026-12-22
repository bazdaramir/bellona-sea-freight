import * as THREE from 'three';

export const VERT_FS = /* glsl */`
varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
quad.frustumCulled = false;
const qScene = new THREE.Scene(); qScene.add(quad);
const qCam = new THREE.Camera();

export function pass(renderer, material, target) {
  const old = renderer.getRenderTarget();
  quad.material = material;
  renderer.setRenderTarget(target);
  renderer.render(qScene, qCam);
  renderer.setRenderTarget(old);
}

function bake(renderer, size, fragmentShader, uniforms = {}, opts = {}) {
  const rt = new THREE.WebGLRenderTarget(size, size, {
    type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
    magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, ...opts,
  });
  rt.texture.anisotropy = 4;
  const m = new THREE.ShaderMaterial({ vertexShader: VERT_FS, fragmentShader, uniforms, depthTest: false, depthWrite: false });
  pass(renderer, m, rt);
  m.dispose();
  return rt.texture;
}

/** where the cumulus tile lies over the sea, and which parts of it are open sky */
export const CLOUDS = /* glsl */`
#define CUV(w) (vec2(w.x,-w.y)*.0056)
float cover(vec2 w){ return smoothstep(.47,.60,textureLod(tN,w*.0019+.37,0.).r); }`;

export const TILE_NOISE = /* glsl */`
vec2 h22(vec2 p){ vec3 a = fract(p.xyx*vec3(.1031,.1030,.0973)); a += dot(a, a.yzx+33.33); return fract((a.xx+a.yz)*a.zy); }
float gn(vec2 p, float per){
  vec2 i=floor(p), f=fract(p), u=f*f*f*(f*(f*6.-15.)+10.);
  #define G(o) dot(normalize(h22(mod(i+o,per)+.5)-.5+1e-4), f-o)
  return mix(mix(G(vec2(0,0)),G(vec2(1,0)),u.x), mix(G(vec2(0,1)),G(vec2(1,1)),u.x), u.y);
}
float fbm(vec2 uv, float per, int oct){ float a=.5, s=0.; vec2 p=uv*per; float q=per;
  for(int i=0;i<oct;i++){ s+=a*gn(p+float(i)*7.,q); p*=2.; q*=2.; a*=.5; } return s; }
vec2 wor(vec2 p, float per){ vec2 i=floor(p), f=fract(p); float a=9., b=9.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=h22(mod(i+g,per)+3.7); float d=length(g+o-f); if(d<a){b=a;a=d;} else if(d<b) b=d; }
  return vec2(a,b); }
`;

/** Directional wave spectrum: xy = slope, z = height. Tileable. */
export function bakeWaves(renderer, { seed = 1, kmin = 3, kmax = 34, spread = 1.0, dir = 0.6, size = 512, power = 1.1 } = {}) {
  const N = 72, w = [];
  let s = seed * 9301;
  const rnd = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
  for (let i = 0; i < 20; i++) rnd();
  for (let i = 0; i < N; i++) {
    const k = kmin * Math.pow(kmax / kmin, i / (N - 1));
    const a = dir + (rnd() + rnd() + rnd() - 1.5) * spread;
    const kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k);
    w.push(new THREE.Vector4(kx, ky, rnd() * 6.283, 1 / Math.pow(Math.max(1, Math.hypot(kx, ky)), power)));
  }
  return bake(renderer, size, /* glsl */`
    varying vec2 vUv; uniform vec4 w[${N}];
    void main(){ vec2 sl=vec2(0.); float h=0.;
      for(int i=0;i<${N};i++){ vec4 q=w[i]; float ph=6.2831853*dot(q.xy,vUv)+q.z; float c=cos(ph), sn=sin(ph);
        h+=q.w*sn; sl+=q.w*q.xy*c; }
      gl_FragColor=vec4(sl*.11, h, 1.); }`, { w: { value: w } });
}

/** Cauliflower cloud matter. R billows, G fine billows, B soft fbm, A curls. Tileable, 0..1 */
export function bakePuff(renderer) {
  return bake(renderer, 512, TILE_NOISE + /* glsl */`
    varying vec2 vUv; float bil(vec2 u,float p){ vec2 w=wor(u*p,p); return 1.-min(w.x*w.x*1.15,1.); }
    void main(){ vec2 u=vUv+.018*vec2(fbm(vUv+.2,9.,4),fbm(vUv+.6,9.,4));
      float a=bil(u,6.)*.52+bil(u+.31,13.)*.27+bil(u+.17,27.)*.14+bil(u+.7,54.)*.07;
      float b=bil(u+.4,20.)*.5+bil(u+.1,42.)*.3+bil(u+.8,84.)*.2;
      gl_FragColor=vec4(a,b,fbm(vUv+.13,4.,6)*1.25+.5,fbm(vUv+.41,12.,5)*1.3+.5); }`);
}

/** A tile of cumulus seen from above, marched and lit once. R sunlight, G cover, B skylight (all premultiplied). */
export function bakeClouds(renderer, puff, size = 1536) {
  return bake(renderer, size, /* glsl */`
    varying vec2 vUv; uniform sampler2D tP; const vec3 L=vec3(-.612,.612,.50);
    float dens(vec3 p,bool fine){ if(p.z<0.||p.z>1.5) return 0.; vec2 u=p.xy/30.;
      float big=textureLod(tP,u+.3,0.).b, a=textureLod(tP,u*3.,0.).r; float top=(big*1.05+a*.66-1.02)*3.0; if(top<0.) return 0.;
      float d=min(top,1.5)-p.z; if(d>-.1&&d<.6) d-=(1.-textureLod(tP,u*9.+p.z*vec2(.11,-.07),0.).r)*.36+(fine?(1.-textureLod(tP,u*21.-p.z*vec2(.2,.13),0.).g)*.17:.07);
      return clamp(d*4.2,0.,1.)*smoothstep(0.,.16,p.z); }
    void main(){ float T=1., st=1.5/30.; vec2 q=vUv*30.; vec3 C=vec3(0.);
      for(int i=0;i<30;i++){ vec3 p=vec3(q,1.5-(float(i)+.5)*st); float d=dens(p,true); if(d<.004) continue;
        float s=dens(p+L*.10,true)*.6+dens(p+L*.26,true)*1.1+dens(p+L*.62,false)*1.8+dens(p+L*1.2,false)*1.5;
        float a=1.-exp(-d*st*15.); C.x+=T*a*(exp(-s*.95)*.84+exp(-s*.25)*.16); C.z+=T*a*(.35+.65*clamp(p.z/1.1,0.,1.)); T*=1.-a; }
      gl_FragColor=vec4(C.x,1.-T,C.z,1.); }`, { tP: { value: puff } }, { type: THREE.UnsignedByteType });
}

/** R fbm, G lacy foam, B fine fbm, A streak-free soft cells. Tileable, 0..1 */
export function bakeNoise(renderer) {
  return bake(renderer, 512, TILE_NOISE + /* glsl */`
    varying vec2 vUv;
    void main(){
      float a = fbm(vUv,4.,6)*1.25+.5;
      vec2 wv = vUv + .035*vec2(fbm(vUv+.3,6.,4), fbm(vUv+.7,6.,4));
      vec2 w1 = wor(wv*14.,14.), w2 = wor(wv*34.+.4,34.), w3 = wor(wv*70.+.2,70.);
      float web = (1.-smoothstep(0.,.42,w1.y-w1.x))*.55 + (1.-smoothstep(0.,.5,w2.y-w2.x))*.35 + (1.-smoothstep(0.,.6,w3.y-w3.x))*.22;
      float b = fbm(vUv+.11,18.,5)*1.3+.5;
      gl_FragColor = vec4(a, clamp(web*.9+(.5-a)*.25,0.,1.), b, w1.x);
    }`);
}
