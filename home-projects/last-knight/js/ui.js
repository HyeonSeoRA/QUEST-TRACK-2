'use strict';
// =============================================================
//  화면 위 글자·버튼 (HTML 로 만들어요) + 스킬 아이콘
// =============================================================

const $ = (id) => document.getElementById(id);

// ---------- 아이콘: 24×24 로 작게 그리고 크게 키워서 도트처럼 보이게 해요 ----------
const ICONS = {
  slash(g) {
    g.fillStyle = '#7fb4ff'; g.beginPath(); g.arc(10, 12, 10.5, -1.25, 1.25); g.arc(4.5, 12, 10, 0.98, -0.98, true); g.fill();
    g.fillStyle = '#eaf6ff'; g.beginPath(); g.arc(10, 12, 10.5, -1.1, 1.1); g.arc(7, 12, 10.2, 0.98, -0.98, true); g.fill();
  },
  blades(g) {
    g.translate(12, 12); g.rotate(Math.PI / 4);
    g.fillStyle = '#f4fbff'; g.fillRect(-1.5, -9, 3, 13);
    g.beginPath(); g.moveTo(-1.5, -9); g.lineTo(0, -12); g.lineTo(1.5, -9); g.fill();
    g.fillStyle = '#a9c8e8'; g.fillRect(0.5, -9, 1, 13);
    g.fillStyle = '#ffd76a'; g.fillRect(-5, 4, 10, 2);
    g.fillStyle = '#8a5a2a'; g.fillRect(-1, 6, 2, 4);
    g.fillStyle = '#ffd76a'; g.fillRect(-1.5, 10, 3, 2);
  },
  lightning(g) {
    g.fillStyle = '#8fb0ff'; g.beginPath();
    [[15, 0], [5, 13], [10.5, 13], [8, 24], [19, 9], [13.5, 9]].forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath();
    [[14, 3], [8, 12], [12, 12], [10.5, 19], [16, 10], [12.5, 10]].forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.fill();
  },
  meteor(g) {
    g.lineCap = 'round';
    g.strokeStyle = '#d8401a'; g.lineWidth = 7; g.beginPath(); g.moveTo(21, 3); g.lineTo(10, 14); g.stroke();
    g.strokeStyle = '#ff9a40'; g.lineWidth = 4; g.beginPath(); g.moveTo(19, 5); g.lineTo(10, 14); g.stroke();
    g.fillStyle = '#ffb050'; g.beginPath(); g.arc(8.5, 15.5, 6, 0, TAU); g.fill();
    g.fillStyle = '#fff3d0'; g.beginPath(); g.arc(7.5, 16.5, 3, 0, TAU); g.fill();
  },
  frost(g) {
    g.translate(12, 12); g.strokeStyle = '#bff0ff'; g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -10); g.moveTo(0, -6); g.lineTo(-3, -9); g.moveTo(0, -6); g.lineTo(3, -9); g.stroke();
      g.rotate(TAU / 6);
    }
    g.fillStyle = '#fff'; g.fillRect(-1.5, -1.5, 3, 3);
  },
  bolt(g) {
    const star = (cx, cy, R, r, col) => {
      g.fillStyle = col; g.beginPath();
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU - Math.PI / 2, q = i % 2 ? r : R; g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
      g.fill();
    };
    star(14, 10, 9, 2.6, '#9a7bff'); star(14, 10, 5, 1.6, '#ffffff');
    g.fillStyle = '#c0a0ff'; g.fillRect(6, 17, 2, 2); g.fillRect(3, 20, 2, 2); g.fillRect(9, 15, 1.5, 1.5);
  },
  sanctum(g) {
    g.translate(12, 12); g.strokeStyle = '#ffe9a0'; g.lineWidth = 1.6;
    g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.stroke();
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      for (let i = 0; i <= 3; i++) { const a = i / 3 * TAU - Math.PI / 2 + k * Math.PI / 3; g.lineTo(Math.cos(a) * 8, Math.sin(a) * 8); }
      g.stroke();
    }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 2, 0, TAU); g.fill();
  },
  might(g) {
    g.fillStyle = '#ff7a6a'; g.beginPath(); g.moveTo(12, 2); g.lineTo(21, 12); g.lineTo(15.5, 12); g.lineTo(15.5, 22); g.lineTo(8.5, 22); g.lineTo(8.5, 12); g.lineTo(3, 12); g.fill();
    g.fillStyle = '#ffd0c8'; g.fillRect(10, 8, 2, 12);
  },
  haste(g) {
    g.fillStyle = '#b8862b'; g.fillRect(5, 2, 14, 2.5); g.fillRect(5, 19.5, 14, 2.5);
    g.fillStyle = '#fff3b0'; g.beginPath(); g.moveTo(7, 4.5); g.lineTo(17, 4.5); g.lineTo(12, 12); g.fill();
    g.fillStyle = '#ffd76a'; g.beginPath(); g.moveTo(12, 12); g.lineTo(17, 19.5); g.lineTo(7, 19.5); g.fill();
  },
  area(g) {
    g.translate(12, 12); g.strokeStyle = '#b0a0ff'; g.lineWidth = 1.6;
    g.beginPath(); g.arc(0, 0, 4, 0, TAU); g.stroke();
    g.setLineDash([3, 2.5]); g.beginPath(); g.arc(0, 0, 9, 0, TAU); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#e0d8ff';
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(0, -12); g.lineTo(-2.5, -8.5); g.lineTo(2.5, -8.5); g.fill(); g.rotate(TAU / 4); }
  },
  boots(g) {
    g.fillStyle = '#8fe0b0'; g.beginPath(); g.moveTo(8, 3); g.lineTo(14, 3); g.lineTo(14, 13); g.lineTo(21, 16); g.lineTo(21, 21); g.lineTo(8, 21); g.fill();
    g.fillStyle = '#4a9a70'; g.fillRect(8, 19, 13, 2);
    g.fillStyle = '#eafff2'; g.fillRect(2, 7, 5, 1.5); g.fillRect(1, 11, 6, 1.5); g.fillRect(3, 15, 4, 1.5);
  },
  heart(g) {
    g.fillStyle = '#ff5a7a'; g.beginPath(); g.moveTo(12, 21); g.bezierCurveTo(0, 12, 3, 3, 8, 3); g.bezierCurveTo(10.5, 3, 12, 5, 12, 7);
    g.bezierCurveTo(12, 5, 13.5, 3, 16, 3); g.bezierCurveTo(21, 3, 24, 12, 12, 21); g.fill();
    g.fillStyle = '#ffd0d8'; g.fillRect(6.5, 6, 3, 3);
  },
  magnet(g) {
    g.strokeStyle = '#e8414f'; g.lineWidth = 5; g.beginPath(); g.moveTo(5.5, 4); g.lineTo(5.5, 13); g.arc(12, 13, 6.5, Math.PI, 0, true); g.lineTo(18.5, 4); g.stroke();
    g.fillStyle = '#f0f0f5'; g.fillRect(3, 2, 5, 4); g.fillRect(16, 2, 5, 4);
  },
  regen(g) {
    g.strokeStyle = '#7dff9a'; g.lineWidth = 2.4; g.beginPath(); g.arc(12, 12, 8.5, 0, TAU); g.stroke();
    g.fillStyle = '#eafff0'; g.fillRect(10.5, 7, 3, 10); g.fillRect(7, 10.5, 10, 3);
  },
  armor(g) {
    g.fillStyle = '#b8c4d8'; g.beginPath(); g.moveTo(12, 2); g.lineTo(21, 5); g.lineTo(20, 14); g.lineTo(12, 22); g.lineTo(4, 14); g.lineTo(3, 5); g.fill();
    g.fillStyle = '#7f8ca8'; g.beginPath(); g.moveTo(12, 2); g.lineTo(21, 5); g.lineTo(20, 14); g.lineTo(12, 22); g.fill();
    g.fillStyle = '#ffd76a'; g.fillRect(11, 8, 2, 8); g.fillRect(8, 10.5, 8, 2);
  },
  _heal(g) { ICONS.heart(g); },
};

