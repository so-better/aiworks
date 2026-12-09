/* Imported by relative path (not the bare specifier "three") so that
   tools/validate-tracks.mjs can run in plain Node without a loader hook.
   In the browser both paths resolve to the same module instance. */
import * as THREE from '../vendor/three.module.js';

/* ============================================================
   NEON CITY CIRCUIT — procedural track, scenery, lighting
   ============================================================ */

export const HALF_WIDTH = 11;

export const TRACK_LAYOUTS = [
  {
    id: 'neon',
    name: '霓虹城',
    en: 'NEON CITY',
    startS: 0,
    accent: '#25e6ff', fill: 0xff3c96, fillI: 0.32,
      road: { tint: 0xffffff, em: 0x0a0d16, rough: 0.34, metal: 0.52 },
      hemiSky: 0x8fb4ff, hemiGround: 0x1a0a26, keyColor: 0xcfe2ff,
    env: {
      fog: 0.0027, fogColor: 0x080613, buildings: 190, trees: 0, rocks: 0,
      ground: 0x080b14, groundEm: 0x0a1830, hemi: 0.6, key: 1.3,
      sky: { top: 0x05030f, mid: 0x1b1140, horizon: 0x532a72, glow: 0x2a7bd4, low: 0x05030c, belt: 0.55, cloud: 0x241a3a, cloudI: 0.55 },
      stars: 1, edge: [0x25e6ff, 0xff2e88], lampHead: 0xfff2cf, lampCone: [1.0, 0.86, 0.66], pools: 1,
    },
    points: [
      [-120, 0.0, 150], [40, 0.0, 155], [140, 1.4, 140], [195, 3.2, 80],
      [200, 5.0, 0], [170, 6.8, -60], [100, 8.0, -80], [40, 7.6, -50],
      [-10, 6.0, -90], [10, 5.2, -160], [80, 6.4, -190], [120, 8.2, -250],
      [60, 9.8, -300], [-40, 9.2, -290], [-120, 7.4, -240], [-190, 5.2, -180],
      [-215, 3.0, -100], [-205, 1.4, -30], [-300, 0.2, 25], [-315, 0.0, 150],
    ],
  },
  {
    id: 'harbor',
    name: '港区夜航',
    en: 'HARBOR RUN',
    startS: 0,
    accent: '#5affd8', fill: 0x1ea8c8, fillI: 0.4,
      road: { tint: 0xe6f2f6, em: 0x08141c, rough: 0.28, metal: 0.6 },
      hemiSky: 0x8fd8ff, hemiGround: 0x08202e, keyColor: 0xbfe4ff,
    env: {
      fog: 0.003, fogColor: 0x061018, buildings: 150, trees: 0, rocks: 0,
      ground: 0x04121e, groundEm: 0x0a2436, hemi: 0.62, key: 1.25,
      sky: { top: 0x02101c, mid: 0x0a2838, horizon: 0x145264, glow: 0x1ea8c8, low: 0x030a10, belt: 0.5, cloud: 0x0e2c3a, cloudI: 0.5 },
      stars: 1, edge: [0x5affd8, 0x2f8bff], lampHead: 0xffd9a0, lampCone: [1.0, 0.78, 0.5], pools: 1,
      water: 1, containers: 190, cranes: 5, glass: 1.05,
    },
    points: [
      [-180, 0.0, 120], [20, 0.0, 125], [170, 1.6, 108], [232, 3.4, 40],
      [226, 6.0, -50], [182, 8.2, -130], [104, 9.0, -172], [42, 8.6, -132],
      [-20, 8.0, -172], [-102, 7.2, -200], [-190, 5.4, -178], [-242, 3.4, -98],
      [-236, 1.6, -8], [-200, 0.0, 62],
    ],
  },
  {
    id: 'mountain',
    name: '盘山夜路',
    en: 'MOUNTAIN PASS',
    startS: 210,
    accent: '#bfe4ff', fill: 0x5a86c8, fillI: 0.3,
      road: { tint: 0xdfe8f0, em: 0x0a0f14, rough: 0.42, metal: 0.4 },
      hemiSky: 0x9fc4ff, hemiGround: 0x0a1620, keyColor: 0xcfe2ff,
    env: {
      fog: 0.0035, fogColor: 0x0a111c, buildings: 0, trees: 560, rocks: 190, towers: false,
      ground: 0x050a0e, groundEm: 0x08161c, hemi: 0.55, key: 1.2,
      sky: { top: 0x02050e, mid: 0x0a1626, horizon: 0x24405e, glow: 0x4a86c8, low: 0x02060a, belt: 0.25, cloud: 0x1a2432, cloudI: 0.42 },
      sun: { color: 0xe8f0ff, dir: [-0.55, 0.42, -0.72], size: 0.028, i: 1.9 },
      stars: 1, edge: [0xd8ecff, 0x7aa8ff], lampHead: 0xcfe4ff, lampCone: [0.75, 0.88, 1.0], pools: 1,
      rock: 0x3c4148, rockNear: 170, glass: 0.6,
      terrain: { base: 4, amp: 46, high: 0x39434f },
    },
    points: [
      [-80, 0, 200], [40, 3, 210], [120, 8, 180], [130, 13, 120],
      [75, 17, 85], [-5, 19, 70], [-70, 21, 45], [-125, 23, 0],
      [-100, 25, -55], [-35, 25, -85], [35, 24, -90], [110, 21, -125],
      [120, 17, -190], [50, 14, -225], [-40, 10, -215], [-115, 7, -170],
      [-165, 4, -100], [-150, 1, -15], [-140, 0, 90],
    ],
  },
  {
    id: 'highway',
    name: '湾岸高速',
    en: 'BAY HIGHWAY',
    startS: 120,
    accent: '#ffb85a', fill: 0xff9a5a, fillI: 0.3,
      road: { tint: 0xe8eef2, em: 0x0a0d16, rough: 0.36, metal: 0.5 },
      hemiSky: 0xffd8b0, hemiGround: 0x1a1226, keyColor: 0xffe8d0,
    env: {
      fog: 0.0022, fogColor: 0x0a0a14, buildings: 260, trees: 40, rocks: 0,
      ground: 0x070912, groundEm: 0x0a1830, hemi: 0.55, key: 1.35,
      sky: { top: 0x03060f, mid: 0x141a30, horizon: 0x3a2a3e, glow: 0xff8a4a, low: 0x03040a, belt: 0.8, cloud: 0x2a1a22, cloudI: 0.6 },
      stars: 1, edge: [0xfff0c8, 0xffb85a], lampHead: 0xfff6e6, lampCone: [1.0, 0.94, 0.82], pools: 1,
      signs: 5, glass: 1.0,
    },
    points: [
      [-250, 0, 180], [50, 0, 185], [300, 1.4, 170], [420, 2.4, 90],
      [430, 3.2, -120], [350, 4, -230], [150, 3, -260], [-100, 2, -250],
      [-320, 0, -210], [-420, 0, -60], [-400, 0, 90],
    ],
  },
  {
    id: 'fog',
    name: '雾隐山道',
    en: 'FOGGY RIDGE',
    startS: 150,
    accent: '#cfd8dd', fill: 0xd6dde1, fillI: 0.45,
      road: { tint: 0xd8dcde, em: 0x000000, rough: 0.78, metal: 0.12 },
      hemiSky: 0xdfe6ea, hemiGround: 0x3a4038, keyColor: 0xe8eef0,
    env: {
      fog: 0.0135, fogColor: 0x9eabb4, buildings: 0, trees: 620, rocks: 120, towers: false,
      ground: 0x252b28, groundEm: 0x000000, hemi: 0.95, key: 0.5,
      sky: { top: 0x6f7c88, mid: 0x8996a1, horizon: 0xa8b2b8, glow: 0xc2cacf, low: 0x77828a, belt: 1.1, cloud: 0xc6d0d6, cloudI: 0.8 },
      stars: 0, edge: [0x9aa4ab, 0x9aa4ab], lampHead: 0x30363c, lampCone: null, pools: 0,
      rock: 0x4a4f50, glass: 0.35,
      terrain: { base: 3, amp: 32, high: 0x404a44 },
    },
    points: [
      [-163, 0, 122], [0, 0, 143], [143, 2, 122], [235, 5, 41],
      [224, 8, -61], [143, 10, -132], [41, 8, -154], [-61, 6, -122],
      [-143, 4, -61], [-204, 2, 20], [-194, 0, 91],
    ],
  },
  {
    id: 'canyon',
    name: '赤沙峡谷',
    en: 'RED CANYON',
    startS: 90,
    accent: '#ffb020', fill: 0xff7a2a, fillI: 0.28,
      road: { tint: 0xf0dcc8, em: 0x2a1206, rough: 0.62, metal: 0.2 },
      hemiSky: 0xffb080, hemiGround: 0x3a1206, keyColor: 0xffd0a0,
    env: {
      fog: 0.0026, fogColor: 0x1c0b09, buildings: 0, trees: 0, rocks: 320, towers: false,
      ground: 0x1e0c08, groundEm: 0x3a1206, hemi: 0.42, key: 0.9,
      sky: { top: 0x150818, mid: 0x4a141d, horizon: 0xe8662e, glow: 0xe03a10, low: 0x150806, belt: 0.95, cloud: 0x7a2a20, cloudI: 0.6 },
      sun: { color: 0xffc070, dir: [0.62, 0.12, -0.78], size: 0.05, i: 1.8 },
      stars: 0, edge: [0xffb020, 0xff5a18], lampHead: 0xffc890, lampCone: [1.0, 0.72, 0.45], pools: 1,
      rock: 0x5a2a18, mesas: 54, glass: 0.55,
      terrain: { base: 1, amp: 30, high: 0x5e2c1a },
    },
    points: [
      [-160, 0, 120], [0, 0, 140], [140, 2, 120], [230, 5, 40],
      [220, 8, -60], [140, 10, -130], [40, 8, -150], [-60, 6, -120],
      [-140, 4, -60], [-200, 2, 20], [-190, 0, 90],
    ],
  },
];

