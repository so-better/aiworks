/* ==========================================================================
   FIRELINE · ui/hud.js  —  战斗 HUD：准星 / 血量 / 弹药 / 雷达 / 击杀信息 / 记分板
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;

  function $(id) { return document.getElementById(id); }

  const HUD = {
    game: null, root: null,
    el: {},
    radarCtx: null, radarStatic: null,
    killfeedItems: [], announceTimer: 0,
    flashAmount: 0, flashColor: '#fff',
    dmgFlash: 0,
    shakeAmp: 0,
    mapInfo: null,
    boardOpen: false,
    perfTimer: 0,

    init(game) {
      this.game = game;
      this.root = $('hud');
      this.el = {
        hpFill: $('hp-fill'), hpNum: $('hp-num'), arFill: $('ar-fill'), arNum: $('ar-num'),
        health: document.querySelector('.health'), armor: document.querySelector('.armor'),
        ammoMag: $('ammo-mag'), ammoRes: $('ammo-res'), weaponName: $('weapon-name'),
        weaponMode: $('weapon-mode'), crosshair: $('crosshair'), hitmarker: $('hitmarker'),
        killfeed: $('killfeed'), radar: $('radar'), scoreBlue: $('score-blue'),
        scoreRed: $('score-red'), objTimer: $('objective-timer'), objSub: $('objective-sub'),
        objective: $('objective'), actionHint: $('action-hint'), centerToast: $('center-toast'),
        lowhp: $('lowhp'), bombStatus: $('bomb-status'), scoreboard: $('scoreboard'),
        buyhint: $('buyhint'), dmgdir: $('dmgdir'), flash: $('fx-flash'), hit: $('fx-hit'),
        perf: $('perf'), deadOverlay: $('dead-overlay'), deadKiller: $('dead-killer'),
        deadWeapon: $('dead-weapon'), compassLabel: $('compass-label'), nadeRow: $('nade-row')
      };
      this.radarCtx = this.el.radar ? this.el.radar.getContext('2d') : null;
      return this;
    },

    show(v) {
      if (!this.root) return;
      this.root.classList.toggle('hidden', !v);
    },

    setMap(map) {
      this.mapInfo = map;
      // 预渲染静态雷达底图
      const c = document.createElement('canvas');
      c.width = c.height = 188;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, 188, 188);
      const b = map.bounds;
      const w = b.maxX - b.minX, d = b.maxZ - b.minZ;
      const scale = 176 / Math.max(w, d);
      const ox = 94 - (b.minX + w / 2) * scale;
      const oz = 94 - (b.minZ + d / 2) * scale;
      const toX = x => x * scale + ox;
      const toZ = z => z * scale + oz;
      // 地面
      ctx.fillStyle = 'rgba(120,150,170,0.05)';
      ctx.fillRect(toX(b.minX), toZ(b.minZ), w * scale, d * scale);
      // 墙体
      const boxes = window.Collide.boxes;
      ctx.fillStyle = 'rgba(150,180,200,0.16)';
      for (let i = 0; i < boxes.length; i++) {
        const bx = boxes[i];
        if (bx.center.y > 4.5 || bx.tag === 'sand' || bx.half.y < 0.4) continue;
        const hw = bx.half.x, hd = bx.half.z;
        if (hw > 80) continue;
        ctx.save();
        ctx.translate(toX(bx.center.x), toZ(bx.center.z));
        ctx.rotate(-bx.yaw);
        ctx.fillRect(-hw * scale, -hd * scale, hw * 2 * scale, hd * 2 * scale);
        ctx.restore();
      }
      // 包点
      (map.sites || []).forEach(s => {
        ctx.strokeStyle = 'rgba(255,179,64,0.65)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(toX(s.pos[0]), toZ(s.pos[2]), s.radius * scale, 0, 6.3);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,179,64,0.8)';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(s.name, toX(s.pos[0]) - 3, toZ(s.pos[2]) + 4);
      });
      this.radarStatic = c;
      this.radarScale = scale; this.radarOx = ox; this.radarOz = oz;
    },

    /* ------------------------------------------------------------ 每帧 */
    update(dt) {
      const g = this.game;
      if (!g || !g.player || !g.player.actor) return;
      const a = g.player.actor;
      const vm = window.ViewModel;

      // 准星
      const spread = g.player.currentSpread ? g.player.currentSpread() : 0;
      const gap = 4 + spread * 7.5 + (vm.reloading ? 10 : 0);
      this.el.crosshair.style.setProperty('--ch-gap', gap.toFixed(1) + 'px');
      const chVisible = a.alive && !(vm.ads > 0.35);
      this.el.crosshair.style.opacity = chVisible ? 1 : 0;

      // 血量
      const hp = Math.max(0, Math.round(a.health));
      this.el.hpNum.textContent = hp;
      this.el.hpFill.style.transform = 'scaleX(' + (hp / 100) + ')';
      this.el.health.classList.toggle('low', hp <= 30);
      const ar = Math.max(0, Math.round(a.armor));
      this.el.arNum.textContent = ar;
      this.el.arFill.style.transform = 'scaleX(' + (ar / 100) + ')';
      this.el.lowhp.classList.toggle('on', hp <= 25 && a.alive);

      // 弹药
      const w = a.current;
      if (w) {
        const ammo = a.getAmmo(w.id);
        const magText = w.cls === 'melee' ? '∞' : String(ammo.mag);
        this.el.ammoMag.textContent = magText;
        this.el.ammoRes.textContent = w.cls === 'melee' ? '' : ammo.reserve;
        this.el.ammoMag.classList.toggle('low', w.cls !== 'melee' && ammo.mag <= Math.max(1, Math.floor(w.mag * 0.25)));
        this.el.weaponName.childNodes[0].nodeValue = w.name + ' ';
        this.el.weaponMode.textContent = w.cls === 'melee' ? '近战' : (w.auto ? '全自动' : (w.pump ? '泵动' : (w.boltAction ? '栓动' : '半自动')));
      }
      // 手雷数量
      if (g.nades) {
        const parts = [];
        ['he', 'flash', 'smoke'].forEach(k => {
          const n = g.nades[k] || 0;
          const label = k === 'he' ? '高爆' : (k === 'flash' ? '闪光' : '烟雾');
          if (n > 0) parts.push('<span class="nade"><b>' + label + '</b>×' + n + '</span>');
        });
        this.el.nadeRow.innerHTML = parts.join('');
      }

      // 目标与比分
      const info = window.Modes.hudInfo();
      this.el.objTimer.textContent = U.fmtTime(info.timer);
      this.el.objSub.textContent = info.sub;
      this.el.objective.classList.toggle('urgent', !!info.urgent);
      this.el.scoreBlue.querySelector('b').textContent = info.blue;
      this.el.scoreRed.querySelector('b').textContent = info.red;

      // 罗盘
      if (this.el.compassLabel) {
        const deg = ((-g.player.yaw * 180 / Math.PI) % 360 + 360) % 360;
        const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
        this.el.compassLabel.textContent = dirs[Math.round(deg / 45) % 8];
      }

      // 屏幕特效衰减
      if (this.flashAmount > 0) {
        this.flashAmount = Math.max(0, this.flashAmount - dt * 1.6);
        this.el.flash.style.opacity = this.flashAmount;
        this.el.flash.style.background = this.flashColor;
      } else {
        this.el.flash.style.opacity = 0;
      }
      // 受击红晕
      if (this.dmgFlash > 0) {
        this.dmgFlash = Math.max(0, this.dmgFlash - dt * 2.4);
        this.el.hit.classList.add('on');
        this.el.hit.style.opacity = this.dmgFlash.toFixed(2);
      } else {
        this.el.hit.classList.remove('on');
        this.el.hit.style.opacity = 0;
      }

      // 提示
      this.archiveHints(dt);
      // 记分板
      if (this.boardOpen) this.renderScoreboard();
      // 雷达
      if (this.radarCtx) this.drawRadar();
      // FPS
      this.perfTimer -= dt;
      if (this.perfTimer <= 0 && g.settings.showFps) {
        this.perfTimer = 0.25;
        const s = window.Engine.stats;
        this.el.perf.classList.remove('hidden');
        this.el.perf.textContent =
          'FPS ' + s.fps.toFixed(0) + '  ' + s.ms.toFixed(1) + 'ms\n' +
          'DRAW ' + window.Engine.renderer.info.render.calls + '  TRI ' + (window.Engine.renderer.info.render.triangles / 1000).toFixed(1) + 'k\n' +
          'SCALE ' + (window.Engine.renderScale * 100).toFixed(0) + '%  Q' + window.Engine.quality;
      } else if (!g.settings.showFps) {
        this.el.perf.classList.add('hidden');
      }

      // 死亡遮罩
      if (!a.alive) {
        this.el.deadOverlay.classList.remove('hidden');
      } else {
        this.el.deadOverlay.classList.add('hidden');
      }
    },

    archiveHints(dt) {
      if (this.announceTimer > 0) {
        this.announceTimer -= dt;
        if (this.announceTimer <= 0) this.el.centerToast.classList.add('hidden');
      }
    },

    /* ------------------------------------------------------------ 交互 */
    hitMarker(headshot, kill) {
      const hm = this.el.hitmarker;
      hm.classList.remove('on');
      hm.classList.toggle('kill', !!kill || !!headshot);
      void hm.offsetWidth;
      hm.classList.add('on');
      if (!kill) SFX.play('hitmarker', { vol: 0.5 });
    },

    announce(text, dur) {
      this.el.centerToast.innerHTML = text;
      this.el.centerToast.classList.remove('hidden');
      this.announceTimer = dur || 2.2;
    },

    setActionHint(html) {
      if (!html) { this.el.actionHint.classList.add('hidden'); return; }
      this.el.actionHint.innerHTML = html;
      this.el.actionHint.classList.remove('hidden');
    },

    setBombStatus(text) {
      if (!text) { this.el.bombStatus.classList.add('hidden'); return; }
      this.el.bombStatus.textContent = text;
      this.el.bombStatus.classList.remove('hidden');
    },

    setBuyHint(v) {
      this.el.buyhint.classList.toggle('hidden', !v);
    },

    flash(amount, color, dur) {
      this.flashAmount = Math.min(1, Math.max(this.flashAmount, amount));
      this.flashColor = color || '#fff';
      if (dur) this.flashAmount = Math.max(this.flashAmount, amount);
    },

    damageFrom(worldPos) {
      const g = this.game;
      if (!g.player || !g.player.actor) return;
      const a = g.player.actor;
      const dx = worldPos.x - a.pos.x, dz = worldPos.z - a.pos.z;
      const ang = Math.atan2(dx, -dz) + g.player.yaw;
      this.dmgFlash = Math.min(1, this.dmgFlash + 0.7);
      const el = document.createElement('div');
      el.className = 'dmg-a';
      el.style.transform = 'rotate(' + (-ang * 180 / Math.PI) + 'deg)';
      this.el.dmgdir.appendChild(el);
      setTimeout(() => el.remove(), 1100);
    },

    shakeScreen(amt) { this.shakeAmp = Math.max(this.shakeAmp, amt); },

    killfeed(killer, victim, info) {
      const g = this.game;
      const me = g.player && g.player.actor;
      const div = document.createElement('div');
      div.className = 'kf ' + (killer && killer.team === 'blue' ? 'blue' : 'red');
      const kName = killer ? (killer === me ? '<span class="kf-me">你</span>' : killer.name) : '世界';
      const vName = victim === me ? '<span class="kf-me">你</span>' : victim.name;
      const wName = info && info.weaponName ? info.weaponName : (info && info.melee ? '匕首' : '');
      div.innerHTML = kName + ' <span class="kf-w">[' + wName + ']</span> ' +
        (info && info.headshot ? '<span class="kf-hs">◎</span> ' : '') + vName;
      this.el.killfeed.appendChild(div);
      const item = { el: div, life: 6 };
      this.killfeedItems.push(item);
      while (this.killfeedItems.length > 6) {
        const old = this.killfeedItems.shift();
        old.el.remove();
      }
      setTimeout(() => {
        div.classList.add('out');
        setTimeout(() => div.remove(), 420);
      }, 6000);
    },

    /* ------------------------------------------------------------ 雷达 */
    drawRadar() {
      const g = this.game;
      const ctx = this.radarCtx;
      const S = 188;
      ctx.clearRect(0, 0, S, S);
      if (this.radarStatic) ctx.drawImage(this.radarStatic, 0, 0);
      const me = g.player.actor;
      const toX = x => x * this.radarScale + this.radarOx;
      const toZ = z => z * this.radarScale + this.radarOz;

      // 炸弹
      if (window.Modes.bomb && window.Modes.bomb.planted && window.Modes.bomb.pos) {
        const p = window.Modes.bomb.pos;
        const pulse = 4 + Math.sin(g.time * 8) * 2;
        ctx.fillStyle = '#ff5a2a';
        ctx.beginPath(); ctx.arc(toX(p.x), toZ(p.z), pulse, 0, 6.3); ctx.fill();
      }
      // 角色
      const list = g.actors;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (!a.alive || a === me) continue;
        const friend = a.team === me.team;
        const dist = me.pos.distanceTo(a.pos);
        // 敌人：仅在 40m 内或有队友视野时显示
        if (!friend && dist > 40) continue;
        if (!friend && !this.enemyVisible(a)) continue;
        ctx.save();
        ctx.translate(toX(a.pos.x), toZ(a.pos.z));
        ctx.rotate(-a.yaw);
        ctx.fillStyle = friend ? 'rgba(90,230,255,0.95)' : 'rgba(255,90,70,0.98)';
        ctx.beginPath();
        ctx.moveTo(0, -4.4); ctx.lineTo(3.1, 3.4); ctx.lineTo(0, 1.9); ctx.lineTo(-3.1, 3.4);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      // 玩家
      ctx.save();
      ctx.translate(toX(me.pos.x), toZ(me.pos.z));
      ctx.rotate(-g.player.yaw);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -5.4); ctx.lineTo(3.6, 4); ctx.lineTo(0, 2.2); ctx.lineTo(-3.6, 4);
      ctx.closePath(); ctx.fill();
      // 视野扇形
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 26, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    },

    enemyVisible(a) {
      const g = this.game;
      const me = g.player.actor;
      const from = me.eyePos();
      const to = a.chestPos();
      if (window.Combat.smokeBlocked(from, to)) return false;
      return window.Collide.lineOfSight(from, to, {});
    },

    /* ------------------------------------------------------------ 记分板 */
    toggleScoreboard(v) {
      this.boardOpen = v === undefined ? !this.boardOpen : v;
      this.el.scoreboard.classList.toggle('hidden', !this.boardOpen);
      if (this.boardOpen) this.renderScoreboard();
    },

    renderScoreboard() {
      const g = this.game;
      const teams = { blue: [], red: [], zombie: [] };
      g.actors.forEach(a => { (teams[a.team] || teams.red).push(a); });
      const modeName = { bomb: '爆破行动', tdm: '团队竞技', bio: '生化危机' }[window.Modes.id] || '';
      const info = window.Modes.hudInfo();
      let html = '<div class="sb-head"><b>' + modeName + '</b><span>' +
        U.fmtTime(info.timer) + ' · ' + info.blue + ' : ' + info.red + '</span></div>';
      const row = (a, me) => {
        const w = a.current ? a.current.name : '—';
        return '<div class="sb-row ' + (me ? 'me' : '') + ' ' + (a.alive ? '' : 'dead') + '">' +
          '<div class="nm">' + (a.isPlayer ? '★ ' : '') + a.name + '</div>' +
          '<div class="num">' + a.kills + '</div>' +
          '<div class="num">' + a.deaths + '</div>' +
          '<div class="num">' + (a.money !== undefined ? '$' + Math.round(a.money) : '-') + '</div>' +
          '<div class="num" style="font-size:10px;opacity:.7">' + w + '</div>' +
          '</div>';
      };
      const head = '<div class="sb-row h"><div class="nm">作战单位</div><div class="num">击杀</div>' +
        '<div class="num">死亡</div><div class="num">资金</div><div class="num">武器</div></div>';
      const order = window.Modes.id === 'bio' ? ['blue', 'zombie'] : ['blue', 'red'];
      order.forEach(t => {
        if (!teams[t]) return;
        const label = t === 'blue' ? '反恐精英 CT' : (t === 'zombie' ? '感染体 ZOMBIE' : '恐怖分子 T');
        html += '<div class="sb-team ' + (t === 'zombie' ? 'red' : t) + '">';
        html += '<div class="sb-team-title">' + label + ' · ' + teams[t].filter(a => a.alive).length + '/' + teams[t].length + ' 存活</div>';
        html += head;
        teams[t].sort((x, y) => y.kills - x.kills).forEach(a => { html += row(a, a === g.player.actor); });
        html += '</div>';
      });
      this.el.scoreboard.innerHTML = html;
    },

    showDeath(actor, killer, info) {
      if (!this.el.deadOverlay) return;
      this.el.deadKiller.textContent = killer ? ('击杀者：' + killer.name) : '你已阵亡';
      this.el.deadWeapon.textContent = info && info.weaponName ? (info.weaponName + (info.headshot ? ' · 爆头' : '')) : '';
      this.el.deadOverlay.classList.remove('hidden');
    }
  };

  window.HUD = HUD;
})();
