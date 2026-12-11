import * as THREE from 'three';
import { EffectComposer } from '../vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/postprocessing/OutputPass.js';
import { createTrack, HALF_WIDTH, TRACK_LAYOUTS } from './track.js';
import { PlayerCar } from './car.js';
import { loadCarTemplate, buildModelCar } from './carModel.js';
import { Rival } from './ai.js';
import { Fx, Skids } from './fx.js';
import { GameAudio } from './audio.js';
import { HUD, fmtTime } from './hud.js';

const TOTAL_LAPS = 3;
const TOTAL_CARS = 10;
const STEP = 1 / 120;

/* ------------------------------ settings ------------------------------ */
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v === null ? d : JSON.parse(v);
    } catch (e) { return d; }
  },
  set(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ }
  },
};

const CAR_SPECS = {
  balance: {
    name: 'STRADA 458', cn: '均衡型', code: 'ND-01', color: 0x18c3e0, accent: 0x9df4ff,
    maxSpeed: 84, boostSpeed: 106, accel: 31, grip: 1.0, number: '01',
    kitName: 'DUCKTAIL · 街道套件',
    kit: { wing: 'duck', scoop: true, skirts: true, diffuser: true },
  },
  speed: {
    name: 'CORSA 488', cn: '极速型', code: 'ND-02', color: 0xff8a2e, accent: 0xffd27a,
    maxSpeed: 90, boostSpeed: 112, accel: 27, grip: 0.92, number: '02',
    kitName: 'AERO GT · 高速套件',
    kit: { wing: 'gt', splitter: true, vents: true, diffuser: true, ride: -0.02 },
  },
  grip: {
    name: 'TRIBUTO 430', cn: '抓地型', code: 'ND-03', color: 0x7dff6a, accent: 0xd6ffc9,
    maxSpeed: 79, boostSpeed: 100, accel: 35, grip: 1.14, number: '03',
    kitName: 'WIDE BODY · 宽体套件',
    kit: { wing: 'gt', splitter: true, skirts: true, exhaust: 'quad', wide: 1.045, wheel: 1.035, ride: -0.015 },
  },
};

const DIFFICULTY = {
  easy: { ai: 0.86, skill: 0.8, grip: 1.1, nitro: 1.3 },
  normal: { ai: 1.0, skill: 1.0, grip: 1.0, nitro: 1.0 },
  hard: { ai: 1.07, skill: 1.16, grip: 0.95, nitro: 0.78 },
};

const UPGRADES = {
  engine: { name: '引擎', en: 'ENGINE', desc: '+极速 / 加速', costs: [280, 520, 900, 1400, 2100] },
  tires: { name: '轮胎', en: 'TIRES', desc: '+抓地力', costs: [220, 420, 720, 1150, 1750] },
  nitro: { name: '氮气', en: 'NITRO', desc: '+氮气极速', costs: [320, 600, 1000, 1550, 2300] },
};
const MAX_UP = 5;

const QUALITY_DPR = { high: 1.85, mid: 1.4, low: 1.0 };
const QUALITY_CN = { high: '高', mid: '中', low: '低' };

const settings = {
  quality: store.get('nd.quality', 'high'),
  mode: store.get('nd.mode', 'race'),
  track: store.get('nd.track', 'neon'),
  car: store.get('nd.car', 'balance'),
  diff: store.get('nd.diff', 'normal'),
  cam: store.get('nd.cam', 'chase'),
  muted: store.get('nd.muted', false),
  volume: Math.max(0, Math.min(1, store.get('nd.vol', 0.85))),
  music: Math.max(0, Math.min(1, store.get('nd.volMusic', 0.7))),
  tut: store.get('nd.tut', false),
};

/* camera rigs — cycled with C. `back`/`height` are metres behind / above the car */
const CAM_VIEWS = [
  { id: 'chase', name: '追尾', back: 6.9, height: 2.95, look: 8.0, lookY: 1.3, fov: 50, sway: 0.7, roll: 1 },
  { id: 'far', name: '远景', back: 11.4, height: 4.7, look: 11.0, lookY: 1.7, fov: 54, sway: 0.5, roll: 0.7 },
  // driver seat: eye point in the cockpit, view follows the body roll/pitch
  { id: 'cockpit', name: '驾驶舱', seat: true, eye: [-0.34, 0.98, 0.1], fov: 66, roll: 1, look: 36, lookY: 1.15 },
];
const CAM_BY_ID = Object.fromEntries(CAM_VIEWS.map(v => [v.id, v]));
CAM_BY_ID.hood = CAM_BY_ID.cockpit; // legacy id from the earlier bumper cam
if (!CAM_BY_ID[settings.cam]) settings.cam = 'chase';

let upgrades = store.get('nd.up', { engine: 0, tires: 0, nitro: 0 });
for (const k of Object.keys(UPGRADES)) {
  upgrades[k] = Math.max(0, Math.min(MAX_UP, upgrades[k] | 0));
}
let coins = Math.max(0, store.get('nd.coins', 0) | 0);


/* ------------------------------ renderer ------------------------------ */
const canvas = document.getElementById('scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  const t = document.querySelector('.load-text');
  if (t) t.textContent = '当前浏览器不支持 WebGL / WEBGL NOT SUPPORTED';
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, QUALITY_DPR[settings.quality] || 1.85));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = settings.quality !== 'low';
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();

/* per-track sky reflection environment (keeps metals from going black) */
function envTexture(env) {
  const S = (env && env.sky) || {};
  const hex = (n, d) => '#' + new THREE.Color(n ?? d).getHexString();
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, hex(S.top, 0x04030c));
  grd.addColorStop(0.38, hex(S.mid, 0x1a1140));
  grd.addColorStop(0.5, hex(S.horizon, 0x5c2b78));
  grd.addColorStop(0.55, hex(S.glow, 0x2f6fbe));
  grd.addColorStop(0.63, hex(S.low, 0x120d24));
  grd.addColorStop(1, '#04040a');
  g.fillStyle = grd;
  g.fillRect(0, 0, 1024, 512);
  const e0 = (env && env.edge && env.edge[0]) ?? 0x6ecdff;
  const e1 = (env && env.edge && env.edge[1]) ?? 0xffba6e;
  const lamp = (env && env.lampHead) ?? 0xffba6e;
  const spark = [hex(e0, 0x6ecdff), hex(e1, 0xffba6e), hex(lamp, 0xffba6e)];
  for (let i = 0; i < 260; i++) {
    const y = 238 + Math.random() * 74;
    g.fillStyle = spark[(Math.random() * spark.length) | 0];
    g.globalAlpha = 0.35 + Math.random() * 0.35;
    g.fillRect(Math.random() * 1024, y, 2 + Math.random() * 10, 1 + Math.random() * 2);
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromEquirectangular(envTexture()).texture;

const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.4, 3200);
camera.position.set(0, 10, 20);

const __trackT0 = performance.now();
const track = createTrack(scene, settings.track);
const buildMs = Math.round(performance.now() - __trackT0);
// reflection environment follows the track's own sky palette
try {
  scene.environment = pmrem.fromEquirectangular(envTexture(track.layout.env)).texture;
} catch (e) { /* keep default env */ }
const fx = new Fx(scene);
const skids = new Skids(scene, 700);
const audio = new GameAudio();
const hud = new HUD(track);
{
  const li = TRACK_LAYOUTS.findIndex(l => l.id === track.layoutId);
  const mm = document.getElementById('mmLabel');
  if (mm) mm.textContent = `${(track.layout && track.layout.en) || 'CIRCUIT'} · ${String(li + 1).padStart(2, '0')} / ${String(TRACK_LAYOUTS.length).padStart(2, '0')}`;
}

/* ------------------------------ bloom ------------------------------ */
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.52, 0.78);
composer.addPass(bloom);
composer.addPass(new OutputPass());

function applyQuality() {
  const q = settings.quality;
  const dpr = Math.min(devicePixelRatio || 1, QUALITY_DPR[q] || 1.85);
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  bloom.enabled = q !== 'low';
  const scale = q === 'high' ? 1 : q === 'mid' ? 0.72 : 0.5;
  bloom.setSize(Math.max(64, Math.round(innerWidth * scale)), Math.max(64, Math.round(innerHeight * scale)));
  document.getElementById('fx').style.display = q === 'low' ? 'none' : 'block';
  updateQualityUI();
}

/* ------------------------------ cars ------------------------------ */
let carTemplate = null;
let player = null;
let rivals = [];
let allRacers = [];
let ghostCar = null;
let ghostData = null;
let ghostKey = 'nd.ghost.' + track.layoutId;
let rivalsActive = false;
let cockpitOn = null;

