/* ==========================================================================
   FIRELINE · gameplay/combat.js
   弹道与命中：射线判定 / 穿透 / 伤害衰减 / 曳光 / 弹孔 / 火花 / 手雷 / 爆炸
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;

  const Combat = {
    game: null, scene: null,
    tracers: [], decals: [], sparks: [], smokes: [], grenades: [], lights: [],
    decalIndex: 0, MAX_DECALS: 110,
    tracerGeo: null, tracerMat: null,

    init(game) {
      this.game = game;
      this.scene = game.scene;
      this.actorList = game.actors;

      // 曳光弹池
      const tGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 5, 1, true);
      tGeo.rotateX(Math.PI / 2); // 沿 -Z 轴向
      this.tracerGeo = tGeo;
      for (let i = 0; i < 36; i++) {
        const m = new THREE.Mesh(tGeo, new THREE.MeshBasicMaterial({
          color: 0xffd9a0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
          depthWrite: false, side: THREE.DoubleSide
        }));
        m.visible = false;
        m.frustumCulled = false;
        this.scene.add(m);
        this.tracers.push({ mesh: m, life: 0, maxLife: 0.001 });
      }

      // 弹孔池
      const dGeo = new THREE.PlaneGeometry(1, 1);
      this.decalGeo = dGeo;
      for (let i = 0; i < this.MAX_DECALS; i++) {
        const m = new THREE.Mesh(dGeo, window.MAT.mat.bulletHole);
        m.visible = false;
        m.renderOrder = 2;
        this.scene.add(m);
        this.decals.push(m);
      }
      return this;
    },

    applySpread(dir, deg) {
      if (!deg || deg <= 0) return dir.clone();
      const rad = deg * Math.PI / 180;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * rad;
      // 构造正交基
      const up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      const right = new THREE.Vector3().crossVectors(dir, up).normalize();
      const up2 = new THREE.Vector3().crossVectors(right, dir).normalize();
      const out = dir.clone()
        .addScaledVector(right, Math.cos(a) * Math.tan(r))
        .addScaledVector(up2, Math.sin(a) * Math.tan(r))
        .normalize();
      return out;
    },

    /* ------------------------------------------------------------ 开火 */
    fire(actor, opts) {
      const g = this.game, w = opts.weapon, origin = opts.origin, dir = opts.dir;
      const range = w.range || 120;
      let damage = w.damage;
      let penetrations = 0;
      const maxPen = w.penetration > 0.7 ? 2 : (w.penetration > 0.3 ? 1 : 0);
      let curOrigin = origin.clone();
      let curDir = dir.clone();
      let remaining = range;
      let endPoint = origin.clone().addScaledVector(dir, range);
      let hitSomething = false;

      for (let iter = 0; iter < 3; iter++) {
        const worldHits = Collide.raycast(curOrigin, curDir, remaining, {});
        const actorHit = this.raycastActors(curOrigin, curDir, remaining, actor);
        const worldHit = worldHits.length ? worldHits[0] : null;

        if (actorHit && (!worldHit || actorHit.dist < worldHit.dist)) {
          // 命中角色
          const target = actorHit.actor;
          const mult = actorHit.part === 'head' ? w.headMul : (actorHit.part === 'legs' ? 0.72 : 1);
          const distFall = U.lerp(1, 0.62, U.clamp(actorHit.dist / range, 0, 1));
          const dmg = damage * mult * distFall;
          const dealt = target.takeDamage(dmg, actor, {
            headshot: actorHit.part === 'head', weapon: w.id, weaponName: w.name, dist: actorHit.dist
          });
          this.bloodFX(actorHit.point, actorHit.normal);
          if (g.onDamage) g.onDamage(actor, target, dmg, actorHit.part, w);
          endPoint = actorHit.point;
          hitSomething = true;
          // 玩家命中反馈
          if (actor && actor.isPlayer) {
            SFX.play(actorHit.part === 'head' ? 'headshot_ping' : 'hit_flesh', { vol: 0.85 });
            if (g.hud) g.hud.hitMarker(actorHit.part === 'head', !!target.alive === false);
          }
          break;
        }

        if (worldHit) {
          const tag = worldHit.tag || 'concrete';
          this.impactFX(worldHit.point, worldHit.normal, tag);
          endPoint = worldHit.point;
          hitSomething = true;
          // 穿透判定
          const canPen = worldHit.box && worldHit.box.penetrable && penetrations < maxPen;
          if (canPen) {
            penetrations++;
            damage *= 0.62;
            const push = 0.06;
            curOrigin = worldHit.point.clone().addScaledVector(curDir, push);
            remaining -= worldHit.dist + push;
            if (remaining <= 0.5) break;
            continue;
          }
          this.addDecal(worldHit.point, worldHit.normal, tag);
          break;
        }
        break;
      }

      // 曳光（玩家与近距离的敌人可见）
      const showTracer = !actor || actor.isPlayer || (g.player && g.player.actor &&
        g.player.actor.pos.distanceTo(actor.pos) < 42);
      if (showTracer) {
        const col = w.tracer || 0xffd9a0;
        this.tracer(origin.clone().addScaledVector(dir, 0.6), endPoint, col, w.cls === 'sniper' ? 1.6 : 1);
      }
      // 枪口附近烟与光
      if (actor && actor.isPlayer) {
        this.muzzleSmoke();
      }
      return { hit: hitSomething, end: endPoint };
    },

    /** 射线 vs 所有存活角色 */
    raycastActors(origin, dir, maxDist, shooter) {
      let best = null;
      const list = this.actorList || [];
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (!a || !a.alive || a === shooter) continue;
        if (shooter && a.team === shooter.team && !this.friendlyFire) continue;
        const hit = a.rayHit(origin, dir, maxDist);
        if (hit && (!best || hit.dist < best.dist)) best = hit;
      }
      return best;
    },

    /* ------------------------------------------------------------ 近战 */
    knife(actor, ray, withAnim) {
      if (!actor || !actor.alive) return false;
      const w = actor.current && actor.current.cls === 'melee' ? actor.current : window.WEAPONS.get('knife');
      const origin = ray.origin.clone();
      const dir = ray.dir.clone();
      const range = 2.1;
      // 先看角色
      const actorHit = this.raycastActors(origin, dir, range, actor);
      if (actorHit) {
        const target = actorHit.actor;
        // 背刺判定
        const toTarget = new THREE.Vector3().subVectors(target.pos, actor.pos).normalize();
        const facing = new THREE.Vector3(-Math.sin(target.yaw), 0, -Math.cos(target.yaw));
        const back = toTarget.dot(facing) > 0.35;
        const dmg = back ? w.backDamage : w.damage;
        target.takeDamage(dmg, actor, { headshot: false, weapon: 'knife', weaponName: '战术匕首', melee: true, back });
        this.bloodFX(actorHit.point, actorHit.normal);
        SFX.play('knife_hit', { vol: 0.9 });
        if (actor.isPlayer && this.game.hud) this.game.hud.hitMarker(false);
        if (this.game.onDamage) this.game.onDamage(actor, target, dmg, 'body', w);
        return true;
      }
      // 再看墙面
      const hits = Collide.raycast(origin, dir, range, {});
      if (hits.length) {
        this.impactFX(hits[0].point, hits[0].normal, hits[0].tag);
        SFX.play('knife_hit_wall', { vol: 0.7 });
        return true;
      }
      return false;
    },

    /* ------------------------------------------------------------ 视觉特效 */
    tracer(from, to, color, thickness) {
      const t = this.tracers.find(x => x.life <= 0) || this.tracers[0];
      const len = from.distanceTo(to);
      if (len < 0.2) return;
      const m = t.mesh;
      m.position.copy(from).add(to).multiplyScalar(0.5);
      m.lookAt(to);
      m.scale.set(thickness || 1, thickness || 1, len);
      m.material.color.setHex(color);
      m.material.opacity = 0.85;
      m.visible = true;
      t.life = 0.055;
      t.maxLife = 0.055;
    },

    addDecal(point, normal, tag) {
      if (this.decalIndex >= this.decals.length) this.decalIndex = 0;
      const m = this.decals[this.decalIndex++];
      m.material = window.MAT.mat.bulletHole;
      m.position.copy(point).addScaledVector(normal, 0.012);
      const look = point.clone().add(normal);
      m.lookAt(look);
      m.rotateZ(Math.random() * Math.PI * 2);
      const s = U.rnd(0.06, 0.11);
      m.scale.set(s, s, s);
      m.visible = true;
    },

    impactFX(point, normal, tag) {
      // 火花
      const n = tag === 'metal' ? 8 : 5;
      for (let i = 0; i < n; i++) {
        this.spawnSpark(point, normal, tag);
      }
      // 尘土
      if (tag === 'concrete' || tag === 'stone' || tag === 'stone2' || tag === 'sand' || tag === 'rock') {
        this.spawnDust(point, normal);
      }
      const sname = tag === 'metal' ? 'hit_metal' : (tag === 'wood' ? 'hit_wood' : 'hit_concrete');
      SFX.playAt(sname, point, { vol: 0.5 });
    },

    spawnSpark(point, normal, tag) {
      const sp = this.getSpark();
      if (!sp) return;
      const m = sp.mesh;
      m.material = window.MAT.sprite.spark;
      m.position.copy(point).addScaledVector(normal, 0.04);
      m.scale.setScalar(U.rnd(0.045, 0.1));
      m.visible = true;
      const dirv = normal.clone().multiplyScalar(0.6).add(new THREE.Vector3(U.rnd(-1, 1), U.rnd(-0.2, 1), U.rnd(-1, 1)).normalize());
      sp.vel.copy(dirv).multiplyScalar(U.rnd(2.2, 7));
      sp.life = U.rnd(0.16, 0.34);
      sp.maxLife = sp.life;
    },

    spawnDust(point, normal) {
      const sp = this.getSpark();
      if (!sp) return;
      const m = sp.mesh;
      m.material = window.MAT.sprite.smoke;
      m.position.copy(point).addScaledVector(normal, 0.06);
      m.scale.setScalar(U.rnd(0.14, 0.3));
      m.visible = true;
      sp.vel.copy(normal).multiplyScalar(U.rnd(0.4, 1.4)).add(new THREE.Vector3(0, U.rnd(0.2, 0.7), 0));
      sp.life = U.rnd(0.3, 0.55);
      sp.maxLife = sp.life;
      sp.mesh.material.opacity = 0.5;
    },

    getSpark() {
      for (let i = 0; i < this.sparks.length; i++) if (this.sparks[i].life <= 0) return this.sparks[i];
      if (this.sparks.length > 90) return null;
      const m = new THREE.Sprite(window.MAT.sprite.spark.clone());
      m.visible = false;
      this.scene.add(m);
      const o = { mesh: m, vel: new THREE.Vector3(), life: 0, maxLife: 1, gravity: 1 };
      this.sparks.push(o);
      return o;
    },

    bloodFX(point, normal) {
      for (let i = 0; i < 7; i++) {
        const sp = this.getSpark();
        if (!sp) break;
        const m = sp.mesh;
        m.material = window.MAT.sprite.blood;
        m.position.copy(point).addScaledVector(normal, 0.04);
        m.scale.setScalar(U.rnd(0.06, 0.17));
        m.visible = true;
        sp.vel.copy(normal).multiplyScalar(U.rnd(0.6, 2.2)).add(new THREE.Vector3(U.rnd(-1.2, 1.2), U.rnd(-0.4, 1.4), U.rnd(-1.2, 1.2)));
        sp.life = U.rnd(0.22, 0.5);
        sp.maxLife = sp.life;
      }
    },

    muzzleSmoke() {
      const sp = this.getSpark();
      if (!sp) return;
      const vm = window.ViewModel;
      const p = vm.getMuzzleWorld();
      const m = sp.mesh;
      m.material = window.MAT.sprite.smoke;
      m.position.copy(p);
      m.scale.setScalar(0.16);
      m.visible = true;
      m.material.opacity = 0.24;
      sp.vel.set(U.rnd(-0.3, 0.3), U.rnd(0.2, 0.6), U.rnd(-0.3, 0.3));
      sp.life = 0.4;
      sp.maxLife = 0.4;
    },

    /* ------------------------------------------------------------ 手雷 */
    throwGrenade(actor, dir, type) {
      const geo = new THREE.SphereGeometry(0.09, 10, 8);
      const color = type === 'flash' ? 0xdddddd : (type === 'smoke' ? 0x6a7a6a : 0x3a4a3a);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.5 }));
      m.castShadow = true;
      const pos = actor.eyePos().clone().addScaledVector(dir, 0.4);
      m.position.copy(pos);
      this.scene.add(m);
      const vel = dir.clone().multiplyScalar(17).add(new THREE.Vector3(0, 2.4, 0));
      this.grenades.push({
        mesh: m, pos: pos.clone(), vel, type: type || 'he',
        fuse: type === 'flash' ? 1.6 : (type === 'smoke' ? 2.2 : 2.6),
        owner: actor, bounces: 0
      });
      SFX.play('grenade_pin', { vol: 0.7 });
      SFX.playAt('knife_swing', actor.pos, { vol: 0.4 });
      return true;
    },

    explode(pos, opts) {
      opts = opts || {};
      const radius = opts.radius || 7;
      const damage = opts.damage || 105;
      // 特效
      this.explosionFX(pos, radius);
      SFX.playAt('explosion', pos, { vol: 1 });
      // 伤害
      const list = this.actorList || [];
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (!a || !a.alive) continue;
        const d = a.pos.distanceTo(pos);
        if (d > radius) continue;
        const los = Collide.lineOfSight(pos.clone().add(new THREE.Vector3(0, 0.4, 0)), a.chestPos(), {});
        let dmg = damage * (1 - d / radius);
        if (!los) dmg *= 0.35;
        if (dmg > 1) {
          a.takeDamage(dmg, opts.owner || null, { explosive: true, weaponName: '高爆手雷' });
          if (opts.owner && this.game.onDamage) this.game.onDamage(opts.owner, a, dmg, 'body', { name: '手雷', id: 'he' });
        }
      }
      // 玩家震屏
      const g = this.game;
      if (g.player && g.player.actor) {
        const d = g.player.actor.pos.distanceTo(pos);
        if (d < radius * 2.2) {
          g.player.shake = Math.min(1, g.player.shake + (1 - d / (radius * 2.2)) * 0.9);
          if (g.hud && d < radius * 1.6) g.hud.flash(0.35 * (1 - d / (radius * 1.6)), '#ffddaa');
        }
      }
      // 焦痕
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(radius * 0.9, radius * 0.9), window.MAT.mat.scorch);
      decal.rotation.x = -Math.PI / 2;
      decal.position.copy(pos);
      decal.position.y = Math.max(0.02, Collide.groundY(pos.x, pos.z, pos.y + 1, 8) + 0.02);
      this.scene.add(decal);
      this.decals.push(decal);
    },

    explosionFX(pos, radius) {
      // 闪光
      const light = new THREE.PointLight(0xffa040, 60, radius * 3.4, 2);
      light.position.copy(pos).add(new THREE.Vector3(0, 0.6, 0));
      this.scene.add(light);
      this.lights.push({ light, life: 0.32, maxLife: 0.32, base: 60 });
      // 火球
      for (let i = 0; i < 12; i++) {
        const sp = this.getSpark();
        if (!sp) break;
        const m = sp.mesh;
        m.material = window.MAT.sprite.flash.clone();
        m.material.color.setHex(i % 2 ? 0xffc060 : 0xff8a30);
        m.position.copy(pos).add(new THREE.Vector3(U.rnd(-0.4, 0.4), U.rnd(0, 0.7), U.rnd(-0.4, 0.4)));
        m.scale.setScalar(U.rnd(0.5, 1.4));
        m.visible = true;
        sp.vel.set(U.rnd(-3, 3), U.rnd(1, 5), U.rnd(-3, 3));
        sp.life = U.rnd(0.18, 0.42);
        sp.maxLife = sp.life;
      }
      // 烟柱
      for (let i = 0; i < 16; i++) {
        const sp = this.getSpark();
        if (!sp) break;
        const m = sp.mesh;
        m.material = window.MAT.sprite.smoke.clone();
        m.material.color.setHex(0x555049);
        m.material.opacity = 0.6;
        m.position.copy(pos).add(new THREE.Vector3(U.rnd(-1, 1), U.rnd(0, 1.4), U.rnd(-1, 1)));
        m.scale.setScalar(U.rnd(0.6, 1.8));
        m.visible = true;
        sp.vel.set(U.rnd(-1.2, 1.2), U.rnd(0.8, 2.4), U.rnd(-1.2, 1.2));
        sp.life = U.rnd(0.8, 1.8);
        sp.maxLife = sp.life;
      }
      // 碎片
      for (let i = 0; i < 14; i++) {
        this.spawnSpark(pos.clone().add(new THREE.Vector3(0, 0.3, 0)), new THREE.Vector3(0, 1, 0), 'metal');
      }
    },

    /* ------------------------------------------------------------ 更新 */
    update(dt) {
      // 曳光
      for (let i = 0; i < this.tracers.length; i++) {
        const t = this.tracers[i];
        if (t.life > 0) {
          t.life -= dt;
          t.mesh.material.opacity = Math.max(0, t.life / t.maxLife) * 0.85;
          if (t.life <= 0) t.mesh.visible = false;
        }
      }
      // 火花
      for (let i = 0; i < this.sparks.length; i++) {
        const s = this.sparks[i];
        if (s.life <= 0) continue;
        s.life -= dt;
        if (s.life <= 0) { s.mesh.visible = false; continue; }
        s.vel.y -= 9 * dt * s.gravity;
        s.mesh.position.addScaledVector(s.vel, dt);
        const k = s.life / s.maxLife;
        if (s.mesh.material.map === window.MAT.sprite.smoke.map) {
          s.mesh.material.opacity = k * 0.5;
          s.mesh.scale.multiplyScalar(1 + dt * 1.4);
        } else {
          s.mesh.material.opacity = k;
        }
      }
      // 爆炸灯
      for (let i = this.lights.length - 1; i >= 0; i--) {
        const l = this.lights[i];
        l.life -= dt;
        l.light.intensity = Math.max(0, l.life / l.maxLife) * l.base;
        if (l.life <= 0) {
          this.scene.remove(l.light);
          this.lights.splice(i, 1);
        }
      }
      // 手雷
      for (let i = this.grenades.length - 1; i >= 0; i--) {
        const g = this.grenades[i];
        g.fuse -= dt;
        g.vel.y -= 19 * dt;
        const step = g.vel.clone().multiplyScalar(dt);
        const next = g.pos.clone().add(step);
        // 简易碰撞：逐轴测试
        const hits = Collide.raycast(g.pos, step.clone().normalize(), step.length() + 0.1, {});
        if (hits.length) {
          const h = hits[0];
          const n = h.normal;
          g.pos.copy(h.point).addScaledVector(n, 0.11);
          const dot = g.vel.dot(n);
          g.vel.addScaledVector(n, -dot * 1.6);
          g.vel.multiplyScalar(0.62);
          if (g.vel.length() > 2.2) SFX.playAt('grenade_bounce', g.pos, { vol: 0.6 });
        } else {
          g.pos.copy(next);
        }
        g.mesh.position.copy(g.pos);
        g.mesh.rotation.x += dt * 6;
        g.mesh.rotation.z += dt * 4;
        if (g.fuse <= 0) {
          this.scene.remove(g.mesh);
          g.mesh.geometry.dispose();
          this.grenades.splice(i, 1);
          if (g.type === 'he') {
            this.explode(g.pos.clone(), { radius: 7.2, damage: 108, owner: g.owner });
          } else if (g.type === 'flash') {
            this.flashbang(g.pos.clone(), g.owner);
          } else if (g.type === 'smoke') {
            this.smokeGrenade(g.pos.clone());
          }
        }
      }
      // 烟幕寿命
      for (let i = this.smokes.length - 1; i >= 0; i--) {
        const s = this.smokes[i];
        s.life -= dt;
        s.mesh.material.opacity = U.clamp(s.life / 2, 0, 0.62);
        s.mesh.scale.multiplyScalar(1 + dt * 0.03);
        if (s.life <= 0) {
          this.scene.remove(s.mesh);
          this.smokes.splice(i, 1);
        }
      }
    },

    flashbang(pos, owner) {
      const g = this.game;
      SFX.playAt('flash_bang', pos, { vol: 1 });
      this.explosionFX(pos, 3);
      if (!g.player || !g.player.actor) return;
      const a = g.player.actor;
      const to = a.eyePos().sub(pos);
      const dist = to.length();
      if (dist > 22) return;
      const camDir = new THREE.Vector3();
      g.camera.getWorldDirection(camDir);
      const facing = camDir.dot(to.normalize());
      const los = Collide.lineOfSight(pos, a.eyePos(), {});
      let amount = (1 - dist / 22) * (facing > 0.2 ? 1 : 0.45);
      if (!los) amount *= 0.5;
      if (amount > 0.1) {
        g.hud.flash(Math.min(1, amount * 1.5), '#ffffff', 1.6);
        SFX.play('flash_bang', { vol: 0.4 });
        if (g.player) g.player.flashed = Math.min(1, amount * 1.4);
      }
    },

    smokeGrenade(pos) {
      SFX.playAt('smoke_pop', pos, { vol: 0.9 });
      const mat = window.MAT.sprite.smoke.clone();
      mat.opacity = 0.5;
      mat.color.setHex(0xdfe6ea);
      const sp = new THREE.Sprite(mat);
      sp.position.copy(pos).add(new THREE.Vector3(0, 1.2, 0));
      sp.scale.setScalar(6);
      this.scene.add(sp);
      this.smokes.push({ mesh: sp, life: 14, pos: sp.position.clone(), radius: 3.4 });
      // 初始喷发
      for (let i = 0; i < 12; i++) {
        const s = this.getSpark();
        if (!s) break;
        s.mesh.material = window.MAT.sprite.smoke.clone();
        s.mesh.material.opacity = 0.6;
        s.mesh.position.copy(pos).add(new THREE.Vector3(U.rnd(-1, 1), U.rnd(0.2, 1.4), U.rnd(-1, 1)));
        s.mesh.scale.setScalar(U.rnd(0.8, 1.8));
        s.mesh.visible = true;
        s.vel.set(U.rnd(-1.6, 1.6), U.rnd(0.4, 1.6), U.rnd(-1.6, 1.6));
        s.life = U.rnd(0.7, 1.4); s.maxLife = s.life;
      }
    },

    /** 视线是否被烟幕遮挡（供 AI 使用） */
    smokeBlocked(a, b) {
      for (let i = 0; i < this.smokes.length; i++) {
        const s = this.smokes[i];
        if (s.life <= 2) continue;
        const mid = a.clone().add(b).multiplyScalar(0.5);
        if (mid.distanceTo(s.pos) < s.radius * 1.15) return true;
        // 线段到球心距离
        const ab = new THREE.Vector3().subVectors(b, a);
        const ac = new THREE.Vector3().subVectors(s.pos, a);
        const t = U.clamp(ac.dot(ab) / Math.max(1e-5, ab.lengthSq()), 0, 1);
        const closest = a.clone().addScaledVector(ab, t);
        if (closest.distanceTo(s.pos) < s.radius) return true;
      }
      return false;
    }
  };

  window.Combat = Combat;
})();
