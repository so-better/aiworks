/* ============================================================
   HUD — race telemetry, gauges, minimap, results
   ============================================================ */

export function fmtTime(ms, ms3 = true) {
  if (ms == null || !isFinite(ms)) return '--:--.---';
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const t = Math.floor(total % 1000);
  const p = (n, l = 2) => String(n).padStart(l, '0');
  return `${p(m)}:${p(s)}.${p(t, 3)}`;
}

export class HUD {
  constructor(track) {
    this.track = track;
    this.el = {};
    const ids = ['pos', 'posTotal', 'lap', 'raceTime', 'lastLap', 'bestLap', 'speed', 'gear', 'nitroFill', 'nitroPct',
      'driftWrap', 'driftScore', 'driftMult', 'driftBar', 'centerFlash', 'toast', 'warn',
      'boostBadge', 'hint', 'minimap', 'gaugeArc', 'gaugeTrack', 'ticks', 'hud', 'mmLabel', 'ghostDelta',
      'hitFlash', 'warnMid',
      'results', 'resTitle', 'resSub', 'resRows', 'resTotal', 'resBest', 'resTop', 'resDrift', 'resCoins', 'resPrev', 'resAll', 'menu'];
    for (const id of ids) this.el[id] = document.getElementById(id);

    this.speedPct = 0;
    this._lastTxt = null;
    this._gapTxt = null;
    this._gapOn = false;
    this.minimapBase = this.buildMinimap();
    this.drawMinimap(null, []);
    this.buildGauge();
    this.flashTimer = 0;
    this.toastTimer = 0;
    if (this.el.resAll) this.el.resAll.addEventListener('click', () => this.toggleResultRows());
  }

