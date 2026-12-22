import * as THREE from 'three';
import { pass, VERT_FS, TILE_NOISE } from './noise.js';
import { at, segs, TIP_GAP } from '../voyage.js';
import { Kit, steel, PALETTE } from './kit.js';

// Height maps are baked once on the GPU; lighting, surf and shallows stay live.
function bakeHeight(renderer, seed, coast) {
  const rt = new THREE.WebGLRenderTarget(coast ? 2048 : 640, 640, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true });
  rt.texture.anisotropy = 4;
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT_FS, uniforms: { sd: { value: seed } }, fragmentShader: TILE_NOISE + /* glsl */`
    varying vec2 vUv; uniform float sd;
    float F(vec2 p,int o){ float a=.5,s=0.; for(int i=0;i<o;i++){ s+=a*gn(p,512.); p=mat2(.8,.6,-.6,.8)*p*2.03+3.1; a*=.5; } return s; }
    float rid(vec2 p,int o){ float a=.5,s=0.,w=1.; for(int i=0;i<o;i++){ float n=1.-abs(gn(p,512.))*2.; n*=n*w; w=clamp(n*1.6,0.,1.); s+=a*n; p=mat2(.8,.6,-.6,.8)*p*2.07+1.7; a*=.5; } return s; }
    void main(){
      vec2 p=(vUv*2.-1.); vec2 o=vec2(sd*17.3+60.,sd*9.1+40.);
      ${coast ? `
      p.x*=6.; vec2 w=p+vec2(F(p*.8+o,5),F(p*.8+o+9.,5))*.55;
      float line = -.10 + F(vec2(p.x*.55,1.)+o,4)*.75;           // coast: land is toward -y (top)
      float d = (w.y-line);
      float h = d*.9 + F(p*3.2+o,5)*.16;
      h += smoothstep(.12,.7,d)*rid(p*1.7+o,8)*.62;
      ` : `
      float an=sd*2.4; mat2 r=mat2(cos(an),sin(an),-sin(an),cos(an)); vec2 q=r*p;
      vec2 w=q+vec2(F(q*2.1+o,5),F(q*2.1+o+9.,5))*.62;
      float asp=1.25+.5*fract(sd*.37); float d=length(w*vec2(1.,asp));
      float d2=length((w-vec2(.38,-.30))*vec2(1.2,1.9));
      float b=max(.50-d, (.24-d2)*.9);
      float h=b*1.1 + F(p*4.2+o,6)*.20;
      h += smoothstep(0.,.35,b)*rid(q*2.3+o,8)*.42;
      h -= smoothstep(.72,1.,length(p))*1.2;
      `}
      gl_FragColor=vec4(h,F(p*2.+o+20.,5)+.5,rid(p*6.+o,5),1.);
    }`,
  });
  pass(renderer, m, rt); m.dispose(); return rt.texture;
}

