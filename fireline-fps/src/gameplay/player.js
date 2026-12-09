/* ==========================================================================
   FIRELINE · gameplay/player.js
   玩家控制器：加速度移动 / 跳跃下蹲 / 视角 / 开火换弹切枪 / 相机抖动
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;

  const Player = {
    game: null,
    actor: null,
    camera: null,
    keys: null,
    // 视角
    yaw: 0, pitch: 0,
    recoilPitch: 0, recoilYaw: 0, recoilVelP: 0, recoilVelY: 0,
    shake: 0, shakeTime: 0,
    bobT: 0, bobAmp: 0,
    landKick: 0, stepPhase: 0, stepTimer: 0,
    ads: false, adsBlend: 0,
    lastSlot: 'secondary',
    sprinting: false,
    fireHeld: false, firePressTime: 0,
    deathCam: 0,
    slowTime: 0,
    sensitivity: 1.15,

    init(game) {
      this.game = game;
      this.camera = game.camera;
      this.keys = {};
      return this;
    },

    bind(actor) {
      this.actor = actor;
      this.yaw = actor.yaw;
      this.pitch = actor.pitch;
      this.recoilPitch = this.recoilYaw = 0;
      this.ads = false;
      this.lastSlot = 'secondary';
    },

    /* -------------------------------------------------------- 主更新 */
    update(dt) {
      const a = this.actor;
      if (!a) return;
      const g = this.game;
      const input = window.Input;

      if (!a.alive) {
        this.deathCam += dt;
        this.updateCamera(dt, true);
        return;
      }

      // ---------- 视角 ----------
      const adsBlendNow = window.ViewModel.ads;
      const sensScale = this.sensitivity * (1 - 0.42 * adsBlendNow);
      const look = input.consumeLook(sensScale);
      this.yaw -= look.x;
      this.pitch -= look.y;
      this.pitch = U.clamp(this.pitch, -1.48, 1.48);

      // ---------- 移动输入 ----------
      let fwd = 0, side = 0;
      if (input.down('KeyW')) fwd += 1;
      if (input.down('KeyS')) fwd -= 1;
      if (input.down('KeyD')) side += 1;
      if (input.down('KeyA')) side -= 1;
      const wishLen = Math.hypot(fwd, side);
      if (wishLen > 1) { fwd /= wishLen; side /= wishLen; }

      const wantCrouch = input.down('ControlLeft') || input.down('ControlRight') || input.down('KeyC');
      if (wantCrouch !== a.crouch) {
        if (!wantCrouch && Collide.isSolidAt(a.pos.x, a.pos.y + 1.5, a.pos.z)) {
          // 头顶有障碍，保持下蹲
        } else {
          a.crouch = wantCrouch;
          a.height = wantCrouch ? 1.24 : 1.78;
          if (wantCrouch) SFX.play('crouch', { vol: 0.5 });
        }
      }

      const w = a.current;
      const wSpeed = w ? w.speed : 1;
      const wantSprint = (input.down('ShiftLeft') || input.down('ShiftRight')) && fwd > 0.4 && !this.ads && !input.mouse.left;
      this.sprinting = wantSprint && !a.crouch;

      let maxSpeed = 5.3 * wSpeed;
      if (a.crouch) maxSpeed = 2.5 * wSpeed;
      else if (this.sprinting) maxSpeed = 7.4;
      if (this.ads) maxSpeed *= 0.62;

      // 加速度模型
      const wishDir = new THREE.Vector3(
        -Math.sin(this.yaw) * fwd + Math.cos(this.yaw) * side,
        0,
        -Math.cos(this.yaw) * fwd - Math.sin(this.yaw) * side
      );
      if (wishDir.lengthSq() > 0) wishDir.normalize();

      const accel = a.onGround ? 62 : 12;
      const friction = a.onGround ? 11 : 0.4;

      // 摩擦
      const sp = Math.hypot(a.vel.x, a.vel.z);
      if (sp > 0.001) {
        const drop = sp * friction * dt;
        const newSp = Math.max(0, sp - drop);
        a.vel.x *= newSp / sp;
        a.vel.z *= newSp / sp;
      }

      // 加速（限制在最大速度内的投影）
      if (a.onGround) {
        const curSpeed = a.vel.x * wishDir.x + a.vel.z * wishDir.z;
        const addSpeed = maxSpeed - curSpeed;
        if (addSpeed > 0) {
          const accelSpeed = Math.min(accel * dt * maxSpeed * 0.14, addSpeed);
          a.vel.x += wishDir.x * accelSpeed;
          a.vel.z += wishDir.z * accelSpeed;
        }
      } else {
        a.vel.x += wishDir.x * accel * dt * 0.55;
        a.vel.z += wishDir.z * accel * dt * 0.55;
        // 空中速度上限
        const hs = Math.hypot(a.vel.x, a.vel.z);
        if (hs > maxSpeed * 1.25) {
          a.vel.x *= maxSpeed * 1.25 / hs;
          a.vel.z *= maxSpeed * 1.25 / hs;
        }
      }

      // 跳跃
      if (input.pressed('Space') && a.onGround) {
        a.vel.y = 6.55;
        a.onGround = false;
        SFX.play('jump', { vol: 0.7 });
      }
      // 重力
      a.vel.y -= 21 * dt;
      a.vel.y = Math.max(a.vel.y, -40);

      // 位移 + 碰撞
      const prevY = a.pos.y;
      a.pos.x += a.vel.x * dt;
      a.pos.y += a.vel.y * dt;
      a.pos.z += a.vel.z * dt;

      const res = Collide.resolveCapsule(a.pos, a.radius, a.height, 0.46);
      a.onGround = res.ground;
      if (res.ground && a.vel.y < 0) {
        if (!this._wasGround && a.vel.y < -6) {
          SFX.play('land_hard', { vol: 0.75 });
          this.landKick = 0.7;
          this.shake = Math.min(0.5, Math.abs(a.vel.y) * 0.03);
        } else if (!this._wasGround) {
          SFX.play('land', { vol: 0.55 });
          this.landKick = 0.3;
        }
        a.vel.y = 0;
      }
      if (res.ground) a.vel.y = Math.min(a.vel.y, 0);
      this._wasGround = a.onGround;
      // 撞墙减速
      if (res.wall) {
        const dot = a.vel.x * res.normal.x + a.vel.z * res.normal.z;
        if (dot < 0) { a.vel.x -= res.normal.x * dot * 1.02; a.vel.z -= res.normal.z * dot * 1.02; }
      }
      // 掉出地图
      if (a.pos.y < (g.map && g.map.killZ ? g.map.killZ : -40)) {
        a.takeDamage(999, null, { suicide: true });
      }

      // 落地后恢复
      this.landKick = U.damp(this.landKick, 0, 9, dt);

      // 脚步声
      const speedNow = Math.hypot(a.vel.x, a.vel.z);
      a.moveSpeed = speedNow;
      if (a.onGround && speedNow > 0.7) {
        this.stepTimer -= dt * (speedNow / 4.2);
        if (this.stepTimer <= 0) {
          this.stepTimer = 0.42;
          const tag = g.groundTagAt ? g.groundTagAt(a.pos) : 'concrete';
          const sname = tag === 'sand' ? 'footstep_sand' : (tag === 'metal' ? 'footstep_metal' : 'footstep_concrete');
          if (!a.crouch) SFX.playAt(sname, a.pos, { vol: a.crouch ? 0.2 : 0.62 });
        }
      }

      // ---------- 武器操作 ----------
      this.handleWeapons(dt, input);

      // ---------- 相机 ----------
      this.updateCamera(dt, false);

      // 视角与 actor 同步（供其他系统读取朝向）
      a.yaw = this.yaw;
      a.pitch = this.pitch;
    },

    /* -------------------------------------------------------- 武器逻辑 */
    handleWeapons(dt, input) {
      const a = this.actor, g = this.game, vm = window.ViewModel;
      if (!a || !a.alive) return;
      const now = g.time;

      // 开镜
      if (input.mouse.right && !this.sprinting) this.ads = true;
      else this.ads = false;
      if (vm.weapon && a.current && a.current.adsZoom <= 1.01) this.ads = false;
      vm.setADS(this.ads && !a.reloading);

      // 射击
      const canAuto = a.current && a.current.auto;
      const wantFire = canAuto ? input.mouse.left : input.mousePressed.left;
      if (wantFire && !vm.reloading && !vm.drawing && !vm.switching) {
        this.tryFire(now);
      }

      // 换弹
      if (input.pressed('KeyR')) this.tryReload();
      // 切枪
      if (input.pressed('Digit1')) this.trySwitch('primary');
      if (input.pressed('Digit2')) this.trySwitch('secondary');
      if (input.pressed('Digit3')) this.trySwitch('melee');
      if (input.pressed('KeyQ')) this.trySwitch(a.slot === 'primary' ? 'secondary' : 'primary');
      const wheel = input.consumeWheel();
      if (Math.abs(wheel) > 20) this.trySwitch(a.slot === 'primary' ? 'secondary' : 'primary');

      // 手雷
      if (input.pressed('KeyG')) {
        const nade = g.getNade ? g.getNade() : null;
        if (nade && window.Combat) {
          a.switching = true;
          vm.startHolster(() => {
            window.Combat.throwGrenade(a, this.aimRay().dir, nade);
            a.switching = false;
            vm.setWeapon(a.current, g.attachmentsFor(a.current.id), g.skinFor(a.current.id));
          });
        }
      }

      // 近战快速攻击
      if (input.pressed('KeyV') && a.slot !== 'melee') {
        window.Combat.knife(a, this.aimRay());
      }
    },

    aimRay() {
      const a = this.actor;
      const origin = this.camera.position.clone();
      const dir = new THREE.Vector3();
      this.camera.getWorldDirection(dir);
      return { origin, dir, actor: a };
    },

    /** 计算当前散布（度） */
    currentSpread() {
      const a = this.actor, w = a.current;
      if (!w || w.cls === 'melee') return 0;
      const speed = Math.hypot(a.vel.x, a.vel.z);
      let s = w.spread;
      s += (speed / 5.3) * w.spreadMove;
      if (!a.onGround) s += w.spreadAir * Math.min(1, Math.abs(a.vel.y) / 8 + 0.4);
      if (a.crouch) s *= 0.72;
      s += a.spreadBloom || 0;
      if (this.ads) s *= 0.28;
      return Math.min(s, w.spreadMax);
    },

    tryFire(now) {
      const a = this.actor, g = this.game, w = a.current, vm = window.ViewModel;
      if (!w) return;
      if (now - a.lastFire < 60 / Math.max(1, w.rpm)) return;

      if (w.cls === 'melee') {
        // 刀
        if (this._knifing) return;
        this._knifing = true;
        a.lastFire = now;
        SFX.play('knife_swing', { vol: 0.8 });
        vm.startKnife(() => {
          const hit = window.Combat.knife(a, this.aimRay(), true);
          this._knifing = false;
        });
        return;
      }

      const ammo = a.getAmmo(w.id);
      if (ammo.mag <= 0) {
        if (now - a.lastFire > 0.18) {
          SFX.play('dry_fire', { vol: 0.6 });
          a.lastFire = now;
        }
        return;
      }

      a.lastFire = now;
      ammo.mag--;
      a.spreadBloom = Math.min(w.spreadMax, (a.spreadBloom || 0) + w.spreadBloom);

      const shotIndex = a.shotCount = (a.shotCount || 0) + 1;
      const rec = w.recoil(shotIndex);
      const recMul = w.recoilMul || 1;
      const adsMul = 1 - this.ads * 0.45;
      const crouchMul = a.crouch ? 0.85 : 1;
      const DEG = Math.PI / 180;
      const k = DEG * recMul * adsMul * crouchMul;
      // 视觉后坐（会回落的镜头冲击）
      this.recoilPitch += rec.v * k;
      this.recoilYaw += rec.h * k;
      // 真实抬枪（不会回落，需要玩家压枪）
      this.pitch = U.clamp(this.pitch + rec.v * k * 0.5, -1.48, 1.48);
      this.yaw += rec.h * k * 0.5;

      // 视觉反馈
      vm.onFire(w.kick * (this.ads ? 0.7 : 1));
      this.shake = Math.min(0.32, this.shake + w.kick * 0.05);
      const sname = w.silenced || w.sound === 'rifle_fire_suppressed' ? 'rifle_fire_suppressed' : w.sound;
      SFX.play(sname, { vol: 0.95, rate: 0.96 + Math.random() * 0.08 });

      // 弹道
      const spreadDeg = this.currentSpread();
      const ray = this.aimRay();
      if (w.pellets && w.pellets > 1) {
        for (let i = 0; i < w.pellets; i++) {
          const d = window.Combat.applySpread(ray.dir, spreadDeg * (i === 0 ? 0.35 : 1));
          window.Combat.fire(a, { origin: ray.origin, dir: d, weapon: w, pellet: i });
        }
      } else {
        const d = window.Combat.applySpread(ray.dir, spreadDeg);
        window.Combat.fire(a, { origin: ray.origin, dir: d, weapon: w });
      }

      // 摄像机后坐
      this.addCameraShake(w.kick * 0.6);

      // 自动换弹
      if (ammo.mag === 0 && a.getAmmo(w.id).reserve > 0) {
        setTimeout(() => { if (this.actor && this.actor.alive) this.tryReload(); }, 160);
      }
    },

    tryReload() {
      const a = this.actor, g = this.game, vm = window.ViewModel, w = a.current;
      if (!w || w.cls === 'melee' || vm.reloading) return;
      const ammo = a.getAmmo(w.id);
      if (ammo.mag >= w.mag || ammo.reserve <= 0) return;
      a.reloading = true;
      SFX.play('reload_out', { vol: 0.7 });
      vm.startReload(w.reload, () => {
        const need = w.mag - ammo.mag;
        const take = Math.min(need, ammo.reserve);
        ammo.mag += take;
        ammo.reserve -= take;
        a.reloading = false;
        a.shotCount = 0;
        if (this.game.onReloadDone) this.game.onReloadDone(a);
      }, (i) => {
        if (i === 0) SFX.play('reload_out', { vol: 0.55 });
        if (i === 1) SFX.play('reload_in', { vol: 0.75 });
        if (i === 2) SFX.play(w.boltAction ? 'reload_bolt' : 'reload_charge', { vol: 0.7 });
        if (i === 3) SFX.play('reload_bolt', { vol: 0.5, rate: 1.2 });
      });
    },

    trySwitch(slot) {
      const a = this.actor, vm = window.ViewModel;
      if (!a || !a.alive) return;
      if (slot === a.slot) return;
      const id = a.getWeaponId(slot);
      if (!id) return;
      if (a.switching) return;
      a.switching = true;
      const g = this.game;
      SFX.play('weapon_switch', { vol: 0.6 });
      vm.startHolster(() => {
        a.switchTo(slot);
        vm.setWeapon(a.current, g.attachmentsFor(a.current.id), g.skinFor(a.current.id));
        a.switching = false;
        SFX.play('weapon_draw', { vol: 0.7 });
      });
    },

    addCameraShake(v) { this.shake = Math.min(0.5, this.shake + v * 0.03); },

    /* -------------------------------------------------------- 相机 */
    updateCamera(dt, dead) {
      const a = this.actor, cam = this.camera, g = this.game;
      const eye = a.eyePos();
      // 呼吸/行走摆动
      const speed = Math.hypot(a.vel.x, a.vel.z);
      const bobOn = !(g.settings && g.settings.viewBob === false);
      const adsK = 1 - window.ViewModel.ads * 0.8;
      this.bobT += dt * (4.6 + speed * 1.35);
      const bobY = bobOn ? Math.abs(Math.sin(this.bobT)) * 0.022 * Math.min(1, speed / 4.5) * adsK : 0;
      const bobX = bobOn ? Math.sin(this.bobT * 0.5) * 0.014 * Math.min(1, speed / 4.5) * adsK : 0;

      cam.position.set(eye.x + bobX, eye.y + bobY - this.landKick * 0.12, eye.z);

      // 后坐恢复
      const rec = 8.5;
      this.recoilPitch = U.damp(this.recoilPitch, 0, rec, dt);
      this.recoilYaw = U.damp(this.recoilYaw, 0, rec, dt);

      // 抖动
      this.shake = U.damp(this.shake, 0, 7, dt);
      const sh = this.shake;
      const t = performance.now() * 0.001;
      const shP = sh * 0.09 * Math.sin(t * 46);
      const shY = sh * 0.09 * Math.cos(t * 38);

      cam.rotation.order = 'YXZ';
      cam.rotation.y = this.yaw + this.recoilYaw + shY;
      cam.rotation.x = U.clamp(this.pitch + this.recoilPitch + shP, -1.5, 1.5);
      cam.rotation.z = -Math.sin(this.bobT * 0.5) * 0.004 * Math.min(1, speed / 4.5) * adsK + (dead ? 0.35 : 0);

      if (dead) {
        cam.position.y = Math.max(0.32, cam.position.y - this.deathCam * 0.9);
        cam.rotation.z = Math.min(0.6, this.deathCam * 0.5);
      }

      // 视野呼吸（开镜时轻微呼吸）
      const baseFov = g.settings ? g.settings.fov : 90;
      const zoomK = window.ViewModel.ads;
      const targetFov = baseFov / (1 + (a.current ? (a.current.adsZoom - 1) : 0) * zoomK);
      if (Math.abs(cam.fov - targetFov) > 0.02) {
        cam.fov = U.damp(cam.fov, targetFov, 13, dt);
        cam.updateProjectionMatrix();
      }

      // 视角随速度轻微侧倾（跑动感）
      const lateral = a.vel.x * Math.cos(this.yaw) - a.vel.z * Math.sin(this.yaw);
      const lean = U.clamp(-lateral * 0.006, -0.028, 0.028) * (this.ads ? 0.3 : 1);
      cam.rotation.z += lean;
    },

    /* -------------------------------------------------------- 外部通知 */
    onRespawn() {
      this.deathCam = 0;
      this.recoilPitch = this.recoilYaw = 0;
      this.shake = 0;
      this.ads = false;
    }
  };

  window.Player = Player;
})();
