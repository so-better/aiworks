/* ==========================================================================
   FIRELINE · ui/screens.js
   主菜单 / 装备库（3D 预览 + 配件 + 涂装） / 设置 / 购买菜单 / 暂停 / 结算
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;
  function $(id) { return document.getElementById(id); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  const Screens = {
    game: null, save: null,
    nav: 'play',
    selectedWeapon: 'ak47',
    previewRenderer: null, previewScene: null, previewCamera: null, previewModel: null,
    previewRAF: 0, previewRot: 0,
    buyCat: 'rifle', buyOpen: false,

    init(game) {
      this.game = game;
      this.save = game.save;
      this.bind();
      this.refreshQuickInfo();
      this.applySettingsToUI();
      this.buildArmory();
      return this;
    },

    /* ------------------------------------------------------------ 通用绑定 */
    bind() {
      const self = this;
      // 导航
      $$('.menu-nav button').forEach(btn => {
        btn.addEventListener('click', () => {
          SFX.play('ui_click', { vol: 0.6 });
          self.nav = btn.dataset.nav;
          $$('.menu-nav button').forEach(b => b.classList.toggle('active', b === btn));
          $$('.pane').forEach(p => p.classList.toggle('show', p.dataset.pane === self.nav));
          if (self.nav === 'loadout') self.startPreview();
          else self.stopPreview();
        });
        btn.addEventListener('mouseenter', () => SFX.play('ui_hover', { vol: 0.35 }));
      });

      // 模式
      $$('.mode-card').forEach(card => {
        card.addEventListener('click', () => {
          SFX.play('ui_click', { vol: 0.6 });
          $$('.mode-card').forEach(c => c.classList.toggle('active', c === card));
          self.game.save.mode = card.dataset.mode;
          U.persist();
        });
      });
      // 地图
      $$('.map-card').forEach(card => {
        card.addEventListener('click', () => {
          SFX.play('ui_click', { vol: 0.6 });
          $$('.map-card').forEach(c => c.classList.toggle('active', c === card));
          self.game.save.map = card.dataset.map;
          U.persist();
        });
      });
      // 难度
      $$('#diff-seg button').forEach(btn => {
        btn.addEventListener('click', () => {
          $$('#diff-seg button').forEach(b => b.classList.toggle('active', b === btn));
          const d = +btn.dataset.diff;
          self.game.save.difficulty = d;
          U.persist();
          const hints = [
            '新兵：反应慢、枪法散，适合熟悉地图',
            '老兵：AI 会预瞄、会拉枪、会撤退换弹',
            '精英：极快反应与精准压枪，善用掩体与手雷',
            '噩梦：近乎机械的枪法，爆头率极高'
          ];
          $('diff-hint').textContent = hints[d] || '';
        });
      });

      $('btn-start').addEventListener('click', () => {
        SFX.unlock(); SFX.play('ui_click', { vol: 0.8 });
        self.game.startMatch(self.game.save.mode, self.game.save.map);
      });
      $('btn-start').addEventListener('mouseenter', () => SFX.play('ui_hover', { vol: 0.4 }));

      // 暂停
      $('btn-resume').addEventListener('click', () => self.game.resume());
      $('btn-restart').addEventListener('click', () => { self.game.hidePause(); self.game.startMatch(self.game.save.mode, self.game.save.map); });
      $('btn-quit').addEventListener('click', () => { self.game.quitToMenu(); });
      $('btn-pause-settings').addEventListener('click', () => { self.game.hidePause(); self.game.quitToMenu(true); });

      // 购买
      $('btn-buy-close').addEventListener('click', () => self.closeBuy());

      // 结算
      $('btn-again').addEventListener('click', () => { self.game.hideResult(); self.game.startMatch(self.game.save.mode, self.game.save.map); });
      $('btn-back-menu').addEventListener('click', () => { self.game.hideResult(); self.game.quitToMenu(); });

      // 设置控件
      this.bindSettings();

      // 键盘（菜单内）
      window.addEventListener('keydown', (e) => {
        if (self.game.state === 'menu' && e.code === 'Escape' && self.nav !== 'play') {
          $$('.menu-nav button')[0].click();
        }
      });
    },

    bindSettings() {
      const self = this, s = this.game.save.settings, g = this.game;

      $$('#set-quality button').forEach(b => b.addEventListener('click', () => {
        $$('#set-quality button').forEach(x => x.classList.toggle('active', x === b));
        s.quality = +b.dataset.q;
        g.applySettings(); U.persist(); SFX.play('ui_click', { vol: 0.5 });
      }));
      const fov = $('set-fov'), fovv = $('set-fov-v');
      fov.addEventListener('input', () => {
        s.fov = +fov.value; fovv.textContent = fov.value;
        g.applySettings(); U.persist();
      });
      const scale = $('set-scale'), scalev = $('set-scale-v');
      scale.addEventListener('input', () => {
        s.renderScale = +scale.value; scalev.textContent = scale.value + '%';
        g.applySettings(); U.persist();
      });
      const bindToggle = (id, key, fn) => {
        const el = $(id); if (!el) return;
        el.checked = !!s[key];
        el.addEventListener('change', () => {
          s[key] = el.checked;
          if (fn) fn(el.checked);
          g.applySettings(); U.persist();
          SFX.play('ui_click', { vol: 0.4 });
        });
      };
      bindToggle('set-motion', 'motionBlur');
      bindToggle('set-grain', 'grain');
      bindToggle('set-fps', 'showFps');
      bindToggle('set-bob', 'viewBob');
      bindToggle('set-togads', 'toggleAds');
      bindToggle('set-dmgnum', 'damageNumbers');
      bindToggle('set-killsound', 'killSound');
      bindToggle('set-autolod', 'autoLod');
      bindToggle('set-mute', 'muted', (v) => SFX.setMuted(v));

      const sens = $('set-sens'), sensv = $('set-sens-v');
      sens.addEventListener('input', () => {
        s.sens = +sens.value; sensv.textContent = (+sens.value).toFixed(2);
        window.Input.sensitivity = s.sens;
        U.persist();
      });
      const ads = $('set-adssens'), adsv = $('set-adssens-v');
      ads.addEventListener('input', () => {
        s.adsSens = +ads.value; adsv.textContent = (+ads.value).toFixed(2);
        g.applySettings(); U.persist();
      });

      $$('#set-ch button').forEach(b => b.addEventListener('click', () => {
        $$('#set-ch button').forEach(x => x.classList.toggle('active', x === b));
        s.crosshair = +b.dataset.ch; g.applySettings(); U.persist();
      }));
      $$('#set-chcolor button').forEach(b => b.addEventListener('click', () => {
        $$('#set-chcolor button').forEach(x => x.classList.toggle('active', x === b));
        s.crosshairColor = b.dataset.c; g.applySettings(); U.persist();
      }));

      const volBind = (id, key, bus) => {
        const el = $(id); if (!el) return;
        el.value = s[key];
        const lab = $(id + '-v');
        if (lab) lab.textContent = Math.round(s[key] * 100);
        el.addEventListener('input', () => {
          s[key] = +el.value;
          if (lab) lab.textContent = Math.round(s[key] * 100);
          SFX.setVolume(bus, s[key]); U.persist();
        });
      };
      volBind('set-vol-master', 'volMaster', 'master');
      volBind('set-vol-sfx', 'volSfx', 'sfx');
      volBind('set-vol-music', 'volMusic', 'music');

      $('btn-reset-data').addEventListener('click', () => {
        if (confirm('确定清除所有本地数据（设置、装备、战绩）？')) {
          U.resetSave();
          location.reload();
        }
      });
      $('ver-label').textContent = 'v1.0.0';
    },

    applySettingsToUI() {
      const s = this.game.save.settings;
      $$('#set-quality button').forEach(b => b.classList.toggle('active', +b.dataset.q === s.quality));
      if ($('set-fov')) { $('set-fov').value = s.fov; $('set-fov-v').textContent = s.fov; }
      if ($('set-scale')) { $('set-scale').value = s.renderScale; $('set-scale-v').textContent = s.renderScale + '%'; }
      if ($('set-sens')) { $('set-sens').value = s.sens; $('set-sens-v').textContent = (+s.sens).toFixed(2); }
      if ($('set-adssens')) { $('set-adssens').value = s.adsSens; $('set-adssens-v').textContent = (+s.adsSens).toFixed(2); }
      $$('#set-ch button').forEach(b => b.classList.toggle('active', +b.dataset.ch === s.crosshair));
      $$('#set-chcolor button').forEach(b => b.classList.toggle('active', b.dataset.c === s.crosshairColor));
      const diffs = $$('#diff-seg button');
      diffs.forEach(b => b.classList.toggle('active', +b.dataset.diff === this.game.save.difficulty));
      $$('.mode-card').forEach(c => c.classList.toggle('active', c.dataset.mode === this.game.save.mode));
      $$('.map-card').forEach(c => c.classList.toggle('active', c.dataset.map === this.game.save.map));
    },

    refreshQuickInfo() {
      const save = this.game.save;
      const W = window.WEAPONS;
      $('qi-name').textContent = save.playerName;
      $('qi-level').textContent = 'Lv.' + save.level;
      $('qi-primary').textContent = W.get(save.loadout.primary).name;
    },

    /* ------------------------------------------------------------ 装备库 */
    buildArmory() {
      const self = this, W = window.WEAPONS, save = this.game.save;
      const list = $('arm-list');
      let html = '';
      W.classes().forEach(cls => {
        const ids = W.byClass(cls);
        if (!ids.length) return;
        html += '<div class="arm-cat">' + W.CLASS_CN[cls] + '</div>';
        ids.forEach(id => {
          const d = W.get(id);
          html += '<button class="arm-item" data-id="' + id + '"><i class="ai-dot"></i>' +
            '<span class="ai-name">' + d.name + '</span>' +
            '<span class="ai-tag">' + (cls === 'melee' ? '∞' : '$' + d.price) + '</span></button>';
        });
      });
      list.innerHTML = html;
      $$('.arm-item', list).forEach(btn => {
        btn.addEventListener('click', () => {
          SFX.play('ui_click', { vol: 0.5 });
          self.selectedWeapon = btn.dataset.id;
          $$('.arm-item').forEach(b => b.classList.toggle('active', b === btn));
          self.refreshArmory();
          const cls = W.get(btn.dataset.id).cls;
          if (cls !== 'melee') {
            save.loadout.primary = btn.dataset.id;
            U.persist();
            self.refreshQuickInfo();
          }
        });
      });
      this.selectedWeapon = save.loadout.primary || 'ak47';
      $$('.arm-item').forEach(b => b.classList.toggle('active', b.dataset.id === this.selectedWeapon));
      this.refreshArmory();
    },

    refreshArmory() {
      const W = window.WEAPONS, save = this.game.save;
      const id = this.selectedWeapon;
      const d = W.get(id);
      const att = save.attachments[id] || {};
      const eff = W.resolve(id, att);
      $('arm-name').textContent = d.name;
      $('arm-class').textContent = W.CLASS_CN[d.cls];
      const setBar = (bid, vid, val, max, text) => {
        const el = $(bid);
        if (el) el.style.width = U.clamp(val / max * 100, 4, 100) + '%';
        const v = $(vid); if (v) v.textContent = text;
      };
      setBar('st-dmg', 'st-dmg-v', d.damage * (d.pellets || 1), 130, Math.round(d.damage * (d.pellets || 1)));
      setBar('st-rof', 'st-rof-v', d.rpm, 1100, d.rpm);
      setBar('st-acc', 'st-acc-v', 100 - eff.spread * 12, 100, Math.round(U.clamp(100 - eff.spread * 12, 5, 100)));
      setBar('st-rec', 'st-rec-v', 100 - Math.abs(d.recoil(4).v) * 42, 100, Math.round(U.clamp(100 - Math.abs(d.recoil(4).v) * 42, 5, 100)));
      setBar('st-mob', 'st-mob-v', d.speed * 70, 100, Math.round(d.speed * 70));
      setBar('st-pen', 'st-pen-v', d.penetration * 100, 100, Math.round(d.penetration * 100));

      // 配件
      const mkSeg = (slot, container) => {
        const opts = W.attachOptions(slot, d.cls);
        const cur = att[slot] || (slot === 'mag' ? 'std' : 'none');
        container.innerHTML = opts.map(o =>
          '<button data-slot="' + slot + '" data-val="' + o.id + '"' +
          (o.id === cur ? ' class="active"' : '') + ' title="' + o.desc + '">' + o.cn + '</button>'
        ).join('');
        $$('button', container).forEach(b => {
          b.addEventListener('click', () => {
            save.attachments[id] = save.attachments[id] || {};
            save.attachments[id][slot] = b.dataset.val;
            U.persist();
            SFX.play('ui_click', { vol: 0.5 });
            this.refreshArmory();
          });
        });
      };
      mkSeg('optic', $('at-optic'));
      mkSeg('muzzle', $('at-muzzle'));
      mkSeg('mag', $('at-mag'));

      // 涂装
      const skinBox = $('at-skin');
      skinBox.innerHTML = Object.keys(W.SKINS).map(k => {
        const sk = W.SKINS[k];
        const col = sk.color === null ? '#4a5058' : '#' + sk.color.toString(16).padStart(6, '0');
        const acc = sk.accent ? '#' + sk.accent.toString(16).padStart(6, '0') : col;
        const active = (save.skin[id] || 'default') === k;
        return '<button class="skin-dot' + (active ? ' active' : '') + '" data-skin="' + k + '" title="' + sk.cn + '"' +
          ' style="background:linear-gradient(135deg,' + col + ' 45%,' + acc + ' 55%)"></button>';
      }).join('');
      $$('.skin-dot', skinBox).forEach(b => b.addEventListener('click', () => {
        save.skin[id] = b.dataset.skin;
        U.persist();
        SFX.play('ui_click', { vol: 0.5 });
        this.refreshArmory();
        this.rebuildPreviewModel();
      }));

      this.rebuildPreviewModel();
    },

    /* ------------------------------------------------------------ 3D 预览 */
    startPreview() {
      if (!this.previewRenderer) this.initPreview();
      if (!this.previewRAF) this.loopPreview();
    },
    stopPreview() {
      if (this.previewRAF) { cancelAnimationFrame(this.previewRAF); this.previewRAF = 0; }
    },
    initPreview() {
      const canvas = $('arm-canvas');
      if (!canvas) return;
      try {
        this.previewRenderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
        this.previewRenderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
        this.previewRenderer.setSize(canvas.clientWidth || 640, canvas.clientHeight || 360, false);
        this.previewRenderer.outputColorSpace = THREE.SRGBColorSpace;
      } catch (e) { console.warn('预览渲染失败', e); return; }
      this.previewScene = new THREE.Scene();
      this.previewCamera = new THREE.PerspectiveCamera(34, 16 / 9, 0.05, 20);
      this.previewCamera.position.set(0.9, 0.62, 1.15);
      this.previewCamera.lookAt(0, 0.02, 0);

      this.previewScene.add(new THREE.HemisphereLight(0x99cfff, 0x201810, 1.3));
      const key = new THREE.DirectionalLight(0xfff0dd, 2.4);
      key.position.set(1.4, 2.2, 1.6); this.previewScene.add(key);
      const rim = new THREE.DirectionalLight(0x66ccff, 1.5);
      rim.position.set(-1.8, 0.6, -1.4); this.previewScene.add(rim);
      const fill = new THREE.PointLight(0xffaa55, 3, 6);
      fill.position.set(0, -0.6, 1.2); this.previewScene.add(fill);
      this.rebuildPreviewModel();
    },
    rebuildPreviewModel() {
      if (!this.previewScene) return;
      if (this.previewModel) this.previewScene.remove(this.previewModel);
      const save = this.game.save;
      const id = this.selectedWeapon;
      const art = window.WeaponArt.build(id, save.attachments[id] || {}, save.skin[id] || 'default');
      const g = art.group;
      g.rotation.set(0, 0.6, 0);
      g.position.set(-0.28, -0.04, 0);
      g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      this.previewModel = g;
      this.previewScene.add(g);
    },
    loopPreview() {
      const self = this;
      this.previewRAF = requestAnimationFrame(() => self.loopPreview());
      if (!this.previewRenderer || !this.previewModel) return;
      const canvas = $('arm-canvas');
      if (!canvas || this.nav !== 'loadout') return;
      const w = canvas.clientWidth || 640, h = canvas.clientHeight || 360;
      if (canvas.width !== w || canvas.height !== h) {
        this.previewRenderer.setSize(w, h, false);
        this.previewCamera.aspect = w / h;
        this.previewCamera.updateProjectionMatrix();
      }
      this.previewRot += 0.0035;
      this.previewModel.rotation.y = 0.6 + Math.sin(this.previewRot) * 0.34;
      this.previewModel.position.y = -0.04 + Math.sin(this.previewRot * 2.2) * 0.006;
      this.previewRenderer.render(this.previewScene, this.previewCamera);
    },

    /* ------------------------------------------------------------ 购买菜单 */
    openBuy() {
      const actor = this.game.player.actor;
      if (!actor) return;
      this.buyOpen = true;
      $('buy').classList.remove('hidden');
      this.refreshBuy();
      SFX.play('ui_click', { vol: 0.7 });
    },
    closeBuy() {
      this.buyOpen = false;
      $('buy').classList.add('hidden');
      this.game.resume();
    },
    refreshBuy() {
      const g = this.game, W = window.WEAPONS;
      const actor = g.player.actor;
      if (!actor) return;
      const money = actor.money || 0;
      $('buy-money').textContent = '$' + Math.round(money);
      const cats = [
        { id: 'rifle', name: '突击步枪' }, { id: 'sniper', name: '狙击枪' },
        { id: 'shotgun', name: '霰弹枪' }, { id: 'smg', name: '冲锋枪' },
        { id: 'lmg', name: '机枪' }, { id: 'pistol', name: '手枪' },
        { id: 'gear', name: '装备 / 投掷物' }
      ];
      if (!this._buyCatBound) {
        $('buy-cats').innerHTML = cats.map(c => '<button data-cat="' + c.id + '">' + c.name + '</button>').join('');
        $$('#buy-cats button').forEach(b => b.addEventListener('click', () => {
          this.buyCat = b.dataset.cat;
          $$('#buy-cats button').forEach(x => x.classList.toggle('active', x === b));
          this.refreshBuy();
          SFX.play('ui_click', { vol: 0.5 });
        }));
        this._buyCatBound = true;
      }
      $$('#buy-cats button').forEach(x => x.classList.toggle('active', x.dataset.cat === this.buyCat));

      let items = [];
      if (this.buyCat === 'gear') {
        items = [
          { type: 'armor', id: 'kevlar', name: '防弹衣', price: 650, desc: '吸收 50% 伤害，护甲 100' },
          { type: 'armor', id: 'kevlarhelm', name: '防弹衣 + 头盔', price: 1000, desc: '减少爆头致死，正面刚枪必备' },
          { type: 'nade', id: 'he', name: '高爆手雷', price: 300, desc: '范围爆炸伤害，压制掩体后敌人' },
          { type: 'nade', id: 'flash', name: '闪光弹', price: 200, desc: '致盲正面敌人，撕开防线' },
          { type: 'nade', id: 'smoke', name: '烟雾弹', price: 300, desc: '遮挡视线，阻断狙击与 AIM' }
        ];
      } else {
        items = W.byClass(this.buyCat).map(id => {
          const d = W.get(id);
          return { type: 'weapon', id, name: d.name, price: d.price, desc: d.desc };
        });
      }
      const grid = $('buy-grid');
      grid.innerHTML = items.map((it, i) => {
        const can = money >= it.price;
        return '<button class="buy-item' + (can ? '' : ' cant') + '" data-i="' + i + '">' +
          '<span class="bi-key">' + (i + 1) + '</span>' +
          '<div class="bi-name"><b>' + it.name + '</b><i>' + (it.price ? '$' + it.price : '—') + '</i></div>' +
          '<div class="bi-desc">' + (it.desc || '') + '</div></button>';
      }).join('');
      $$('.buy-item', grid).forEach(btn => btn.addEventListener('click', () => {
        const it = items[+btn.dataset.i];
        const r = window.Modes.buy(actor, it);
        if (r.ok) {
          SFX.play('buy', { vol: 0.8 });
          this.refreshBuy();
          this.game.refreshHudWeapon();
        } else {
          SFX.play('ui_error', { vol: 0.7 });
          this.game.hud.announce(r.msg || '无法购买', 1.4);
        }
      }));
      this._buyItems = items;
    },
    buyByNumber(n) {
      if (!this.buyOpen || !this._buyItems) return;
      const it = this._buyItems[n - 1];
      if (!it) return;
      const actor = this.game.player.actor;
      const r = window.Modes.buy(actor, it);
      if (r.ok) { SFX.play('buy', { vol: 0.8 }); this.refreshBuy(); this.game.refreshHudWeapon(); }
      else { SFX.play('ui_error', { vol: 0.7 }); this.game.hud.announce(r.msg || '', 1.2); }
    },

    /* ------------------------------------------------------------ 暂停 / 结算 */
    openPause(statsHtml) {
      $('pause').classList.remove('hidden');
      if (statsHtml) $('pause-stats').innerHTML = statsHtml;
    },
    closePause() { $('pause').classList.add('hidden'); },

    showResult(data) {
      const win = data.winner === data.playerTeam;
      $('res-title').textContent = win ? '胜 利' : '失 败';
      $('res-title').className = 'res-title ' + (win ? 'win' : 'lose');
      $('res-sub').textContent = win ? 'VICTORY · MISSION ACCOMPLISHED' : 'DEFEAT · MISSION FAILED';
      $('res-score').textContent = data.blue + ' : ' + data.red;
      const rows = data.rows.map(r =>
        '<div class="res-row' + (r.me ? ' me' : '') + '">' +
        '<div>' + (r.me ? '★ ' : '') + r.name + '</div>' +
        '<div class="num">' + r.kills + '</div>' +
        '<div class="num">' + r.deaths + '</div>' +
        '<div class="num">' + r.hs + '</div></div>').join('');
      $('res-table').innerHTML =
        '<div class="res-row head"><div>作战单位</div><div class="num">击杀</div><div class="num">死亡</div><div class="num">爆头</div></div>' + rows;
      $('result').classList.remove('hidden');
    },
    hideResult() { $('result').classList.add('hidden'); },

    showMenu(v) {
      $('menu').classList.toggle('hidden', !v);
    }
  };

  window.Screens = Screens;
})();