const UP = new THREE.Vector3(0, 1, 0);

/* ---------------------------- helpers ---------------------------- */

function canvasTex(w, h, draw, { srgb = true, repeat = null } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

function texFromCanvas(c, { srgb = false, repeat = null } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

/* grayscale height canvas -> tangent-space normal map (wraps seamlessly) */
function heightToNormal(canvas, strength = 1.6, repeat = null, maxSize = 256) {
  // large height maps are downsampled first: normal detail below ~256px is
  // lost in the mip chain anyway, and this keeps track build under ~150 ms
  let srcCanvas = canvas;
  if (canvas.width > maxSize) {
    const d = document.createElement('canvas');
    d.width = d.height = maxSize;
    d.getContext('2d').drawImage(canvas, 0, 0, maxSize, maxSize);
    srcCanvas = d;
  }
  const w = srcCanvas.width, h = srcCanvas.height;
  const src = srcCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const octx = out.getContext('2d');
  const img = octx.createImageData(w, h);
  const H = (x, y) => {
    const xi = ((x % w) + w) % w, yi = ((y % h) + h) % h;
    return src[(yi * w + xi) * 4] / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      let nx = -dx, ny = -dy, nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const i = (y * w + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return texFromCanvas(out, { repeat });
}

/* asphalt: colour + normal + roughness (dry grit, polished tyre bands, damp patches) */
export function asphaltSet(repeat = [1, 1], wet = true) {
  const W = 512, H = 512;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    return c;
  };
  const cc = mk(), rc = mk(), hc = mk();
  const g = cc.getContext('2d'), r = rc.getContext('2d'), hh = hc.getContext('2d');

  g.fillStyle = '#343a4a';
  g.fillRect(0, 0, W, H);
  r.fillStyle = 'rgb(235,235,235)';          // dry asphalt = rough
  r.fillRect(0, 0, W, H);
  hh.fillStyle = 'rgb(128,128,128)';
  hh.fillRect(0, 0, W, H);

  // aggregate grit
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * W, y = Math.random() * H;
    const v = 18 + Math.random() * 46;
    const sz = Math.random() < 0.88 ? 1 : 2;
    g.fillStyle = `rgba(${v},${v + 4},${v + 10},${0.25 + Math.random() * 0.5})`;
    g.fillRect(x, y, sz, sz);
    const hv = 128 + (Math.random() * 2 - 1) * 10;
    hh.fillStyle = `rgb(${hv | 0},${hv | 0},${hv | 0})`;
    hh.fillRect(x, y, sz, sz);
  }

  // polished tyre bands (smoother -> more specular)
  for (const [bx, bw] of [[0.24, 0.14], [0.62, 0.14]]) {
    g.globalAlpha = 0.16;
    g.fillStyle = '#0c0f15';
    g.fillRect(W * bx, 0, W * bw, H);
    g.globalAlpha = 1;

    r.globalAlpha = 0.55;
    r.fillStyle = 'rgb(150,150,150)';
    r.fillRect(W * bx, 0, W * bw, H);
    r.globalAlpha = 1;

    hh.globalAlpha = 0.28;
    hh.fillStyle = 'rgb(120,120,120)';
    hh.fillRect(W * bx, 0, W * bw, H);
    hh.globalAlpha = 1;
  }

  // damp patches: dark + mirror-like (only on wet circuits)
  const dampCount = wet ? 26 : 8;
  for (let i = 0; i < dampCount; i++) {
    const x = Math.random() * W, y = Math.random() * H;
    const rad = 8 + Math.random() * 34;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, `rgba(10,14,22,${0.25 + Math.random() * 0.3})`);
    grd.addColorStop(1, 'rgba(10,14,22,0)');
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    const grd2 = r.createRadialGradient(x, y, 0, x, y, rad);
    const dk = wet ? 105 : 150;
    grd2.addColorStop(0, `rgba(${dk},${dk},${dk},${wet ? 0.7 : 0.35})`);
    grd2.addColorStop(1, `rgba(${dk},${dk},${dk},0)`);
    r.fillStyle = grd2;
    r.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // hairline cracks
  r.globalAlpha = 0.5;
  for (let i = 0; i < 14; i++) {
    g.strokeStyle = 'rgba(8,10,14,.6)';
    g.lineWidth = 1;
    hh.strokeStyle = 'rgb(70,70,70)';
    hh.lineWidth = 1.4;
    let x = Math.random() * W, y = Math.random() * H;
    g.beginPath(); g.moveTo(x, y);
    hh.beginPath(); hh.moveTo(x, y);
    for (let k = 0; k < 7; k++) {
      x += (Math.random() - 0.5) * 26; y += (Math.random() - 0.5) * 26;
      g.lineTo(x, y); hh.lineTo(x, y);
    }
    g.stroke(); hh.stroke();
  }
  r.globalAlpha = 1;

  return {
    map: texFromCanvas(cc, { srgb: true, repeat }),
    normal: heightToNormal(hc, wet ? 0.55 : 0.85, repeat),
    rough: texFromCanvas(rc, { repeat }),
  };
}

export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  return canvasTex(128, 128, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    grd.addColorStop(0, inner);
    grd.addColorStop(0.45, inner.replace(/[\d.]+\)$/, '0.45)'));
    grd.addColorStop(1, outer);
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  }, { srgb: false });
}

function windowSet() {
  const W = 128, H = 256;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    return c;
  };
  const cc = mk(), rc = mk();
  const g = cc.getContext('2d'), r = rc.getContext('2d');

  g.fillStyle = '#070b14';
  g.fillRect(0, 0, W, H);
  r.fillStyle = 'rgb(210,210,210)';        // concrete = rough
  r.fillRect(0, 0, W, H);

  const cols = 16, rows = 40;
  const cw = W / cols, ch = H / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (Math.random() < 0.62) continue;
      const warm = Math.random() < 0.28;
      const wx = x * cw + cw * 0.22, wy = y * ch + ch * 0.24;
      const ww = cw * 0.56, wh = ch * 0.46;
      g.fillStyle = warm
        ? `rgba(255,196,120,${0.25 + Math.random() * 0.6})`
        : `rgba(120,215,255,${0.2 + Math.random() * 0.55})`;
      g.fillRect(wx, wy, ww, wh);
      r.fillStyle = 'rgb(42,42,42)';         // glass = smooth
      r.fillRect(wx, wy, ww, wh);
    }
  }

  // structural mullions: dark in colour, brighter (more matte) in roughness
  g.strokeStyle = 'rgba(0,0,0,.55)';
  g.lineWidth = 2;
  r.strokeStyle = 'rgba(255,255,255,.4)';
  r.lineWidth = 2;
  for (let x = 1; x < cols; x++) {
    g.beginPath(); g.moveTo(x * cw, 0); g.lineTo(x * cw, H); g.stroke();
    r.beginPath(); r.moveTo(x * cw, 0); r.lineTo(x * cw, H); r.stroke();
  }
  for (let y = 1; y < rows; y++) {
    g.beginPath(); g.moveTo(0, y * ch); g.lineTo(W, y * ch); g.stroke();
    r.beginPath(); r.moveTo(0, y * ch); r.lineTo(W, y * ch); r.stroke();
  }

  return { map: texFromCanvas(cc, { srgb: true }), rough: texFromCanvas(rc) };
}

