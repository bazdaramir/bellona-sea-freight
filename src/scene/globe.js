import * as THREE from 'three';
import land from '../assets/land.webp?url';
import colorUrl from '../assets/earth-color.webp?url';
import reliefUrl from '../assets/earth-relief.webp?url';
import lightsUrl from '../assets/earth-lights.webp?url';
import cloudsUrl from '../assets/earth-clouds.webp?url';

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
  constructor(noise) {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, .01, 50);
    this.maps = []; const jobs = [], map = (url) => { let t; jobs.push(new Promise((r) => { t = new THREE.TextureLoader().load(url, r, undefined, r); })); t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; this.maps.push(t); return { value: t }; };
    this.u = { tL: map(land), tC: map(colorUrl), tR: map(reliefUrl), tI: map(lightsUrl), tW: map(cloudsUrl), tN: { value: noise }, uT: { value: 0 }, uNear: { value: 0 } };
    this.ready = Promise.all(jobs);
    const spin = this.spin = new THREE.Group(); this.scene.add(spin);
    const VS = `varying vec2 vUv; varying vec3 vN,vV,vE,vT;
      void main(){ vUv=uv; mat3 M=mat3(modelMatrix); vN=normalize(M*normal); vec3 e=vec3(position.z,0.,-position.x); e/=max(length(e),1e-4); vE=M*e; vT=cross(vN,vE);
        vec4 w=modelMatrix*vec4(position,1.); vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
    const COMMON = /* glsl */`varying vec2 vUv; varying vec3 vN,vV,vE,vT; uniform sampler2D tL,tC,tR,tI,tW,tN; uniform float uT,uNear;
      const vec3 S=vec3(-.5870,.4510,.6723);
      vec2 drift(vec2 u){ return u+vec2(uT*.00042,0.); }
      // satellite clouds, with extra curls and wisps where the map runs out of pixels
      float clouds(vec2 u){ vec2 c=drift(u); vec4 n=texture2D(tN,u*vec2(26.,13.)); vec2 w=(n.rb-.5)*.0022; float m=texture2D(tW,c+w).r;
        m=m*.6+texture2D(tW,c-w*1.4,1.5).r*.55; float d=texture2D(tN,u*vec2(50.,25.)+w*30.).r; m+=(d-.5)*.22*smoothstep(.03,.35,m)*(1.-m*.7); return clamp(m,0.,1.); }`;
    spin.add(new THREE.Mesh(new THREE.SphereGeometry(1, 160, 96).rotateY(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: COMMON + /* glsl */`
      float H(vec2 u){ return texture2D(tR,u).r; }
      void main(){ vec3 N=normalize(vN),V=normalize(vV),E=normalize(vE),T=normalize(vT); float cl=max(.12,cos((vUv.y-.5)*3.14159));
        vec4 L=texture2D(tL,vUv); float ld=smoothstep(.42,.58,L.r), nd=max(dot(N,V),0.), sn=dot(N,S);
        // real relief lights the land
        vec2 e=vec2(1.1/2048.,1.1/1024.); float h=H(vUv);
        vec2 g=vec2(H(vUv+vec2(e.x,0.))-H(vUv-vec2(e.x,0.)),H(vUv+vec2(0.,e.y))-H(vUv-vec2(0.,e.y)));
        vec4 dn=texture2D(tN,vUv*vec2(60.,30.)); g.x/=cl; vec3 Nb=normalize(N-(E*g.x+T*g.y)*4.4*ld);
        float day=smoothstep(-.16,.42,sn), dif=smoothstep(-.10,1.05,dot(Nb,S));
        vec3 A=texture2D(tC,vUv).rgb; float lum=dot(A,vec3(.3,.55,.15));
        // land: true colours, cooled and deepened to sit in this palette
        vec3 lc=mix(vec3(lum),A,.74)*vec3(.80,.90,1.04); lc=lc*lc*.62+lc*.30; lc*=.86+.28*dn.b; lc=mix(lc,vec3(.52,.60,.68),smoothstep(.62,.95,lum)*.6);
        vec3 land=lc*(dif*1.75+.05)+lc*vec3(.04,.07,.13)*(1.-day);
        // sea: depth from the ocean floor, brighter shelves along the coasts
        float dep=smoothstep(.02,.34,lum); vec3 sea=mix(vec3(.010,.042,.098),vec3(.030,.135,.245),dep); sea+=vec3(.012,.085,.115)*smoothstep(.02,.5,L.g)*(1.-ld);
        sea*=.10+1.02*smoothstep(-.12,.85,sn);
        vec3 Hf=normalize(S+V); float rough=(dn.r-.5)*.05; float sp=max(dot(normalize(N+(E*(dn.r-.5)+T*(dn.b-.5))*.07),Hf),0.);
        sea+=vec3(.95,.90,.78)*(pow(sp,190.)*.34+pow(sp,26.)*.085)*day;
        vec3 c=mix(sea,land,ld);
        c+=vec3(.16,.36,.48)*smoothstep(.22,.5,L.r)*smoothstep(.78,.5,L.r)*.20*(.2+day);
        // cities after dark
        float li=texture2D(tI,vUv).r; float ng=1.-smoothstep(-.12,.16,sn); c+=(vec3(1.,.66,.32)*li*2.6+vec3(1.,.86,.62)*li*li*2.4)*ng;
        // shadow the clouds throw on the ground
        vec2 so=vec2(dot(S,E)/cl*.1592,dot(S,T)*.3183)*.0105; float cs=clouds(vUv+so); c*=1.-cs*.58*day;
        // air: thin blue veil, thicker toward the limb, warm along the terminator
        float f=pow(1.-nd,3.); vec3 air=mix(vec3(.05,.15,.30),vec3(.16,.44,.78),f); c=mix(c,air*(.10+1.05*day),.10*day+f*.72);
        c+=vec3(.42,.17,.06)*exp(-pow((sn-.03)*8.5,2.))*.07*(1.-f);
        gl_FragColor=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.,1.); }` })));
    // the cloud deck floats above the ground, so the two slide against each other as we fall
    this.deck = new THREE.Mesh(new THREE.SphereGeometry(1.0085, 160, 96).rotateY(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, vertexShader: VS, fragmentShader: COMMON + /* glsl */`
      void main(){ vec3 N=normalize(vN),V=normalize(vV),E=normalize(vE),T=normalize(vT); float cl=max(.12,cos((vUv.y-.5)*3.14159)), nd=max(dot(N,V),0.), sn=dot(N,S);
        float m=clouds(vUv); if(m<.012) discard;
        vec2 sd=vec2(dot(S,E)/cl*.5,dot(S,T)); vec2 o=sd*.0019; float t1=clouds(vUv+o), t2=clouds(vUv+o*3.);
        float lit=clamp(.70+(m-t1)*1.35+(m-t2)*.55,.18,1.35);                 // thick towers shade what lies behind them
        float day=smoothstep(-.12,.50,sn);
        vec3 c=mix(vec3(.20,.32,.47),vec3(.93,.97,1.),clamp(lit,0.,1.))*(.72+.28*lit);
        c=mix(c,vec3(1.,.66,.44),exp(-pow((sn-.08)*6.5,2.))*.25); c*=.028+day*.80;
        float f=pow(1.-nd,3.); c=mix(c,vec3(.16,.44,.78)*(.10+1.*day),f*.6);
        float a=smoothstep(.015,.66,m); a=a*(.42+.52*a)*(1.-f*.55); gl_FragColor=vec4(c,a*(.35+.65*smoothstep(-.3,.1,sn))); }` })); this.deck.renderOrder = 1; spin.add(this.deck);
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 v; void main(){ v=(uv-.5)*5.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; void main(){ float r=length(v); float d=max(r-1.,0.); float s=dot(normalize(v),normalize(vec2(-.72,.69))); float dir=.10+.90*smoothstep(-.75,.75,s); float a=smoothstep(-.03,.004,r-1.)*dir*smoothstep(2.4,1.1,r); vec3 c=vec3(.42,.70,1.)*exp(-d*58.)*.62+vec3(.12,.40,.86)*exp(-d*15.)*.40+vec3(.06,.24,.56)*exp(-d*4.2)*.20; gl_FragColor=vec4(c*a,1.); }' })); this.halo.position.z = -.12; this.scene.add(this.halo);
    this.lm = [];
    LANES.forEach((L, i) => {
      const c = new THREE.CatmullRomCurve3(L.map(([a, b]) => LL(a, b, 1.006)), false, 'centripetal'), n = 160, pts = c.getSpacedPoints(n).map((p, j) => p.normalize().multiplyScalar(1.011 + .034 * Math.sin(Math.PI * j / n)));
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: this.u.uT, uO: { value: i * .37 }, uL: { value: c.getLength() } }, vertexShader: 'varying float u; varying float k; void main(){ u=uv.x; vec4 w=modelMatrix*vec4(position,1.); k=smoothstep(-.05,.3,dot(normalize(w.xyz),normalize(cameraPosition))); gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: 'varying float u,k; uniform float uT,uO,uL; void main(){ float h=fract(uT*.09/uL+uO); float d=h-u; d+=step(d,0.); float tr=exp(-d*uL*3.4); float grow=smoothstep(0.,.02,clamp(uT*.45-uO*.4,0.,1.)-u); vec3 c=vec3(.38,.80,.96)*(.36+tr*1.5)+vec3(1.)*exp(-d*uL*26.); gl_FragColor=vec4(c*grow*k,1.); }' });
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, .0019, 6), m); tube.renderOrder = 2; spin.add(tube); this.lm.push(m);
    });
    // stars: many faint, few bright
    const sp = [], ss = []; for (let i = 0; i < 1500; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(20); if (v.z < 0) { sp.push(...v); ss.push(Math.pow(Math.random(), 7), Math.random()); } }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('s', new THREE.Float32BufferAttribute(ss, 2));
    const sm = this.stars = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: this.u.uT, uDpr: { value: 1 } }, vertexShader: 'attribute vec2 s; uniform float uT,uDpr; varying vec3 c; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=(1.3+s.x*2.6)*uDpr; c=mix(vec3(.62,.76,1.),vec3(1.,.90,.76),s.y)*(.16+.75*s.x)*(.85+.15*sin(uT*(1.+s.y*2.)+s.y*40.)); }', fragmentShader: 'varying vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c*smoothstep(1.,.2,d),1.); }' });
    this.scene.add(new THREE.Points(sg, sm));
    this.dir = LL(...[60, 17]);
  }
  /** the globe is seen once; hand its maps back when we are down at sea */
  dispose() { for (const t of this.maps) t.dispose(); }
  /** k: 0 orbit → 1 dived in */
  update(t, k, aspect, phone, ptr) {
    this.u.uT.value = t;
    const yaw = -(58 - 6 * Math.sin(t * .05)) * Math.PI / 180, e = k * k * (3 - 2 * k), z = Math.pow(k, 2.2);
    this.spin.rotation.set(.32 + e * -.02 + ptr.y * .03, yaw + ptr.x * .06, 0);
    const D = phone ? 7.7 : 4.55; this.cam.aspect = aspect; this.cam.position.set(0, (1 - e) * (phone ? -.12 : -.04), D + (1.10 - D) * z); this.cam.lookAt(0, this.cam.position.y * (1 - e), 0); this.cam.rotation.z = e * -.35; this.cam.updateProjectionMatrix();
  }
}
/** The cloud deck the camera falls through: a slab of real volume, marched at reduced size and scaled up. */
export class Veil {
  constructor(puff) {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    this.u = { tP: { value: puff }, uK: { value: 0 }, uAsp: { value: 1.6 }, uSteps: { value: 30 } };
    const vs = 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=vec4(position.xy,0.,1.); }', q = (m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(); o.frustumCulled = false; s.add(o); return s; };
    this.march = q(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: this.u, vertexShader: vs, fragmentShader: /* glsl */`varying vec2 v; uniform sampler2D tP; uniform float uK,uAsp,uSteps;
      const vec3 L=normalize(vec3(-.62,.62,.55));      // sun, z is up
      float cover;
      // rounded tops over a flat base; fine billows eat into the surface
      float dens(vec3 p,bool fine){ if(p.z<0.||p.z>1.5) return 0.; vec2 q=p.xy;
        float big=textureLod(tP,q*.033+.3,0.).b, a=textureLod(tP,q*.088,0.).r; float top=(big*.95+a*.62-cover)*3.1;
        if(top<.0) return 0.; float d=min(top,1.5)-p.z;
        if(fine&&d>-.1&&d<.6) d-=(1.-textureLod(tP,q*.31+p.z*vec2(.11,-.07),0.).r)*.34+(1.-textureLod(tP,q*.72-p.z*vec2(.2,.13),0.).g)*.13;
        return clamp(d*5.,0.,1.)*smoothstep(0.,.14,p.z); }
      void main(){ float k=clamp(uK,0.,1.); bool two=k>.5; float s1=clamp(k/.5,0.,1.), s2=clamp((k-.5)/.5,0.,1.);
        // two decks: down into the first, out of the white above the second, and through its gaps
        float h=two?mix(3.4,-.25,s2*(1.3-.3*s2)):mix(6.4,.35,s1*(.55+.45*s1)); cover=two?mix(.76,1.13,smoothstep(.0,.72,s2)):mix(1.20,.70,smoothstep(0.,.85,s1));
        vec3 ro=vec3(two?vec2(9.3,4.)+vec2(.5,-1.2)*s2:vec2(1.1,-1.6)*s1,h), rd=normalize(vec3(v.x*uAsp*.56,v.y*.56+.05,-1.));
        float t0=max(0.,(ro.z-1.5)/-rd.z), t1=max(0.,ro.z/-rd.z); float T=1.; vec3 C=vec3(0.);
        float n=uSteps, st=(t1-t0)/n; float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); float t=t0+st*jit;
        if(st>0.) for(int i=0;i<44;i++){ if(float(i)>=n||T<.02) break; vec3 p=ro+rd*t; float d=dens(p,true);
          if(d>.004){ float s=dens(p+L*.10,true)*.55+dens(p+L*.28,true)*1.0+dens(p+L*.70,false)*1.7+dens(p+L*1.3,false)*1.2; float sun=exp(-s*.95)*.80+exp(-s*.25)*.20, up=clamp(p.z/1.2,0.,1.);
            vec3 c=vec3(.93,.92,.90)*sun+mix(vec3(.10,.19,.33),vec3(.27,.39,.55),up)*.62;
            float a=1.-exp(-d*st*17.); C+=T*a*c*.86; T*=1.-a; }
          t+=st; }
        // inside the thickest part everything goes to soft white, which hides the change of scene
        float fog=smoothstep(.37,.475,k)*smoothstep(.62,.52,k); vec2 fu=v*vec2(uAsp,1.)*mix(.20,.09,s1*.5+s2*.5); vec4 w=textureLod(tP,fu+.2,1.), w2=textureLod(tP,fu*2.3-.1,1.); vec3 fc=mix(vec3(.40,.53,.69),vec3(.93,.96,1.),clamp(w.r*.55+w2.b*.45+(w.r-textureLod(tP,fu+.2+vec2(-.02,.02),1.).r)*1.6+.06,0.,1.)*.86+.14);
        float A=1.-T; C=C*(1.-fog)+fc*fog; A=A+(1.-A)*fog; float en=smoothstep(0.,.10,k)*smoothstep(1.,.86,k); gl_FragColor=vec4(C*en,A*en); }` }));
    this.show = q(new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: this.rt.texture }, e: { value: new THREE.Vector2() } }, vertexShader: vs,
      fragmentShader: 'varying vec2 v; uniform sampler2D t; uniform vec2 e; void main(){ vec2 u=v*.5+.5; vec4 c=texture2D(t,u)*.4; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)*e*.85; c+=texture2D(t,u+o)*.15; } c.rgb+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/200.*c.a; gl_FragColor=c; }' }));
  }
  resize(w, h, q) { const s = [.3, .4, .5][q] * Math.min(1, 1500 / Math.max(w, h)) ; this.rt.setSize(Math.max(4, Math.round(w * s)), Math.max(4, Math.round(h * s))); this.show.children[0].material.uniforms.e.value.set(1 / this.rt.width, 1 / this.rt.height); this.u.uAsp.value = w / h; this.u.uSteps.value = [18, 24, 34][q]; }
  draw(r, cam, k) { this.u.uK.value = k; r.setRenderTarget(this.rt); r.render(this.march, cam); r.setRenderTarget(null); r.render(this.show, cam); }
}
