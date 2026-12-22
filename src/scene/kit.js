import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Collects simple solids into one vertex-coloured mesh (one draw call). */
export class Kit {
  constructor() { this.g = []; }
  add(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    this.g.push(g); return this;
  }
  box(w, h, d, x, y, z, color, r) { return this.add(new THREE.BoxGeometry(w, h, d), color, { p: [x, y, z], r }); }
  cyl(r0, r1, h, x, y, z, color, r, seg = 12) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), color, { p: [x, y, z], r: r || undefined }); }
  /** thin beam between two points */
  beam(a, b, t, color) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
    const e = new THREE.Euler().setFromQuaternion(q), m = A.add(B).multiplyScalar(.5);
    return this.add(new THREE.BoxGeometry(L, t, t), color, { p: m.toArray(), r: [e.x, e.y, e.z] });
  }
  geometry() { return mergeGeometries(this.g); }
  mesh(mat) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = m.receiveShadow = true; return m; }
}

const N3 = /* glsl */`
float kh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float kn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(kh(i),kh(i+vec3(1,0,0)),f.x),mix(kh(i+vec3(0,1,0)),kh(i+vec3(1,1,0)),f.x),f.y),mix(mix(kh(i+vec3(0,0,1)),kh(i+vec3(1,0,1)),f.x),mix(kh(i+vec3(0,1,1)),kh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

/** Painted steel: standard material with grime, streaks and optional container corrugation. */
export function steel({ ribs = 0, grime = 0.5, roughness = 0.72, metalness = 0.05, vertexColors = true, color = '#fff', frame = 0.035, transparent = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors, color, roughness, metalness, transparent });
  const u = { uRib: { value: ribs }, uGrime: { value: grime }, uFrame: { value: frame } };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vLp, vLn, vSz, vTx, vTz; varying float vSeed;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      mat4 cmat = modelMatrix;
      vSeed = 0.;
      #ifdef USE_INSTANCING
        cmat = modelMatrix*instanceMatrix; vSeed = fract(instanceMatrix[3].x*.731+instanceMatrix[3].z*1.37+instanceMatrix[3].y*3.1);
      #endif
      vSz = vec3(length(cmat[0].xyz),length(cmat[1].xyz),length(cmat[2].xyz));
      vLp = position*vSz; vLn = normal;
      vTx = normalize((viewMatrix*vec4(cmat[0].xyz,0.)).xyz); vTz = normalize((viewMatrix*vec4(cmat[2].xyz,0.)).xyz);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uRib,uGrime,uFrame; varying vec3 vLp, vLn, vSz, vTx, vTz; varying float vSeed; ${N3}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 an=abs(vLn); vec3 sp=vLp+vSeed*31.;
      float gr=kn(sp*2.1)*.55+kn(sp*6.7)*.3+kn(sp*19.)*.15;
      float streaky=kn(vec3(sp.x*9.,sp.y*1.2,sp.z*9.));
      if(uRib>0.){
        diffuseColor.rgb *= .84+.34*vSeed;
        vec3 ed=vSz*.5-abs(vLp); // distance to box edges
        float de = an.y>.5 ? min(ed.x,ed.z) : (an.z>.5 ? min(ed.x,ed.y) : min(ed.z,ed.y));
        float fr = smoothstep(uFrame, uFrame*.7, de);
        diffuseColor.rgb *= mix(1., .70, fr);
        float c2 = an.y>.5 ? smoothstep(uFrame*2.4,uFrame*1.8,max(ed.x,ed.z)) : 0.;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55), c2*.6);
        diffuseColor.rgb *= an.y>.5 ? 1. : mix(.55,1.,smoothstep(-.5,.5,vLp.y/vSz.y));
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.42,.36,.31), uGrime*smoothstep(.45,.85,gr*.75+streaky*.3));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6,.6,.58), uGrime*.16*smoothstep(.62,.9,kn(sp*3.3+9.)));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(uRib>0.){
        float ax = an.x>.5 ? vLp.z : vLp.x; vec3 ta = an.x>.5 ? vTz : vTx;
        float ph = ax*uRib, w = fwidth(ph);
        float fade = 1.-smoothstep(1.2,2.8,w);
        vec3 ed=vSz*.5-abs(vLp); float de = an.y>.5 ? min(ed.x,ed.z) : (an.z>.5 ? min(ed.x,ed.y) : min(ed.z,ed.y));
        float cs = clamp(cos(ph)*2.2,-1.,1.);
        normal = normalize(normal + ta*cs*.62*fade*smoothstep(uFrame*.8,uFrame*1.2,de)*(an.y>.5?.6:1.));
      }`);
  };
  return m;
}
export const PALETTE = ['#B5452C', '#FF6B35', '#1F4E79', '#2C7A7B', '#8A949E', '#E8E0D0'];

/** soft additive light dots */
export function glowPoints(list) { // [x,y,z,size,color,phase?]
  const n = list.length, p = new Float32Array(n * 3), s = new Float32Array(n * 2), c = new Float32Array(n * 3), k = new THREE.Color();
  list.forEach((l, i) => { p.set(l.slice(0, 3), i * 3); s[i * 2] = l[3]; s[i * 2 + 1] = l[5] ?? 0; k.set(l[4]); c.set([k.r ** .45, k.g ** .45, k.b ** .45], i * 3); });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 2)); g.setAttribute('c', new THREE.BufferAttribute(c, 3));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uOn: { value: 0 }, uPx: { value: 900 }, uTime: { value: 0 } },
    vertexShader: `attribute vec2 s; attribute vec3 c; varying vec3 vC; uniform float uPx,uTime,uOn;
      void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=s.x*uPx/-mv.z; float bl = s.y>0. ? .25+.75*step(.55,fract(uTime*.45+s.y)) : 1.; vC=c*uOn*bl; }`,
    fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=exp(-d*d*7.)*.55+exp(-d*d*70.)*1.2; a*=smoothstep(1.,.8,d); gl_FragColor=vec4(vC*a,a); }`,
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 20; return o;
}