function groundSet(repeat = [110, 110]) {
  const W = 512, H = 512;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    return c;
  };
  const cc = mk(), rc = mk(), hc = mk();
  const g = cc.getContext('2d'), r = rc.getContext('2d'), hh = hc.getContext('2d');

  g.fillStyle = '#0b0e13';
  g.fillRect(0, 0, W, H);
  r.fillStyle = 'rgb(238,238,238)';
  r.fillRect(0, 0, W, H);
  hh.fillStyle = 'rgb(128,128,128)';
  hh.fillRect(0, 0, W, H);

  // large tonal patches (dirt, worn tarmac, gravel beds)
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * W, y = Math.random() * H;
    const rad = 12 + Math.random() * 90;
    const v = 14 + Math.random() * 26;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, `rgba(${v},${v + 2},${v + 6},${0.10 + Math.random() * 0.22})`);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    const hg = hh.createRadialGradient(x, y, 0, x, y, rad);
    const hv = 128 + (Math.random() * 2 - 1) * 34;
    hg.addColorStop(0, `rgba(${hv | 0},${hv | 0},${hv | 0},.5)`);
    hg.addColorStop(1, 'rgba(128,128,128,0)');
    hh.fillStyle = hg;
    hh.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    const rg = r.createRadialGradient(x, y, 0, x, y, rad);
    rg.addColorStop(0, `rgba(${(170 + Math.random() * 60) | 0},200,200,.35)`);
    rg.addColorStop(1, 'rgba(200,200,200,0)');
    r.fillStyle = rg;
    r.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  // grain
  for (let i = 0; i < 22000; i++) {
    const x = Math.random() * W, y = Math.random() * H;
    const v = 16 + Math.random() * 44;
    const sz = Math.random() < 0.9 ? 1 : 2;
    g.fillStyle = `rgba(${v},${v + 2},${v + 5},${0.18 + Math.random() * 0.4})`;
    g.fillRect(x, y, sz, sz);
    const hv = 128 + (Math.random() * 2 - 1) * 40;
    hh.fillStyle = `rgb(${hv | 0},${hv | 0},${hv | 0})`;
    hh.fillRect(x, y, sz, sz);
  }

  // wear streaks
  g.globalAlpha = 0.08;
  for (let i = 0; i < 22; i++) {
    g.fillStyle = '#05070a';
    g.fillRect(Math.random() * W, 0, 2 + Math.random() * 8, H);
  }
  g.globalAlpha = 1;

  return {
    map: texFromCanvas(cc, { srgb: true, repeat }),
    normal: heightToNormal(hc, 0.5, repeat),
    rough: texFromCanvas(rc, { repeat }),
  };
}

function checkerTexture() {
  return canvasTex(256, 64, (g, w, h) => {
    const cols = 16, rows = 4, cw = w / cols, ch = h / rows;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        g.fillStyle = (x + y) % 2 ? '#0b0d14' : '#f2f7ff';
        g.fillRect(x * cw, y * ch, cw, ch);
      }
    }
  });
}

function bannerTexture(title, sub, accent) {
  return canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#06080f'; g.fillRect(0, 0, w, h);
    g.strokeStyle = accent; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = accent;
    g.fillRect(28, h - 58, 90, 10);
    g.font = '800 108px ui-monospace, SFMono-Regular, Menlo, monospace';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.fillText(title, 46, h / 2 - 4);
    g.font = '600 30px ui-monospace, monospace';
    g.fillStyle = accent;
    g.fillText(sub, 52, h - 30);
    // corner marks
    g.fillStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 10; i++) g.fillRect(w - 40 - i * 16, 24, 8, 4);
  });
}

/* ---------------------------- track core ---------------------------- */

