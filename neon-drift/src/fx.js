import * as THREE from 'three';

/* ============================================================
   FX — GPU-friendly point particles + anime speed lines
   ============================================================ */

function radialTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}

class ParticlePool {
  constructor(scene, { max = 500, size = 0.5, opacity = 1, gravity = 0, drag = 0.98, blending = THREE.AdditiveBlending, depthWrite = false } = {}) {
    this.max = max;
    this.gravity = gravity;
    this.drag = drag;
    this.cursor = 0;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.base = new Float32Array(max * 3);
    for (let i = 0; i < max; i++) this.pos[i * 3 + 1] = -9999;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geo = geo;
    const mat = new THREE.PointsMaterial({
      size, map: radialTexture(), vertexColors: true, transparent: true,
      opacity, depthWrite, blending, sizeAttenuation: true, toneMapped: false,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  spawn(x, y, z, vx, vy, vz, life, color) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.life[i] = life; this.maxLife[i] = life;
    const c = color;
    this.base[i * 3] = c.r; this.base[i * 3 + 1] = c.g; this.base[i * 3 + 2] = c.b;
    this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
  }

  update(dt) {
    const p = this.pos, v = this.vel, c = this.col, b = this.base;
    const drag = Math.pow(this.drag, dt * 60);
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        p[i * 3 + 1] = -9999;
        c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 0;
        continue;
      }
      v[i * 3] *= drag;
      v[i * 3 + 1] = v[i * 3 + 1] * drag + this.gravity * dt;
      v[i * 3 + 2] *= drag;
      p[i * 3] += v[i * 3] * dt;
      p[i * 3 + 1] += v[i * 3 + 1] * dt;
      p[i * 3 + 2] += v[i * 3 + 2] * dt;
      const a = Math.min(1, this.life[i] / (this.maxLife[i] * 0.65));
      c[i * 3] = b[i * 3] * a;
      c[i * 3 + 1] = b[i * 3 + 1] * a;
      c[i * 3 + 2] = b[i * 3 + 2] * a;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

/* ------------------------- persistent tyre marks ------------------------- */
export class Skids {
  constructor(scene, max = 700) {
    this.max = max;
    this.cursor = 0;
    const pos = new Float32Array(max * 4 * 3);
    const col = new Float32Array(max * 4 * 4);
    const idx = new Uint16Array(max * 6);
    for (let i = 0; i < max; i++) {
      const v = i * 4;
      idx[i * 6] = v; idx[i * 6 + 1] = v + 2; idx[i * 6 + 2] = v + 1;
      idx[i * 6 + 3] = v + 1; idx[i * 6 + 4] = v + 2; idx[i * 6 + 5] = v + 3;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.geo = g;
    this.pos = pos;
    this.col = col;

    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      toneMapped: false, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }

  add(x, y, z, yaw, width = 0.34, len = 0.85, alpha = 0.42) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.max;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const hw = width * 0.5, hl = len * 0.5;
    const v = i * 12;
    const put = (k, ox, oz) => {
      this.pos[v + k * 3] = x + ox;
      this.pos[v + k * 3 + 1] = y;
      this.pos[v + k * 3 + 2] = z + oz;
    };
    put(0, -fx * hl - rx * hw, -fz * hl - rz * hw);
    put(1, -fx * hl + rx * hw, -fz * hl + rz * hw);
    put(2, fx * hl - rx * hw, fz * hl - rz * hw);
    put(3, fx * hl + rx * hw, fz * hl + rz * hw);
    const c = i * 16;
    for (let k = 0; k < 4; k++) {
      this.col[c + k * 4] = 0.015;
      this.col[c + k * 4 + 1] = 0.018;
      this.col[c + k * 4 + 2] = 0.024;
      this.col[c + k * 4 + 3] = alpha;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }

  clear() {
    this.pos.fill(0);
    this.col.fill(0);
    this.cursor = 0;
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}

export class Fx {  constructor(scene) {
    this.sparks = new ParticlePool(scene, { max: 700, size: 0.3, gravity: 13, drag: 0.955, opacity: 1 });
    this.smoke = new ParticlePool(scene, { max: 420, size: 1.3, gravity: -0.8, drag: 0.985, opacity: 0.13 });
    this.trail = new ParticlePool(scene, { max: 500, size: 0.36, gravity: 0.6, drag: 0.94, opacity: 0.6 });
    this.color = new THREE.Color();
    this.speedCanvas = document.getElementById('fx');
    this.ctx = this.speedCanvas.getContext('2d');
    this.lines = [];
    for (let i = 0; i < 56; i++) {
      this.lines.push({ a: (i / 56) * Math.PI * 2 + Math.random() * 0.12, len: 0.25 + Math.random() * 0.55, w: 0.6 + Math.random() * 1.8, off: Math.random() });
    }
    this.resize();
  }

  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    this.speedCanvas.width = Math.floor(innerWidth * dpr);
    this.speedCanvas.height = Math.floor(innerHeight * dpr);
    this.dpr = dpr;
  }

  drift(x, y, z, intensity, dir) {
    const n = Math.min(4, 1 + Math.floor(intensity * 3));
    for (let i = 0; i < n; i++) {
      this.color.setHSL(0.07 + Math.random() * 0.06, 1, 0.6);
      this.sparks.spawn(
        x + (Math.random() - 0.5) * 0.3, y + Math.random() * 0.15, z + (Math.random() - 0.5) * 0.3,
        -dir.x * (2 + Math.random() * 7) + (Math.random() - 0.5) * 4,
        1.4 + Math.random() * 3.4,
        -dir.z * (2 + Math.random() * 7) + (Math.random() - 0.5) * 4,
        0.3 + Math.random() * 0.35, this.color
      );
      if (i === 0) {
        this.color.setHSL(0.55, 0.35, 0.42);
        this.smoke.spawn(
          x + (Math.random() - 0.5) * 0.5, y + 0.15, z + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 2.4, 0.7 + Math.random() * 1.2, (Math.random() - 0.5) * 2.4,
          0.7 + Math.random() * 0.5, this.color
        );
      }
    }
  }

  impact(x, y, z, power = 1) {
    for (let i = 0; i < 26; i++) {
      this.color.setHSL(0.08 + Math.random() * 0.04, 1, 0.65);
      const a = Math.random() * Math.PI * 2;
      const sp = (4 + Math.random() * 10) * power;
      this.sparks.spawn(x, y + 0.3, z,
        Math.cos(a) * sp, 2 + Math.random() * 7, Math.sin(a) * sp,
        0.35 + Math.random() * 0.5, this.color);
    }
  }

  boost(x, y, z, back) {
    for (let i = 0; i < 3; i++) {
      this.color.setHSL(0.52 + Math.random() * 0.08, 1, 0.62);
      this.trail.spawn(
        x + (Math.random() - 0.5) * 0.2, y + (Math.random() - 0.5) * 0.12, z + (Math.random() - 0.5) * 0.2,
        back.x * (6 + Math.random() * 8) + (Math.random() - 0.5) * 2.2,
        0.2 + Math.random() * 1.6,
        back.z * (6 + Math.random() * 8) + (Math.random() - 0.5) * 2.2,
        0.28 + Math.random() * 0.22, this.color);
    }
  }

  update(dt) {
    this.sparks.update(dt);
    this.smoke.update(dt);
    this.trail.update(dt);
  }

  drawSpeedLines(intensity, boost) {
    const ctx = this.ctx;
    const w = this.speedCanvas.width, h = this.speedCanvas.height;
    ctx.clearRect(0, 0, w, h);
    const el = this.speedCanvas;
    if (intensity < 0.02) {
      el.style.opacity = '0';
      return;
    }
    el.style.opacity = String(Math.min(0.9, intensity));
    const cx = w * 0.5, cy = h * 0.5;
    const maxR = Math.hypot(w, h) * 0.62;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const l of this.lines) {
      const jitter = (Math.random() - 0.5) * 0.02;
      const a = l.a + jitter;
      const inner = maxR * (0.34 + (1 - intensity) * 0.2 + l.off * 0.1);
      const outer = maxR * (0.62 + l.len * 0.4);
      const alpha = (0.06 + Math.random() * 0.18) * intensity;
      ctx.strokeStyle = boost
        ? `rgba(${140 + Math.random() * 60},${230},255,${alpha})`
        : `rgba(${160 + Math.random() * 60},${200},255,${alpha})`;
      ctx.lineWidth = l.w * this.dpr;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      ctx.stroke();
    }
    // edge tint while boosting
    if (boost) {
      const grd = ctx.createRadialGradient(cx, cy, maxR * 0.35, cx, cy, maxR);
      grd.addColorStop(0, 'rgba(0,0,0,0)');
      grd.addColorStop(1, 'rgba(40,200,255,.16)');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }
}