const RIVAL_DEFS = [
  { name: 'NOVA', tag: 'NOVA · 07', color: 0xa8174c, accent: 0xff5c9c, topSpeed: 79, skill: 0.88 },
  { name: 'RAZOR', tag: 'RAZOR · 12', color: 0xc06a12, accent: 0xffc45c, topSpeed: 82, skill: 0.94 },
  { name: 'ECHO', tag: 'ECHO · 03', color: 0x5c37b8, accent: 0xc0a0ff, topSpeed: 85, skill: 1.0 },
  { name: 'VIPER', tag: 'VIPER · 21', color: 0x1f8a4c, accent: 0x8dffc0, topSpeed: 81, skill: 0.92 },
  { name: 'GHOST', tag: 'GHOST · 99', color: 0x6b7280, accent: 0xd7dee8, topSpeed: 84, skill: 0.98 },
  { name: 'BLAZE', tag: 'BLAZE · 44', color: 0xd42a1e, accent: 0xff9a6a, topSpeed: 87, skill: 1.04 },
  { name: 'ONYX', tag: 'ONYX · 08', color: 0x2a2f3a, accent: 0x8fd4ff, topSpeed: 83, skill: 0.96 },
  { name: 'LYNX', tag: 'LYNX · 16', color: 0x0e7f9a, accent: 0x9df4ff, topSpeed: 80, skill: 0.9 },
  { name: 'SABLE', tag: 'SABLE · 31', color: 0x8a6a1f, accent: 0xffe08a, topSpeed: 86, skill: 1.02 },
];

function specOf(id) {
  return CAR_SPECS[id] || CAR_SPECS.balance;
}

function currentSpec() {
  const base = specOf(settings.car);
  const d = DIFFICULTY[settings.diff] || DIFFICULTY.normal;
  return {
    ...base,
    maxSpeed: base.maxSpeed + upgrades.engine * 1.15,
    accel: base.accel + upgrades.engine * 0.7,
    grip: base.grip * (1 + upgrades.tires * 0.022) * d.grip,
    boostSpeed: base.boostSpeed + upgrades.nitro * 1.8,
    nitroRate: d.nitro,
  };
}

function updateCoinUI() {
  const m = document.getElementById('menuCoins');
  if (m) m.textContent = coins.toLocaleString('en-US');
  const g = document.getElementById('coinCount');
  if (g) g.textContent = coins.toLocaleString('en-US');
}

function addCoins(n) {
  coins += n;
  store.set('nd.coins', coins);
  updateCoinUI();
}

function awardCoins() {
  const base = settings.mode === 'time' ? 160 : 200;
  const posBonus = settings.mode === 'time' ? 0 : Math.max(0, TOTAL_CARS - finishPosition) * 45;
  const lapBonus = bestLap ? 100 : 0;
  const driftBonus = Math.min(240, Math.round(player.driftTotal / 900));
  const gain = base + posBonus + lapBonus + driftBonus;
  coinsGain = gain;
  addCoins(gain);
  hud.toast(`+${gain} ◈ COINS`, 2.0);
  return gain;
}

function leaderboardKey(mode) {
  return 'nd.lb.' + track.layoutId + '.' + (mode || settings.mode);
}

function saveLeaderboard() {
  const key = leaderboardKey();
  const list = store.get(key, []);
  const arr = Array.isArray(list) ? list : [];
  arr.push({ t: Math.round(raceMs), d: settings.diff, ts: Date.now() });
  arr.sort((a, b) => a.t - b.t);
  store.set(key, arr.slice(0, 5));
}

/* previous run on the same track + mode, used for the delta arrow on results */
function lastRunKey() {
  return 'nd.prev.' + track.layoutId + '.' + settings.mode;
}

function previousRun() {
  const v = store.get(lastRunKey(), null);
  return v && typeof v.t === 'number' && v.t > 0 ? v : null;
}

function saveRun() {
  store.set(lastRunKey(), { t: Math.round(raceMs), d: settings.diff, ts: Date.now() });
}

function loadLeaderboard() {
  const list = store.get(leaderboardKey(), []);
  return Array.isArray(list) ? list : [];
}


async function createCars() {
  carTemplate = await loadCarTemplate();
  const spec = currentSpec();
  player = new PlayerCar(track, buildModelCar(carTemplate, { ...spec, cockpit: true }), spec);
  scene.add(player.group);

  rivals = RIVAL_DEFS.map(def => {
    const r = new Rival(track, buildModelCar(carTemplate, { color: def.color, accent: def.accent }), {
      name: def.name, tag: def.tag, color: def.color, topSpeed: def.topSpeed, skill: def.skill,
    });
    scene.add(r.group);
    return r;
  });

  ghostCar = buildModelCar(carTemplate, { ghost: true });
  ghostCar.visible = false;
  scene.add(ghostCar.group);

  ghostData = store.get(ghostKey, null);
  if (!Array.isArray(ghostData) || ghostData.length < 2) ghostData = null;

  allRacers = [player, ...rivals];
  const slots = gridSlots();
  player.reset(slots[TOTAL_CARS - 1].s, slots[TOTAL_CARS - 1].lat);
  rivals.forEach((r, i) => r.reset(slots[i].s, slots[i].lat));
  setLineOffsets();
}

/* ------------------------------ state ------------------------------ */
let state = 'menu';
let pausedFrom = 'racing';
let raceMs = 0;
let lapStartMs = 0;
let lapStartS = 0;
let currentLap = 1;
let bestLap = null;
let lastLapMs = null;
let lastDelta = null;
let coinsGain = 0;
let prevRun = null;
let sessionBest = null;
let countdown = 0;
let lastCount = -1;
let finishTimer = 0;
let hintTimer = 0;
let impactCooldown = 0;
let finishPosition = 0;
let personalBest = Number(localStorage.getItem('neondrift.best') || 0) || null;

let simAcc = 0;
let frame = 0;
let skidTimer = 0;
let ghostIdx = 0;
let ghostClock = 0;
let ghostRec = [];
let lastGearShown = 'N';
const pendingEvents = [];

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const ZERO_INPUT = { throttle: 0, brake: 0, steer: 0, drift: false, nitro: false };
const camTarget = new THREE.Vector3();
const camLook = new THREE.Vector3();
const camUp = new THREE.Vector3();
const headOff = { x: 0, y: 0 };

/* ------------------------------ input ------------------------------ */
const keys = new Set();
const touchKeys = new Set();
let touchSteer = 0; // analogue steering from the touch pad (-1..1)
const BLOCK = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'ShiftLeft', 'ShiftRight'];

