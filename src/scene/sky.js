import * as THREE from 'three';
import { CLOUDS } from './noise.js';

/** Clouds and thin mist between the camera and the sea, gulls with shadows, the plane's shadow, rain. */
export class Sky {
  constructor(noise, cumulus) {
    this.group = new THREE.Group();
    const cu = this.cu = { tN: { value: noise }, tP: { value: cumulus }, uShade: { value: new THREE.Color() }, uFlow: { value: new THREE.Vector2() }, uTime: { value: 0 }, uAmt: { value: 1 }, uMist: { value: .5 }, uCol: { value: new THREE.Color() }, uClear: { value: new THREE.Vector3(0, 0, 26) } };
    this.clouds = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: cu, transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`varying vec3 vW; uniform sampler2D tN,tP; uniform vec2 uFlow; uniform float uTime,uAmt,uMist; uniform vec3 uCol,uClear,uShade;
      ${CLOUDS}
      void main(){ vec2 wp=vW.xz+uFlow;
        float m=smoothstep(.35,.95,texture2D(tN,wp*vec2(.0021,.0052)+uTime*.0011).r*.7+texture2D(tN,wp*.0095-uTime*.002).r*.35)*.12*uMist;
        float r=length((vW.xz-uClear.xy)*vec2(.62,1.)), clr=smoothstep(uClear.z*.55,uClear.z*1.6,r);
        vec3 k=texture2D(tP,CUV(wp)).rgb; float a=k.g*cover(wp)*min(uAmt,1.)*clr;
        vec3 c=(uCol*k.r+uShade*vec3(.86,.98,1.14)*(k.b*.72+k.g*.28))/max(k.g,.02); m*=mix(.12,1.,clr);
        float al=a+m*(1.-a); gl_FragColor=vec4((c*a+uCol*.8*m*(1.-a))/max(al,.001),al); }`,
    }));
    this.clouds.position.y = 26; this.clouds.renderOrder = 10; this.group.add(this.clouds);

    // gulls ---------------------------------------------------------------
    const wing = (s) => [[0, 0, -.16], [0, 0, .20], [s * .75, .0, -.20], [s * .75, 0, -.20], [0, 0, .20], [s * .72, 0, .06], [s * .75, 0, -.20], [s * .72, 0, .06], [s * 1.55, 0, .16]];
    const body = [[-.09, .02, .1], [.09, .02, .1], [0, .02, -.52], [-.09, .02, .1], [0, .02, .62], [.09, .02, .1]];
    const v = [...wing(1), ...wing(-1), ...body].flat(), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    const mk = (col, a, blur) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uC: { value: new THREE.Color(col) }, uA: { value: a } },
      vertexShader: 'uniform float uT; varying float vX; void main(){ vec3 p=position; float x=abs(p.x); vX=x; float f=sin(uT); p.y+=f*x*.55*smoothstep(0.,1.,x); p.x*=1.-.12*abs(f)*x; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
      fragmentShader: 'uniform vec3 uC; uniform float uA; varying float vX; void main(){ gl_FragColor=vec4(mix(uC,uC*.35,smoothstep(1.15,1.5,vX)),uA); }',
    });
    this.gulls = [0, 1, 2].map((i) => {
      const a = new THREE.Mesh(g, mk('#e9eef0', 1)), b = new THREE.Mesh(g, mk('#000814', .34));
      a.scale.setScalar(1.0); b.scale.setScalar(1.15); a.renderOrder = 12; b.renderOrder = 2; this.group.add(a, b); a.frustumCulled = b.frustumCulled = false;
      return { a, b, o: i * 2.1 };
    });

    // aircraft shadow -------------------------------------------------------
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
    x.filter = 'blur(5px)'; x.fillStyle = '#000'; x.translate(256, 256);
    const poly = (p) => { x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a, b)); x.closePath(); x.fill(); };
    x.beginPath(); x.ellipse(0, 0, 200, 17, 0, 0, 7); x.fill();
    for (const s of [-1, 1]) { poly([[-52, s * 8], [18, s * 8], [92, s * 196], [66, s * 198]]); poly([[140, s * 5], [168, s * 5], [198, s * 66], [182, s * 66]]); x.fillRect(-28, s * 64 - 8, 44, 16); x.fillRect(12, s * 118 - 7, 38, 14); }
    const tex = new THREE.CanvasTexture(c);
    this.plane = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: .5 }));
    this.plane.renderOrder = 3; this.plane.visible = false; this.group.add(this.plane);

    // falling rain, streaks toward the sea ------------------------------------
    const n = 700, rp = new Float32Array(n * 6), rs = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const X = (Math.random() - .5) * 110, Z = (Math.random() - .5) * 80, s = Math.random(); rp.set([X, 0, Z, X, 1, Z], i * 6); rs.set([s, s], i * 2); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('s', new THREE.BufferAttribute(rs, 1));
    this.rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uA: { value: 0 } },
      vertexShader: 'attribute float s; uniform float uT; varying float a; void main(){ float h=fract(s*17.-uT*(1.2+s)); vec3 p=vec3(position.x+h*3.,h*62.+position.y*2.6,position.z+h*1.5); a=position.y*smoothstep(0.,.1,h)*smoothstep(1.,.75,h); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
      fragmentShader: 'varying float a; uniform float uA; void main(){ gl_FragColor=vec4(.72,.84,.92,a*.34*uA); }' }));
    this.rain.frustumCulled = false; this.rain.renderOrder = 15; this.group.add(this.rain);
  }

  update(t, dt, L, flow, cf, cam, q) {
    const u = this.cu; u.uFlow.value.copy(flow); u.uTime.value = t; u.uAmt.value = L.cloud; u.uMist.value = L.mist;
    u.uCol.value.setRGB(...L.sky).lerp(new THREE.Color().setRGB(...L.key), .28 * L.day).multiplyScalar(.27 + .60 * L.day); u.uShade.value.setRGB(...L.sky).lerp(new THREE.Color().setRGB(...L.near), .42).multiplyScalar(.24 + .52 * L.day);
    this.clouds.visible = q > 0 || L.mist > .8;
    const sh = [-L.sun[0], -L.sun[1]];
    this.gulls.forEach((g, i) => {
      const s = .055 + i * .012, a = t * s * 2 + g.o, R = 22 + i * 7, X = Math.cos(a) * R * 1.25 + 4 * Math.sin(a * 2.3) + cam.cx, Z = Math.sin(a) * R * .75 + cam.cz * .6 + 3 * Math.cos(a * 1.7);
      const vx = -Math.sin(a) * R * 1.25 + 9.2 * Math.cos(a * 2.3), vz = Math.cos(a) * R * .75 - 5.1 * Math.sin(a * 1.7);
      const yaw = Math.atan2(-vx, -vz), y = 11 + i * 2.2;
      g.a.position.set(X, y, Z); g.b.position.set(X + sh[0] * 4.5, .25, Z + sh[1] * 4.5); g.a.rotation.y = g.b.rotation.y = yaw; g.a.rotation.z = .22;
      const fl = Math.sin(t * .6 + g.o) > -.1 ? t * 7.5 + g.o : .35; g.f = (g.f ?? 0) + (Math.sin(fl) - (g.f ?? 0)) * .3;
      for (const m of [g.a, g.b]) { m.material.uniforms.uT.value = Math.asin(THREE.MathUtils.clamp(g.f, -1, 1)); m.visible = L.day > .3; }
      g.a.material.uniforms.uC.value.setRGB(...L.key).multiplyScalar(.5 + .42 * L.day); g.b.material.uniforms.uA.value = .32 * L.day;
    });
    const pk = 1 - Math.min(1, Math.abs(cf - 5) * 2.2); this.plane.visible = pk > 0;
    if (pk > 0) { const u2 = (t * .055) % 1; this.plane.position.set(75 - u2 * 170 + cam.cx, .3, 34 - u2 * 40 + cam.cz * .4); this.plane.rotation.y = -.23; this.plane.material.opacity = .46 * pk; }
    this.rain.visible = L.rain > .02; this.rain.material.uniforms.uT.value = t; this.rain.material.uniforms.uA.value = L.rain; this.rain.position.set(cam.cx, 0, cam.cz);
  }
}
