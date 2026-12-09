/* ==========================================================================
   FIRELINE · core/audio.js  —  全程序化 Web Audio 音效引擎
   无任何外部音频素材：枪声/脚步/爆炸/UI/氛围音乐全部由噪声+振荡器+滤波合成
   ========================================================================== */
(function () {
  'use strict';

  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, ready = false;
  let master, busSfx, busUi, busMusic, busAmb, comp, revIn, revOut;
  let noiseBuf = null, active = [], MAX_VOICES = 46;
  const vol = { master: 0.85, sfx: 0.95, ui: 0.9, music: 0.45, ambient: 0.7 };
  let muted = false;
  const listener = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1 };

  /* ---------------------------------------------------------------- 基础设施 */
  function ensure() {
    if (ready) return true;
    if (!AC) return false;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return false; }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 22; comp.ratio.value = 6;
    comp.attack.value = 0.003; comp.release.value = 0.22;
    master = ctx.createGain(); master.gain.value = muted ? 0 : vol.master;
    comp.connect(master); master.connect(ctx.destination);

    busSfx = ctx.createGain(); busSfx.gain.value = vol.sfx; busSfx.connect(comp);
    busUi = ctx.createGain(); busUi.gain.value = vol.ui; busUi.connect(comp);
    busMusic = ctx.createGain(); busMusic.gain.value = 0; busMusic.connect(comp);
    busAmb = ctx.createGain(); busAmb.gain.value = vol.ambient; busAmb.connect(comp);

    // 噪声源（2 秒白噪声，循环取用）
    const len = Math.floor(ctx.sampleRate * 2);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // 卷积混响：程序生成脉冲响应
    revIn = ctx.createGain(); revIn.gain.value = 0.9;
    const conv = ctx.createConvolver();
    conv.buffer = makeIR(1.5, 0.55);
    revOut = ctx.createGain(); revOut.gain.value = 0.5;
    revIn.connect(conv); conv.connect(revOut); revOut.connect(comp);

    ready = true;
    return true;
  }
  function makeIR(sec, damp) {
    const sr = ctx.sampleRate, n = Math.floor(sr * sec);
    const buf = ctx.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const env = Math.pow(1 - t, 2.6) * (i < 40 ? i / 40 : 1);
        const w = (Math.random() * 2 - 1) * env;
        lp += (w - lp) * (0.42 - damp * 0.3);
        data[i] = lp * (0.7 + 0.3 * Math.sin(t * 40));
      }
    }
    return buf;
  }
  function now() { return ctx.currentTime; }
  function track(node, dur) {
    active.push({ node, t: now() + dur });
    if (active.length > MAX_VOICES) {
      const old = active.shift();
      try { old.node.stop(); } catch (e) {}
    }
  }
  function noiseSrc(rate) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf; s.loop = true;
    s.playbackRate.value = rate || 1;
    return s;
  }
  function env(g, t0, a, peak, d, end) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, end === undefined ? 0.0001 : end), t0 + a + d);
  }
  function panNode(p) {
    if (!ctx.createStereoPanner) return null;
    const s = ctx.createStereoPanner(); s.pan.value = Math.max(-1, Math.min(1, p || 0)); return s;
  }
  function shaper(amount) {
    const ws = ctx.createWaveShaper();
    const n = 1024, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / n) * 2 - 1;
      curve[i] = Math.tanh(x * amount);
    }
    ws.curve = curve; ws.oversample = '2x';
    return ws;
  }

  /** 输出链路：node -> (bus) -> [pan] -> destination，可选混响发送 */
  function out(node, bus, opts) {
    opts = opts || {};
    const gn = ctx.createGain();
    gn.gain.value = (opts.vol === undefined ? 1 : opts.vol);
    let tail = node;
    node.connect(gn);
    const p = panNode(opts.pan || 0);
    if (p) { gn.connect(p); tail = p; } else tail = gn;
    tail.connect(bus || busSfx);
    if (opts.rev) {
      const s = ctx.createGain(); s.gain.value = opts.rev;
      tail.connect(s); s.connect(revIn);
    }
    return gn;
  }

  /* ---------------------------------------------------------------- 合成器 */
  // 通用枪声：低频膛压 + 中高频噪声爆 + 混响尾
  function shot(cfg) {
    return function (opts) {
      const t0 = now() + (opts.delay || 0);
      const rate = opts.rate || 1;
      const dur = cfg.tail || 0.3;
      // 1. 噪声爆（biquad 带通 + 快速衰减）
      const n = noiseSrc(cfg.nrate || 1);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(cfg.bright * rate, t0);
      bp.frequency.exponentialRampToValueAtTime(Math.max(120, cfg.bright * 0.28) * rate, t0 + dur * 0.7);
      bp.Q.value = cfg.q || 1.1;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass'; hp.frequency.value = cfg.hp || 160;
      const g1 = ctx.createGain();
      n.connect(bp); bp.connect(hp); hp.connect(g1);
      env(g1, t0, 0.002, cfg.noise || 0.9, cfg.ndec || 0.12);
      out(g1, busSfx, { vol: 1, pan: opts.pan, rev: cfg.rev === undefined ? 0.5 : cfg.rev });
      n.start(t0); n.stop(t0 + dur + 0.05);

      // 2. 低频 body（正弦下扫）
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(cfg.low * rate, t0);
      o.frequency.exponentialRampToValueAtTime(Math.max(28, cfg.low * 0.32) * rate, t0 + (cfg.ldec || 0.14));
      const g2 = ctx.createGain();
      const ws = shaper(cfg.drive || 1.6);
      o.connect(ws); ws.connect(g2);
      env(g2, t0, 0.003, cfg.body || 0.7, cfg.ldec || 0.14);
      out(g2, busSfx, { vol: 1, pan: opts.pan, rev: 0.22 });
      o.start(t0); o.stop(t0 + (cfg.ldec || 0.14) + 0.08);

      // 3. 机械"咔"声（撞针/枪机）
      if (cfg.click) {
        const c = noiseSrc(1.6);
        const cf = ctx.createBiquadFilter();
        cf.type = 'bandpass'; cf.frequency.value = 3400; cf.Q.value = 3;
        const g3 = ctx.createGain();
        c.connect(cf); cf.connect(g3);
        env(g3, t0, 0.001, 0.22 * cfg.click, 0.022);
        out(g3, busSfx, { vol: 1, pan: opts.pan });
        c.start(t0); c.stop(t0 + 0.05);
      }
      track(o, dur);
    };
  }

  function mech(kind) {
    return function (opts) {
      const t0 = now() + (opts.delay || 0);
      const src = noiseSrc(1);
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      const conf = {
        out: { type: 'bandpass', f: 1800, q: 2, dur: 0.09, pk: 0.3 },
        in: { type: 'bandpass', f: 900, q: 3.4, dur: 0.13, pk: 0.42 },
        bolt: { type: 'bandpass', f: 2400, q: 2.6, dur: 0.16, pk: 0.38 },
        charge: { type: 'bandpass', f: 1300, q: 2.2, dur: 0.22, pk: 0.4 },
        draw: { type: 'highpass', f: 700, q: 1, dur: 0.2, pk: 0.26 }
      }[kind];
      f.type = conf.type; f.frequency.value = conf.f; f.Q.value = conf.q;
      src.connect(f); f.connect(g);
      env(g, t0, 0.004, conf.pk, conf.dur);
      out(g, busSfx, { vol: 1, pan: opts.pan, rev: 0.16 });
      src.start(t0); src.stop(t0 + conf.dur + 0.06);
      // 次级脆响
      const o = ctx.createOscillator(); o.type = 'triangle';
      o.frequency.setValueAtTime(kind === 'in' ? 210 : 320, t0);
      o.frequency.exponentialRampToValueAtTime(80, t0 + 0.06);
      const g2 = ctx.createGain(); o.connect(g2);
      env(g2, t0, 0.002, 0.16, 0.06);
      out(g2, busSfx, { vol: 1, pan: opts.pan });
      o.start(t0); o.stop(t0 + 0.1);
      track(o, conf.dur);
    };
  }

  function impact(bright, decay, pk, type) {
    return function (opts) {
      const t0 = now() + (opts.delay || 0);
      const n = noiseSrc(0.8 + Math.random() * 0.5);
      const f = ctx.createBiquadFilter();
      f.type = type || 'bandpass'; f.frequency.value = bright; f.Q.value = 1.6;
      const g = ctx.createGain();
      n.connect(f); f.connect(g);
      env(g, t0, 0.001, pk, decay);
      out(g, busSfx, { vol: 1, pan: opts.pan, rev: 0.3 });
      n.start(t0); n.stop(t0 + decay + 0.05);
      // 金属/头盔：加一个短促正弦
      if (bright > 2600) {
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = bright * 0.55;
        const g2 = ctx.createGain(); o.connect(g2); env(g2, t0, 0.001, pk * 0.4, decay * 0.7);
        out(g2, busSfx, { vol: 1, pan: opts.pan });
        o.start(t0); o.stop(t0 + decay + 0.05); track(o, decay);
      }
      track(n, decay);
    };
  }

  function footstep(freq, pk) {
    return function (opts) {
      const t0 = now() + (opts.delay || 0);
      const n = noiseSrc(1.1);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass';
      f.frequency.setValueAtTime(freq, t0);
      f.frequency.exponentialRampToValueAtTime(freq * 0.35, t0 + 0.1);
      const g = ctx.createGain(); n.connect(f); f.connect(g);
      env(g, t0, 0.003, pk, 0.1);
      out(g, busSfx, { vol: 1, pan: opts.pan, rev: 0.12 });
      n.start(t0); n.stop(t0 + 0.16);
      track(n, 0.16);
    };
  }

  function beep(freq, dur, type, pk) {
    return function (opts) {
      const t0 = now() + (opts.delay || 0);
      const o = ctx.createOscillator(); o.type = type || 'square'; o.frequency.value = freq * (opts.rate || 1);
      const g = ctx.createGain(); o.connect(g);
      env(g, t0, 0.004, pk === undefined ? 0.2 : pk, dur || 0.08);
      out(g, busSfx, { vol: 1, pan: opts.pan });
      o.start(t0); o.stop(t0 + (dur || 0.08) + 0.02);
      track(o, (dur || 0.08) + 0.05);
    };
  }

  function explosion(opts) {
    const t0 = now() + (opts.delay || 0);
    // 低频冲击
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(120, t0);
    o.frequency.exponentialRampToValueAtTime(22, t0 + 0.9);
    const ws = shaper(2.4);
    const g = ctx.createGain();
    o.connect(ws); ws.connect(g);
    env(g, t0, 0.006, 1.0, 1.1);
    out(g, busSfx, { vol: 1, pan: opts.pan, rev: 0.7 });
    o.start(t0); o.stop(t0 + 1.3);
    // 噪声爆炸
    const n = noiseSrc(0.7);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(5200, t0);
    f.frequency.exponentialRampToValueAtTime(180, t0 + 0.85);
    const g2 = ctx.createGain(); n.connect(f); f.connect(g2);
    env(g2, t0, 0.004, 0.95, 0.9);
    out(g2, busSfx, { vol: 1, pan: opts.pan, rev: 0.8 });
    n.start(t0); n.stop(t0 + 1.0);
    // 碎片
    for (let i = 0; i < 5; i++) {
      const d = 0.05 + Math.random() * 0.5;
      const nn = noiseSrc(1.4);
      const ff = ctx.createBiquadFilter(); ff.type = 'bandpass'; ff.frequency.value = 1200 + Math.random() * 2600; ff.Q.value = 4;
      const gg = ctx.createGain(); nn.connect(ff); ff.connect(gg);
      env(gg, t0 + d, 0.002, 0.16, 0.09);
      out(gg, busSfx, { vol: 1, pan: (Math.random() * 2 - 1) * 0.6, rev: 0.4 });
      nn.start(t0 + d); nn.stop(t0 + d + 0.16);
    }
    track(o, 1.3);
  }

  function flashbang(opts) {
    const t0 = now() + (opts.delay || 0);
    const n = noiseSrc(0.9);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.8;
    const g = ctx.createGain(); n.connect(f); f.connect(g);
    env(g, t0, 0.001, 1.0, 0.3);
    out(g, busSfx, { vol: 1, pan: opts.pan, rev: 0.6 });
    n.start(t0); n.stop(t0 + 0.4);
    // 耳鸣
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 4200;
    const g2 = ctx.createGain(); o.connect(g2);
    g2.gain.setValueAtTime(0.0001, t0 + 0.05);
    g2.gain.linearRampToValueAtTime(0.16, t0 + 0.15);
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.4);
    out(g2, busSfx, { vol: 1, pan: 0 });
    o.start(t0); o.stop(t0 + 2.5);
    track(o, 2.5);
  }

  function growl(opts) {
    const t0 = now() + (opts.delay || 0);
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(70 + Math.random() * 30, t0);
    o.frequency.linearRampToValueAtTime(48 + Math.random() * 20, t0 + 0.7);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 6;
    const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 17;
    const lg = ctx.createGain(); lg.gain.value = 90;
    lfo.connect(lg); lg.connect(o.frequency);
    const g = ctx.createGain(); o.connect(f); f.connect(g);
    env(g, t0, 0.09, 0.34, 0.75);
    out(g, busSfx, { vol: 1, pan: opts.pan, rev: 0.45 });
    o.start(t0); lfo.start(t0); o.stop(t0 + 1.0); lfo.stop(t0 + 1.0);
    track(o, 1.0);
  }

  function uiTick(kind) {
    return function (opts) {
      const t0 = now() + (opts.delay || 0);
      const conf = {
        click: { f: 1150, d: 0.05, p: 0.15, type: 'square' },
        hover: { f: 720, d: 0.03, p: 0.07, type: 'sine' },
        back: { f: 480, d: 0.09, p: 0.14, type: 'triangle' },
        error: { f: 180, d: 0.18, p: 0.24, type: 'square' },
        buy: { f: 900, d: 0.1, p: 0.2, type: 'triangle' },
        kill: { f: 1580, d: 0.07, p: 0.2, type: 'sine' },
        multi: { f: 2100, d: 0.12, p: 0.22, type: 'triangle' },
        round: { f: 320, d: 0.4, p: 0.3, type: 'triangle' },
        win: { f: 660, d: 0.5, p: 0.26, type: 'triangle' },
        lose: { f: 220, d: 0.6, p: 0.26, type: 'sine' },
        respawn: { f: 520, d: 0.25, p: 0.18, type: 'sine' }
      }[kind];
      const o = ctx.createOscillator(); o.type = conf.type;
      o.frequency.setValueAtTime(conf.f, t0);
      if (kind === 'win') o.frequency.linearRampToValueAtTime(conf.f * 1.5, t0 + 0.25);
      if (kind === 'lose') o.frequency.linearRampToValueAtTime(conf.f * 0.6, t0 + 0.4);
      const g = ctx.createGain(); o.connect(g);
      env(g, t0, 0.003, conf.p, conf.d);
      out(g, busUi, { vol: 1, pan: 0 });
      o.start(t0); o.stop(t0 + conf.d + 0.05);
      track(o, conf.d);
    };
  }

  /* ---------------------------------------------------------------- 音效表 */
  const S = {
    rifle_fire: shot({ low: 108, body: 0.72, bright: 3000, noise: 0.95, ndec: 0.1, ldec: 0.13, tail: 0.36, q: 1.0, drive: 2.0, click: 1 }),
    rifle_fire_suppressed: shot({ low: 78, body: 0.42, bright: 1300, noise: 0.52, ndec: 0.07, ldec: 0.09, tail: 0.22, q: 0.9, hp: 300, drive: 1.2, click: 0.5 }),
    sniper_fire: shot({ low: 86, body: 0.95, bright: 2400, noise: 1.0, ndec: 0.2, ldec: 0.3, tail: 0.7, q: 0.8, drive: 2.6, click: 1, rev: 0.9 }),
    shotgun_fire: shot({ low: 96, body: 1.0, bright: 1700, noise: 1.0, ndec: 0.22, ldec: 0.26, tail: 0.55, q: 0.65, drive: 2.8, click: 0.8, rev: 0.7 }),
    smg_fire: shot({ low: 135, body: 0.5, bright: 3600, noise: 0.8, ndec: 0.07, ldec: 0.08, tail: 0.26, q: 1.4, drive: 1.6, click: 1.2 }),
    pistol_fire: shot({ low: 150, body: 0.55, bright: 3200, noise: 0.78, ndec: 0.09, ldec: 0.1, tail: 0.3, q: 1.2, drive: 1.8, click: 1.1 }),
    lmg_fire: shot({ low: 100, body: 0.9, bright: 2800, noise: 1.0, ndec: 0.12, ldec: 0.16, tail: 0.45, q: 0.95, drive: 2.3, click: 0.9 }),
    heavy_fire: shot({ low: 66, body: 1.1, bright: 2100, noise: 1.0, ndec: 0.26, ldec: 0.34, tail: 0.8, q: 0.7, drive: 3.0, click: 1 }),

    knife_swing: impact(1600, 0.14, 0.24, 'bandpass'),
    knife_hit: impact(700, 0.1, 0.4, 'lowpass'),
    knife_hit_wall: impact(4200, 0.09, 0.3, 'bandpass'),
    dry_fire: beep(1900, 0.03, 'square', 0.12),
    reload_out: mech('out'), reload_in: mech('in'), reload_bolt: mech('bolt'),
    reload_charge: mech('charge'), weapon_draw: mech('draw'), weapon_switch: mech('draw'),
    ads_in: beep(1500, 0.04, 'sine', 0.07), ads_out: beep(1200, 0.04, 'sine', 0.06),

    hit_flesh: impact(520, 0.11, 0.42, 'lowpass'),
    hit_helmet: impact(2600, 0.07, 0.3, 'bandpass'),
    hit_metal: impact(4200, 0.09, 0.3, 'bandpass'),
    hit_concrete: impact(1800, 0.1, 0.3, 'bandpass'),
    hit_wood: impact(900, 0.12, 0.3, 'bandpass'),
    hit_glass: impact(5200, 0.14, 0.32, 'highpass'),
    hit_water: impact(1400, 0.18, 0.24, 'lowpass'),
    headshot_ping: beep(2450, 0.13, 'triangle', 0.24),
    hitmarker: beep(1750, 0.035, 'square', 0.1),
    whizz: uiTick('hover'),

    footstep_concrete: footstep(900, 0.22),
    footstep_sand: footstep(430, 0.2),
    footstep_metal: footstep(1500, 0.2),
    footstep_grass: footstep(620, 0.18),
    jump: impact(500, 0.1, 0.16, 'lowpass'),
    land: impact(340, 0.14, 0.26, 'lowpass'),
    land_hard: impact(260, 0.2, 0.4, 'lowpass'),
    crouch: mech('out'), slide: impact(700, 0.16, 0.2, 'lowpass'),

    explosion: explosion,
    grenade_pin: beep(1400, 0.04, 'square', 0.14),
    grenade_bounce: impact(1100, 0.09, 0.22, 'bandpass'),
    flash_bang: flashbang,
    smoke_pop: impact(700, 0.3, 0.3, 'lowpass'),

    bomb_plant: mech('charge'), bomb_beep: beep(1600, 0.06, 'square', 0.2),
    bomb_explode: explosion, defuse_tick: beep(900, 0.05, 'square', 0.14), defuse_done: uiTick('win'),

    zombie_growl: growl, zombie_attack: impact(400, 0.14, 0.4, 'lowpass'),
    zombie_death: growl, zombie_infect: impact(300, 0.35, 0.5, 'lowpass'),
    heartbeat_low: beep(58, 0.16, 'sine', 0.34),

    ui_click: uiTick('click'), ui_hover: uiTick('hover'), ui_back: uiTick('back'), ui_error: uiTick('error'),
    buy: uiTick('buy'), kill_confirm: uiTick('kill'), multi_kill: uiTick('multi'),
    round_start: uiTick('round'), round_win: uiTick('win'), round_lose: uiTick('lose'),
    respawn: uiTick('respawn'), spawn_protect: uiTick('click')
  };

  /* ---------------------------------------------------------------- 播放 */
  function play(name, opts) {
    if (!ensure() || muted) return;
    opts = opts || {};
    if (ctx.state === 'suspended') { ctx.resume().catch(() => {}); }
    const fn = S[name] || S.ui_click;
    try { fn(opts); } catch (e) { /* 单点失败不影响游戏 */ }
  }

  function playAt(name, pos, opts) {
    if (!ensure() || !pos) return play(name, opts);
    opts = opts || {};
    const dx = pos.x - listener.x, dy = pos.y - listener.y, dz = pos.z - listener.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist > 62) return;
    const att = 1 / (1 + dist * 0.085);
    // 左右声像：听者朝向与声源方向的叉积
    const rx = -listener.fz, rz = listener.fx; // 右向量
    const pan = dist < 0.6 ? 0 : Math.max(-1, Math.min(1, (dx * rx + dz * rz) / Math.max(1.2, dist) * 1.15));
    const o = Object.assign({}, opts);
    o.vol = (opts.vol === undefined ? 1 : opts.vol) * att;
    o.pan = pan;
    if (o.rate === undefined) o.rate = 1;
    play(name, o);
  }

  /* ---------------------------------------------------------------- 循环音 */
  const loops = [];
  function startLoop(name, opts) {
    if (!ensure() || muted) return null;
    const t0 = now();
    const n = noiseSrc(0.8);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = name === 'fire_loop' ? 900 : 1200; f.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    n.connect(f); f.connect(g); g.connect(busSfx);
    g.gain.linearRampToValueAtTime((opts && opts.vol) || 0.18, t0 + 0.4);
    n.start(t0);
    const h = { n, g, name };
    loops.push(h);
    return h;
  }
  function stopLoop(h) {
    if (!h || !h.g) return;
    try {
      h.g.gain.cancelScheduledValues(now());
      h.g.gain.setTargetAtTime(0.0001, now(), 0.08);
      h.n.stop(now() + 0.4);
    } catch (e) {}
    const i = loops.indexOf(h); if (i >= 0) loops.splice(i, 1);
  }

  /* ---------------------------------------------------------------- 氛围音乐 */
  let music = null, musicName = null, intensity = 0;
  const TRACKS = {
    menu: { root: 55, fifth: 82.5, cutoff: 420, beat: 1.1, pulse: 0.25, wave: 'sawtooth' },
    combat: { root: 49, fifth: 73.4, cutoff: 620, beat: 0.62, pulse: 0.55, wave: 'sawtooth' },
    tension: { root: 58, fifth: 87, cutoff: 380, beat: 0.86, pulse: 0.4, wave: 'triangle' },
    zombie: { root: 41, fifth: 61.5, cutoff: 300, beat: 0.95, pulse: 0.5, wave: 'sawtooth' }
  };
  function startMusic(name) {
    if (!ensure()) return;
    if (musicName === name && music) return;
    stopMusic(0.8);
    const cfg = TRACKS[name] || TRACKS.menu;
    musicName = name;
    const t0 = now();
    const g = ctx.createGain(); g.gain.value = 0.0001;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cfg.cutoff; lp.Q.value = 3;
    lp.connect(g); g.connect(busMusic);
    const oscs = [];
    [cfg.root, cfg.fifth, cfg.root * 2.005].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 2 ? 'sine' : cfg.wave;
      o.frequency.value = f;
      o.detune.value = (i - 1) * 6;
      const og = ctx.createGain(); og.gain.value = i === 2 ? 0.14 : 0.3;
      o.connect(og); og.connect(lp); o.start(t0);
      oscs.push(o);
    });
    // 缓慢滤波 LFO
    const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.06;
    const lg = ctx.createGain(); lg.gain.value = cfg.cutoff * 0.5;
    lfo.connect(lg); lg.connect(lp.frequency); lfo.start(t0);
    g.gain.linearRampToValueAtTime(vol.music * 0.55, t0 + 2.2);
    music = { g, lp, oscs, lfo, cfg, nextBeat: t0 + cfg.beat, beat: cfg.beat };
  }
  function stopMusic(fade) {
    if (!music) { musicName = null; return; }
    const m = music; music = null; musicName = null;
    const t = now(), f = Math.max(0.05, fade === undefined ? 0.6 : fade);
    try {
      m.g.gain.cancelScheduledValues(t);
      m.g.gain.setValueAtTime(m.g.gain.value, t);
      m.g.gain.linearRampToValueAtTime(0.0001, t + f);
      m.oscs.forEach(o => o.stop(t + f + 0.1));
      m.lfo.stop(t + f + 0.1);
    } catch (e) {}
    busMusic.gain.setTargetAtTime(vol.music, t, 0.2);
  }
  function musicPulse() {
    if (!music || !ready) return;
    const t0 = now() + 0.02;
    const cfg = music.cfg;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(cfg.root * 1.6, t0);
    o.frequency.exponentialRampToValueAtTime(cfg.root * 0.7, t0 + 0.16);
    const g = ctx.createGain(); o.connect(g); g.connect(busMusic);
    env(g, t0, 0.005, cfg.pulse * (0.5 + intensity * 0.9), 0.22);
    o.start(t0); o.stop(t0 + 0.3);
    // 高频噪点打击
    if (ctx && intensity > 0.25) {
      const n = noiseSrc(1.3);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 4200; f.Q.value = 2;
      const g2 = ctx.createGain(); n.connect(f); f.connect(g2); g2.connect(busMusic);
      env(g2, t0, 0.002, 0.05 + intensity * 0.1, 0.09);
      n.start(t0); n.stop(t0 + 0.16);
    }
  }

  /* ---------------------------------------------------------------- 公共 API */
  const SFX = {
    init() { ensure(); },
    unlock() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    isReady() { return ready; },
    setVolume(bus, v) {
      vol[bus] = Math.max(0, Math.min(1, v));
      if (!ready) return;
      const t = now();
      if (bus === 'master') master.gain.setTargetAtTime(muted ? 0 : vol.master, t, 0.05);
      if (bus === 'sfx') busSfx.gain.setTargetAtTime(vol.sfx, t, 0.05);
      if (bus === 'ui') busUi.gain.setTargetAtTime(vol.ui, t, 0.05);
      if (bus === 'music') busMusic.gain.setTargetAtTime(vol.music, t, 0.05);
      if (bus === 'ambient') busAmb.gain.setTargetAtTime(vol.ambient, t, 0.05);
    },
    getVolume(bus) { return vol[bus] === undefined ? 1 : vol[bus]; },
    setMuted(m) {
      muted = !!m;
      if (ready) master.gain.setTargetAtTime(muted ? 0 : vol.master, now(), 0.04);
    },
    isMuted() { return muted; },
    play, playAt,
    setListener(pos, forward) {
      if (pos) { listener.x = pos.x; listener.y = pos.y; listener.z = pos.z; }
      if (forward) { listener.fx = forward.x; listener.fy = forward.y; listener.fz = forward.z; }
      if (ready && ctx.listener && ctx.listener.positionX) {
        try {
          ctx.listener.positionX.value = listener.x;
          ctx.listener.positionY.value = listener.y;
          ctx.listener.positionZ.value = listener.z;
        } catch (e) {}
      }
    },
    startLoop, stopLoop, startMusic, stopMusic,
    setIntensity(x) { intensity = Math.max(0, Math.min(1, x)); if (music && ready) music.lp.frequency.setTargetAtTime(music.cfg.cutoff * (0.75 + intensity * 0.9), now(), 0.4); },
    currentMusic() { return musicName; },
    tick(dt) {
      if (!ready || !music) return;
      const t = now();
      if (t > music.nextBeat) {
        musicPulse();
        music.nextBeat = t + music.beat * (musicName === 'combat' ? (1 - intensity * 0.25) : 1);
      }
    }
  };

  window.SFX = SFX;
})();