addEventListener('keydown', (e) => {
  if (BLOCK.includes(e.code)) e.preventDefault();
  if (e.repeat) return;

  // tutorial overlay swallows input until dismissed
  const tutEl = document.getElementById('tut');
  if (tutEl && !tutEl.classList.contains('hidden')) {
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      document.getElementById('btnTutNext').click();
    } else if (e.code === 'Escape') {
      closeTut();
    }
    return;
  }

  keys.add(e.code);
  if (e.code === 'Enter') {
    if (state === 'menu') startRace();
    else if (state === 'garage') { closeGarage(); startRace(); }
    else if (state === 'finished') startRace(); // results screen: race again
    else if (state === 'paused') resumeRace();
  }
  if (e.code === 'KeyR') {
    if (state === 'racing' || state === 'finished' || state === 'countdown' || state === 'paused') startRace();
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (state === 'racing' || state === 'countdown') pauseRace();
    else if (state === 'paused') resumeRace();
    else if (state === 'finished') toMenu();
    else if (state === 'garage') closeGarage();
    else if (state === 'settings') closeSettings();
  }
  if (e.code === 'KeyO') {
    if (state === 'settings') closeSettings();
    else if (state === 'menu' || state === 'paused') openSettings();
  }
  if (e.code === 'KeyG') {
    if (state === 'menu') openGarage();
    else if (state === 'garage') closeGarage();
  }
  if (e.code === 'KeyQ') {
    if (state === 'paused' || state === 'finished') toMenu();
  }
  if (e.code === 'KeyM') toggleSound();
  if (e.code === 'KeyC') {
    if (state === 'racing' || state === 'countdown' || state === 'paused' || state === 'finished') cycleCamera();
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
document.addEventListener('visibilitychange', () => {
  if (document.hidden && (state === 'racing' || state === 'countdown')) pauseRace();
});

function readInput() {
  const down = (c) => keys.has(c) || touchKeys.has(c);
  let steer = touchSteer;
  if (down('ArrowLeft') || down('KeyA')) steer += 1;
  if (down('ArrowRight') || down('KeyD')) steer -= 1;
  steer = Math.max(-1, Math.min(1, steer));
  return {
    throttle: (down('ArrowUp') || down('KeyW')) ? 1 : 0,
    brake: (down('ArrowDown') || down('KeyS')) ? 1 : 0,
    steer,
    drift: down('ShiftLeft') || down('ShiftRight') || down('Shift'),
    nitro: down('Space') || down('ControlLeft'),
  };
}

document.querySelectorAll('#touch button').forEach(btn => {
  const map = { left: 'ArrowLeft', right: 'ArrowRight', accel: 'ArrowUp', brake: 'ArrowDown', drift: 'ShiftLeft', nitro: 'Space' };
  const code = map[btn.dataset.key];
  if (!code) return;
  const on = (e) => { e.preventDefault(); touchKeys.add(code); };
  const off = (e) => { e.preventDefault(); touchKeys.delete(code); };
  btn.addEventListener('pointerdown', on);
  btn.addEventListener('pointerup', off);
  btn.addEventListener('pointerleave', off);
  btn.addEventListener('pointercancel', off);
});

/* drag-steer pad: horizontal drag maps to analogue steering, tap either side
   to nudge. Runs alongside the pedal buttons above. */
{
  const zone = document.getElementById('steerZone');
  const knob = document.getElementById('steerKnob');
  let pid = null;
  const apply = (v) => {
    touchSteer = v;
    if (knob) knob.style.transform = 'translateX(' + (v * 30).toFixed(1) + 'px)';
  };
  const fromEvent = (e) => {
    const r = zone.getBoundingClientRect();
    const half = Math.max(26, r.width * 0.42);
    apply(Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / half)));
  };
  if (zone) {
    zone.addEventListener('pointerdown', (e) => {
      pid = e.pointerId;
      try { zone.setPointerCapture(pid); } catch (err) { /* ignore */ }
      fromEvent(e);
      e.preventDefault();
    });
    zone.addEventListener('pointermove', (e) => {
      if (pid === null || e.pointerId !== pid) return;
      fromEvent(e);
      e.preventDefault();
    });
    const end = (e) => {
      if (pid !== null && e.pointerId !== pid) return;
      pid = null;
      apply(0);
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }
}

/* ------------------------------ buttons / menu ------------------------------ */
document.getElementById('btnStart').addEventListener('click', () => { audio.ensure(); startRace(); });
document.getElementById('btnAgain').addEventListener('click', () => startRace());
document.getElementById('btnMenu').addEventListener('click', () => toMenu());
document.getElementById('btnResume').addEventListener('click', () => resumeRace());
document.getElementById('btnRestart').addEventListener('click', () => { resumeRace(); startRace(); });
document.getElementById('btnQuit').addEventListener('click', () => toMenu());
document.getElementById('soundToggle').addEventListener('click', (e) => {
  e.stopPropagation();
  audio.ensure();
  toggleSound();
});
document.getElementById('qualityToggle').addEventListener('click', (e) => {
  e.stopPropagation();
  const order = ['high', 'mid', 'low'];
  const next = order[(order.indexOf(settings.quality) + 1) % order.length];
  setQuality(next);
});

function toggleSound() {
  const muted = !audio.muted;
  audio.setMuted(muted);
  settings.muted = muted;
  store.set('nd.muted', muted);
  document.getElementById('soundToggle').textContent = muted ? 'SOUND OFF' : 'SOUND ON';
}

function updateQualityUI() {
  const label = document.getElementById('qualityToggle');
  if (label) label.textContent = '画质 ' + (QUALITY_CN[settings.quality] || '高').toUpperCase();
  document.querySelectorAll('#segQuality button').forEach(b => b.classList.toggle('on', b.dataset.q === settings.quality));
}

let qualityLocked = store.get('nd.qLock', false);
let qualityAdjusted = false;

function setQuality(q, opts = {}) {
  settings.quality = q;
  store.set('nd.quality', q);
  if (!opts.auto) {
    qualityLocked = true;
    store.set('nd.qLock', true);
  }
  applyQuality();
  hud.toast(
    opts.auto ? '性能不足 · 已自动降到' + (QUALITY_CN[q] || q) + '画质（可在菜单锁定）'
              : '画质 · ' + (QUALITY_CN[q] || q),
    opts.auto ? 2.6 : 1.2
  );
}

/* Auto quality: watch the first ~3s of real racing and step down once if the
   GPU cannot hold a comfortable frame rate. Never fights a manual choice. */
const perf = { t: 0, n: 0, sum: 0, warm: 0, done: false };

function watchPerf(dt) {
  if (qualityLocked || qualityAdjusted || perf.done || state !== 'racing') return;
  if (perf.warm < 1.2) { perf.warm += dt; return; }
  perf.t += dt; perf.sum += dt; perf.n++;
  if (perf.t < 2.4) return;
  perf.done = true;
  const fps = perf.n / perf.sum;
  if (fps < 26) {
    qualityAdjusted = true;
    setQuality('low', { auto: true });
  } else if (fps < 47 && settings.quality === 'high') {
    qualityAdjusted = true;
    setQuality('mid', { auto: true });
  }
}

function selectTrack(id) {
  if (settings.track === id) return;
  settings.track = id;
  store.set('nd.track', id);
  document.querySelectorAll('#segTrack button').forEach(b => b.classList.toggle('on', b.dataset.track === id));
  // world is procedural: rebuild via reload (fast, single-file)
  setTimeout(() => location.reload(), 90);
}

function selectMode(id) {
  settings.mode = id;
  store.set('nd.mode', id);
  updateMenuUI();
}

function selectCar(id) {
  settings.car = id;
  store.set('nd.car', id);
  updateMenuUI();
  if (!player || !carTemplate) return;
  const spec = specOf(id);
  scene.remove(player.group);
  player.v = buildModelCar(carTemplate, { ...spec, cockpit: true });
  player.group = player.v.group;
  cockpitOn = null; // new visual: let setCockpit() re-apply the seat-cam state
  player.applySpec(spec);
  scene.add(player.group);
  const slots = gridSlots();
  player.reset(slots[3].s, slots[3].lat);
  if (state !== 'menu') hud.toast('车辆 · ' + (id === 'speed' ? '极速' : id === 'grip' ? '抓地' : '均衡'), 1.2);
}

function updateMenuUI() {
  document.querySelectorAll('#segTrack button').forEach(b => b.classList.toggle('on', b.dataset.track === settings.track));
  document.querySelectorAll('#segMode button').forEach(b => b.classList.toggle('on', b.dataset.mode === settings.mode));
  document.querySelectorAll('#segDiff button').forEach(b => b.classList.toggle('on', b.dataset.diff === settings.diff));
  document.querySelectorAll('#carPick button').forEach(b => b.classList.toggle('on', b.dataset.car === settings.car));
  const modeEl = document.getElementById('metaCars');
  const lapsEl = document.getElementById('metaLaps');
  if (modeEl) modeEl.textContent = settings.mode === 'time' ? 'TIME ATTACK' : TOTAL_CARS + ' DRIVERS';
  if (lapsEl) lapsEl.textContent = TOTAL_LAPS + ' LAPS · ' + (DIFF_CN[settings.diff] || '中等');
  const mt = document.getElementById('metaTrack');
  if (mt) mt.textContent = (track.layout ? track.layout.en : 'NEON CITY') + ' CIRCUIT';
  updateQualityUI();
  updateCoinUI();
}

document.querySelectorAll('#segTrack button').forEach(b =>
  b.addEventListener('click', () => selectTrack(b.dataset.track)));
document.querySelectorAll('#segMode button').forEach(b =>
  b.addEventListener('click', () => selectMode(b.dataset.mode)));
document.querySelectorAll('#carPick button').forEach(b =>
  b.addEventListener('click', () => selectCar(b.dataset.car)));
document.querySelectorAll('#segQuality button').forEach(b =>
  b.addEventListener('click', () => setQuality(b.dataset.q)));

/* ------------------------------ settings ------------------------------ */
function applyAudioSettings() {
  audio.setVolume(settings.volume);
  audio.setMusicVolume(settings.music);
}

function syncSettingsUI() {
  const pct = (v) => String(Math.round(v * 100));
  const vm = document.getElementById('volMaster');
  const vmV = document.getElementById('volMasterVal');
  if (vm) vm.value = pct(settings.volume);
  if (vmV) vmV.textContent = pct(settings.volume);
  const mm = document.getElementById('volMusic');
  const mmV = document.getElementById('volMusicVal');
  if (mm) mm.value = pct(settings.music);
  if (mmV) mmV.textContent = pct(settings.music);
  const vp = document.getElementById('volPause');
  if (vp) vp.value = pct(settings.volume);
  document.querySelectorAll('#segQualitySet button, #segQuality button')
    .forEach(b => b.classList.toggle('on', b.dataset.q === settings.quality));
  document.querySelectorAll('#segCamSet button, #segCamPause button')
    .forEach(b => b.classList.toggle('on', b.dataset.cam === settings.cam));
  document.querySelectorAll('#segDiffSet button')
    .forEach(b => b.classList.toggle('on', b.dataset.diff === settings.diff));
}

let settingsReturn = 'menu';

function openSettings() {
  if (state !== 'menu' && state !== 'paused') return;
  settingsReturn = state;
  state = 'settings';
  hud.el.menu.classList.add('hidden');
  document.getElementById('pause').classList.add('hidden');
  document.getElementById('settings').classList.remove('hidden');
  syncSettingsUI();
}

function closeSettings() {
  if (state !== 'settings') return;
  document.getElementById('settings').classList.add('hidden');
  if (settingsReturn === 'paused') {
    state = 'paused';
    document.getElementById('pause').classList.remove('hidden');
  } else {
    state = 'menu';
    hud.el.menu.classList.remove('hidden');
    updateMenuUI();
  }
}

function setVolume(v) {
  settings.volume = Math.max(0, Math.min(1, v));
  store.set('nd.vol', settings.volume);
  applyAudioSettings();
  if (settings.volume > 0 && settings.muted) {
    settings.muted = false;
    store.set('nd.muted', false);
    audio.muted = false;
    audio.setMuted(false);
    document.getElementById('soundToggle').textContent = 'SOUND ON';
  }
  syncSettingsUI();
}

function setMusicVolume(v) {
  settings.music = Math.max(0, Math.min(1, v));
  store.set('nd.volMusic', settings.music);
  applyAudioSettings();
  syncSettingsUI();
}

const settingsBtn = document.getElementById('settingsToggle');
const settingsMenuBtn = document.getElementById('btnSettingsMenu');
const openSettingsUI = () => { audio.ensure(); applyAudioSettings(); openSettings(); };
if (settingsBtn) settingsBtn.addEventListener('click', openSettingsUI);
if (settingsMenuBtn) settingsMenuBtn.addEventListener('click', openSettingsUI);
document.getElementById('btnSettingsBack').addEventListener('click', closeSettings);
document.getElementById('volMaster').addEventListener('input', (e) => setVolume(+e.target.value / 100));
document.getElementById('volMusic').addEventListener('input', (e) => setMusicVolume(+e.target.value / 100));
document.querySelectorAll('#segQualitySet button').forEach(b =>
  b.addEventListener('click', () => { setQuality(b.dataset.q); syncSettingsUI(); }));
document.querySelectorAll('#segCamSet button').forEach(b =>
  b.addEventListener('click', () => {
    guessCam(b.dataset.cam);
    syncSettingsUI();
  }));
document.querySelectorAll('#segCamPause button').forEach(b =>
  b.addEventListener('click', () => {
    guessCam(b.dataset.cam);
    syncSettingsUI();
  }));
document.querySelectorAll('#segDiffSet button').forEach(b =>
  b.addEventListener('click', () => {
    settings.diff = b.dataset.diff;
    store.set('nd.diff', settings.diff);
    if (player) player.applySpec(currentSpec());
    syncSettingsUI();
    updateMenuUI();
  }));

/* switch camera rig from a UI button (same path as the C key) */
function guessCam(id) {
  if (!CAM_BY_ID[id]) id = 'chase';
  settings.cam = id;
  store.set('nd.cam', id);
  const v = CAM_BY_ID[id];
  hud.toast('视角 · ' + v.name, 1.2);
  if (state === 'menu' || state === 'settings') setCockpit(false);
}

document.getElementById('btnTutAgain').addEventListener('click', () => {
  closeSettings();
  showTut(true);
});

document.getElementById('btnResetData').addEventListener('click', (e) => {
  const btn = e.currentTarget;
  if (btn.dataset.armed === '1') {
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.indexOf('nd.') === 0) keys.push(k);
      }
      keys.forEach(k => localStorage.removeItem(k));
      localStorage.removeItem('neondrift.best');
    } catch (err) { /* ignore */ }
    btn.dataset.armed = '0';
    btn.textContent = '已清除 · 正在重载';
    setTimeout(() => location.reload(), 500);
    return;
  }
  btn.dataset.armed = '1';
  btn.textContent = '再点一次确认清除';
  setTimeout(() => {
    if (btn.dataset.armed === '1') {
      btn.dataset.armed = '0';
      btn.textContent = '清除金币 / 改装 / 记录';
    }
  }, 4000);
});