function makeIcon(id) {
  const c = makeCanvas(24, 24);
  c.className = 'icon';
  ICONS[id](c.getContext('2d'));
  return c;
}

const fmtTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

const UI = {
  cache: {},

  init() {
    document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { Sfx.resume(); Sfx.select(); this.show(b.dataset.go); }));
    $('btn-start').addEventListener('click', () => { Sfx.resume(); Sfx.select(); Game.start(false); });
    $('btn-resume').addEventListener('click', () => Game.togglePause());
    $('btn-quit').addEventListener('click', () => Game.toTitle());
    $('btn-again').addEventListener('click', () => { Sfx.select(); Game.start(false); });
    $('btn-title').addEventListener('click', () => Game.toTitle());
    $('btn-mute').addEventListener('click', () => this.setMute(Sfx.toggleMute()));
    this.fit();
    window.addEventListener('resize', () => this.fit());
  },

  // 창 크기에 맞게 화면 전체를 키우거나 줄여요.
  fit() {
    const s = Math.min(window.innerWidth / W, window.innerHeight / H);
    $('wrap').style.transform = `translate(-50%, -50%) scale(${s})`;
  },

  setMute(m) { $('btn-mute').textContent = m ? '🔇' : '🔊'; },

  // 화면 바꾸기: title, help, credits, pause, levelup, result, 또는 '' (게임 화면만)
  show(name) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('hidden', s.id !== 'screen-' + name));
    if (name === 'title') this.showBest();
  },

  set(id, text) {
    if (this.cache[id] === text) return;
    this.cache[id] = text; $(id).textContent = text;
  },
  setW(id, pct) {
    const v = Math.round(pct * 10) / 10;
    if (this.cache[id + 'w'] === v) return;
    this.cache[id + 'w'] = v; $(id).style.width = v + '%';
  },

  hud() {
    const p = Game.player;
    this.setW('hp-fill', clamp(p.hp / p.stats.maxHp, 0, 1) * 100);
    this.set('hp-text', `${Math.ceil(p.hp)} / ${p.stats.maxHp}`);
    this.setW('xp-fill', clamp(Game.xp / Game.xpNeed, 0, 1) * 100);
    this.set('lv-text', 'Lv. ' + Game.level);
    this.set('timer', fmtTime(Game.time));
    this.set('kills', String(Game.run.kills));
    this.setW('roll-fill', clamp(1 - p.rollCd / 2.2, 0, 1) * 100);
    const left = FINAL_TIME - Game.time;
    this.set('goal', left > 0 ? `날개 악마 강림까지 ${fmtTime(left)}` : '날개 악마를 쓰러뜨려라!');
    const b = Game.boss;
    const on = !!(b && !b.dead);
    if (this.cache.bossOn !== on) { this.cache.bossOn = on; $('boss-box').classList.toggle('hidden', !on); }
    if (on) { this.set('boss-name', b.def.name); this.setW('boss-fill', clamp(b.hp / b.maxHp, 0, 1) * 100); }
  },

  // 가진 스킬·패시브 아이콘 줄
  slots() {
    const box = $('slots');
    box.innerHTML = '';
    for (const id in UPGRADES) {
      const lv = Game.levels[id];
      if (!lv) continue;
      const d = document.createElement('div');
      d.className = 'slot ' + UPGRADES[id].kind + (lv >= UPGRADES[id].max ? ' maxed' : '');
      d.appendChild(makeIcon(id));
      const n = document.createElement('b'); n.textContent = lv >= UPGRADES[id].max ? 'MAX' : lv;
      d.appendChild(n);
      box.appendChild(d);
    }
  },

  banner(title, sub) {
    if (Game.attract) return;
    const b = $('banner');
    $('banner-title').textContent = title; $('banner-sub').textContent = sub || '';
    b.classList.remove('hidden', 'play');
    void b.offsetWidth;          // 애니메이션을 처음부터 다시 틀기
    b.classList.add('play');
  },

  // 레벨 업: 카드 3장
  levelUp(choices) {
    const box = $('cards');
    box.innerHTML = '';
    $('lvup-title').textContent = `레벨 ${Game.level}!`;
    choices.forEach((id, i) => {
      const heal = id === '_heal';
      const u = heal ? { name: '회복 물약', col: '#ff5a7a', kind: 'passive', max: 1 } : UPGRADES[id];
      const cur = heal ? 0 : (Game.levels[id] || 0);
      const card = document.createElement('button');
      card.className = 'card ' + u.kind;
      card.style.setProperty('--c', u.col);
      const tag = heal ? '회복' : cur === 0 ? '새로 얻기' : cur + 1 >= u.max ? '최종 강화' : `Lv ${cur} → ${cur + 1}`;
      card.innerHTML = `<span class="key">${i + 1}</span><div class="icon-wrap"></div>
        <div class="kind">${u.kind === 'weapon' ? '스킬' : '패시브'}</div>
        <h3>${u.name}</h3><div class="tag ${cur === 0 && !heal ? 'new' : ''}">${tag}</div>
        <p>${heal ? '체력을 40 회복한다' : upgradeDesc(id, cur + 1)}</p>
        <div class="pips">${heal ? '' : Array.from({ length: u.max }, (_, k) => `<i class="${k < cur ? 'on' : k === cur ? 'next' : ''}"></i>`).join('')}</div>`;
      card.querySelector('.icon-wrap').appendChild(makeIcon(id));
      card.addEventListener('click', () => Game.choose(id));
      box.appendChild(card);
    });
    this.show('levelup');
  },

  result(win) {
    const r = Game.run, score = Game.score(win);
    const best = Save.data.best || 0;
    const isBest = score > best;
    if (isBest) Save.data.best = score;
    if (win) { Save.data.wins = (Save.data.wins || 0) + 1; if (!Save.data.bestTime || Game.time < Save.data.bestTime) Save.data.bestTime = Game.time; }
    Save.write();
    $('result-title').textContent = win ? '승리!' : '쓰러졌다…';
    $('result-title').className = win ? 'win' : 'lose';
    $('result-text').textContent = win ? '날개 악마를 쓰러뜨리고 아침을 맞이했다.' : `${fmtTime(Game.time)} 동안 버텼다. 날개 악마는 8:00 에 나타난다.`;
    $('result-stats').innerHTML = `
      <div><span>버틴 시간</span><b>${fmtTime(Game.time)}</b></div>
      <div><span>레벨</span><b>${Game.level}</b></div>
      <div><span>쓰러뜨린 수</span><b>${r.kills}</b></div>
      <div class="score"><span>점수${isBest ? ' <em>새 기록!</em>' : ''}</span><b>${score}</b></div>`;
    // 스킬별 피해량 막대
    const box = $('result-dmg');
    box.innerHTML = '';
    const rows = Object.keys(r.dmg).sort((a, b) => r.dmg[b] - r.dmg[a]);
    const max = rows.length ? r.dmg[rows[0]] : 1;
    for (const id of rows) {
      const row = document.createElement('div');
      row.className = 'dmg-row';
      row.appendChild(makeIcon(id));
      row.insertAdjacentHTML('beforeend', `<span class="nm">${UPGRADES[id].name}</span>
        <div class="bar"><i style="width:${r.dmg[id] / max * 100}%;background:${UPGRADES[id].col}"></i></div><b>${r.dmg[id].toLocaleString()}</b>`);
      box.appendChild(row);
    }
    this.show('result');
  },

  showBest() {
    const d = Save.data;
    $('best').textContent = d.best ? `최고 점수 ${d.best}` + (d.wins ? ` · 승리 ${d.wins}번 · 가장 빠른 승리 ${fmtTime(d.bestTime)}` : '') : '';
  },
};

// ---------- 기록 저장 (브라우저에만 저장돼요) ----------
const Save = {
  data: {},
  load() { try { this.data = JSON.parse(localStorage.getItem('last-knight') || '{}'); } catch (e) { this.data = {}; } },
  write() { try { localStorage.setItem('last-knight', JSON.stringify(this.data)); } catch (e) { /* 저장을 못 해도 게임은 계속돼요 */ } },
};