const FRAG = /* glsl */`
varying vec2 vUv; varying vec3 vW; uniform sampler2D tH, tN; uniform vec2 uSun, uPx, uAsp; uniform float uTime, uEl, uDay, uRoad, uHot, uNight, uFade;
uniform vec3 uKey, uAmb, uNear, uSky, uDeep;
float H(vec2 u){ return texture2D(tH,u).r; }
float roadY(float x){ return .66+.05*sin(x*9.)+.028*sin(x*23.+1.); }
void main(){
  vec4 t=texture2D(tH,vUv); float h=t.r;
  vec2 e=uPx*1.3;
  vec2 g=vec2(H(vUv+vec2(e.x,0.))-H(vUv-vec2(e.x,0.)), H(vUv+vec2(0.,e.y))-H(vUv-vec2(0.,e.y)))/(2.*1.3);
  g*=vec2(1.,-1.)*${'52.'};                     // uv.y runs against world z
  vec3 n=normalize(vec3(-g.x,1.,-g.y));
  vec2 sd=normalize(uSun);
  vec3 L=normalize(vec3(sd.x,uEl*.85,sd.y));
  // self shadow along the sun direction
  float sh=1.; vec2 su=vec2(sd.x,-sd.y)*uPx/uAsp*0.+vec2(sd.x,-sd.y)*uPx;
  for(int i=1;i<=7;i++){ float k=float(i)*float(i)*1.5; sh=min(sh,1.-smoothstep(.0,.055,H(vUv+su*k)-h-k*.0052*uEl)*.85); }
  float dif=max(dot(n,L),0.)*sh;
  float slope=1.-n.y;
  vec3 rock=mix(vec3(.30,.245,.205),vec3(.50,.43,.36),t.b*.9+.1*t.g);
  rock=mix(rock,vec3(.19,.16,.145),smoothstep(.45,.95,slope));
  vec3 green=mix(vec3(.12,.16,.085),vec3(.25,.25,.125),t.g);
  float veg=smoothstep(.46,.62,t.g+h*.25)*smoothstep(.62,.25,slope)*smoothstep(.05,.13,h);
  vec3 alb=mix(rock,green,veg*.85);
  alb=mix(vec3(.40,.35,.285),alb,smoothstep(.0,.055,h));         // wet sand / pale rim
  alb*=mix(.42,1.,smoothstep(-.005,.022,h));
  alb*=.72+.5*texture2D(tN,vUv*uAsp*7.).b;
  float road=0.;
  if(uRoad>.5){ float ry=abs(vUv.y-roadY(vUv.x)); float w=.0085;
    float onl=smoothstep(.0,.03,h);
    alb=mix(alb,vec3(.33,.28,.22),smoothstep(w*3.4,w*1.3,ry)*.75*onl);
    road=smoothstep(w*1.12,w*.96,ry)*onl;
    vec3 asph=vec3(.145,.15,.16); float dash=step(.5,fract(vUv.x*95.));
    asph=mix(asph,vec3(.72,.7,.6),smoothstep(w*.13,w*.06,ry)*dash+smoothstep(w*.08,0.,abs(ry-w*.82))*.75);
    alb=mix(alb,asph,road); dif=mix(dif,max(L.y,0.)*mix(sh,1.,.5),road); }
  vec3 land=alb*(uKey*dif*1.25+uAmb*(.55+.45*n.y));
  // sea around the land
  float dep=clamp(-h,0.,1.);
  vec3 shallow=mix(uNear*1.35+vec3(.015,.085,.085)*uDay, uNear*.9, smoothstep(0.,.20,dep));
  float a=exp(-dep*dep*70.)*.70*smoothstep(.62,.3,dep);
  vec4 no=texture2D(tN,vUv*uAsp*2.6+vec2(uTime*.004,0.)); float lace=texture2D(tN,vUv*uAsp*5.2-uTime*.003).g;
  float ph=dep*44.-uTime*.55+no.r*5.;
  float surf=smoothstep(.35,.95,sin(ph))*exp(-dep*12.)*smoothstep(.12,.45,lace+no.r*.25);
  float rim=smoothstep(.040+.035*no.r,.0,dep)*(.62+.6*lace);
  float foam=clamp(rim*1.15+surf*.72,0.,1.);
  // land shadow on the water
  float ws=0.; for(int i=1;i<=5;i++) ws=max(ws,smoothstep(.02,.10,H(vUv+su*float(i)*7.)-float(i)*.035*uEl));
  vec3 sea=mix(shallow*(1.-ws*.5),(uKey*.33+uSky*.55)*(.75+.3*lace)*(1.-ws*.55),foam);
  a=max(max(a,foam*.95),ws*.45*step(h,0.));
  float isl=smoothstep(-.002,.006,h);
  vec3 c=mix(sea,land,isl); a=mix(a,1.,isl);
  a*=uFade; vec2 ed=smoothstep(vec2(0.),vec2(.03),vUv)*smoothstep(vec2(0.),vec2(.03),1.-vUv);
  if(uRoad>.5) a*=ed.x; else a*=ed.x*ed.y;
  c+=vec3(.56,.89,.96)*uHot*(foam*.5+isl*.05);
  gl_FragColor=vec4(c,a);
}`;

export class Islands {
  constructor(renderer, noise) {
    this.group = new THREE.Group();
    this.shared = { tN: { value: noise }, uSun: { value: new THREE.Vector2() }, uTime: { value: 0 }, uEl: { value: 1 }, uDay: { value: 1 }, uNight: { value: 0 }, uKey: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uNear: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uDeep: { value: new THREE.Color() } };
    this.list = []; this.tips = [];
    this.maps = [1, 2.3, 3.1, 4.7, 5.9, 7.2].map((s) => bakeHeight(renderer, s, false));
    const S = segs, add = (d, z, size, map, rot = 0) => { const r = at(d); return this.island(r.x, r.z + z, size, map, rot); };
    // scenery between chapters
    add(S[0].d1 + 62, -27, 46, 0, .3); add(S[0].d1 + 78, 30, 24, 1, 2);
    add(S[1].d0 + 4, -46, 60, 2, 1.1); add(S[1].d0 - 48, 52, 44, 3, .2); add(S[1].d1 + 58, -30, 34, 4, .4);
    add(S[2].d1 + 55, -25, 40, 5, 2.1); add(S[3].d0 + 60, -33, 42, 1, .8); add(S[3].d1 + 50, 31, 38, 0, 2.7); add(S[3].d1 + 72, -26, 26, 3, .9);
    add(S[5].d1 + 52, 34, 40, 2, 2.2); add(S[6].d0 + 6, -31, 34, 4, 2.8);
    // the six tips of chapter 5
    for (let i = 0; i < 6; i++) this.tips.push(add(S[4].d0 + 2.5 + i * TIP_GAP, 17 + (i % 2) * 2.4, 15.5 + (i % 3) * 1.3, i, i * 1.7));
    // the coast of chapter 6, seen at the far edge
    const cr = at((S[5].d0 + S[5].d1) / 2);
    this.coastMap = bakeHeight(renderer, 2.6, true);
    this.coast = this.island(cr.x, cr.z - 15.6, 40, null, 0, this.coastMap);
    this.trucks();
  }

