/* 화면(HTML) 쪽: 체력·코인 표시, 알림, 메뉴 */
'use strict';
const UI = {
  el: {}, shown: '', lastHp: -1, lastMax: -1, bannerT: 0, focus: 0,

  init() {
    const $ = (id) => document.getElementById(id);
    for (const id of ['stage', 'hud', 'hearts', 'coinN', 'gemN', 'roomN', 'bestN', 'hint', 'banner', 'scrLoad', 'scrTitle', 'scrPause', 'scrOver',
      'zoneN', 'dashFill', 'dash', 'remain', 'bossBar', 'bossName', 'bossFill', 'btnStart', 'btnHow', 'btnHowClose', 'how', 'btnResume', 'btnQuit', 'btnRetry', 'btnTitle', 'btnReset', 'btnPauseTown', 'btnOverTown', 'scrPanel', 'jobTag', 'skillbar', 'prompt', 'toast', 'recTxt', 'overStats', 'newBest', 'loadBar', 'loadTxt', 'err']) this.el[id] = $(id);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    document.addEventListener('fullscreenchange', () => setTimeout(() => this.resize(), 50));
    window.addEventListener('error', (e) => this.error(e.message + (e.filename ? '\n' + e.filename.split('/').pop() + ':' + e.lineno : '')));
    window.addEventListener('unhandledrejection', (e) => this.error(String(e.reason && e.reason.message || e.reason)));
  },
  error(msg) {
    const e = this.el.err; if (!e) return;
    e.textContent = '오류가 났어요 (이 글을 복사해서 알려 주세요)\n' + msg; e.style.whiteSpace = 'pre-wrap'; e.classList.remove('hide');
  },

  // 창 전체를 채우도록 화면 크기를 정해요.
  // 도트가 번지지 않게 "정수 배"로 키우고, 가로·세로 도트 수(W, H)를 창 비율에 맞춰 바꿔요.
  resize() {
    const dpr = window.devicePixelRatio || 1;
    const vwD = Math.floor(window.innerWidth * dpr), vhD = Math.floor(window.innerHeight * dpr);
    let best = 2, bestScore = 1e9;
    for (let s = 2; s <= 8; s++) {                         // 세로가 360 도트에 가장 가까운 배율을 골라요
      let h = Math.floor(vhD / s);
      if (h > WORLD_H + 4) continue;
      h = Math.min(h, WORLD_H);
      const sc = Math.abs(h - 360);
      if (sc < bestScore) { bestScore = sc; best = s; }
    }
    const h = Math.min(WORLD_H, Math.floor(vhD / best)), w = Math.max(200, Math.min(1000, Math.floor(vwD / best)));
    setView(w, h);
    const k = best / dpr;                                  // 도트 1칸 = 화면 몇 px
    const st = this.el.stage;
    st.style.width = w * k + 'px'; st.style.height = h * k + 'px';
    document.documentElement.style.setProperty('--u', Math.max(2, Math.round(window.innerHeight / 270)) + 'px');
    this.measure();
    if (typeof Game !== 'undefined' && Game.canvas) Game.onResize();   // const 로 만든 Game 은 window.Game 이 아니라서 typeof 로 확인해요
  },

  zone(name) { this.el.zoneN.textContent = name || ''; },
  // 화면이 어디에 얼마 크기로 놓였는지 다시 재요 (전체 화면 전환·창 이동 뒤에도 맞게)
  measure() {
    const r = this.el.stage.getBoundingClientRect();
    if (r.width && W) { Input.view.left = r.left; Input.view.top = r.top; Input.view.k = r.width / W; }
  },
  aim(on) { if (this._aim !== on) { this._aim = on; this.el.stage.classList.toggle('aim', on); } },
  remain(txt) { if (this._rem !== txt) { this._rem = txt; this.el.remain.textContent = txt; } },
  boss(e) {
    const bar = this.el.bossBar;
    if (!e) { if (this._boss) { bar.classList.add('hide'); this._boss = false; } return; }
    if (!this._boss) { bar.classList.remove('hide'); this._boss = true; this.el.bossName.textContent = e.name || ''; }
    this.el.bossFill.style.width = Math.max(0, e.hp / e.maxHp * 100) + '%';
  },

  // 화면 하나만 보여 줘요 ('' 이면 모두 닫기)
  show(name) {
    this.token = (this.token || 0) + 1;
    const tok = this.token;
    for (const k of ['scrLoad', 'scrTitle', 'scrPause', 'scrOver']) {
      const e = this.el[k];
      if (k === name) {
        e.classList.add('on');
        requestAnimationFrame(() => requestAnimationFrame(() => { if (tok === this.token) e.classList.add('vis'); }));
      } else {
        e.classList.remove('vis');
        setTimeout(() => { if (tok === this.token && !e.classList.contains('vis')) e.classList.remove('on'); }, 420);
      }
    }
    this.shown = name;
  },
  showHud(on) { this.el.hud.classList.toggle('hide', !on); },

  setProgress(p, txt) { this.el.loadBar.style.width = Math.round(p * 100) + '%'; if (txt) this.el.loadTxt.textContent = txt; },

  // 체력 칸은 바뀔 때만 다시 그려요
  hud(g) {
    const p = g.player;
    if (p.hp !== this.lastHp || p.maxHp !== this.lastMax) {
      const h = this.el.hearts;
      const grew = p.hp > this.lastHp, shrunk = p.hp < this.lastHp && this.lastHp >= 0;
      h.innerHTML = '';
      for (let i = 0; i < Math.ceil(p.maxHp); i++) {
        const v = p.hp - i, d = document.createElement('div');
        d.className = 'heart' + (v >= 1 ? '' : v >= 0.5 ? ' half' : ' empty') + ((grew && v > 0 && v < 1.01 && i === Math.ceil(p.hp) - 1) || (shrunk && i === Math.ceil(p.hp)) ? ' pop' : '');
        h.appendChild(d);
      }
      this.lastHp = p.hp; this.lastMax = p.maxHp;
    }
    const town = g.mode === 'town' || (g.mode === 'pause' && g.room && g.room.type === 'town');
    document.body.classList.toggle('town', town);
    this.el.coinN.textContent = town ? Save.data.gold : g.stats.coins;
    this.el.gemN.textContent = town ? Save.data.gems : g.stats.gems;
    this.el.roomN.textContent = town ? '마을' : '방 ' + g.roomIndex;
    this.el.bestN.textContent = town ? '' : (Save.data.bestRoom ? '최고 ' + Save.data.bestRoom + '번째 방' : '');
    this.updateSkillbar(p);
    const dk = 1 - p.dashCd / p.dashMax;
    this.el.dashFill.style.width = Math.round(dk * 100) + '%';
    this.el.dash.classList.toggle('ready', dk >= 1);
  },
  resetHud() { this.lastHp = -1; this.sbJob = ''; },

  // ── 직업 표시와 스킬 칸 ──
  buildSkillbar(p) {
    const bar = this.el.skillbar; bar.innerHTML = '';
    this.slots = [];
    const keys = ['Q', 'E'];
    p.job.skills.forEach((id, i) => {
      const d = Skills.defs[id], slot = document.createElement('div');
      slot.className = 'slot';
      slot.appendChild(Icons.skill(d, 34));
      slot.insertAdjacentHTML('beforeend', '<i class="cd"></i><kbd>' + (d.hold ? 'Q 꾹' : keys[i]) + '</kbd><span class="nm">' + d.name + '</span>');
      bar.appendChild(slot); this.slots.push({ el: slot, cd: slot.querySelector('.cd'), i, hold: d.hold });
    });
    const ps = document.createElement('div'); ps.className = 'slot';
    ps.appendChild(Icons.skill({ icon: { col: '#e0507a' } }, 34));
    const pc = Icons.shop('potion'); pc.style.cssText = 'position:absolute;left:18%;top:18%;width:64%;height:64%'; ps.appendChild(pc);
    ps.insertAdjacentHTML('beforeend', '<kbd>R</kbd><span class="cnt"></span><span class="nm">회복약</span>');
    bar.appendChild(ps); this.potSlot = ps; this.potCnt = ps.querySelector('.cnt');
    const j = p.job, tag = this.el.jobTag; tag.style.setProperty('--jc', j.color); tag.querySelector('b').textContent = j.name;
    this.sbJob = j.id;
  },
  updateSkillbar(p) {
    if (this.sbJob !== p.job.id || !this.slots) this.buildSkillbar(p);
    for (const s of this.slots) {
      const cd = p.skillCd[s.i], mx = p.skillMax[s.i] || 1;
      s.cd.style.height = (s.hold ? 0 : Math.max(0, cd / mx) * 100) + '%';
      s.el.classList.toggle('ready', cd <= 0);
      s.el.classList.toggle('guarding', !!(s.hold && p.guarding));
    }
    this.potCnt.textContent = Save.data.potions;
    this.potSlot.style.opacity = Save.data.potions > 0 ? 1 : 0.4;
  },
  showSkillbar(on) { this.el.skillbar.classList.toggle('hide', !on); },
  showPanel(on) {
    const e = this.el.scrPanel;
    if (on) { e.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('vis'))); }
    else { e.classList.remove('vis'); setTimeout(() => { if (!e.classList.contains('vis')) e.classList.remove('on'); }, 420); }
  },
  // 가까운 건물·사람 위에 "E" 안내
  prompt(spot, camX) {
    const e = this.el.prompt;
    if (!spot) { e.classList.add('hide'); this._pr = null; return; }
    if (this._pr !== spot.label) { e.querySelector('span').textContent = spot.label; this._pr = spot.label; }
    e.classList.remove('hide');
    const k = Input.view.k;
    e.style.left = ((spot.x - camX) * k) + 'px'; e.style.top = ((FLOOR - 96 + VOFF) * k) + 'px';
  },
  toast(msg, col) {
    const t = this.el.toast; t.textContent = msg; t.style.color = col || '#fff'; t.classList.add('on');
    clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('on'), 2600);
  },

  hint(text) {
    const e = this.el.hint;
    if (!text) { e.classList.add('hide'); return; }
    e.classList.remove('hide', 'fade'); e.innerHTML = text;
  },
  hintFade() { this.el.hint.classList.add('fade'); },

  banner(title, sub, sec) {
    const b = this.el.banner;
    b.querySelector('h2').textContent = title; b.querySelector('p').textContent = sub || '';
    b.classList.add('on');
    clearTimeout(this.bannerT);
    this.bannerT = setTimeout(() => b.classList.remove('on'), (sec || 1.8) * 1000);
  },

  titleRecords() {
    const d = Save.data;
    this.el.recTxt.textContent = d.runs || d.seenTown ? `${Jobs.cur().name} · 최고 ${d.bestRoom}번째 방 · 도전 ${d.runs}번` : '처음이에요? 조작법을 먼저 봐 보세요.';
    this.el.btnReset.classList.toggle('hide', !(d.runs || d.seenTown || d.gold));
    this.el.btnReset.textContent = '저장 지우고 처음부터';
  },
  overStats(g, isBest) {
    const s = g.stats, sec = Math.round(g.time);
    this.el.overStats.innerHTML =
      `<span>도착한 방</span><span>${g.roomIndex}</span>` +
      `<span>코인</span><span>${s.coins}</span>` +
      `<span>보석</span><span>${s.gems}</span>` +
      `<span>쓰러뜨린 적</span><span>${s.kills}</span>` +
      `<span>마을로 가져온 골드</span><span>+${s.coins}</span>` +
      `<span>걸린 시간</span><span>${Math.floor(sec / 60)}분 ${sec % 60}초</span>`;
    this.el.newBest.classList.toggle('hide', !isBest);
  },

  // 메뉴 키보드 이동 (위/아래)
  setFocus(list, i) { list.forEach((b, k) => b.classList.toggle('focus', k === i)); this.focus = i; }
};
