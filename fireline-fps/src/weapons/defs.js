/* ==========================================================================
   FIRELINE · weapons/defs.js
   武器数据表：伤害 / 射速 / 后坐图案 / 散布锥 / 配件 / 涂装 / 经济价格
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;

  const CLASS_CN = {
    rifle: '突击步枪', sniper: '狙击枪', shotgun: '霰弹枪', smg: '冲锋枪',
    lmg: '机枪', pistol: '手枪', melee: '近战', nade: '投掷物'
  };

  /* 后坐图案：返回每一发的 (垂直, 水平) 弧度增量 */
  function makeRecoil(v, h, curve) {
    return function (i) {
      const decay = U.sampleCurve(curve || [[0, 1], [6, 1.05], [14, 0.72], [30, 0.42], [60, 0.3]], i);
      // 水平：左右交替但带随机漂移
      const sway = Math.sin(i * 0.85) * 0.62 + Math.sin(i * 0.31 + 1.7) * 0.38;
      return { v: v * decay, h: h * sway * decay };
    };
  }

  const DEFS = {
    /* ------------------------------- 突击步枪 ------------------------------- */
    ak47: {
      id: 'ak47', name: 'AK-47', cn: 'AK-47 突击步枪', cls: 'rifle', price: 2700,
      damage: 36, headMul: 4.1, rpm: 600, auto: true, mag: 30, reserve: 90,
      reload: 2.42, draw: 0.62, holster: 0.44, adsTime: 0.24, adsZoom: 1.28,
      spread: 0.42, spreadMove: 2.6, spreadAir: 6.4, spreadBloom: 0.34, spreadMax: 4.6, spreadRecover: 5.2,
      recoil: makeRecoil(0.92, 0.26), penetration: 0.86, range: 120, speed: 0.96,
      sound: 'rifle_fire', tracer: 0xffd28a, kick: 1.0, shell: '7.62',
      art: { len: 1.02, barrel: 0.5, stock: 'wood', mag: 'banana', rail: false, woodTone: 0x7b4a24 },
      desc: '钢与木的暴力美学，伤害最高、后坐最野，第一枪必中头线。'
    },
    m4a1: {
      id: 'm4a1', name: 'M4A1-S', cn: 'M4A1 消音型', cls: 'rifle', price: 3100,
      damage: 31, headMul: 4.0, rpm: 666, auto: true, mag: 30, reserve: 90,
      reload: 2.28, draw: 0.58, holster: 0.4, adsTime: 0.22, adsZoom: 1.3,
      spread: 0.34, spreadMove: 2.2, spreadAir: 5.8, spreadBloom: 0.26, spreadMax: 3.9, spreadRecover: 6.0,
      recoil: makeRecoil(0.72, 0.2), penetration: 0.9, range: 130, speed: 0.98,
      sound: 'rifle_fire_suppressed', tracer: 0xbfe0ff, kick: 0.82, shell: '5.56',
      art: { len: 0.98, barrel: 0.46, stock: 'skeleton', mag: 'straight', rail: true, suppressor: true },
      desc: '消音、低后坐、极稳的连点，职业赛场的中距离答案。'
    },
    scar: {
      id: 'scar', name: 'SCAR-H', cn: 'SCAR 重型步枪', cls: 'rifle', price: 3400,
      damage: 41, headMul: 3.9, rpm: 545, auto: true, mag: 20, reserve: 80,
      reload: 2.56, draw: 0.66, holster: 0.46, adsTime: 0.26, adsZoom: 1.32,
      spread: 0.46, spreadMove: 2.7, spreadAir: 6.6, spreadBloom: 0.4, spreadMax: 5.2, spreadRecover: 5.0,
      recoil: makeRecoil(1.02, 0.3), penetration: 0.92, range: 125, speed: 0.93,
      sound: 'rifle_fire', tracer: 0xffc47a, kick: 1.12, shell: '7.62',
      art: { len: 1.06, barrel: 0.54, stock: 'heavy', mag: 'straight', rail: true, tan: true },
      desc: '大口径重击，两枪上胸即可击倒，弹匣较小需精准。'
    },
    an94: {
      id: 'an94', name: 'AN-94', cn: 'AN-94 突击步枪', cls: 'rifle', price: 3200,
      damage: 33, headMul: 4.0, rpm: 700, auto: true, mag: 30, reserve: 90,
      reload: 2.36, draw: 0.6, holster: 0.42, adsTime: 0.22, adsZoom: 1.3,
      spread: 0.36, spreadMove: 2.3, spreadAir: 6.0, spreadBloom: 0.28, spreadMax: 4.1, spreadRecover: 5.8,
      recoil: makeRecoil(0.78, 0.22), penetration: 0.88, range: 128, speed: 0.97,
      sound: 'rifle_fire', tracer: 0xffd8a0, kick: 0.9, shell: '5.45',
      art: { len: 1.0, barrel: 0.5, stock: 'skeleton', mag: 'banana', rail: true, grey: true },
      desc: '俄系精密之作，射速与稳定性兼备，适合连发压制。'
    },

    /* ------------------------------- 狙击枪 ------------------------------- */
    awm: {
      id: 'awm', name: 'AWM', cn: 'AWM 重型狙击', cls: 'sniper', price: 4750,
      damage: 118, headMul: 2.6, rpm: 41, auto: false, mag: 5, reserve: 30,
      reload: 3.4, draw: 0.9, holster: 0.62, adsTime: 0.38, adsZoom: 6.2,
      spread: 0.06, spreadMove: 8.5, spreadAir: 14, spreadBloom: 1.4, spreadMax: 12, spreadRecover: 3.0,
      recoil: makeRecoil(2.4, 0.5), penetration: 1.0, range: 260, speed: 0.84,
      sound: 'sniper_fire', tracer: 0xfff0c0, kick: 2.0, shell: '.338',
      boltAction: true, scopeIn: true,
      art: { len: 1.34, barrel: 0.72, stock: 'heavy', mag: 'box', rail: true, scope: true, green: true },
      desc: '一发入魂。躯干即死，开镜呼吸声与十字准星是它的仪式。'
    },
    svd: {
      id: 'svd', name: 'SVD', cn: 'SVD 半自动狙', cls: 'sniper', price: 2900,
      damage: 72, headMul: 3.0, rpm: 200, auto: false, mag: 10, reserve: 40,
      reload: 2.9, draw: 0.78, holster: 0.55, adsTime: 0.3, adsZoom: 4.4,
      spread: 0.12, spreadMove: 6.0, spreadAir: 11, spreadBloom: 0.9, spreadMax: 8, spreadRecover: 4.0,
      recoil: makeRecoil(1.7, 0.42), penetration: 0.94, range: 200, speed: 0.88,
      sound: 'sniper_fire', tracer: 0xffe0a0, kick: 1.5, shell: '7.62',
      scopeIn: true,
      art: { len: 1.22, barrel: 0.62, stock: 'wood', mag: 'banana', rail: true, scope: true, woodTone: 0x6b3f1e },
      desc: '半自动连狙，压制力强，两发解决一个，容错更高。'
    },

    /* ------------------------------- 霰弹枪 ------------------------------- */
    m37: {
      id: 'm37', name: 'M37 泵动', cn: 'M37 泵动霰弹枪', cls: 'shotgun', price: 1800,
      damage: 13, pellets: 9, headMul: 2.2, rpm: 74, auto: false, mag: 6, reserve: 24,
      reload: 3.0, draw: 0.7, holster: 0.5, adsTime: 0.28, adsZoom: 1.18,
      spread: 5.4, spreadMove: 1.0, spreadAir: 3.0, spreadBloom: 0.5, spreadMax: 7, spreadRecover: 4.0,
      recoil: makeRecoil(2.0, 0.4), penetration: 0.3, range: 26, speed: 0.95,
      sound: 'shotgun_fire', tracer: 0xffb060, kick: 2.1, shell: '12g', pump: true,
      art: { len: 1.08, barrel: 0.62, stock: 'wood', mag: 'none', rail: false, woodTone: 0x5e3a1c },
      desc: '贴脸即真理。九颗霰弹锥形喷出，近距离一击必杀。'
    },
    xm1014: {
      id: 'xm1014', name: 'XM1014', cn: 'XM1014 半自动霰弹', cls: 'shotgun', price: 2400,
      damage: 10, pellets: 8, headMul: 2.0, rpm: 210, auto: false, mag: 7, reserve: 28,
      reload: 3.4, draw: 0.72, holster: 0.5, adsTime: 0.28, adsZoom: 1.2,
      spread: 6.0, spreadMove: 1.2, spreadAir: 3.4, spreadBloom: 0.7, spreadMax: 8, spreadRecover: 3.6,
      recoil: makeRecoil(1.5, 0.36), penetration: 0.28, range: 24, speed: 0.94,
      sound: 'shotgun_fire', tracer: 0xffb060, kick: 1.6, shell: '12g',
      art: { len: 1.1, barrel: 0.56, stock: 'skeleton', mag: 'none', rail: true, grey: true },
      desc: '半自动霰弹，清房神器，连喷节奏压得对手抬不起头。'
    },

    /* ------------------------------- 冲锋枪 ------------------------------- */
    mp5: {
      id: 'mp5', name: 'MP5', cn: 'MP5 冲锋枪', cls: 'smg', price: 1500,
      damage: 25, headMul: 3.4, rpm: 800, auto: true, mag: 30, reserve: 120,
      reload: 2.0, draw: 0.5, holster: 0.36, adsTime: 0.2, adsZoom: 1.22,
      spread: 0.4, spreadMove: 1.6, spreadAir: 4.4, spreadBloom: 0.24, spreadMax: 3.6, spreadRecover: 7.0,
      recoil: makeRecoil(0.52, 0.18), penetration: 0.6, range: 60, speed: 1.04,
      sound: 'smg_fire', tracer: 0xcfe4ff, kick: 0.6, shell: '9mm',
      art: { len: 0.82, barrel: 0.34, stock: 'skeleton', mag: 'straight', rail: true },
      desc: '轻快灵动，移速惩罚小，经济局与近身缠斗的首选。'
    },
    p90: {
      id: 'p90', name: 'P90', cn: 'P90 冲锋枪', cls: 'smg', price: 2350,
      damage: 22, headMul: 3.2, rpm: 900, auto: true, mag: 50, reserve: 100,
      reload: 2.6, draw: 0.52, holster: 0.38, adsTime: 0.2, adsZoom: 1.2,
      spread: 0.44, spreadMove: 1.5, spreadAir: 4.2, spreadBloom: 0.2, spreadMax: 3.8, spreadRecover: 7.5,
      recoil: makeRecoil(0.46, 0.22), penetration: 0.55, range: 55, speed: 1.06,
      sound: 'smg_fire', tracer: 0xd0f0ff, kick: 0.52, shell: '5.7',
      art: { len: 0.78, barrel: 0.26, stock: 'bullpup', mag: 'top', rail: true, grey: true },
      desc: '50 发大弹匣 + 极高射速，贴脸突进时几乎不用换弹。'
    },

    /* ------------------------------- 机枪 ------------------------------- */
    m249: {
      id: 'm249', name: 'M249', cn: 'M249 轻机枪', cls: 'lmg', price: 5200,
      damage: 34, headMul: 3.6, rpm: 750, auto: true, mag: 100, reserve: 200,
      reload: 4.6, draw: 1.0, holster: 0.72, adsTime: 0.36, adsZoom: 1.26,
      spread: 0.6, spreadMove: 3.2, spreadAir: 7.5, spreadBloom: 0.3, spreadMax: 5.6, spreadRecover: 4.2,
      recoil: makeRecoil(0.94, 0.34), penetration: 0.95, range: 140, speed: 0.82,
      sound: 'lmg_fire', tracer: 0xffd090, kick: 1.1, shell: '5.56',
      art: { len: 1.16, barrel: 0.6, stock: 'heavy', mag: 'drum', rail: true, bipod: true, grey: true },
      desc: '100 发弹链，压制走廊与封烟扫射的绝对暴力。'
    },

    /* ------------------------------- 手枪 ------------------------------- */
    deagle: {
      id: 'deagle', name: '沙漠之鹰', cn: 'Desert Eagle', cls: 'pistol', price: 700,
      damage: 63, headMul: 4.2, rpm: 267, auto: false, mag: 7, reserve: 35,
      reload: 2.2, draw: 0.44, holster: 0.3, adsTime: 0.18, adsZoom: 1.16,
      spread: 0.5, spreadMove: 2.0, spreadAir: 5.0, spreadBloom: 1.1, spreadMax: 5.5, spreadRecover: 5.4,
      recoil: makeRecoil(2.0, 0.42), penetration: 0.7, range: 70, speed: 1.02,
      sound: 'pistol_fire', tracer: 0xffd8b0, kick: 1.9, shell: '.50',
      art: { len: 0.6, barrel: 0.24, stock: 'none', mag: 'straight', rail: false, silver: true },
      desc: '一发点射就能爆头的手炮，掌握节奏后是最便宜的处决工具。'
    },
    usp: {
      id: 'usp', name: 'USP-S', cn: 'USP 消音手枪', cls: 'pistol', price: 500,
      damage: 30, headMul: 4.0, rpm: 352, auto: false, mag: 12, reserve: 36,
      reload: 2.0, draw: 0.4, holster: 0.28, adsTime: 0.16, adsZoom: 1.14,
      spread: 0.34, spreadMove: 1.4, spreadAir: 4.0, spreadBloom: 0.6, spreadMax: 3.8, spreadRecover: 6.4,
      recoil: makeRecoil(0.92, 0.24), penetration: 0.55, range: 62, speed: 1.04,
      sound: 'rifle_fire_suppressed', tracer: 0xcfe0ff, kick: 0.62, shell: '9mm',
      art: { len: 0.56, barrel: 0.22, stock: 'none', mag: 'straight', rail: false, suppressor: true, grey: true },
      desc: '消音手枪，弹道极稳，ECO 局的安静杀手。'
    },
    glock: {
      id: 'glock', name: 'Glock-18', cn: 'Glock 连发手枪', cls: 'pistol', price: 400,
      damage: 21, headMul: 3.6, rpm: 1000, auto: true, mag: 20, reserve: 60,
      reload: 1.9, draw: 0.38, holster: 0.26, adsTime: 0.15, adsZoom: 1.12,
      spread: 0.6, spreadMove: 1.8, spreadAir: 4.6, spreadBloom: 0.5, spreadMax: 4.6, spreadRecover: 7.0,
      recoil: makeRecoil(0.7, 0.3), penetration: 0.45, range: 52, speed: 1.08,
      sound: 'pistol_fire', tracer: 0xdfdfdf, kick: 0.5, shell: '9mm',
      art: { len: 0.54, barrel: 0.2, stock: 'none', mag: 'straight', rail: false, grey: true },
      desc: '全自动手枪，20 发弹匣贴脸横扫，起手局的惊喜。'
    },

    /* ------------------------------- 近战 ------------------------------- */
    knife: {
      id: 'knife', name: '战术匕首', cn: 'Tactical Knife', cls: 'melee', price: 0,
      damage: 52, backDamage: 118, headMul: 1, rpm: 130, auto: false, mag: Infinity, reserve: 0,
      reload: 0, draw: 0.4, holster: 0.3, adsTime: 0, adsZoom: 1,
      spread: 0, spreadMove: 0, spreadAir: 0, spreadBloom: 0, spreadMax: 0, spreadRecover: 1,
      recoil: makeRecoil(0, 0), penetration: 0, range: 1.9, speed: 1.12,
      sound: 'knife_swing', tracer: 0, kick: 0, shell: null,
      art: { len: 0.34, barrel: 0, stock: 'none', mag: 'none', rail: false, knife: true },
      desc: '极近距离武器，背刺秒杀，移动速度最快。'
    }
  };

  /* ------------------------------- 配件 ------------------------------- */
  const ATTACH = {
    optic: {
      none: { cn: '机械瞄具', desc: '无额外重量，开镜最快', zoom: 1, spreadMul: 1, adsMul: 1 },
      reddot: { cn: '红点镜', desc: '清晰单点，中等倍率', zoom: 1.28, spreadMul: 0.97, adsMul: 1.06 },
      holo: { cn: '全息镜', desc: '视野更宽，适合连发', zoom: 1.2, spreadMul: 0.95, adsMul: 1.02 },
      scope4x: { cn: '4 倍镜', desc: '中远距离点射', zoom: 2.6, spreadMul: 0.86, adsMul: 1.24, onlyCls: ['rifle', 'sniper', 'lmg'] },
      scope8x: { cn: '8 倍镜', desc: '狙击专用，超远视野', zoom: 5.0, spreadMul: 0.8, adsMul: 1.34, onlyCls: ['sniper'] }
    },
    muzzle: {
      none: { cn: '标准枪口', desc: '', recoilMul: 1, damageMul: 1, soundMul: 1, flashMul: 1 },
      compensator: { cn: '补偿器', desc: '后坐 -18%，枪声更响', recoilMul: 0.82, damageMul: 1, soundMul: 1, flashMul: 0.8, louder: true },
      suppressor: { cn: '消音器', desc: '枪声大幅降低，伤害 -5%', recoilMul: 0.93, damageMul: 0.95, soundMul: 0.6, flashMul: 0.25, silenced: true }
    },
    mag: {
      std: { cn: '标准弹匣', desc: '', magMul: 1, reloadMul: 1 },
      extended: { cn: '扩容弹匣', desc: '弹容量 +40%，换弹稍慢', magMul: 1.4, reloadMul: 1.16 },
      fast: { cn: '快速弹匣', desc: '换弹 -20%，弹容量 -10%', magMul: 0.9, reloadMul: 0.8 }
    }
  };

  const SKINS = {
    default: { cn: '出厂原色', color: null, metal: 0.6, rough: 0.5 },
    arctic: { cn: '极地数码', color: 0xcfdbe4, accent: 0x7f909c, metal: 0.55, rough: 0.45 },
    carbon: { cn: '碳纤维', color: 0x22262b, accent: 0x3a3f45, metal: 0.7, rough: 0.32 },
    gold: { cn: '赤金', color: 0xc9a227, accent: 0xf0d070, metal: 0.92, rough: 0.24 },
    blood: { cn: '赤红警戒', color: 0x8e1a1a, accent: 0x2b0c0c, metal: 0.6, rough: 0.42 },
    forest: { cn: '森林迷彩', color: 0x3c4a33, accent: 0x1e2618, metal: 0.35, rough: 0.62 },
    urban: { cn: '都市迷彩', color: 0x5a6472, accent: 0x2c333c, metal: 0.45, rough: 0.55 }
  };

  const WEAPONS = {
    DEFS, ATTACH, SKINS, CLASS_CN,
    get(id) { return DEFS[id] || DEFS.ak47; },
    list() { return Object.keys(DEFS); },
    byClass(cls) { return Object.keys(DEFS).filter(k => DEFS[k].cls === cls); },
    classes() { return ['rifle', 'sniper', 'shotgun', 'smg', 'lmg', 'pistol', 'melee']; },

    /** 合并配件后的有效数值（带缓存） */
    resolve(id, att) {
      const base = this.get(id);
      att = att || {};
      const optic = ATTACH.optic[att.optic || 'none'] || ATTACH.optic.none;
      const muzzle = ATTACH.muzzle[att.muzzle || 'none'] || ATTACH.muzzle.none;
      const mag = ATTACH.mag[att.mag || 'std'] || ATTACH.mag.std;
      const w = Object.assign({}, base);
      w.mag = Math.floor(base.mag * mag.magMul);
      w.reload = base.reload * mag.reloadMul;
      w.recoilV = base.recoil;
      w.recoilMul = muzzle.recoilMul;
      w.damage = base.damage * muzzle.damageMul;
      w.spread = base.spread * optic.spreadMul * muzzle.recoilMul;
      w.adsTime = base.adsTime * optic.adsMul;
      w.adsZoom = base.adsZoom * optic.zoom;
      w.silenced = !!muzzle.silenced;
      w.flashMul = muzzle.flashMul;
      w.att = { optic: att.optic || 'none', muzzle: att.muzzle || 'none', mag: att.mag || 'std' };
      w.opticName = optic.cn; w.muzzleName = muzzle.cn; w.magName = mag.cn;
      return w;
    },

    /** 可用于某类武器的配件选项 */
    attachOptions(slot, cls) {
      const out = [];
      const src = ATTACH[slot];
      Object.keys(src).forEach(k => {
        const o = src[k];
        if (o.onlyCls && o.onlyCls.indexOf(cls) < 0) return;
        out.push({ id: k, cn: o.cn, desc: o.desc });
      });
      return out;
    },

    /** 商店（购买菜单） */
    shop() {
      return [
        { cat: 'rifle', items: ['ak47', 'm4a1', 'an94', 'scar'] },
        { cat: 'sniper', items: ['svd', 'awm'] },
        { cat: 'shotgun', items: ['m37', 'xm1014'] },
        { cat: 'smg', items: ['mp5', 'p90'] },
        { cat: 'lmg', items: ['m249'] },
        { cat: 'pistol', items: ['glock', 'usp', 'deagle'] },
        { cat: 'gear', items: [] }
      ];
    }
  };

  window.WEAPONS = WEAPONS;
})();
