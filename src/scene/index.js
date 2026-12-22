import * as THREE from 'three';
import { bakeWaves, bakeNoise, bakePuff, bakeClouds } from './noise.js';
import { Water } from './water.js';
import { Wake } from './wake.js';
import { Ship, CONT } from './ship.js';
import { Islands } from './islands.js';
import { Sky } from './sky.js';
import { Buoys } from './buoys.js';
import { Port } from './port.js';
import { Globe, Veil } from './globe.js';
import { DemoBox, ACCENT } from './box.js';
import { lightAt, toLight } from './light.js';
import { at, LENGTH, locate, segs } from '../voyage.js';

const TILT = .175, FOV = 35, TAN = Math.tan(FOV * Math.PI / 360), lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
// [height, ship x, ship y] in normalised screen units; one entry per chapter
const DESK = [[92, .02, .30], [178, .04, .34], [43, -.02, .56], [100, .0, .47], [108, .0, .53], [104, .06, .24], [88, .04, .47], [98, .02, .40]];
const PHONE = [[134, .02, .44], [215, .0, .50], [92, .0, .60], [140, .0, .42], [142, .0, .48], [165, .02, .57], [140, .0, .62], [132, -.02, .46]];

export class Stage {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.setClearColor('#01060f', 1);
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(FOV, 1, .5, 1200);
    this.waves = bakeWaves(r); this.noise = bakeNoise(r); this.puff = bakePuff(r); this.cumulus = bakeClouds(r, this.puff);
    this.flow = new THREE.Vector2(); this.t = 0; this.speed = 4; this.follow = new THREE.Vector2(); this.ptr = new THREE.Vector2(); this.ptrW = new THREE.Vector4();
    this.water = new Water(this.waves, this.noise, this.cumulus); this.scene.add(this.water.mesh);
    this.wake = new Wake(r, this.noise, 512);
    this.ship = new Ship(); this.scene.add(this.ship.group);
    this.world = new THREE.Group(); this.scene.add(this.world);
    this.islands = new Islands(r, this.noise, this.puff); this.world.add(this.islands.group);
    this.buoys = new Buoys(); this.world.add(this.buoys.group);
    this.port = new Port(this.ship); this.world.add(this.port.group);
    this.sky = new Sky(this.noise, this.cumulus); this.scene.add(this.sky.group);
    this.globe = new Globe(this.noise); this.veil = new Veil(this.puff);
    this.box = new DemoBox(r); this.boxRig = new THREE.Group(); this.boxRig.add(this.box.group); this.scene.add(this.boxRig);
    // the orange container of the finale, and two small lights that follow whichever hero container is on stage
    this.fbox = new DemoBox(r, ACCENT); this.fbox.cargo = false; this.fbox.maxAngle = 1.84; this.fbox.group.visible = false; this.scene.add(this.fbox.group); this.fexit = 0;
    this.inLight = new THREE.PointLight('#d7e9ff', 0, 0, 1.2); this.doorLight = new THREE.PointLight('#ffe2bd', 0, 0, 1.2); this.scene.add(this.inLight, this.doorLight);
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .03; this.sun.shadow.radius = 2.5;
    const sc = this.sun.shadow.camera; sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 10; sc.far = 140; this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight('#fff', '#000', 1); this.scene.add(this.hemi);
    this.L = {}; this.lift = 0; this.finale = 0; this.dive = 0; this.mode = 'globe'; this.quality = 2; this.beat = { on: false, cam: 0, lift: 0, turn: 0, pass: 0 }; this.v = new THREE.Vector3(); this.formTarget = new THREE.Vector3(); this.boxTarget = { x: -.45, y: -.35 };
    this.view = { cx: 0, cz: 0, h: 90 }; this.arrive = 1; this.hot = -1; this.finaleGoal = 0; this.boxSpin = .5; this.boxTilt = 0;
    this.resize();
  }

  setQuality(q) {
    this.quality = q; this.wake.setResolution([128, 256, 512][q]); this.ship.setQuality(q);
    this.port.yard.count = q === 0 ? Math.floor(this.port.yardN * .5) : this.port.yardN;
    this.sun.shadow.mapSize.set(...(q === 2 ? [2048, 2048] : [1024, 1024])); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    this.resize();
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.phone = w < 760 || w / h < .8; this.w = w; this.h = h;
    const cap = this.phone ? 1.5 : 2, q = this.quality ?? 2; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, cap) * [.7, .88, 1][q]); this.r.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.veil.resize(w * this.r.getPixelRatio(), h * this.r.getPixelRatio(), q); this.globe.stars.uniforms.uDpr.value = this.r.getPixelRatio(); this.px = this.r.domElement.height / (2 * TAN);
  }

  camera(cf, dt) {
    const T = this.phone ? PHONE : DESK, i = Math.min(6, Math.floor(cf)), f = cf - i, a = T[i], b = T[i + 1], as = this.cam.aspect;
    // keep the ship's share of the width on narrow or very wide windows
    const fit = this.phone ? clamp(.462 / as, .72, 1.12) : clamp(1.6 / as, .8, 1.5);
    let h = lerp(a[0], b[0], f) * fit, sx = lerp(a[1], b[1], f), sy = lerp(a[2], b[2], f);
    const m = f * (1 - f) * 4; h += m * (this.phone ? 14 : 16);
    // arrival from the clouds: start high and ahead of the ship, let it sail into frame
    const e = 1 - Math.pow(1 - this.arrive, 3); h = lerp(h * 3.1, h, e);
    const roll = this.phone ? -.33 : 0, hh = h * TAN;
    const lead = (1 - e) * (this.phone ? 34 : 74);
    const ox = -sx * hh * as - lead + this.ptr.x * h * .012 - this.follow.x, oy = sy * hh - this.ptr.y * h * .01 + this.follow.y;
    const c = Math.cos(roll), s = Math.sin(roll); let cx = c * ox - s * oy, cz = s * ox + c * oy;
    if (this.beat.on) { const k = this.beat.cam, q = this.ship.slot; h = lerp(h, this.phone ? 62 : 42, k); cx = lerp(cx, q.x, k); cz = lerp(cz, q.z + 1, k); }
    this.cam.up.set(s, 0, -c); const bk = h * Math.tan(TILT);
    this.cam.position.set(cx - s * bk, h, cz + c * bk); this.cam.lookAt(cx, 0, cz);
    this.view = { cx, cz, h, roll, hh, ppu: this.h / (2 * hh) };
  }
  /** ground point (or point at height y) under a normalised screen position */
  unproject(nx, ny, y, out) { const v = out.set(nx, ny, .5).unproject(this.cam).sub(this.cam.position); return v.multiplyScalar((y - this.cam.position.y) / v.y).add(this.cam.position); }
  project(x, y, z) { const v = this.v.set(x, y, z).project(this.cam); return { x: (v.x + 1) * .5 * this.w, y: (1 - v.y) * .5 * this.h }; }

  update(dt, loc) {
    dt = Math.min(dt, .05); this.t += dt; const t = this.t, seaOn = this.mode !== 'globe';
    this.loc = loc;
    if (!seaOn) { this.globe.update(t, this.dive, this.cam.aspect, this.phone, this.ptr); return; }
    const L = lightAt(loc.cf, this.L), r = at(loc.dist);
    // sailing -------------------------------------------------------------
    const dd = loc.dist - (this.lastDist ?? loc.dist); this.lastDist = loc.dist;
    const dock = clamp((loc.cf - 6.45) / .5, 0, 1), amb = lerp(this.phone ? 4.6 : 5.2, .0, dock * dock * (3 - 2 * dock)) + (1 - this.arrive) * 16;
    const move = Math.max(dd, -amb * dt * .55) + amb * dt;
    this.flow.x += r.tx * move; this.flow.y += r.tz * move;
    this.speed = damp(this.speed, clamp(move / dt, 0, 60), 3.2, dt);
    const lagX = clamp((dd / dt) * .045, -5, 5); this.follow.x = damp(this.follow.x, lagX, 1.6, dt); this.follow.y = damp(this.follow.y, clamp(r.tz * dd / dt * .05, -3, 3), 1.6, dt);
    this.yaw = damp(this.yaw ?? r.yaw, r.yaw, 5, dt);
    this.world.position.set(-r.x, 0, -r.z); this.dist = loc.dist;
    this.camera(loc.cf, dt); this.cam.updateMatrixWorld();
    const V = this.view;

    // light ---------------------------------------------------------------
    toLight(this.sun.color, L.key); this.sun.intensity = L.keyI; this.sun.position.set(L.sun[0] * 46, 40 * L.el + 22, L.sun[1] * 46); toLight(this.hemi.color, L.hemi); toLight(this.hemi.groundColor, L.gnd); this.hemi.intensity = L.hemiI;
    this.sun.castShadow = this.quality > 0;

    // pointer ripple ------------------------------------------------------
    if (this.ptrOn) { this.unproject(this.ptrN.x, this.ptrN.y, 0, this.v); this.ptrW.set(this.v.x, this.v.z, this.ptrOn * 5, 0); this.ptrOn *= .86; if (this.ptrOn < .02) this.ptrOn = 0; } else this.ptrW.z = 0;
    const churn = Math.max(0, 1 - dock * 1.02);
    this.wake.mat.uniforms.uShip.value = churn;
    this.wake.step(dt, this.flow, Math.min(this.speed, 26), this.yaw, t, this.ptrW);

    // water ---------------------------------------------------------------
    const u = this.water.u; u.tS.value = this.wake.texture; u.uFlow.value.copy(this.flow); u.uResid.value.copy(this.wake.resid); u.uTime.value = t; u.uYaw.value = this.yaw; u.uSimPx.value.setScalar(152 / 1024);
    u.uLod.value = clamp(Math.log2(V.h / (this.phone ? 100 : 82) * 900 / Math.min(1100, this.h * (this.phone ? 1.15 : 1))), -1, 5);
    u.uSun.value.set(...L.sun); for (const [k, n] of [['uDeep', 'deep'], ['uNear', 'near'], ['uGlint', 'glint'], ['uSky', 'sky']]) u[k].value.setRGB(...L[n]);
    u.uGlintAmt.value = L.glintAmt; u.uSwell.value = L.swell; u.uRain.value = L.rain; u.uCloud.value = this.quality > 0 ? Math.min(1, L.cloud) : 0; u.uShadow.value = L.shadow; u.uLights.value = L.lights; u.uMinor.value = L.minor; u.uDay.value = L.day;
    u.uShipLight.value.setRGB(1, .74, .42); u.uCloudOff.value.set(-L.sun[0] * -16, -L.sun[1] * -16);
    const pd = LENGTH - loc.dist, pv = pd < 190; for (let i = 0; i < 8; i++) { const w = u.uLamp.value[i]; w.set((i - 3.5) * 15 - pd, -2.6, 6.8, pv ? .85 : 0); }

    // world ---------------------------------------------------------------
    this.ship.update(t, this.yaw, L.lights, L.swell * (1 - dock * .7), this.px);
    const R = V.hh * Math.max(1, this.cam.aspect) + 20;
    this.islands.update(t, L, r, this.hot, R);
    this.activeBuoy = this.buoys.update(t, loc.dist, this.px);
    this.sky.update(t, dt, L, this.flow, loc.cf, V, this.quality);
    this.finale = damp(this.finale, this.finaleGoal, this.finaleGoal ? .9 : 1.6, dt); if (Math.abs(this.finale - this.finaleGoal) < .004) this.finale = this.finaleGoal;
    this.port.update(t, pv, L.lights, this.px, this.finale); this.inLight.intensity = this.doorLight.intensity = 0;
    this.box.setEnv(.18 + L.day * .34); this.finaleBox(L);

    // the container that lifts off in chapter 3 -----------------------------
    const goal = loc.ch === 2 && (loc.hold || Math.abs(loc.cf - 2) < .12) ? 1 : 0; this.lift = damp(this.lift, goal, goal ? 1.9 : 3.4, dt); if (goal === 0 && this.lift < .003) this.lift = 0; const k = this.lift, e = k * k * (3 - 2 * k), g = this.boxRig;
    g.visible = k > 0 || this.beat.on; 
    if (this.beat.on) this.opening(g);
    else if (g.visible) {
      const s = this.ship.slot, start = this.ship.body.localToWorld(this.v.copy(s)); const sx = start.x, sy = start.y, sz = start.z;
      const Y = this.phone ? 22 : 13, tgt = this.unproject(this.boxTarget.x, this.boxTarget.y, Y, new THREE.Vector3());
      const sc = lerp(CONT.l / 12.19, (this.phone ? .86 : .84), e);
      g.position.set(lerp(sx, tgt.x, e), lerp(sy, tgt.y, Math.min(1, e * 1.5)) , lerp(sz, tgt.z, e)); g.scale.setScalar(sc);
      const spin = this.boxSpin + Math.sin(t * .32) * .20; g.rotation.set(lerp(0, -.82 + Math.sin(t * .5) * .05 + this.boxTilt, e), 0, 0); this.box.group.rotation.set(0, lerp(this.yaw, spin - 1.22, e), 0);
      this.box.layout();
    }
  }
  /** the crane hands the orange container over to this one, which lands in front of us and holds the form */
  finaleBox(L) {
    const F = this.fbox, g = F.group, fly = clamp((this.finale - .5) / .5, 0, 1), V3 = THREE.Vector3; g.visible = fly > 0 && this.fexit < 1 && !!this.formR; this.port.box.visible = fly <= 0 && this.fexit === 0; if (!g.visible) return;
    const e = fly * fly * (3 - 2 * fly), R = this.formR, D = 15, k = 2 * TAN / this.h; // world units per pixel at distance 1
    const ray = new V3((R.x + R.w / 2) / this.w * 2 - 1, 1 - (R.y + R.h / 2) / this.h * 2, .5).unproject(this.cam).sub(this.cam.position).normalize(), fw = this.cam.getWorldDirection(new V3()), up = new V3().setFromMatrixColumn(this.cam.matrixWorld, 1);
    const X = ray.clone().negate(), Z = new V3().crossVectors(X, up).normalize(), Y = new V3().crossVectors(Z, X), dist = D / ray.dot(fw);
    const sz = R.w * k * D / 2.14, sy = R.h * k * D / 2.27, sx = Math.min(sz, sy) * .62, st = this.port.group.localToWorld(this.port.box.position.clone());
    const tgt = this.cam.position.clone().addScaledVector(ray, dist + 6.09 * sx); const ex = this.fexit * this.fexit; tgt.addScaledVector(Y, ex * this.h * k * D * 1.7).addScaledVector(X, ex * 3);
    const sc = CONT.l / 12.19; g.scale.set(lerp(sc, sx, e), lerp(sc * 1.09, sy, e), lerp(sc * 1.09, sz, e));
    g.position.lerpVectors(st, tgt, e); g.position.y += Math.sin(e * Math.PI) * 4;
    const j = F.jolt * .35 + Math.sin(e * Math.PI) * .10 + ex * .10, q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(j * .5, j * .4, j)));
    g.quaternion.slerpQuaternions(new THREE.Quaternion(), q1, e); F.setEnv(.55); F.layout(); g.updateWorldMatrix(true, false);
    const w = (x, y, z) => g.localToWorld(new V3(x, y, z)); this.inLight.position.copy(w(1.2, .9, 0)); this.inLight.intensity = 9 * F.opened; this.doorLight.position.copy(w(10.5, 2.4, -1.9)); this.doorLight.intensity = 85 * e; void L;
  }
  /** opening beat: one container is thrown up off the deck, closed, front face to us, fills the view and flies on past */
  opening(g) {
    const b = this.beat, V3 = THREE.Vector3, st = this.ship.body.localToWorld(new V3().copy(this.ship.slot)), ease = (x) => x * x * (3 - 2 * x), l = b.lift, c = this.cam;
    const fw = c.getWorldDirection(new V3()), up = new V3().setFromMatrixColumn(c.matrixWorld, 1), s1 = 1;
    const face = Math.max(4.35, 2.44 / (2 * TAN * this.cam.aspect) * 1.05), T = c.position.clone().addScaledVector(fw, face + 6.1 * s1).addScaledVector(up, b.pass * 8).addScaledVector(fw, -b.pass * (this.phone ? 5.5 : 2.4));
    g.position.lerpVectors(st, T, l); g.scale.setScalar(lerp(CONT.l / 12.19, s1, Math.min(1, l * 1.25))); g.rotation.set(0, 0, 0);
    const X = c.position.clone().sub(g.position).normalize(), Z = new V3().crossVectors(X, up).normalize(), Y = new V3().crossVectors(Z, X), k = ease(b.turn);
    const q0 = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), this.yaw), q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    // the throw leaves a little roll and wobble that dies out at the top
    const w = 1 - ease(clamp(l * 1.02, 0, 1)); q1.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.75 * w + b.pass * .10, .10 * w, .12 * w)));
    this.box.group.quaternion.slerpQuaternions(q0, q1, k); this.box.layout(); this.box.group.updateWorldMatrix(true, false);
    this.doorLight.position.copy(this.box.group.localToWorld(new V3(9.6, 1.9, 2.1))); this.doorLight.intensity = 7 * l;
  }
  render() {
    const r = this.r; r.setRenderTarget(null); r.clear();
    if (this.mode === 'globe') r.render(this.globe.scene, this.globe.cam); else r.render(this.scene, this.cam);
    if (this.veilK > 0 && this.veilK < 1) this.veil.draw(r, this.cam, this.veilK);
  }
}
export { locate, segs };
