'use strict';
// =============================================================
//  저장, 축복(강화), 메뉴 화면과 HUD (HTML 부분을 다뤄요)
//  메뉴는 화살표 키로 고르고 Enter 로 눌러요.
// =============================================================

// 화면·소리 설정 (이 브라우저에 저장)
const Settings = {
  KEY: 'oathbound-settings',
  data: { volume: 0.5, shake: 1, flash: true, fx: 0.7, gfx: true },    // fx: 이펙트 양 (파티클 등)
  load() {
    try {
      const s = JSON.parse(localStorage.getItem(this.KEY)) || {};
      if (typeof s.volume === 'number') this.data.volume = Math.min(1, Math.max(0, s.volume));
      if ([0, 0.5, 1].includes(s.shake)) this.data.shake = s.shake;
      if (typeof s.flash === 'boolean') this.data.flash = s.flash;
      if ([0.4, 0.7, 1].includes(s.fx)) this.data.fx = s.fx;
      if (typeof s.gfx === 'boolean') this.data.gfx = s.gfx;
    } catch (e) { /* 기본값 */ }
    this.apply();
  },
  write() { try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) { /* 무시 */ } },
  apply() { Sfx.setVolume(this.data.volume * 0.9); },
};

const KEY_NAMES = [['left', '왼쪽 이동'], ['right', '오른쪽 이동'], ['jump', '점프'], ['attack', '근거리 공격'],
  ['ranged', '원거리 참격'], ['parry', '패링'], ['dash', '대시'], ['heal', '포션']];

const BLESSINGS = [
  { id: 'blade', name: '강철 칼날', desc: '공격 피해 +20%' },
  { id: 'vigor', name: '수호의 맹세', desc: '최대 체력 +25' },
  { id: 'eye', name: '예리한 눈', desc: '패링 판정 시간 +0.05초' },
  { id: 'flask', name: '성수 주머니', desc: '포션 +1개' },
  { id: 'riposte', name: '반격의 서약', desc: '반격 피해 +40%' },
  { id: 'wind', name: '바람의 발', desc: '대시 대기 시간 -35%' },
  { id: 'leech', name: '피의 패링', desc: '패링할 때마다 체력 +4' },
  { id: 'breaker', name: '체간 파괴자', desc: '체간 피해 +35%' },
  { id: 'stone', name: '돌 피부', desc: '받는 피해 -15%' },
];

// ---------- 게임 모드 ----------
//  normal : 보스를 골라서 하나씩 (기본)
//  iron   : 철인 — 1번 보스부터 한 번에 쭉. 체력과 포션이 다음 보스에게 그대로 이어지고, 쓰러지면 처음부터
//  hell   : 지옥 — 보스가 빠르고 패턴이 늘어나고, 패링 판정이 짧고 빗나가면 더 오래 굳어요
const MODES = ['normal', 'iron', 'hell'];
const DIFFS = {
  normal: { hp: 1, posture: 1, speed: 1, warn: 1, shot: 1, extra: 0 },
  iron:   { hp: 1, posture: 1, speed: 1, warn: 1, shot: 1, extra: 0 },
  // speed: 보스 행동 속도(예고 시간도 같이 짧아져요), warn: 땅·하늘 공격 예고 시간, shot: 직선 탄 속도, extra: 탄·타격 횟수 추가
  hell:   { hp: 1.2, posture: 1.2, speed: 1.12, warn: 0.8, shot: 1.18, extra: 1 },
};

function computeMods(perks, mode = 'normal') {
  const m = { atkMul: 1, maxHp: 100, parryWin: 0.18, perfectWin: 0.07, parryRecover: 0.24, potions: 3, riposteMul: 1, dashCdMul: 1, parryHeal: 0, postureMul: 1, dmgTakenMul: 1 };
  if (mode.includes('hell')) {
    m.parryWin = 0.11;        // 패링이 1.6배 빡빡해요
    m.perfectWin = 0.04;
    m.parryRecover = 0.38;    // 헛패링하면 오래 굳어요
    m.dmgTakenMul = 1.25;
    m.postureMul = 0.85;
  }
  for (const p of perks) {
    if (p === 'blade') m.atkMul += 0.2;
    if (p === 'vigor') m.maxHp += 25;
    if (p === 'eye') m.parryWin += 0.05;
    if (p === 'flask') m.potions += 1;
    if (p === 'riposte') m.riposteMul += 0.4;
    if (p === 'wind') m.dashCdMul *= 0.65;
    if (p === 'leech') m.parryHeal += 4;
    if (p === 'breaker') m.postureMul += 0.35;
    if (p === 'stone') m.dmgTakenMul *= 0.85;
  }
  return m;
}