document.getElementById('btnSettingsReset').addEventListener('click', () => {
  settings.volume = 0.85;
  settings.music = 0.7;
  settings.cam = 'chase';
  settings.diff = 'normal';
  store.set('nd.vol', 0.85);
  store.set('nd.volMusic', 0.7);
  store.set('nd.cam', 'chase');
  store.set('nd.diff', 'normal');
  setQuality('high');
  if (player) player.applySpec(currentSpec());
  applyAudioSettings();
  syncSettingsUI();
  updateMenuUI();
  hud.toast('设置已恢复默认', 1.4);
});

/* ------------------------------ first-run tutorial ------------------------------ */
const TUT_STEPS = [
  {
    title: '用方向键开车',
    body: '按住 ↑ 加速，← → 转向，↓ 刹车/倒车。撞墙只会掉速，不会翻车。',
    keys: ['↑', '←', '→', '↓'],
  },
  {
    title: '先漂移，再放氮气',
    body: '入弯按住 SHIFT 让车侧滑，松开即充能；出弯按 SPACE 释放氮气，直道最快。漂移越久，充得越多。',
    keys: ['SHIFT', 'SPACE'],
  },
  {
    title: '跑完拿金币，回车库改装',
    body: '名次越高、圈速越快，金币越多。按 G 进车库升级引擎/轮胎/氮气，按 R 随时重开一局。',
    keys: ['G', 'R', 'ESC'],
  },
];

let tutStep = 0;

function renderTut() {
  const s = TUT_STEPS[tutStep];
  document.getElementById('tutIndex').textContent = (tutStep + 1) + ' / ' + TUT_STEPS.length;
  document.getElementById('tutTitle').textContent = s.title;
  document.getElementById('tutBody').textContent = s.body;
  document.getElementById('tutKeys').innerHTML = s.keys.map(k => '<span><b>' + k + '</b></span>').join('');
  document.getElementById('btnTutNext').querySelector('span').textContent =
    tutStep === TUT_STEPS.length - 1 ? '开始比赛' : '下一步';
}

function showTut(force) {
  if (!force && settings.tut) return;
  tutStep = 0;
  renderTut();
  document.getElementById('tut').classList.remove('hidden');
}

function closeTut() {
  document.getElementById('tut').classList.add('hidden');
  settings.tut = true;
  store.set('nd.tut', true);
}

document.getElementById('btnTutNext').addEventListener('click', () => {
  audio.ensure();
  applyAudioSettings();
  audio.ui();
  if (tutStep >= TUT_STEPS.length - 1) {
    closeTut();
    if (state === 'menu') startRace();
    return;
  }
  tutStep++;
  renderTut();
});
document.getElementById('btnTutSkip').addEventListener('click', closeTut);

/* ------------------------------ pause panel ------------------------------ */
function fillPauseStats() {
  if (!player) return;
  const st = standings();
  const pos = st.indexOf(player) + 1;
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('pPos', pos + '/' + allRacers.length);
  set('pLap', Math.min(currentLap, TOTAL_LAPS) + '/' + TOTAL_LAPS);
  set('pTime', fmtTime(raceMs));
  set('pBest', fmtTime(bestLap));
  syncSettingsUI();
}

document.getElementById('volPause').addEventListener('input', (e) => setVolume(+e.target.value / 100));

/* ------------------------------ garage ------------------------------ */
const DIFF_CN = { easy: '简单', normal: '中等', hard: '困难' };

function openGarage() {
  if (state !== 'menu') return;
  state = 'garage';
  hud.el.menu.classList.add('hidden');
  document.getElementById('garage').classList.remove('hidden');
  if (rivalsActive) rivals.forEach(r => { r.group.visible = false; });
  if (ghostCar) ghostCar.group.visible = false;
  renderGarage();
}

function closeGarage() {
  if (state !== 'garage') return;
  state = 'menu';
  document.getElementById('garage').classList.add('hidden');
  hud.el.menu.classList.remove('hidden');
  rivals.forEach(r => { r.group.visible = true; });
  updateMenuUI();
}

function statBars(spec) {
  const pct = (v, min, max) => Math.round(THREE.MathUtils.clamp((v - min) / (max - min), 0, 1) * 100);
  return {
    speed: pct(spec.maxSpeed, 70, 100),
    accel: pct(spec.accel, 22, 42),
    grip: pct(spec.grip, 0.85, 1.3),
    nitro: pct(spec.boostSpeed, 92, 125),
  };
}

