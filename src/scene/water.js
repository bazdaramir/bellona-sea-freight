import * as THREE from 'three';
import { SIM } from './wake.js';

const FRAG = /* glsl */`
precision highp float;
varying vec3 vW;
uniform sampler2D tW, tN, tS;
uniform vec2 uFlow, uResid, uSimPx, uSun, uCloudOff; uniform vec4 uWin; uniform float uTime, uLod;
uniform vec3 uDeep, uNear, uGlint, uSky, uShipLight; uniform float uGlintAmt, uSwell, uRain, uCloud, uYaw, uShipOn, uShadow, uLights, uMinor, uDay;
uniform vec4 uLamp[8]; uniform vec3 uLampCol;
mat2 R(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
vec4 sim(vec2 p){ vec2 u=(p+uResid-uWin.xy)/uWin.zw; vec2 b=step(vec2(0.),u)*step(u,vec2(1.)); return texture2D(tS,u)*b.x*b.y; }
float hull(vec2 p, float soft){ // soft mask of the ship outline, local space
  float hb = 2.75*pow(clamp((p.x+15.2)/7.5,0.,1.),.55);
  return smoothstep(soft,-soft,abs(p.y)-hb)*smoothstep(-15.4-soft,-15.2+soft,p.x)*smoothstep(15.+soft,15.-soft,p.x);
}
// sharp sun sparkle at one level of detail
float sparkle(vec2 wp, vec2 big, float bias, float f){
  vec2 a = texture2D(tW, R(.35)*wp*.142*f + uTime*vec2(.021,-.016)).xy;
  vec2 b = texture2D(tW, R(-.5)*wp*.101*f - uTime*vec2(.017,.019)).xy;
  vec2 c = texture2D(tW, R(1.1)*wp*.25*f + uTime*vec2(-.03,.024)).xy;
  vec2 s = a*.62 + b*.58 + c*.40 + big;
  vec2 d = s - uSun;
  d = R(-1.05)*d; d.x*=.62;                              // stretch along the streaks
  return smoothstep(bias, bias*.42, length(d));
}
float ring(vec2 p, float t){ // rain rings
  vec2 i=floor(p), f=fract(p)-.5; vec3 h=fract(i.xyx*vec3(.1031,.1030,.0973)); h+=dot(h,h.yzx+33.33); h=fract((h.xxy+h.yzz)*h.zyx);
  float a=fract(t+h.z); vec2 o=(h.xy-.5)*.5; float r=length(f-o);
  return smoothstep(.034,.0,abs(r-a*.30))*(1.-a)*(1.-a)*step(.35,h.x);
}
void main(){
  vec2 p = vW.xz, wp = p + uFlow;
  vec2 P = vec2(cos(uYaw)*p.x - sin(uYaw)*p.y, sin(uYaw)*p.x + cos(uYaw)*p.y);

  // --- surface slope -------------------------------------------------
  vec4 w0 = texture2D(tW, R(.2)*wp*.0062 + uTime*vec2(.0021,.0012));
  vec4 w1 = texture2D(tW, R(-.3)*wp*.0205 + uTime*vec2(-.0052,.0044));
  vec4 w2 = texture2D(tW, R(.7)*wp*.057 + uTime*vec2(.011,.009));
  vec2 big = w0.xy*.42*uSwell + w1.xy*.34*uSwell;
  vec2 slope = big + w2.xy*.42;

  // --- wake ----------------------------------------------------------
  vec4 s = sim(p);
  float e = uSimPx.x;
  vec2 ws = vec2(sim(p+vec2(e,0.)).x-sim(p-vec2(e,0.)).x, sim(p+vec2(0.,e)).x-sim(p-vec2(0.,e)).x)/(2.*e);
  ws = clamp(ws,-1.2,1.2);
  slope += ws*1.5;

  // --- large scale variation -----------------------------------------
  vec4 nA = texture2D(tN, wp*.0043 + uTime*.0008);
  vec2 dp = R(1.02)*wp;                                    // diagonal axis of the streaks
  float st1 = texture2D(tN, dp*vec2(.0052,.0215)+vec2(uTime*.0016,0.)).r;
  float st2 = texture2D(tN, dp*vec2(.0125,.047)+vec2(.3-uTime*.0022,.6)).r;
  float streak = smoothstep(.45,.74, st1*.62+st2*.46);
  float patchy = smoothstep(.30,.66, nA.r);

  // --- cloud shadow --------------------------------------------------
  float cl = 0.;
  if(uCloud>.01){ vec2 cp=(wp+uCloudOff)*.0062; cl = smoothstep(.52,.80, texture2D(tN,cp).r*.8+texture2D(tN,cp*2.7).r*.24)*uCloud; }

  // --- body colour ---------------------------------------------------
  float r = length(p*vec2(.82,1.));
  vec3 col = mix(uNear, uDeep, smoothstep(4., 78., r));
  col *= .66+.42*nA.r;
  float shade = dot(slope, normalize(uSun+1e-4));
  col += uNear*shade*.36 + uSky*max(shade,0.)*.10;
  col += uNear*(w1.z*.045+w0.z*.05)*uSwell;
  float grain = texture2D(tW, wp*.24+uTime*vec2(.03,-.02)).z*.5 + texture2D(tW, R(.9)*wp*.13-uTime*.018).z*.5;
  col *= 1.+grain*.085*uMinor;
  col *= 1.-cl*.42;

  // --- aerated water behind the ship ---------------------------------
  float churnTex = texture2D(tN, wp*.034+uTime*.004).r;
  float churn = s.w*smoothstep(.12,.75,churnTex+s.w*.5);
  col = mix(col, mix(uNear*1.9+vec3(.0,.035,.05), uSky*.42+vec3(0.,.05,.07)*uDay, .5), clamp(churn*.62,0.,.7));

  // --- ship shadow and contact ---------------------------------------
  vec2 sh = -normalize(uSun+1e-4);
  vec2 shL = vec2(cos(uYaw)*sh.x - sin(uYaw)*sh.y, sin(uYaw)*sh.x + cos(uYaw)*sh.y);
  vec2 wob = slope*.55;
  float shd = max(hull(P-shL*uShadow*.45+wob,.30), hull(P-shL*uShadow+wob,.7)*.9);
  float contact = hull(P*vec2(.985,.86),1.5);
  float shadowed = max(shd, contact*.85)*uShipOn;
  col *= 1.-shadowed*.66;

  // --- sun glints ----------------------------------------------------
  float l0 = floor(uLod), lf = smoothstep(0.,1.,fract(uLod));
  float dens = streak*(.35+.75*patchy);
  float bias = .13 + .62*dens + .10*uSwell*max(w1.z*.12,0.);
  bias += clamp(length(ws)*.55,0.,.30);
  vec2 bs = big*.55 + ws*.9;
  float g = sparkle(wp, bs, bias, exp2(-l0));
  if(lf>.01) g = mix(g, sparkle(wp, bs, bias, exp2(-l0-1.)), lf);
  float tw = .55+.45*sin(uTime*(2.2+3.*nA.b)+nA.a*40.+w2.z*3.);
  float gl = g*(.45+.75*tw)*(1.-cl*.92)*(1.-shadowed)*uGlintAmt*(1.-.75*clamp(s.z,0.,1.));
  vec3 gcol = mix(uGlint*mix(vec3(.72,.62,.62),vec3(.42,.66,1.),clamp(uGlint.b/uGlint.r,0.,1.)), uGlint*1.06+.02, smoothstep(.25,.85,g));
  col += gcol*gl;
  // soft skylight sheen along the same streaks
  col += uSky*streak*.045*(1.-cl);
  // wake crests catch the light
  col += (uGlint*.4+uSky*.3)*max(dot(ws,normalize(uSun+1e-4)),0.)*.26*(1.-shadowed*.7);

  // --- foam ----------------------------------------------------------
  float lace = texture2D(tN, wp*.085).g*.62 + texture2D(tN, R(.8)*wp*.19).g*.44 + (texture2D(tN,wp*.05).b-.5)*.5;
  float f = s.z;
  lace += (texture2D(tN, R(1.7)*wp*.41).b-.5)*.34;
  float foam = smoothstep(1.00-f*1.12, 1.42-f*.80, lace+.18);
  foam = clamp(foam*smoothstep(.02,.30,f),0.,1.);
  float fl = .62+.5*dot(slope,normalize(uSun+1e-4))+.25*lace;
  vec3 foamCol = (uGlint*.46+uSky*.62)*clamp(fl,.35,1.25);
  // whitecaps in heavy weather
  float cap = smoothstep(1.15,1.75,w1.z*.42+w0.z*.22+w2.z*.22)*smoothstep(1.2,2.2,uSwell);
  foam = max(foam, cap*smoothstep(.42,.75,lace)*.75);
  col = mix(col, foamCol, foam*(.90-.42*shadowed));

  // --- rain ----------------------------------------------------------
  if(uRain>.01){
    float rr = ring(wp*.42,uTime*1.1)+ring(R(.5)*wp*.60+7.3,uTime*1.4+.4)+ring(R(.9)*wp*.86+2.,uTime*1.7+.7);
    col += (uSky*.40+.03)*rr*uRain;
  }

  // --- lamps at night: warm light broken up by the waves --------------
  if(uLights>.01){
    float gg = sparkle(wp*1.35+4., big*.4, .46, exp2(-l0));
    float br = .16+1.35*gg+.30*max(0.,.5+w2.z*.4);
    vec3 L=vec3(0.);
    for(int i=0;i<8;i++){ vec2 dd=p-uLamp[i].xy; float d2=dot(dd,dd); float R2=uLamp[i].z*uLamp[i].z; L += uLampCol*uLamp[i].w*exp(-d2/R2)*br; }
    vec2 hd=vec2(max(abs(P.x)-13.,0.),max(abs(P.y)-2.6,0.)); float hl=exp(-dot(hd,hd)*.075)*uShipOn;
    L += uShipLight*hl*br*.62;
    col += L*uLights;
  }
  gl_FragColor = vec4(col,1.);
}`;