  island(x, z, size, mapI, rot, coastMap) {
    const w = coastMap ? size * 6 : size, asp = new THREE.Vector2(coastMap ? 6 : 1, 1).multiplyScalar(coastMap ? 1.6 : size / 26);
    const u = { ...this.shared, uSun: { value: new THREE.Vector2(-1, -1) }, tH: { value: coastMap || this.maps[mapI] }, uPx: { value: new THREE.Vector2(coastMap ? 1 / 2048 : 1 / 640, 1 / 640) }, uAsp: { value: asp }, uRoad: { value: coastMap ? 1 : 0 }, uHot: { value: 0 }, uFade: { value: 1 } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, size).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: u, fragmentShader: FRAG, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    }));
    m.position.set(x, .06, z); m.rotation.y = rot; m.renderOrder = -5; m.userData = { rot, r: w * .5 };
    this.group.add(m); this.list.push(m); return m;
  }

  trucks() {
    const k = new Kit(), geo = new THREE.BoxGeometry(1, 1, 1);
    this.truckN = 9; this.truckG = new THREE.Group();
    const mat = steel({ ribs: 0, grime: .3 });
    for (let i = 0; i < this.truckN; i++) {
      const q = new Kit(); q.box(1.75, .42, .42, .1, .42, 0, PALETTE[(i * 5 + 2) % 6]); q.box(.42, .4, .4, -1.08, .38, 0, i % 2 ? '#e6e8e8' : '#8a949e'); q.box(2.2, .1, .36, 0, .14, 0, '#1b1f22');
      const m = q.mesh(mat); m.userData.o = i / this.truckN + (i % 3) * .03; this.truckG.add(m);
    }
    this.coast.add(this.truckG); geo.dispose(); void k;
  }

  update(t, L, shipPos, hot, viewR) {
    const s = this.shared;
    s.uTime.value = t; s.uEl.value = L.el; s.uDay.value = L.day;
    s.uKey.value.setRGB(...L.key).multiplyScalar(Math.min(1.05, .22 + L.keyI * .28 + L.rain * .42));
    s.uAmb.value.setRGB(...L.hemi).multiplyScalar(L.hemiI * .5);
    s.uNear.value.setRGB(...L.near); s.uSky.value.setRGB(...L.sky);
    for (const m of this.list) {
      const dx = m.position.x - shipPos.x, dz = m.position.z - shipPos.z;
      m.visible = Math.abs(dx) < viewR * 1.25 + m.userData.r && Math.abs(dz) < viewR + m.userData.r;
      const c = Math.cos(m.userData.rot), si = Math.sin(m.userData.rot);  // sun into the island's own frame
      m.material.uniforms.uSun.value.set(c * L.sun[0] - si * L.sun[1], si * L.sun[0] + c * L.sun[1]);
    }
    this.tips.forEach((m, i) => { const u = m.material.uniforms.uHot; u.value += ((hot === i ? 1 : 0) - u.value) * .12; });
    if (this.coast.visible) this.truckG.children.forEach((m, i) => {
      const dir = i % 2 ? 1 : -1; let u = (m.userData.o + dir * t * .0045 + 10) % 1;
      const y = (x) => .66 + .05 * Math.sin(x * 9) + .028 * Math.sin(x * 23 + 1);
      const X = (u - .5) * 240, Zf = (x) => -(y(x) - .5) * 40, z = Zf(u) - dir * .17, dz = (Zf(u + .002) - Zf(u)) / .48;
      m.position.set(X, .05, z); m.rotation.y = -Math.atan(dz) + (dir > 0 ? Math.PI : 0);
    });
  }
}
