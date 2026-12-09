/* ==========================================================================
   FIRELINE · weapons/viewmodel.js
   第一人称手持武器：呼吸/摆动/后坐/开镜/换弹/切枪/刀击 动画与枪口特效
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;

  function Spring(value) { this.v = value || 0; this.vel = 0; this.target = value || 0; }
  Spring.prototype.update = function (k, d, dt) {
    const a = (this.target - this.v) * (k || 120) - this.vel * (d || 18);
    this.vel += a * dt;
    this.v += this.vel * dt;
    return this.v;
  };
  Spring.prototype.kick = function (amount) { this.vel += amount; };

  const ViewModel = {
    scene: null, camera: null,
    root: null,          // 整体（含摆动）
    holder: null,        // 武器安装点
    model: null, art: null,
    weapon: null, atts: {}, skin: 'default',
    bobPhase: 0,
    swayX: new Spring(0), swayY: new Spring(0),
    recoilZ: new Spring(0), recoilPitch: new Spring(0), recoilYaw: new Spring(0),
    camRoll: new Spring(0),
    ads: 0, adsTarget: 0,
    reloading: false, reloadT: 0, reloadDur: 0,
    drawing: false, drawT: 0, drawDur: 0.6,
    holsterT: 0, holstering: false,
    knifeT: -1, knifeDur: 0.44,
    flashSprite: null, flashLight: null, flashT: 0,
    shells: [], game: null,
    visible: true,
    basePos: new THREE.Vector3(0.145, -0.163, -0.32),
    baseRot: new THREE.Euler(0.014, 0.1, 0.03),
    adsPos: new THREE.Vector3(0, -0.062, -0.24),
    adsRot: new THREE.Euler(0, 0, 0),
    lastLookX: 0, lastLookY: 0,
    sprintBlend: 0,

    init(game) {
      this.game = game;
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(58, 1, 0.008, 12);
      this.scene.add(this.camera);

      // 手持武器补光（模拟环境反射，避免全黑）
      const fill = new THREE.DirectionalLight(0xfff2e0, 0.95);
      fill.position.set(0.6, 1, 0.5);
      this.scene.add(fill);
      const fill2 = new THREE.DirectionalLight(0x9fc8ff, 0.55);
      fill2.position.set(-0.8, 0.2, -0.6);
      this.scene.add(fill2);
      const rim = new THREE.DirectionalLight(0xffd9a8, 0.75);
      rim.position.set(-0.3, -0.6, 1.2);
      this.scene.add(rim);
      const amb = new THREE.AmbientLight(0xffffff, 0.38);
      this.scene.add(amb);

      this.root = new THREE.Group();
      this.holder = new THREE.Group();
      this.root.add(this.holder);
      this.camera.add(this.root);

      // 枪口闪光
      const flashMat = window.MAT.sprite.flash.clone();
      this.flashSprite = new THREE.Sprite(flashMat);
      this.flashSprite.scale.set(0.34, 0.34, 1);
      this.flashSprite.visible = false;
      this.holder.add(this.flashSprite);

      // 手持模型整体缩放（第一人称比例）
      this.holder.scale.setScalar(0.74);

      // 世界补光（枪火照亮场景）
      this.flashLight = new THREE.PointLight(0xffbb66, 0, 12, 2);
      this.flashLight.visible = false;
      if (game && game.scene) game.scene.add(this.flashLight);

      return this;
    },

    resize(aspect) {
      if (this.camera) { this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }
    },

    setFov(fov) {
      // 手持武器用独立焦距，兼顾视野与模型比例
      this.camera.fov = U.clamp(fov * 0.72, 42, 78);
      this.camera.updateProjectionMatrix();
    },

    /** 换装武器 */
    setWeapon(effective, atts, skin, opts) {
      opts = opts || {};
      this.weapon = effective;
      this.atts = atts || {};
      this.skin = skin || 'default';
      if (this.model) { this.holder.remove(this.model); this.model.traverse(o => { if (o.geometry && o.userData.disposable) o.geometry.dispose(); }); }
      const built = window.WeaponArt.build(effective.id, this.atts, this.skin);
      this.model = built.group;
      this.art = built;
      this.holder.add(this.model);
      this.flashSprite.position.copy(built.muzzle);
      this.flashSprite.position.z -= 0.02;
      this.reloading = false;
      if (!opts.noDraw) this.startDraw();
      this.setADS(false, true);
      return built;
    },

    startDraw() {
      this.drawing = true;
      this.drawT = 0;
      this.drawDur = this.weapon ? U.clamp(this.weapon.draw, 0.35, 1.1) : 0.5;
    },

    startHolster(cb) {
      this.holstering = true;
      this.holsterT = 0;
      this._holsterCb = cb;
      this.reloading = false;
    },

    startReload(dur, onDone, onEvent) {
      if (this.reloading) return false;
      this.reloading = true;
      this.reloadT = 0;
      this.reloadDur = dur;
      this._reloadDone = onDone;
      this._reloadEvents = onEvent;
      this._firedEvents = {};
      return true;
    },

    cancelReload() { this.reloading = false; this._reloadDone = null; },

    startKnife(onHit) {
      this.knifeT = 0;
      this._knifeHit = onHit;
      this._knifeHitDone = false;
    },

    setADS(on, instant) {
      this.adsTarget = on ? 1 : 0;
      if (instant) this.ads = this.adsTarget;
    },

    /** 开火视觉反馈 */
    onFire(power) {
      const p = power === undefined ? 1 : power;
      this.recoilZ.kick(-1.6 * p);
      this.recoilPitch.kick(2.1 * p);
      this.recoilYaw.kick(0.9 * p * (Math.random() - 0.5) * 2);
      this.swayX.kick((Math.random() - 0.5) * 1.2 * p);
      // 枪口闪光
      this.flashT = 0.055;
      this.flashSprite.visible = true;
      const fm = this.flashSprite.material;
      fm.opacity = 0.95;
      const s = 0.26 + Math.random() * 0.16;
      this.flashSprite.scale.set(s, s, 1);
      this.flashSprite.material.rotation = Math.random() * 6.28;
      // 世界补光
      if (this.flashLight) {
        const wp = this.getMuzzleWorld();
        this.flashLight.position.copy(wp);
        this.flashLight.intensity = 9 * p;
        this.flashLight.visible = true;
      }
      // 抛壳
      this.spawnShell();
    },

    spawnShell() {
      if (!this.weapon || this.weapon.shell === null) return;
      if (this.shells.length > 10) return;
      const geo = new THREE.BoxGeometry(0.012, 0.012, 0.03);
      const mat = new THREE.MeshStandardMaterial({ color: 0xd4a24a, metalness: 0.9, roughness: 0.3 });
      const m = new THREE.Mesh(geo, mat);
      m.userData.disposable = true;
      const p = this.art ? this.art.eject : new THREE.Vector3();
      m.position.copy(p);
      this.holder.add(m);
      this.shells.push({
        mesh: m, life: 1.4,
        vel: new THREE.Vector3(U.rnd(0.6, 1.4), U.rnd(0.7, 1.4), U.rnd(0.2, 0.7)),
        spin: new THREE.Vector3(U.rnd(-14, 14), U.rnd(-14, 14), U.rnd(-14, 14))
      });
    },

    getMuzzleWorld() {
      const v = new THREE.Vector3();
      if (this.art) {
        v.copy(this.art.muzzle);
        this.holder.localToWorld(v);
      }
      return v;
    },

    /* --------------------------------------------------------------- 主更新 */
    update(dt, state) {
      if (!this.weapon) return;
      if (!this.scene.environment) {
        const env = window.MAT.makeStudioEnv(window.Engine.renderer) || window.MAT.env;
        if (env) this.scene.environment = env;
      }
      state = state || {};
      const look = state.look || { x: 0, y: 0 };
      const speed = state.speed || 0;
      const onGround = state.onGround !== false;
      const crouch = state.crouch ? 1 : 0;

      // 开镜过渡
      const adsSpeed = this.weapon.adsTime > 0 ? 1 / Math.max(0.08, this.weapon.adsTime) : 8;
      this.ads = U.damp(this.ads, this.adsTarget, adsSpeed * 2.4, dt);

      // 呼吸与走动摆动
      this.bobPhase += dt * (5.4 + speed * 1.5);
      const bobAmp = (state.settings && state.settings.viewBob === false) ? 0 : (1 - this.ads * 0.82);
      const bobX = Math.sin(this.bobPhase) * 0.011 * Math.min(1, speed / 4) * bobAmp;
      const bobY = -Math.abs(Math.cos(this.bobPhase)) * 0.008 * Math.min(1, speed / 4) * bobAmp;
      const breathe = Math.sin(performance.now() * 0.0011) * 0.0016 * (1 - this.ads * 0.7);

      // 视角惯性
      this.swayX.target = U.clamp(-look.x * 0.55, -0.05, 0.05);
      this.swayY.target = U.clamp(look.y * 0.45, -0.045, 0.045);
      const sx = this.swayX.update(105, 15, dt);
      const sy = this.swayY.update(105, 15, dt);

      // 后坐恢复
      const rz = this.recoilZ.update(120, 16, dt);
      const rp = this.recoilPitch.update(110, 15, dt);
      const ry = this.recoilYaw.update(100, 14, dt);

      // 位置/旋转插值：腰射 ↔ 开镜
      const t = this.ads;
      const px = U.lerp(this.basePos.x, this.adsPos.x, t) + sx + bobX * (1 - t);
      const py = U.lerp(this.basePos.y, this.adsPos.y, t) + sy + bobY + breathe;
      const pz = U.lerp(this.basePos.z, this.adsPos.z, t) + rz * 0.045;

      // 换弹动画
      let reloadPitch = 0, reloadYaw = 0, reloadRoll = 0, reloadDrop = 0, reloadPush = 0;
      if (this.reloading) {
        this.reloadT += dt;
        const k = U.clamp(this.reloadT / this.reloadDur, 0, 1);
        // 三段：压下 → 抖动 → 回位
        const down = k < 0.22 ? U.smoothstep(k / 0.22) : (k < 0.78 ? 1 : 1 - U.smoothstep((k - 0.78) / 0.22));
        reloadPitch = -0.55 * down;
        reloadRoll = 0.42 * down;
        reloadYaw = 0.14 * down;
        reloadDrop = -0.1 * down;
        reloadPush = 0.05 * down;
        // 抖动（插入弹匣）
        if (k > 0.35 && k < 0.62) {
          const w = Math.sin((k - 0.35) * 60) * 0.012 * (1 - (k - 0.35) / 0.27);
          reloadPitch += w * 2.2;
          reloadDrop += w;
        }
        if (this._reloadEvents) {
          [0.18, 0.42, 0.72, 0.9].forEach((pt, i) => {
            if (k >= pt && !this._firedEvents['r' + i]) {
              this._firedEvents['r' + i] = true;
              this._reloadEvents(i, this.reloadDur);
            }
          });
        }
        if (k >= 1) {
          this.reloading = false;
          if (this._reloadDone) this._reloadDone();
        }
      }

      // 切枪动画
      let drawOffset = 0, drawRot = 0;
      if (this.drawing) {
        this.drawT += dt;
        const k = U.clamp(this.drawT / this.drawDur, 0, 1);
        const e = U.easeOutCubic(k);
        drawOffset = (1 - e) * -0.34;
        drawRot = (1 - e) * -0.85;
        if (k >= 1) this.drawing = false;
      }
      if (this.holstering) {
        this.holsterT += dt;
        const k = U.clamp(this.holsterT / Math.max(0.12, (this.weapon.holster || 0.4)), 0, 1);
        const e = U.easeInCubic(k);
        drawOffset = e * -0.3;
        drawRot = e * -0.8;
        if (k >= 1) {
          this.holstering = false;
          if (this._holsterCb) { const cb = this._holsterCb; this._holsterCb = null; cb(); }
        }
      }

      // 刀击动画
      let knifePitch = 0, knifeRoll = 0, knifeZ = 0, knifeY = 0;
      if (this.knifeT >= 0) {
        this.knifeT += dt;
        const k = U.clamp(this.knifeT / this.knifeDur, 0, 1);
        if (k < 0.35) {
          const e = U.easeOutCubic(k / 0.35);
          knifePitch = e * 0.5;
          knifeRoll = e * -0.9;
          knifeZ = e * 0.1;
          knifeY = e * 0.06;
        } else if (k < 0.62) {
          const e = U.easeOutCubic((k - 0.35) / 0.27);
          knifePitch = 0.5 - e * 1.15;
          knifeRoll = -0.9 + e * 1.5;
          knifeZ = 0.1 - e * 0.35;
          knifeY = 0.06 - e * 0.18;
          if (!this._knifeHitDone && e > 0.35) {
            this._knifeHitDone = true;
            if (this._knifeHit) this._knifeHit();
          }
        } else {
          const e = U.smoothstep((k - 0.62) / 0.38);
          knifePitch = -0.65 * (1 - e);
          knifeRoll = 0.6 * (1 - e);
          knifeZ = -0.25 * (1 - e);
          knifeY = -0.12 * (1 - e);
        }
        if (k >= 1) this.knifeT = -1;
      }

      // 落地位移
      const landOffset = state.landKick || 0;

      this.root.position.set(0, 0, 0);
      this.holder.position.set(
        px + reloadPush + knifeZ * 0.4,
        py + reloadDrop + drawOffset + knifeY - landOffset * 0.05,
        pz + drawOffset * 0.5
      );
      this.holder.rotation.set(
        this.baseRot.x + (this.adsRot.x - this.baseRot.x) * t - rp * 0.006 - reloadPitch + drawRot + knifePitch,
        this.baseRot.y + (this.adsRot.y - this.baseRot.y) * t - ry * 0.004 + reloadYaw,
        this.baseRot.z + (this.adsRot.z - this.baseRot.z) * t + reloadRoll * 0.6 + knifeRoll * 0.5 + sx * 1.4
      );

      // 视角侧倾（移动/受击）
      const targetRoll = state.roll || 0;
      this.camRoll.v = U.damp(this.camRoll.v, targetRoll, 9, dt);
      this.camera.rotation.z = this.camRoll.v;

      // 枪口闪光衰减
      if (this.flashT > 0) {
        this.flashT -= dt;
        const f = Math.max(0, this.flashT / 0.055);
        this.flashSprite.material.opacity = f;
        this.flashSprite.scale.setScalar((0.26 + (1 - f) * 0.1) * (this.weapon.flashMul || 1) * (1 - this.ads * 0.25));
        if (this.flashLight) this.flashLight.intensity = 9 * f * (this.weapon.flashMul || 1);
        if (this.flashT <= 0) {
          this.flashSprite.visible = false;
          if (this.flashLight) { this.flashLight.visible = false; this.flashLight.intensity = 0; }
        }
      }

      // 抛壳物理
      for (let i = this.shells.length - 1; i >= 0; i--) {
        const s = this.shells[i];
        s.life -= dt;
        s.vel.y -= 6.5 * dt;
        s.mesh.position.addScaledVector(s.vel, dt);
        s.mesh.rotation.x += s.spin.x * dt;
        s.mesh.rotation.y += s.spin.y * dt;
        s.mesh.rotation.z += s.spin.z * dt;
        if (s.life <= 0) {
          this.holder.remove(s.mesh);
          s.mesh.geometry.dispose();
          s.mesh.material.dispose();
          this.shells.splice(i, 1);
        }
      }
    },

    /** 供 HUD 使用：当前散布可视化 */
    getAimBlend() { return this.ads; }
  };

  window.ViewModel = ViewModel;
})();
