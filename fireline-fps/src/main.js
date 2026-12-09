/* ==========================================================================
   FIRELINE · main.js  —  装配与主循环（状态机 / 场景切换 / 事件中枢）
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;
  function $(id) { return document.getElementById(id); }

  const Game = {
    // 核心
    save: null, settings: null, engine: null, scene: null, camera: null,
    state: 'boot', time: 0, dt: 0,
    // 场景
    map: null, mapGroup: null, menuMapId: null, menuAngle: 0,
    // 实体
    actors: [], botList: [], player: null,
    // 玩法
    mode: null, nades: { he: 0, flash: 0, smoke: 0 },
    // 统计
    killStreak: 0, multiKillTimer: 0, stats: { kills: 0, deaths: 0, hs: 0 },
    lastFrame: 0, rafId: 0, paused: false,
    hitNumbers: [],
    menuCamPos: new THREE.Vector3(),

    /* ============================================================ 启动 */
    boot() {
      const self = this;
      this.save = U.loadSave();
      this.settings = this.save.settings;

      const bootFill = $('boot-fill'), bootStatus = $('boot-status');
      const steps = [
        ['正在初始化渲染管线…', () => {
          this.engine = window.Engine.init($('gl'));
          this.scene = this.engine.scene;
          this.camera = this.engine.camera;
        }],
        ['正在生成程序化材质…', () => { window.MAT.init(this.engine.renderer); }],
        ['正在加载武器数据…', () => { window.WEAPONS.list(); }],
        ['正在校准输入设备…', () => {
          window.Input.init($('gl'));
          window.Input.sensitivity = this.settings.sens;
        }],
        ['正在装配战术小队…', () => {
          window.HUD.init(this);
          window.ViewModel.init(this);
          window.Combat.init(this);
          window.Bots.init(this);
          window.Modes.init(this);
          window.Screens.init(this);
        }],
        ['正在构建战区…', () => {
          this.buildMenuMap(this.save.map);
        }]
      ];
      let i = 0;
      const next = () => {
        if (i >= steps.length) {
          bootStatus.textContent = '就绪 · 全部资源为程序化生成，无需联网';
          const enter = $('boot-enter');
          enter.classList.remove('hidden');
          $('boot').addEventListener('click', () => self.enterMenu(), { once: true });
          window.addEventListener('keydown', function onKey(e) {
            if (e.code === 'Space' || e.code === 'Enter') {
              window.removeEventListener('keydown', onKey);
              self.enterMenu();
            }
          });
          return;
        }
        const [label, fn] = steps[i++];
        bootStatus.textContent = label;
        bootFill.style.width = (i / steps.length * 100) + '%';
        requestAnimationFrame(() => {
          try { fn(); } catch (e) { console.error('[boot]', label, e); }
          setTimeout(next, 40);
        });
      };
      next();

      window.addEventListener('resize', () => {
        window.ViewModel.resize(window.innerWidth / window.innerHeight);
      });
      this.bindGlobalEvents();
      this.loop();
    },

    enterMenu() {
      SFX.init(); SFX.unlock();
      SFX.setVolume('master', this.settings.volMaster);
      SFX.setVolume('sfx', this.settings.volSfx);
      SFX.setVolume('music', this.settings.volMusic);
      SFX.setMuted(this.settings.muted);
      SFX.play('ui_click', { vol: 0.8 });
      SFX.startMusic('menu');
      $('boot').classList.add('gone');
      setTimeout(() => $('boot').classList.add('hidden'), 520);
      this.state = 'menu';
      window.Screens.showMenu(true);
      window.Screens.applySettingsToUI();
      window.Screens.refreshQuickInfo();
    },

    /* ============================================================ 全局事件 */
    bindGlobalEvents() {
      const self = this;
      window.Input.on('lockchange', (locked) => {
        if (locked) {
          this.hideLockHint();
          if (this.state === 'playing') this.pauseOnUnlock = true;
          return;
        }
        if (this.state === 'playing') {
          if (this.pauseOnUnlock) this.pause();
          else this.showLockHint();
        }
      });
      window.Input.on('lockerror', () => {
        this.pauseOnUnlock = false;
        if (this.state === 'playing') this.showLockHint();
      });
      const lh = $('lockhint');
      if (lh) lh.addEventListener('click', () => {
        if (this.state === 'playing') window.Input.lock();
      });
      $('gl').addEventListener('click', () => {
        if (this.state === 'playing' && !window.Input.locked) window.Input.lock();
        if (this.state === 'menu') SFX.unlock();
      });

      window.addEventListener('keydown', (e) => {
        const code = e.code;
        // 全局：静音
        if (code === 'KeyM') {
          this.settings.muted = !this.settings.muted;
          SFX.setMuted(this.settings.muted);
          if ($('set-mute')) $('set-mute').checked = this.settings.muted;
          U.persist();
          if (this.hud) window.HUD.announce(this.settings.muted ? '已静音' : '已取消静音', 1.2);
        }
        if (this.state === 'playing') {
          if (code === 'Escape') { this.pause(); return; }
          if (code === 'Tab') { e.preventDefault(); window.HUD.toggleScoreboard(true); return; }
          if (code === 'KeyB') {
            if (window.Modes.canBuy(this.player.actor)) { this.openBuy(); }
            else window.HUD.announce('已过购买时间', 1.2);
            return;
          }
        } else if (this.state === 'buy') {
          if (code === 'KeyB' || code === 'Escape') { this.closeBuy(); return; }
          if (/^Digit[1-9]$/.test(code)) {
            window.Screens.buyByNumber(+code.slice(5));
            return;
          }
        } else if (this.state === 'menu') {
          if (code === 'Enter') { /* 交给按钮 */ }
        }
      });
      window.addEventListener('keyup', (e) => {
        if (e.code === 'Tab' && this.state === 'playing') window.HUD.toggleScoreboard(false);
      });
      // 手雷数量显示 & 交互提示
      document.addEventListener('pointerlockchange', () => {
        if (document.pointerLockElement === $('gl')) {
          this.settings.showFps = this.settings.showFps;
        }
      });
    },

    showLockHint() {
      const el = $('lockhint');
      if (el) el.classList.remove('hidden');
    },
    hideLockHint() {
      const el = $('lockhint');
      if (el) el.classList.add('hidden');
    },
    requestLock() {
      this.pauseOnUnlock = false;
      window.Input.lock();
      clearTimeout(this._lockTimer);
      this._lockTimer = setTimeout(() => {
        if (!window.Input.locked && this.state === 'playing') this.showLockHint();
      }, 420);
    },

    /* ============================================================ 设置应用 */
    applySettings() {
      const s = this.settings;
      window.Engine.setQuality(s.quality);
      window.Engine.setRenderScale(s.renderScale / 100);
      window.Engine.setFov(s.fov);
      window.ViewModel.setFov(s.fov);
      window.Input.sensitivity = s.sens;
      const ch = window.HUD.el.crosshair;
      if (ch) {
        ch.className = ['cross', 'dot', 'circle'][s.crosshair] || 'cross';
        ch.style.setProperty('--ch-color', s.crosshairColor);
      }
      SFX.setVolume('master', s.volMaster);
      SFX.setVolume('sfx', s.volSfx);
      SFX.setVolume('music', s.volMusic);
      SFX.setMuted(s.muted);
      U.persist();
    },

    /* ============================================================ 菜单场景 */
    buildMenuMap(id) {
      this.disposeMatchScenery();
      window.Collide.reset();
      const map = window.Maps.build(id, this.scene, this.engine.renderer);
      this.menuMapId = id;
      this.map = map;
      this.mapGroup = map.group;
      this.menuAngle = 0;
      this.menuTarget = new THREE.Vector3(0, 1.6, 0);
    },

    disposeMatchScenery() {
      if (this.mapGroup) {
        this.scene.remove(this.mapGroup);
        this.mapGroup.traverse(o => { if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
      }
      // 清理环境灯
      const rm = [];
      this.scene.traverse(o => {
        if (o.isLight && !o.isAmbientLight && o.userData.__keep !== true) rm.push(o);
      });
      rm.forEach(o => { if (o.parent) o.parent.remove(o); });
      if (this.map && this.map.ambient) {
        Object.values(this.map.ambient).forEach(l => { if (l && l.parent) l.parent.remove(l); });
      }
      this.mapGroup = null;
      this.map = null;
    },

    /* ============================================================ 开始对局 */
    startMatch(modeId, mapId) {
      const self = this;
      window.Screens.showMenu(false);
      window.Screens.stopPreview();
      $('buy').classList.add('hidden');
      $('result').classList.add('hidden');
      $('pause').classList.add('hidden');

      this.disposeMatchScenery();
      window.Bots.reset();
      this.actors.length = 0;
      this.botList.length = 0;

      window.Collide.reset();
      const map = window.Maps.build(mapId, this.scene, this.engine.renderer);
      this.map = map;
      this.mapGroup = map.group;

      // 导航网格
      window.Bots.buildNav(map);
      window.HUD.setMap(map);

      // 玩家
      const playerTeam = modeId === 'bomb' ? 'red' : 'blue';
      const actor = new window.Actor(this, { team: playerTeam, name: this.save.playerName, isPlayer: true });
      actor.setLoadout(this.save.loadout.primary, this.save.loadout.secondary);
      this.player = window.Player.init(this);
      window.Player.bind(actor);
      this.player.sensitivity = this.settings.sens;
      this.actors.push(actor);
      this.loadoutWeapons(actor);

      // 队友 / 敌人
      const names = ['RAVEN', 'VIPER', 'GHOST', 'FALCON', 'WOLF', 'SPECTRE', 'TALON', 'CIPHER', 'ECHO', 'ONYX'];
      let ni = 0;
      const mkTeam = (team, n, difficulty) => {
        for (let i = 0; i < n; i++) {
          const b = window.Bots.create({ team, name: names[ni++ % names.length] + '-' + U.rndInt(10, 99), difficulty });
          this.actors.push(b);
          this.botList.push(b);
        }
      };
      if (modeId === 'bomb') { mkTeam('blue', 5, this.save.difficulty); mkTeam('red', 4, this.save.difficulty); }
      else if (modeId === 'tdm') { mkTeam('blue', 4, this.save.difficulty); mkTeam('red', 5, this.save.difficulty); }
      else { mkTeam('blue', 5, this.save.difficulty); }

      // 初始位置（模式会再 respawn）
      const spawns = map.spawns;
      const bs = spawns.blue[0], rs = spawns.red[0];
      actor.pos.set(playerTeam === 'blue' ? bs.pos[0] : rs.pos[0], 0, playerTeam === 'blue' ? bs.pos[2] : rs.pos[2]);
      actor.yaw = playerTeam === 'blue' ? bs.yaw : rs.yaw;

      this.hud = window.HUD;
      window.HUD.show(true);
      this.state = 'playing';
      this.paused = false;
      this.time = 0;
      this.stats = { kills: 0, deaths: 0, hs: 0 };
      this.killStreak = 0;
      this.nades = { he: 1, flash: 1, smoke: 1 };
      this.mode = window.Modes;

      window.Modes.start(modeId);
      if (modeId !== 'bomb') this.loadoutWeapons(actor);

      // 手持武器
      this.equipSlot(actor.slot, true);
      window.ViewModel.resize(window.innerWidth / window.innerHeight);
      window.ViewModel.setFov(this.settings.fov);
      this.applySettings();
      window.HUD.setBuyHint(modeId === 'bomb');
      window.HUD.announce({ bomb: '爆破行动 · 5 VS 5', tdm: '团队竞技 · 50 击杀', bio: '生化危机 · 存活到底' }[modeId] || '', 3);

      SFX.unlock();
      this.requestLock();
      if (!this.rafId) this.loop();
      $('gl').focus();
    },

    loadoutWeapons(actor) {
      const W = window.WEAPONS;
      const id = this.save.loadout.primary;
      const sec = this.save.loadout.secondary;
      actor.setLoadout(id, sec);
      // 重新计算有效数值（含配件）
      actor.current = actor.effective(actor.getWeaponId(actor.slot || 'primary'));
      const ammo = actor.getAmmo(actor.current.id);
      if (ammo) {
        ammo.mag = actor.current.mag;
        ammo.reserve = actor.current.reserve !== undefined ? actor.current.reserve : W.get(actor.current.id).reserve;
      }
    },

    attachmentsFor(id) { return (this.save.attachments && this.save.attachments[id]) || {}; },
    skinFor(id) { return (this.save.skin && this.save.skin[id]) || 'default'; },

    equipSlot(slot, instant) {
      const a = this.player && this.player.actor;
      if (!a) return;
      const w = a.effective(a.getWeaponId(slot));
      a.current = w;
      window.ViewModel.setWeapon(w, this.attachmentsFor(w.id), this.skinFor(w.id), { noDraw: !!instant });
    },

    refreshHudWeapon() {
      const a = this.player && this.player.actor;
      if (!a) return;
      this.equipSlot(a.slot);
    },

    /* ============================================================ 手雷 */
    addNade(type) {
      this.nades[type] = (this.nades[type] || 0) + 1;
      if (this.nades[type] > 4) this.nades[type] = 4;
    },
    getNade() {
      if (this.nades.he > 0) { this.nades.he--; return 'he'; }
      if (this.nades.flash > 0) { this.nades.flash--; return 'flash'; }
      if (this.nades.smoke > 0) { this.nades.smoke--; return 'smoke'; }
      return null;
    },

    /* ============================================================ 伤害与死亡 */
    onDamage(attacker, victim, dmg, part, weapon) {
      if (!victim) return;
      if (victim.isPlayer) {
        window.HUD.dmgFlash = Math.min(1, window.HUD.dmgFlash + U.clamp(dmg / 55, 0.25, 1));
        if (attacker) window.HUD.damageFrom(attacker.pos);
        window.Player.shake = Math.min(0.6, window.Player.shake + 0.22);
        SFX.play('hit_flesh', { vol: 0.35, rate: 0.8 });
      }
      if (attacker && attacker.isPlayer && this.settings.damageNumbers && victim.team !== attacker.team) {
        this.spawnDamageNumber(dmg, part, victim);
      }
      if (attacker && attacker.isPlayer) {
        if (this.settings.killSound && part === 'head') SFX.play('hitmarker', { vol: 0.4, rate: 1.6 });
      }
    },

    spawnDamageNumber(dmg, part, victim) {
      const p = victim.headPos().clone();
      p.y += 0.25;
      p.project(this.camera);
      if (p.z > 1) return;
      const x = (p.x * 0.5 + 0.5) * window.innerWidth;
      const y = (-p.y * 0.5 + 0.5) * window.innerHeight;
      const el = document.createElement('div');
      el.textContent = Math.round(dmg) + (part === 'head' ? '!' : '');
      el.style.cssText = 'position:absolute;left:' + x + 'px;top:' + y + 'px;transform:translate(-50%,-50%);' +
        'font-family:"SF Mono",monospace;font-size:' + (part === 'head' ? 19 : 15) + 'px;font-weight:700;' +
        'color:' + (part === 'head' ? '#ff5a4a' : '#ffe2a8') + ';text-shadow:0 2px 6px rgba(0,0,0,.9);' +
        'pointer-events:none;z-index:25;transition:transform .55s ease-out,opacity .55s ease-out;';
      $('hud').appendChild(el);
      requestAnimationFrame(() => {
        el.style.transform = 'translate(-50%,-50%) translate(' + U.rnd(-16, 16) + 'px,' + (-42 - Math.random() * 18) + 'px) scale(1.1)';
        el.style.opacity = '0';
      });
      setTimeout(() => el.remove(), 600);
      if (this.hitNumbers.length > 16) {
        const old = this.hitNumbers.shift();
        if (old && old.remove) old.remove();
      }
      this.hitNumbers.push(el);
    },

    onActorDeath(actor, killer, info) {
      const mode = window.Modes;
      mode.onDeath(actor, killer, info);
      const me = this.player && this.player.actor;
      if (killer === me && actor !== me) {
        this.killStreak++;
        this.multiKillTimer = 3.2;
        this.stats.kills++;
        if (info && info.headshot) this.stats.hs++;
        this.save.stats.kills = (this.save.stats.kills || 0) + 1;
        this.save.xp = (this.save.xp || 0) + 20;
        if (this.save.xp > 600) { this.save.xp -= 600; this.save.level = (this.save.level || 1) + 1; }
        U.persist();
        if (this.settings.killSound) {
          SFX.play('kill_confirm', { vol: 0.8 });
          if (this.killStreak >= 2) SFX.play('multi_kill', { vol: 0.85 });
        }
        const labels = ['', '', '双杀 DOUBLE KILL', '三杀 TRIPLE KILL', '四杀 QUADRA KILL', '五杀 ACE'];
        if (this.killStreak >= 2) {
          window.HUD.announce(labels[Math.min(5, this.killStreak)] + (info && info.headshot ? ' · 爆头' : ''), 1.8);
        }
        this.save.stats.bestKill = Math.max(this.save.stats.bestKill || 0, this.killStreak);
      }
      if (actor === me) {
        this.stats.deaths++;
        this.save.stats.deaths = (this.save.stats.deaths || 0) + 1;
        this.killStreak = 0;
        U.persist();
        window.HUD.showDeath(actor, killer, info);
        window.Player.deathCam = 0;
        SFX.play('hit_flesh', { vol: 0.9, rate: 0.7 });
      }
      if (actor !== me && killer === me) {
        // 命中反馈
        window.HUD.hitMarker(!!(info && info.headshot), true);
      }
      // 击杀播报
      if (this.hud) this.hud.announce !== undefined;
    },

    /* ============================================================ 状态切换 */
    pause() {
      if (this.state !== 'playing') return;
      this.state = 'paused';
      this.paused = true;
      this.pauseOnUnlock = false;
      this.hideLockHint();
      window.Input.unlock();
      window.HUD.toggleScoreboard(false);
      const a = this.player.actor;
      const w = a.current ? a.current.name : '—';
      const mode = window.Modes;
      const info = mode.hudInfo();
      window.Screens.openPause(
        '<div>模式：' + ({ bomb: '爆破行动', tdm: '团队竞技', bio: '生化危机' }[mode.id]) + '</div>' +
        '<div>比分：' + info.blue + ' : ' + info.red + '</div>' +
        '<div>击杀 / 死亡：' + this.stats.kills + ' / ' + this.stats.deaths + '</div>' +
        '<div>爆头：' + this.stats.hs + '</div>' +
        '<div>当前武器：' + w + '</div>'
      );
    },

    resume() {
      if (this.state !== 'paused' && this.state !== 'buy') return;
      window.Screens.closePause();
      $('buy').classList.add('hidden');
      window.Screens.buyOpen = false;
      this.state = 'playing';
      this.paused = false;
      SFX.unlock();
      this.requestLock();
    },

    hidePause() {
      window.Screens.closePause();
      $('buy').classList.add('hidden');
      this.state = 'playing';
      this.paused = false;
    },

    openBuy() {
      this.state = 'buy';
      this.paused = true;
      this._expectUnlock = true;
      window.Input.unlock();
      window.Screens.openBuy();
    },

    closeBuy() {
      this.resume();
    },

    endMatch(winner) {
      const me = this.player.actor;
      this.state = 'result';
      this.paused = true;
      this._expectUnlock = true;
      window.Input.unlock();
      window.HUD.show(false);
      const rows = this.actors.map(a => ({
        name: a.name, kills: a.kills, deaths: a.deaths, hs: a.headshots, me: a.isPlayer
      }));
      rows.sort((x, y) => y.kills - x.kills);
      window.Screens.showResult({
        winner, playerTeam: me.team,
        blue: window.Modes.scores.blue, red: window.Modes.scores.red, rows
      });
      SFX.play(winner === me.team ? 'round_win' : 'round_lose', { vol: 1 });
      SFX.stopMusic(1.5);
      if (winner === me.team) this.save.stats.wins = (this.save.stats.wins || 0) + 1;
      this.save.stats.rounds = (this.save.stats.rounds || 0) + 1;
      U.persist();
    },

    hideResult() {
      window.Screens.hideResult();
      this.state = 'menu';
    },

    quitToMenu(silent) {
      this.state = 'menu';
      this.pauseOnUnlock = false;
      this.hideLockHint();
      window.Input.unlock();
      window.HUD.show(false);
      window.HUD.toggleScoreboard(false);
      window.Screens.closePause();
      window.Screens.hideResult();
      $('buy').classList.add('hidden');
      this.state = 'menu';
      this.paused = false;
      window.Screens.showMenu(true);
      window.Screens.applySettingsToUI();
      window.Screens.refreshQuickInfo();
      SFX.startMusic('menu');
      SFX.setIntensity(0);
      if (!silent) SFX.play('ui_back', { vol: 0.7 });
      this.buildMenuMap(this.save.map);
    },

    /* ============================================================ 场地查询 */
    groundTagAt(pos) {
      const origin = new THREE.Vector3(pos.x, pos.y + 0.6, pos.z);
      const hits = window.Collide.raycast(origin, new THREE.Vector3(0, -1, 0), 1.4, {});
      if (hits.length) return hits[0].tag || 'concrete';
      if (this.map) return this.map.theme === 'desert' ? 'sand' : 'concrete';
      return 'concrete';
    },

    /* ============================================================ 主循环 */
    loop() {
      const self = this;
      this.rafId = requestAnimationFrame(() => self.loop());
      const now = performance.now();
      let dt = (now - (this.lastFrame || now)) / 1000;
      this.lastFrame = now;
      dt = Math.min(dt, 0.05);
      this.dt = dt;

      if (this.state === 'playing') this.updatePlaying(dt);
      else if (this.state === 'menu' || this.state === 'result' || this.state === 'boot') this.updateMenu(dt);

      if (this.state === 'buy' || this.state === 'paused') {
        // 暂停时仍然渲染最后一帧（避免黑屏）
        window.Engine.render(0.0001, { grain: this.settings.grain, vm: this.state === 'buy' ? { scene: window.ViewModel.scene, camera: window.ViewModel.camera } : null });
      }
      window.Input.endFrame();
    },

    updateMenu(dt) {
      if (!this.map) return;
      // 电影感环绕镜头
      this.menuAngle += dt * 0.055;
      const r = 26;
      const cx = Math.sin(this.menuAngle) * r;
      const cz = Math.cos(this.menuAngle) * r;
      this.camera.position.set(cx, 9.5 + Math.sin(this.menuAngle * 1.6) * 1.6, cz);
      this.camera.rotation.order = 'YXZ';
      const target = new THREE.Vector3(0, 2.2, 0);
      const dummy = new THREE.Object3D();
      dummy.position.copy(this.camera.position);
      dummy.lookAt(target);
      this.camera.quaternion.copy(dummy.quaternion);
      this.camera.rotation.z = Math.sin(this.menuAngle * 0.7) * 0.02;
      if (Math.abs(this.camera.fov - this.settings.fov * 0.85) > 0.5) {
        this.camera.fov = U.damp(this.camera.fov, this.settings.fov * 0.85, 4, dt);
        this.camera.updateProjectionMatrix();
      }
      if (this.map.update) this.map.update(dt, this.time);
      SFX.tick(dt);
      window.Engine.render(dt, { grain: this.settings.grain, chroma: true });
    },

    updatePlaying(dt) {
      const g = this;
      this.time += dt;
      const alive = this.player.actor;

      // 更新玩家
      if (!window.Screens.buyOpen) window.Player.update(dt);

      // 交互提示
      if (alive.alive && !window.Screens.buyOpen) {
        const holding = window.Input.down('KeyF');
        const res = window.Modes.interact(dt, alive, holding);
        if (res && res.hint) window.HUD.setActionHint(res.hint.replace(/<kbd>/g, '<kbd>'));
        else window.HUD.setActionHint(null);
      } else {
        window.HUD.setActionHint(null);
      }

      // AI
      window.Bots.update(dt);

      // 角色视觉
      const list = this.actors;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (a.isPlayer) continue;
        const aiming = a.brain ? (a.brain.state === 'engage') : true;
        a.updateVisual(dt, { aim: aiming ? 1 : 0.35 });
      }

      // 打击特效
      window.Combat.update(dt);
      // 玩法
      window.Modes.update(dt);
      // 地图动画
      if (this.map.update) this.map.update(dt, this.time);

      // 手持武器
      const a = this.player.actor;
      const look = { x: 0, y: 0 };
      window.ViewModel.update(dt, {
        look, speed: Math.hypot(a.vel.x, a.vel.z),
        onGround: a.onGround, crouch: a.crouch,
        landKick: this.player.landKick,
        settings: this.settings
      });

      // 散布恢复
      if (a.current && a.current.spreadRecover) {
        a.spreadBloom = Math.max(0, (a.spreadBloom || 0) - a.current.spreadRecover * dt);
      }
      // 连击计时
      if (this.multiKillTimer > 0) {
        this.multiKillTimer -= dt;
        if (this.multiKillTimer <= 0) this.killStreak = 0;
      }
      // 声音听者
      SFX.setListener(this.camera.position, new (function () { return { x: 0, y: 0, z: 0 }; })());
      const fwd = new THREE.Vector3();
      this.camera.getWorldDirection(fwd);
      SFX.setListener(this.camera.position, fwd);
      SFX.tick(dt);

      // 闪光弹视觉
      if (this.player.flashed > 0) {
        this.player.flashed = Math.max(0, this.player.flashed - dt * 0.35);
        window.HUD.flashAmount = Math.max(window.HUD.flashAmount, this.player.flashed);
      }

      // HUD
      window.HUD.update(dt);
      if (window.Screens.buyOpen) {
        $('buy-timer').textContent = Math.max(0, window.Modes.getBuyTimeLeft()).toFixed(0);
      }
      window.HUD.setBuyHint(window.Modes.canBuy(a) && !window.Screens.buyOpen);

      // 渲染
      const moving = Math.hypot(a.vel.x, a.vel.z) > 3;
      const damageVig = window.HUD.dmgFlash * 0.5;
      window.Engine.render(dt, {
        grain: this.settings.grain,
        radialBlur: (this.settings.motionBlur && moving ? 0.18 : 0) + (window.Player.shake * 0.6),
        damage: damageVig,
        flash: Math.max(0, window.HUD.flashAmount * 0.9),
        vm: { scene: window.ViewModel.scene, camera: window.ViewModel.camera }
      });
    }
  };

  window.Game = Game;
  window.addEventListener('DOMContentLoaded', () => Game.boot());
  if (document.readyState !== 'loading') Game.boot();
})();
