/* ==========================================================================
   FIRELINE · gameplay/modes.js
   三种玩法：爆破（回合/经济/下包拆包） · 团队竞技（重生拉锯） · 生化（感染潮）
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;

  const CFG = {
    bomb: {
      roundsToWin: 8, roundTime: 115, buyTime: 22, plantTime: 3.2, defuseTime: 5.0,
      defuseKitTime: 2.6, fuse: 40, freeze: 2.0,
      startMoney: 800, maxMoney: 16000,
      winMoney: 3250, loseMoney: 1500, killMoney: 300, plantMoney: 300, defuseMoney: 300
    },
    tdm: {
      scoreToWin: 50, respawnTime: 2.6, matchTime: 600, startMoney: 6000
    },
    bio: {
      waves: 3, waveTime: 60, humans: 6, zombiesStart: 2, respawnTime: 4.5
    }
  };

  const Modes = {
    game: null, id: 'bomb', cfg: null,
    // 通用
    phase: 'freeze', timer: 0, round: 0, scores: { blue: 0, red: 0 },
    roundOver: false, matchOver: false,
    // 爆破
    bomb: null, site: null, lastRoundWinner: null, lossStreak: { blue: 0, red: 0 },
    // 生化
    bio: null,

    init(game) {
      this.game = game;
      return this;
    },

    start(id) {
      this.id = id;
      this.cfg = CFG[id];
      this.scores = { blue: 0, red: 0 };
      this.round = 0;
      this.matchOver = false;
      if (id === 'bomb') this.startBombMatch();
      else if (id === 'tdm') this.startTDM();
      else this.startBio();
    },

    /* ============================================================ 爆破模式 */
    startBombMatch() {
      const g = this.game;
      g.actors.forEach(a => { a.money = this.cfg.startMoney; });
      this.startRound();
    },

    startRound() {
      const g = this.game, cfg = this.cfg;
      this.round++;
      this.roundOver = false;
      this.phase = 'buy';
      this.timer = cfg.buyTime;
      this.bomb = { planted: false, carrier: null, pos: null, fuse: 0, defusing: 0, defuser: null, planting: 0, planter: null };
      this.bombSite = null;

      // 复位队伍
      const spawnBlue = g.map.spawns.blue, spawnRed = g.map.spawns.red;
      let bi = 0, ri = 0;
      g.actors.forEach(a => {
        if (a.team === 'blue') {
          const s = spawnBlue[bi++ % spawnBlue.length];
          a.respawn(new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2]), s.yaw);
        } else {
          const s = spawnRed[ri++ % spawnRed.length];
          a.respawn(new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2]), s.yaw);
        }
        a.armor = 0;
        a.money = Math.min(cfg.maxMoney, a.money);
      });

      // 玩家：重置武器到上一局购买（简化：保留 loadout）
      if (g.player && g.player.actor) {
        const p = g.player.actor;
        g.loadoutWeapons(p);
        g.player.onRespawn();
      }
      // BOT 采购
      g.actors.forEach(a => { if (!a.isPlayer) this.botBuy(a); });

      // 发炸弹给随机 T
      const ts = g.actors.filter(a => a.team === 'red' && a.alive);
      if (ts.length) {
        const carrier = ts[U.rndInt(0, ts.length - 1)];
        this.bomb.carrier = carrier;
      }

      // 给 BOT 下达初期任务
      this.assignBombOrders();
      if (g.hud) g.hud.announce('回合 ' + this.round + ' · 购买阶段', 2.4);
      SFX.play('round_start', { vol: 0.7 });
      SFX.startMusic('combat');
    },

    botBuy(bot) {
      const W = window.WEAPONS;
      const money = bot.money;
      let pool;
      if (money > 4200) pool = ['ak47', 'm4a1', 'awm', 'sr25', 'scar'];
      else if (money > 2800) pool = ['ak47', 'm4a1', 'an94', 'svd'];
      else if (money > 1700) pool = ['mp5', 'm37', 'xm1014'];
      else pool = ['glock', 'usp', 'deagle'];
      let pick = U.pick(pool);
      if (!W.get(pick)) pick = 'mp5';
      const def = W.get(pick);
      if (def.price <= money) {
        bot.money -= def.price;
        bot.setLoadout(pick, money > 1200 ? 'deagle' : 'glock');
        // 护甲
        if (bot.money >= 650) { bot.money -= 650; bot.armor = 100; }
      } else {
        bot.setLoadout('glock', 'glock');
        bot.armor = 0;
      }
    },

    assignBombOrders() {
      const g = this.game;
      const sites = g.map.sites;
      const siteA = sites[0], siteB = sites[1];
      // T：去一个点；CT：分散守点
      const attackSite = siteA; // 简化：每回合随机
      const chosen = Math.random() < 0.5 ? siteA : siteB;
      const ts = g.actors.filter(a => a.team === 'red');
      const cts = g.actors.filter(a => a.team === 'blue');
      const carrier = this.bomb.carrier;

      ts.forEach((a, i) => {
        if (a.isPlayer) return;
        const target = chosen;
        const offset = new THREE.Vector3(U.rnd(-3.5, 3.5), 0, U.rnd(-3.5, 3.5));
        const pos = new THREE.Vector3(target.pos[0], 0, target.pos[2]).add(offset);
        if (a === carrier) {
          window.Bots.order(a, pos, 2.6, () => this.botPlant(a));
        } else {
          window.Bots.order(a, pos, 4.5, null);
        }
      });
      cts.forEach((a, i) => {
        if (a.isPlayer) return;
        const target = i % 2 === 0 ? siteA : siteB;
        const offset = new THREE.Vector3(U.rnd(-4, 4), 0, U.rnd(-4, 4));
        window.Bots.order(a, new THREE.Vector3(target.pos[0], 0, target.pos[2]).add(offset), 5, null);
      });
    },

    botPlant(bot) {
      if (this.bomb.planted || bot.team !== 'red') return;
      this.beginPlant(bot);
    },

    beginPlant(actor) {
      if (this.bomb.planted || this.bomb.planting > 0) return;
      this.bomb.planting = this.cfg.plantTime;
      this.bomb.planter = actor;
      SFX.play('bomb_plant', { vol: 0.8 });
      if (actor.isPlayer && this.game.hud) this.game.hud.announce('安放炸弹中…', 2.6);
    },

    completePlant(actor) {
      const g = this.game;
      const bp = new THREE.Vector3(actor.pos.x, actor.pos.y, actor.pos.z);
      this.bomb.planted = true;
      this.bomb.pos = bp;
      this.bomb.fuse = this.cfg.fuse;
      this.bomb.planting = 0;
      this.bomb.carrier = null;
      if (actor === this.bomb.planter) actor.money = Math.min(this.cfg.maxMoney, actor.money + this.cfg.plantMoney);
      this.phase = 'planted';
      this.timer = this.cfg.fuse;
      if (g.hud) {
        g.hud.announce('炸弹已安放！', 3);
        g.hud.setBombStatus('C4 已安放 · 拆除或撤离');
      }
      SFX.play('bomb_plant', { vol: 1 });
      SFX.setIntensity(1);
      // 建一个可视炸弹模型
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x22262a, metalness: 0.6, roughness: 0.4, emissive: 0xff2200, emissiveIntensity: 0.6 }));
      mesh.position.copy(bp).add(new THREE.Vector3(0, 0.08, 0));
      g.scene.add(mesh);
      this.bomb.mesh = mesh;
      const light = new THREE.PointLight(0xff3300, 3, 8, 2);
      light.position.copy(bp).add(new THREE.Vector3(0, 0.3, 0));
      g.scene.add(light);
      this.bomb.light = light;
      // CT 全员回防
      g.actors.forEach(a => {
        if (a.team === 'blue' && !a.isPlayer) {
          window.Bots.order(a, bp, 3.2, () => this.botDefuse(a));
        }
      });
    },

    botDefuse(bot) {
      if (!this.bomb.planted || this.bomb.defusing > 0) return;
      this.bomb.defusing = this.cfg.defuseTime;
      this.bomb.defuser = bot;
      SFX.playAt('defuse_tick', bot.pos, { vol: 0.7 });
    },

    /* ------- 玩家互动（安放/拆除） ------- */
    interact(dt, actor, holding) {
      const g = this.game;
      if (this.id !== 'bomb') return null;
      if (!actor.alive) return null;
      const b = this.bomb;
      // 安放
      if (!b.planted && actor.team === 'red' && b.carrier === actor) {
        const inSite = this.siteAt(actor.pos);
        if (inSite) {
          if (holding) {
            if (b.planting <= 0) { b.planting = this.cfg.plantTime; b.planter = actor; SFX.play('bomb_plant', { vol: 0.8 }); }
            return { hint: '安放炸弹中… ' + Math.max(0, b.planting).toFixed(1) + 's', progress: 1 - b.planting / this.cfg.plantTime };
          }
          return { hint: '按住 <kbd>F</kbd> 在 ' + inSite.name + ' 点安放 C4' };
        }
      }
      // 拆除
      if (b.planted && actor.team === 'blue') {
        const d = actor.pos.distanceTo(b.pos);
        if (d < 2.4) {
          if (holding) {
            if (b.defusing <= 0) { b.defusing = this.cfg.defuseTime; b.defuser = actor; }
            return { hint: '拆除炸弹中… ' + Math.max(0, b.defusing).toFixed(1) + 's', progress: 1 - b.defusing / this.cfg.defuseTime };
          }
          return { hint: '按住 <kbd>F</kbd> 拆除炸弹' };
        }
      }
      return null;
    },

    siteAt(pos) {
      const sites = this.game.map.sites || [];
      for (let i = 0; i < sites.length; i++) {
        const s = sites[i];
        const d = Math.hypot(pos.x - s.pos[0], pos.z - s.pos[2]);
        if (d < s.radius) return s;
      }
      return null;
    },

    /* ============================================================ 团队竞技 */
    startTDM() {
      const g = this.game;
      this.phase = 'live';
      this.timer = this.cfg.matchTime;
      g.actors.forEach(a => {
        a.money = this.cfg.startMoney;
        a.armor = 50;
        this.respawnTDM(a);
      });
      if (g.hud) g.hud.announce('团队竞技 · 率先达到 ' + this.cfg.scoreToWin + ' 击杀', 3);
      SFX.startMusic('combat');
      window.Bots.clearOrders();
    },

    respawnTDM(a) {
      const g = this.game;
      const spawns = a.team === 'blue' ? g.map.spawns.blue : g.map.spawns.red;
      const s = spawns[U.rndInt(0, spawns.length - 1)];
      a.respawn(new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2]), s.yaw);
      if (a.isPlayer) {
        g.loadoutWeapons(a);
        g.player.onRespawn();
      } else if (!a.current || a.current.cls === 'melee') {
        a.setLoadout('ak47', 'deagle');
      }
    },

    /* ============================================================ 生化模式 */
    startBio() {
      const g = this.game, cfg = this.cfg;
      this.phase = 'live';
      this.bio = {
        wave: 1, waveTimer: cfg.waveTime, spawned: 0, totalZombies: cfg.zombiesStart,
        humansLeft: 0, converting: []
      };
      const spawns = g.map.spawns.blue;
      let i = 0;
      g.actors.forEach(a => {
        a.team = 'blue';
        a.setTeam('blue');
        const s = spawns[i++ % spawns.length];
        a.respawn(new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2]), s.yaw);
        a.maxHealth = 100;
        a.health = 100;
        g.loadoutWeapons(a);
      });
      // 随机感染
      const candidates = g.actors.filter(a => !a.isPlayer);
      for (let k = 0; k < cfg.zombiesStart && k < candidates.length; k++) {
        const z = candidates[U.rndInt(0, candidates.length - 1)];
        if (z.team === 'zombie') continue;
        this.infect(z, null, true);
      }
      this.timer = cfg.waveTime * cfg.waves;
      if (g.hud) {
        g.hud.announce('生化危机 · 存活 3 分钟', 3.4);
      }
      SFX.startMusic('zombie');
      SFX.setIntensity(0.8);
    },

    infect(actor, by, silent) {
      const g = this.game;
      if (actor.team === 'zombie' || !actor.alive) return;
      actor.team = 'zombie';
      actor.setTeam('zombie');
      actor.maxHealth = 900;
      actor.health = 900;
      actor.armor = 0;
      actor.setLoadout('knife', 'knife');
      actor.slot = 'melee';
      actor.current = actor.effective('knife');
      actor.walkSpeedBonus = 1.25;
      if (!silent) {
        SFX.playAt('zombie_infect', actor.pos, { vol: 1 });
        if (g.hud) g.hud.announce(actor.name + ' 被感染！', 2);
        if (actor.isPlayer) {
          g.hud.flash(1, '#7cf23a', 1.2);
          g.hud.announce('你已被感染 · 撕碎人类', 3);
        }
      }
      // 僵尸 AI：直接追杀
      if (actor.brain) {
        actor.brain.state = 'engage';
        actor.brain.diff = BOT_DIFF[3];
      }
    },

    spawnZombieBot() {
      const g = this.game;
      const spawns = g.map.bioSpawns || g.map.spawns.red;
      const s = spawns[U.rndInt(0, spawns.length - 1)];
      const a = window.Bots.create({ team: 'blue', name: 'ZOMBIE-' + U.rndInt(10, 99) });
      a.respawn(new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2]), U.rnd(0, 6.28));
      this.infect(a, null, true);
      g.actors.push(a);
      g.botList.push(a);
      return a;
    },

    /* ============================================================ 主循环 */
    update(dt) {
      const g = this.game;
      if (this.matchOver) return;
      if (this.id === 'bomb') this.updateBomb(dt);
      else if (this.id === 'tdm') this.updateTDM(dt);
      else this.updateBio(dt);
    },

    updateBomb(dt) {
      const g = this.game, cfg = this.cfg;
      const aliveBlue = g.actors.filter(a => a.team === 'blue' && a.alive).length;
      const aliveRed = g.actors.filter(a => a.team === 'red' && a.alive).length;

      if (this.phase === 'buy') {
        this.timer -= dt;
        // 安放计时（购买阶段也可）
        if (this.timer <= 0) {
          this.phase = 'live';
          this.timer = cfg.roundTime;
          if (g.hud) g.hud.announce('战斗开始', 1.6);
        }
      } else if (this.phase === 'live') {
        this.timer -= dt;
        if (this.timer <= 0) {
          // 时间到：CT 胜（若未下包）
          this.endRound('blue', '时间耗尽');
          return;
        }
      } else if (this.phase === 'planted') {
        this.timer -= dt;
        if (this.bomb.light) {
          const blink = Math.sin(g.time * (4 + (cfg.fuse - this.timer) * 0.25)) > 0;
          this.bomb.light.intensity = blink ? 5 : 0.6;
        }
        if (this.bomb.mesh) this.bomb.mesh.rotation.y += dt * 0.4;
        if (this.timer <= 0) {
          // 爆炸
          const pos = this.bomb.pos.clone().add(new THREE.Vector3(0, 0.4, 0));
          window.Combat.explode(pos, { radius: 22, damage: 400 });
          if (g.hud) { g.hud.flash(1, '#ffddaa', 0.9); g.hud.shakeScreen(1.4); }
          this.resolution = '炸弹爆炸';
          this.endRound('red', '炸弹引爆');
          return;
        }
        // 拆弹进度
        if (this.bomb.defusing > 0) {
          const defuser = this.bomb.defuser;
          if (!defuser || !defuser.alive || defuser.pos.distanceTo(this.bomb.pos) > 3) {
            this.bomb.defusing = 0; this.bomb.defuser = null;
          } else {
            this.bomb.defusing -= dt;
            if (g.time % 0.4 < dt) SFX.playAt('defuse_tick', this.bomb.pos, { vol: 0.6 });
            if (this.bomb.defusing <= 0) {
              SFX.play('defuse_done', { vol: 1 });
              if (defuser.money !== undefined) defuser.money = Math.min(cfg.maxMoney, defuser.money + cfg.defuseMoney);
              this.resolution = defuser.name + ' 成功拆除';
              this.endRound('blue', '炸弹拆除');
              return;
            }
          }
        }
      }

      // 安放进度
      if (this.bomb.planting > 0) {
        const planter = this.bomb.planter;
        if (!planter || !planter.alive || !this.siteAt(planter.pos)) {
          this.bomb.planting = 0; this.bomb.planter = null;
        } else {
          this.bomb.planting -= dt;
          if (this.bomb.planting <= 0) this.completePlant(planter);
        }
      }

      // 全灭判定
      if (this.phase !== 'ended') {
        if (aliveRed === 0 && !this.bomb.planted) { this.endRound('blue', 'T 方全灭'); return; }
        if (aliveBlue === 0) { this.endRound('red', 'CT 方全灭'); return; }
        if (aliveRed === 0 && this.bomb.planted) { this.endRound('blue', 'T 方全灭 · 阻止引爆'); return; }
      }

      // 玩家对准目标提示
      if (g.player && g.player.actor && g.player.actor.alive) {
        const p = g.player.actor;
        if (this.bomb.planted && p.team === 'blue') {
          const d = p.pos.distanceTo(this.bomb.pos);
          if (d < 8) g.hud.setBombStatus('C4 剩余 ' + this.timer.toFixed(1) + 's · 距离 ' + d.toFixed(1) + 'm');
          else g.hud.setBombStatus('C4 剩余 ' + this.timer.toFixed(1) + 's');
        } else if (this.phase === 'planted') {
          g.hud.setBombStatus('C4 剩余 ' + this.timer.toFixed(1) + 's');
        } else {
          g.hud.setBombStatus(null);
        }
      }
    },

    endRound(winner, reason) {
      const g = this.game, cfg = this.cfg;
      if (this.roundOver) return;
      this.roundOver = true;
      this.phase = 'ended';
      this.scores[winner]++;
      this.lastRoundWinner = winner;
      SFX.play(winner === (g.player.actor ? g.player.actor.team : 'blue') ? 'round_win' : 'round_lose', { vol: 0.8 });
      if (g.hud) g.hud.announce((winner === 'blue' ? '反恐精英' : '恐怖分子') + ' 获胜 · ' + reason, 3);

      // 经济结算
      const loser = winner === 'blue' ? 'red' : 'blue';
      this.lossStreak[loser] = Math.min(4, this.lossStreak[loser] + 1);
      this.lossStreak[winner] = 0;
      g.actors.forEach(a => {
        if (a.team === winner) a.money = Math.min(cfg.maxMoney, a.money + cfg.winMoney);
        else a.money = Math.min(cfg.maxMoney, a.money + cfg.loseMoney + this.lossStreak[loser] * 500);
        if (a.isPlayer) a.money = Math.min(cfg.maxMoney, a.money);
      });

      // 清理炸弹视觉
      if (this.bomb.mesh) { g.scene.remove(this.bomb.mesh); this.bomb.mesh = null; }
      if (this.bomb.light) { g.scene.remove(this.bomb.light); this.bomb.light = null; }

      if (this.scores[winner] >= cfg.roundsToWin) {
        this.matchOver = true;
        g.endMatch(winner);
        return;
      }
      this.scores._timer = 5;
      setTimeout(() => {
        if (!this.matchOver && g.state === 'playing') this.startRound();
      }, 5000);
    },

    updateTDM(dt) {
      const g = this.game, cfg = this.cfg;
      this.timer -= dt;
      if (this.timer <= 0) {
        const w = this.scores.blue >= this.scores.red ? 'blue' : 'red';
        this.matchOver = true;
        g.endMatch(w);
        return;
      }
      if (this.scores.blue >= cfg.scoreToWin || this.scores.red >= cfg.scoreToWin) {
        const w = this.scores.blue >= cfg.scoreToWin ? 'blue' : 'red';
        this.matchOver = true;
        g.endMatch(w);
      }
      // 重生
      g.actors.forEach(a => {
        if (!a.alive) {
          a._respawnT = (a._respawnT || 0) + dt;
          if (a._respawnT > cfg.respawnTime) {
            a._respawnT = 0;
            this.respawnTDM(a);
            if (a.isPlayer) g.hud.announce('重新部署', 1.2);
          }
        }
      });
    },

    updateBio(dt) {
      const g = this.game, cfg = this.cfg, b = this.bio;
      if (!b) return;
      this.timer -= dt;
      b.waveTimer -= dt;
      const humans = g.actors.filter(a => a.team === 'blue' && a.alive);
      const zombies = g.actors.filter(a => a.team === 'zombie' && a.alive);

      // 人类重生
      g.actors.forEach(a => {
        if (a.team === 'blue' && !a.alive) {
          a._respawnT = (a._respawnT || 0) + dt;
          if (a._respawnT > cfg.respawnTime) {
            a._respawnT = 0;
            const spawns = g.map.spawns.blue;
            const s = spawns[U.rndInt(0, spawns.length - 1)];
            a.respawn(new THREE.Vector3(s.pos[0], s.pos[1], s.pos[2]), s.yaw);
            if (a.isPlayer) { g.loadoutWeapons(a); g.player.onRespawn(); }
          }
        }
      });

      // 波次：不断增加感染体
      if (b.waveTimer <= 0 && b.wave < cfg.waves) {
        b.wave++;
        b.waveTimer = cfg.waveTime;
        b.totalZombies += 2;
        this.spawnZombieBot();
        if (g.hud) g.hud.announce('第 ' + b.wave + ' 波感染体来袭', 3);
        SFX.play('zombie_growl', { vol: 0.9 });
        SFX.setIntensity(1);
      }
      // 补充僵尸
      if (zombies.length < b.totalZombies && Math.random() < dt * 0.5) {
        this.spawnZombieBot();
      }

      // 玩家被僵尸近身 → 感染
      g.actors.forEach(z => {
        if (z.team !== 'zombie' || !z.alive) return;
        g.actors.forEach(h => {
          if (h.team !== 'blue' || !h.alive || h === z) return;
          if (h.pos.distanceTo(z.pos) < 1.3) {
            const attack = 34 * dt;
            h.takeDamage(attack, z, { melee: true, weaponName: '感染爪' });
            if (h.health <= 0) this.infect(h, z);
          }
        });
        if (z.isPlayer && z.attackTimer === undefined) z.attackTimer = 0;
      });

      // 僵尸行动：直接扑向最近人类
      g.actors.forEach(z => {
        if (z.team !== 'zombie' || !z.alive || !z.brain) return;
        let target = null, best = 1e9;
        g.actors.forEach(h => {
          if (h.team !== 'blue' || !h.alive) return;
          const d = z.pos.distanceTo(h.pos);
          if (d < best) { best = d; target = h; }
        });
        if (target) {
          z.brain.target = target;
          z.brain.state = 'engage';
          z.brain.diff = BOT_DIFF[2];
          window.Bots.order(z, target.pos, 1.2, null);
        }
      });

      // 胜负
      if (humans.length === 0 && !this.matchOver) {
        this.matchOver = true;
        g.endMatch('red');
        return;
      }
      if (this.timer <= 0 && !this.matchOver) {
        this.matchOver = true;
        g.endMatch('blue');
      }
    },

    /* ============================================================ 击杀回调 */
    onDeath(actor, killer, info) {
      const g = this.game, cfg = this.cfg;
      if (this.id === 'bomb') {
        if (killer && killer.team !== actor.team && killer.money !== undefined) {
          killer.money = Math.min(cfg.maxMoney, killer.money + cfg.killMoney);
        }
        // 炸弹掉落/转移
        if (actor === this.bomb.carrier && !this.bomb.planted) {
          const ts = g.actors.filter(a => a.team === 'red' && a.alive);
          this.bomb.carrier = ts.length ? ts[0] : null;
          if (this.bomb.carrier && !this.bomb.carrier.isPlayer) {
            window.Bots.order(this.bomb.carrier, new THREE.Vector3(
              g.map.sites[0].pos[0], 0, g.map.sites[0].pos[2]), 2.6, () => this.botPlant(this.bomb.carrier));
          }
        }
        if (killer === this.bomb.defuser) { this.bomb.defusing = 0; this.bomb.defuser = null; }
      } else if (this.id === 'tdm') {
        if (killer && killer.team !== actor.team) {
          this.scores[killer.team]++;
        }
      } else if (this.id === 'bio') {
        if (actor.team === 'zombie' && killer && killer.team === 'blue') {
          // 人类买到时间
        }
      }
      if (g.hud) g.hud.killfeed(killer, actor, info);
    },

    /* ============================================================ 供 AI 使用 */
    getBotArea(bot) {
      const g = this.game;
      if (this.id === 'bomb') {
        if (this.bomb.planted && bot.team === 'blue') {
          return { x: this.bomb.pos.x, z: this.bomb.pos.z, r: 16 };
        }
        const sites = g.map.sites;
        return { x: sites[0].pos[0], z: sites[0].pos[2], r: 24 };
      }
      if (this.id === 'bio') {
        const e = g.actors.find(a => a.team === 'zombie' && a.alive);
        if (e) return { x: e.pos.x, z: e.pos.z, r: 22 };
      }
      return null;
    },

    /* ============================================================ HUD 信息 */
    hudInfo() {
      const g = this.game;
      const info = { blue: this.scores.blue, red: this.scores.red, timer: 0, sub: '', urgent: false };
      if (this.id === 'bomb') {
        info.timer = Math.max(0, this.timer);
        if (this.phase === 'buy') info.sub = '购买阶段';
        else if (this.phase === 'planted') { info.sub = 'C4 倒计时'; info.urgent = this.timer < 10; }
        else if (this.phase === 'ended') info.sub = '回合结束';
        else info.sub = '消灭全部敌人';
        if (this.phase === 'live' && this.timer < 20) info.urgent = true;
      } else if (this.id === 'tdm') {
        info.timer = Math.max(0, this.timer);
        info.sub = '击杀 ' + this.cfg.scoreToWin + ' 获胜';
      } else {
        info.timer = Math.max(0, this.timer);
        info.sub = '存活倒计时';
        info.urgent = this.timer < 20;
      }
      return info;
    },

    getBuyTimeLeft() {
      if (this.id === 'bomb' && this.phase === 'buy') return Math.max(0, this.timer);
      if (this.id === 'tdm') return 0;
      return 0;
    },

    canBuy(actor) {
      if (!actor || !actor.alive) return false;
      if (this.id === 'bomb') return this.phase === 'buy';
      return false;
    },

    buy(actor, item) {
      const g = this.game, cfg = this.cfg;
      if (!this.canBuy(actor)) return { ok: false, msg: '已过购买时间' };
      if (actor.money < item.price) return { ok: false, msg: '资金不足' };
      actor.money -= item.price;
      if (item.type === 'weapon') {
        const W = window.WEAPONS;
        const d = W.get(item.id);
        if (d.cls === 'pistol') {
          actor.weaponSlots.secondary = item.id;
          actor.ammoState[item.id] = { mag: d.mag, reserve: d.reserve };
          if (actor.isPlayer) g.equipSlot('secondary');
        } else {
          actor.weaponSlots.primary = item.id;
          actor.ammoState[item.id] = { mag: d.mag, reserve: d.reserve };
          if (actor.isPlayer) g.equipSlot('primary');
        }
        if (actor.isPlayer) SFX.play('buy', { vol: 0.8 });
      } else if (item.type === 'armor') {
        actor.armor = 100;
      } else if (item.type === 'nade') {
        g.addNade(item.id);
      }
      return { ok: true };
    }
  };

  window.Modes = Modes;
  window.MODE_CFG = CFG;
})();