// 진행 기록은 이 브라우저에만 저장돼요
const Save = {
  KEY: 'oathbound-save-v1',
  data: null,
  // cleared / best 는 일반 모드, hell 은 지옥 모드, iron 은 철인 모드 기록이에요 (축복은 모든 모드에서 같이 써요)
  fresh() {
    return {
      cleared: [false, false, false, false, false], perks: [], best: [null, null, null, null, null],
      hell: { cleared: [false, false, false, false, false], best: [null, null, null, null, null] },
      iron: { reach: 0, clears: 0, best: null },     // reach: 한 번에 가장 멀리 간 보스 수
      ironHell: { reach: 0, clears: 0, best: null }, // 철인 + 지옥을 함께 켠 여정 기록
    };
  },
  load() {
    try {
      const d = Object.assign(this.fresh(), JSON.parse(localStorage.getItem(this.KEY)) || {});
      // 예전 저장 파일에는 hell / iron 이 없어서, 빈 칸은 기본값으로 채워요
      d.hell = Object.assign(this.fresh().hell, d.hell);
      d.iron = Object.assign(this.fresh().iron, d.iron);
      d.ironHell = Object.assign(this.fresh().ironHell, d.ironHell);
      this.data = d;
    } catch (e) { this.data = this.fresh(); }
  },
  write() { try { localStorage.setItem(this.KEY, JSON.stringify(this.data)); } catch (e) { /* 저장 못 해도 게임은 계속 */ } },
  reset() { this.data = this.fresh(); this.write(); },
  // 모드별 처치·기록 칸 (일반은 맨 위, 지옥은 hell 안에)
  track(mode) { return mode === 'hell' ? this.data.hell : this.data; },
  unlocked(i, mode = 'normal') { return i === 0 || this.track(mode).cleared[i - 1]; },
};

const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

