/* ==========================================================================
   FIRELINE · world/maps.js
   两张手工排布的战术地图：沙丘基地（烈日/石墙） · 夜港仓库（雨夜/集装箱）
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;
  const C = window.Collide;

  const geoCache = new Map();
  function boxGeo(w, h, d) {
    const k = w.toFixed(2) + '|' + h.toFixed(2) + '|' + d.toFixed(2);
    let g = geoCache.get(k);
    if (!g) { g = new THREE.BoxGeometry(w, h, d); geoCache.set(k, g); }
    return g;
  }
  function planeGeo(w, h) {
    const k = 'p' + w.toFixed(2) + '|' + h.toFixed(2);
    let g = geoCache.get(k);
    if (!g) { g = new THREE.PlaneGeometry(w, h); geoCache.set(k, g); }
    return g;
  }

  /* ------------------------------------------------------------------ 构建器 */
  function Builder(scene, theme) {
    this.scene = scene;
    this.M = window.MAT.forTheme(theme);
    this.group = new THREE.Group();
    scene.add(this.group);
    this.lights = [];
    this.animated = [];
  }
  Builder.prototype = {
    /** 通用盒体 */
    box(x, y, z, w, h, d, mat, opt) {
      opt = opt || {};
      const m = new THREE.Mesh(boxGeo(w, h, d), typeof mat === 'string' ? this.M[mat] : mat);
      m.position.set(x, y + h / 2, z);
      if (opt.yaw) m.rotation.y = opt.yaw;
      m.castShadow = opt.shadow !== false;
      m.receiveShadow = opt.receive !== false;
      this.group.add(m);
      if (opt.collide !== false) {
        C.addBox({
          pos: [x, y + h / 2, z], size: [w, h, d], yaw: opt.yaw || 0,
          tag: opt.tag || (typeof mat === 'string' ? mat : 'concrete'),
          penetrable: !!opt.penetrable,
          thickness: opt.thickness || (opt.penetrable ? 0.22 : 0.5),
          solid: opt.solid !== false
        });
      }
      return m;
    },
    /** 无碰撞装饰体 */
    deco(x, y, z, w, h, d, mat, yaw) {
      return this.box(x, y, z, w, h, d, mat, { collide: false, yaw, shadow: true });
    },
    /** 墙：以中心与长度描述，厚度固定 */
    wall(cx, cz, len, h, thick, mat, yaw, y0, opt) {
      opt = opt || {};
      const m = this.box(cx, y0 === undefined ? 0 : y0, cz, len, h, thick, mat, Object.assign({ yaw }, opt));
      return m;
    },
    /** 带门洞的墙（沿 X 轴方向，yaw 可旋转） */
    wallWithDoor(cx, cz, len, h, thick, mat, doorAt, doorW, doorH, yaw, y0) {
      y0 = y0 || 0;
      const half = len / 2;
      const dL = doorAt - doorW / 2, dR = doorAt + doorW / 2;
      // 左段
      const lw = dL + half;
      if (lw > 0.05) this.box(cx + (dL - half) / 2 * Math.cos(yaw), y0, cz - (dL - half) / 2 * Math.sin(yaw), lw, h, thick, mat, { yaw });
      // 右段
      const rw = half - dR;
      if (rw > 0.05) this.box(cx + (half + dR) / 2 * Math.cos(yaw), y0, cz - (half + dR) / 2 * Math.sin(yaw), rw, h, thick, mat, { yaw });
      // 门楣
      if (h > doorH) {
        this.box(cx + doorAt * Math.cos(yaw), y0 + doorH, cz - doorAt * Math.sin(yaw), doorW, h - doorH, thick, mat, { yaw });
      }
    },
    /** 台阶（自动生成碰撞） */
    stairs(x, z, w, rise, run, steps, mat, dir) {
      // dir: 1 = 沿 +z 向上, -1 = 沿 -z 向上
      for (let i = 0; i < steps; i++) {
        const h = rise * (i + 1);
        const zz = z + dir * (run * i + run / 2);
        this.box(x, 0, zz, w, h, run, mat);
      }
    },
    /** 集装箱 */
    container(x, z, yaw, stacked) {
      const mats = ['containerA', 'containerB', 'containerC'];
      const mat = mats[Math.floor(Math.random() * mats.length)] || 'metal';
      const w = 6.1, h = 2.6, d = 2.44;
      const lay = stacked || 1;
      for (let i = 0; i < lay; i++) {
        this.box(x, i * h, z, w, h, d, mat, { yaw, tag: 'metal' });
      }
      return { x, z, h: h * lay };
    },
    /** 木箱堆 */
    crates(x, z, n, size, yaw) {
      size = size || 1.1;
      const g = [];
      for (let i = 0; i < n; i++) {
        const dx = (i % 2) * (size + 0.06) - size * 0.5;
        const dz = Math.floor(i / 2) * (size + 0.06);
        const s = size * U.rnd(0.92, 1.05);
        this.box(x + dx, 0, z + dz, s, s, s, 'wood', { yaw: (yaw || 0) + U.rnd(-0.16, 0.16), tag: 'wood', penetrable: true, thickness: 0.24 });
        g.push([x + dx, z + dz]);
      }
      return g;
    },
    /** 沙袋掩体 */
    sandbags(x, z, len, yaw, layers) {
      layers = layers || 3;
      for (let l = 0; l < layers; l++) {
        this.box(x, l * 0.34, z, len - l * 0.14, 0.36, 0.62, 'sandbag', { yaw, tag: 'sandbag' });
      }
    },
    /** 油桶 */
    barrel(x, z, color) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 14), this.M.metalDark);
      m.position.set(x, 0.55, z);
      m.castShadow = true; m.receiveShadow = true;
      this.group.add(m);
      // 桶盖高光
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 14), this.M.metal);
      lid.position.set(x, 1.12, z); this.group.add(lid);
      C.addBox({ pos: [x, 0.55, z], size: [0.84, 1.1, 0.84], tag: 'metal', thickness: 0.12 });
      return m;
    },
    /** 灯柱（带光晕与体积感） */
    lamp(x, z, color, intensity, height, dist) {
      const h = height || 6;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, h, 8), this.M.metalDark);
      pole.position.set(x, h / 2, z); pole.castShadow = true;
      this.group.add(pole);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.42), this.M.metal);
      head.position.set(x, h, z);
      this.group.add(head);
      const bulbMat = new THREE.MeshStandardMaterial({
        color: color, emissive: color, emissiveIntensity: 4.2, roughness: 0.4
      });
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.06, 0.3), bulbMat);
      bulb.position.set(x, h - 0.1, z);
      this.group.add(bulb);
      const light = new THREE.PointLight(color, intensity || 8, dist || 22, 2.0);
      light.position.set(x, h - 0.25, z);
      this.group.add(light);
      // 光晕精灵
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: haloTexture(), color: color, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55
      }));
      halo.scale.set(3.4, 3.4, 1);
      halo.position.set(x, h - 0.2, z);
      this.group.add(halo);
      C.addBox({ pos: [x, h / 2, z], size: [0.24, h, 0.24], tag: 'metal' });
      this.lights.push(light);
      return light;
    },
    /** 霓虹招牌 */
    neon(x, y, z, w, h, color, yaw) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x111111, emissive: color, emissiveIntensity: 3.4, roughness: 0.3, side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(planeGeo(w, h), mat);
      mesh.position.set(x, y, z);
      if (yaw) mesh.rotation.y = yaw;
      this.group.add(mesh);
      const light = new THREE.PointLight(color, 4.5, 12, 2.2);
      light.position.set(x + Math.sin(yaw || 0) * -1.2, y, z + Math.cos(yaw || 0) * -1.2);
      this.group.add(light);
      this.lights.push(light);
      return light;
    },
    /** 棕榈树（沙漠装饰） */
    palm(x, z, h) {
      h = h || 7;
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a6647, roughness: 0.9 });
      const seg = 5;
      for (let i = 0; i < seg; i++) {
        const r = 0.22 - i * 0.02;
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r, h / seg, 7), trunkMat);
        m.position.set(x + Math.sin(i) * 0.1, h / seg * (i + 0.5), z + Math.cos(i) * 0.1);
        m.castShadow = true;
        this.group.add(m);
      }
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x4d6b39, roughness: 0.85, side: THREE.DoubleSide });
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.62), leafMat);
        leaf.position.set(x + Math.cos(a) * 1.15, h - 0.15, z + Math.sin(a) * 1.15);
        leaf.rotation.set(-0.42 + U.rnd(-0.1, 0.1), -a, 0.16);
        leaf.castShadow = true;
        this.group.add(leaf);
      }
      C.addBox({ pos: [x, h / 2, z], size: [0.5, h, 0.5], tag: 'wood' });
    },
    /** 管道 / 横梁 */
    pipe(x, y, z, len, r, mat, axis) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), this.M[mat] || this.M.metal);
      m.position.set(x, y, z);
      if (axis === 'x') m.rotation.z = Math.PI / 2;
      if (axis === 'z') m.rotation.x = Math.PI / 2;
      m.castShadow = true; m.receiveShadow = true;
      this.group.add(m);
      if (axis === 'x') C.addBox({ pos: [x, y, z], size: [len, r * 2, r * 2], tag: 'metal' });
      else if (axis === 'z') C.addBox({ pos: [x, y, z], size: [r * 2, r * 2, len], tag: 'metal' });
      else C.addBox({ pos: [x, y, z], size: [r * 2, len, r * 2], tag: 'metal' });
      return m;
    },
    /** 建筑：四面墙 + 可选屋顶，door 指定开口 */
    building(x, z, w, d, h, mat, doors, roof) {
      const t = 0.36;
      const doorsArr = doors || [];
      const has = (k) => doorsArr.indexOf(k) >= 0;
      // 南北墙（沿 X）
      [['s', z + d / 2], ['n', z - d / 2]].forEach(([k, zz]) => {
        if (has(k)) {
          const dw = 2.4;
          this.wallWithDoor(x, zz, w + t, h, t, mat, (k === 's' ? -0.1 : 0.1) * w * 0.35, dw, 2.3, 0, 0);
        } else {
          this.box(x, 0, zz, w + t, h, t, mat);
        }
      });
      // 东西墙（沿 Z）
      [['w', x - w / 2], ['e', x + w / 2]].forEach(([k, xx]) => {
        if (has(k)) {
          const dw = 2.4;
          this.wallWithDoor(xx, z, d, h, t, mat, (k === 'w' ? 0.1 : -0.1) * d * 0.5, dw, 2.3, Math.PI / 2, 0);
        } else {
          this.box(xx, 0, z, t, h, d, mat);
        }
      });
      if (roof !== false) {
        this.box(x, h, z, w + 0.8, 0.3, d + 0.8, 'concrete', { shadow: true });
      }
    }
  };

  let _halo = null;
  function haloTexture() {
    if (_halo) return _halo;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    _halo = new THREE.CanvasTexture(c);
    _halo.colorSpace = THREE.SRGBColorSpace;
    return _halo;
  }

  /* ------------------------------------------------------------------ 沙漠基地 */
  function buildDesert(scene, renderer) {
    const B = new Builder(scene, 'desert');
    const M = B.M;

    // 光照：烈日
    const hemi = new THREE.HemisphereLight(0xa9c6e8, 0x8a6a44, 0.62);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff0d2, 2.75);
    sun.position.set(-38, 52, 30);
    sun.castShadow = true;
    const sc = Engine.qualityCfg && Engine.qualityCfg.shadow ? Engine.qualityCfg.shadow : 2048;
    sun.shadow.mapSize.set(sc, sc);
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 190;
    sun.shadow.camera.left = -62; sun.shadow.camera.right = 62;
    sun.shadow.camera.top = 62; sun.shadow.camera.bottom = -62;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.035;
    scene.add(sun);
    scene.add(sun.target);
    sun.target.position.set(0, 0, 0);

    const amb = new THREE.AmbientLight(0xffe3bc, 0.14);
    scene.add(amb);

    // 地面
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(190, 190, 1, 1), M.ground);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    // 地面碰撞
    C.addBox({ pos: [0, -1, 0], size: [200, 2, 200], tag: 'sand' });

    // 远景沙丘
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      const r = U.rnd(74, 104);
      const m = new THREE.Mesh(new THREE.SphereGeometry(U.rnd(14, 22), 12, 8, 0, 6.3, 0, 1.2), M.ground);
      m.scale.y = 0.24;
      m.position.set(Math.cos(a) * r, -2, Math.sin(a) * r);
      m.receiveShadow = true;
      scene.add(m);
    }

    /* ---------------- 外围石墙 ---------------- */
    const W = 40;
    B.wall(0, -W, W * 2, 7, 1.2, 'stone');
    B.wall(0, W, W * 2, 7, 1.2, 'stone');
    B.wall(-W, 0, W * 2, 7, 1.2, 'stone', Math.PI / 2);
    B.wall(W, 0, W * 2, 7, 1.2, 'stone', Math.PI / 2);
    // 墙顶锯齿装饰
    for (let i = -9; i <= 9; i++) {
      if (Math.abs(i) % 2) continue;
      B.deco(i * 4.2, 7, -W, 2.2, 0.7, 1.5, 'stone2');
      B.deco(i * 4.2, 7, W, 2.2, 0.7, 1.5, 'stone2');
      B.deco(-W, 7, i * 4.2, 1.5, 0.7, 2.2, 'stone2');
      B.deco(W, 7, i * 4.2, 1.5, 0.7, 2.2, 'stone2');
    }

    /* ---------------- 出生区 ---------------- */
    // T 出生（南 z+32）
    B.box(-9, 0, 34, 10, 5.4, 0.5, 'stone2');
    B.box(9, 0, 34, 10, 5.4, 0.5, 'stone2');
    B.crates(-6, 31, 4, 1.1);
    B.barrel(6.5, 31.5);
    B.sandbags(0, 36, 5, 0);

    // CT 出生（北 z-32）
    B.box(-9, 0, -34, 10, 5.4, 0.5, 'stone2');
    B.box(9, 0, -34, 10, 5.4, 0.5, 'stone2');
    B.crates(5, -31, 3, 1.1);
    B.sandbags(-2, -36, 5, 0);

    /* ---------------- 中央建筑 ---------------- */
    B.building(0, -1, 15, 11, 4.6, 'stone', ['s', 'n', 'w', 'e'], true);
    // 内部掩体
    B.crates(-3, -2, 3, 1.05);
    B.crates(3.5, 1.5, 2, 1.05);
    // 屋顶护栏
    B.box(0, 4.6, -6.4, 15.4, 0.9, 0.3, 'stone2');
    B.box(0, 4.6, 4.4, 15.4, 0.9, 0.3, 'stone2');

    // 通往屋顶的楼梯（NPC 与玩家可上）
    B.stairs(9.7, 6.5, 2.2, 0.42, 0.6, 11, 'stone2', -1);

    /* ---------------- A 点（西北） ---------------- */
    const siteA = { x: -23, z: -19 };
    B.box(-27, 0, -19, 0.6, 3.2, 12, 'stone2');
    B.crates(-23, -16.5, 4, 1.15);
    B.crates(-20.5, -22, 3, 1.1);
    B.sandbags(-25.5, -14.5, 4.4, 0);
    B.sandbags(-19.5, -25, 4.4, Math.PI / 2);
    B.palm(-30, -24, 7.5);
    B.palm(-31.5, -13, 6.4);
    B.barrel(-21, -18);
    B.barrel(-21.9, -18.7);

    /* ---------------- B 点（东北） ---------------- */
    const siteB = { x: 23, z: -18 };
    B.box(27, 0, -18, 0.6, 3.2, 12, 'stone2');
    B.crates(21, -14.5, 4, 1.15);
    B.crates(25, -21, 3, 1.1);
    B.sandbags(19.5, -24, 4.4, Math.PI / 2);
    B.sandbags(26, -11, 4.4, 0);
    B.box(23, 0, -26, 8, 2.2, 0.7, 'stone');    // 半墙
    B.palm(31, -22, 7.2);
    B.barrel(19, -16.5);

    /* ---------------- 东侧长通道（Long） ---------------- */
    B.wall(30, 2, 30, 4.6, 0.8, 'stone', Math.PI / 2);
    B.wall(36, 2, 28, 4.6, 0.8, 'stone', Math.PI / 2);
    B.crates(33, -6, 3, 1.15);
    B.crates(33, 10, 2, 1.1);
    B.sandbags(33, 16, 5, Math.PI / 2);
    // 双开门洞（木门框）
    B.box(30, 0, -12, 0.8, 4.6, 0.8, 'wood');
    B.box(36, 0, -12, 0.8, 4.6, 0.8, 'wood');
    B.box(33, 4.2, -12, 6.8, 0.5, 0.5, 'wood');

    /* ---------------- 西侧隧道（A 通道） ---------------- */
    B.wall(-30, 2, 30, 4.6, 0.8, 'stone', Math.PI / 2);
    B.wall(-36, 2, 28, 4.6, 0.8, 'stone', Math.PI / 2);
    B.crates(-33, -4, 3, 1.1);
    B.sandbags(-33, 8, 5, Math.PI / 2);
    // 拱门
    B.box(-30, 3.4, 12, 0.9, 1.2, 6, 'stone2');
    B.box(-36, 3.4, 12, 0.9, 1.2, 6, 'stone2');
    B.box(-33, 4.6, 12, 7, 0.8, 6, 'stone2');
    B.palm(-33, -14, 6.8);

    /* ---------------- 中路掩体 ---------------- */
    B.crates(-7, 12, 2, 1.2);
    B.crates(7, 12, 2, 1.2);
    B.sandbags(-7, 19, 5, 0);
    B.sandbags(7, 19, 5, 0);
    B.barrel(0, 15.5);
    B.barrel(1.2, 16.2);
    B.box(-14, 0, 6, 0.6, 2.6, 9, 'stone2');
    B.box(14, 0, 6, 0.6, 2.6, 9, 'stone2');

    /* ---------------- 遮阳篷（视觉层次） ---------------- */
    for (let i = 0; i < 4; i++) {
      const x = -9 + i * 6, z = 20;
      const tarp = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.2, 1, 1), M.tarp);
      tarp.position.set(x, 3.4, z);
      tarp.rotation.set(-Math.PI / 2 + 0.08, 0, U.rnd(-0.04, 0.04));
      tarp.castShadow = true;
      tarp.receiveShadow = true;
      tarp.material.side = THREE.DoubleSide;
      scene.add(tarp);
      B.pipe(x - 2.6, 1.7, z - 2.5, 3.4, 0.06, 'metalDark', 'y');
      B.pipe(x + 2.6, 1.7, z + 2.5, 3.4, 0.06, 'metalDark', 'y');
    }

    /* ---------------- 环境细节 ---------------- */
    // 岩石
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * 6.3, r = U.rnd(28, 38);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) > 34 && Math.abs(z) > 34) continue;
      const s = U.rnd(1.2, 3.4);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), M.rock);
      rock.position.set(x, s * 0.35, z);
      rock.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      rock.castShadow = true; rock.receiveShadow = true;
      scene.add(rock);
      C.addBox({ pos: [x, s * 0.35, z], size: [s * 1.6, s * 0.9, s * 1.6], tag: 'rock' });
    }
    // 木杆与旗帜
    for (let i = 0; i < 4; i++) {
      const x = U.pick([-18, 18, -6, 6]), z = U.pick([-26, 26]);
      B.pipe(x, 3.2, z, 6.4, 0.07, 'metalDark', 'y');
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.2), new THREE.MeshStandardMaterial({
        color: 0xb4462e, roughness: 0.9, side: THREE.DoubleSide
      }));
      flag.position.set(x + 1.1, 5.6, z);
      scene.add(flag);
    }

    // 光照补：A/B 点各一盏暖光，制造聚光感
    B.lamp(-23, -30, 0xffd8a0, 3, 5, 16);
    B.lamp(23, -30, 0xffd8a0, 3, 5, 16);

    return {
      id: 'desert', name: '沙丘基地', theme: 'desert',
      group: B.group,
      spawns: {
        blue: [
          { pos: [-12, 0, -32], yaw: Math.PI }, { pos: [-6, 0, -33], yaw: Math.PI },
          { pos: [0, 0, -33], yaw: Math.PI }, { pos: [6, 0, -33], yaw: Math.PI },
          { pos: [12, 0, -32], yaw: Math.PI }
        ],
        red: [
          { pos: [-12, 0, 32], yaw: 0 }, { pos: [-6, 0, 33], yaw: 0 },
          { pos: [0, 0, 33], yaw: 0 }, { pos: [6, 0, 33], yaw: 0 },
          { pos: [12, 0, 32], yaw: 0 }
        ]
      },
      sites: [
        { name: 'A', pos: [siteA.x, 0, siteA.z], radius: 6.2 },
        { name: 'B', pos: [siteB.x, 0, siteB.z], radius: 6.2 }
      ],
      bounds: { minX: -39, maxX: 39, minZ: -39, maxZ: 39 },
      ambient: { hemi, sun, amb },
      killZ: -60,
      bioSpawns: [
        { pos: [0, 0, 34] }, { pos: [-30, 0, 0] }, { pos: [30, 0, 0] }, { pos: [-20, 0, 20] }, { pos: [20, 0, 20] }
      ],
      update() {}
    };
  }

  /* ------------------------------------------------------------------ 夜港仓库 */
  function buildUrban(scene, renderer) {
    const B = new Builder(scene, 'urban');
    const M = B.M;

    const hemi = new THREE.HemisphereLight(0x4d7ba8, 0x121820, 1.15);
    scene.add(hemi);
    const moon = new THREE.DirectionalLight(0xbcd8ff, 2.3);
    moon.position.set(26, 46, -30);
    moon.castShadow = true;
    const sc = Engine.qualityCfg && Engine.qualityCfg.shadow ? Engine.qualityCfg.shadow : 2048;
    moon.shadow.mapSize.set(sc, sc);
    moon.shadow.camera.near = 1; moon.shadow.camera.far = 180;
    moon.shadow.camera.left = -60; moon.shadow.camera.right = 60;
    moon.shadow.camera.top = 60; moon.shadow.camera.bottom = -60;
    moon.shadow.bias = -0.0008;
    moon.shadow.normalBias = 0.04;
    scene.add(moon);
    scene.add(moon.target);
    const amb = new THREE.AmbientLight(0x3d5a78, 0.5);
    scene.add(amb);

    // 湿地面
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200, 1, 1), M.ground);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    C.addBox({ pos: [0, -1, 0], size: [210, 2, 210], tag: 'concrete' });

    // 海面（远方）
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({
      color: 0x081722, roughness: 0.08, metalness: 0.9, envMapIntensity: 1.4
    }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -0.35;
    scene.add(sea);

    // 码头边缘
    B.box(0, 0, -46, 92, 1.4, 6, 'concrete');
    B.pipe(0, 1.0, -48.8, 90, 0.14, 'metalDark', 'x');

    /* ---------------- 围墙 / 厂房 ---------------- */
    // 北面厂房
    B.building(0, -30, 34, 16, 8.5, 'stone', ['s'], true);
    for (let i = -3; i <= 3; i++) {
      // 厂房窗（发光）
      const win = new THREE.Mesh(planeGeo(2.2, 1.5), new THREE.MeshStandardMaterial({
        color: 0x22303c, emissive: 0x2a7f9e, emissiveIntensity: 1.6, roughness: 0.4
      }));
      win.position.set(i * 4.4, 5.2, -21.85);
      scene.add(win);
    }
    // 东侧仓库
    B.building(30, 6, 14, 26, 7, 'stone2', ['w'], true);
    // 西侧棚架
    B.wall(-31, 4, 30, 6, 0.7, 'metal', Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      B.pipe(-31, 3, -10 + i * 6, 6, 0.1, 'metalDark', 'y');
    }
    // 南面矮墙（T 出生区）
    B.box(-14, 0, 34, 22, 2.6, 0.8, 'concrete');
    B.box(14, 0, 34, 22, 2.6, 0.8, 'concrete');

    /* ---------------- 集装箱迷宫 ---------------- */
    const layout = [
      [-18, 10, 0, 1], [-18, 10, 0, 2], [-11, 14, Math.PI / 2, 1],
      [2, 16, 0, 1], [2, 16, 0, 2], [9, 12, Math.PI / 2, 1],
      [-6, 4, 0, 1], [4, 2, Math.PI / 2, 1], [12, 6, 0, 1],
      [-20, -4, Math.PI / 2, 1], [-20, -4, Math.PI / 2, 2], [-12, -8, 0, 1],
      [16, -6, 0, 1], [16, -6, 0, 2], [24, -2, Math.PI / 2, 1],
      [-2, -12, 0, 1], [6, -14, Math.PI / 2, 1],
      [22, 18, 0, 1], [-26, 20, Math.PI / 2, 1]
    ];
    layout.forEach(([x, z, yaw, stack]) => B.container(x, z, yaw, stack));

    /* ---------------- 灯柱与霓虹 ---------------- */
    B.lamp(-16, 22, 0xffa040, 10, 7, 26);
    B.lamp(16, 22, 0xffa040, 10, 7, 26);
    B.lamp(0, 8, 0x8fd4ff, 8, 8, 30);
    B.lamp(-24, -12, 0x8fd4ff, 8, 7, 24);
    B.lamp(24, -12, 0xffb070, 9, 7, 24);
    B.lamp(0, -20, 0x9fe0ff, 7, 8, 28);
    B.neon(-30, 4.5, -2, 7, 1.6, 0xff3f6a, Math.PI / 2);
    B.neon(23.5, 5.2, 20, 6, 1.4, 0x41e6ff, -Math.PI / 2);
    B.neon(6, 4.2, -21.4, 5.4, 1.2, 0xffc04a, 0);

    /* ---------------- 塔吊 ---------------- */
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xd8a33a, roughness: 0.6, metalness: 0.5 });
    for (let i = 0; i < 4; i++) {
      const a = i / 4 * Math.PI * 2;
      B.box(-34 + Math.cos(a) * 0.9, 0, -34 + Math.sin(a) * 0.9, 0.3, 18, 0.3, craneMat, { collide: false });
    }
    B.box(-34, 12, -34, 1.8, 0.4, 1.8, craneMat, { collide: false });
    B.box(-34, 16, -20, 1.2, 0.6, 30, craneMat, { collide: false });
    const hookLight = new THREE.PointLight(0xff4444, 4, 18, 2);
    hookLight.position.set(-34, 17.5, -34);
    scene.add(hookLight);

    /* ---------------- 掩体细节 ---------------- */
    B.crates(-4, 24, 4, 1.1);
    B.crates(10, 26, 3, 1.1);
    B.crates(-12, 30, 2, 1.1);
    B.barrel(8, 20); B.barrel(8.9, 20.6); B.barrel(-8, 18);
    B.sandbags(-2, 28, 6, 0, 3);
    B.sandbags(-14, -16, 6, 0, 3);
    B.sandbags(20, 10, 5, Math.PI / 2, 3);

    // 水洼（反光平面）
    for (let i = 0; i < 9; i++) {
      const x = U.rnd(-28, 28), z = U.rnd(-18, 30);
      const p = new THREE.Mesh(new THREE.CircleGeometry(U.rnd(1.4, 3.6), 18), new THREE.MeshStandardMaterial({
        color: 0x0a1620, roughness: 0.04, metalness: 0.95, envMapIntensity: 1.8,
        transparent: true, opacity: 0.86
      }));
      p.rotation.x = -Math.PI / 2;
      p.position.set(x, 0.012, z);
      scene.add(p);
    }

    // 雨（Points）
    const rainCount = Engine.quality === 0 ? 900 : (Engine.quality >= 2 ? 3200 : 1800);
    const rainGeo = new THREE.BufferGeometry();
    const rp = new Float32Array(rainCount * 3);
    const rv = new Float32Array(rainCount);
    for (let i = 0; i < rainCount; i++) {
      rp[i * 3] = U.rnd(-46, 46);
      rp[i * 3 + 1] = U.rnd(0, 26);
      rp[i * 3 + 2] = U.rnd(-46, 46);
      rv[i] = U.rnd(14, 26);
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0x9fc4dd, size: 0.055, transparent: true, opacity: 0.5,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
    });
    const rain = new THREE.Points(rainGeo, rainMat);
    scene.add(rain);

    return {
      id: 'urban', name: '夜港仓库', theme: 'urban',
      group: B.group,
      spawns: {
        blue: [
          { pos: [-10, 0, 30], yaw: 0 }, { pos: [-5, 0, 31], yaw: 0 },
          { pos: [0, 0, 31], yaw: 0 }, { pos: [5, 0, 31], yaw: 0 },
          { pos: [10, 0, 30], yaw: 0 }
        ],
        red: [
          { pos: [-10, 0, -24], yaw: Math.PI }, { pos: [-4, 0, -25], yaw: Math.PI },
          { pos: [2, 0, -25], yaw: Math.PI }, { pos: [8, 0, -24], yaw: Math.PI },
          { pos: [14, 0, -22], yaw: Math.PI }
        ]
      },
      sites: [
        { name: 'A', pos: [-16, 0, 8], radius: 6 },
        { name: 'B', pos: [18, 0, -4], radius: 6 }
      ],
      bounds: { minX: -40, maxX: 40, minZ: -42, maxZ: 38 },
      ambient: { hemi, sun: moon, amb },
      killZ: -60,
      bioSpawns: [
        { pos: [0, 0, -20] }, { pos: [-26, 0, 0] }, { pos: [26, 0, 6] }, { pos: [-16, 0, 22] }, { pos: [16, 0, 24] }
      ],
      update(dt, t) {
        const pos = rainGeo.attributes.position;
        const arr = pos.array;
        for (let i = 0; i < rainCount; i++) {
          arr[i * 3 + 1] -= rv[i] * dt;
          if (arr[i * 3 + 1] < 0) {
            arr[i * 3 + 1] = 26;
            arr[i * 3] = U.rnd(-46, 46);
            arr[i * 3 + 2] = U.rnd(-46, 46);
          }
        }
        pos.needsUpdate = true;
      }
    };
  }

  const Maps = {
    defs: { desert: { name: '沙丘基地', build: buildDesert }, urban: { name: '夜港仓库', build: buildUrban } },
    build(id, scene, renderer) {
      C.reset();
      const def = this.defs[id] || this.defs.desert;
      const map = def.build(scene, renderer);
      // 天空 + 雾 + 环境反射
      const theme = map.theme;
      scene.background = window.MAT.sky[theme] || null;
      scene.environment = window.MAT.makeEnv(renderer, theme);
      if (theme === 'desert') {
        scene.fog = new THREE.FogExp2(0xcdc0a8, 0.005);
        Engine.setExposure(0.88);
        Engine.setGrade(1.06, 1.1);
        Engine.compMat.uniforms.uBloom.value = 0.38;
        Engine.compMat.uniforms.uBloom2.value = 0.28;
      } else {
        scene.fog = new THREE.FogExp2(0x16283a, 0.0125);
        Engine.setExposure(1.24);
        Engine.setGrade(1.04, 1.08);
        Engine.compMat.uniforms.uBloom.value = 0.7;
        Engine.compMat.uniforms.uBloom2.value = 0.56;
      }
      map.group.traverse(o => { if (o.isMesh) o.frustumCulled = true; });
      return map;
    }
  };

  window.Maps = Maps;
})();
