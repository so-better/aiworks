/* ==========================================================================
   FIRELINE · world/materials.js
   全程序化材质库：沙地 / 石墙 / 混凝土 / 湿沥青 / 集装箱 / 铁皮 / 木箱 / 岩壁
   以及贴花与粒子精灵（弹孔、血迹、火光、烟雾、曳光）
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;

  const n1 = U.makeNoise2D(9317);
  const n2 = U.makeNoise2D(4211);
  const n3 = U.makeNoise2D(773);
  let maxAniso = 4;

  function canvas(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  }
  function toTex(c, repeat, srgb) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    if (repeat) t.repeat.set(repeat[0], repeat[1]);
    t.needsUpdate = true;
    return t;
  }

  /* ---------------- 高度图 → 法线图 ---------------- */
  function normalFromCanvas(src, strength) {
    const S = src.width;
    const sctx = src.getContext('2d');
    const sd = sctx.getImageData(0, 0, S, S).data;
    const out = canvas(S);
    const octx = out.getContext('2d');
    const img = octx.createImageData(S, S);
    const at = (x, y) => {
      x = (x + S) % S; y = (y + S) % S;
      const i = (y * S + x) * 4;
      return (sd[i] * 0.299 + sd[i + 1] * 0.587 + sd[i + 2] * 0.114) / 255;
    };
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
        const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
        const len = Math.sqrt(dx * dx + dy * dy + 1);
        const i = (y * S + x) * 4;
        img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255;
        img.data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
        img.data[i + 2] = (1 / len) * 0.5 * 255 + 127.5;
        img.data[i + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    return out;
  }

  /* ---------------- 通用纹理绘制 ---------------- */
  function grainOverlay(ctx, S, amt, scale) {
    const img = ctx.getImageData(0, 0, S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        const f = (n1(x / S * (scale || 22), y / S * (scale || 22)) - 0.5) * amt +
                  (n2(x / S * (scale || 22) * 3.1, y / S * (scale || 22) * 3.1) - 0.5) * amt * 0.45;
        d[i] = U.clamp(d[i] + f * 255, 0, 255);
        d[i + 1] = U.clamp(d[i + 1] + f * 255, 0, 255);
        d[i + 2] = U.clamp(d[i + 2] + f * 255, 0, 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  function blotches(ctx, S, count, color, sizeRange, alpha) {
    for (let i = 0; i < count; i++) {
      const x = Math.random() * S, y = Math.random() * S;
      const r = U.rnd(sizeRange[0], sizeRange[1]);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${color},${alpha})`);
      g.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
    }
  }

  function cracks(ctx, S, count, color, width) {
    ctx.strokeStyle = color;
    for (let i = 0; i < count; i++) {
      ctx.lineWidth = U.rnd(width * 0.5, width);
      ctx.beginPath();
      let x = Math.random() * S, y = Math.random() * S;
      ctx.moveTo(x, y);
      const segs = U.rndInt(3, 7);
      let ang = Math.random() * 6.3;
      for (let s = 0; s < segs; s++) {
        ang += U.rnd(-0.9, 0.9);
        const len = U.rnd(S * 0.02, S * 0.09);
        x += Math.cos(ang) * len; y += Math.sin(ang) * len;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  /* ---------------- 具体材质生成 ---------------- */
  function genSand(S) {
    const c = canvas(S), ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        const f = U.fbm(n1, x / S * 9, y / S * 9, 5, 2.1, 0.52);
        const f2 = U.fbm(n2, x / S * 48, y / S * 48, 3, 2.3, 0.5);
        const ripple = Math.sin((x / S * 8 + f * 3) * Math.PI * 2) * 0.5 + 0.5;
        const base = 0.5 + f * 0.32 + (f2 - 0.5) * 0.18 + ripple * 0.06;
        d[i] = U.clamp(172 * base + 44, 0, 255);
        d[i + 1] = U.clamp(160 * base + 40, 0, 255);
        d[i + 2] = U.clamp(138 * base + 36, 0, 255);
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    blotches(ctx, S, 34, '108,92,66', [S * 0.04, S * 0.2], 0.16);
    blotches(ctx, S, 22, '240,232,210', [S * 0.03, S * 0.12], 0.1);
    // 车辙 / 风蚀纹
    ctx.strokeStyle = 'rgba(92,78,58,0.14)';
    for (let i = 0; i < 14; i++) {
      ctx.lineWidth = U.rnd(2, 7);
      ctx.beginPath();
      let y = Math.random() * S;
      ctx.moveTo(0, y);
      for (let x = 0; x <= S; x += 16) {
        y += U.rnd(-3, 3);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // 碎石
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * S, y = Math.random() * S, r = U.rnd(0.6, 2.6);
      ctx.fillStyle = `rgba(${U.rndInt(86, 148)},${U.rndInt(78, 132)},${U.rndInt(64, 108)},${U.rnd(0.3, 0.75)})`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
      if (r > 1.8) {
        ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.5, 0, 6.3);
        ctx.fillStyle = 'rgba(255,250,235,0.18)'; ctx.fill();
      }
    }
    return c;
  }

  function genStone(S, opt) {
    opt = opt || {};
    const c = canvas(S), ctx = c.getContext('2d');
    const tint = opt.tint || [206, 180, 138];
    ctx.fillStyle = `rgb(${tint[0] * 0.62 | 0},${tint[1] * 0.62 | 0},${tint[2] * 0.6 | 0})`;
    ctx.fillRect(0, 0, S, S);
    const rows = opt.rows || 6, cols = opt.cols || 6;
    const bh = S / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (S / cols / 2);
      const cw = S / cols * U.rnd(0.85, 1.15);
      for (let cx = -1; cx <= cols; cx++) {
        const x = cx * (S / cols) + off + U.rnd(-2, 2);
        const y = r * bh + U.rnd(-2, 2);
        const w = cw - U.rnd(3, 6), h = bh - U.rnd(3, 6);
        const v = U.rnd(0.78, 1.06);
        const grd = ctx.createLinearGradient(x, y, x, y + h);
        grd.addColorStop(0, `rgb(${tint[0] * v | 0},${tint[1] * v | 0},${tint[2] * v | 0})`);
        grd.addColorStop(1, `rgb(${tint[0] * v * 0.82 | 0},${tint[1] * v * 0.82 | 0},${tint[2] * v * 0.8 | 0})`);
        ctx.fillStyle = grd;
        ctx.fillRect(x, y, w, h);
        // 砖块内部磨损
        ctx.save();
        ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
        for (let p = 0; p < 14; p++) {
          ctx.fillStyle = `rgba(${U.rndInt(40, 90)},${U.rndInt(34, 74)},${U.rndInt(24, 56)},${U.rnd(0.04, 0.16)})`;
          ctx.beginPath();
          ctx.ellipse(x + Math.random() * w, y + Math.random() * h, U.rnd(2, 12), U.rnd(1.5, 7), Math.random() * 3, 0, 6.3);
          ctx.fill();
        }
        ctx.restore();
        // 高光/阴影边
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(x, y + 1); ctx.lineTo(x + w, y + 1); ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath(); ctx.moveTo(x, y + h - 1); ctx.lineTo(x + w, y + h - 1); ctx.stroke();
      }
    }
    cracks(ctx, S, 10, 'rgba(24,18,12,0.35)', 2);
    grainOverlay(ctx, S, 0.1, 26);
    blotches(ctx, S, 12, '76,68,50', [S * 0.05, S * 0.2], 0.08);
    return c;
  }

  function genConcrete(S) {
    const c = canvas(S), ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        const f = U.fbm(n2, x / S * 6, y / S * 6, 5, 2.2, 0.55);
        const sp = U.fbm(n1, x / S * 90, y / S * 90, 2, 2, 0.5);
        const v = 0.34 + f * 0.24 + (sp - 0.5) * 0.1;
        d[i] = U.clamp(150 * v + 40, 0, 255);
        d[i + 1] = U.clamp(152 * v + 42, 0, 255);
        d[i + 2] = U.clamp(150 * v + 44, 0, 255);
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // 模板缝
    ctx.strokeStyle = 'rgba(20,22,24,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, S * 0.5); ctx.lineTo(S, S * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(S * 0.34, 0); ctx.lineTo(S * 0.34, S); ctx.stroke();
    // 水渍
    blotches(ctx, S, 16, '30,34,38', [S * 0.04, S * 0.22], 0.16);
    blotches(ctx, S, 8, '120,124,120', [S * 0.03, S * 0.12], 0.1);
    cracks(ctx, S, 6, 'rgba(16,18,20,0.4)', 1.6);
    return c;
  }

  function genAsphalt(S) {
    const c = canvas(S), ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        const f = U.fbm(n3, x / S * 14, y / S * 14, 4, 2.2, 0.55);
        const sp = n2(x / S * 150, y / S * 150);
        const v = 0.1 + f * 0.13 + (sp - 0.5) * 0.16;
        d[i] = U.clamp(70 * v * 3 + 12, 0, 255);
        d[i + 1] = U.clamp(74 * v * 3 + 14, 0, 255);
        d[i + 2] = U.clamp(82 * v * 3 + 16, 0, 255);
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // 裂缝与修补痕
    cracks(ctx, S, 14, 'rgba(8,9,11,0.6)', 2.4);
    blotches(ctx, S, 10, '20,24,30', [S * 0.05, S * 0.2], 0.3);
    return c;
  }

  function genWetMask(S) {
    // 白=水（低粗糙度），黑=干
    const c = canvas(S), ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        let f = U.fbm(n1, x / S * 5.5, y / S * 5.5, 5, 2.3, 0.55);
        f = U.smoothstep((f - 0.42) * 4.2);
        d[i] = d[i + 1] = d[i + 2] = f * 255;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  function genMetal(S, opt) {
    opt = opt || {};
    const c = canvas(S), ctx = c.getContext('2d');
    const base = opt.color || [96, 108, 118];
    ctx.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
    ctx.fillRect(0, 0, S, S);
    // 竖向瓦楞
    const ribs = opt.ribs || 16;
    for (let i = 0; i < ribs; i++) {
      const x = i * S / ribs;
      const g = ctx.createLinearGradient(x, 0, x + S / ribs, 0);
      g.addColorStop(0, 'rgba(0,0,0,0.35)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.16)');
      g.addColorStop(0.62, 'rgba(255,255,255,0.05)');
      g.addColorStop(1, 'rgba(0,0,0,0.3)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, S / ribs, S);
    }
    // 锈斑 / 掉漆
    const rust = opt.rust === undefined ? 1 : opt.rust;
    for (let i = 0; i < 40 * rust; i++) {
      const x = Math.random() * S, y = Math.random() * S, r = U.rnd(2, S * 0.06);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${U.rndInt(96, 140)},${U.rndInt(54, 78)},${U.rndInt(24, 40)},${U.rnd(0.25, 0.7)})`);
      g.addColorStop(1, 'rgba(110,60,30,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
    }
    // 竖向流水痕
    for (let i = 0; i < 20 * rust; i++) {
      const x = Math.random() * S;
      const g = ctx.createLinearGradient(x, 0, x, S);
      g.addColorStop(0, 'rgba(30,20,14,0)');
      g.addColorStop(0.4, `rgba(50,34,22,${U.rnd(0.05, 0.2)})`);
      g.addColorStop(1, 'rgba(24,16,10,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, U.rnd(1, 5), S);
    }
    // 螺栓
    if (opt.bolts) {
      ctx.fillStyle = 'rgba(20,22,24,0.65)';
      for (let x = 8; x < S; x += S / 6) {
        for (let y = 8; y < S; y += S / 6) {
          ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 6.3); ctx.fill();
          ctx.fillStyle = 'rgba(200,205,210,0.28)';
          ctx.beginPath(); ctx.arc(x - 0.6, y - 0.7, 1.2, 0, 6.3); ctx.fill();
          ctx.fillStyle = 'rgba(20,22,24,0.65)';
        }
      }
    }
    // 涂装标识块
    if (opt.stripe) {
      ctx.fillStyle = opt.stripe;
      ctx.fillRect(0, S * 0.44, S, S * 0.035);
      ctx.globalAlpha = 0.6;
      ctx.fillRect(0, S * 0.5, S, S * 0.012);
      ctx.globalAlpha = 1;
    }
    grainOverlay(ctx, S, 0.06, 30);
    return c;
  }

  function genWood(S) {
    const c = canvas(S), ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        const plank = Math.floor(y / (S / 8));
        const warp = U.fbm(n2, x / S * 3 + plank, y / S * 12, 4, 2.2, 0.5);
        const rings = Math.sin((y / S * 44 + warp * 8) * Math.PI) * 0.5 + 0.5;
        const v = 0.34 + rings * 0.2 + warp * 0.16;
        const tone = plank % 3 === 0 ? 1.06 : (plank % 3 === 1 ? 0.94 : 1.0);
        d[i] = U.clamp(150 * v * tone + 26, 0, 255);
        d[i + 1] = U.clamp(112 * v * tone + 20, 0, 255);
        d[i + 2] = U.clamp(72 * v * tone + 12, 0, 255);
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // 板缝
    for (let p = 1; p < 8; p++) {
      ctx.fillStyle = 'rgba(26,16,10,0.55)';
      ctx.fillRect(0, p * S / 8 - 1, S, 2);
    }
    // 钉子
    ctx.fillStyle = 'rgba(60,58,54,0.8)';
    for (let p = 0; p < 8; p++) {
      for (let x = S * 0.1; x < S; x += S * 0.3) {
        ctx.beginPath(); ctx.arc(x, p * S / 8 + S / 16, 2, 0, 6.3); ctx.fill();
      }
    }
    grainOverlay(ctx, S, 0.05, 40);
    return c;
  }

  function genSandbag(S) {
    const c = canvas(S), ctx = c.getContext('2d');
    ctx.fillStyle = '#8f7a55';
    ctx.fillRect(0, 0, S, S);
    const rows = 4, cols = 3;
    for (let r = 0; r < rows; r++) {
      for (let i = -1; i <= cols; i++) {
        const x = i * S / cols + (r % 2) * S / cols / 2;
        const y = r * S / rows;
        const g = ctx.createLinearGradient(x, y, x, y + S / rows);
        const v = U.rnd(0.82, 1.08);
        g.addColorStop(0, `rgb(${168 * v | 0},${148 * v | 0},${106 * v | 0})`);
        g.addColorStop(0.55, `rgb(${142 * v | 0},${124 * v | 0},${88 * v | 0})`);
        g.addColorStop(1, `rgb(${88 * v | 0},${76 * v | 0},${54 * v | 0})`);
        ctx.fillStyle = g;
        ctx.beginPath();
        const w = S / cols - 3, h = S / rows - 3;
        ctx.roundRect ? ctx.roundRect(x + 1.5, y + 1.5, w, h, 10) : ctx.rect(x + 1.5, y + 1.5, w, h);
        ctx.fill();
        // 织物纹理
        ctx.save(); ctx.clip();
        ctx.strokeStyle = 'rgba(0,0,0,0.07)';
        ctx.lineWidth = 1;
        for (let k = 0; k < 22; k++) {
          ctx.beginPath(); ctx.moveTo(x, y + k * h / 22); ctx.lineTo(x + w, y + k * h / 22); ctx.stroke();
        }
        ctx.restore();
      }
    }
    grainOverlay(ctx, S, 0.07, 30);
    return c;
  }

  function genRock(S) {
    const c = canvas(S), ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        const f = U.fbm(n1, x / S * 7, y / S * 7, 6, 2.15, 0.52);
        const detail = U.fbm(n3, x / S * 40, y / S * 40, 3, 2.4, 0.5);
        const v = 0.3 + Math.pow(f, 1.4) * 0.46 + (detail - 0.5) * 0.14;
        d[i] = U.clamp(150 * v + 26, 0, 255);
        d[i + 1] = U.clamp(130 * v + 22, 0, 255);
        d[i + 2] = U.clamp(108 * v + 16, 0, 255);
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    cracks(ctx, S, 9, 'rgba(18,14,10,0.5)', 2.2);
    return c;
  }

  /* ---------------- 贴花 / 精灵 ---------------- */
  function genBulletHole(S) {
    const c = canvas(S), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, S, S);
    const cx = S / 2, cy = S / 2;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, S * 0.42);
    g.addColorStop(0, 'rgba(6,6,8,0.96)');
    g.addColorStop(0.28, 'rgba(14,13,14,0.9)');
    g.addColorStop(0.52, 'rgba(40,36,32,0.55)');
    g.addColorStop(1, 'rgba(40,36,32,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, S * 0.42, 0, 6.3); ctx.fill();
    // 裂纹
    ctx.strokeStyle = 'rgba(22,20,18,0.55)';
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * 6.3;
      const r0 = S * 0.1, r1 = U.rnd(S * 0.22, S * 0.46);
      ctx.lineWidth = U.rnd(0.6, 2);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
    return c;
  }

  function genBlood(S) {
    const c = canvas(S), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, S, S);
    const cx = S / 2, cy = S / 2;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, S * 0.3);
    g.addColorStop(0, 'rgba(120,6,10,0.92)');
    g.addColorStop(0.6, 'rgba(92,4,8,0.7)');
    g.addColorStop(1, 'rgba(70,2,6,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, S * 0.3, 0, 6.3); ctx.fill();
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.3, d = U.rnd(S * 0.06, S * 0.46);
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      const r = U.rnd(1.5, S * 0.05);
      ctx.fillStyle = `rgba(${U.rndInt(78, 132)},${U.rndInt(2, 12)},${U.rndInt(4, 14)},${U.rnd(0.3, 0.86)})`;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * U.rnd(0.6, 1.4), a, 0, 6.3); ctx.fill();
    }
    return c;
  }

  function genMuzzleFlash(S) {
    const c = canvas(S), ctx = c.getContext('2d');
    const cx = S / 2, cy = S / 2;
    ctx.clearRect(0, 0, S, S);
    // 中心热核
    let g = ctx.createRadialGradient(cx, cy, 0, cx, cy, S * 0.24);
    g.addColorStop(0, 'rgba(255,255,240,1)');
    g.addColorStop(0.35, 'rgba(255,220,140,0.95)');
    g.addColorStop(0.7, 'rgba(255,150,40,0.5)');
    g.addColorStop(1, 'rgba(255,110,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, S * 0.24, 0, 6.3); ctx.fill();
    // 星芒
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + Math.random() * 0.4;
      const len = S * U.rnd(0.18, 0.44);
      const wid = S * U.rnd(0.012, 0.045);
      ctx.rotate(0);
      const gx = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
      gx.addColorStop(0, 'rgba(255,235,180,0.95)');
      gx.addColorStop(1, 'rgba(255,120,20,0)');
      ctx.fillStyle = gx;
      ctx.beginPath();
      ctx.moveTo(0, -wid);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
      ctx.lineTo(0, wid);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    return c;
  }

  function genCircle(S, inner, outer, color) {
    const c = canvas(S), ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(S / 2, S / 2, S * inner, S / 2, S / 2, S * outer);
    g.addColorStop(0, `rgba(${color},1)`);
    g.addColorStop(0.45, `rgba(${color},0.55)`);
    g.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    return c;
  }

  function genSmoke(S) {
    const c = canvas(S), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, S, S);
    for (let i = 0; i < 16; i++) {
      const x = S / 2 + U.gauss() * S * 0.16;
      const y = S / 2 + U.gauss() * S * 0.16;
      const r = U.rnd(S * 0.1, S * 0.28);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(210,214,218,${U.rnd(0.1, 0.26)})`);
      g.addColorStop(1, 'rgba(190,196,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
    }
    return c;
  }

  function genStreak(S, color) {
    const c = canvas(S), ctx = c.getContext('2d');
    ctx.clearRect(0, 0, S, S);
    const g = ctx.createLinearGradient(0, S / 2, S, S / 2);
    g.addColorStop(0, `rgba(${color},0)`);
    g.addColorStop(0.35, `rgba(${color},0.55)`);
    g.addColorStop(0.75, `rgba(${color},0.95)`);
    g.addColorStop(1, `rgba(${color},1)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, S * 0.44, S, S * 0.12);
    return c;
  }

  /* ---------------- 环境光照贴图（程序化天空） ---------------- */
  function genSky(theme) {
    const W = 1024, H = 512;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    let stops;
    if (theme === 'desert') {
      stops = [[0, '#3d6f9e'], [0.26, '#6f9dc0'], [0.48, '#b8c6cb'], [0.56, '#dcc9a4'], [0.66, '#c2a173'], [1, '#8d7550']];
    } else if (theme === 'studio') {
      stops = [[0, '#7d8fa0'], [0.35, '#b9c6d2'], [0.52, '#d5dde6'], [0.7, '#5c646d'], [1, '#262a2f']];
    } else if (theme === 'urban') {
      stops = [[0, '#0a1826'], [0.3, '#12293c'], [0.48, '#1d4157'], [0.6, '#2b5a72'], [0.72, '#1b3346'], [1, '#0c1620']];
    } else {
      stops = [[0, '#0a1420'], [0.5, '#16283a'], [1, '#0a1018']];
    }
    const g = ctx.createLinearGradient(0, 0, 0, H);
    stops.forEach(s => g.addColorStop(s[0], s[1]));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    if (theme === 'desert') {
      // 太阳辉光
      const sx = W * 0.62, sy = H * 0.26;
      const gg = ctx.createRadialGradient(sx, sy, 0, sx, sy, H * 0.9);
      gg.addColorStop(0, 'rgba(255,250,225,1)');
      gg.addColorStop(0.04, 'rgba(255,240,190,0.95)');
      gg.addColorStop(0.18, 'rgba(255,210,130,0.35)');
      gg.addColorStop(0.6, 'rgba(255,190,120,0.08)');
      gg.addColorStop(1, 'rgba(255,180,110,0)');
      ctx.fillStyle = gg;
      ctx.fillRect(0, 0, W, H);
      // 热霾
      ctx.globalAlpha = 0.25;
      for (let i = 0; i < 24; i++) {
        ctx.fillStyle = `rgba(255,236,204,${U.rnd(0.02, 0.07)})`;
        ctx.beginPath();
        ctx.ellipse(Math.random() * W, H * U.rnd(0.3, 0.6), U.rnd(80, 320), U.rnd(6, 26), 0, 0, 6.3);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // 高空卷云
      for (let i = 0; i < 50; i++) {
        const cy = H * U.rnd(0.05, 0.42);
        const fade = 1 - cy / (H * 0.5);
        ctx.fillStyle = `rgba(255,255,255,${U.rnd(0.02, 0.075) * Math.max(0, fade)})`;
        ctx.beginPath();
        ctx.ellipse(Math.random() * W, cy, U.rnd(60, 260), U.rnd(4, 18), U.rnd(-0.1, 0.1), 0, 6.3);
        ctx.fill();
      }
      // 远山剪影
      ctx.fillStyle = 'rgba(150,128,96,0.42)';
      ctx.beginPath();
      ctx.moveTo(0, H * 0.72);
      for (let x = 0; x <= W; x += 24) {
        const y = H * 0.72 - U.fbm(n2, x / W * 6, 0.3, 3, 2.2, 0.5) * H * 0.1;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    } else if (theme === 'urban') {
      // 夜城光污染 + 星
      for (let i = 0; i < 200; i++) {
        const x = Math.random() * W, y = Math.random() * H * 0.55;
        ctx.fillStyle = `rgba(200,225,255,${U.rnd(0.05, 0.5)})`;
        ctx.fillRect(x, y, U.rnd(0.6, 1.6), U.rnd(0.6, 1.6));
      }
      const glows = [[0.2, 0.62, 'rgba(255,120,40,0.18)'], [0.75, 0.6, 'rgba(60,190,230,0.16)'], [0.52, 0.68, 'rgba(255,180,60,0.12)']];
      glows.forEach(([gx, gy, col]) => {
        const gg = ctx.createRadialGradient(W * gx, H * gy, 0, W * gx, H * gy, H * 0.5);
        gg.addColorStop(0, col);
        gg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gg;
        ctx.fillRect(0, 0, W, H);
      });
      // 低云
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = `rgba(120,150,175,${U.rnd(0.02, 0.06)})`;
        ctx.beginPath();
        ctx.ellipse(Math.random() * W, H * U.rnd(0.2, 0.5), U.rnd(120, 400), U.rnd(8, 30), 0, 0, 6.3);
        ctx.fill();
      }
    }
    return c;
  }

  /* ---------------- 材质库 ---------------- */
  const MAT = {
    tex: {}, mat: {}, sprite: {}, env: null, sky: {}, ready: false,
    themeMaterials: {},

    init(renderer) {
      if (this.ready) return this;
      if (renderer) maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      const t0 = performance.now();
      const S = 512, S2 = 256;

      const sandC = genSand(S);
      const stoneC = genStone(S, { tint: [186, 176, 158], rows: 6, cols: 5 });
      const stone2C = genStone(S, { tint: [166, 158, 146], rows: 4, cols: 8 });
      const concC = genConcrete(S);
      const asphC = genAsphalt(S);
      const wetC = genWetMask(S2);
      const woodC = genWood(S);
      const sandbagC = genSandbag(S2);
      const rockC = genRock(S);
      const metalC = genMetal(S, { color: [92, 104, 114], ribs: 14, rust: 1 });
      const metal2C = genMetal(S, { color: [58, 66, 74], ribs: 10, rust: 0.55, bolts: true });
      const contA = genMetal(S, { color: [128, 44, 38], ribs: 12, rust: 0.8, bolts: true, stripe: 'rgba(210,200,180,0.5)' });
      const contB = genMetal(S, { color: [36, 78, 96], ribs: 12, rust: 0.6, bolts: true, stripe: 'rgba(220,180,90,0.45)' });
      const contC = genMetal(S, { color: [96, 98, 92], ribs: 12, rust: 0.9, bolts: true, stripe: 'rgba(200,90,60,0.4)' });

      const mk = (c, rep, strength) => ({
        map: toTex(c, rep),
        normal: toTex(normalFromCanvas(c, strength || 2.4), rep, false)
      });

      const desert = mk(sandC, [42, 42], 1.5);
      const stone = mk(stoneC, [3, 2], 3.2);
      const stone2 = mk(stone2C, [3, 2], 3.0);
      const concrete = mk(concC, [4, 3], 2.6);
      const asphalt = mk(asphC, [26, 26], 1.8);
      const wood = mk(woodC, [2, 2], 3.0);
      const sandbag = mk(sandbagC, [2, 1], 3.6);
      const rock = mk(rockC, [3, 3], 3.4);
      const metal = mk(metalC, [2, 2], 2.8);
      const metal2 = mk(metal2C, [2, 2], 2.6);
      const cA = mk(contA, [1, 1], 2.8);
      const cB = mk(contB, [1, 1], 2.8);
      const cC = mk(contC, [1, 1], 2.8);
      const wetTex = toTex(wetC, [10, 10], false);

      this.tex = { sandC, stoneC, asphaltC: asphC, woodC, metalC };
      this._wetTex = wetTex;

      // ---------- 沙漠主题 ----------
      this.themeMaterials.desert = {
        ground: new THREE.MeshStandardMaterial({
          map: desert.map, normalMap: desert.normal, normalScale: new THREE.Vector2(0.85, 0.85),
          roughness: 0.95, metalness: 0.02, color: 0xcbb489
        }),
        stone: new THREE.MeshStandardMaterial({ map: stone.map, normalMap: stone.normal, roughness: 0.86, metalness: 0.04, color: 0xe4d6bb }),
        stone2: new THREE.MeshStandardMaterial({ map: stone2.map, normalMap: stone2.normal, roughness: 0.9, metalness: 0.03, color: 0xd9cdb6 }),
        rock: new THREE.MeshStandardMaterial({ map: rock.map, normalMap: rock.normal, roughness: 0.95, metalness: 0.02, color: 0xc9b391 }),
        wood: new THREE.MeshStandardMaterial({ map: wood.map, normalMap: wood.normal, roughness: 0.82, metalness: 0.02 }),
        sandbag: new THREE.MeshStandardMaterial({ map: sandbag.map, normalMap: sandbag.normal, roughness: 0.95, metalness: 0.0, color: 0xd3c09a }),
        metal: new THREE.MeshStandardMaterial({ map: metal.map, normalMap: metal.normal, roughness: 0.52, metalness: 0.75, color: 0xb8c2c9 }),
        metalDark: new THREE.MeshStandardMaterial({ map: metal2.map, normalMap: metal2.normal, roughness: 0.46, metalness: 0.82, color: 0x98a2aa }),
        concrete: new THREE.MeshStandardMaterial({ map: concrete.map, normalMap: concrete.normal, roughness: 0.88, metalness: 0.03, color: 0xd7cfc0 }),
        tarp: new THREE.MeshStandardMaterial({ color: 0x9a8a63, roughness: 0.92, metalness: 0.02, emissive: 0x2e2718, emissiveIntensity: 0.5, side: THREE.DoubleSide }),
        accent: new THREE.MeshStandardMaterial({ color: 0x3d4a3a, roughness: 0.7, metalness: 0.2 }),
        glass: new THREE.MeshStandardMaterial({ color: 0x8fb6c2, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.35 })
      };

      // ---------- 夜港主题 ----------
      this.themeMaterials.urban = {
        ground: new THREE.MeshStandardMaterial({
          map: asphalt.map, normalMap: asphalt.normal, roughnessMap: wetTex,
          roughness: 0.62, metalness: 0.18, color: 0xcfd8e0, envMapIntensity: 1.15
        }),
        stone: new THREE.MeshStandardMaterial({ map: concrete.map, normalMap: concrete.normal, roughness: 0.8, metalness: 0.06, color: 0xb2bec8 }),
        stone2: new THREE.MeshStandardMaterial({ map: stone2.map, normalMap: stone2.normal, roughness: 0.84, metalness: 0.05, color: 0xa4afba }),
        rock: new THREE.MeshStandardMaterial({ map: concrete.map, normalMap: concrete.normal, roughness: 0.9, metalness: 0.05, color: 0x8d98a3 }),
        wood: new THREE.MeshStandardMaterial({ map: wood.map, normalMap: wood.normal, roughness: 0.85, metalness: 0.02, color: 0xc0b8a4 }),
        sandbag: new THREE.MeshStandardMaterial({ map: sandbag.map, normalMap: sandbag.normal, roughness: 0.94, color: 0x9aa596 }),
        metal: new THREE.MeshStandardMaterial({ map: metal.map, normalMap: metal.normal, roughness: 0.36, metalness: 0.85, color: 0xbfced9 }),
        metalDark: new THREE.MeshStandardMaterial({ map: metal2.map, normalMap: metal2.normal, roughness: 0.32, metalness: 0.86, color: 0x8e9ba7, envMapIntensity: 1.4 }),
        concrete: new THREE.MeshStandardMaterial({ map: concrete.map, normalMap: concrete.normal, roughness: 0.82, metalness: 0.06, color: 0xa5b2bd }),
        containerA: new THREE.MeshStandardMaterial({ map: cA.map, normalMap: cA.normal, roughness: 0.5, metalness: 0.42, color: 0xd8c8c4, envMapIntensity: 1.2 }),
        containerB: new THREE.MeshStandardMaterial({ map: cB.map, normalMap: cB.normal, roughness: 0.48, metalness: 0.45, color: 0xc4d6de, envMapIntensity: 1.2 }),
        containerC: new THREE.MeshStandardMaterial({ map: cC.map, normalMap: cC.normal, roughness: 0.54, metalness: 0.4, color: 0xd2d4cc, envMapIntensity: 1.2 }),
        tarp: new THREE.MeshStandardMaterial({ color: 0x3e5563, roughness: 0.9, metalness: 0.05, emissive: 0x0d1620, emissiveIntensity: 0.4 }),
        accent: new THREE.MeshStandardMaterial({ color: 0x3a4c5a, roughness: 0.6, metalness: 0.35 }),
        glass: new THREE.MeshStandardMaterial({ color: 0x6fa8c0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, envMapIntensity: 1.6 })
      };

      // ---------- 通用 ----------
      this.mat.bulletHole = new THREE.MeshBasicMaterial({
        map: toTex(genBulletHole(128), null), transparent: true, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -4, opacity: 0.95, blending: THREE.NormalBlending
      });
      this.mat.blood = new THREE.MeshBasicMaterial({
        map: toTex(genBlood(256), null), transparent: true, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -4, opacity: 0.8
      });
      this.mat.scorch = new THREE.MeshBasicMaterial({
        map: toTex(genCircle(128, 0.16, 0.5, '10,8,8'), null), transparent: true, depthWrite: false,
        polygonOffset: true, polygonOffsetFactor: -5, opacity: 0.85
      });

      const flashTex = toTex(genMuzzleFlash(256), null);
      flashTex.wrapS = flashTex.wrapT = THREE.ClampToEdgeWrapping;
      this.sprite.flash = new THREE.SpriteMaterial({
        map: flashTex, color: 0xffd9a0, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, depthTest: false, opacity: 1
      });
      const smokeTex = toTex(genSmoke(256), null);
      smokeTex.wrapS = smokeTex.wrapT = THREE.ClampToEdgeWrapping;
      this.sprite.smoke = new THREE.SpriteMaterial({ map: smokeTex, color: 0xdfe4e8, transparent: true, depthWrite: false, opacity: 0.5 });
      const sparkTex = toTex(genCircle(128, 0.02, 0.5, '255,190,110'), null);
      this.sprite.spark = new THREE.SpriteMaterial({
        map: sparkTex, color: 0xffc070, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, opacity: 1
      });
      const bloodTex = toTex(genBlood(128), null);
      this.sprite.blood = new THREE.SpriteMaterial({ map: bloodTex, color: 0xd02020, transparent: true, depthWrite: false, opacity: 0.9 });
      const tracerTex = toTex(genStreak(64, '255,226,160'), null);
      this.tracerTex = tracerTex;

      // 天空
      ['desert', 'urban'].forEach(t => {
        const skyTex = new THREE.CanvasTexture(genSky(t));
        skyTex.mapping = THREE.EquirectangularReflectionMapping;
        skyTex.colorSpace = THREE.SRGBColorSpace;
        this.sky[t] = skyTex;
      });

      this.ready = true;
      this.genMs = performance.now() - t0;
      return this;
    },

    /** 手持武器用的"棚拍"环境反射（避免枪械在夜景里发黑） */
    makeStudioEnv(renderer) {
      if (this.studioEnv || !renderer) return this.studioEnv;
      try {
        const tex = new THREE.CanvasTexture(genSky('studio'));
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.colorSpace = THREE.SRGBColorSpace;
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        this.studioEnv = pmrem.fromEquirectangular(tex).texture;
        pmrem.dispose();
        tex.dispose();
      } catch (e) { console.warn('studio env failed', e); }
      return this.studioEnv;
    },

    /** 生成环境反射贴图（金属反射用） */
    makeEnv(renderer, theme) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const tex = this.sky[theme] || this.sky.desert;
      const env = pmrem.fromEquirectangular(tex).texture;
      pmrem.dispose();
      this.env = env;
      return env;
    },

    forTheme(theme) { return this.themeMaterials[theme] || this.themeMaterials.desert; }
  };

  window.MAT = MAT;
})();
