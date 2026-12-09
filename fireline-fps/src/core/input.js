/* ==========================================================================
   FIRELINE · core/input.js  —  键鼠输入 / 指针锁定
   ========================================================================== */
(function () {
  'use strict';

  const Input = {
    canvas: null,
    keys: Object.create(null),
    pressedSet: Object.create(null),
    releasedSet: Object.create(null),
    mouse: { left: false, right: false, middle: false },
    mousePressed: { left: false, right: false, middle: false },
    dx: 0, dy: 0, wheel: 0,
    locked: false,
    enabled: true,
    sensitivity: 1.15,
    invertY: false,
    _handlers: Object.create(null),
    _blockKeys: new Set(['Tab', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Escape']),

    init(canvas) {
      this.canvas = canvas;
      const onKeyDown = (e) => {
        if (this._blockKeys.has(e.code) && this.locked) e.preventDefault();
        if (!this.enabled) return;
        if (!this.keys[e.code]) this.pressedSet[e.code] = true;
        this.keys[e.code] = true;
        this._emit('keydown', e);
        if (e.code === 'Tab') e.preventDefault();
      };
      const onKeyUp = (e) => {
        this.keys[e.code] = false;
        this.releasedSet[e.code] = true;
        this._emit('keyup', e);
      };
      window.addEventListener('keydown', onKeyDown, { passive: false });
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', () => { this.keys = Object.create(null); this.mouse.left = this.mouse.right = false; });

      document.addEventListener('mousemove', (e) => {
        if (!this.locked || !this.enabled) return;
        this.dx += e.movementX || 0;
        this.dy += e.movementY || 0;
      });
      document.addEventListener('mousedown', (e) => {
        if (!this.locked) return;
        if (e.button === 0) { this.mouse.left = true; this.mousePressed.left = true; }
        if (e.button === 2) { this.mouse.right = true; this.mousePressed.right = true; }
        if (e.button === 1) { this.mouse.middle = true; this.mousePressed.middle = true; }
        this._emit('mousedown', e);
      });
      document.addEventListener('mouseup', (e) => {
        if (e.button === 0) this.mouse.left = false;
        if (e.button === 2) this.mouse.right = false;
        if (e.button === 1) this.mouse.middle = false;
        this._emit('mouseup', e);
      });
      document.addEventListener('contextmenu', (e) => { if (this.locked) e.preventDefault(); });
      window.addEventListener('wheel', (e) => { if (this.locked) { this.wheel += e.deltaY; e.preventDefault(); } }, { passive: false });

      document.addEventListener('pointerlockchange', () => {
        this.locked = document.pointerLockElement === this.canvas;
        if (!this.locked) { this.mouse.left = this.mouse.right = false; }
        this._emit('lockchange', this.locked);
      });
      document.addEventListener('pointerlockerror', () => { this._emit('lockerror'); });
      return this;
    },

    on(ev, fn) { (this._handlers[ev] || (this._handlers[ev] = [])).push(fn); },
    _emit(ev, arg) { const a = this._handlers[ev]; if (a) for (let i = 0; i < a.length; i++) a[i](arg); },

    lock() {
      if (!this.canvas || this.locked) return;
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    },
    unlock() { if (document.pointerLockElement) document.exitPointerLock(); },

    down(code) { return !!this.keys[code]; },
    pressed(code) { return !!this.pressedSet[code]; },
    released(code) { return !!this.releasedSet[code]; },
    anyPressed(...codes) { for (const c of codes) if (this.pressedSet[c]) return true; return false; },

    /** 取走累积的鼠标位移（已乘灵敏度） */
    consumeLook(scale) {
      const s = (scale === undefined ? this.sensitivity : scale) * 0.0022;
      const out = { x: this.dx * s, y: this.dy * s * (this.invertY ? -1 : 1) };
      this.dx = 0; this.dy = 0;
      return out;
    },
    consumeWheel() { const w = this.wheel; this.wheel = 0; return w; },

    endFrame() {
      this.pressedSet = Object.create(null);
      this.releasedSet = Object.create(null);
      this.mousePressed.left = this.mousePressed.right = this.mousePressed.middle = false;
    }
  };

  window.Input = Input;
})();