const UI = {
  current: null,
  $(id) { return document.getElementById(id); },

  // 화면 바꾸기 (name 이 없으면 메뉴를 모두 닫고 전투 화면)
  show(name) {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    this.current = name;
    this.$('embers').classList.toggle('hidden', !name || name === 'pause');
    if (!name) { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); return; }
    if (name === 'pause') {
      // 철인 모드는 한 판에 이어지는 여정이라, 다시 도전하면 처음부터예요
      const iron = Game.isIron;
      this.$('btn-retry').textContent = T(iron ? '처음부터 다시' : '다시 도전');
      this.$('btn-quit').textContent = T(iron ? '모드 고르기로' : '보스 고르기로');
    }
    this.$('screen-' + name).classList.remove('hidden');
    this.focusFirst();
  },

  navItems() {
    if (!this.current) return [];
    const scr = this.$('screen-' + this.current);
    return [...scr.querySelectorAll('.nav, .blessing')].filter(b => !b.disabled && b.offsetParent !== null);
  },
  focusFirst() {
    const items = this.navItems();
    if (!items.length) return;
    let el = items[0];
    if (this.current === 'select') {
      // 아직 안 깬 보스 중 가장 앞에 있는 카드
      const cards = items.filter(b => b.classList.contains('boss-card'));
      el = cards.find(c => !c.classList.contains('cleared')) || cards[cards.length - 1] || el;
    }
    if (this.current === 'result') {
      el = items.find(b => b.classList.contains('blessing')) || items.find(b => b.id === 'btn-next') || el;
    }
    el.focus();
  },

  // 화살표로 메뉴 고르기
  initNav() {
    window.addEventListener('keydown', e => {
      if (!this.current || this.current === 'loading') return;
      const keys = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1, KeyW: -1, KeyA: -1, KeyS: 1, KeyD: 1 };
      if (!(e.code in keys)) return;
      const items = this.navItems();
      if (!items.length) return;
      let i = items.indexOf(document.activeElement);
      i = i < 0 ? 0 : (i + keys[e.code] + items.length) % items.length;
      items[i].focus();
      Sfx.click();
    });
    // 마우스를 올려도 그 항목이 골라져요
    document.addEventListener('mouseover', e => {
      const b = e.target.closest && e.target.closest('.nav, .blessing');
      if (b && !b.disabled && b !== document.activeElement) b.focus();
    });
  },

  // 메뉴 화면에서 피어오르는 불씨
  initEmbers() {
    const box = this.$('embers');
    for (let i = 0; i < 40; i++) {
      const e = document.createElement('i');
      e.style.left = (Math.random() * 100) + '%';
      e.style.animationDuration = (6 + Math.random() * 8) + 's';
      e.style.animationDelay = (-Math.random() * 14) + 's';
      e.style.setProperty('--dx', `calc(${Math.round((Math.random() - 0.5) * 120)} * var(--u))`);
      if (Math.random() < 0.3) { e.style.background = '#ffe2a0'; e.style.width = e.style.height = 'calc(1 * var(--u))'; }
      box.appendChild(e);
    }
  },

  // 언어가 바뀌었을 때 지금 열린 화면의 글자 다시 쓰기
  relabel() {
    if (this.current === 'select' && this._onPick) this.buildSelect(this._onPick);
    if (this.current === 'mode') this.buildMode();
    if (this.current === 'settings') this.buildSettings();
  },

  hud(on) { this.$('hud').classList.toggle('hidden', !on); },

  // ---------- 설정·조작 ----------
  // focus: 다시 그린 뒤 선택을 돌려줄 항목 (CSS 선택자)
  buildSettings(focus) {
    const S = Settings.data;
    const kl = this.$('key-list'), ol = this.$('opt-list');
    kl.innerHTML = ''; ol.innerHTML = '';
    const row = (list, name, val, attrs) => {
      const b = document.createElement('button');
      b.className = 'nav setrow';
      for (const k in attrs) b.dataset[k] = attrs[k];
      b.innerHTML = `<span>${name}</span><b>${val}</b>`;
      list.appendChild(b);
      return b;
    };
    for (const [a, name] of KEY_NAMES) {
      row(kl, T(name), Input.label(a), { action: a }).addEventListener('click', e => this.captureKey(a, e.currentTarget));
    }
    const opt = (id, name, val, fn) => row(ol, T(name), val, { opt: id }).addEventListener('click', () => {
      Sfx.init(); fn(); Settings.write(); Settings.apply(); Sfx.click();
      this.buildSettings(`[data-opt="${id}"]`);
    });
    opt('volume', '음량', Math.round(S.volume * 100) + '%', () => { S.volume = Math.round(S.volume * 10 + 1) % 11 / 10; });
    opt('shake', '화면 흔들림', T(S.shake === 0 ? '끔' : S.shake === 0.5 ? '약' : '보통'), () => { S.shake = S.shake === 1 ? 0 : S.shake === 0 ? 0.5 : 1; });
    opt('fx', '이펙트 양', T(S.fx === 1 ? '많음' : S.fx === 0.7 ? '보통' : '적음'), () => { S.fx = S.fx === 0.4 ? 0.7 : S.fx === 0.7 ? 1 : 0.4; });
    opt('gfx', '고급 그래픽', T(S.gfx ? '켬' : '끔'), () => { S.gfx = !S.gfx; });
    opt('flash', '번쩍임 효과', T(S.flash ? '켬' : '끔'), () => { S.flash = !S.flash; });
    if (focus) { const el = this.$('screen-settings').querySelector(focus); if (el) el.focus(); }
  },
  // 키를 하나 눌러(또는 마우스 버튼을 눌러) 조작을 바꿔요
  captureKey(action, btn) {
    btn.querySelector('b').textContent = T('키를 누르세요…');
    this.$('key-msg').textContent = T('Esc 로 취소');
    Input.capture(code => {
      let msg = '';
      if (code) {
        const r = Input.set(action, code);
        if (!r.ok) msg = T('이 키는 쓸 수 없어요 (Esc, P, M, Enter)');
        else if (r.swapped) msg = T('「{a}」 조작과 키를 서로 바꿨어요', { a: T(KEY_NAMES.find(k => k[0] === r.swapped)[1]) });
      }
      this.buildSettings(`[data-action="${action}"]`);
      this.$('key-msg').textContent = msg;
    });
  },

  // ---------- 모드 고르기 ----------
  // 카드 아래에 모드별 기록을 적어 줘요
  // 철인·지옥 카드는 껐다 켤 수 있고, 둘 다 켜면 함께 적용돼요 (아무것도 안 켜면 일반 모드)
  buildMode() {
    const d = Save.data;
    const ironRec = r => (r.clears
      ? T('완주 {n}번', { n: r.clears }) + (r.best ? ' · ' + fmtTime(r.best) : '')
      : T('최고 {n}/5 연속 처치', { n: r.reach }));
    const o = Game.opts;
    this.$('mode-rec-hell').textContent = T('처치 {n}/5', { n: d.hell.cleared.filter(Boolean).length });
    this.$('mode-rec-iron').textContent = ironRec(d.iron);
    this.$('mode-combo-rec').textContent = o.iron && o.hell ? T('철인 + 지옥 기록') + ' · ' + ironRec(d.ironHell) : '';
    document.querySelectorAll('.mode-card').forEach(c => {
      const on = !!o[c.dataset.mode];
      c.classList.toggle('on', on);
      c.setAttribute('aria-pressed', on);
    });
    this.$('btn-mode-start').textContent = T(o.iron && o.hell ? '철인 + 지옥으로 출발' : o.hell ? '지옥으로 출발' : o.iron ? '철인으로 출발' : '일반으로 출발');
  },
  // 고른 모드 알림표 (전투 화면 위쪽)
  modeBadge(mode) {
    const el = this.$('mode-badge');
    const iron = mode.includes('iron'), hell = mode.includes('hell');
    el.className = hell ? 'hell' : iron ? 'iron' : 'hidden';
    el.textContent = hell && iron ? T('지옥 · 철인 모드') : hell ? T('지옥 모드') : iron ? T('철인 모드') : '';
  },

  // ---------- 보스 고르기 ----------
  buildSelect(onPick) {
    this._onPick = onPick;
    const mode = Game.mode;
    const track = Save.track(mode);
    this.$('screen-select').classList.toggle('hell', mode === 'hell');
    this.$('sel-title').textContent = T(mode === 'hell' ? '지옥 — 도전할 괴물' : '도전할 괴물');
    const list = this.$('boss-list');
    list.innerHTML = '';
    this.cards = [];
    BOSS_LIST.forEach((b, i) => {
      const open = Save.unlocked(i, mode);
      const done = track.cleared[i];
      const card = document.createElement('button');
      card.className = 'boss-card nav' + (open ? '' : ' locked') + (done ? ' cleared' : '');
      card.innerHTML = `<div class="arch"></div><div class="num">${ROMAN[i]}</div>` +
        `<div class="nm">${open ? T(b.name) : '???'}</div>` +
        `<div class="st">${done ? T('✦ 처치') + (track.best[i] ? ' · ' + fmtTime(track.best[i]) : '') : open ? T('도전 가능') : T('잠김')}</div>`;
      const cv = document.createElement('canvas');
      cv.width = 192; cv.height = 160;
      card.insertBefore(cv, card.children[1]);
      card.addEventListener('focus', () => this.showDetail(i));
      card.addEventListener('click', () => {
        Sfx.init();
        if (!open) { Sfx.whiff(); return; }
        Sfx.click(); onPick(i);
      });
      list.appendChild(card);
      this.cards.push({ cv, b, open });
    });
    const perks = Save.data.perks;
    this.$('perk-list').innerHTML = perks.length
      ? T('받은 축복') + ' ' + perks.map(id => `<span class="chip">${T(BLESSINGS.find(x => x.id === id).name)}</span>`).join('')
      : '';
    this.animateCards();
  },

  showDetail(i) {
    const b = BOSS_LIST[i];
    const open = Save.unlocked(i, Game.mode);
    const best = Save.track(Game.mode).best[i];
    const el = this.$('boss-detail');
    if (!open) {
      el.innerHTML = `<div class="dn">??? <small>${T(b.sub)}</small></div><div class="go">${T('잠김')}</div>`;
      return;
    }
    el.innerHTML =
      `<div class="dn">${T(b.name)}<small>${T(b.sub)} · ${T(STAGES[b.stage].name)}</small></div>` +
      `<div class="go">${T('Enter 로 도전')}${best ? '<br>' + T('최고 기록 {t}', { t: fmtTime(best) }) : ''}</div>`;
  },

  // 카드 안의 보스가 움직여요
  animateCards() {
    if (this._anim) return;
    const loop = now => {
      if (this.current !== 'select') { this._anim = null; return; }
      for (const c of this.cards) {
        const g = c.cv.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, c.cv.width, c.cv.height);
        g.imageSmoothingEnabled = false;
        const [sp, an, sc] = c.b.preview;
        const d = SPRITES[sp].anims[an];
        const f = Math.floor((now / 1000) * d.fps) % d.frames;
        g.scale(2, 2);
        // 발밑 빛
        const gr = g.createRadialGradient(48, 76, 0, 48, 76, 40);
        gr.addColorStop(0, 'rgba(232,196,106,0.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.fillRect(0, 40, 96, 40);
        drawSprite(g, sp, an, c.open ? f : 0, 48, 77, sc, -1);
      }
      this._anim = requestAnimationFrame(loop);
    };
    this._anim = requestAnimationFrame(loop);
  },

  // ---------- HUD ----------
  last: {},
  setW(el, frac, key) {
    const v = Math.round(clamp(frac, 0, 1) * 1000) / 10;
    if (this.last[key] === v) return;
    this.last[key] = v;
    el.style.width = v + '%';
  },
  initHud(boss, player) {
    this.last = {};
    this.$('boss-name').textContent = T(boss.name);
    this.$('boss-box').querySelector('.boss-bar').classList.remove('phase2');
    const pots = this.$('potions');
    pots.innerHTML = '';
    for (let i = 0; i < player.maxPotions; i++) {
      const d = document.createElement('div');
      d.className = 'potion';
      pots.appendChild(d);
    }
    this.$('player-box').style.width = `calc(${Math.round(180 * player.maxHp / 100)} * var(--u))`;
    this.segs = [...this.$('energy').children];
    this.modeBadge(Game.mode);
    this.keyHint();
  },

  // 전투가 시작되면 지금 설정된 키를 잠깐 알려 줘요
  keyHint() {
    const L = a => Input.label(a);
    const el = this.$('key-hint');
    el.textContent = [`${L('left')} ${L('right')} ${T('이동')}`, `${L('jump')} ${T('점프')}`, `${L('attack')} ${T('공격')}`, `${L('ranged')} ${T('참격')}`,
      `${L('parry')} ${T('패링')}`, `${L('dash')} ${T('대시')}`, `${L('heal')} ${T('포션')}`].join('  ·  ');
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    el.classList.remove('hidden');
  },
  updateHud(p, b) {
    this.setW(this.$('p-hp'), p.hp / p.maxHp, 'php');
    this.setW(this.$('p-hp-lag'), p.hp / p.maxHp, 'phl');
    this.setW(this.$('b-hp'), b.hp / b.maxHp, 'bhp');
    this.setW(this.$('b-hp-lag'), b.hp / b.maxHp, 'bhl');
    this.setW(this.$('b-posture'), b.posture / b.maxPosture, 'bpo');
    this.segs.forEach((s, i) => {
      const fill = clamp(p.energy - i, 0, 1);
      this.setW(s.firstChild, fill, 'en' + i);
      const full = fill >= 1;
      if (this.last['enf' + i] !== full) { this.last['enf' + i] = full; s.classList.toggle('full', full); }
    });
    if (this.last.pots !== p.potions) {
      this.last.pots = p.potions;
      [...this.$('potions').children].forEach((d, i) => d.classList.toggle('used', i >= p.potions));
    }
    if (this.last.streak !== p.streak) {
      const el = this.$('combo');
      this.last.streak = p.streak;
      el.classList.toggle('hidden', p.streak < 2);
      if (p.streak >= 2) {
        el.textContent = T('연속 패링 ×{n}', { n: p.streak });
        el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
      }
    }
    const rip = p.riposte > 0 && p.state !== 'dead';
    if (this.last.rip !== rip) { this.last.rip = rip; this.$('riposte').classList.toggle('hidden', !rip); }
    const ph2 = b.phase === 2;
    if (this.last.ph2 !== ph2) { this.last.ph2 = ph2; this.$('boss-box').querySelector('.boss-bar').classList.toggle('phase2', ph2); }
    const full = b.stunT > 0;
    if (this.last.full !== full) { this.last.full = full; this.$('boss-box').querySelector('.posture-bar').classList.toggle('full', full); }
  },

  banner(title, sub) {
    const el = this.$('banner');
    this.$('banner-title').textContent = title;
    this.$('banner-sub').textContent = sub;
    el.classList.remove('hidden');
    for (const n of [el, el.querySelector('.banner-line')]) { n.style.animation = 'none'; void n.offsetWidth; n.style.animation = ''; }
    clearTimeout(this._bt);
    this._bt = setTimeout(() => el.classList.add('hidden'), 2900);
  },

  // ---------- 결과 ----------
  result(win, info, handlers) {
    const t = this.$('result-title');
    const mode = info.mode || 'normal';
    const iron = mode.includes('iron'), hell = mode.includes('hell');
    const clearTitle = iron && hell ? '지옥의 철인' : hell ? '지옥을 넘어섰다' : iron ? '철인의 서약' : '서약을 지켰다';
    t.textContent = T(win ? (info.allClear ? clearTitle : '승리') : '쓰러졌다');
    t.className = win ? 'win' : 'lose';
    // 설명 줄이기: 졌을 때 힌트는 주지 않아요
    const clearText = iron && hell ? '지옥의 괴물 다섯을 쉬지 않고 모두 쓰러뜨렸어요.'
      : hell ? '지옥의 괴물 다섯이 모두 잠들었어요.'
      : iron ? '한 번도 쉬지 않고 다섯 괴물을 모두 쓰러뜨렸어요.'
      : '다섯 괴물이 모두 잠들었어요. 기사의 서약이 이루어졌습니다.';
    this.$('result-text').textContent = win
      ? (info.allClear ? T(clearText) : T('{name}을(를) 쓰러뜨렸어요.', { name: T(info.name) }))
      : (iron
        ? T('{name}에게 쓰러졌다. 철인의 여정이 끝났어요.', { name: T(info.name) })
        : T('{name}에게 쓰러졌다.', { name: T(info.name) }));
    this.$('result-stats').innerHTML =
      T('걸린 시간 {time} · 패링 {p}번 · 받은 피해 {d} · 포션 {q}개', { time: fmtTime(info.time), p: info.parries, d: info.taken, q: info.potions }) +
      (info.streak >= 2 ? '<br>' + T('최고 연속 패링 {n}', { n: info.streak }) : '') +
      (win ? '' : '<br>' + T('보스 남은 체력 {n}%', { n: Math.ceil(info.bossLeft * 100) })) +
      // 철인: 다음 보스에게 이어지는 상태를 보여줘요
      (iron && win && info.carry && !info.allClear
        ? '<br><span class="gold">' + T('체력 {hp}/{max} · 포션 {n}개를 그대로 안고 다음 보스로 가요', { hp: info.carry.hp, max: info.carry.maxHp, n: info.carry.potions }) + '</span>'
        : '');

    const bl = this.$('blessings');
    bl.innerHTML = '';
    this.clearResultExtras();
    const lockButtons = on => ['btn-again', 'btn-next', 'btn-select'].forEach(id => { this.$(id).disabled = on; });
    this.$('btn-next').classList.toggle('hidden', !(win && info.hasNext));
    this.$('btn-again').textContent = T(iron ? '처음부터 다시' : '다시 도전');
    this.$('btn-select').textContent = T(iron ? '모드 고르기' : '보스 고르기');
    // 철인: 쓰러지면 이어서 도전할 수 없어요 (처음부터만)
    lockButtons(false);

    if (win && info.choices && info.choices.length) {
      lockButtons(true);
      const head = document.createElement('p');
      head.className = 'blessing-head';
      head.textContent = T('✦ 축복을 하나 고르세요 ✦');
      bl.before(head);
      this._head = head;
      info.choices.forEach(c => {
        const b = document.createElement('button');
        b.className = 'blessing';
        b.innerHTML = `<b>${T(c.name)}</b><span>${T(c.desc)}</span>`;
        b.addEventListener('click', () => {
          handlers.bless(c.id);
          bl.innerHTML = `<p class="gold">${T('「{name}」 축복을 받았어요.', { name: T(c.name) })}</p>`;
          head.remove();
          lockButtons(false);
          Sfx.heal();
          this.focusFirst();
        });
        bl.appendChild(b);
      });
    }
    this.show('result');
  },
  clearResultExtras() { if (this._head) { this._head.remove(); this._head = null; } },
};

function fmtTime(s) {
  const m = Math.floor(s / 60), r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
}