function renderGarage() {
  const carWrap = document.getElementById('garageCars');
  const upWrap = document.getElementById('garageUp');
  const lbWrap = document.getElementById('garageLb');
  if (!carWrap || !upWrap) return;

  const lvTotal = upgrades.engine + upgrades.tires + upgrades.nitro;
  carWrap.innerHTML = Object.entries(CAR_SPECS).map(([id, base]) => {
    const s = {
      maxSpeed: base.maxSpeed + upgrades.engine * 1.15,
      accel: base.accel + upgrades.engine * 0.7,
      grip: base.grip * (1 + upgrades.tires * 0.022),
      boostSpeed: base.boostSpeed + upgrades.nitro * 1.8,
    };
    const b = statBars(s);
    const on = settings.car === id ? 'on' : '';
    return `<button class="car-card ${on}" data-car="${id}">
      <div><div class="cc-name">${base.name}</div><div class="cc-cn">${base.code} · ${base.cn}</div></div>
      <div class="cc-lv">改装 Lv.${lvTotal}</div>
      <div class="cc-stats">
        <div class="cc-stat speed"><span>极速</span><i><em style="width:${b.speed}%"></em></i></div>
        <div class="cc-stat accel"><span>加速</span><i><em style="width:${b.accel}%"></em></i></div>
        <div class="cc-stat grip"><span>抓地</span><i><em style="width:${b.grip}%"></em></i></div>
        <div class="cc-stat"><span>氮气</span><i><em style="width:${b.nitro}%"></em></i></div>
      </div>
    </button>`;
  }).join('');

  upWrap.innerHTML = Object.entries(UPGRADES).map(([key, u]) => {
    const lv = upgrades[key];
    const maxed = lv >= MAX_UP;
    const cost = maxed ? 0 : u.costs[lv];
    const pips = Array.from({ length: MAX_UP }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
    return `<div class="up-row">
      <div class="up-name">${u.name} <small>${u.en} · ${u.desc}</small></div>
      <button class="up-btn" data-up="${key}" ${maxed || coins < cost ? 'disabled' : ''}>${maxed ? 'MAX' : '◈ ' + cost}</button>
      <div class="up-pips">${pips}</div>
    </div>`;
  }).join('');

  if (lbWrap) {
    const lb = loadLeaderboard();
    lbWrap.innerHTML = lb.length
      ? lb.map((r, i) => `<div class="lb-row"><span>${String(i + 1).padStart(2, '0')}</span><b>${fmtTime(r.t)}</b><em>${DIFF_CN[r.d] || ''}</em></div>`).join('')
      : '<div class="lb-row"><span>--</span><b>NO RECORD</b><em></em></div>';
  }

  upWrap.querySelectorAll('.up-btn').forEach(b => b.addEventListener('click', () => buyUpgrade(b.dataset.up)));
  carWrap.querySelectorAll('.car-card').forEach(b => b.addEventListener('click', () => {
    selectCar(b.dataset.car);
    renderGarage();
  }));
  updateCoinUI();
}

function buyUpgrade(key) {
  const u = UPGRADES[key];
  if (!u) return;
  const lv = upgrades[key];
  if (lv >= MAX_UP) return;
  const cost = u.costs[lv];
  if (coins < cost) return;
  coins -= cost;
  store.set('nd.coins', coins);
  upgrades[key] = lv + 1;
  store.set('nd.up', upgrades);
  audio.ensure();
  audio.tone(880, 0.12, 'triangle', 0.08);
  audio.tone(1320, 0.16, 'triangle', 0.06, 0.06);
  if (player) player.applySpec(currentSpec());
  renderGarage();
  updateMenuUI();
}

document.getElementById('btnGarage').addEventListener('click', openGarage);
document.getElementById('btnGarageBack').addEventListener('click', closeGarage);
document.getElementById('btnGarageRace').addEventListener('click', () => { closeGarage(); startRace(); });
document.querySelectorAll('#segDiff button').forEach(b =>
  b.addEventListener('click', () => {
    settings.diff = b.dataset.diff;
    store.set('nd.diff', settings.diff);
    if (player) player.applySpec(currentSpec());
    updateMenuUI();
  }));


/* ------------------------------ race control ------------------------------ */
function gridSlots() {
  const L = track.length;
  const base = track.startS || 0;
  const slots = [];
  for (let i = 0; i < TOTAL_CARS; i++) {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -1 : 1;
    slots.push({ s: (((base - 18 - row * 10.5) % L) + L) % L, lat: side * 3.3 });
  }
  return slots;
}

function setLineOffsets() {
  const L = track.length;
  const from = track.startS || 0;
  for (const r of allRacers) {
    const s = ((r.s % L) + L) % L;
    r.lineOffset = (L - ((s - from + L) % L)) % L;
  }
}

function startRace() {
  if (!player) return;
  audio.ensure();
  if (!audio.musicTimer) audio.startMusic();

  const isTime = settings.mode === 'time';
  rivalsActive = !isTime;
  rivals.forEach(r => { r.group.visible = rivalsActive; });
  allRacers = isTime ? [player] : [player, ...rivals];
  if (ghostCar) ghostCar.group.visible = false;

  hud.hideResults();
  hud.setVisible(true);
  document.getElementById('pause').classList.add('hidden');
  hud.el.menu.classList.add('hidden');
  const loadingEl = document.getElementById('loading');
  if (loadingEl) loadingEl.classList.add('done');

  const slots = gridSlots();
  player.reset(slots[TOTAL_CARS - 1].s, slots[TOTAL_CARS - 1].lat);
  player.applySpec(currentSpec());
  const d = DIFFICULTY[settings.diff] || DIFFICULTY.normal;
  if (rivalsActive) {
    rivals.forEach((r, i) => {
      r.applyDifficulty(d.ai, d.skill);
      r.reset(slots[i].s, slots[i].lat);
    });
  }
  setLineOffsets();
  skids.clear();

  raceMs = 0;
  lapStartMs = 0;
  lapStartS = player.s;
  currentLap = 1;
  bestLap = null;
  lastLapMs = null;
  lastDelta = null;
  coinsGain = 0;
  finishPosition = 0;
  finishTimer = 0;
  hintTimer = 0;
  impactCooldown = 0;
  simAcc = 0;
  countdown = 3.6;
  lastCount = -1;
  ghostIdx = 0;
  ghostClock = 0;
  ghostRec = [];
  pendingEvents.length = 0;
  perf.t = 0; perf.n = 0; perf.sum = 0; perf.warm = 0;
  perf.done = qualityAdjusted;
  state = 'countdown';
  hud.hideFlash();
  hud.el.hint.classList.remove('fade');
}

function pauseRace() {
  if (state !== 'racing' && state !== 'countdown') return;
  pausedFrom = state;
  state = 'paused';
  document.getElementById('pause').classList.remove('hidden');
  document.getElementById('fx').style.opacity = '0';
  fillPauseStats();
  keys.clear();
  touchKeys.clear();
  touchSteer = 0;
}

function resumeRace() {
  if (state !== 'paused') return;
  state = pausedFrom;
  document.getElementById('pause').classList.add('hidden');
  clock.getDelta();
}

function toMenu() {
  state = 'menu';
  document.getElementById('pause').classList.add('hidden');
  hud.setVisible(false);
  hud.hideResults();
  hud.hideFlash();
  hud.el.menu.classList.remove('hidden');
  document.getElementById('fx').style.opacity = '0';
  if (ghostCar) ghostCar.group.visible = false;
  if (rivalsActive) rivals.forEach(r => { r.group.visible = true; });
  const slots = gridSlots();
  player.reset(slots[TOTAL_CARS - 1].s, slots[TOTAL_CARS - 1].lat);
  rivals.forEach((r, i) => r.reset(slots[i].s, slots[i].lat));
  setLineOffsets();
  skids.clear();
}

/* ------------------------------ lap logic ------------------------------ */
function progressOf(r) {
  return r.dist - (r.lineOffset || 0);
}

function handleLap() {
  const progress = progressOf(player);
  const lap = Math.max(1, Math.floor(progress / track.length) + 1);
  if (lap > currentLap) {
    const lapTime = raceMs - lapStartMs;
    lapStartMs = raceMs;
    lapStartS = player.s;
    if (lapTime > 3000) {
      const improved = !bestLap || lapTime < bestLap;
      lastLapMs = lapTime;
      lastDelta = bestLap != null ? lapTime - bestLap : null;
      if (improved) {
        bestLap = lapTime;
        sessionBest = sessionBest ? Math.min(sessionBest, lapTime) : lapTime;
        if (!personalBest || lapTime < personalBest) {
          personalBest = lapTime;
          localStorage.setItem('neondrift.best', String(Math.round(lapTime)));
          hud.toast('NEW PERSONAL BEST · ' + fmtTime(lapTime), 2.2);
        }
        if (ghostRec.length > 4) {
          ghostData = ghostRec.slice();
          store.set(ghostKey, ghostData);
          ghostIdx = 0;
          hud.toast('GHOST SAVED · ' + fmtTime(lapTime), 1.8);
        }
      }
    }
    ghostRec = [];
    ghostClock = 0;
    ghostIdx = 0;
    currentLap = lap;
    if (lap <= TOTAL_LAPS) {
      const final = lap === TOTAL_LAPS;
      hud.flash(final ? 'FINAL LAP' : `LAP ${lap} / ${TOTAL_LAPS}`, { gold: final, dur: 1.5 });
      audio.tone(final ? 990 : 660, 0.3, 'triangle', 0.12);
      if (final) setTimeout(() => audio.tone(1320, 0.4, 'triangle', 0.1), 130);
    }
  }
  if (progress >= track.length * TOTAL_LAPS && state === 'racing') {
    finishPosition = standings().findIndex(r => r === player) + 1;
    player.finished = true;
    player.finishTime = raceMs;
    state = 'finished';
    finishTimer = 0;
    prevRun = previousRun();
    saveRun();
    awardCoins();
    saveLeaderboard();
    audio.tone(880, 0.5, 'triangle', 0.16);
    setTimeout(() => audio.tone(1320, 0.7, 'triangle', 0.14), 180);
  }
}

function standings() {
  return [...allRacers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.dist - a.dist;
  });
}

