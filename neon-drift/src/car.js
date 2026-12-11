import * as THREE from 'three';
import { HALF_WIDTH } from './track.js';

/* ============================================================
   CAR — procedural supercar model + arcade drift physics
   ============================================================ */

/* --- lofted hull: stations of (z, halfWidth, bottomY, topY) --- */
function loft(stations, radial = 20, roundness = 3.0) {
  const pos = [], uv = [], idx = [];
  const n = stations.length;
  for (let i = 0; i < n; i++) {
    const st = stations[i];
    const yc = (st.y0 + st.y1) / 2;
    const hh = (st.y1 - st.y0) / 2;
    for (let k = 0; k <= radial; k++) {
      const t = (k / radial) * Math.PI * 2;
      const cx = Math.cos(t), sy = Math.sin(t);
      const x = st.hw * Math.sign(cx) * Math.pow(Math.abs(cx), 2 / roundness);
      const y = yc + hh * Math.sign(sy) * Math.pow(Math.abs(sy), 2 / roundness);
      pos.push(x, y, st.z);
      uv.push(k / radial, i / (n - 1));
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let k = 0; k < radial; k++) {
      const a = i * (radial + 1) + k;
      const b = a + 1;
      const c = (i + 1) * (radial + 1) + k;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const first = stations[0], last = stations[n - 1];
  const front = pos.length / 3;
  pos.push(0, (first.y0 + first.y1) / 2, first.z);
  uv.push(0.5, 0);
  const back = pos.length / 3;
  pos.push(0, (last.y0 + last.y1) / 2, last.z);
  uv.push(0.5, 1);
  for (let k = 0; k < radial; k++) {
    idx.push(front, k + 1, k);
    const base = (n - 1) * (radial + 1);
    idx.push(back, base + k, base + k + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const BODY_STATIONS = [
  { z: -2.14, hw: 0.55, y0: 0.28, y1: 0.44 },
  { z: -2.02, hw: 0.74, y0: 0.2, y1: 0.55 },
  { z: -1.78, hw: 0.86, y0: 0.15, y1: 0.62 },
  { z: -1.36, hw: 0.94, y0: 0.12, y1: 0.7 },
  { z: -0.84, hw: 0.95, y0: 0.12, y1: 0.76 },
  { z: -0.3, hw: 0.9, y0: 0.12, y1: 0.81 },
  { z: 0.26, hw: 0.88, y0: 0.12, y1: 0.82 },
  { z: 0.82, hw: 0.92, y0: 0.12, y1: 0.84 },
  { z: 1.36, hw: 0.97, y0: 0.13, y1: 0.85 },
  { z: 1.8, hw: 0.95, y0: 0.16, y1: 0.8 },
  { z: 2.06, hw: 0.84, y0: 0.22, y1: 0.73 },
  { z: 2.16, hw: 0.62, y0: 0.3, y1: 0.66 },
];

const CANOPY_STATIONS = [
  { z: -1.06, hw: 0.58, y0: 0.76, y1: 0.8 },
  { z: -0.76, hw: 0.68, y0: 0.78, y1: 1.02 },
  { z: -0.3, hw: 0.71, y0: 0.8, y1: 1.14 },
  { z: 0.2, hw: 0.71, y0: 0.8, y1: 1.15 },
  { z: 0.64, hw: 0.68, y0: 0.8, y1: 1.04 },
  { z: 0.98, hw: 0.6, y0: 0.8, y1: 0.87 },
];

export function buildCar({ color = 0x25e6ff, accent = 0xb9ff3c, trim = 0x0e1420 } = {}) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const paint = new THREE.MeshStandardMaterial({
    color, metalness: 0.5, roughness: 0.28,
    emissive: new THREE.Color(color).multiplyScalar(0.04), emissiveIntensity: 1,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: trim, metalness: 0.25, roughness: 0.62 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x0a0e16, metalness: 0.2, roughness: 0.72 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x060c14, metalness: 0.9, roughness: 0.12,
    emissive: 0x0a2233, emissiveIntensity: 0.32,
  });
  const accentMat = new THREE.MeshBasicMaterial({ color: accent, toneMapped: false });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xeaf8ff, toneMapped: false });
  const brakeMat = new THREE.MeshBasicMaterial({ color: 0xff2b3c, toneMapped: false });

  // main shell
  const shell = new THREE.Mesh(loft(BODY_STATIONS), paint);
  shell.castShadow = true;
  body.add(shell);

  // glass canopy
  const cabin = new THREE.Mesh(loft(CANOPY_STATIONS, 18, 2.2), glass);
  cabin.castShadow = true;
  body.add(cabin);

  // side accents
  for (const x of [-0.925, 0.925]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.045, 2.4), accentMat);
    stripe.position.set(x, 0.42, 0.18);
    body.add(stripe);
  }

  // splitter + skirts + diffuser
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.4), darkMat);
  splitter.position.set(0, 0.2, -2.12);
  body.add(splitter);
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.1, 0.32), darkMat);
  diffuser.position.set(0, 0.27, 2.14);
  body.add(diffuser);
  for (const x of [-0.965, 0.965]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 1.9), darkMat);
    skirt.position.set(x, 0.17, 0.1);
    body.add(skirt);
  }

  // rear wing
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.05, 0.4), darkMat);
  wing.position.set(0, 1.06, 1.98);
  body.add(wing);
  const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.03, 0.05), accentMat);
  wingEdge.position.set(0, 1.08, 2.17);
  body.add(wingEdge);
  for (const x of [-0.7, 0.7]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.22), darkMat);
    strut.position.set(x, 0.94, 1.98);
    body.add(strut);
  }

  // headlights
  const headlights = [];
  for (const x of [-0.48, 0.48]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.08), headMat);
    hl.position.set(x, 0.49, -2.14);
    hl.rotation.z = x > 0 ? -0.18 : 0.18;
    body.add(hl);
    headlights.push(hl);
  }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.15, 0.06), darkMat);
  grille.position.set(0, 0.35, -2.16);
  body.add(grille);
  const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.03, 0.04), accentMat);
  lightBar.position.set(0, 0.43, -2.15);
  body.add(lightBar);

  // mirrors
  for (const x of [-0.9, 0.9]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.11), darkMat);
    mirror.position.set(x, 0.9, -0.52);
    body.add(mirror);
  }

  // side intakes
  for (const x of [-0.915, 0.915]) {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 0.44), darkMat);
    intake.position.set(x, 0.58, 0.7);
    body.add(intake);
  }

  // engine cover + rear vent
  const engineCover = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.03, 0.86), darkMat);
  engineCover.position.set(0, 0.855, 1.3);
  body.add(engineCover);
  const rearVent = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.11, 0.05), darkMat);
  rearVent.position.set(0, 0.52, 2.16);
  body.add(rearVent);

  // tail light
  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.055, 0.05), brakeMat);
  tail.position.set(0, 0.7, 2.16);
  body.add(tail);

  // exhausts
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x9fe8ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false,
  });
  const flames = [];
  for (const x of [-0.34, 0.34]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.2, 10), darkMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(x, 0.37, 2.17);
    body.add(pipe);

    const flame = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.145, 1.15, 10, 1, true), flameMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.z = 0.58;
    flame.add(cone);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.8, 8, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    core.rotation.x = Math.PI / 2;
    core.position.z = 0.42;
    flame.add(core);
    flame.position.set(x, 0.37, 2.26);
    flame.visible = false;
    body.add(flame);
    flames.push(flame);
  }

  // underglow
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,255,.95)');
    grd.addColorStop(0.4, 'rgba(120,220,255,.45)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    return t;
  })();
  const underglow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 2.2),
    new THREE.MeshBasicMaterial({
      map: glowTex, color: accent, transparent: true, opacity: 0.16,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    })
  );
  underglow.rotation.x = -Math.PI / 2;
  underglow.position.y = 0.03;
  group.add(underglow);

  // wheels
  const wheels = [];
  const tireGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.85, metalness: 0.15 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9aa8bd, roughness: 0.25, metalness: 1 });
  const rimGlow = new THREE.MeshBasicMaterial({ color: accent, toneMapped: false });
  const positions = [[-1.0, -1.45, true], [1.0, -1.45, true], [-1.02, 1.52, false], [1.02, 1.52, false]];
  for (const [x, z, front] of positions) {
    const wg = new THREE.Group();
    wg.position.set(x, 0.38, z);
    const spin = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    spin.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.32, 14), rimMat);
    rim.rotation.z = Math.PI / 2;
    spin.add(rim);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.028, 6, 22), rimGlow);
    ring.rotation.y = Math.PI / 2;
    spin.add(ring);
    wg.add(spin);
    body.add(wg);
    wheels.push({ group: wg, spin, front });
  }

  // soft tail glow sprite
  const tailGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xff2b4c, transparent: true, opacity: 0.3,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));
  tailGlow.scale.set(1.9, 1.0, 1);
  tailGlow.position.set(0, 0.7, 2.24);
  body.add(tailGlow);

  return { group, body, wheels, brakeMat, headMat, flames, underglow, paint, tailGlow };
}