export class Water {
  constructor(waves, noise) {
    const V2 = THREE.Vector2, C = THREE.Color;
    this.u = {
      tW: { value: waves }, tN: { value: noise }, tS: { value: null },
      uFlow: { value: new V2() }, uResid: { value: new V2() }, uSimPx: { value: new V2(0.15, 0.15) }, uSun: { value: new V2(-0.9, -0.9) },
      uCloudOff: { value: new V2() }, uWin: { value: new THREE.Vector4(SIM.x0, SIM.z0, SIM.w, SIM.h) },
      uTime: { value: 0 }, uLod: { value: 0 },
      uDeep: { value: new C() }, uNear: { value: new C() }, uGlint: { value: new C() }, uSky: { value: new C() },
      uShipLight: { value: new C() }, uGlintAmt: { value: 1 }, uSwell: { value: 1 }, uRain: { value: 0 }, uCloud: { value: 1 },
      uYaw: { value: 0 }, uShipOn: { value: 1 }, uShadow: { value: 2 }, uLights: { value: 0 }, uMinor: { value: 1 }, uDay: { value: 1 },
      uLamp: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 1, 0)) }, uLampCol: { value: new C(1, 0.72, 0.4) },
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, fragmentShader: FRAG,
      vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), m);
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
  }
}