function checkRivalFinish() {
  for (const r of rivals) {
    // lap splits for the results table
    const done = Math.floor(progressOf(r) / track.length) + 1;
    if (done > (r.lapDone || 1)) {
      const lapTime = raceMs - (r.lapAt || 0);
      if (lapTime > 2500) {
        r.lastLap = lapTime;
        if (!(r.bestLap < lapTime)) r.bestLap = lapTime;
      }
      r.lapAt = raceMs;
      r.lapDone = done;
    }
    if (!r.finished && progressOf(r) >= track.length * TOTAL_LAPS) {
      r.finished = true;
      r.finishTime = raceMs;
    }
  }
}

/* ------------------------------ ghost ------------------------------ */
function recordGhost(h) {
  ghostClock -= h;
  if (ghostClock > 0) return;
  ghostClock = 0.09;
  // progress since the line (0..trackLength) makes ghost deltas trivial later
  const prog = ((player.s - lapStartS) % track.length + track.length) % track.length;
  ghostRec.push([
    Math.round(raceMs - lapStartMs),
    +player.pos.x.toFixed(2),
    +player.pos.y.toFixed(2),
    +player.pos.z.toFixed(2),
    +player.yaw.toFixed(3),
    +prog.toFixed(1),
  ]);
}

/* how far ahead/behind the saved ghost we are at the current track position */
function ghostGapMs() {
  if (!ghostData || ghostData.length < 3 || ghostData[0].length < 6) return null;
  const prog = ((player.s - lapStartS) % track.length + track.length) % track.length;
  let lo = 0, hi = ghostData.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (ghostData[mid][5] < prog) lo = mid + 1; else hi = mid;
  }
  const g = ghostData[lo];
  if (Math.abs(g[5] - prog) > 40) return null; // not on the recorded part of the lap
  return (raceMs - lapStartMs) - g[0];
}

function updateGhost() {
  if (!ghostCar) return;
  if (settings.mode !== 'time' || !ghostData || ghostData.length < 2 || state === 'menu' || state === 'countdown') {
    ghostCar.group.visible = false;
    return;
  }
  const t = raceMs - lapStartMs;
  const last = ghostData[ghostData.length - 1][0];
  if (t < 0 || t > last + 200) {
    ghostCar.group.visible = false;
    return;
  }
  while (ghostIdx < ghostData.length - 2 && ghostData[ghostIdx + 1][0] <= t) ghostIdx++;
  const a = ghostData[ghostIdx];
  const b = ghostData[Math.min(ghostIdx + 1, ghostData.length - 1)];
  const span = Math.max(1, b[0] - a[0]);
  const f = THREE.MathUtils.clamp((t - a[0]) / span, 0, 1);
  ghostCar.group.visible = true;
  ghostCar.group.position.set(
    a[1] + (b[1] - a[1]) * f,
    a[2] + (b[2] - a[2]) * f,
    a[3] + (b[3] - a[3]) * f
  );
  let dyaw = b[4] - a[4];
  while (dyaw > Math.PI) dyaw -= Math.PI * 2;
  while (dyaw < -Math.PI) dyaw += Math.PI * 2;
  ghostCar.group.rotation.y = a[4] + dyaw * f;

  // fade out when the replay is right on top of the player: with the seat cam
  // an overlapping ghost fills the whole screen with additive shell
  const gx = ghostCar.group.position.x - player.pos.x;
  const gz = ghostCar.group.position.z - player.pos.z;
  if (gx * gx + gz * gz < 12.25) ghostCar.group.visible = false;
}

/* ------------------------------ camera ------------------------------ */
function updateCamera(dt) {
  const t = performance.now() / 1000;
  // the cockpit eye sits ~0.2 m under the headliner, so the seat cam needs a
  // much tighter near plane or the roof gets sliced open by clipping
  const wantNear = (CAM_BY_ID[settings.cam] && CAM_BY_ID[settings.cam].seat &&
    (state === 'racing' || state === 'paused' || state === 'finished')) ? 0.08 : 0.4;
  if (Math.abs(camera.near - wantNear) > 1e-4) {
    camera.near = wantNear;
    camera.updateProjectionMatrix();
  }
  if (player) {
    track.keyLight.position.set(player.pos.x + 70, player.pos.y + 150, player.pos.z + 55);
    track.keyLight.target.position.copy(player.pos);
    track.keyLight.target.updateMatrixWorld();
  }
  if (state === 'menu') {
    setCockpit(false);
    // slow showcase orbit; the look point is pushed to the left so the car
    // sits in the right half of the screen, clear of the menu card
    const a = t * 0.1;
    const base = player ? player.pos : track.startPos;
    camTarget.set(base.x + Math.cos(a) * 10.4, base.y + 3.1, base.z + Math.sin(a) * 10.4);
    const dx = base.x - camTarget.x, dz = base.z - camTarget.z;
    const len = Math.hypot(dx, dz) || 1;
    const rx = dz / len, rz = -dx / len;
    camLook.set(base.x + rx * 5.2, base.y + 0.85, base.z + rz * 5.2);
    camera.position.lerp(camTarget, 1 - Math.exp(-dt * 2.2));
    camera.lookAt(camLook);
    camera.fov += (46 - camera.fov) * Math.min(1, dt * 3);
    camera.updateProjectionMatrix();
    return;
  }

  if (state === 'garage') {
    setCockpit(false);
    const a = t * 0.3;
    const base = player ? player.pos : track.startPos;
    camTarget.set(base.x + Math.cos(a) * 7.1, base.y + 1.9, base.z + Math.sin(a) * 7.1);
    const dx = base.x - camTarget.x, dz = base.z - camTarget.z;
    const len = Math.hypot(dx, dz) || 1;
    const rx = dz / len, rz = -dx / len;
    camLook.set(base.x - rx * 1.9, base.y + 0.78, base.z - rz * 1.9);
    camera.position.lerp(camTarget, 1 - Math.exp(-dt * 3));
    camera.lookAt(camLook);
    camera.fov += (42 - camera.fov) * Math.min(1, dt * 3);
    camera.updateProjectionMatrix();
    return;
  }

  if (state === 'countdown' || state === 'finished') {
    setCockpit(false);
    const a = t * 0.5;
    const target = player.pos;
    const radius = state === 'finished' ? 15 : 11.5;
    camTarget.set(target.x + Math.cos(a) * radius, target.y + 4.4, target.z + Math.sin(a) * radius);
    camLook.copy(target).add(new THREE.Vector3(0, 1.1, 0));
    camera.position.lerp(camTarget, 1 - Math.exp(-dt * 2.6));
    camera.lookAt(camLook);
    camera.fov += (54 - camera.fov) * Math.min(1, dt * 2);
    camera.updateProjectionMatrix();
    return;
  }

  const forward = tmpA.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const ratio = Math.min(1, player.speed / 95);
  const view = CAM_BY_ID[settings.cam] || CAM_BY_ID.chase;
  setCockpit(!!view.seat);

  if (view.seat) {
    // Driver-seat cam. Positioned analytically from the car's yaw instead of
    // through matrixWorld: the renderer only refreshes the world matrix at
    // draw time, so going through it twice per frame left the eye point one
    // frame behind the car (~1 m at 230 km/h) and the interior looked huge.
    const ex = view.eye[0], ey = view.eye[1], ez = view.eye[2];
    const cy = Math.cos(player.yaw), sy = Math.sin(player.yaw);
    const headX = THREE.MathUtils.clamp(-player.steerVis * 0.016 - player.vR * 0.0014, -0.045, 0.045);
    const headY = THREE.MathUtils.clamp(-player.accelVis * 0.5, -0.03, 0.03);
    headOff.x += (headX - headOff.x) * Math.min(1, dt * 6);
    headOff.y += (headY - headOff.y) * Math.min(1, dt * 8);
    const hx = ex + headOff.x;
    camTarget.set(
      player.pos.x + cy * hx + sy * ez,
      player.pos.y + ey + headOff.y,
      player.pos.z - sy * hx + cy * ez
    );
    camera.position.copy(camTarget);
    camLook.copy(camTarget).addScaledVector(forward, view.look).add(camUp.set(0, -view.lookY, 0));
    camera.lookAt(camLook);
    camera.rotateZ((player.roll || 0) * 0.8);
  } else {
    // portrait phones see a much narrower horizontal field, so pull the rig up
    // and back to keep the car from swallowing the whole screen
    const portrait = camera.aspect < 0.85;
    const back = view.back + ratio * 1.7 + (portrait ? 2.8 : 0);
    const height = view.height + ratio * 0.5 + (portrait ? 1.6 : 0);
    camTarget.copy(player.pos)
      .addScaledVector(forward, -back)
      .add(camUp.set(0, height, 0));
    camTarget.x += Math.cos(player.yaw) * player.steerVis * view.sway;
    camTarget.z += -Math.sin(player.yaw) * player.steerVis * view.sway;

    camera.position.lerp(camTarget, 1 - Math.exp(-dt * 7.5));
    camLook.copy(player.pos).addScaledVector(forward, view.look).add(camUp.set(0, view.lookY, 0));
    camera.lookAt(camLook);
  }

  // drift roll: camera leans into the slide
  const roll = THREE.MathUtils.clamp(player.slip * 0.2, -0.055, 0.055) * view.roll;
  if (Math.abs(roll) > 0.0005) camera.rotateZ(roll);

  const sh = (player.shake + (player.offTrack ? 0.12 : 0)) * (view.seat ? 0.45 : 1);
  if (sh > 0.001) {
    camera.position.x += (Math.random() - 0.5) * sh * 0.55;
    camera.position.y += (Math.random() - 0.5) * sh * 0.4;
    camera.position.z += (Math.random() - 0.5) * sh * 0.55;
  }

  const targetFov = (view.seat
    ? view.fov + ratio * 4 + (player.boosting ? 5 : 0)
    : view.fov + ratio * 7 + (player.boosting ? 10 : 0))
    + (camera.aspect < 0.85 ? 9 : 0);
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
  camera.updateProjectionMatrix();
}