/* ============================================================
   PLAYER PHYSICS
   ============================================================ */

const MAX_SPEED = 84;
const BOOST_SPEED = 106;

export class PlayerCar {
  constructor(track, visual, spec = {}) {
    this.track = track;
    this.v = visual;
    this.group = visual.group;
    this.maxSpeed = spec.maxSpeed ?? MAX_SPEED;
    this.boostSpeed = spec.boostSpeed ?? BOOST_SPEED;
    this.accel = spec.accel ?? 31;
    this.gripMul = spec.grip ?? 1;
    this.nitroRate = spec.nitroRate ?? 1;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.s = 0;
    this.lateral = 0;
    this.hint = 0;
    this.speed = 0;
    this.vF = 0;
    this.vR = 0;
    this.nitro = 45;
    this.boosting = false;
    this.drifting = false;
    this.driftTime = 0;
    this.driftScore = 0;
    this.driftTotal = 0;
    this.slip = 0;
    this.offTrack = false;
    this.dist = 0;
    this.topSpeed = 0;
    this.wrongWay = 0;
    this.shake = 0;
    this.wheelSpin = 0;
    this.steerVis = 0;
    this.roll = 0;
    this.pitch = 0;
    this.accelVis = 0;
    this.wallCd = 0;
    this.events = [];
  }