  buildGauge() {
    const cx = 120, cy = 120, r = 100;
    const start = 140, end = 400;
    const pt = (a) => [cx + Math.cos(a * Math.PI / 180) * r, cy + Math.sin(a * Math.PI / 180) * r];
    const [sx, sy] = pt(start);
    const [ex, ey] = pt(end);
    const large = 1;
    const d = `M ${sx.toFixed(2)} ${sy.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
    this.el.gaugeTrack.setAttribute('d', d);
    this.el.gaugeArc.setAttribute('d', d);
    this.arcLen = 0;
    this.el.gaugeArc.setAttribute('stroke-dasharray', '0 9999');
    // ticks
    let html = '';
    for (let i = 0; i <= 24; i++) {
      const a = start + (end - start) * (i / 24);
      const major = i % 4 === 0;
      const r1 = major ? 80 : 86;
      const r2 = 90;
      const [x1, y1] = [cx + Math.cos(a * Math.PI / 180) * r1, cy + Math.sin(a * Math.PI / 180) * r1];
      const [x2, y2] = [cx + Math.cos(a * Math.PI / 180) * r2, cy + Math.sin(a * Math.PI / 180) * r2];
      html += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="${major ? 'major' : ''}"/>`;
    }
    this.el.ticks.innerHTML = html;
    this.arcLen = this.el.gaugeArc.getTotalLength ? this.el.gaugeArc.getTotalLength() : 520;
  }

  buildMinimap() {
    const mm = this.track.minimap;
    const w = 240, h = 240, pad = 26;
    const spanX = mm.maxX - mm.minX, spanZ = mm.maxZ - mm.minZ;
    const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
    const ox = (w - spanX * scale) / 2 - mm.minX * scale;
    const oz = (h - spanZ * scale) / 2 - mm.minZ * scale;
    const map = (x, z) => [x * scale + ox, z * scale + oz];
    return { scale, ox, oz, map, w, h };
  }

  drawMinimap(player, rivals) {
    const c = this.el.minimap;
    if (!c) return;
    const ctx = c.getContext('2d');
    const { map, w, h } = this.minimapBase;
    ctx.clearRect(0, 0, w, h);

    // track
    const pts = this.track.minimap.pts;
    ctx.beginPath();
    for (let i = 0; i <= pts.length; i++) {
      const [x, z] = pts[i % pts.length];
      const [px, py] = map(x, z);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(37,230,255,.22)';
    ctx.lineWidth = 12;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120,220,255,.85)';
    ctx.lineWidth = 2.2;
    ctx.shadowColor = 'rgba(37,230,255,.9)';
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // start line
    const [sx, sy] = map(this.track.startPos.x, this.track.startPos.z);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(sx - 5, sy - 2, 10, 4);

    // rivals
    for (const r of (rivals || [])) {
      const [x, y] = map(r.pos.x, r.pos.z);
      ctx.beginPath();
      ctx.arc(x, y, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#' + r.color.toString(16).padStart(6, '0');
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // player arrow
    if (player) {
      const [x, y] = map(player.pos.x, player.pos.z);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-player.yaw);
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(5.5, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-5.5, 6);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#25e6ff';
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(37,230,255,.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  setVisible(v) {
    this.el.hud.classList.toggle('hidden', !v);
  }

  update(state) {
    const { player, raceTime, lap, totalLaps, position, total, bestLap, lastLap, lastDelta, drifting, ghostGap, nitroHeld } = state;
    const kmh = Math.round(player.kmh);
    this.el.speed.textContent = kmh;
    this.el.gear.textContent = player.gear;

    const pct = Math.min(1, player.kmh / 360);
    this.speedPct += (pct - this.speedPct) * 0.18;
    const dash = `${(this.arcLen * this.speedPct).toFixed(1)} ${this.arcLen.toFixed(1)}`;
    this.el.gaugeArc.setAttribute('stroke-dasharray', dash);

    this.el.pos.textContent = position;
    if (this.el.posTotal) this.el.posTotal.textContent = '/ ' + total;
    this.el.lap.textContent = Math.min(lap, totalLaps);
    this.el.raceTime.textContent = fmtTime(raceTime);
    this.el.bestLap.textContent = bestLap != null ? `BEST ${fmtTime(bestLap)}` : 'BEST --:--.---';
    if (lastLap != null) {
      const d = lastDelta;
      const txt = d == null
        ? `LAST ${fmtTime(lastLap)}`
        : `LAST ${fmtTime(lastLap)} <em class="${d < 0 ? 'faster' : 'slower'}">${d < 0 ? '−' : '+'}${(Math.abs(d) / 1000).toFixed(3)}</em>`;
      if (txt !== this._lastTxt) { this.el.lastLap.innerHTML = txt; this._lastTxt = txt; }
    } else if (this._lastTxt !== '') {
      this.el.lastLap.textContent = 'LAST --:--.---';
      this._lastTxt = '';
    }

    const n = Math.max(0, Math.min(100, player.nitro));
    this.el.nitroFill.style.width = n + '%';
    this.el.nitroPct.textContent = Math.round(n) + '%';
    this.el.nitroFill.classList.toggle('charged', n > 96);
    this.el.boostBadge.classList.toggle('on', player.boosting);

    const showDrift = drifting && player.driftScore > 20;
    this.el.driftWrap.classList.toggle('on', showDrift);
    if (showDrift) {
      this.el.driftScore.textContent = Math.floor(player.driftScore).toLocaleString('en-US');
      const mult = (1 + Math.min(3, player.driftTime / 2.2)).toFixed(1);
      this.el.driftMult.textContent = 'x' + mult;
      this.el.driftBar.style.width = Math.min(100, (player.driftTime / 4) * 100) + '%';
    }

    this.el.warn.classList.toggle('on', player.wrongWay > 0.7);

    // redline: near top speed the readout goes hot
    const ratioTop = player.kmh / ((player.maxSpeed || 84) * 3.6);
    this.el.speed.classList.toggle('redline', ratioTop > 0.955);
    // nitro about to run dry while the player is still holding boost
    if (this.el.warnMid) {
      const dry = nitroHeld && player.nitro < 12;
      this.el.warnMid.classList.toggle('on', dry);
    }

    if (this.el.ghostDelta) {
      if (ghostGap == null) {
        if (this._gapOn) { this.el.ghostDelta.classList.remove('on'); this._gapOn = false; }
      } else {
        const ahead = ghostGap < 0;
        const txt = 'GHOST ' + (ahead ? '−' : '+') + (Math.abs(ghostGap) / 1000).toFixed(3);
        if (txt !== this._gapTxt) {
          this.el.ghostDelta.textContent = txt;
          this._gapTxt = txt;
          this.el.ghostDelta.classList.toggle('ahead', ahead);
          this.el.ghostDelta.classList.toggle('behind', !ahead);
        }
        if (!this._gapOn) { this.el.ghostDelta.classList.add('on'); this._gapOn = true; }
      }
    }
  }

  flash(text, { gold = false, dur = 1.1 } = {}) {
    const el = this.el.centerFlash;
    el.textContent = text;
    el.classList.add('show');
    el.classList.toggle('gold', gold);
    clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => el.classList.remove('show'), dur * 1000);
  }

  hideFlash() {
    clearTimeout(this.flashTimer);
    this.el.centerFlash.classList.remove('show');
  }

  toast(text, dur = 1.8) {
    const el = this.el.toast;
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), dur * 1000);
  }

  fadeHint() {
    this.el.hint.classList.add('fade');
  }

  /* short red vignette on heavy impacts */
  hit(strength = 1) {
    const el = this.el.hitFlash;
    if (!el) return;
    el.classList.add('on');
    el.style.opacity = String(Math.min(1, 0.35 + strength * 0.5));
    clearTimeout(this.hitTimer);
    this.hitTimer = setTimeout(() => { el.classList.remove('on'); el.style.opacity = '0'; }, 180);
  }

  /* Results table: compact by default (podium + your row), expandable to all
     ten so the panel still fits a 720p window without scrolling. */
  renderResultRows() {
    if (!this.lastResults) return;
    const { rows, playerRow } = this.lastResults;
    const keep = new Set([0, 1, 2, 3, playerRow]);
    const leader = rows[0];
    const rowHtml = (r, i) => {
      let time = 'DNF';
      if (r.finished) time = fmtTime(r.time);
      else if (i > 0 && leader) {
        const gap = Math.max(0, (leader.dist || 0) - (r.dist || 0));
        time = `+${(gap / 55).toFixed(1)}s`;
      }
      return `<div class="res-row ${i === playerRow ? 'me' : ''}">
        <span class="rpos">${String(i + 1).padStart(2, '0')}</span>
        <span class="rname">${r.name}<small>${r.tag}</small></span>
        <span class="rtime">${time}</span>
        <span class="rbest">${r.bestLap ? fmtTime(r.bestLap) : '--:--.---'}</span>
      </div>`;
    };

    let html = '';
    let skipped = 0;
    rows.forEach((r, i) => {
      if (!this.resExpanded && !keep.has(i)) { skipped++; return; }
      if (skipped) { html += `<div class="res-gap">⋯ 另有 ${skipped} 位 ⋯</div>`; skipped = 0; }
      html += rowHtml(r, i);
    });
    if (skipped) html += `<div class="res-gap">⋯ 另有 ${skipped} 位 ⋯</div>`;
    this.el.resRows.innerHTML = html;

    const btn = this.el.resAll;
    if (btn) {
      const hidden = rows.length - (this.resExpanded ? rows.length : keep.size);
      btn.textContent = this.resExpanded ? '收起成绩' : `查看全部 ${rows.length} 位`;
      btn.classList.toggle('hidden', rows.length <= keep.size);
    }
  }

  toggleResultRows() {
    this.resExpanded = !this.resExpanded;
    this.renderResultRows();
  }

  showResults(data) {
    const { rows, playerRow, total, best, top, position, totalLaps, mode, drift, coins, previous } = data;
    const isTime = mode === 'time';
    this.el.resTitle.textContent = isTime ? '计时完成' : `第 ${position} 名`;
    this.el.resTitle.style.backgroundImage = (!isTime && position !== 1)
      ? 'linear-gradient(180deg,#fff,#9fe9ff 55%,#3aa6ff)'
      : 'linear-gradient(180deg,#fff,#ffe08a 55%,#ff9a2e)';
    this.el.resTitle.style.webkitBackgroundClip = 'text';
    this.el.resTitle.style.backgroundClip = 'text';
    const trackName = this.track.layout ? this.track.layout.en : 'NEON CITY';
    this.el.resSub.textContent = `${trackName} · ${totalLaps} LAPS` + (isTime ? ' · TIME ATTACK' : '');
    this.lastResults = data;
    this.resExpanded = false;
    this.renderResultRows();
    this.el.resTotal.textContent = fmtTime(total);
    this.el.resBest.textContent = fmtTime(best);
    this.el.resTop.innerHTML = `${Math.round(top)}<i> km/h</i>`;
    if (this.el.resDrift) {
      this.el.resDrift.textContent = Math.round(drift || 0).toLocaleString('en-US');
    }
    if (this.el.resCoins) {
      this.el.resCoins.textContent = (coins ? '本场奖励 ◈ +' + coins.toLocaleString('en-US') : '本场奖励 ◈ +0')
        + (mode === 'time' ? ' · TIME ATTACK' : '');
    }
    if (this.el.resPrev) {
      if (!previous) {
        this.el.resPrev.innerHTML = '<span class="first">首次完成本赛道</span>';
      } else {
        const d = total - previous.t;
        const cls = d <= 0 ? 'faster' : 'slower';
        const sign = d <= 0 ? '−' : '+';
        this.el.resPrev.innerHTML = '对比上一场 <em class="' + cls + '">' + sign + (Math.abs(d) / 1000).toFixed(3) + '</em>';
      }
    }
    this.el.results.classList.remove('hidden');
    this.setVisible(false);
  }

  hideResults() {
    this.el.results.classList.add('hidden');
  }
}
