import * as THREE from 'three';

/* ============================================================
   RIVALS — spline-guided AI with corner-aware speed control
   ============================================================ */

const tmpV = new THREE.Vector3();

/* Global AI pace trim: the 9 rivals were ~5% quicker than a clean human lap
   on normal difficulty, so their base top speed gets scaled down here. */
const AI_SPEED_SCALE = 0.95;

export class Rival {
  constructor(track, visual, opts = {}) {
    this.track = track;
    this.v = visual;
    this.group = visual.group;
    this.name = opts.name || 'RIVAL';
    this.tag = opts.tag || 'AI';
    this.skill = opts.skill ?? 1;
    this.topSpeed = opts.topSpeed ?? 72;
    this.baseSkill = this.skill;
    this.baseTop = this.topSpeed;
    this.color = opts.color ?? 0xff2e88;
    this.s = 0;
    this.lat = 0;
    this.targetLat = 0;
    this.speed = 0;
    this.dist = 0;
    this.lap = 1;
    this.boosting = false;
    this.boostTimer = 0;
    this.boostLeft = 0;
    this.launchDelay = 0;
    this.started = false;
    this.wheelSpin = 0;
    this.slip = 0;
    this.latRate = 0;
    this.bestLap = Infinity;
    this.lastLapAt = 0;
    this.finished = false;
    this.finishTime = 0;
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.wobble = Math.random() * Math.PI * 2;
  }

  applyDifficulty(aiMult = 1, skillMult = 1) {
    this.topSpeed = this.baseTop * AI_SPEED_SCALE * aiMult;
    this.skill = this.baseSkill * skillMult;
  }

  reset(s, lat) {
    this.s = s;
    this.lat = this.targetLat = lat;
    this.speed = 0;
    this.dist = 0;
    this.lap = 1;
    this.boosting = false;
    this.boostTimer = 0;
    this.boostLeft = 0;
    this.started = false;
    this.finished = false;
    this.finishTime = 0;
    this.wheelSpin = 0;
    this.lastLapAt = 0;
    this.bestLap = Infinity;
    this.lastLap = null;
    this.lapAt = 0;
    this.lapDone = 1;
    this.place();
  }

  place() {
    const st = this.track.sampleAt(this.s);
    this.pos.copy(st.pos).addScaledVector(st.right, this.lat);
    this.group.position.copy(this.pos);
    this.group.rotation.y = Math.atan2(-st.tan.x, -st.tan.z) + this.slip;
  }

  curvatureAhead(from, to, step = 7) {
    let k = 0;
    for (let d = from; d <= to; d += step) {
      const st = this.track.sampleAt(this.s + d);
      const a = Math.abs(st.curv);
      if (a > k) k = a;
    }
    return k;
  }

  update(dt, ctx) {
    if (!this.started) {
      if (ctx.started) {
        this.launchDelay -= dt;
        if (this.launchDelay <= 0) this.started = true;
      }
      return;
    }

    const rubber = ctx.rubber ?? 1;
    const kAhead = this.curvatureAhead(14, 78, 6);
    const kNow = Math.abs(this.track.sampleAt(this.s + 12).curv);

    // corner speed from curvature (lateral grip budget)
    let cornerLimit = Math.sqrt(42 / Math.max(kAhead, 0.0022));
    if (this.boosting) cornerLimit *= 1.18;
    let target = Math.min(this.topSpeed * rubber * (0.94 + this.skill * 0.08), cornerLimit);

    // accelerate / brake
    const accel = this.boosting ? 33 : 23;
    const brake = 36;
    if (this.speed < target) this.speed = Math.min(target, this.speed + accel * dt);
    else this.speed = Math.max(target, this.speed - brake * dt);

    // occasional nitro on straights
    this.boostTimer -= dt;
    if (this.boosting) {
      this.boostLeft -= dt;
      if (this.boostLeft <= 0) this.boosting = false;
    }
    if (this.boostTimer <= 0) {
      this.boostTimer = 5 + Math.random() * 7;
      if (kAhead < 0.006 && Math.random() < 0.55) {
        this.boosting = true;
        this.boostLeft = 1.6 + Math.random() * 1.2;
        this.speed = Math.min(this.speed + 10, this.topSpeed * 1.12);
      }
    }

    // racing line: hug the inside of the upcoming corner
    const lineCurv = this.track.sampleAt(this.s + 30).curv;
    let targetLat = THREE.MathUtils.clamp(-Math.sign(lineCurv) * Math.abs(lineCurv) * 780, -5.2, 5.2);

    // lane wobble for life
    this.wobble += dt * 0.7;
    targetLat += Math.sin(this.wobble) * 0.7 + Math.sin(this.wobble * 2.3) * 0.3;

    // avoidance
    for (const other of ctx.others) {
      if (other === this) continue;
      const op = other === ctx.player ? ctx.player.pos : other.pos;
      const dsRaw = (other === ctx.player ? ctx.player.s : other.s) - this.s;
      let ds = dsRaw;
      if (ds > this.track.length / 2) ds -= this.track.length;
      if (ds < -this.track.length / 2) ds += this.track.length;
      const dx = op.x - this.pos.x, dz = op.z - this.pos.z;
      const distSq = dx * dx + dz * dz;
      if (Math.abs(ds) < 12 && distSq < 64) {
        const side = this.lat >= (other === ctx.player ? ctx.player.lateral : other.lat) ? 1 : -1;
        targetLat += side * (3.4 - Math.abs(ds) * 0.18);
        if (ds > 0) this.speed = Math.min(this.speed, other === ctx.player ? ctx.player.speed + 2 : other.speed + 1);
      }
    }

    // steer laterally toward target
    const prevLat = this.lat;
    const rate = 6.5 * (1 - Math.min(this.speed / 160, 0.5));
    const dl = targetLat - this.lat;
    this.lat += THREE.MathUtils.clamp(dl, -rate * dt, rate * dt);
    this.lat = THREE.MathUtils.clamp(this.lat, -8.4, 8.4);
    this.latRate = (this.lat - prevLat) / Math.max(dt, 1e-4);
    this.slip = THREE.MathUtils.clamp(-this.latRate / Math.max(this.speed, 3) * 0.9, -0.28, 0.28);

    // advance
    this.s = (this.s + this.speed * dt) % this.track.length;
    this.dist += this.speed * dt;

    this.place();
    this.pos.y = this.track.sampleAt(this.s).pos.y;
    this.group.position.y = this.pos.y;

    // visuals
    this.wheelSpin += (this.speed / 0.38) * dt;
    for (const w of this.v.wheels) {
      w.spin.rotation.x = (w.baseX ?? 0) + this.wheelSpin;
      if (w.front) w.group.rotation.y = this.slip * 1.4;
    }
    this.v.body.rotation.z = THREE.MathUtils.clamp(-this.latRate * 0.018, -0.08, 0.08);
    this.v.body.rotation.x = Math.sin(this.wobble * 1.4) * 0.004;
    this.v.flames.forEach(f => {
      f.visible = this.boosting;
      if (this.boosting) {
        const k = 0.8 + Math.random() * 0.45;
        f.scale.set(k, k, 0.8 + Math.random() * 0.8);
      }
    });
    this.v.underglow.material.opacity = this.boosting ? 0.26 : 0.1;
  }
}
