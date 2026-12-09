/* ==========================================================================
   FIRELINE · world/collision.js
   轴对齐/绕 Y 旋转盒体碰撞世界：角色胶囊推挤、射线检测（含穿透）、视线判定
   ========================================================================== */
(function () {
  'use strict';
  const U = window.Util;

  const CELL = 8;

  const Collide = {
    boxes: [],
    grid: new Map(),
    bounds: null,

    reset() {
      this.boxes.length = 0;
      this.grid.clear();
      this.bounds = { minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9 };
    },

    _key(cx, cz) { return cx + ',' + cz; },

    /** 添加盒体碰撞
     *  o: { pos:[x,y,z] 中心, size:[w,h,d], yaw, tag, solid=true, penetrable=false, thickness }
     */
    addBox(o) {
      const half = new THREE.Vector3(o.size[0] / 2, o.size[1] / 2, o.size[2] / 2);
      const center = new THREE.Vector3(o.pos[0], o.pos[1], o.pos[2]);
      const yaw = o.yaw || 0;
      const b = {
        center, half, yaw,
        cos: Math.cos(yaw), sin: Math.sin(yaw),
        radius: Math.sqrt(half.x * half.x + half.y * half.y + half.z * half.z),
        tag: o.tag || 'concrete',
        solid: o.solid !== false,
        penetrable: !!o.penetrable,
        thickness: o.thickness || 0.18,
        id: this.boxes.length
      };
      this.boxes.push(b);
      const bd = this.bounds;
      const ex = Math.abs(half.x * b.cos) + Math.abs(half.z * b.sin);
      const ez = Math.abs(half.x * b.sin) + Math.abs(half.z * b.cos);
      bd.minX = Math.min(bd.minX, center.x - ex); bd.maxX = Math.max(bd.maxX, center.x + ex);
      bd.minZ = Math.min(bd.minZ, center.z - ez); bd.maxZ = Math.max(bd.maxZ, center.z + ez);
      // 网格索引（覆盖盒体的所有 XZ 格子）
      const x0 = Math.floor((center.x - ex) / CELL), x1 = Math.floor((center.x + ex) / CELL);
      const z0 = Math.floor((center.z - ez) / CELL), z1 = Math.floor((center.z + ez) / CELL);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cz = z0; cz <= z1; cz++) {
          const k = this._key(cx, cz);
          let arr = this.grid.get(k);
          if (!arr) this.grid.set(k, arr = []);
          arr.push(b);
        }
      }
      return b;
    },

    /** 查询 XZ 附近的盒体 */
    query(x, z, r) {
      const out = [];
      const seen = new Set();
      const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL);
      const z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL);
      for (let cx = x0; cx <= x1; cx++) {
        for (let cz = z0; cz <= z1; cz++) {
          const arr = this.grid.get(this._key(cx, cz));
          if (!arr) continue;
          for (let i = 0; i < arr.length; i++) {
            const b = arr[i];
            if (!seen.has(b.id)) { seen.add(b.id); out.push(b); }
          }
        }
      }
      return out;
    },

    /* ------------------------------ 射线 vs 盒体 ------------------------------ */
    _rayBox(o, d, b, maxDist, out) {
      // 转到盒体局部空间
      const px = o.x - b.center.x, py = o.y - b.center.y, pz = o.z - b.center.z;
      const c = b.cos, s = b.sin;
      const lx = px * c + pz * s;        // 局部 x
      const lz = -px * s + pz * c;       // 局部 z
      const dx = d.x * c + d.z * s;
      const dz = -d.x * s + d.z * c;
      const dy = d.y;

      let tmin = -1e9, tmax = 1e9, axis = -1, axisSign = 1;
      const h = b.half;

      // X
      if (Math.abs(dx) < 1e-8) { if (lx < -h.x || lx > h.x) return false; }
      else {
        let t1 = (-h.x - lx) / dx, t2 = (h.x - lx) / dx;
        let sg = -1;
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; sg = 1; }
        if (t1 > tmin) { tmin = t1; axis = 0; axisSign = sg; }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return false;
      }
      // Y
      if (Math.abs(dy) < 1e-8) { if (py < -h.y || py > h.y) return false; }
      else {
        let t1 = (-h.y - py) / dy, t2 = (h.y - py) / dy;
        let sg = -1;
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; sg = 1; }
        if (t1 > tmin) { tmin = t1; axis = 1; axisSign = sg; }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return false;
      }
      // Z
      if (Math.abs(dz) < 1e-8) { if (lz < -h.z || lz > h.z) return false; }
      else {
        let t1 = (-h.z - lz) / dz, t2 = (h.z - lz) / dz;
        let sg = -1;
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; sg = 1; }
        if (t1 > tmin) { tmin = t1; axis = 2; axisSign = sg; }
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return false;
      }
      if (tmax < 0) return false;
      let t = tmin;
      let inside = false;
      if (t < 0) { t = tmax; inside = true; }
      if (t > maxDist) return false;

      // 法线（局部 → 世界）
      let nx = 0, ny = 0, nz = 0;
      if (!inside) {
        if (axis === 0) nx = axisSign;
        else if (axis === 1) ny = axisSign;
        else nz = axisSign;
      } else {
        // 从内部射出：法线取最近的面（近似）
        if (axis === 0) nx = axisSign;
        else if (axis === 1) ny = axisSign;
        else nz = axisSign;
      }
      out.t = t;
      out.point.set(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t);
      out.normal.set(nx * c - nz * s, ny, nx * s + nz * c).normalize();
      out.box = b;
      out.inside = inside;
      return true;
    },

    /** 射线检测
     *  opts: { ignorePenetrable, maxDist, solidOnly, filter(box) }
     *  返回按距离排序的命中数组（含可穿透体的连续命中）
     */
    raycast(origin, dir, maxDist, opts) {
      opts = opts || {};
      const hits = [];
      const candidates = this.query(origin.x, origin.z, maxDist * 0.5 + 24);
      const tmp = { t: 0, point: new THREE.Vector3(), normal: new THREE.Vector3(), box: null, inside: false };
      for (let i = 0; i < candidates.length; i++) {
        const b = candidates[i];
        if (!b.solid) continue;
        if (opts.filter && !opts.filter(b)) continue;
        // 包围球快速剔除
        const dx = b.center.x - origin.x, dy = b.center.y - origin.y, dz = b.center.z - origin.z;
        const proj = dx * dir.x + dy * dir.y + dz * dir.z;
        const d2 = dx * dx + dy * dy + dz * dz - proj * proj;
        if (d2 > b.radius * b.radius) continue;
        if (this._rayBox(origin, dir, b, maxDist, tmp)) {
          hits.push({
            dist: tmp.t, point: tmp.point.clone(), normal: tmp.normal.clone(),
            box: b, tag: b.tag, inside: tmp.inside
          });
        }
      }
      hits.sort((a, b) => a.dist - b.dist);
      return hits;
    },

    /** 视线是否被阻挡 */
    lineOfSight(a, b, opts) {
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      if (len < 1e-4) return true;
      dir.multiplyScalar(1 / len);
      const hits = this.raycast(a, dir, len, opts);
      return hits.length === 0;
    },

    isSolidAt(x, y, z) {
      const list = this.query(x, z, 1.2);
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (!b.solid) continue;
        const px = x - b.center.x, pz = z - b.center.z;
        const c = b.cos, s = b.sin;
        const lx = px * c + pz * s, lz = -px * s + pz * c;
        if (Math.abs(lx) <= b.half.x && Math.abs(pz * 0 + (y - b.center.y)) <= b.half.y && Math.abs(lz) <= b.half.z) return b;
      }
      return null;
    },

    /** 向下取地面高度（用于落点/贴花/生成点） */
    groundY(x, z, fromY, maxDrop) {
      const origin = new THREE.Vector3(x, fromY, z);
      const hits = this.raycast(origin, new THREE.Vector3(0, -1, 0), maxDrop === undefined ? 60 : maxDrop, {});
      return hits.length ? hits[0].point.y : -1e9;
    },

    /**
     * 角色胶囊（圆柱近似）碰撞求解
     *  pos: 脚底位置（会被修改），radius，height
     *  返回 { ground, ceiling, wallNormal }
     */
    resolveCapsule(pos, radius, height, stepHeight) {
      const res = { ground: false, ceiling: false, wall: false, normal: new THREE.Vector3() };
      const list = this.query(pos.x, pos.z, radius + 1.5);
      const step = stepHeight === undefined ? 0.46 : stepHeight;
      let guard = 0;
      for (let iter = 0; iter < 2; iter++) {
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (!b.solid) continue;
          // 局部化
          const px = pos.x - b.center.x, pz = pos.z - b.center.z;
          const c = b.cos, s = b.sin;
          let lx = px * c + pz * s, lz = -px * s + pz * c;
          const top = b.center.y + b.half.y, bottom = b.center.y - b.half.y;
          const feet = pos.y, head = pos.y + height;

          // 1) 站在顶面（可上台阶）
          if (b.half.x > 0 && Math.abs(lx) <= b.half.x + radius * 0.72 && Math.abs(lz) <= b.half.z + radius * 0.72) {
            if (top <= head && top >= feet - 0.02 && top - feet <= step + 0.02) {
              pos.y = top;
              res.ground = true;
              continue;
            }
          }
          // 2) Y 方向重叠？
          if (head <= bottom + 0.001 || feet >= top - 0.001) continue;

          // 圆柱 vs 矩形（XZ）
          const cx = U.clamp(lx, -b.half.x, b.half.x);
          const cz = U.clamp(lz, -b.half.z, b.half.z);
          let dx = lx - cx, dz = lz - cz;
          const dist2 = dx * dx + dz * dz;
          if (dist2 > radius * radius) continue;

          // 头顶（天花板）
          if (feet >= top - 0.001 - 0.0 && head > top && feet < top) {
            continue;
          }
          if (head > bottom && feet < bottom && head - bottom < 0.0) {
            // 无
          }

          let push;
          if (dist2 > 1e-8) {
            const dist = Math.sqrt(dist2);
            const need = radius - dist;
            if (need <= 0) continue;
            dx /= dist; dz /= dist;
            push = need;
          } else {
            // 中心在矩形内：沿最小穿透轴推出
            const ox = b.half.x - Math.abs(lx) + radius;
            const oz = b.half.z - Math.abs(lz) + radius;
            if (ox < oz) { dx = U.sign(lx) || 1; dz = 0; push = ox; }
            else { dx = 0; dz = U.sign(lz) || 1; push = oz; }
          }
          // 局部 → 世界
          const wx = dx * c - dz * s, wz = dx * s + dz * c;
          pos.x += wx * push;
          pos.z += wz * push;
          res.wall = true;
          res.normal.set(wx, 0, wz).normalize();
          // 防止把人推穿别的东西
          if (++guard > 12) break;
        }
        if (guard > 12) break;
      }
      return res;
    },

    /** 射线与角色命中（用于射击判定） */
    rayCapsule(origin, dir, base, height, radius, maxDist) {
      // 简化：把角色当作垂直胶囊 → 用 3 个球体近似
      let best = null;
      const cy = base.y + height * 0.5;
      for (let i = 0; i < 3; i++) {
        const t = i / 2;
        const cyi = base.y + height * (0.18 + t * 0.62);
        const r = radius * (i === 1 ? 0.92 : 0.78);
        const ox = origin.x - base.x, oy = origin.y - cyi, oz = origin.z - base.z;
        const b = ox * dir.x + oy * dir.y + oz * dir.z;
        const c = ox * ox + oy * oy + oz * oz - r * r;
        const disc = b * b - c;
        if (disc < 0) continue;
        const sq = Math.sqrt(disc);
        let t0 = -b - sq;
        if (t0 < 0) t0 = -b + sq;
        if (t0 < 0 || t0 > maxDist) continue;
        if (!best || t0 < best.dist) {
          best = { dist: t0, y: cyi, head: i === 2 };
        }
      }
      return best;
    },

    stats() {
      return { boxes: this.boxes.length, cells: this.grid.size };
    }
  };

  window.Collide = Collide;
})();