  applySpec(spec = {}) {
    if (spec.maxSpeed) this.maxSpeed = spec.maxSpeed;
    if (spec.boostSpeed) this.boostSpeed = spec.boostSpeed;
    if (spec.accel) this.accel = spec.accel;
    if (spec.grip) this.gripMul = spec.grip;
    if (spec.nitroRate) this.nitroRate = spec.nitroRate;
  }

  reset(s, lateral) {
    const st = this.track.sampleAt(s);
    this.pos.copy(st.pos).addScaledVector(st.right, lateral);
    this.s = s;
    this.lateral = lateral;
    this.hint = st.index;
    this.yaw = Math.atan2(-st.tan.x, -st.tan.z);
    this.vel.set(0, 0, 0);
    this.speed = this.vF = this.vR = 0;
    this.nitro = 45;
    this.boosting = false;
    this.drifting = false;
    this.driftTime = 0;
    this.driftScore = 0;
    this.driftTotal = 0;
    this.dist = 0;
    this.topSpeed = 0;
    this.wrongWay = 0;
    this.wallCd = 0;
    this.group.position.copy(this.pos);
    this.group.rotation.set(0, this.yaw, 0);
    this.events.length = 0;
  }

  applyImpulse(v) {
    this.vel.add(v);
    this.shake = Math.max(this.shake, Math.min(1, v.length() * 0.05));
  }

