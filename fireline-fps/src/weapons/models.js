/* ==========================================================================
   FIRELINE · weapons/models.js
   程序化枪械模型：按武器类型与配件生成可辨识的第一人称/世界模型
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;

  const matCache = new Map();
  function gunMetal(tone) {
    const k = 'gm' + tone;
    let m = matCache.get(k);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: tone, metalness: 0.72, roughness: 0.42, envMapIntensity: 0.85 });
      matCache.set(k, m);
    }
    return m;
  }
  function polymer(tone) {
    const k = 'pm' + tone;
    let m = matCache.get(k);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: tone, metalness: 0.12, roughness: 0.72 });
      matCache.set(k, m);
    }
    return m;
  }
  function woodMat(tone) {
    const k = 'wd' + tone;
    let m = matCache.get(k);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color: tone, metalness: 0.04, roughness: 0.64 });
      matCache.set(k, m);
    }
    return m;
  }
  function accentMat(color, emissive) {
    const k = 'ac' + color + (emissive || '');
    let m = matCache.get(k);
    if (!m) {
      m = emissive
        ? new THREE.MeshStandardMaterial({ color: color, emissive: emissive, emissiveIntensity: 3.2, roughness: 0.3 })
        : new THREE.MeshStandardMaterial({ color: color, metalness: 0.7, roughness: 0.4 });
      matCache.set(k, m);
    }
    return m;
  }

  function mesh(geo, mat, x, y, z, rx, ry, rz) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, seg) => new THREE.CylinderGeometry(rt, rb, h, seg || 12);

  /* 枪械统一朝向：-Z 为枪口方向，原点位于握把上方 */
  const WeaponArt = {
    /** 返回 { group, muzzle:Vector3, eject:Vector3, eye:Vector3, scope:bool } */
    build(id, att, skinId) {
      const base = window.WEAPONS.get(id);
      const atts = att || {};
      const skin = window.WEAPONS.SKINS[skinId || 'default'] || window.WEAPONS.SKINS.default;
      const g = new THREE.Group();
      const art = base.art || {};
      const cls = base.cls;

      const bodyColor = skin.color !== null && skin.color !== undefined ? skin.color : (art.tan ? 0x8d7a56 : (art.grey ? 0x4a5058 : 0x2e3238));
      const bodyMat = gunMetal(bodyColor);
      const darkMat = polymer(0x1c1f23);
      const polyMat = polymer(art.grey ? 0x3f444b : 0x24282d);
      const woodM = art.woodTone ? woodMat(art.woodTone) : null;

      let muzzleZ = -art.len;
      let ejectPos = new THREE.Vector3(0.05, 0.03, -0.1);
      let eyePos = new THREE.Vector3(0, 0.055, -0.1);
      let hasScope = false;

      if (cls === 'melee') {
        // 匕首
        const grip = mesh(box(0.028, 0.115, 0.032), polymer(0x1a1d20), 0, 0, 0.02);
        g.add(grip);
        const guard = mesh(box(0.075, 0.012, 0.03), gunMetal(0x33383d), 0, 0.012, -0.03);
        g.add(guard);
        const blade = mesh(box(0.014, 0.03, 0.24), accentMat(0xb9c3cb), 0, 0.03, -0.16);
        g.add(blade);
        const tip = mesh(new THREE.ConeGeometry(0.016, 0.06, 4), accentMat(0xc8d2da), 0, 0.03, -0.31, Math.PI / 2, 0, 0);
        tip.rotation.x = -Math.PI / 2;
        g.add(tip);
        // 锯齿
        for (let i = 0; i < 5; i++) {
          g.add(mesh(box(0.004, 0.012, 0.012), accentMat(0x9aa4ac), 0.009, 0.03, -0.08 - i * 0.03));
        }
        muzzleZ = -0.34;
        eyePos.set(0, 0.05, -0.1);
        return { group: g, muzzle: new THREE.Vector3(0, 0.03, muzzleZ), eject: ejectPos, eye: eyePos, scope: false };
      }

      const isPistol = cls === 'pistol';
      const len = art.len || 1;
      const barrelLen = art.barrel || 0.4;

      /* --------- 机匣主体 --------- */
      const recH = isPistol ? 0.075 : 0.105;
      const recW = isPistol ? 0.036 : 0.05;
      const recLen = isPistol ? 0.3 : (len * 0.52);
      const receiver = mesh(box(recW, recH, recLen), bodyMat, 0, 0, -recLen / 2 + 0.06);
      g.add(receiver);
      // 机匣上盖（分层细节）
      g.add(mesh(box(recW * 0.92, recH * 0.28, recLen * 0.9), gunMetal(0x1b1e22), 0, recH * 0.56, -recLen / 2 + 0.06));
      // 抛壳口
      g.add(mesh(box(recW * 0.62, recH * 0.34, recLen * 0.22), gunMetal(0x0f1114), recW * 0.4, recH * 0.1, -recLen * 0.34 + 0.06));
      ejectPos.set(recW * 0.55, recH * 0.2, -recLen * 0.34 + 0.06);

      /* --------- 护木 / 枪管 --------- */
      if (!isPistol) {
        const hgLen = cls === 'shotgun' ? barrelLen * 0.7 : barrelLen * 0.86;
        const hgMat = woodM || polyMat;
        g.add(mesh(box(recW * 0.94, recH * 0.8, hgLen), hgMat, 0, recH * 0.06, -recLen * 0.5 - hgLen / 2 + 0.02));
        // 护木散热孔
        for (let i = 0; i < 4; i++) {
          g.add(mesh(box(recW * 0.98, recH * 0.16, hgLen * 0.09), gunMetal(0x101215), 0, recH * 0.06, -recLen * 0.5 - hgLen * (0.2 + i * 0.2)));
        }
        // 枪管
        const barrelStart = -recLen * 0.5 - hgLen * 0.4;
        const bLen = barrelLen;
        g.add(mesh(cyl(0.014, 0.016, bLen, 10), gunMetal(0x24272b), 0, recH * 0.22, barrelStart - bLen / 2, Math.PI / 2, 0, 0));
        muzzleZ = barrelStart - bLen;
        // 消焰器
        g.add(mesh(cyl(0.022, 0.02, 0.06, 10), gunMetal(0x1a1d20), 0, recH * 0.22, muzzleZ - 0.02, Math.PI / 2, 0, 0));
        muzzleZ -= 0.05;

        // 导气管（AK 风）
        if (base.id === 'ak47' || base.id === 'an94') {
          g.add(mesh(cyl(0.011, 0.011, bLen * 0.7, 8), gunMetal(0x2a2e33), 0, recH * 0.46, barrelStart - bLen * 0.34, Math.PI / 2, 0, 0));
        }
        // 泵动霰弹枪的护木
        if (base.pump) {
          const pump = mesh(box(recW * 0.9, recH * 0.7, 0.16), woodM || polyMat, 0, -recH * 0.16, barrelStart - bLen * 0.42);
          g.add(pump);
          g.userData.pump = pump;
        }
        // 弹匣管（霰弹枪）
        if (cls === 'shotgun') {
          g.add(mesh(cyl(0.018, 0.018, bLen * 0.8, 10), gunMetal(0x202328), 0, -recH * 0.1, barrelStart - bLen * 0.4, Math.PI / 2, 0, 0));
        }
        // 两脚架（机枪）
        if (art.bipod) {
          const leg1 = mesh(cyl(0.007, 0.007, 0.2, 6), gunMetal(0x2a2d31), 0.04, -0.08, muzzleZ + 0.16);
          leg1.rotation.z = 0.42;
          const leg2 = mesh(cyl(0.007, 0.007, 0.2, 6), gunMetal(0x2a2d31), -0.04, -0.08, muzzleZ + 0.16);
          leg2.rotation.z = -0.42;
          g.add(leg1, leg2);
        }
      } else {
        // 手枪套筒 + 枪管
        g.add(mesh(box(recW * 0.8, recH * 0.72, recLen * 0.8), gunMetal(0x2b2f34), 0, recH * 0.62, -recLen * 0.4));
        g.add(mesh(cyl(0.011, 0.011, art.barrel * 0.5, 9), gunMetal(0x202428), 0, recH * 0.62, -recLen * 0.8 - art.barrel * 0.2, Math.PI / 2, 0, 0));
        muzzleZ = -recLen * 0.9 - art.barrel * 0.3;
      }

      /* --------- 握把 --------- */
      const grip = mesh(box(isPistol ? 0.036 : 0.042, 0.13, isPistol ? 0.055 : 0.062), polyMat, 0, -0.075, isPistol ? recLen * 0.16 : 0.03);
      grip.rotation.x = isPistol ? 0.14 : 0.2;
      g.add(grip);
      // 扳机护圈
      g.add(mesh(box(0.03, 0.008, 0.07), gunMetal(0x1a1d21), 0, -0.042, isPistol ? recLen * 0.02 : -0.06));

      /* --------- 弹匣 --------- */
      if (art.mag === 'banana') {
        const n = 5;
        for (let i = 0; i < n; i++) {
          const seg = mesh(box(0.034, 0.05, 0.038), polyMat, 0, -0.055 - i * 0.042, -0.13 - i * 0.014);
          seg.rotation.x = -0.16 - i * 0.12;
          g.add(seg);
        }
      } else if (art.mag === 'straight') {
        g.add(mesh(box(0.034, 0.13, 0.042), polyMat, 0, -0.1, -0.14));
      } else if (art.mag === 'drum') {
        g.add(mesh(cyl(0.075, 0.075, 0.05, 16), gunMetal(0x2a2e33), 0, -0.1, -0.15, 0, 0, Math.PI / 2));
      } else if (art.mag === 'box') {
        g.add(mesh(box(0.03, 0.06, 0.07), polyMat, 0, -0.075, -0.16));
      } else if (art.mag === 'top') {
        g.add(mesh(box(0.055, 0.028, 0.18), polyMat, 0, recH * 0.72, -0.06));
      }

      /* --------- 枪托 --------- */
      if (art.stock === 'wood') {
        g.add(mesh(box(0.04, 0.075, 0.26), woodMat(art.woodTone || 0x6d4320), 0, -0.012, 0.16));
        g.add(mesh(box(0.044, 0.1, 0.05), woodMat(art.woodTone || 0x6d4320), 0, -0.02, 0.28));
      } else if (art.stock === 'skeleton') {
        g.add(mesh(box(0.03, 0.03, 0.2), gunMetal(0x2b2f34), 0, 0.01, 0.16));
        g.add(mesh(box(0.035, 0.075, 0.03), polyMat, 0, -0.02, 0.26));
        g.add(mesh(box(0.03, 0.02, 0.14), gunMetal(0x2b2f34), 0, -0.03, 0.14));
      } else if (art.stock === 'heavy') {
        g.add(mesh(box(0.042, 0.085, 0.3), polyMat, 0, -0.01, 0.18));
        g.add(mesh(box(0.046, 0.11, 0.045), polymer(0x15181b), 0, -0.02, 0.32));
      } else if (art.stock === 'bullpup') {
        g.add(mesh(box(0.05, 0.09, 0.1), polyMat, 0, -0.01, 0.14));
      }

      /* --------- 瞄具 --------- */
      const optic = atts.optic || 'none';
      // 基础机械瞄具
      g.add(mesh(box(0.012, 0.022, 0.012), gunMetal(0x15181b), 0, recH * 0.72, -recLen * 0.42));
      g.add(mesh(box(0.02, 0.018, 0.01), gunMetal(0x15181b), 0, recH * 0.72, -recLen * 0.5 - 0.12));
      // 导轨
      if (art.rail || optic !== 'none') {
        g.add(mesh(box(0.028, 0.008, recLen * 0.7), gunMetal(0x14171a), 0, recH * 0.7, -recLen * 0.3));
      }
      if (optic === 'reddot' || optic === 'holo') {
        const scopeBody = mesh(box(0.042, 0.05, 0.1), gunMetal(0x1c1f23), 0, recH * 0.9, -0.16);
        g.add(scopeBody);
        const glass = mesh(new THREE.CircleGeometry(0.019, 14), new THREE.MeshStandardMaterial({
          color: 0x0a1a14, emissive: 0xff3322, emissiveIntensity: 2.4, roughness: 0.2, transparent: true, opacity: 0.85
        }), 0, recH * 0.9, -0.215);
        g.add(glass);
        eyePos.set(0, recH * 0.9, -0.14);
      } else if (optic === 'scope4x' || optic === 'scope8x' || art.scope) {
        hasScope = true;
        g.add(mesh(cyl(0.026, 0.026, 0.24, 14), gunMetal(0x191c20), 0, recH * 0.95, -0.2, Math.PI / 2, 0, 0));
        g.add(mesh(cyl(0.033, 0.028, 0.06, 14), gunMetal(0x191c20), 0, recH * 0.95, -0.32, Math.PI / 2, 0, 0));
        g.add(mesh(cyl(0.03, 0.033, 0.05, 14), gunMetal(0x191c20), 0, recH * 0.95, -0.07, Math.PI / 2, 0, 0));
        g.add(mesh(new THREE.CircleGeometry(0.03, 16), new THREE.MeshStandardMaterial({
          color: 0x0a1420, emissive: 0x2a6f9a, emissiveIntensity: 0.7, roughness: 0.05, metalness: 0.4
        }), 0, recH * 0.95, -0.353));
        eyePos.set(0, recH * 0.95, -0.12);
      }

      /* --------- 消音器 --------- */
      if (atts.muzzle === 'suppressor' || art.suppressor) {
        const s = mesh(cyl(0.027, 0.027, 0.22, 12), gunMetal(0x141619), 0, recH * 0.22, muzzleZ - 0.12, Math.PI / 2, 0, 0);
        g.add(s);
        muzzleZ -= 0.24;
      } else if (atts.muzzle === 'compensator') {
        g.add(mesh(cyl(0.022, 0.019, 0.07, 10), gunMetal(0x23262a), 0, recH * 0.22, muzzleZ - 0.03, Math.PI / 2, 0, 0));
        muzzleZ -= 0.06;
      }

      /* --------- 涂装装饰条 --------- */
      if (skin.accent) {
        g.add(mesh(box(recW * 1.04, 0.006, recLen * 0.5), accentMat(skin.accent), 0, recH * 0.36, -recLen * 0.3));
      }
      if (skinId === 'gold') {
        g.add(mesh(box(recW * 1.02, 0.004, 0.03), accentMat(0xffe9a0, 0x3a2a00), 0, -recH * 0.1, -0.2));
      }

      /* --------- 手套（第一人称必须的"人味儿"） --------- */
      if (!base.art.knife) {
        const gloveMat = new THREE.MeshStandardMaterial({ color: 0x2b2f34, roughness: 0.72, metalness: 0.08 });
        const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x3a4038, roughness: 0.9, metalness: 0.02 });
        const mkHand = (x, y, z, rot) => {
          const hand = new THREE.Group();
          hand.position.set(x, y, z);
          if (rot) hand.rotation.set(rot[0], rot[1], rot[2]);
          // 手掌
          hand.add(mesh(box(0.042, 0.062, 0.072), gloveMat, 0, 0, 0));
          // 手指（扣扳机/托护木）
          hand.add(mesh(box(0.04, 0.022, 0.05), gloveMat, 0, -0.03, -0.026));
          // 拇指
          hand.add(mesh(box(0.016, 0.024, 0.042), gloveMat, 0.022, 0.01, -0.01));
          // 护腕 / 袖口
          const sleeve = mesh(cyl(0.031, 0.036, 0.14, 10), sleeveMat, 0, -0.028, 0.085, Math.PI / 2.3, 0, 0);
          hand.add(sleeve);
          return hand;
        };
        // 右手：握把
        const rh = mkHand(0.012, -0.075, isPistol ? recLen * 0.14 : 0.03, [0.16, 0, 0]);
        g.add(rh);
        // 左手：护木 / 弹匣（手枪则双手握持）
        const lh = mkHand(isPistol ? -0.03 : -0.008,
          isPistol ? -0.085 : (cls === 'shotgun' ? -0.035 : -0.028),
          isPistol ? recLen * 0.02 : (-recLen * 0.5 - (art.barrel || 0.4) * 0.42),
          [0.25, 0, isPistol ? 0.35 : -0.25]);
        g.add(lh);
      }

      g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      return {
        group: g,
        muzzle: new THREE.Vector3(0, recH * 0.22, muzzleZ),
        eject: ejectPos,
        eye: eyePos,
        scope: hasScope || optic === 'scope4x' || optic === 'scope8x'
      };
    }
  };

  window.WeaponArt = WeaponArt;
})();
