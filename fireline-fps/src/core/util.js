/* ==========================================================================
   FIRELINE · core/util.js  —  数学 / 随机 / 存档 / 通用工具
   ========================================================================== */
(function () {
  'use strict';

  const TAU = Math.PI * 2;

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function saturate(v) { return clamp(v, 0, 1); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function invLerp(a, b, v) { return b === a ? 0 : (v - a) / (b - a); }
  function smoothstep(t) { t = saturate(t); return t * t * (3 - 2 * t); }
  function smootherstep(t) { t = saturate(t); return t * t * t * (t * (t * 6 - 15) + 10); }
  /** 帧率无关的指数插值 */
  function damp(cur, target, lambda, dt) { return lerp(cur, target, 1 - Math.exp(-lambda * dt)); }
  function approach(cur, target, step) {
    if (cur < target) return Math.min(cur + step, target);
    if (cur > target) return Math.max(cur - step, target);
    return target;
  }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInCubic(t) { return t * t * t; }
  function easeOutBack(t) { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function easeOutElastic(t) {
    if (t <= 0) return 0; if (t >= 1) return 1;
    return Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1;
  }
  function sign(v) { return v < 0 ? -1 : (v > 0 ? 1 : 0); }
  function deg2rad(d) { return d * Math.PI / 180; }
  function rad2deg(r) { return r * 180 / Math.PI; }
  /** 角度归一到 [-PI, PI] */
  function wrapAngle(a) {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  }
  function angleLerp(a, b, t) { return a + wrapAngle(b - a) * t; }
  function angleDamp(a, b, lambda, dt) { return a + wrapAngle(b - a) * (1 - Math.exp(-lambda * dt)); }

  /* ---------------- 随机 ---------------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  let _rng = Math.random;
  function setSeed(s) { _rng = mulberry32(s); }
  function rnd(a, b) {
    if (a === undefined) return _rng();
    if (b === undefined) return _rng() * a;
    return a + _rng() * (b - a);
  }
  function rndInt(a, b) { return Math.floor(rnd(a, b + 1)); }
  function rndSign() { return _rng() < 0.5 ? -1 : 1; }
  function pick(arr) { return arr[Math.floor(_rng() * arr.length)]; }
  /** 近似正态分布（-1..1 集中） */
  function gauss() { return (_rng() + _rng() + _rng() + _rng() - 2) * 0.5; }
  /** 单位圆内均匀采样 */
  function inCircle(r) {
    const a = _rng() * TAU, d = Math.sqrt(_rng()) * r;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d };
  }

  /* ---------------- 值噪声（程序化贴图用） ---------------- */
  function makeNoise2D(seed) {
    const rand = mulberry32(seed || 1337);
    const p = new Uint8Array(512);
    const perm = new Uint8Array(256);
    for (let i = 0; i < 256; i++) perm[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = perm[i]; perm[i] = perm[j]; perm[j] = t; }
    for (let i = 0; i < 512; i++) p[i] = perm[i & 255];
    const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
    const grad = (h, x, y) => {
      switch (h & 3) {
        case 0: return x + y; case 1: return -x + y; case 2: return x - y; default: return -x - y;
      }
    };
    return function noise(x, y) {
      const X = Math.floor(x) & 255, Y = Math.floor(y) & 255;
      const xf = x - Math.floor(x), yf = y - Math.floor(y);
      const u = fade(xf), v = fade(yf);
      const aa = p[p[X] + Y], ab = p[p[X] + Y + 1], ba = p[p[X + 1] + Y], bb = p[p[X + 1] + Y + 1];
      const x1 = lerp(grad(aa, xf, yf), grad(ba, xf - 1, yf), u);
      const x2 = lerp(grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1), u);
      return lerp(x1, x2, v) * 0.5 + 0.5;
    };
  }
  function fbm(noise, x, y, oct, lac, gain) {
    let amp = 1, freq = 1, sum = 0, norm = 0;
    for (let i = 0; i < (oct || 5); i++) {
      sum += noise(x * freq, y * freq) * amp;
      norm += amp; amp *= (gain || 0.5); freq *= (lac || 2);
    }
    return sum / norm;
  }

  /* ---------------- 颜色 ---------------- */
  function hsl(h, s, l) { return `hsl(${h},${s}%,${l}%)`; }
  function rgba(r, g, b, a) { return `rgba(${r|0},${g|0},${b|0},${a})`; }

  /* ---------------- 存档 ---------------- */
  const STORE_KEY = 'fireline.save.v1';
  const defaults = {
    settings: {
      quality: 2, fov: 90, renderScale: 100, motionBlur: true, grain: true, showFps: false,
      sens: 1.15, adsSens: 0.85, viewBob: true, toggleAds: false,
      crosshair: 0, crosshairColor: '#33ff88',
      volMaster: 0.85, volSfx: 0.95, volMusic: 0.45, muted: false,
      damageNumbers: true, killSound: true, autoLod: true
    },
    playerName: 'GHOST-01',
    level: 12,
    xp: 340,
    mode: 'bomb',
    map: 'desert',
    difficulty: 1,
    loadout: { primary: 'ak47', secondary: 'deagle', melee: 'knife' },
    attachments: {},   // { ak47: {optic:'none', muzzle:'none', mag:'std'} }
    skin: {},          // { ak47: 'arctic' }
    stats: { kills: 0, deaths: 0, headshots: 0, rounds: 0, wins: 0, bestKill: 0 }
  };
  function deepClone(o) { return JSON.parse(JSON.stringify(o)); }
  function deepMerge(base, patch) {
    if (!patch || typeof patch !== 'object') return base;
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    for (const k in patch) {
      if (patch[k] && typeof patch[k] === 'object' && !Array.isArray(patch[k]) && base && typeof base[k] === 'object') {
        out[k] = deepMerge(base[k], patch[k]);
      } else out[k] = patch[k];
    }
    return out;
  }
  let _save = null;
  function loadSave() {
    if (_save) return _save;
    let data = deepClone(defaults);
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) data = deepMerge(defaults, JSON.parse(raw));
    } catch (e) { /* 忽略损坏存档 */ }
    _save = data;
    return _save;
  }
  function persist() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(_save)); } catch (e) {}
  }
  function resetSave() {
    try { localStorage.removeItem(STORE_KEY); } catch (e) {}
    _save = deepClone(defaults);
    persist();
    return _save;
  }

  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function fmtMoney(v) { return '$' + Math.max(0, Math.round(v)); }

  /* ---------------- 简易事件总线 ---------------- */
  function makeBus() {
    const map = {};
    return {
      on(ev, fn) { (map[ev] || (map[ev] = [])).push(fn); return () => this.off(ev, fn); },
      off(ev, fn) { const a = map[ev]; if (!a) return; const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); },
      emit(ev, ...args) { const a = map[ev]; if (!a) return; for (let i = 0; i < a.length; i++) { try { a[i](...args); } catch (e) { console.warn('[bus]', ev, e); } } }
    };
  }

  /* ---------------- 时间线（用于换弹/切枪等动画时间轴） ---------------- */
  function makeTimeline(steps) {
    // steps: [{t:0, fn}, {t:0.35, fn}]
    return {
      total: steps.reduce((m, s) => Math.max(m, s.t), 0),
      run(prevT, t) {
        for (let i = 0; i < steps.length; i++) {
          const s = steps[i];
          if (prevT < s.t && t >= s.t) { try { s.fn(); } catch (e) { console.warn(e); } }
        }
      }
    };
  }

  /* ---------------- 曲线（后坐力图案） ---------------- */
  function sampleCurve(pts, t) {
    // pts: [[0,0],[0.3,1],...] 线性插值
    if (t <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (t <= pts[i][0]) {
        const a = pts[i - 1], b = pts[i];
        const k = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
        return lerp(a[1], b[1], k);
      }
    }
    return pts[pts.length - 1][1];
  }

  window.Util = {
    TAU, clamp, saturate, lerp, invLerp, smoothstep, smootherstep, damp, approach,
    easeOutCubic, easeInCubic, easeOutBack, easeOutElastic, sign, deg2rad, rad2deg,
    wrapAngle, angleLerp, angleDamp,
    mulberry32, setSeed, rnd, rndInt, rndSign, pick, gauss, inCircle,
    makeNoise2D, fbm, hsl, rgba,
    loadSave, persist, resetSave, deepClone, deepMerge, defaults,
    fmtTime, fmtMoney, makeBus, makeTimeline, sampleCurve
  };
})();