  update(dt, input) {
    this.events.length = 0;
    this.wallCd = Math.max(0, this.wallCd - dt);
    const track = this.track;

    /* ---- steering ---- */
    const steerTarget = input.steer;
    this.steerVis += (steerTarget - this.steerVis) * Math.min(1, dt * 10);

    /* ---- nitro ---- */
    const wantBoost = input.nitro && this.nitro > 0.5 && this.vF > 2;
    if (wantBoost !== this.boosting) {
      this.events.push(wantBoost ? 'boostStart' : 'boostEnd');
    }
    this.boosting = wantBoost;
    if (this.boosting) {
      this.nitro = Math.max(0, this.nitro - 34 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 1.1 * this.nitroRate * dt);
    }

    /* ---- drift state ---- */
    const canDrift = input.drift && Math.abs(this.vF) > 9 && !this.offTrack;
    if (canDrift && !this.drifting) {
      this.drifting = true;
      this.driftTime = 0;
      this.driftScore = 0;
      this.events.push('driftStart');
    } else if (!canDrift && this.drifting) {
      this.drifting = false;
      if (this.driftTime > 1.15) {
        this.nitro = Math.min(100, this.nitro + 22 * this.nitroRate);
        this.events.push('driftPerfect');
      } else if (this.driftTime > 0.4) {
        this.nitro = Math.min(100, this.nitro + 10 * this.nitroRate);
        this.events.push('driftGood');
      }
      this.events.push('driftEnd');
      this.driftScore = 0;
    }

    /* ---- yaw / steering ---- */
    const spd = Math.abs(this.vF);
    const authority = Math.min(spd / 9, 1) * (1 - Math.min(spd / 200, 1) * 0.45);
    let yawRate = steerTarget * 1.28 * authority;
    if (this.drifting) yawRate *= 1.15;
    if (input.brake > 0 && this.vF > 20) yawRate *= 1.12;
    this.yaw += yawRate * dt * Math.sign(this.vF >= 0 ? 1 : -1);

    /* ---- decompose velocity in the NEW body frame ---- */
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    let vF = this.vel.dot(forward);
    let vR = this.vel.dot(right);

    /* ---- longitudinal ---- */
    const maxSpeed = this.boosting ? this.boostSpeed : this.maxSpeed;
    if (input.throttle > 0) {
      const power = this.accel * (this.boosting ? 1.45 : 1);
      vF += power * input.throttle * dt * Math.max(0, 1 - vF / maxSpeed);
    }
    if (input.brake > 0) {
      if (vF > 1.5) vF -= 52 * input.brake * dt;
      else vF = Math.max(vF - 16 * dt, -13);
    }
    // coast / aero drag
    vF -= vF * 0.16 * dt;
    vF -= Math.sign(vF) * Math.min(Math.abs(vF), 1.6 * dt);
    if (this.boosting) vF += 26 * dt;
    if (this.drifting) vF -= vF * 0.045 * dt;
    if (this.offTrack) vF *= Math.exp(-1.1 * dt);
    vF = THREE.MathUtils.clamp(vF, -14, maxSpeed * 1.04);

    /* ---- lateral grip ---- */
    const grip = (this.drifting ? 4.5 : (this.offTrack ? 5.2 : 9.0)) * this.gripMul;
    vR *= Math.exp(-grip * dt);
    if (this.drifting) {
      vR += steerTarget * Math.abs(vF) * 0.12 * dt;
    }
    vR = THREE.MathUtils.clamp(vR, -16, 16);

    /* ---- rebuild velocity ---- */
    this.vel.copy(forward).multiplyScalar(vF).addScaledVector(right, vR);
    this.vF = vF;
    this.vR = vR;
    this.speed = this.vel.length();
    this.slip = Math.atan2(vR, Math.max(2, Math.abs(vF)));

    /* ---- integrate ---- */
    this.pos.addScaledVector(this.vel, dt);

    /* ---- track projection ---- */
    const pr = track.project(this.pos, this.hint);
    this.hint = pr.index;
    this.offTrack = Math.abs(pr.lateral) > HALF_WIDTH + 1.25;

    // barrier — absorb the inward component (no bounce) and charge a single
    // penalty per impact, so scraping a wall costs a little speed instead of
    // killing all of it (0.88 per 120 Hz step used to be ≈ instant stop)
    const limit = HALF_WIDTH + 1.75;
    if (Math.abs(pr.lateral) > limit) {
      const sign = Math.sign(pr.lateral);
      const push = (Math.abs(pr.lateral) - limit) * sign;
      this.pos.addScaledVector(pr.right, -push);
      const outward = this.vel.dot(pr.right);
      if (outward * sign > 0) {
        this.vel.addScaledVector(pr.right, -outward);
        const impact = Math.abs(outward);
        if (impact > 2.5 && this.wallCd <= 0) {
          this.wallCd = 0.22;
          this.vel.multiplyScalar(1 - Math.min(0.14, impact * 0.008));
          this.shake = Math.max(this.shake, Math.min(1, impact / 22));
          this.events.push('impact');
        }
      }
    }

    // wrong way detection
    const headingDot = forward.dot(pr.tan) * Math.sign(this.vF >= 0 ? 1 : -1);
    this.wrongWay = headingDot < -0.35 && this.speed > 4 ? this.wrongWay + dt : 0;

    /* ---- progress ---- */
    const prevS = this.s;
    let ds = pr.s - prevS;
    if (ds > track.length / 2) ds -= track.length;
    if (ds < -track.length / 2) ds += track.length;
    this.dist += Math.max(-2, Math.min(4, ds));
    this.s = pr.s;
    this.lateral = pr.lateral;

    /* ---- drift scoring ---- */
    const drifting = this.drifting && Math.abs(vR) > 1.2;
    if (drifting) {
      this.driftTime += dt;
      const gain = Math.abs(vR) * Math.abs(vF) * 0.9 * dt;
      this.driftScore += gain;
      this.driftTotal += gain;
      this.nitro = Math.min(100, this.nitro + Math.abs(vR) * 0.9 * this.nitroRate * dt);
    }
    this.topSpeed = Math.max(this.topSpeed, this.speed * 3.6);

    /* ---- ground follow ---- */
    const groundY = pr.y;
    this.group.position.set(this.pos.x, groundY, this.pos.z);
    this.pos.y = groundY;

    /* ---- visuals ---- */
    const visualYaw = this.drifting ? this.yaw - this.steerVis * 0.16 : this.yaw;
    this.group.rotation.y = visualYaw + Math.sin(performance.now() * 0.002) * 0.0008 * this.speed;
    const targetRoll = -this.steerVis * 0.05 * Math.min(1, this.speed / 55);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 6);
    const accel = (vF - (this.prevVF ?? vF)) / Math.max(dt, 0.001);
    this.prevVF = vF;
    this.accelVis += (THREE.MathUtils.clamp(accel * 0.0016, -0.045, 0.045) - this.accelVis) * Math.min(1, dt * 5);
    this.v.body.rotation.z = this.roll;
    this.v.body.rotation.x = -this.accelVis;