export function createTrack(scene, layoutId = 'neon') {
  const shaftMeshes = [];
  const bannerMats = []; // emissive gantry boards, dimmed for the seat cam
  const layout = TRACK_LAYOUTS.find(l => l.id === layoutId) || TRACK_LAYOUTS[0];
  const env = layout.env;
  const startS = layout.startS || 0;
  const curve = new THREE.CatmullRomCurve3(
    layout.points.map(p => new THREE.Vector3(p[0], p[1], p[2])),
    true, 'centripetal', 0.5
  );

  const N = 1500;
  const samples = [];
  let length = 0;
  const tmpP = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const u = i / N;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u).normalize();
    const right = new THREE.Vector3().crossVectors(t, UP).normalize();
    if (i > 0) length += p.distanceTo(samples[i - 1].pos);
    samples.push({
      pos: p.clone(), tan: t, right,
      s: 0, curv: 0,
    });
  }
  // exact length + s
  length = 0;
  for (let i = 0; i < N; i++) {
    const nx = samples[(i + 1) % N];
    const d = nx.pos.distanceTo(samples[i].pos);
    samples[i].s = length;
    length += d;
  }
  for (let i = 0; i < N; i++) {
    const a = samples[i], b = samples[(i + 1) % N];
    const cross = new THREE.Vector3().crossVectors(a.tan, b.tan);
    const dTheta = Math.acos(THREE.MathUtils.clamp(a.tan.dot(b.tan), -1, 1));
    const ds = Math.max(0.001, b.pos.distanceTo(a.pos));
    a.curv = (dTheta / ds) * Math.sign(cross.y || 1);
  }

  const seg = length / N;

  /* ------------------------- terrain ------------------------- */
  const terrainCfg = env.terrain || null;
  const hash2 = (x, z) => {
    const h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
    return h - Math.floor(h);
  };
  const vnoise = (x, z) => {
    const xi = Math.floor(x), zi = Math.floor(z);
    const xf = x - xi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
    const a = hash2(xi, zi), b = hash2(xi + 1, zi);
    const c2 = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + c2 * (1 - u) * v + d * u * v;
  };
  const fbm = (x, z) =>
    vnoise(x, z) * 0.5 + vnoise(x * 2.1, z * 2.1) * 0.3 + vnoise(x * 4.3, z * 4.3) * 0.2;

  // uniform spatial hash of road samples: O(1) nearest lookup instead of O(N).
  // (terrain generation samples ~44k vertices, so this is the difference
  //  between a ~1.2 s freeze and a few milliseconds)
  const CELL = 48;
  const cellKey = (gx, gz) => gx * 100003 + gz;
  const cellMap = new Map();
  for (let i = 0; i < N; i += 2) {
    const p = samples[i].pos;
    const k = cellKey(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
    const arr = cellMap.get(k);
    if (arr) arr.push(i); else cellMap.set(k, [i]);
  }

  const nearestRoad = (x, z) => {
    const gx = Math.floor(x / CELL), gz = Math.floor(z / CELL);
    let best = Infinity, bi = -1;
    for (let r = 0; r <= 4; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (r > 0 && Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const arr = cellMap.get(cellKey(gx + dx, gz + dz));
          if (!arr) continue;
          for (let k = 0; k < arr.length; k++) {
            const p = samples[arr[k]].pos;
            const ddx = p.x - x, ddz = p.z - z;
            const d = ddx * ddx + ddz * ddz;
            if (d < best) { best = d; bi = arr[k]; }
          }
        }
      }
      // stop as soon as the found distance is inside the ring we just scanned
      if (bi >= 0 && best <= (r * CELL) * (r * CELL)) break;
    }
    if (bi < 0) {
      for (let i = 0; i < N; i += 8) {
        const p = samples[i].pos;
        const ddx = p.x - x, ddz = p.z - z;
        const d = ddx * ddx + ddz * ddz;
        if (d < best) { best = d; bi = i; }
      }
    }
    return { d: Math.sqrt(best), y: samples[bi].pos.y };
  };

  // Ground height: flat for city circuits, rolling ridges for the mountain pass,
  // fog ridge and canyon — blended into the road corridor so the tarmac always
  // sits on the terrain instead of floating above it.
  const groundAt = (x, z) => {
    if (!terrainCfg) return -0.4;
    const nr = nearestRoad(x, z);
    const h = terrainCfg.base + (fbm(x * 0.0045, z * 0.0045) - 0.42) * terrainCfg.amp;
    const t = THREE.MathUtils.smoothstep(nr.d, 22, 110);
    return nr.y * (1 - t) + h * t - 0.35;
  };

  const sampleAt = (s) => {
    let u = ((s % length) + length) % length;
    const fi = u / seg;
    const i0 = Math.floor(fi) % N;
    const i1 = (i0 + 1) % N;
    const f = fi - Math.floor(fi);
    const a = samples[i0], b = samples[i1];
    const pos = new THREE.Vector3().lerpVectors(a.pos, b.pos, f);
    const tan = new THREE.Vector3().lerpVectors(a.tan, b.tan, f).normalize();
    const right = new THREE.Vector3().lerpVectors(a.right, b.right, f).normalize();
    return { pos, tan, right, curv: a.curv, index: i0 };
  };

  const project = (p, hint = 0) => {
    let best = -1, bestD = Infinity;
    const span = 46;
    for (let k = -span; k <= span; k++) {
      const i = ((hint + k) % N + N) % N;
      const d = samples[i].pos.distanceToSquared(p);
      if (d < bestD) { bestD = d; best = i; }
    }
    const sm = samples[best];
    const dx = p.x - sm.pos.x, dz = p.z - sm.pos.z;
    const lateral = dx * sm.right.x + dz * sm.right.z;
    const forward = dx * sm.tan.x + dz * sm.tan.z;
    return {
      index: best,
      s: (sm.s + forward + length) % length,
      lateral,
      y: sm.pos.y,
      tan: sm.tan,
      right: sm.right,
      curv: sm.curv,
    };
  };

  /* ------------------------- road geometry ------------------------- */

  const ROAD_Y = 0.02;

  function strip(latA, latB, yOff, material, { colorFn = null, uvScale = 12, repeatAcross = 1 } = {}) {
    const count = N + 1;
    const positions = new Float32Array(count * 2 * 3);
    const uvs = new Float32Array(count * 2 * 2);
    const colors = colorFn ? new Float32Array(count * 2 * 3) : null;
    const c = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const sm = samples[i % N];
      const s = i < N ? sm.s : length;
      for (let side = 0; side < 2; side++) {
        const lat = side === 0 ? latA : latB;
        const idx = (i * 2 + side) * 3;
        positions[idx] = sm.pos.x + sm.right.x * lat;
        positions[idx + 1] = sm.pos.y + yOff;
        positions[idx + 2] = sm.pos.z + sm.right.z * lat;
        const uvIdx = (i * 2 + side) * 2;
        uvs[uvIdx] = side === 0 ? 0 : repeatAcross;
        uvs[uvIdx + 1] = s / uvScale;
        if (colors) {
          colorFn(c, i, lat, sm);
          const ci = (i * 2 + side) * 3;
          colors[ci] = c.r; colors[ci + 1] = c.g; colors[ci + 2] = c.b;
        }
      }
    }
    const indices = [];
    for (let i = 0; i < N; i++) {
      const a = i * 2, b = i * 2 + 1, c2 = (i + 1) * 2, d = (i + 1) * 2 + 1;
      indices.push(a, b, c2, b, d, c2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    if (colors) g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    return mesh;
  }

  // asphalt — PBR: albedo + normal + roughness (damp patches read as mirror-smooth)
  const R = env.road || {};
  const asphalt = asphaltSet([1, 1], (R.metal ?? 0.52) > 0.45);
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphalt.map,
    normalMap: asphalt.normal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: asphalt.rough,
    // dim the albedo a touch: at eye height the unshadowed run of road under
    // the key light was reading as a flat cyan slab all the way to the horizon
    color: new THREE.Color(R.tint ?? 0xffffff).multiplyScalar(0.62),
    roughness: (R.rough ?? 0.34) + 0.02,
    // Keep the asphalt non-metallic: a metallic wet road reflects the whole
    // environment (F0 ≈ 0.5) and, at the cockpit cam's 1 m eye height, turns
    // the lower half of the screen into a flat cyan slab. Dielectric wet
    // asphalt keeps a faint mirror sheen from the neon lights only.
    metalness: 0.05,
    emissive: R.em ?? 0x0a0d16, emissiveIntensity: 0.45, envMapIntensity: 0.9,
  });
  scene.add(strip(-HALF_WIDTH, HALF_WIDTH, ROAD_Y, roadMat, { uvScale: 9, repeatAcross: 2.4 }));

  // red / white curbs
  const curbMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.05 });
  const curbColor = (c, i, lat, sm) => {
    const band = Math.floor(sm.s / 3.2) % 2;
    if (band === 0) c.setHex(0xb9c4d6); else c.setHex(0xd8243f);
  };
  scene.add(strip(HALF_WIDTH, HALF_WIDTH + 1.5, ROAD_Y + 0.03, curbMat, { colorFn: curbColor, uvScale: 9 }));
  scene.add(strip(-HALF_WIDTH - 1.5, -HALF_WIDTH, ROAD_Y + 0.03, curbMat, { colorFn: curbColor, uvScale: 9 }));

  // glowing edge lines
  const edgeCyan = new THREE.MeshBasicMaterial({ color: env.edge ? env.edge[0] : 0x25e6ff, toneMapped: false });
  const edgeMagenta = new THREE.MeshBasicMaterial({ color: env.edge ? env.edge[1] : 0xff2e88, toneMapped: false });
  scene.add(strip(HALF_WIDTH + 0.06, HALF_WIDTH + 0.34, ROAD_Y + 0.06, edgeCyan));
  scene.add(strip(-HALF_WIDTH - 0.34, -HALF_WIDTH - 0.06, ROAD_Y + 0.06, edgeMagenta));

  // lane dashes
  {
    const pos = [], idx = [];
    let v = 0;
    for (let s = 0; s < length - 12; s += 9) {
      const a = sampleAt(s), b = sampleAt(s + 3.6);
      const w = 0.16;
      const pts = [
        [a.pos.x - a.right.x * w, a.pos.x + a.right.x * w, a.pos.z - a.right.z * w, a.pos.z + a.right.z * w, a.pos.y],
        [b.pos.x - b.right.x * w, b.pos.x + b.right.x * w, b.pos.z - b.right.z * w, b.pos.z + b.right.z * w, b.pos.y],
      ];
      for (const p of pts) {
        pos.push(p[0], p[4] + ROAD_Y + 0.035, p[2]);
        pos.push(p[1], p[4] + ROAD_Y + 0.035, p[3]);
      }
      idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
      v += 4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({
      color: 0xcfe6ff, transparent: true, opacity: 0.32, toneMapped: false,
      depthWrite: false, side: THREE.DoubleSide,
    })));
  }

  // wet patches — mirror-like puddles that reflect the neon sky
  {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.5, 'rgba(255,255,255,.8)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.save();
    g.translate(size / 2, size / 2);
    g.scale(1, 0.62);
    g.translate(-size / 2, -size / 2);
    g.fillStyle = grd;
    g.beginPath();
    g.arc(size / 2, size / 2, size * 0.48, 0, Math.PI * 2);
    g.fill();
    g.restore();
    const alpha = new THREE.CanvasTexture(c);
    alpha.colorSpace = THREE.NoColorSpace;

    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x1d3f5c, metalness: 1, roughness: 0.16,
      transparent: true, opacity: 0.42, alphaMap: alpha, depthWrite: false,
      envMapIntensity: 1.15,
    });
    const COUNT = 48;
    const mesh = new THREE.InstancedMesh(geo, mat, COUNT);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    for (let i = 0; i < COUNT; i++) {
      const s = Math.random() * length;
      const sm = sampleAt(s);
      const lat = (Math.random() * 2 - 1) * (HALF_WIDTH - 3);
      q.setFromAxisAngle(UP, Math.random() * Math.PI * 2);
      const w = 2.6 + Math.random() * 6;
      const l = 2.0 + Math.random() * 5;
      sc.set(w, 1, l);
      m.compose(
        new THREE.Vector3(sm.pos.x + sm.right.x * lat, sm.pos.y + ROAD_Y + 0.045, sm.pos.z + sm.right.z * lat),
        q, sc
      );
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }

  // start / finish checker
  {
    const g = new THREE.PlaneGeometry(HALF_WIDTH * 2, 3.2, 16, 4);
    const tex = checkerTexture();
    const m = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent: true, opacity: 0.92 });
    const st = sampleAt(startS + 2.4);
    const mesh = new THREE.Mesh(g, m);
    const holder = new THREE.Group();
    holder.position.copy(st.pos);
    holder.position.y += ROAD_Y + 0.04;
    holder.rotation.y = Math.atan2(st.tan.x, st.tan.z);
    mesh.rotation.x = -Math.PI / 2;
    holder.add(mesh);
    scene.add(holder);
  }

  /* ------------------------- guard rails ------------------------- */
  {
    const railMat = new THREE.MeshStandardMaterial({ color: 0x2b364c, roughness: 0.45, metalness: 0.85 });
    const capMat = new THREE.MeshBasicMaterial({ color: 0x8bd8ff, toneMapped: false });
    for (const side of [1, -1]) {
      const lat = side * (HALF_WIDTH + 2.0);
      const count = N + 1;
      const positions = new Float32Array(count * 2 * 3);
      for (let i = 0; i < count; i++) {
        const sm = samples[i % N];
        const idx = i * 6;
        positions[idx] = sm.pos.x + sm.right.x * lat;
        positions[idx + 1] = sm.pos.y + 0.35;
        positions[idx + 2] = sm.pos.z + sm.right.z * lat;
        positions[idx + 3] = sm.pos.x + sm.right.x * lat;
        positions[idx + 4] = sm.pos.y + 1.05;
        positions[idx + 5] = sm.pos.z + sm.right.z * lat;
      }
      const idx = [];
      for (let i = 0; i < N; i++) {
        const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
        if (side > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, railMat);
      mesh.receiveShadow = true;
      scene.add(mesh);

      // neon cap along the top of the rail
      const capPositions = new Float32Array(count * 2 * 3);
      for (let i = 0; i < count; i++) {
        const sm = samples[i % N];
        const idx2 = i * 6;
        capPositions[idx2] = sm.pos.x + sm.right.x * (lat - 0.05);
        capPositions[idx2 + 1] = sm.pos.y + 1.06;
        capPositions[idx2 + 2] = sm.pos.z + sm.right.z * (lat - 0.05);
        capPositions[idx2 + 3] = sm.pos.x + sm.right.x * (lat + 0.05);
        capPositions[idx2 + 4] = sm.pos.y + 1.06;
        capPositions[idx2 + 5] = sm.pos.z + sm.right.z * (lat + 0.05);
      }
      const cg = new THREE.BufferGeometry();
      cg.setAttribute('position', new THREE.BufferAttribute(capPositions, 3));
      const cidx = [];
      for (let i = 0; i < N; i++) {
        const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
        cidx.push(a, b, c, b, d, c);
      }
      cg.setIndex(cidx);
      scene.add(new THREE.Mesh(cg, capMat));
    }
  }

  // embankment skirts (hide the gap between elevated road and the ground plane)
  {
    const mat = new THREE.MeshStandardMaterial({
      color: env.skirt ?? 0x10151f, roughness: 0.96, metalness: 0.04, side: THREE.DoubleSide,
    });
    for (const side of [1, -1]) {
      const lat = side * (HALF_WIDTH + 1.5);
      const count = N + 1;
      const positions = new Float32Array(count * 2 * 3);
      for (let i = 0; i < count; i++) {
        const sm = samples[i % N];
        const idx = i * 6;
        positions[idx] = sm.pos.x + sm.right.x * lat;
        positions[idx + 1] = sm.pos.y + 0.02;
        positions[idx + 2] = sm.pos.z + sm.right.z * lat;
        positions[idx + 3] = sm.pos.x + sm.right.x * lat;
        positions[idx + 4] = sm.pos.y - 2.2;
        positions[idx + 5] = sm.pos.z + sm.right.z * lat;
      }
      const idx = [];
      for (let i = 0; i < N; i++) {
        const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
        idx.push(a, b, c, b, d, c);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      scene.add(new THREE.Mesh(g, mat));
    }
  }

  // guard posts (instanced)
  {
    const count = Math.floor(length / 11) * 2;
    const geo = new THREE.BoxGeometry(0.12, 1.1, 0.12);
    const mat = new THREE.MeshStandardMaterial({ color: 0x39445c, roughness: 0.5, metalness: 0.8 });
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    const m = new THREE.Matrix4();
    let n = 0;
    for (let s = 0; s < length && n < count; s += 11) {
      const sm = sampleAt(s);
      for (const side of [1, -1]) {
        m.makeTranslation(
          sm.pos.x + sm.right.x * side * (HALF_WIDTH + 2.3),
          sm.pos.y + 0.55,
          sm.pos.z + sm.right.z * side * (HALF_WIDTH + 2.3)
        );
        mesh.setMatrixAt(n++, m);
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  }

  /* ------------------------- road lights ------------------------- */
  {
    const postCount = Math.floor(length / 52);
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 8.4, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a3040, roughness: 0.6, metalness: 0.7 });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, postCount);
    const headGeo = new THREE.BoxGeometry(0.5, 0.16, 1.7);
    const headMat = new THREE.MeshBasicMaterial({ color: env.lampHead ?? 0xfff2cf, toneMapped: false });
    bannerMats.push(headMat); // lamp housings: dimmed when driving from the cabin
    const heads = new THREE.InstancedMesh(headGeo, headMat, postCount);
    const armGeo = new THREE.BoxGeometry(0.12, 0.12, 1.4);
    const arms = new THREE.InstancedMesh(armGeo, poleMat, postCount);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1);
    const pools = [];
    let n = 0;
    for (let s = 24; s < length && n < postCount; s += 52) {
      const sm = sampleAt(s);
      const side = n % 2 === 0 ? 1 : -1;
      const base = sm.pos.clone().addScaledVector(sm.right, side * (HALF_WIDTH + 3.4));
      m.compose(new THREE.Vector3(base.x, sm.pos.y + 4.2, base.z), new THREE.Quaternion(), sc);
      poles.setMatrixAt(n, m);
      // arm reaches toward the road
      const armDir = sm.right.clone().multiplyScalar(-side);
      const armPos = new THREE.Vector3(base.x + armDir.x * 0.7, sm.pos.y + 8.2, base.z + armDir.z * 0.7);
      const yaw = Math.atan2(armDir.x, armDir.z);
      q.setFromEuler(new THREE.Euler(0, yaw, 0));
      m.compose(armPos, q, sc);
      arms.setMatrixAt(n, m);
      const headPos = new THREE.Vector3(base.x + armDir.x * 1.65, sm.pos.y + 8.14, base.z + armDir.z * 1.65);
      m.compose(headPos, new THREE.Quaternion(), sc);
      heads.setMatrixAt(n, m);
      pools.push(headPos.clone());
      n++;
    }
    poles.count = arms.count = heads.count = n;
    poles.instanceMatrix.needsUpdate = true;
    arms.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    scene.add(poles, arms, heads);

    // soft light pools on the tarmac
    const poolTex = glowTexture('rgba(255,226,180,.9)', 'rgba(255,190,110,0)');
    const verts = [], uvs = [], idx = [];
    let v = 0;
    for (const p of pools) {
      const size = 8.4;
      let bestD = Infinity, gy = 0;
      for (const s of samples) {
        const d = (s.pos.x - p.x) * (s.pos.x - p.x) + (s.pos.z - p.z) * (s.pos.z - p.z);
        if (d < bestD) { bestD = d; gy = s.pos.y + 0.07; }
      }
      verts.push(p.x - size, gy, p.z - size, p.x + size, gy, p.z - size,
        p.x - size, gy, p.z + size, p.x + size, gy, p.z + size);
      uvs.push(0, 0, 1, 0, 0, 1, 1, 1);
      idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
      v += 4;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    pg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    pg.setIndex(idx);
    scene.add(new THREE.Mesh(pg, new THREE.MeshBasicMaterial({
      map: poolTex, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    })));

    // volumetric light shafts under every other lamp
    const coneGeo = new THREE.ConeGeometry(5.2, 6.6, 24, 1, true);
    coneGeo.translate(0, -3.3, 0);
    const cpos = coneGeo.attributes.position;
    const ccol = [];
    for (let i = 0; i < cpos.count; i++) {
      const y = cpos.getY(i);
      const t = THREE.MathUtils.clamp((y + 6.6) / 6.6, 0, 1);
      const a = Math.pow(t, 2.4) * 0.01;
      ccol.push(...(env.lampCone || [1.0, 0.86, 0.66]), a);
    }
    coneGeo.setAttribute('color', new THREE.Float32BufferAttribute(ccol, 4));
    const coneMat = new THREE.MeshBasicMaterial({
      // FrontSide only: the shaft is visible from outside, but once the camera
      // drives through a cone the back faces are culled instead of filling the
      // screen with a translucent wall.
      vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.FrontSide, toneMapped: false,
    });
    const lampShafts = [];
    for (let i = 0; i < pools.length; i += 2) {
      if (!env.lampCone) break;
      const p = pools[i];
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(p.x, p.y - 0.25, p.z);
      cone.frustumCulled = false;
      cone.userData.lampShaft = true;
      lampShafts.push(cone);
      scene.add(cone);
    }
    shaftMeshes.push(...lampShafts);
  }

  /* ------------------- themed roadside scenery ------------------- */

  // shipping containers (harbor)
  if (env.containers > 0) {
    const palette = [0xb5502a, 0x2a6fa0, 0x3f8a4a, 0xc79a2a, 0x8a3f52, 0x40556b, 0x9c5a26, 0x2f7a86];
    const geo = new THREE.BoxGeometry(12.2, 2.6, 2.44);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.28 });
    const mesh = new THREE.InstancedMesh(geo, mat, env.containers);
    mesh.castShadow = true;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1);
    const col = new THREE.Color();
    let n = 0;
    let guard = 0;
    while (n < env.containers && guard++ < 260) {
      const sm = sampleAt(Math.random() * length);
      const side = Math.random() < 0.5 ? -1 : 1;
      const off = 26 + Math.random() * 26;
      const bx = sm.pos.x + sm.right.x * side * off;
      const bz = sm.pos.z + sm.right.z * side * off;
      const yaw = Math.atan2(sm.tan.x, sm.tan.z) + (Math.random() < 0.5 ? 0 : Math.PI / 2);
      q.setFromAxisAngle(UP, yaw);
      // a small yard: 2 x 2 slots, stacked 1..5 high
      const bays = Math.random() < 0.55 ? 2 : 1;
      for (let b = 0; b < bays && n < env.containers; b++) {
        const stack = 2 + Math.floor(Math.random() * 4);
        const bx2 = bx + Math.cos(yaw) * b * 12.6;
        const bz2 = bz - Math.sin(yaw) * b * 12.6;
        for (let r = 0; r < 2 && n < env.containers; r++) {
          const rx = Math.cos(yaw) * r * 2.7, rz = -Math.sin(yaw) * r * 2.7;
          for (let lv = 0; lv < stack && n < env.containers; lv++) {
            m.compose(new THREE.Vector3(bx2 + rx, lv * 2.62 + 1.0, bz2 + rz), q, sc);
            mesh.setMatrixAt(n, m);
            col.setHex(palette[(Math.random() * palette.length) | 0]);
            mesh.setColorAt(n, col);
            n++;
          }
        }
      }
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
  }

  // quay cranes (harbor)
  if (env.cranes > 0) {
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a2f1e, roughness: 0.6, metalness: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a2030, roughness: 0.5, metalness: 0.6 });
    for (let i = 0; i < env.cranes; i++) {
      const s = (((startS + 70 + i * 150) % length) + length) % length;
      const sm = sampleAt(s);
      const side = i % 2 ? 1 : -1;
      const base = sm.pos.clone().addScaledVector(sm.right, side * 58);
      const g = new THREE.Group();
      g.position.copy(base);
      g.rotation.y = Math.atan2(sm.tan.x, sm.tan.z);
      const H = 42;
      for (const [lx, lz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.1, H, 1.1), steel);
        leg.position.set(lx, H / 2, lz);
        g.add(leg);
      }
      const top = new THREE.Mesh(new THREE.BoxGeometry(12, 1.6, 12), dark);
      top.position.y = H;
      g.add(top);
      const boom = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 46), steel);
      boom.position.set(0, H + 2.2, 14);
      g.add(boom);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 4), dark);
      cab.position.set(0, H - 2, 0);
      g.add(cab);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff3b3b, toneMapped: false }));
      beacon.position.set(0, H + 3.4, 0);
      g.add(beacon);
      scene.add(g);
    }
  }

  // red rock buttes (canyon)
  if (env.mesas > 0) {
    const geo = new THREE.CylinderGeometry(1, 1.18, 1, 9, 1);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.98, metalness: 0.02, flatShading: true,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, env.mesas);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    const col = new THREE.Color();
    for (let i = 0; i < env.mesas; i++) {
      const sm = sampleAt(Math.random() * length);
      const side = Math.random() < 0.5 ? -1 : 1;
      const off = 110 + Math.random() * 250;
      const x = sm.pos.x + sm.right.x * side * off;
      const z = sm.pos.z + sm.right.z * side * off;
      const r = 14 + Math.random() * 34;
      const h = 22 + Math.random() * 70;
      sc.set(r, h, r);
      q.setFromAxisAngle(UP, Math.random() * Math.PI);
      m.compose(new THREE.Vector3(x, groundAt(x, z) + h / 2 - 0.6, z), q, sc);
      mesh.setMatrixAt(i, m);
      col.setHSL(0.045 + Math.random() * 0.02, 0.55, 0.2 + Math.random() * 0.14);
      mesh.setColorAt(i, col);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
  }

  // close-in rock walls (mountain pass)
  if (env.rockNear > 0) {
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: env.rock ?? 0x3c4148, roughness: 0.96, metalness: 0.04, flatShading: true,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, env.rockNear);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    for (let i = 0; i < env.rockNear; i++) {
      const sm = sampleAt(Math.random() * length);
      const side = Math.random() < 0.5 ? -1 : 1;
      const off = 15 + Math.pow(Math.random(), 0.7) * 22;
      const along = (Math.random() - 0.5) * 22;
      const x = sm.pos.x + sm.right.x * side * off + sm.tan.x * along;
      const z = sm.pos.z + sm.right.z * side * off + sm.tan.z * along;
      const sc2 = 2.2 + Math.random() * 5.2;
      sc.set(sc2 * (0.8 + Math.random() * 0.6), sc2 * (0.7 + Math.random() * 0.9), sc2);
      q.setFromEuler(new THREE.Euler(Math.random(), Math.random() * Math.PI * 2, Math.random()));
      m.compose(new THREE.Vector3(x, groundAt(x, z) + sc2 * 0.3, z), q, sc);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  }

  // overhead highway signs
  if (env.signs > 0) {
    const labels = ['BAY HIGHWAY', 'EXIT 07', 'NEXT 2 KM', 'KEEP RIGHT', 'CITY CENTER'];
    const mat = new THREE.MeshStandardMaterial({ color: 0x141a26, roughness: 0.5, metalness: 0.7 });
    for (let i = 0; i < env.signs; i++) {
      const st = sampleAt(((i + 0.35) / env.signs) * length);
      const g = new THREE.Group();
      g.position.copy(st.pos);
      g.rotation.y = Math.atan2(st.tan.x, st.tan.z);
      for (const side of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.35, 7.4, 0.35), mat);
        p.position.set(side * (HALF_WIDTH + 2.2), 3.7, 0);
        g.add(p);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(HALF_WIDTH * 2 + 4.8, 0.4, 0.4), mat);
      beam.position.y = 7.3;
      g.add(beam);
      const tex = bannerTexture(labels[i % labels.length], layout.en + ' · 2088', env.accent || '#ffb85a');
      const signMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
      bannerMats.push(signMat);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.8), signMat);
      sign.position.set(0, 6.15, 0);
      sign.rotation.y = Math.PI;
      g.add(sign);
      const back = sign.clone();
      back.rotation.y = 0;
      back.position.z = 0.02;
      g.add(back);
      scene.add(g);
    }
  }


  const startSample = sampleAt(startS);
  const startYaw = Math.atan2(-startSample.tan.x, -startSample.tan.z);
  {
    const g = new THREE.Group();
    const st = startSample;
    g.position.copy(st.pos);
    g.rotation.y = Math.atan2(st.tan.x, st.tan.z);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1b2130, roughness: 0.35, metalness: 0.9 });
    const neon = new THREE.MeshBasicMaterial({ color: env.edge ? env.edge[0] : 0x25e6ff, toneMapped: false });
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9.2, 0.6), pillarMat);
      p.position.set(side * (HALF_WIDTH + 2.8), 4.6, 0);
      p.castShadow = true;
      g.add(p);
      const strip1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 8.4, 0.08), neon);
      strip1.position.set(side * (HALF_WIDTH + 2.48), 4.6, 0);
      g.add(strip1);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(HALF_WIDTH * 2 + 6.4, 0.85, 0.85), pillarMat);
    beam.position.y = 9.0;
    g.add(beam);
    const beamNeon = new THREE.Mesh(new THREE.BoxGeometry(HALF_WIDTH * 2 + 6.0, 0.1, 0.1), neon);
    beamNeon.position.set(0, 8.52, 0.42);
    g.add(beamNeon);

    const bt = bannerTexture('NEON DRIFT', layout.en + ' CIRCUIT', env.accent || '#25e6ff');
    const gateSignMat = new THREE.MeshBasicMaterial({ map: bt, toneMapped: false });
    bannerMats.push(gateSignMat);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 2.6), gateSignMat);
    sign.position.set(0, 7.35, -0.35);
    sign.rotation.y = Math.PI;
    g.add(sign);
    const sign2 = sign.clone();
    sign2.rotation.y = 0;
    sign2.position.z = 0.35;
    g.add(sign2);

    // start lights
    const lightGeo = new THREE.SphereGeometry(0.24, 12, 12);
    for (let i = 0; i < 4; i++) {
      const lm = new THREE.Mesh(lightGeo, new THREE.MeshBasicMaterial({ color: 0x2a1218, toneMapped: false }));
      lm.position.set(-1.8 + i * 1.2, 8.3, 0);
      g.add(lm);
    }
    scene.add(g);
  }

  // sector gantries
  {
    for (const [s, label] of [[length * 0.34, 'SECTOR 02'], [length * 0.67, 'SECTOR 03']]) {
      const st = sampleAt(s);
      const g = new THREE.Group();
      g.position.copy(st.pos);
      g.rotation.y = Math.atan2(st.tan.x, st.tan.z);
      const mat = new THREE.MeshStandardMaterial({ color: 0x161c29, roughness: 0.4, metalness: 0.85 });
      const neonMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(env.accent || '#ff2e88'), toneMapped: false });
      for (const side of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.2, 0.4), mat);
        p.position.set(side * (HALF_WIDTH + 2.6), 3.6, 0);
        g.add(p);
        const ns = new THREE.Mesh(new THREE.BoxGeometry(0.06, 6.6, 0.06), neonMat);
        ns.position.set(side * (HALF_WIDTH + 2.38), 3.6, 0);
        g.add(ns);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(HALF_WIDTH * 2 + 5.6, 0.3, 0.3), mat);
      beam.position.y = 7.1; g.add(beam);
      const bt = bannerTexture(label, layout.en, env.accent || '#ff2e88');
      const secMat = new THREE.MeshBasicMaterial({ map: bt, toneMapped: false, transparent: true });
      bannerMats.push(secMat);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.35), secMat);
      sign.position.set(0, 6.2, 0);
      sign.rotation.y = Math.PI;
      g.add(sign);
      const back = sign.clone(); back.rotation.y = 0; back.position.z = 0.02; g.add(back);
      scene.add(g);
    }
  }

  /* ------------------------- scenery ------------------------- */
  scene.fog = new THREE.FogExp2(env.fogColor, env.fog);

  // sky
  let skyMat = null;
  {
    const skyGeo = new THREE.SphereGeometry(1800, 32, 20);
    const S = env.sky || {};
    const sun = env.sun || null;
    skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(S.top ?? 0x05030f) },
        mid: { value: new THREE.Color(S.mid ?? 0x1b1140) },
        horizon: { value: new THREE.Color(S.horizon ?? 0x532a72) },
        glow: { value: new THREE.Color(S.glow ?? 0x2a7bd4) },
        lowCol: { value: new THREE.Color(S.low ?? 0x05030c) },
        beltI: { value: S.belt ?? 0.55 },
        sunColor: { value: new THREE.Color(sun ? sun.color : 0x000000) },
        sunDir: { value: new THREE.Vector3(...(sun ? sun.dir : [0, 1, 0])).normalize() },
        sunSize: { value: sun ? (sun.size ?? 0.035) : 0.0001 },
        sunI: { value: sun ? (sun.i ?? 1.0) : 0.0 },
        cloudColor: { value: new THREE.Color(S.cloud ?? 0x2a2236) },
        cloudI: { value: S.cloudI ?? 0.55 },
        uTime: { value: 0 },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 glow; uniform vec3 lowCol;
        uniform float beltI;
        uniform vec3 sunColor; uniform vec3 sunDir; uniform float sunSize; uniform float sunI;
        uniform vec3 cloudColor; uniform float cloudI; uniform float uTime;
        varying vec3 vDir;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vn(vec2 p){
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x),
                     mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        float fbm(vec2 p){
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 5; i++) { v += a * vn(p); p *= 2.03; a *= 0.5; }
          return v;
        }
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, -1.0, 1.0);
          vec3 col = mix(horizon, mid, smoothstep(-0.02, 0.22, h));
          col = mix(col, top, smoothstep(0.18, 0.85, h));
          float belt = exp(-pow((h - 0.03) * 7.0, 2.0));
          col += glow * belt * beltI;
          float low = smoothstep(0.0, -0.25, h);
          col = mix(col, lowCol, low);
          float sd = clamp(dot(d, normalize(sunDir)), -1.0, 1.0);
          float ang = acos(sd);
          float disc = 1.0 - smoothstep(sunSize * 0.88, sunSize, ang);
          float halo = pow(max(sd, 0.0), 40.0);
          // procedural cloud deck (perspective-projected, slowly drifting)
          float hgt = max(d.y, 0.035);
          vec2 cuv = d.xz / hgt * 0.55 + vec2(uTime * 0.0035, uTime * 0.0012);
          float c1 = fbm(cuv * 1.35);
          float c2 = fbm(cuv * 0.55 + 11.0);
          float cover = smoothstep(0.44, 0.86, c1 * 0.65 + c2 * 0.45);
          cover *= smoothstep(0.015, 0.32, d.y);
          cover *= 1.0 - smoothstep(0.55, 0.95, d.y) * 0.55;
          col = mix(col, cloudColor, cover * cloudI);
          // cloud undersides catch the sun / city glow
          float under = cover * pow(max(sd, 0.0), 6.0) * 0.5;
          col += sunColor * under * sunI;
          col += sunColor * (disc * 2.4 + halo * 0.55) * sunI;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    sky.matrixAutoUpdate = false;
    sky.frustumCulled = false;
    scene.add(sky);
  }

  // stars
  if (env.stars !== 0) {
    const n = 1400;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.92 + 0.04);
      const r = 1500;
      pos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      pos[i * 3 + 1] = Math.cos(phi) * r;
      pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
      c.setHSL(0.55 + Math.random() * 0.12, 0.4, 0.55 + Math.random() * 0.45);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({
      size: 3.2, vertexColors: true, transparent: true, opacity: 0.8,
      sizeAttenuation: false, depthWrite: false, toneMapped: false, fog: false,
    })));
  }

  // ground / terrain
  {
    const gt = groundSet();
    const segs = terrainCfg ? 210 : 1;
    const g = new THREE.PlaneGeometry(4000, 4000, segs, segs);
    if (terrainCfg) {
      const pos = g.attributes.position;
      const vcol = new Float32Array(pos.count * 3);
      const c = new THREE.Color();
      const cLow = new THREE.Color(env.ground);
      const cHigh = new THREE.Color(terrainCfg.high ?? env.ground);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = -pos.getY(i);
        const y = groundAt(x, z);
        pos.setZ(i, y);
        const k = THREE.MathUtils.clamp((y + 6) / (terrainCfg.amp * 0.75 + 10), 0, 1);
        c.copy(cLow).lerp(cHigh, k);
        vcol[i * 3] = c.r; vcol[i * 3 + 1] = c.g; vcol[i * 3 + 2] = c.b;
      }
      pos.needsUpdate = true;
      g.setAttribute('color', new THREE.BufferAttribute(vcol, 3));
      g.computeVertexNormals();
    }
    const m = env.water
      ? new THREE.MeshStandardMaterial({
          color: env.ground, roughness: 0.06, metalness: 1.0,
          emissive: env.groundEm, emissiveIntensity: 0.4, envMapIntensity: 1.9,
        })
      : new THREE.MeshStandardMaterial({
          // terrain keeps its vertex-coloured height gradient; adding the dark
          // albedo map on top would multiply it into black
          map: terrainCfg ? null : gt.map,
          normalMap: gt.normal,
          normalScale: new THREE.Vector2(terrainCfg ? 0.55 : 0.4, terrainCfg ? 0.55 : 0.4),
          roughnessMap: gt.rough,
          color: terrainCfg ? 0xffffff : env.ground,
          roughness: 0.96, metalness: 0.08,
          emissive: terrainCfg ? 0x000000 : env.groundEm,
          emissiveMap: terrainCfg ? null : gt.map,
          emissiveIntensity: 0.45,
          vertexColors: !!terrainCfg,
        });
    const ground = new THREE.Mesh(g, m);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = terrainCfg ? 0 : -0.4;
    ground.receiveShadow = true;
    scene.add(ground);
  }

  // buildings — three archetypes (setback tower / slab / podium) + roof plant + antennas
  if (env.buildings > 0) {
    const win = windowSet();
    const mat = new THREE.MeshStandardMaterial({
      map: win.map, color: 0x1c2438,
      roughnessMap: win.rough, roughness: 0.9, metalness: 0.18,
      emissive: 0xffffff, emissiveMap: win.map, emissiveIntensity: 0.5,
      envMapIntensity: env.glass ?? 0.9,
    });
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const total = env.buildings;
    const mesh = new THREE.InstancedMesh(geo, mat, total);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    const col = new THREE.Color();
    const tall = [];
    let n = 0, guard = 0;

    const put = (x, z, w, h, d, yaw, yBase, hue) => {
      if (n >= total) return;
      sc.set(w, h, d);
      q.setFromAxisAngle(UP, yaw);
      m.compose(new THREE.Vector3(x, yBase + h / 2 - 0.4, z), q, sc);
      mesh.setMatrixAt(n, m);
      col.setHSL(hue, 0.32 + Math.random() * 0.12, 0.26 + Math.random() * 0.16);
      mesh.setColorAt(n, col);
      n++;
    };

    while (n < total && guard++ < total * 18) {
      const sm = sampleAt(Math.random() * length);
      const side = Math.random() < 0.5 ? -1 : 1;
      const off = 78 + Math.random() * 170;
      const along = (Math.random() - 0.5) * 80;
      const x = sm.pos.x + sm.right.x * side * off + sm.tan.x * along;
      const z = sm.pos.z + sm.right.z * side * off + sm.tan.z * along;
      if (nearestRoad(x, z).d < 62) continue;
      const yaw = Math.random() * Math.PI;
      const hue = Math.random() < 0.5 ? 0.58 : 0.72;
      const w = 16 + Math.random() * 26;
      const d = 16 + Math.random() * 26;
      const h = 26 + Math.pow(Math.random(), 2.2) * 150;
      const kind = Math.random();
      put(x, z, w, h, d, yaw, 0, hue);
      if (kind < 0.34) {
        put(x, z, w * 0.7, h * 0.17, d * 0.7, yaw, h * 0.84, hue);
        put(x, z, w * 0.42, h * 0.11, d * 0.42, yaw, h * 1.0, hue);
      } else if (kind < 0.62) {
        put(x + (Math.random() - 0.5) * w * 0.45, z + (Math.random() - 0.5) * d * 0.45,
          w * 0.24, 5 + Math.random() * 6, d * 0.24, yaw, h * 0.97, hue);
      }
      if (h > 92) tall.push({ x, z, y: h - 0.4, h });
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);

    // antennas + aircraft warning beacons on the tall ones
    const antGeo = new THREE.CylinderGeometry(0.16, 0.3, 1, 4);
    antGeo.translate(0, 0.5, 0);
    const antMat = new THREE.MeshStandardMaterial({ color: 0x0f1319, roughness: 0.7, metalness: 0.65 });
    const ants = new THREE.InstancedMesh(antGeo, antMat, Math.max(1, tall.length));
    const beaconGeo = new THREE.SphereGeometry(0.85, 8, 8);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b45, toneMapped: false });
    const beacons = new THREE.InstancedMesh(beaconGeo, beaconMat, Math.max(1, tall.length));
    tall.forEach((t, i) => {
      const ah = 9 + Math.random() * 14;
      sc.set(1, ah, 1);
      q.identity();
      m.compose(new THREE.Vector3(t.x, t.y, t.z), q, sc);
      ants.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(t.x, t.y + ah, t.z), q, sc.set(1, 1, 1));
      beacons.setMatrixAt(i, m);
    });
    ants.count = beacons.count = tall.length;
    ants.instanceMatrix.needsUpdate = true;
    beacons.instanceMatrix.needsUpdate = true;
    scene.add(ants, beacons);
  }

  // forest — layered conifers, planted on the real terrain height
  if (env.trees > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.13, 0.24, 2.3, 6);
    trunkGeo.translate(0, 1.15, 0);
    const tierGeos = [
      new THREE.ConeGeometry(1.95, 4.4, 7),
      new THREE.ConeGeometry(1.42, 3.7, 7),
      new THREE.ConeGeometry(0.92, 3.0, 7),
    ];
    tierGeos[0].translate(0, 3.2, 0);
    tierGeos[1].translate(0, 5.4, 0);
    tierGeos[2].translate(0, 7.3, 0);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.95, metalness: 0.02 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.88, metalness: 0.02,
      emissive: env.leafEm ?? 0x061a12, emissiveIntensity: 0.55, flatShading: true,
    });
    const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, env.trees);
    const leafMeshes = tierGeos.map((geo) => new THREE.InstancedMesh(geo, leafMat, env.trees));
    trunkMesh.castShadow = true;
    leafMeshes.forEach((m) => { m.castShadow = true; });

    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    const col = new THREE.Color();
    let n = 0, guard = 0;
    while (n < env.trees && guard++ < env.trees * 8) {
      const sm = sampleAt(Math.random() * length);
      const side = Math.random() < 0.5 ? -1 : 1;
      const off = 30 + Math.pow(Math.random(), 1.35) * 130;
      const along = (Math.random() - 0.5) * 46;
      const x = sm.pos.x + sm.right.x * side * off + sm.tan.x * along;
      const z = sm.pos.z + sm.right.z * side * off + sm.tan.z * along;
      if (nearestRoad(x, z).d < 26) continue;
      const gy = groundAt(x, z);
      const s2 = 0.6 + Math.random() * 1.15;
      sc.set(s2 * (0.85 + Math.random() * 0.3), s2 * (0.85 + Math.random() * 0.45), s2 * (0.85 + Math.random() * 0.3));
      q.setFromAxisAngle(UP, Math.random() * Math.PI * 2);
      m.compose(new THREE.Vector3(x, gy - 0.12, z), q, sc);
      trunkMesh.setMatrixAt(n, m);
      leafMeshes.forEach((mesh) => mesh.setMatrixAt(n, m));
      col.setHSL(0.34 + Math.random() * 0.06, 0.42 + Math.random() * 0.16, 0.16 + Math.random() * 0.1);
      leafMeshes.forEach((mesh) => mesh.setColorAt(n, col));
      n++;
    }
    trunkMesh.count = n;
    trunkMesh.instanceMatrix.needsUpdate = true;
    leafMeshes.forEach((mesh) => {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    });
    scene.add(trunkMesh, ...leafMeshes);
  }

  // rocks
  if (env.rocks > 0) {
    const geo = new THREE.IcosahedronGeometry(1, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: env.rock ?? 0x3a2a22, roughness: 0.95, metalness: 0.05, flatShading: true,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, env.rocks);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    for (let i = 0; i < env.rocks; i++) {
      const sm = sampleAt(Math.random() * length);
      const side = Math.random() < 0.5 ? -1 : 1;
      const off = 26 + Math.pow(Math.random(), 1.5) * 100;
      const along = (Math.random() - 0.5) * 30;
      const x = sm.pos.x + sm.right.x * side * off + sm.tan.x * along;
      const z = sm.pos.z + sm.right.z * side * off + sm.tan.z * along;
      const s = 0.6 + Math.random() * 2.4;
      sc.set(s * (0.7 + Math.random() * 0.8), s * (0.5 + Math.random() * 0.7), s * (0.7 + Math.random() * 0.8));
      q.setFromEuler(new THREE.Euler(Math.random(), Math.random() * Math.PI * 2, Math.random()));
      m.compose(new THREE.Vector3(x, groundAt(x, z) + s * 0.22, z), q, sc);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);
  }


  // landmarks
  if (env.towers !== false) {
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x03040a, roughness: 0.85, metalness: 0.2,
      emissive: 0x122f66, emissiveIntensity: 0.02,
    });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x25e6ff, toneMapped: false });
    const spots = [[-330, -250, 58, 150], [330, 120, 46, 120], [60, 360, 66, 170]];
    for (const [x, z, r, h] of spots) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, h, 12, 1, true), towerMat);
      body.position.y = h / 2;
      g.add(body);
      for (let i = 0; i < 5; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r * (0.78 - i * 0.03), 0.5, 4, 40), ringMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = h * (0.3 + i * 0.13);
        g.add(ring);
      }
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.6, 40, 6), towerMat);
      spire.position.y = h + 18;
      g.add(spire);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xff2e88, toneMapped: false }));
      beacon.position.y = h + 38;
      g.add(beacon);
      scene.add(g);
    }
  }

  // billboards near the start
  {
    const makeBillboard = (text, color, s, lat) => {
      const st = sampleAt(s);
      const g = new THREE.Group();
      g.position.copy(st.pos).addScaledVector(st.right, lat);
      g.rotation.y = Math.atan2(st.tan.x, st.tan.z) + (lat > 0 ? -Math.PI / 2 : Math.PI / 2);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(13, 7, 0.4),
        new THREE.MeshStandardMaterial({ color: 0x11151f, roughness: 0.4, metalness: 0.8 }));
      frame.position.y = 9;
      g.add(frame);
      const tex = bannerTexture(text, layout.en + ' · 2088', color);
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 6.2),
        new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      screen.position.set(0, 9, 0.24);
      g.add(screen);
      const back = screen.clone();
      back.rotation.y = Math.PI;
      back.position.z = -0.24;
      g.add(back);
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9, 0.5),
          new THREE.MeshStandardMaterial({ color: 0x1a2030, roughness: 0.4, metalness: 0.8 }));
        post.position.set(side * 5.2, 4.5, 0);
        g.add(post);
      }
      scene.add(g);
    };
    makeBillboard('DRIFT', env.accent || '#25e6ff', startS + 46, -24);
    makeBillboard('NITRO', env.edge ? env.edge[1] : '#ff2e88', startS - 46, 24);
  }

  // lighting
  const hemi = new THREE.HemisphereLight(env.hemiSky ?? 0x8fb4ff, env.hemiGround ?? 0x1a0a26, env.hemi);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(env.keyColor ?? 0xcfe2ff, env.key);
  key.position.set(120, 180, 90);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -55;
  key.shadow.camera.right = 55;
  key.shadow.camera.top = 55;
  key.shadow.camera.bottom = -55;
  key.shadow.camera.near = 20;
  key.shadow.camera.far = 420;
  key.shadow.bias = -0.0007;
  key.shadow.normalBias = 0.04;
  scene.add(key);
  scene.add(key.target);

  const fill = new THREE.DirectionalLight(env.fill ?? 0xff3c96, env.fillI ?? 0.32);
  fill.position.set(-150, 60, -220);
  scene.add(fill);

  // minimap data
  {
    const pts = [];
    for (let i = 0; i < N; i += 6) pts.push([samples[i].pos.x, samples[i].pos.z]);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of pts) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
    const minimap = { pts, minX, maxX, minZ, maxZ };
    return {
      curve, samples, length, halfWidth: HALF_WIDTH,
      layout, layoutId: layout.id,
      sampleAt, project, minimap,
      startPos: startSample.pos.clone(), startYaw,
      startTan: startSample.tan.clone(),
      startS,
      keyLight: key,
      sky: skyMat,
      lampShafts: shaftMeshes,
      bannerMats,
      bounds: { minX, maxX, minZ, maxZ },
    };
  }
}