function cycleCamera() {
  const i = CAM_VIEWS.findIndex(v => v.id === settings.cam);
  const next = CAM_VIEWS[(i + 1) % CAM_VIEWS.length];
  settings.cam = next.id;
  store.set('nd.cam', next.id);
  hud.toast('视角 · ' + next.name, 1.2);
}

/* Seat cam looks out from inside the cockpit, so the shell would only block the
   view — swap it for the procedural interior while that camera is active. */
function setCockpit(on) {
  if (!player || !player.v || !player.v.cockpit) return;
  if (cockpitOn === on) return;
  cockpitOn = on;
  const v = player.v;
  // the shell stays visible: its windscreen, A pillars and bonnet are what make
  // the seat cam feel like a cockpit instead of a floating camera
  if (v.underglow) v.underglow.visible = !on;
  if (v.tailGlow) v.tailGlow.visible = !on;
  v.cockpit.visible = on;
  if (v.innerShell) v.innerShell.visible = on;
  // tighter bloom in the cabin: lamp housings and neon boards sit right at the
  // top of the frame and used to smear a white band across the windscreen
  bloom.threshold = on ? 0.92 : 0.78;
  if (track.bannerMats) {
    for (const m of track.bannerMats) {
      if (!m.userData.baseColor) m.userData.baseColor = m.color.clone();
      m.color.copy(m.userData.baseColor).multiplyScalar(on ? 0.3 : 1);
    }
  }
  if (on) ensureMirror();
  // lamp shafts bloom badly at the seat cam's 1 m eye height — hide them only
  // while driving from the cockpit, keep the neon look everywhere else
  if (track.lampShafts) for (const s of track.lampShafts) s.visible = !on;
}

/* ---------------- cabin mirror: a tiny render target fed from behind ---------------- */
const MIRROR_W = 256, MIRROR_H = 80;
let mirrorRT = null, mirrorCam = null, mirrorTick = 0;
const mirrorScratch = new THREE.Vector3();

function ensureMirror() {
  if (!player || !player.v || !player.v.cockpit) return;
  const ui = player.v.cockpit.userData;
  if (mirrorRT && ui.mirrorMat.map === mirrorRT.texture) return;
  if (mirrorRT) { mirrorRT.dispose(); mirrorRT = null; }
  mirrorRT = new THREE.WebGLRenderTarget(MIRROR_W, MIRROR_H, {
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: true,
  });
  mirrorRT.texture.colorSpace = THREE.SRGBColorSpace;
  if (!mirrorCam) mirrorCam = new THREE.PerspectiveCamera(42, MIRROR_W / MIRROR_H, 0.5, 900);
  ui.mirrorMat.map = mirrorRT.texture;
  ui.mirrorMat.color.setHex(0xffffff);
  ui.mirrorMat.needsUpdate = true;
}

function updateMirror(dt) {
  if (!cockpitOn || !mirrorRT || !mirrorCam || !player || !player.v) return;
  mirrorTick -= dt;
  if (mirrorTick > 0) return;
  mirrorTick = 0.05; // ~20 Hz is plenty for a mirror this small
  const ui = player.v.cockpit.userData;
  const ml = ui.mirrorLocal;
  const cy = Math.cos(player.yaw), sy = Math.sin(player.yaw);
  // analytic placement, same reason as the seat cam: no world-matrix lag
  mirrorCam.position.set(
    player.pos.x + cy * ml.x + sy * ml.z,
    player.pos.y + ml.y,
    player.pos.z - sy * ml.x + cy * ml.z
  );
  mirrorCam.rotation.set(0, player.yaw + Math.PI, 0);
  mirrorCam.updateMatrixWorld();
  const prevTone = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setRenderTarget(mirrorRT);
  renderer.clear();
  renderer.render(scene, mirrorCam);
  renderer.setRenderTarget(null);
  renderer.toneMapping = prevTone;
}

/* live cluster: speed dial, rpm dial, gear and nitro */
function updateCockpitCluster() {
  if (!cockpitOn || !player || !player.v || !player.v.cockpit) return;
  const kmh = player.kmh;
  const gearN = Math.min(7, 1 + Math.floor(kmh / 42));
  const rpm = kmh < 2 ? 0.06 : Math.min(1, ((kmh - (gearN - 1) * 42) / 42) * 0.9 + 0.1);
  player.v.cockpit.userData.draw({
    kmh, rpm, nitro: player.nitro / 100, gear: player.gear, boost: player.boosting,
  });
}

/* ------------------------------ collisions ------------------------------ */
/* ------------------------------ collisions ------------------------------ */
/* Arcade car-to-car contact. The previous version re-applied a 0.965 velocity
   scale on every physics step (120 Hz → ×0.014 per second) and bounced the
   normal component at 1.5×, so a 180 km/h rear-end became a dead stop. Now:
   separate, absorb only the closing speed, and charge one capped penalty per
   contact on a short cooldown — you keep the tangential speed and can still
   accelerate out of it. */
function collide(h) {
  impactCooldown -= h;
  if (!rivalsActive) return;
  const R = 2.7;
  const R2 = (R + 1.1) * (R + 1.1);
  for (const r of rivals) {
    const dx = player.pos.x - r.pos.x;
    const dz = player.pos.z - r.pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > R2 || d2 < 1e-4) continue;
    const d = Math.sqrt(d2);
    const nx = dx / d, nz = dz / d;

    // 1) push apart, player biased outward so it never feels stuck
    const overlap = R - d;
    if (overlap > 0) {
      player.pos.x += nx * overlap * 0.7;
      player.pos.z += nz * overlap * 0.7;
    }

    // 2) one-shot speed correction per contact (cooldown guarded): the harder
    //    the closing speed, the more you lose, but never below a "following"
    //    speed so a rear-end never kills the car — you end up tucked behind
    //    the rival instead of stopped
    const rel = player.vel.x * nx + player.vel.z * nz;
    const speedMag = Math.hypot(player.vel.x, player.vel.z);
    if (impactCooldown <= 0 && rel < -1) {
      const closing = -rel;
      const followSpeed = Math.max(9, (r.speed || 0) * 1.05);
      const penalty = Math.min(0.18, closing * 0.005);
      const target = Math.min(speedMag, Math.max(speedMag * (1 - penalty), followSpeed));
      if (speedMag > 0.01 && target < speedMag) player.vel.multiplyScalar(target / speedMag);

      player.shake = Math.max(player.shake, Math.min(0.8, 0.2 + closing * 0.012));
      r.speed *= 0.95;
      impactCooldown = 0.35;
      fx.impact(
        (player.pos.x + r.pos.x) / 2, player.pos.y + 0.2, (player.pos.z + r.pos.z) / 2,
        Math.min(1, 0.4 + closing * 0.01)
      );
      audio.impact(Math.min(1, 0.35 + closing * 0.012));
      hud.hit(Math.min(1, 0.3 + closing * 0.012));
    } else {
      player.shake = Math.max(player.shake, 0.16);
    }
  }
}

/* ------------------------------ simulation ------------------------------ */
function simulate(h, input) {
  if (state !== 'racing' && state !== 'finished') return;

  if (state === 'racing') {
    raceMs += h * 1000;
    player.update(h, input);
    handleLap();
    recordGhost(h);
  } else {
    player.update(h, ZERO_INPUT);
  }

  if (rivalsActive) {
    const tail = rivals[rivals.length - 1];
    const rubber = THREE.MathUtils.clamp(1 + (progressOf(player) - progressOf(tail)) / 4200, 0.93, 1.07);
    for (const r of rivals) {
      r.update(h, {
        started: true,
        player,
        others: allRacers,
        rubber: r.finished ? 0.82 : rubber,
      });
    }
    checkRivalFinish();
    collide(h);
  }

  for (const ev of player.events) pendingEvents.push(ev);
}