    // wheels
    this.wheelSpin += (this.speed / 0.38) * dt;
    for (const w of this.v.wheels) {
      w.spin.rotation.x = (w.baseX ?? 0) + this.wheelSpin;
      if (w.front) w.group.rotation.y = this.steerVis * 0.42;
    }

    // flames / glow
    this.v.flames.forEach(f => {
      f.visible = this.boosting;
      if (this.boosting) {
        const k = 0.85 + Math.random() * 0.5;
        f.scale.set(k, k, 0.8 + Math.random() * 0.9);
      }
    });
    this.v.brakeMat.color.setHex(input.brake > 0 ? 0xff5a3c : 0xff2b3c);
    this.v.tailGlow.material.opacity = input.brake > 0 ? 0.95 : 0.5;
    this.v.underglow.material.opacity = this.boosting ? 0.3 : 0.1;

    // cockpit: the wheel turns with the steering input
    if (this.v.cockpit) {
      const cw = this.v.cockpit.userData.wheel;
      if (cw) cw.rotation.z = -this.steerVis * 1.85;
    }

    this.shake = Math.max(0, this.shake - dt * 2.2);
    return this;
  }

  get kmh() { return this.speed * 3.6; }
  get gear() {
    const k = this.kmh;
    if (k < 2) return 'N';
    return String(Math.min(7, 1 + Math.floor(k / 42)));
  }
}

export { MAX_SPEED, BOOST_SPEED };
