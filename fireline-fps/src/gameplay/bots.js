/* ==========================================================================
   FIRELINE · gameplay/bots.js
   AI：导航网格 A*、感知系统、交战/架点/推进/爆破任务、难度分级
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;

  const DIFF = [
    { name: '新兵', react: 0.55, aimSpeed: 2.6, jitter: 3.6, fov: 130, sight: 42, spreadMul: 2.3, headChance: 0.06, hear: 12, retreat: 0.15 },
    { name: '老兵', react: 0.34, aimSpeed: 4.6, jitter: 2.0, fov: 155, sight: 58, spreadMul: 1.5, headChance: 0.16, hear: 18, retreat: 0.3 },
    { name: '精英', react: 0.22, aimSpeed: 6.6, jitter: 1.15, fov: 175, sight: 72, spreadMul: 1.05, headChance: 0.3, hear: 24, retreat: 0.42 },
    { name: '噩梦', react: 0.14, aimSpeed: 9.0, jitter: 0.62, fov: 190, sight: 88, spreadMul: 0.8, headChance: 0.45, hear: 30, retreat: 0.55 }
  ];

  const Bots = {
    game: null, nav: null, list: [],

    init(game) {
      this.game = game;
      this.list = [];
      return this;
    },

    /* -------------------------------------------------- 导航网格 */
    buildNav(map) {
      const step = 2.3;
      const b = map.bounds;
      const nodes = [];
      const cols = Math.ceil((b.maxX - b.minX) / step);
      const rows = Math.ceil((b.maxZ - b.minZ) / step);
      const idx = new Int32Array(cols * rows).fill(-1);
      for (let z = 0; z < rows; z++) {
        for (let x = 0; x < cols; x++) {
          const wx = b.minX + x * step + step / 2;
          const wz = b.minZ + z * step + step / 2;
          // 站人空间检查
          const solidLow = Collide.isSolidAt(wx, 0.5, wz);
          const solidMid = Collide.isSolidAt(wx, 1.3, wz);
          const solidHigh = Collide.isSolidAt(wx, 1.75, wz);
          if (solidLow || solidMid) continue;
          const gy = Collide.groundY(wx, wz, 3.2, 6);
          if (gy < -50) continue;
          if (solidHigh && gy > 0.5) continue;
          const i = nodes.length;
          nodes.push({
            x: wx, z: wz, y: gy, cx: x, cz: z,
            nb: [], cost: 1
          });
          idx[z * cols + x] = i;
        }
      }
      // 邻居
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
      for (let z = 0; z < rows; z++) {
        for (let x = 0; x < cols; x++) {
          const i = idx[z * cols + x];
          if (i < 0) continue;
          const n = nodes[i];
          for (let d = 0; d < dirs.length; d++) {
            const nx = x + dirs[d][0], nz = z + dirs[d][1];
            if (nx < 0 || nz < 0 || nx >= cols || nz >= rows) continue;
            const j = idx[nz * cols + nx];
            if (j < 0) continue;
            const m = nodes[j];
            if (Math.abs(m.y - n.y) > 0.75) continue;
            // 斜向需要两侧都通
            if (dirs[d][0] !== 0 && dirs[d][1] !== 0) {
              const k1 = idx[z * cols + nx], k2 = idx[nz * cols + x];
              if (k1 < 0 || k2 < 0) continue;
            }
            n.nb.push(j);
          }
        }
      }
      this.nav = { nodes, cols, rows, step, idx, bounds: b };
      return this.nav;
    },

    nearestNode(pos) {
      const nav = this.nav;
      if (!nav) return -1;
      const step = nav.step, b = nav.bounds;
      let best = -1, bestD = 1e9;
      const cx = Math.floor((pos.x - b.minX) / step), cz = Math.floor((pos.z - b.minZ) / step);
      for (let r = 0; r <= 3 && best < 0; r++) {
        for (let dz = -r; dz <= r; dz++) {
          for (let dx = -r; dx <= r; dx++) {
            const x = cx + dx, z = cz + dz;
            if (x < 0 || z < 0 || x >= nav.cols || z >= nav.rows) continue;
            const i = nav.idx[z * nav.cols + x];
            if (i < 0) continue;
            const n = nav.nodes[i];
            const d = (n.x - pos.x) ** 2 + (n.z - pos.z) ** 2;
            if (d < bestD) { bestD = d; best = i; }
          }
        }
      }
      return best;
    },

    /** A* 寻路，返回世界坐标点数组 */
    findPath(from, to) {
      const nav = this.nav;
      if (!nav) return [to.clone ? to.clone() : new THREE.Vector3(to.x, to.y, to.z)];
      const s = this.nearestNode(from), t = this.nearestNode(to);
      if (s < 0 || t < 0) return [new THREE.Vector3(to.x, to.y || 0, to.z)];
      if (s === t) return [new THREE.Vector3(to.x, nav.nodes[t].y, to.z)];
      const nodes = nav.nodes;
      const open = [s];
      const gScore = new Map([[s, 0]]);
      const fScore = new Map([[s, 0]]);
      const came = new Map();
      const closed = new Set();
      const h = (i) => Math.hypot(nodes[i].x - nodes[t].x, nodes[i].z - nodes[t].z);
      let guard = 0;
      while (open.length && guard++ < 4000) {
        // 取 f 最小
        let bi = 0, bf = Infinity;
        for (let i = 0; i < open.length; i++) {
          const f = fScore.get(open[i]);
          if (f < bf) { bf = f; bi = i; }
        }
        const cur = open.splice(bi, 1)[0];
        if (cur === t) break;
        closed.add(cur);
        const nbs = nodes[cur].nb;
        for (let k = 0; k < nbs.length; k++) {
          const nb = nbs[k];
          if (closed.has(nb)) continue;
          const d = Math.hypot(nodes[nb].x - nodes[cur].x, nodes[nb].z - nodes[cur].z);
          const ng = gScore.get(cur) + d;
          if (!gScore.has(nb) || ng < gScore.get(nb)) {
            came.set(nb, cur);
            gScore.set(nb, ng);
            fScore.set(nb, ng + h(nb));
            if (open.indexOf(nb) < 0) open.push(nb);
          }
        }
      }
      if (!came.has(t) && s !== t) {
        return [new THREE.Vector3(to.x, to.y || 0, to.z)];
      }
      const path = [];
      let cur = t;
      let guard2 = 0;
      while (cur !== s && guard2++ < 600) {
        const n = nodes[cur];
        path.push(new THREE.Vector3(n.x, n.y, n.z));
        cur = came.get(cur);
        if (cur === undefined) break;
      }
      path.reverse();
      // 路径简化：能直线到达的中间点剔除
      const out = [];
      let anchor = from.clone();
      for (let i = 0; i < path.length; i++) {
        const p = path[i];
        const next = path[i + 1];
        if (!next || !this.straightClear(anchor, next)) {
          out.push(p);
          anchor = p;
        }
      }
      if (out.length === 0) out.push(new THREE.Vector3(to.x, to.y || 0, to.z));
      out.push(new THREE.Vector3(to.x, Math.max(0, to.y || 0), to.z));
      return out;
    },

    straightClear(a, b) {
      const from = a.clone(); from.y += 0.9;
      const to = b.clone(); to.y += 0.9;
      return Collide.lineOfSight(from, to, {});
    },

    /* -------------------------------------------------- 创建 Bot */
    create(opts) {
      const g = this.game;
      const diff = DIFF[U.clamp(opts.difficulty === undefined ? g.difficulty : opts.difficulty, 0, 3)];
      const a = new window.Actor(g, {
        team: opts.team, name: opts.name, isPlayer: false, difficulty: opts.difficulty
      });
      a.brain = {
        diff,
        state: 'patrol',
        target: null,
        lastSeenPos: null,
        lastSeenTime: -99,
        reaction: 0,
        path: [],
        pathTimer: 0,
        repathTimer: 0,
        goal: null,
        strafeDir: Math.random() < 0.5 ? 1 : -1,
        strafeTimer: 0,
        fireTimer: 0,
        burst: 0,
        burstPause: 0,
        aimError: new THREE.Vector2(),
        aimErrorTarget: new THREE.Vector2(),
        scanTimer: Math.random() * 0.4,
        senseTimer: Math.random() * 0.3,
        order: null,
        wanderTimer: 0,
        reloadTimer: 0,
        stuckTimer: 0,
        lastPos: new THREE.Vector3(),
        aggression: U.rnd(0.6, 1.0)
      };
      this.list.push(a);
      return a;
    },

    /* -------------------------------------------------- 感知 */
    sense(bot) {
      const g = this.game, br = bot.brain, d = br.diff;
      let best = null, bestScore = -1e9;
      const eye = bot.eyePos();
      const list = g.actors;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e || !e.alive || e === bot) continue;
        if (e.team === bot.team) continue;
        const dist = bot.pos.distanceTo(e.pos);
        if (dist > d.sight + 30) continue;
        // 听觉：很近的敌人无需视线
        const heard = dist < d.hear && e.moveSpeed > 3.5;
        const chest = e.chestPos();
        const to = chest.clone().sub(eye);
        const dirN = to.clone().normalize();
        const fwd = bot.forward(new THREE.Vector3());
        const dot = fwd.dot(dirN);
        const inFov = dot > Math.cos(U.deg2rad(d.fov / 2));
        if (!inFov && !heard && dist > 8) continue;
        if (!Collide.lineOfSight(eye, chest, {}) || window.Combat.smokeBlocked(eye, chest)) {
          if (heard && dist < d.hear) {
            // 通过声音大致定位
            const score = 40 - dist;
            if (score > bestScore) { bestScore = score; best = e; }
          }
          continue;
        }
        // 评分：距离近 + 视野中心 + 血量低
        const score = 200 - dist * 2 + dot * 40 + (100 - e.health) * 0.4;
        if (score > bestScore) { bestScore = score; best = e; }
      }
      if (best) {
        if (!br.target || br.target !== best) {
          br.reaction = d.react * U.rnd(0.8, 1.3);
        }
        br.target = best;
        br.lastSeenPos = best.pos.clone();
        br.lastSeenTime = g.time;
        if (br.state !== 'engage') br.state = 'engage';
      } else if (br.target) {
        if (g.time - br.lastSeenTime > 3.5 || !br.target.alive) {
          br.target = null;
          br.state = br.lastSeenPos ? 'hunt' : 'patrol';
        }
      }
      return best;
    },

    /* -------------------------------------------------- 主更新 */
    update(dt) {
      const g = this.game;
      const actors = g.actors;
      for (let i = 0; i < this.list.length; i++) {
        const bot = this.list[i];
        const br = bot.brain;
        if (!bot.alive) continue;

        br.senseTimer -= dt;
        if (br.senseTimer <= 0) {
          br.senseTimer = 0.16 + Math.random() * 0.12;
          this.sense(bot);
        }
        if (!bot.current) bot.current = bot.effective(bot.getWeaponId());

        // 感知衰减
        if (br.target && !br.target.alive) { br.target = null; br.state = 'hunt'; }

        // 反应时间
        const canAct = br.reaction <= 0;
        br.reaction -= dt;

        switch (br.state) {
          case 'engage': this.doEngage(bot, dt, canAct, actors); break;
          case 'hunt': this.doHunt(bot, dt, actors); break;
          default: this.doPatrol(bot, dt, actors);
        }

        // 移动与物理
        this.applyMovement(bot, dt);
        // 换弹
        this.handleReload(bot, dt);
      }
    },

    doEngage(bot, dt, canAct, actors) {
      const g = this.game, br = bot.brain, d = br.diff;
      const t = br.target;
      if (!t) { br.state = 'patrol'; return; }
      const eye = bot.eyePos();
      const aimAt = t.chestPos();
      const dist = bot.pos.distanceTo(t.pos);

      // 目标点（带抖动，模拟手抖与预判）
      const lead = new THREE.Vector3().copy(t.vel).multiplyScalar(U.clamp(dist / 90, 0, 0.28));
      aimAt.add(lead);
      aimAt.y += (Math.random() - 0.5) * 0.06 * d.jitter;

      // 期望朝向
      const to = aimAt.clone().sub(eye);
      const wantYaw = Math.atan2(-to.x, -to.z);
      const wantPitch = Math.atan2(to.y, Math.hypot(to.x, to.z));

      const speed = d.aimSpeed * (canAct ? 1 : 0.55);
      bot.yaw = U.angleDamp(bot.yaw, wantYaw, speed, dt);
      bot.pitch = U.damp(bot.pitch, wantPitch, speed * 1.1, dt);

      const yawErr = Math.abs(U.wrapAngle(wantYaw - bot.yaw));
      const pitchErr = Math.abs(wantPitch - bot.pitch);
      const aligned = yawErr < U.deg2rad(3.4 + d.jitter) && pitchErr < U.deg2rad(3.4 + d.jitter);

      // 开火
      const w = bot.current;
      if (!w) return;
      const interval = 60 / Math.max(1, w.rpm);
      br.fireTimer -= dt;
      if (aligned && canAct && br.fireTimer <= 0 && !bot.reloading) {
        const ammo = bot.getAmmo(w.id);
        if (ammo.mag <= 0) { this.startReload(bot); return; }
        // 单发/连发节奏
        if (br.burst > 0) {
          br.burst--;
          if (br.burst === 0) br.burstPause = U.rnd(0.16, 0.4) * (2 - d.aggressionFallback || 1);
        } else if (br.burstPause > 0) {
          br.burstPause -= dt;
          return;
        } else {
          br.burst = w.auto ? U.rndInt(3, 7) : 1;
        }
        // 精度：基础散布 * 难度系数 + 移动惩罚
        const baseSpread = w.spread + (bot.moveSpeed / 5) * w.spreadMove;
        const spread = baseSpread * d.spreadMul * (bot.onGround ? 1 : 1.8) + d.jitter * 0.4;

        ammo.mag--;
        bot.lastFire = g.time;
        br.fireTimer = interval;
        const fireOrigin = eye.clone().addScaledVector(bot.forward(new THREE.Vector3()), 0.35);
        const dir = to.clone().normalize();
        const aimDir = window.Combat.applySpread(dir, spread);

        if (w.cls === 'melee') {
          window.Combat.knife(bot, { origin: eye, dir });
        } else if (w.pellets && w.pellets > 1) {
          for (let i = 0; i < w.pellets; i++) {
            window.Combat.fire(bot, { origin: fireOrigin, dir: window.Combat.applySpread(dir, spread * 1.6), weapon: w, pellet: i });
          }
        } else {
          window.Combat.fire(bot, { origin: fireOrigin, dir: aimDir, weapon: w });
        }
        // 声音
        const sname = w.silenced ? 'rifle_fire_suppressed' : w.sound;
        SFX.playAt(sname, bot.pos, { vol: 0.9, rate: 0.95 + Math.random() * 0.1 });
        bot.muzzleTimer = 0.06;

        if (g.onBotFire) g.onBotFire(bot, w);

        if (ammo.mag <= 0) this.startReload(bot);
      }

      // 移动：保持交战距离 + 侧向拉扯
      br.strafeTimer -= dt;
      if (br.strafeTimer <= 0) {
        br.strafeTimer = U.rnd(0.7, 1.6);
        br.strafeDir *= Math.random() < 0.4 ? -1 : 1;
      }
      const desired = w.cls === 'sniper' ? 26 : (w.cls === 'shotgun' ? 5 : (w.cls === 'smg' ? 8 : 14));
      let moveDir = new THREE.Vector3();
      const fwd = bot.forward(new THREE.Vector3()); fwd.y = 0; fwd.normalize();
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      if (dist > desired * 1.35) moveDir.add(fwd);
      else if (dist < desired * 0.55) moveDir.sub(fwd);
      moveDir.addScaledVector(right, br.strafeDir * 0.85);
      if (moveDir.lengthSq() > 0) moveDir.normalize();
      bot._moveWish = moveDir;

      // 低血量撤退
      if (bot.health < 32 && Math.random() < d.retreat * dt * 4) {
        br.state = 'hunt';
        br.lastSeenPos = null;
        bot._moveWish = fwd.clone().multiplyScalar(-1);
      }
    },

    doHunt(bot, dt, actors) {
      const br = bot.brain;
      if (!br.lastSeenPos) { br.state = 'patrol'; return; }
      // 走向最后目击点
      this.moveTo(bot, br.lastSeenPos, dt);
      bot.yaw = U.angleDamp(bot.yaw, Math.atan2(-(br.lastSeenPos.x - bot.pos.x), -(br.lastSeenPos.z - bot.pos.z)), 4, dt);
      bot.pitch = U.damp(bot.pitch, 0, 4, dt);
      if (bot.pos.distanceTo(br.lastSeenPos) < 2.2) {
        br.lastSeenPos = null;
        br.state = 'patrol';
      }
    },

    doPatrol(bot, dt, actors) {
      const g = this.game, br = bot.brain;
      br.wanderTimer -= dt;
      // 任务目标优先
      if (br.order && br.order.pos) {
        this.moveTo(bot, br.order.pos, dt);
        bot.yaw = U.angleDamp(bot.yaw, Math.atan2(-(br.order.pos.x - bot.pos.x), -(br.order.pos.z - bot.pos.z)), 3.2, dt);
        // 到点后交给模式逻辑处理
        if (bot.pos.distanceTo(br.order.pos) < (br.order.radius || 3)) {
          if (br.order.onArrive) br.order.onArrive(bot);
          br.order = null;
        }
        return;
      }
      if (!br.goal || br.wanderTimer <= 0 || bot.pos.distanceTo(br.goal) < 2.4) {
        br.wanderTimer = U.rnd(4, 8);
        br.goal = this.pickNavPoint(bot);
      }
      if (br.goal) this.moveTo(bot, br.goal, dt);
      // 视线方向
      if (br.path.length) {
        const nxt = br.path[0];
        const yaw = Math.atan2(-(nxt.x - bot.pos.x), -(nxt.z - bot.pos.z));
        bot.yaw = U.angleDamp(bot.yaw, yaw, 3.6, dt);
      }
      bot.pitch = U.damp(bot.pitch, Math.sin(g.time * 0.6 + bot.pos.x) * 0.06, 3, dt);
    },

    pickNavPoint(bot) {
      const nav = this.nav;
      if (!nav) return null;
      const g = this.game;
      // 优先在目标区域附近游走
      const mode = g.mode;
      let center = null;
      if (mode && mode.getBotArea) center = mode.getBotArea(bot);
      for (let i = 0; i < 26; i++) {
        const n = nav.nodes[U.rndInt(0, nav.nodes.length - 1)];
        const d = Math.hypot(n.x - bot.pos.x, n.z - bot.pos.z);
        if (d < 6 || d > 55) continue;
        if (center && Math.hypot(n.x - center.x, n.z - center.z) > (center.r || 18)) continue;
        return new THREE.Vector3(n.x, n.y, n.z);
      }
      const n = nav.nodes[U.rndInt(0, nav.nodes.length - 1)];
      return new THREE.Vector3(n.x, n.y, n.z);
    },

    moveTo(bot, target, dt) {
      const br = bot.brain;
      br.repathTimer -= dt;
      if (br.repathTimer <= 0 || !br.path.length) {
        br.repathTimer = U.rnd(0.8, 1.6);
        br.path = this.findPath(bot.pos, target);
      }
      // 沿路径走
      while (br.path.length && bot.pos.distanceTo(br.path[0]) < 1.1) br.path.shift();
      if (br.path.length) {
        const wp = br.path[0];
        const dir = new THREE.Vector3(wp.x - bot.pos.x, 0, wp.z - bot.pos.z);
        if (dir.lengthSq() > 0.001) {
          dir.normalize();
          bot._moveWish = dir;
        }
      } else {
        bot._moveWish = null;
      }
    },

    applyMovement(bot, dt) {
      const wish = bot._moveWish;
      bot._moveWish = null;
      const maxSpeed = (bot.current ? bot.current.speed : 1) * 5.0;
      const accel = bot.onGround ? 40 : 8;

      if (wish) {
        bot.vel.x += wish.x * accel * dt;
        bot.vel.z += wish.z * accel * dt;
        const hs = Math.hypot(bot.vel.x, bot.vel.z);
        if (hs > maxSpeed) {
          bot.vel.x *= maxSpeed / hs;
          bot.vel.z *= maxSpeed / hs;
        }
      } else {
        const sp = Math.hypot(bot.vel.x, bot.vel.z);
        if (sp > 0.01) {
          const drop = sp * 9 * dt;
          const ns = Math.max(0, sp - drop);
          bot.vel.x *= ns / sp; bot.vel.z *= ns / sp;
        }
      }
      bot.vel.y -= 21 * dt;
      bot.pos.x += bot.vel.x * dt;
      bot.pos.y += bot.vel.y * dt;
      bot.pos.z += bot.vel.z * dt;

      const res = Collide.resolveCapsule(bot.pos, bot.radius, bot.height, 0.46);
      bot.onGround = res.ground;
      if (res.ground && bot.vel.y < 0) bot.vel.y = 0;
      if (res.ground) bot.vel.y = Math.min(bot.vel.y, 0);

      // 卡住检测
      const moved = bot.pos.distanceTo(bot.brain.lastPos);
      bot.brain.lastPos.copy(bot.pos);
      if (bot._moveWish === null && moved < 0.06 && Math.hypot(bot.vel.x, bot.vel.z) < 0.6) {
        bot.brain.stuckTimer += dt;
        if (bot.brain.stuckTimer > 1.2) {
          bot.brain.stuckTimer = 0;
          bot.brain.pathTimer = 0;
          bot.brain.repathTimer = 0;
          bot.brain.path = [];
          bot.brain.goal = null;
          bot.vel.x = U.rnd(-3, 3);
          bot.vel.z = U.rnd(-3, 3);
        }
      } else bot.brain.stuckTimer = 0;

      bot.moveSpeed = Math.hypot(bot.vel.x, bot.vel.z);

      // 脚步声
      bot.stepTimer -= dt * (bot.moveSpeed / 4.2);
      if (bot.onGround && bot.moveSpeed > 1 && bot.stepTimer <= 0) {
        bot.stepTimer = 0.46;
        const g = this.game;
        const tag = g.groundTagAt ? g.groundTagAt(bot.pos) : 'concrete';
        const sname = tag === 'sand' ? 'footstep_sand' : (tag === 'metal' ? 'footstep_metal' : 'footstep_concrete');
        SFX.playAt(sname, bot.pos, { vol: 0.42 });
      }
      if (bot.pos.y < (this.game.map && this.game.map.killZ ? this.game.map.killZ : -40)) {
        bot.takeDamage(999, null, { suicide: true });
      }
    },

    handleReload(bot, dt) {
      const w = bot.current;
      if (!w || w.cls === 'melee') return;
      const ammo = bot.getAmmo(w.id);
      if (bot.reloading) {
        bot.reloadEnd -= dt;
        if (bot.reloadEnd <= 0) {
          const need = w.mag - ammo.mag;
          const take = Math.min(need, ammo.reserve);
          ammo.mag += take; ammo.reserve -= take;
          bot.reloading = false;
          SFX.playAt('reload_bolt', bot.pos, { vol: 0.5 });
        }
        return;
      }
      if (ammo.mag <= 0 && ammo.reserve > 0) this.startReload(bot);
      else if (ammo.mag <= w.mag * 0.25 && ammo.reserve > 0 && bot.brain.state !== 'engage') this.startReload(bot);
    },

    startReload(bot) {
      const w = bot.current;
      if (!w || bot.reloading) return;
      bot.reloading = true;
      bot.reloadEnd = w.reload;
      SFX.playAt('reload_in', bot.pos, { vol: 0.5 });
    },

    /** 供模式调用：给 bot 下达目标 */
    order(bot, pos, radius, onArrive) {
      if (!bot.brain) return;
      bot.brain.order = pos ? { pos: pos.clone(), radius: radius || 3, onArrive } : null;
      if (pos) bot.brain.repathTimer = 0;
    },

    clearOrders(team) {
      this.list.forEach(b => {
        if (!team || b.team === team) { b.brain.order = null; b.brain.goal = null; b.brain.path = []; }
      });
    },

    reset() {
      this.list.forEach(b => b.dispose());
      this.list.length = 0;
    }
  };

  window.Bots = Bots;
  window.BOT_DIFF = DIFF;
})();
