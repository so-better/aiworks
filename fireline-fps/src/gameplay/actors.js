/* ==========================================================================
   FIRELINE · gameplay/actors.js
   士兵实体：低多边形角色模型 + 程序化骨骼动画 + 命中盒 + 生命/弹药状态
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;

  const PALETTE = {
    blue: { cloth: 0x2c3b47, cloth2: 0x1d2831, vest: 0x1a232b, accent: 0x41e6ff, helmet: 0x222c34, skin: 0xc99a72 },
    red: { cloth: 0x4a3428, cloth2: 0x2f2119, vest: 0x201814, accent: 0xff6a4d, helmet: 0x2a211c, skin: 0xbe8a63 },
    zombie: { cloth: 0x3a4238, cloth2: 0x22281f, vest: 0x1a1f18, accent: 0x7cf23a, helmet: 0x2a3024, skin: 0x7f9470 },
    gold: { cloth: 0x3a3320, cloth2: 0x241f10, vest: 0x1f1a0d, accent: 0xffcf4a, helmet: 0x332a14, skin: 0xc99a72 }
  };

  function mat(color, opts) {
    return new THREE.MeshStandardMaterial(Object.assign({
      color: color, roughness: 0.85, metalness: 0.06
    }, opts || {}));
  }
  function bx(w, h, d) { return new THREE.BoxGeometry(w, h, d); }
  function part(geo, material, x, y, z) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  /* ------------------------------------------------------------- 角色模型 */
  function buildSoldier(team, name, isPlayer) {
    const P = PALETTE[team] || PALETTE.blue;
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const mats = {
      cloth: mat(P.cloth),
      cloth2: mat(P.cloth2),
      vest: mat(P.vest, { roughness: 0.7, metalness: 0.15 }),
      accent: new THREE.MeshStandardMaterial({ color: P.accent, emissive: P.accent, emissiveIntensity: 0.55, roughness: 0.5 }),
      skin: mat(P.skin, { roughness: 0.75 }),
      helmet: mat(P.helmet, { roughness: 0.55, metalness: 0.3 }),
      boot: mat(0x14161a, { roughness: 0.7 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x0a1f28, emissive: P.accent, emissiveIntensity: 1.6, roughness: 0.1, metalness: 0.4 })
    };
    const allMats = Object.values(mats);

    // 躯干
    const torso = part(bx(0.44, 0.52, 0.25), mats.cloth, 0, 1.2, 0);
    body.add(torso);
    // 战术背心
    body.add(part(bx(0.47, 0.4, 0.29), mats.vest, 0, 1.22, 0));
    // 胸前三联弹匣袋
    for (let i = -1; i <= 1; i++) body.add(part(bx(0.1, 0.13, 0.06), mats.cloth2, i * 0.13, 1.16, 0.17));
    // 肩甲
    body.add(part(bx(0.16, 0.12, 0.24), mats.vest, 0.29, 1.4, 0));
    body.add(part(bx(0.16, 0.12, 0.24), mats.vest, -0.29, 1.4, 0));
    // 发光臂环
    body.add(part(bx(0.1, 0.03, 0.22), mats.accent, 0.3, 1.42, 0));

    // 背包
    body.add(part(bx(0.3, 0.34, 0.16), mats.cloth2, 0, 1.22, -0.2));
    body.add(part(bx(0.08, 0.1, 0.06), mats.vest, -0.11, 1.32, -0.29));

    // 头 + 头盔
    const head = new THREE.Group();
    head.position.set(0, 1.55, 0);
    body.add(head);
    head.add(part(bx(0.21, 0.22, 0.22), mats.skin, 0, 0.08, 0));
    // 面罩
    head.add(part(bx(0.16, 0.07, 0.04), mats.cloth2, 0, 0.02, 0.11));
    // 头盔
    head.add(part(bx(0.25, 0.1, 0.26), mats.helmet, 0, 0.19, 0));
    head.add(part(bx(0.26, 0.04, 0.27), mats.vest, 0, 0.14, 0));
    // 护目镜
    head.add(part(bx(0.2, 0.05, 0.03), mats.glass, 0, 0.09, 0.115));
    // 耳机
    head.add(part(bx(0.04, 0.1, 0.12), mats.vest, 0.11, 0.08, 0));
    head.add(part(bx(0.04, 0.1, 0.12), mats.vest, -0.11, 0.08, 0));

    // 手臂（右臂外侧挂枪）
    function makeArm(side) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.29, 1.38, 0);
      const upper = part(bx(0.11, 0.26, 0.12), mats.cloth, 0, -0.14, 0);
      arm.add(upper);
      const fore = new THREE.Group();
      fore.position.set(0, -0.27, 0);
      fore.add(part(bx(0.1, 0.24, 0.11), mats.cloth, 0, -0.12, 0));
      // 手套
      fore.add(part(bx(0.1, 0.09, 0.13), mats.cloth2, 0, -0.27, 0.01));
      arm.add(fore);
      return { arm, fore };
    }
    const R = makeArm(1), L = makeArm(-1);
    body.add(R.arm, L.arm);

    // 手中的枪（简化世界模型）
    const gun = new THREE.Group();
    gun.position.set(0, -0.3, 0.06);
    const gunBody = part(bx(0.06, 0.09, 0.62), mat(0x23262a, { metalness: 0.75, roughness: 0.35 }), 0, 0, -0.18);
    gun.add(gunBody);
    gun.add(part(bx(0.04, 0.16, 0.06), mat(0x1b1e21), 0, -0.09, 0.02));
    gun.add(part(bx(0.05, 0.05, 0.16), mat(0x15181b), 0, -0.02, 0.12));
    gun.add(part(new THREE.CylinderGeometry(0.016, 0.016, 0.3, 8).rotateX(Math.PI / 2), mat(0x1a1d20, { metalness: 0.8, roughness: 0.3 }), 0, 0.02, -0.6));
    R.fore.add(gun);

    // 腿
    function makeLeg(side) {
      const leg = new THREE.Group();
      leg.position.set(side * 0.13, 0.95, 0);
      leg.add(part(bx(0.16, 0.44, 0.17), mats.cloth, 0, -0.21, 0));
      const shin = new THREE.Group();
      shin.position.set(0, -0.44, 0);
      shin.add(part(bx(0.14, 0.4, 0.15), mats.cloth2, 0, -0.2, 0));
      shin.add(part(bx(0.16, 0.11, 0.26), mats.boot, 0, -0.42, 0.04));
      shin.add(part(bx(0.01, 0.06, 0.16), mats.accent, side * 0.08, -0.14, 0));
      leg.add(shin);
      return { leg, shin };
    }
    const LR = makeLeg(1), LL = makeLeg(-1);
    body.add(LR.leg, LL.leg);

    // 腰包
    body.add(part(bx(0.3, 0.12, 0.2), mats.cloth2, 0, 0.94, 0));

    // 命中盒（世界空间，随位置更新）
    return {
      root, body, head, mats: allMats, gun,
      arms: { R, L }, legs: { R: LR, L: LL },
      aimPose: 0
    };
  }

  /* ------------------------------------------------------------- 名称标签 */
  function makeNameTag(text, color) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 64);
    ctx.font = 'bold 30px "SF Mono", Menlo, monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(28, 14, 200, 36);
    ctx.fillStyle = color;
    ctx.fillText(text, 128, 32);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex, transparent: true, depthTest: false, depthWrite: false, opacity: 0.9
    }));
    sprite.scale.set(1.1, 0.28, 1);
    sprite.position.set(0, 2.05, 0);
    return sprite;
  }

  /* ------------------------------------------------------------- Actor */
  class Actor {
    constructor(game, opts) {
      opts = opts || {};
      this.game = game;
      this.isPlayer = !!opts.isPlayer;
      this.team = opts.team || 'blue';
      this.name = opts.name || 'BOT';
      this.difficulty = opts.difficulty || 1;

      this.pos = new THREE.Vector3(0, 0, 0);
      this.vel = new THREE.Vector3();
      this.yaw = 0; this.pitch = 0;
      this.aimYaw = 0; this.aimPitch = 0;
      this.height = 1.78; this.radius = 0.38;
      this.crouch = false;
      this.onGround = true;
      this.walkPhase = 0;
      this.moveSpeed = 0;

      this.maxHealth = 100; this.health = 100;
      this.armor = 0; this.maxArmor = 100;
      this.alive = true;
      this.deathTime = 0;
      this.spawnProtect = 0;

      this.kills = 0; this.deaths = 0; this.headshots = 0; this.money = 800;
      this.weaponSlots = { primary: null, secondary: null, melee: 'knife' };
      this.slot = 'primary';
      this.ammoState = {};
      this.current = null;
      this.lastFire = 0;
      this.reloadEnd = 0;
      this.reloading = false;
      this.switching = false;

      this.hurtFlash = 0;
      this.lastAttacker = null;
      this.lastDamageTime = -99;
      this.stepTimer = 0;

      this.model = buildSoldier(this.team, this.name, this.isPlayer);
      this.root = this.model.root;
      this.root.visible = !this.isPlayer;
      (game && game.scene) && game.scene.add(this.root);

      this.nameTag = null;
      this.buildTag();
    }

    buildTag() {
      if (this.nameTag) { this.root.remove(this.nameTag); this.nameTag.material.map.dispose(); this.nameTag.material.dispose(); }
      const color = this.team === 'blue' ? '#8ff0ff' : (this.team === 'zombie' ? '#a6ff70' : '#ffb0a0');
      this.nameTag = makeNameTag(this.name, color);
      this.root.add(this.nameTag);
    }

    setTeam(team) {
      this.team = team;
      const P = PALETTE[team] || PALETTE.blue;
      this.model.mats.forEach(m => {
        if (m.color) m.color.setHex(P.cloth);
      });
      // 重建模型以获得正确配色（简单可靠）
      const parent = this.root.parent;
      const pos = this.pos.clone(), yaw = this.yaw;
      if (parent) parent.remove(this.root);
      this.model = buildSoldier(team, this.name, this.isPlayer);
      this.root = this.model.root;
      if (parent) parent.add(this.root);
      this.buildTag();
      this.root.position.copy(pos);
      this.root.rotation.y = yaw;
    }

    /* ------------------------ 生命与武器 ------------------------ */
    setLoadout(primaryId, secondaryId) {
      const W = window.WEAPONS;
      this.weaponSlots.primary = primaryId || 'ak47';
      this.weaponSlots.secondary = secondaryId || 'usp';
      this.ammoState = {};
      [this.weaponSlots.primary, this.weaponSlots.secondary, 'knife'].forEach(id => {
        const d = W.get(id);
        this.ammoState[id] = { mag: d.cls === 'melee' ? Infinity : d.mag, reserve: d.reserve || 0 };
      });
      this.slot = 'primary';
      this.current = this.effective(this.weaponSlots.primary);
    }

    effective(id, attOverride) {
      const W = window.WEAPONS;
      const att = attOverride || (this.game && this.game.attachmentsFor ? this.game.attachmentsFor(id) : {});
      return W.resolve(id, att);
    }

    getWeaponId(slot) {
      slot = slot || this.slot;
      if (slot === 'melee') return this.weaponSlots.melee || 'knife';
      return this.weaponSlots[slot] || this.weaponSlots.melee || 'knife';
    }

    getAmmo(id) { return this.ammoState[id] || { mag: 0, reserve: 0 }; }

    switchTo(slot) {
      if (slot === this.slot || this.switching) return false;
      if (slot !== 'melee' && !this.weaponSlots[slot]) return false;
      const id = this.getWeaponId(slot);
      if (!id) return false;
      this.slot = slot;
      this.current = this.effective(id);
      this.reloading = false;
      return true;
    }

    canFire(now) {
      if (!this.alive) return false;
      const w = this.current;
      if (!w) return false;
      if (this.reloading) return false;
      const ammo = this.getAmmo(w.id);
      if (w.cls !== 'melee' && ammo.mag <= 0) return false;
      const interval = 60 / Math.max(1, w.rpm);
      return (now - this.lastFire) >= interval;
    }

    eyeHeight() { return this.crouch ? 1.02 : 1.62; }

    eyePos(out) {
      const v = out || new THREE.Vector3();
      return v.set(this.pos.x, this.pos.y + this.eyeHeight(), this.pos.z);
    }
    headPos(out) {
      const v = out || new THREE.Vector3();
      return v.set(this.pos.x, this.pos.y + (this.crouch ? 1.08 : 1.66), this.pos.z);
    }
    chestPos(out) {
      const v = out || new THREE.Vector3();
      return v.set(this.pos.x, this.pos.y + (this.crouch ? 0.82 : 1.25), this.pos.z);
    }

    forward(out) {
      const v = out || new THREE.Vector3();
      const cp = Math.cos(this.pitch);
      return v.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp);
    }

    takeDamage(amount, attacker, info) {
      if (!this.alive || this.spawnProtect > 0) return 0;
      info = info || {};
      let dmg = amount;
      if (this.armor > 0) {
        const absorbed = Math.min(this.armor, dmg * 0.5);
        this.armor -= absorbed;
        dmg -= absorbed * 0.82;
      }
      this.health -= dmg;
      this.hurtFlash = 1;
      this.lastAttacker = attacker || this.lastAttacker;
      this.lastDamageTime = this.game ? this.game.time : 0;
      if (this.health <= 0) {
        this.health = 0;
        this.die(attacker, info);
      }
      return dmg;
    }

    heal(v) { this.health = Math.min(this.maxHealth, this.health + v); }

    die(attacker, info) {
      if (!this.alive) return;
      this.alive = false;
      this.deaths++;
      this.deathTime = 0;
      info = info || {};
      if (attacker && attacker !== this) {
        attacker.kills++;
        if (info.headshot) attacker.headshots++;
      }
      if (this.game && this.game.onActorDeath) this.game.onActorDeath(this, attacker, info);
    }

    respawn(spawnPos, yaw) {
      this.pos.copy(spawnPos);
      this.yaw = yaw || 0; this.pitch = 0;
      this.health = this.maxHealth;
      this.alive = true;
      this.vel.set(0, 0, 0);
      this.crouch = false;
      this.deathTime = 0;
      this.hurtFlash = 0;
      this.spawnProtect = 1.2;
      this.slot = this.weaponSlots.primary ? 'primary' : 'melee';
      this.current = this.effective(this.getWeaponId(this.slot));
      this.reloading = false;
      // 恢复弹药
      Object.keys(this.ammoState).forEach(id => {
        const d = window.WEAPONS.get(id);
        if (d.cls === 'melee') return;
        this.ammoState[id].mag = this.current && this.current.id === id ? this.current.mag : d.mag;
        if (this.ammoState[id].reserve !== undefined) this.ammoState[id].reserve = d.reserve;
      });
      this.root.visible = !this.isPlayer;
      this.root.position.copy(this.pos);
      this.root.rotation.set(0, this.yaw, 0);
      this.model.body.rotation.set(0, 0, 0);
      this.model.body.position.set(0, 0, 0);
      this.model.mats.forEach(m => { m.opacity = 1; m.transparent = false; });
      if (this.nameTag) this.nameTag.material.opacity = 0.9;
    }

    /* ------------------------ 命中盒检测 ------------------------ */
    rayHit(origin, dir, maxDist) {
      if (!this.alive) return null;
      const h = this.crouch ? 1.24 : this.height;
      const headY = this.pos.y + (this.crouch ? 1.06 : 1.62);
      const headR = 0.17;
      let best = null;

      // 头部球
      const ox = origin.x - this.pos.x, oy = origin.y - headY, oz = origin.z - this.pos.z;
      const b = ox * dir.x + oy * dir.y + oz * dir.z;
      const c = ox * ox + oy * oy + oz * oz - headR * headR;
      const disc = b * b - c;
      if (disc >= 0) {
        const t = -b - Math.sqrt(disc);
        if (t > 0 && t < maxDist) best = { dist: t, part: 'head', actor: this };
      }

      // 躯干 AABB
      const tb = {
        minX: this.pos.x - 0.26, maxX: this.pos.x + 0.26,
        minY: this.pos.y + h * 0.45, maxY: headY - 0.16,
        minZ: this.pos.z - 0.26, maxZ: this.pos.z + 0.26
      };
      let tmin = -1e9, tmax = 1e9;
      for (const ax of ['X', 'Y', 'Z']) {
        const o = ax === 'X' ? origin.x : (ax === 'Y' ? origin.y : origin.z);
        const d = ax === 'X' ? dir.x : (ax === 'Y' ? dir.y : dir.z);
        const lo = tb['min' + ax], hi = tb['max' + ax];
        if (Math.abs(d) < 1e-8) { if (o < lo || o > hi) { tmin = 1e9; break; } }
        else {
          let t1 = (lo - o) / d, t2 = (hi - o) / d;
          if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
          tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
        }
      }
      if (tmin < tmax && tmax > 0) {
        const t = Math.max(tmin, 0);
        if (t < maxDist && (!best || t < best.dist)) best = { dist: t, part: 'body', actor: this };
      }

      // 腿部 AABB
      const lb = {
        minX: this.pos.x - 0.24, maxX: this.pos.x + 0.24,
        minY: this.pos.y, maxY: this.pos.y + h * 0.45,
        minZ: this.pos.z - 0.24, maxZ: this.pos.z + 0.24
      };
      tmin = -1e9; tmax = 1e9;
      for (const ax of ['X', 'Y', 'Z']) {
        const o = ax === 'X' ? origin.x : (ax === 'Y' ? origin.y : origin.z);
        const d = ax === 'X' ? dir.x : (ax === 'Y' ? dir.y : dir.z);
        const lo = lb['min' + ax], hi = lb['max' + ax];
        if (Math.abs(d) < 1e-8) { if (o < lo || o > hi) { tmin = 1e9; break; } }
        else {
          let t1 = (lo - o) / d, t2 = (hi - o) / d;
          if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; }
          tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
        }
      }
      if (tmin < tmax && tmax > 0) {
        const t = Math.max(tmin, 0);
        if (t < maxDist && (!best || t < best.dist)) best = { dist: t, part: 'legs', actor: this };
      }

      if (best) {
        best.point = new THREE.Vector3(
          origin.x + dir.x * best.dist,
          origin.y + dir.y * best.dist,
          origin.z + dir.z * best.dist
        );
        best.normal = dir.clone().negate();
      }
      return best;
    }

    /* ------------------------ 视觉更新 ------------------------ */
    updateVisual(dt, state) {
      state = state || {};
      if (this.isPlayer) { this.root.visible = false; return; }
      const m = this.model;
      if (!this.alive) {
        this.deathTime += dt;
        // 倒地动画
        const k = Math.min(1, this.deathTime / 0.7);
        const e = U.easeOutCubic(k);
        m.body.rotation.x = -e * 1.45;
        m.body.position.y = -e * 0.62;
        m.body.position.z = -e * 0.34;
        m.arms.R.arm.rotation.x = -e * 0.6;
        m.arms.L.arm.rotation.x = e * 0.4;
        m.legs.R.leg.rotation.x = e * 0.5;
        m.legs.L.leg.rotation.x = -e * 0.3;
        this.root.position.copy(this.pos);
        this.root.rotation.set(0, this.yaw, 0);
        if (this.deathTime > 4) {
          const fade = Math.max(0, 1 - (this.deathTime - 4) / 1.2);
          m.mats.forEach(mm => { mm.transparent = true; mm.opacity = fade; });
          if (this.nameTag) this.nameTag.material.opacity = fade * 0.9;
          if (fade <= 0) this.root.visible = false;
        }
        return;
      }

      this.root.position.copy(this.pos);
      this.root.rotation.set(0, this.yaw, 0);

      const speed = this.moveSpeed;
      this.walkPhase += dt * (2.2 + speed * 1.9);
      const walkAmp = Math.min(1, speed / 4.2);
      const crouchK = this.crouch ? 1 : 0;

      // 腿部行走
      const swing = Math.sin(this.walkPhase) * 0.62 * walkAmp;
      const swing2 = Math.sin(this.walkPhase + Math.PI) * 0.62 * walkAmp;
      m.legs.R.leg.rotation.x = swing - crouchK * 0.55;
      m.legs.L.leg.rotation.x = swing2 - crouchK * 0.55;
      m.legs.R.shin.rotation.x = Math.max(0, -Math.sin(this.walkPhase)) * 0.7 * walkAmp + crouchK * 0.9;
      m.legs.L.shin.rotation.x = Math.max(0, -Math.sin(this.walkPhase + Math.PI)) * 0.7 * walkAmp + crouchK * 0.9;

      // 身体起伏与倾斜
      m.body.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.035 * walkAmp - crouchK * 0.34;
      m.body.rotation.z = Math.sin(this.walkPhase) * 0.03 * walkAmp;
      m.body.rotation.y = 0;
      m.body.rotation.x = crouchK * 0.24 + (state.lean || 0) * 0.4;

      // 手臂：瞄准时抬起指向正前方，否则半放
      const aim = state.aim === undefined ? 0.85 : state.aim;
      const pitchK = U.clamp(-this.pitch, -0.9, 0.9);
      m.arms.R.arm.rotation.set(-1.15 * aim - pitchK * 0.6 - 0.1, 0.12, -0.16 - 0.1 * aim);
      m.arms.R.fore.rotation.x = 0.55 * aim + 0.1;
      m.arms.L.arm.rotation.set(-1.05 * aim - pitchK * 0.6 - 0.15, -0.3, 0.3 + 0.16 * aim);
      m.arms.L.fore.rotation.x = 0.5 * aim + 0.15;

      // 头部俯仰
      m.head.rotation.x = U.clamp(this.pitch, -1.2, 1.2) * 0.8 * aim;

      // 命中闪烁
      if (this.hurtFlash > 0) {
        this.hurtFlash = Math.max(0, this.hurtFlash - dt * 4.5);
        m.mats.forEach(mm => { mm.emissive.setHex(0xaa1111); mm.emissiveIntensity = this.hurtFlash * 1.6; });
      } else {
        m.mats.forEach(mm => { if (mm.emissiveIntensity < 0.6) mm.emissiveIntensity = mm === m.mats[3] ? 0.55 : 0; });
      }

      // 名字标签
      if (this.nameTag) {
        const g = this.game;
        const visible = g && g.player && this.team === g.player.team && !this.isPlayer;
        this.nameTag.visible = !!visible;
        if (visible) {
          const cam = g.camera;
          this.nameTag.position.y = this.crouch ? 1.55 : 2.1;
          const d = cam.position.distanceTo(this.pos);
          this.nameTag.material.opacity = U.clamp(1.4 - d / 40, 0.1, 0.9);
        }
      }

      if (this.spawnProtect > 0) this.spawnProtect = Math.max(0, this.spawnProtect - dt);
    }

    dispose() {
      if (this.root.parent) this.root.parent.remove(this.root);
      this.root.traverse(o => {
        if (o.isMesh) { o.geometry.dispose(); }
      });
    }
  }

  window.Actor = Actor;
  window.SoldierPalette = PALETTE;
})();
