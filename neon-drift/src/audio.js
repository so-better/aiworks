/* ============================================================
   AUDIO — fully procedural engine, tyres, wind and synthwave score
   ============================================================ */

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.muted = false;
    this.musicOn = true;
    this.masterVolume = 0.85;
    this.musicVolume = 0.7;
    this.musicTimer = null;
    this.step = 0;
    this.nextTime = 0;
    this.musicGain = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.masterVolume;
    this.master.connect(ctx.destination);

    // shared noise
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;

    this.buildEngine();
    this.ready = true;
    if (this.musicOn) this.startMusic();
  }

  setMuted(m) {
    this.muted = m;
    this.applyVolume();
  }

  /* 0..1 master volume, independent of the mute flag */
  setVolume(v) {
    this.masterVolume = Math.max(0, Math.min(1, v));
    this.applyVolume();
  }

  applyVolume() {
    if (!this.master || !this.ctx) return;
    const target = this.muted ? 0 : this.masterVolume * 0.85;
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  }

  setMusicVolume(v) {
    this.musicVolume = Math.max(0, Math.min(1, v));
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(0.16 * this.musicVolume, this.ctx.currentTime, 0.08);
    }
  }

  /* gear change blip — a soft mechanical click, not a musical tone */
  shift(up = true) {
    if (!this.ready) return;
    this.noiseBurst({ dur: 0.055, gain: 0.05, type: 'bandpass', freq: up ? 2400 : 1600, q: 2.4 });
    if (up) this.tone(520, 0.06, 'square', 0.02);
  }

  buildEngine() {
    const ctx = this.ctx;
    const bus = ctx.createGain();
    bus.gain.value = 0.55;
    bus.connect(this.master);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 600;
    filter.Q.value = 5;
    filter.connect(bus);

    const o1 = ctx.createOscillator(); o1.type = 'sawtooth';
    const o2 = ctx.createOscillator(); o2.type = 'square';
    const o3 = ctx.createOscillator(); o3.type = 'sine';
    const g1 = ctx.createGain(); g1.gain.value = 0.16;
    const g2 = ctx.createGain(); g2.gain.value = 0.07;
    const g3 = ctx.createGain(); g3.gain.value = 0.24;
    o1.connect(g1).connect(filter);
    o2.connect(g2).connect(filter);
    o3.connect(g3).connect(filter);
    o1.start(); o2.start(); o3.start();
    this.engine = { o1, o2, o3, filter, bus, g1, g2 };

    // tyre screech
    const tyreSrc = ctx.createBufferSource();
    tyreSrc.buffer = this.noiseBuf; tyreSrc.loop = true;
    const tyreFilter = ctx.createBiquadFilter();
    tyreFilter.type = 'bandpass'; tyreFilter.frequency.value = 2100; tyreFilter.Q.value = 3.2;
    const tyreGain = ctx.createGain(); tyreGain.gain.value = 0;
    tyreSrc.connect(tyreFilter).connect(tyreGain).connect(this.master);
    tyreSrc.start();
    this.tyre = { gain: tyreGain, filter: tyreFilter };

    // wind
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.noiseBuf; windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass'; windFilter.frequency.value = 900;
    const windGain = ctx.createGain(); windGain.gain.value = 0;
    windSrc.connect(windFilter).connect(windGain).connect(this.master);
    windSrc.start();
    this.wind = { gain: windGain, filter: windFilter };

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.5;
    this.musicGain.connect(this.master);
  }

  update({ speed = 0, throttle = 0, drifting = false, boosting = false } = {}) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const ratio = Math.min(speed / 110, 1);
    const f = 46 + ratio * 165 + throttle * 8;
    const set = (p, v, tc = 0.06) => p.setTargetAtTime(v, t, tc);
    this.engine.o1.frequency.setTargetAtTime(f, t, 0.05);
    this.engine.o2.frequency.setTargetAtTime(f * 1.005 + 2, t, 0.05);
    this.engine.o3.frequency.setTargetAtTime(f * 0.5, t, 0.05);
    this.engine.filter.frequency.setTargetAtTime(360 + ratio * 2600 + throttle * 500, t, 0.08);
    set(this.engine.bus.gain, 0.36 + throttle * 0.3, 0.08);
    this.engine.g1.gain.setTargetAtTime(0.13 + throttle * 0.1, t, 0.08);
    set(this.tyre.gain.gain, drifting ? 0.11 : 0, 0.07);
    this.tyre.filter.frequency.setTargetAtTime(1900 + ratio * 900, t, 0.1);
    set(this.wind.gain.gain, 0.012 + ratio * ratio * 0.1, 0.15);
    if (boosting) {
      this.engine.filter.frequency.setTargetAtTime(3800, t, 0.05);
      this.engine.bus.gain.setTargetAtTime(0.6, t, 0.05);
    }
  }

  tone(freq, dur = 0.4, type = 'triangle', gain = 0.2, when = 0, sweep = null) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (sweep) o.frequency.exponentialRampToValueAtTime(Math.max(20, sweep), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  noiseBurst({ dur = 0.3, gain = 0.2, type = 'bandpass', freq = 1600, q = 1, sweep = null, when = 0 } = {}) {
    if (!this.ready) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = type; flt.frequency.setValueAtTime(freq, t); flt.Q.value = q;
    if (sweep) flt.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt).connect(g).connect(this.master);
    src.start(t); src.stop(t + dur + 0.05);
  }

  countdown(n) {
    if (n <= 0) { this.tone(1320, 0.55, 'square', 0.18); this.tone(660, 0.55, 'triangle', 0.14); }
    else this.tone(n === 1 ? 880 : 440, 0.22, 'square', 0.14);
  }

  impact(power = 1) {
    this.noiseBurst({ dur: 0.26, gain: 0.16 * power, type: 'lowpass', freq: 900, sweep: 180 });
    this.tone(70, 0.22, 'sine', 0.16 * power, 0, 38);
  }

  boost() {
    this.noiseBurst({ dur: 0.55, gain: 0.16, type: 'bandpass', freq: 500, q: 1.6, sweep: 3800 });
    this.tone(180, 0.4, 'sawtooth', 0.06, 0, 420);
  }

  driftReward(level = 1) {
    const base = level > 1 ? 880 : 660;
    this.tone(base, 0.16, 'triangle', 0.1, 0);
    this.tone(base * 1.5, 0.22, 'triangle', 0.08, 0.07);
    if (level > 1) this.tone(base * 2, 0.3, 'sine', 0.07, 0.14);
  }

  ui() { this.tone(520, 0.06, 'square', 0.05); }

  startMusic() {
    if (!this.ready || this.musicTimer) return;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.musicTimer = setInterval(() => this.scheduleMusic(), 40);
  }

  stopMusic() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  scheduleMusic() {
    if (!this.ready) return;
    const ctx = this.ctx;
    const bpm = 116;
    const sixteenth = 60 / bpm / 4;
    while (this.nextTime < ctx.currentTime + 0.18) {
      this.playStep(this.step, this.nextTime, sixteenth);
      this.step = (this.step + 1) % 64;
      this.nextTime += sixteenth;
    }
  }

  playStep(step, when, sixteenth) {
    const ctx = this.ctx;
    const bar = Math.floor(step / 16) % 4;
    const roots = [55, 43.65, 65.41, 49.0]; // A F C G
    const root = roots[bar];
    const chord = [1, 1.2, 1.5, 2];
    const st = step % 16;
    const g = this.musicGain;

    const osc = (freq, dur, type, gain, at, filterFreq = 2400, detune = 0) => {
      const t = when + at;
      const o = ctx.createOscillator();
      const gg = ctx.createGain();
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = filterFreq;
      o.type = type; o.frequency.value = freq; o.detune.value = detune;
      gg.gain.setValueAtTime(0.0001, t);
      gg.gain.exponentialRampToValueAtTime(gain, t + 0.012);
      gg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(f).connect(gg).connect(g);
      o.start(t); o.stop(t + dur + 0.05);
    };

    // kick
    if (st % 8 === 0 || st === 12) {
      const t = when;
      const o = ctx.createOscillator();
      const gg = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(130, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
      gg.gain.setValueAtTime(0.32, t);
      gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(gg).connect(g);
      o.start(t); o.stop(t + 0.23);
    }
    // snare
    if (st === 4 || st === 12) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.8;
      const gg = ctx.createGain();
      gg.gain.setValueAtTime(0.1, when);
      gg.gain.exponentialRampToValueAtTime(0.0001, when + 0.14);
      src.connect(f).connect(gg).connect(g);
      src.start(when); src.stop(when + 0.16);
    }
    // hats
    if (st % 4 === 2) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7200;
      const gg = ctx.createGain();
      gg.gain.setValueAtTime(0.035, when);
      gg.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
      src.connect(f).connect(gg).connect(g);
      src.start(when); src.stop(when + 0.06);
    }
    // bass on 8ths
    if (st % 2 === 0) {
      osc(root * 2, sixteenth * 1.5, 'sawtooth', 0.075, 0, 420);
    }
    // arpeggio
    const arp = chord[st % 4] * 4;
    osc(root * arp, sixteenth * 1.1, 'triangle', 0.028, 0, 3200);
    // pad at bar start
    if (st === 0) {
      for (const mult of [2, 2.5, 3]) {
        osc(root * mult, sixteenth * 16, 'sawtooth', 0.012, 0, 700, mult > 2 ? 6 : -6);
      }
    }
  }
}