/* ------------------------------ loop ------------------------------ */
const clock = new THREE.Clock();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  watchPerf(dt);
  frame++;

  if (state === 'countdown') {
    countdown -= dt;
    const n = Math.ceil(countdown - 0.6);
    if (n !== lastCount) {
      lastCount = n;
      if (n > 0) {
        hud.flash(String(n), { dur: 0.9 });
        audio.countdown(n);
      } else if (n === 0) {
        hud.flash('GO!', { gold: true, dur: 0.9 });
        audio.countdown(0);
        state = 'racing';
        raceMs = 0;
        lapStartMs = 0;
        simAcc = 0;
      }
    }
    updateCamera(dt);
  }

  if (state === 'racing' || state === 'finished') {
    const input = state === 'racing' ? readInput() : ZERO_INPUT;

    // dev autopilot: window.__AUTO = true
    if (state === 'racing' && window.__AUTO) {
      const look = 26 + player.speed * 0.55;
      const target = track.sampleAt(player.s + look).pos;
      const desired = Math.atan2(-(target.x - player.pos.x), -(target.z - player.pos.z));
      let dy = desired - player.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      input.steer = THREE.MathUtils.clamp(dy * 3.0, -1, 1);
      input.throttle = Math.abs(dy) > 0.5 ? 0 : 1;
      input.brake = Math.abs(dy) > 0.3 && player.speed > 30 ? 1 : 0;
      input.nitro = player.nitro > 55 && Math.abs(dy) < 0.05;
      if (player.speed < 3) {
        window.__stuck = (window.__stuck || 0) + dt;
        if (window.__stuck > 0.6) { input.brake = 1; input.throttle = 0; input.steer = -input.steer; }
      } else window.__stuck = 0;
    }

    // fixed-step physics
    simAcc = Math.min(simAcc + dt, 0.2);
    let steps = 0;
    while (simAcc >= STEP && steps < 8) {
      simulate(STEP, input);
      simAcc -= STEP;
      steps++;
    }

    if (state === 'finished') finishTimer += dt;

    // drift effects
    if (player.drifting && player.speed > 10 && Math.abs(player.vR) > 2.2) {
      player.group.updateMatrixWorld();
      skidTimer -= dt;
      const emit = skidTimer <= 0;
      if (emit) skidTimer = 0.03;
      for (const idx of [2, 3]) {
        const w = player.v.wheels[idx];
        if (!w) continue;
        w.group.getWorldPosition(tmpB);
        const intensity = Math.min(1, Math.abs(player.vR) / 16);
        fx.drift(tmpB.x, tmpB.y - 0.22, tmpB.z, intensity, tmpA.set(Math.sin(player.yaw), 0, Math.cos(player.yaw)));
        if (emit) skids.add(tmpB.x, player.pos.y + 0.055, tmpB.z, player.yaw, 0.26, Math.max(0.5, player.speed * 0.03), 0.34);
      }
    }

    if (player.boosting) {
      player.group.updateMatrixWorld();
      for (const x of [-0.36, 0.36]) {
        const p = player.group.localToWorld(tmpB.set(x, 0.34, 2.2));
        fx.boost(p.x, p.y, p.z, tmpA.set(Math.sin(player.yaw), 0, Math.cos(player.yaw)));
      }
    }

    // events
    for (const ev of pendingEvents) {
      if (ev === 'impact') { audio.impact(1); hud.hit(Math.min(1, player.shake)); }
      if (ev === 'boostStart') audio.boost();
      if (ev === 'driftPerfect') { hud.toast('PERFECT DRIFT  +22 N₂O', 1.6); audio.driftReward(2); }
      if (ev === 'driftGood') { hud.toast('DRIFT  +10 N₂O', 1.2); audio.driftReward(1); }
    }
    pendingEvents.length = 0;

    // hud
    const st = standings();

    // gear change blip (once per shift)
    if (player.gear !== lastGearShown) {
      if (state === 'racing' && lastGearShown !== 'N' && player.gear !== 'N') {
        audio.shift(parseInt(player.gear, 10) > parseInt(lastGearShown, 10));
      }
      lastGearShown = player.gear;
    }
    const pos = st.indexOf(player) + 1;
    const gap = (settings.mode === 'time' && ghostData) ? ghostGapMs() : null;
    hud.update({
      player, raceTime: raceMs, lap: currentLap, totalLaps: TOTAL_LAPS,
      position: pos, total: allRacers.length, bestLap,
      lastLap: lastLapMs, lastDelta,
      ghostGap: gap,
      nitroHeld: input.nitro && player.nitro < 12,
      drifting: player.drifting,
    });
    if (frame % 2 === 0) hud.drawMinimap(player, rivalsActive ? rivals : []);

    // speed lines
    const kmh = player.kmh;
    const intensity = THREE.MathUtils.clamp((kmh - 165) / 240, 0, 1) * 0.65 + (player.boosting ? 0.45 : 0);
    if (settings.quality !== 'low') fx.drawSpeedLines(intensity, player.boosting);

    audio.update({
      speed: player.speed, throttle: input.throttle,
      drifting: player.drifting && player.speed > 20, boosting: player.boosting,
    });

    hintTimer += dt;
    if (hintTimer > 7) hud.fadeHint();

    // bloom breathes with speed / boost, but the seat cam sits in a dark cabin
    // where any bright lamp blows out — drop the base so highlights stay contained
    const bloomBase = cockpitOn ? 0.46 : 0.72;
    bloom.strength += ((bloomBase + (player.boosting ? 0.42 : 0) + Math.min(0.25, player.speed / 500)) - bloom.strength) * Math.min(1, dt * 3);

    updateGhost();
    updateCamera(dt);
    updateMirror(dt);
    updateCockpitCluster();

    if (state === 'finished' && finishTimer > 1.35 && hud.el.results.classList.contains('hidden')) {
      const rows = st.map(r => ({
        name: r === player ? 'YOU' : r.name,
        tag: r === player ? 'PLAYER · 01' : r.tag,
        finished: r.finished,
        time: r.finishTime ?? 0,
        dist: r.dist,
        bestLap: r === player ? bestLap : (isFinite(r.bestLap) ? r.bestLap : null),
      }));
      hud.showResults({
        rows, playerRow: st.indexOf(player), total: raceMs, best: bestLap,
        top: player.topSpeed, position: Math.max(1, finishPosition || st.indexOf(player) + 1),
        totalLaps: TOTAL_LAPS, mode: settings.mode,
        drift: player.driftTotal, coins: coinsGain, previous: prevRun,
      });
    }
  } else if (state === 'paused') {
    // keep the frame alive, no simulation
    fx.drawSpeedLines(0, false);
    audio.update({ speed: 0, throttle: 0, drifting: false, boosting: false });
  } else {
    fx.drawSpeedLines(0, false);
    audio.update({ speed: 0, throttle: 0, drifting: false, boosting: false });
    updateCamera(dt);
  }

  fx.update(dt);
  if (track.sky && track.sky.uniforms) track.sky.uniforms.uTime.value = elapsed;
  composer.render();
}

/* ------------------------------ resize ------------------------------ */
function onResize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  applyQuality();
  fx.resize();
}
addEventListener('resize', onResize);

/* ------------------------------ boot ------------------------------ */
applyQuality();
updateMenuUI();
document.getElementById('soundToggle').textContent = settings.muted ? 'SOUND OFF' : 'SOUND ON';
audio.muted = settings.muted;
audio.masterVolume = settings.volume;
audio.musicVolume = settings.music;
syncSettingsUI();

createCars().then(() => {
  const loading = document.getElementById('loading');
  loading.classList.add('done');
  setTimeout(() => loading.remove(), 700);
  animate();
  if (!settings.tut) {
    setTimeout(() => { if (state === 'menu') showTut(); }, 1200);
  }
}).catch((err) => {
  console.error(err);
  const t = document.querySelector('.load-text');
  if (t) t.textContent = '模型加载失败 / MODEL LOAD ERROR: ' + err.message;
});

/* ------------------------------ debug ------------------------------ */
window.__NEON = {
  get state() { return state; },
  get player() { return player; },
  get rivals() { return rivals; },
  get raceMs() { return raceMs; },
  get lap() { return currentLap; },
  get bestLap() { return bestLap; },
  get trackLength() { return track.length; },
  get track() { return track; },
  get camera() { return camera; },
  get bloom() { return bloom; },
  get ghostData() { return ghostData; },
  get ghostVisible() { return ghostCar ? ghostCar.group.visible : false; },
  get settings() { return settings; },
  get buildMs() { return buildMs; },
  get qualityLocked() { return qualityLocked; },
  get qualityAdjusted() { return qualityAdjusted; },
  perf,
  get input() { return readInput(); },
  get keys() { return [...keys]; },
  startRace, pauseRace, resumeRace,
  addCoins,
};
