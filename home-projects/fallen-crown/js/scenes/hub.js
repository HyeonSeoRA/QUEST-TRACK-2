'use strict';
// 등불 제단 — 보스 고르기, 무기, 유물, 성장(레벨 업), 시련, 수련장
const STAT_INFO = [
  { k: 'vit', name: '체력', desc: '최대 체력이 늘어나요.' },
  { k: 'end', name: '지구력', desc: '기력(초록 막대)이 늘어나요. 더 많이 구르고 휘둘러요.' },
  { k: 'str', name: '힘', desc: '무거운 무기(대검, 망치)의 공격력이 크게 올라요.' },
  { k: 'dex', name: '기량', desc: '가벼운 무기(단검, 발톱, 지팡이)의 공격력이 크게 올라요.' },
];
function levelCost(lv) { return Math.round(420 + 85 * Math.pow(lv, 1.32)); }
function weaponAR(w, st) { return Math.round(w.atk * (1 + (st.str - 10) * 0.035 * w.sS + (st.dex - 10) * 0.035 * w.sD)); }
function weaponOwned(id) { return Save.d.weapons.includes(id); }

const STORY = [
  '왕관이 무너진 밤, 왕국의 불은 모두 꺼졌다.',
  '깨진 왕관의 네 조각은 네 괴물의 몸속에 숨어들었다.',
  '마지막 불씨를 품은 기사여. 조각을 되찾아 왕좌로 가라.',
  '쓰러져도 괜찮다. 등불 제단에서 다시 일어나면 된다.',
];

const Hub = {
  tabs: ['도전', '직업', '무기', '유물', '성장', '시련', '수련'],
  enter(o) {
    this.t = 0; this.tab = 0; this.msg = null; this.msgT = 0;
    const firstOpen = BOSSES.findIndex(b => bossUnlocked(b) && !Save.d.beaten[b.id]);
    this.sel = [Math.max(0, firstOpen), Math.max(0, CLASS_ORDER.indexOf(curClass())), Math.max(0, WEAPON_ORDER.indexOf(Save.d.weapon)), 0, 0, 0, 0];
    this.bg = this.bg || Arenas.paintHub();
    this.story = o.fresh ? 0 : -1;
    const qt = Number(new URLSearchParams(location.search).get('tab'));
    if (qt >= 0 && qt < this.tabs.length) this.tab = qt;
    R.cam.x = 0; R.cam.y = 0;
    FX.clear();
    Music.play('hub');
    this.rects = []; this.tabRects = [];
  },
  say(s) { this.msg = s; this.msgT = 120; },
  count() { return [BOSSES.length, CLASS_ORDER.length, WEAPON_ORDER.length, RELIC_ORDER.length, STAT_INFO.length, TRIALS.length + 1, 1][this.tab]; },
  update() {
    this.t++;
    Input.menuMode = true;
    if (this.msgT > 0) this.msgT--;
    if (Math.random() < 0.4) FX.add({ x: 130 + U.rand(-6, 6), y: 172 + CFG.H - 270, vx: U.rand(-0.2, 0.2), vy: -U.rand(0.3, 0.9), g: -0.002, life: 120, col: '#ffc060', col2: '#6a1a10', glow: true, wob: 0.02, ground: false });
    FX.update();
    if (this.story >= 0) {
      if (this.t > 20 && (Input.pressed('confirm') || Input.mouse.click)) { this.story++; this.t = 0; Snd.ui(); if (this.story >= STORY.length) this.story = -1; }
      return;
    }
    if (Input.pressed('back')) { Snd.no(); Scenes.go(Title); return; }
    if (Input.pressed('left') || Input.pressed('right')) {
      this.tab = (this.tab + (Input.pressed('left') ? 6 : 1)) % 7; Snd.ui();
    }
    const tc = Menu.clicked(this.tabRects);
    if (tc >= 0 && tc !== this.tab) { this.tab = tc; Snd.ui(); return; }
    this.sel[this.tab] = Menu.nav(this.sel[this.tab], this.count(), this.rects);
    let pick = Input.pressed('confirm') ? this.sel[this.tab] : -1;
    const ck = Menu.clicked(this.rects);
    if (ck >= 0) { if (ck === this.sel[this.tab]) pick = ck; else { this.sel[this.tab] = ck; Snd.ui(); } }
    if (pick < 0) return;
    const S = Save.d;
    if (this.tab === 0) {
      const b = BOSSES[pick];
      if (!bossUnlocked(b)) { Snd.no(); this.say('아직 갈 수 없어요.'); return; }
      Snd.ok(); Scenes.go(Battle, { boss: b.id });
    } else if (this.tab === 1) {
      // 직업 고르기: 대표 무기도 함께 얻고 장착해요
      const id = CLASS_ORDER[pick], C = CLASSES[id];
      if (!classUnlocked(id)) { Snd.no(); this.say(bossById(C.need).name + '을(를) 쓰러뜨리면 열려요.'); return; }
      S.cls = id;
      if (!S.weapons.includes(C.weapon)) S.weapons.push(C.weapon);
      S.weapon = C.weapon; Save.write();
      Snd.level(); this.say(C.name + ' (으)로 바꿨어요! 무기: ' + WEAPONS[C.weapon].name);
      FX.burst(176, 214 + CFG.H - 270 - 24, 24, C.col, 3);
    } else if (this.tab === 2) {
      const id = WEAPON_ORDER[pick];
      if (!weaponOwned(id)) { Snd.no(); this.say(WEAPONS[id].cls ? CLASSES[WEAPONS[id].cls].name + ' 직업을 고르면 얻어요.' : '아직 얻지 못한 무기예요.'); return; }
      S.weapon = id; Save.write(); Snd.ok(); this.say(WEAPONS[id].name + ' 장착!');
    } else if (this.tab === 3) {
      // 유물: 가진 것은 장착/해제 (2칸), 안 가진 것은 잔불로 사기
      const id = RELIC_ORDER[pick], r = RELICS[id];
      S.relics = S.relics || []; S.equip = S.equip || [];
      if (!S.relics.includes(id)) {
        if (r.boss) { Snd.no(); this.say(bossById(r.boss).name + '을(를) 처음 쓰러뜨리면 얻어요.'); return; }
        if (S.embers < r.price) { Snd.no(); this.say('잔불이 부족해요.'); return; }
        S.embers -= r.price; S.relics.push(id); Save.write(); Snd.level(); this.say(r.name + ' 을(를) 샀어요!');
        return;
      }
      if (S.equip.includes(id)) { S.equip = S.equip.filter(e => e !== id); Snd.ui(); this.say(r.name + ' 해제'); }
      else { if (S.equip.length >= 2) S.equip.shift(); S.equip.push(id); Snd.ok(); this.say(r.name + ' 장착!'); }
      Save.write();
    } else if (this.tab === 4) {
      const st = STAT_INFO[pick], cost = levelCost(S.level);
      if (S.stats[st.k] >= 40) { Snd.no(); this.say('더 올릴 수 없어요.'); return; }
      if (S.embers < cost) { Snd.no(); this.say('잔불이 부족해요.'); return; }
      S.embers -= cost; S.level++; S.stats[st.k]++; Save.write();
      Snd.level(); FX.burst(130, 172 + CFG.H - 270, 20, '#ffe080', 3, '#ff6020');
      this.say(st.name + ' 상승! (레벨 ' + S.level + ')');
    } else if (this.tab === 5) {
      S.curses = S.curses || {};
      if (pick < TRIALS.length) {
        const tr = TRIALS[pick];
        S.curses[tr.k] = !S.curses[tr.k]; Save.write();
        Snd.ui(); this.say(tr.name + (S.curses[tr.k] ? ' 켜짐' : ' 꺼짐'));
      } else {
        if (!S.cleared) { Snd.no(); this.say('무너진 왕을 쓰러뜨리면 열려요.'); return; }
        Snd.ok(); Scenes.go(Battle, { boss: RUSH[0], rush: { idx: 0, hp: 1e9, flasks: 99, time: 0 } });
      }
    } else {
      Snd.ok(); Scenes.go(Battle, { boss: 'dummy' });
    }
  },
  drawScene() {
    const c = R.ctx, g = R.gctx;
    R.beginFrame();
    R.screen();
    const OFF = CFG.H - 270;
    c.fillStyle = '#07050a'; c.fillRect(0, 0, CFG.W, OFF + 1);
    c.drawImage(this.bg, 0, OFF);
    // 제단 위 등불
    const x = 130, y = 186 + OFF;
    PX.rect(c, x - 5, y - 3, 10, 3, '#3a2e2a');
    PX.rect(c, x - 3, y - 14, 6, 11, '#2a2024');
    for (let i = 0; i < 5; i++) {
      const fx = x - 4 + i * 2, fh = 8 + Math.sin(this.t * 0.3 + i * 1.9) * 3 + Math.random() * 3;
      const col = i === 2 ? '#fff0b0' : i % 2 ? '#ff8a30' : '#ffc860';
      PX.poly(c, [fx - 2, y - 14, fx + 2, y - 14, fx + Math.sin(this.t * 0.15 + i), y - 14 - fh], col);
      PX.poly(g, [fx - 2, y - 14, fx + 2, y - 14, fx + Math.sin(this.t * 0.15 + i), y - 14 - fh], col);
    }
    R.addScreenLight(x, y - 18, 190 + Math.sin(this.t * 0.2) * 6, '#ffa050', 1);
    // 쉬고 있는 기사
    const cs = CLASSES[curClass()].spr, cd = SPR[cs].anims.idle;
    drawSprite(c, cs, 'idle', Math.floor(this.t / 6) % cd.frames, 176, 214 + OFF, 1, -1);
    FX.draw(c, g);
    R.lighting('#2a2232');
    R.present();
  },
  draw() {
    const { W, H } = CFG, S = Save.d;
    this.drawScene();
    const u = R.u;
    Txt.draw(u, '등불 제단', 14, 12, { size: 15, color: '#f0c878', outline: '#0a0406' });
    Txt.draw(u, '레벨 ' + S.level, 14, 32, { size: 12, color: '#d8ccb8', outline: '#0a0406' });
    HUD.emberIcon(u, 14, 48, this.t);
    Txt.draw(u, String(S.embers), 24, 47, { size: 12, color: '#f0d8a0', outline: '#0a0406' });
    let frag = BOSSES.slice(0, 4).filter(b => S.beaten[b.id]).length;
    Txt.draw(u, '왕관 조각 ' + frag + ' / 4', 14, 62, { size: 10, color: '#a89888', outline: '#0a0406' });
    if (S.drop && S.drop.amount > 0) {
      const bn = (bossById(S.drop.boss) || {}).name || '';
      Txt.draw(u, '잃어버린 잔불 ' + S.drop.amount, 14, 76, { size: 10, color: '#ff9a6a', outline: '#0a0406' });
      Txt.draw(u, '(' + bn + ' 방에 남아 있어요)', 14, 88, { size: 10, color: '#8a6a5a', outline: '#0a0406' });
    }
    // 오른쪽 판
    const px = 236, py = 12, pw = W - px - 12, ph = H - 34;
    HUD.panel(u, px, py, pw, ph, 0.9);
    this.tabRects = [];
    const tw = pw / this.tabs.length;
    this.tabs.forEach((t, i) => {
      const on = i === this.tab, tx = px + i * tw;
      if (on) { u.fillStyle = '#2a1618'; u.fillRect(tx + 1, py + 1, tw - 2, 16); u.fillStyle = '#e8b060'; u.fillRect(tx + 6, py + 16, tw - 12, 1); }
      Txt.draw(u, t, tx + tw / 2, py + 4, { size: 12, color: on ? '#ffe8c0' : '#8a7a6a', align: 'center' });
      this.tabRects.push({ x: tx, y: py, w: tw, h: 18 });
    });
    u.fillStyle = '#4a3a42'; u.fillRect(px, py + 18, pw, 1);
    const cx = px + 10, cy = py + 26;
    this.rects = [];
    if (this.tab === 0) this.drawBosses(u, cx, cy, pw - 20);
    else if (this.tab === 1) this.drawClasses(u, cx, cy, pw - 20);
    else if (this.tab === 2) this.drawWeapons(u, cx, cy, pw - 20);
    else if (this.tab === 3) this.drawRelics(u, cx, cy, pw - 20);
    else if (this.tab === 4) this.drawStats(u, cx, cy, pw - 20);
    else if (this.tab === 5) this.drawTrials(u, cx, cy, pw - 20);
    else this.drawTraining(u, cx, cy, pw - 20);
    Txt.draw(u, '← → 탭   ↑ ↓ 고르기   Enter 결정   Esc 제목으로', px + pw / 2, H - 16, { size: 10, color: '#6a5a5a', align: 'center' });
    if (this.msgT > 0) {
      const a = Math.min(1, this.msgT / 20);
      Txt.draw(u, this.msg, 118, H - 40, { size: 12, color: '#ffe0a0', align: 'center', outline: '#0a0406', alpha: a });
    }
    if (this.story >= 0) {
      u.globalAlpha = 0.85; u.fillStyle = '#000'; u.fillRect(0, 0, W, H); u.globalAlpha = 1;
      const a = Math.min(1, this.t / 30);
      Txt.draw(u, STORY[this.story], W / 2, H / 2 - 8, { size: 12, color: '#e8d8c0', align: 'center', alpha: a });
      Txt.draw(u, (this.story + 1) + ' / ' + STORY.length + '   Enter', W / 2, H / 2 + 30, { size: 10, color: '#6a5a5a', align: 'center', alpha: a });
    }
  },
  drawBosses(u, x, y, w) {
    const S = Save.d, sel = this.sel[0];
    BOSSES.forEach((b, i) => {
      const yy = y + i * 15, on = i === sel, open = bossUnlocked(b), done = S.beaten[b.id];
      if (on) { u.globalAlpha = 0.6; u.fillStyle = '#3a1a1a'; u.fillRect(x - 4, yy - 2, w + 8, 14); u.globalAlpha = 1; }
      const mark = done ? '◆' : open ? '◇' : '·';
      Txt.draw(u, mark, x, yy, { size: 12, color: done ? '#f0c060' : open ? '#c8a080' : '#4a4040' });
      Txt.draw(u, open ? b.name : '???', x + 14, yy, { size: 12, color: on ? '#ffe8c0' : open ? '#c8b8a8' : '#5a5050' });
      if (done && S.best[b.id]) Txt.draw(u, U.fmtTime(S.best[b.id]), x + w, yy + 1, { size: 10, color: '#8a7a6a', align: 'right' });
      const rk = S.ranks && S.ranks[b.id];
      if (rk) Txt.draw(u, rk, x + w - 40, yy, { size: 12, color: RANK_COL[rk], align: 'right', outline: '#0a0406' });
      this.rects.push({ x: x - 4, y: yy - 2, w: w + 8, h: 14 });
    });
    const b = BOSSES[sel], open = bossUnlocked(b);
    const dy = y + BOSSES.length * 15 + 8;
    u.fillStyle = '#3a2e34'; u.fillRect(x, dy - 4, w, 1);
    if (!open) {
      const need = b.need.filter(n => !S.beaten[n]).map(n => bossById(n).name).join(', ');
      Txt.draw(u, '잠겨 있어요', x, dy + 4, { size: 12, color: '#8a6a6a' });
      Txt.wrap(u, '필요: ' + need + ' 처치', w, 10).forEach((l, i) => Txt.draw(u, l, x, dy + 22 + i * 12, { size: 10, color: '#a89888' }));
      return;
    }
    Txt.draw(u, b.title, x, dy, { size: 10, color: '#a08a6a' });
    Txt.wrap(u, b.lore, w, 10).forEach((l, i) => Txt.draw(u, l, x, dy + 14 + i * 12, { size: 10, color: '#c8b8a8' }));
    const ty = dy + 14 + Txt.wrap(u, b.lore, w, 10).length * 12 + 6;
    Txt.wrap(u, '도움말: ' + b.tip, w, 10).forEach((l, i) => Txt.draw(u, l, x, ty + i * 12, { size: 10, color: '#8ab0a0' }));
    const tries = S.tries[b.id] || 0, deaths = S.deaths[b.id] || 0;
    Txt.draw(u, '도전 ' + tries + '번 · 쓰러짐 ' + deaths + '번' + (S.beaten[b.id] ? ' · 처치함' : ''), x, 300, { size: 10, color: '#7a6a6a' });
    if (S.drop && S.drop.boss === b.id) Txt.draw(u, '이 방에 잃어버린 잔불 ' + S.drop.amount + ' 이 있어요', x, 312, { size: 10, color: '#ff9a6a' });
  },
  drawWeapons(u, x, y, w) {
    const S = Save.d, sel = this.sel[2];
    WEAPON_ORDER.forEach((id, i) => {
      const yy = y + i * 14, on = i === sel, own = weaponOwned(id), wp = WEAPONS[id];
      if (on) { u.globalAlpha = 0.6; u.fillStyle = '#3a1a1a'; u.fillRect(x - 4, yy - 2, 136, 13); u.globalAlpha = 1; }
      Txt.draw(u, own ? wp.name : '???', x, yy, { size: 10, color: on ? '#ffe8c0' : own ? '#c8b8a8' : '#5a5050' });
      if (S.weapon === id) Txt.draw(u, 'E', x + 128, yy, { size: 10, color: '#f0c060', align: 'right' });
      this.rects.push({ x: x - 4, y: yy - 2, w: 136, h: 13 });
    });
    const id = WEAPON_ORDER[sel], wp = WEAPONS[id], dx = x + 144, dw = w - 144;
    if (!weaponOwned(id)) {
      Txt.draw(u, '얻지 못한 무기', dx, y, { size: 12, color: '#8a6a6a' });
      Txt.wrap(u, wp.cls ? CLASSES[wp.cls].name + ' 직업을 고르면 얻어요.' : bossById(wp.boss).name + '을(를) 처음 쓰러뜨리면 얻어요.', dw, 10).forEach((l, i) => Txt.draw(u, l, dx, y + 18 + i * 12, { size: 10, color: '#a89888' }));
      return;
    }
    // 무기 그림
    u.fillStyle = '#120c12'; u.fillRect(dx, y, dw, 44);
    const k = Math.min(3, (dw - 20) / (wp.look.len * 1.3 + 6));
    const len = wp.look.len * k;
    Rig.weapon(u, dx + dw / 2 - len / 2 + 4, y + 24, -0.08, wp.look, k, true);
    Txt.draw(u, wp.name, dx, y + 48, { size: 12, color: '#f0d8a0' });
    Txt.draw(u, wp.kind, dx, y + 62, { size: 10, color: '#8a7a6a' });
    const st = S.stats;
    const lines = [
      ['공격력', String(weaponAR(wp, st))],
      ['보정', '힘 ' + scaleGrade(wp.sS) + '  기량 ' + scaleGrade(wp.sD)],
      ['방어', wp.guard.absorb > 0 ? Math.round(wp.guard.absorb * 100) + '% 막음' : '못 막음'],
      ['패링', wp.guard.parry > 0 ? '가능' : '불가'],
    ];
    lines.forEach((l, i) => {
      Txt.draw(u, l[0], dx, y + 76 + i * 12, { size: 10, color: '#8a7a6a' });
      Txt.draw(u, l[1], dx + dw, y + 76 + i * 12, { size: 10, color: '#d8ccb8', align: 'right' });
    });
    Txt.draw(u, '기술: ' + wp.skill.name, dx, y + 128, { size: 10, color: '#f0c070' });
    Txt.wrap(u, wp.skill.desc, dw, 10).forEach((l, i) => Txt.draw(u, l, dx, y + 141 + i * 12, { size: 10, color: '#b8a898' }));
    Txt.wrap(u, wp.desc, w, 10).forEach((l, i) => Txt.draw(u, l, x, y + 168 + i * 12, { size: 10, color: '#9a8a7a' }));
    if (S.weapon === id) Txt.draw(u, '장착 중', x, y + 120, { size: 10, color: '#f0c060' });
    else Txt.draw(u, 'Enter 장착', x, y + 120, { size: 10, color: '#a08a6a' });
  },
  drawClasses(u, x, y, w) {
    const S = Save.d, sel = this.sel[1], cur = curClass();
    CLASS_ORDER.forEach((id, i) => {
      const C = CLASSES[id], yy = y + i * 15, on = i === sel, open = classUnlocked(id);
      if (on) { u.globalAlpha = 0.6; u.fillStyle = '#3a1a1a'; u.fillRect(x - 4, yy - 2, 110, 14); u.globalAlpha = 1; }
      u.fillStyle = open ? C.col : '#3a3036'; u.fillRect(x, yy + 3, 5, 5);
      Txt.draw(u, open ? C.name : '???', x + 10, yy, { size: 12, color: on ? '#ffe8c0' : open ? '#c8b8a8' : '#5a5050' });
      if (cur === id) Txt.draw(u, 'E', x + 104, yy, { size: 10, color: '#f0c060', align: 'right' });
      this.rects.push({ x: x - 4, y: yy - 2, w: 110, h: 14 });
    });
    const id = CLASS_ORDER[sel], C = CLASSES[id], open = classUnlocked(id), dx = x + 120, dw = w - 120;
    // 캐릭터 미리 보기 (움직이는 그림)
    u.fillStyle = '#120c12'; u.fillRect(dx, y, dw, 84);
    const g = u.createLinearGradient(0, y, 0, y + 84); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, U.rgba(C.col, 0.18));
    u.fillStyle = g; u.fillRect(dx, y, dw, 84);
    u.fillStyle = '#2a2026'; u.fillRect(dx, y + 76, dw, 1);
    if (open) {
      const anim = (Math.floor(this.t / 90) % 2) ? 'attack1' : 'idle', d = SPR[C.spr].anims[anim];
      const f = anim === 'idle' ? Math.floor(this.t / 6) % d.frames : Math.min(d.frames - 1, Math.floor((this.t % 90) / 5));
      u.save(); u.beginPath(); u.rect(dx, y, dw, 84); u.clip();
      drawSprite(u, C.spr, anim, f, dx + dw / 2 - 10, y + 76, 1, 1);
      u.restore();
    } else Txt.draw(u, '잠겨 있어요', dx + dw / 2, y + 34, { size: 12, color: '#6a5a5a', align: 'center' });
    Txt.draw(u, open ? C.name : '???', dx, y + 90, { size: 15, color: open ? C.col : '#6a5a5a' });
    if (!open) { Txt.draw(u, bossById(C.need).name + '을(를) 쓰러뜨리면 열려요.', dx, y + 112, { size: 10, color: '#a89888' }); return; }
    const pct = v => (v >= 1 ? '+' : '') + Math.round((v - 1) * 100) + '%';
    Txt.draw(u, '체력 ' + pct(C.hp) + '   기력 ' + pct(C.st) + '   속도 ' + pct(C.spd), dx + dw, y + 94, { size: 10, color: '#a89888', align: 'right' });
    let yy = y + 112;
    for (const l of Txt.wrap(u, C.desc, dw, 10)) { Txt.draw(u, l, dx, yy, { size: 10, color: '#c8b8a8' }); yy += 12; }
    yy += 4;
    Txt.draw(u, '패시브', dx, yy, { size: 10, color: '#8ab0a0' });
    for (const l of Txt.wrap(u, C.passive, dw - 40, 10)) { Txt.draw(u, l, dx + 40, yy, { size: 10, color: '#c8d8c8' }); yy += 12; }
    yy += 4;
    Txt.draw(u, 'Q 기술', dx, yy, { size: 10, color: '#f0c070' });
    Txt.draw(u, C.skill.name + '  (' + Math.round(C.skill.cd / 60) + '초)', dx + 40, yy, { size: 10, color: '#f0d8a0' });
    yy += 12;
    for (const l of Txt.wrap(u, C.skill.desc, dw - 40, 10)) { Txt.draw(u, l, dx + 40, yy, { size: 10, color: '#c8b8a8' }); yy += 12; }
    yy += 4;
    Txt.draw(u, '대표 무기: ' + WEAPONS[C.weapon].name, dx, yy, { size: 10, color: '#a08a6a' });
    Txt.draw(u, curClass() === id ? '지금 이 직업이에요' : 'Enter 로 이 직업 고르기', x, y + 100, { size: 10, color: curClass() === id ? '#f0c060' : '#a08a6a' });
  },
  drawRelics(u, x, y, w) {
    const S = Save.d, sel = this.sel[3], own = S.relics || [], eq = S.equip || [];
    RELIC_ORDER.forEach((id, i) => {
      const r = RELICS[id], yy = y + i * 14, on = i === sel, has = own.includes(id);
      if (on) { u.globalAlpha = 0.6; u.fillStyle = '#3a1a1a'; u.fillRect(x - 4, yy - 2, 146, 13); u.globalAlpha = 1; }
      drawRelic(u, x + 4, yy + 4, id, 0.8, !has);
      Txt.draw(u, has || !r.boss ? r.name : '???', x + 14, yy, { size: 10, color: on ? '#ffe8c0' : has ? '#c8b8a8' : '#6a5a5a' });
      if (eq.includes(id)) Txt.draw(u, 'E', x + 138, yy, { size: 10, color: '#f0c060', align: 'right' });
      this.rects.push({ x: x - 4, y: yy - 2, w: 146, h: 13 });
    });
    const id = RELIC_ORDER[sel], r = RELICS[id], has = own.includes(id), dx = x + 156, dw = w - 156;
    u.fillStyle = '#120c12'; u.fillRect(dx, y, dw, 40);
    drawRelic(u, dx + dw / 2, y + 20, id, 2.4, !has);
    Txt.draw(u, has || !r.boss ? r.name : '???', dx, y + 48, { size: 12, color: '#f0d8a0' });
    Txt.wrap(u, has || !r.boss ? r.desc : '아직 알 수 없는 유물이에요.', dw, 10).forEach((l, i) => Txt.draw(u, l, dx, y + 64 + i * 12, { size: 10, color: '#c8b8a8' }));
    let how;
    if (has) how = eq.includes(id) ? 'Enter 해제' : 'Enter 장착 (2개까지)';
    else if (r.boss) how = bossById(r.boss).name + '을(를) 처음 쓰러뜨리면 얻어요.';
    else how = '값: 잔불 ' + r.price + '  ·  Enter 사기';
    Txt.wrap(u, how, dw, 10).forEach((l, i) => Txt.draw(u, l, dx, y + 104 + i * 12, { size: 10, color: has ? '#f0c070' : '#a08a6a' }));
    Txt.draw(u, '장착한 유물', x, y + 152, { size: 10, color: '#8a7a6a' });
    for (let i = 0; i < 2; i++) {
      const e = eq[i], bx = x + i * 150;
      u.fillStyle = '#1a1218'; u.fillRect(bx, y + 166, 140, 20);
      if (e) { drawRelic(u, bx + 10, y + 176, e, 0.9); Txt.draw(u, RELICS[e].name, bx + 22, y + 171, { size: 10, color: '#e8dcc8' }); }
      else Txt.draw(u, '(비어 있음)', bx + 10, y + 171, { size: 10, color: '#5a4a4a' });
    }
  },
  drawTrials(u, x, y, w) {
    const S = Save.d, sel = this.sel[5], cs = S.curses || {};
    Txt.draw(u, '시련을 켜면 보스가 더 어려워지고, 잔불 보상이 늘어요.', x, y, { size: 10, color: '#a89888' });
    const items = TRIALS.map(tr => ({ label: tr.name, on: !!cs[tr.k], bonus: '+' + Math.round(tr.bonus * 100) + '%' }));
    items.push({ label: '보스 러시', rush: true });
    items.forEach((it, i) => {
      const yy = y + 20 + i * 18, on = i === sel;
      if (on) { u.globalAlpha = 0.6; u.fillStyle = '#3a1a1a'; u.fillRect(x - 4, yy - 3, w + 8, 16); u.globalAlpha = 1; }
      if (it.rush) {
        Txt.draw(u, (S.cleared ? '◆ ' : '· ') + it.label, x, yy, { size: 12, color: S.cleared ? (on ? '#ffe8c0' : '#f0c070') : '#5a5050' });
        Txt.draw(u, S.cleared ? (S.rushBest ? '최고 ' + U.fmtTime(S.rushBest) : '도전 가능') : '잠김', x + w, yy + 1, { size: 10, color: '#8a7a6a', align: 'right' });
      } else {
        u.fillStyle = it.on ? '#c83a2a' : '#2a2026'; u.fillRect(x, yy + 2, 8, 8);
        Txt.draw(u, it.label, x + 14, yy, { size: 12, color: on ? '#ffe8c0' : it.on ? '#ff9a7a' : '#c8b8a8' });
        Txt.draw(u, it.bonus, x + w, yy + 1, { size: 10, color: it.on ? '#f0c070' : '#6a5a5a', align: 'right' });
      }
      this.rects.push({ x: x - 4, y: yy - 3, w: w + 8, h: 16 });
    });
    const dy = y + 20 + items.length * 18 + 8;
    u.fillStyle = '#3a2e34'; u.fillRect(x, dy - 4, w, 1);
    const desc = sel < TRIALS.length ? TRIALS[sel].desc : '다섯 보스와 쉬지 않고 차례로 싸워요. 체력과 물약은 다음 보스로 이어져요. 완주하면 잔불 8000!';
    Txt.wrap(u, desc, w, 10).forEach((l, i) => Txt.draw(u, l, x, dy + i * 12, { size: 10, color: '#c8b8a8' }));
    const mul = 1 + TRIALS.reduce((a, tr) => a + (cs[tr.k] ? tr.bonus : 0), 0);
    Txt.draw(u, '지금 잔불 보상 ×' + mul.toFixed(1), x, dy + 44, { size: 12, color: mul > 1 ? '#f0c070' : '#8a7a6a' });
    Txt.draw(u, '등급 S 는 보상 ×1.3, A 는 ×1.15 를 더 받아요.', x, dy + 62, { size: 10, color: '#7a6a6a' });
  },
  drawStats(u, x, y, w) {
    const S = Save.d, sel = this.sel[4], cost = levelCost(S.level);
    Txt.draw(u, '다음 레벨에 필요한 잔불: ' + cost, x, y, { size: 10, color: S.embers >= cost ? '#f0d8a0' : '#8a6a5a' });
    STAT_INFO.forEach((st, i) => {
      const yy = y + 18 + i * 18, on = i === sel;
      if (on) { u.globalAlpha = 0.6; u.fillStyle = '#3a1a1a'; u.fillRect(x - 4, yy - 3, w + 8, 16); u.globalAlpha = 1; }
      Txt.draw(u, st.name, x, yy, { size: 12, color: on ? '#ffe8c0' : '#c8b8a8' });
      Txt.draw(u, String(S.stats[st.k]), x + 80, yy, { size: 12, color: '#f0d8a0' });
      for (let k = 0; k < 15; k++) PX.rect(u, x + 104 + k * 6, yy + 4, 4, 4, k < Math.min(15, S.stats[st.k] - 9) ? '#c8803a' : '#2a2026');
      this.rects.push({ x: x - 4, y: yy - 3, w: w + 8, h: 16 });
    });
    const st = S.stats, wp = WEAPONS[S.weapon];
    const yy = y + 18 + 4 * 18 + 8;
    u.fillStyle = '#3a2e34'; u.fillRect(x, yy - 4, w, 1);
    Txt.draw(u, STAT_INFO[sel].desc, x, yy, { size: 10, color: '#a8c0b0' });
    const rows = [
      ['최대 체력', String(Math.round(420 + (st.vit - 10) * 32))],
      ['기력', String(Math.round(95 + (st.end - 10) * 4))],
      ['공격력 (' + wp.name + ')', String(weaponAR(wp, st))],
      ['물약', S.flasks + '개  (새 보스를 쓰러뜨릴 때마다 +1)'],
    ];
    rows.forEach((r, i) => {
      Txt.draw(u, r[0], x, yy + 18 + i * 13, { size: 10, color: '#8a7a6a' });
      Txt.draw(u, r[1], x + w, yy + 18 + i * 13, { size: 10, color: '#d8ccb8', align: 'right' });
    });
    Txt.draw(u, 'Enter 로 잔불을 써서 능력치를 올려요', x, yy + 76, { size: 10, color: '#7a6a5a' });
  },
  drawTraining(u, x, y, w) {
    const on = true;
    u.globalAlpha = 0.6; u.fillStyle = '#3a1a1a'; u.fillRect(x - 4, y - 2, w + 8, 14); u.globalAlpha = 1;
    Txt.draw(u, '허수아비와 수련하기', x, y, { size: 12, color: on ? '#ffe8c0' : '#c8b8a8' });
    this.rects.push({ x: x - 4, y: y - 2, w: w + 8, h: 14 });
    const lines = '수련장에서는 아무도 다치지 않아요. 지금 들고 있는 무기의 연타, 강공격 모으기, 점프 공격, 무기 기술을 마음껏 시험해 보세요. 허수아비의 자세를 무너뜨리면 치명타도 연습할 수 있어요. 위쪽 숫자는 5초 동안 준 피해예요.';
    Txt.wrap(u, lines, w, 10).forEach((l, i) => Txt.draw(u, l, x, y + 22 + i * 13, { size: 10, color: '#b8a898' }));
    Controls.mini && Controls.mini(u, x, y + 110);
  },
};

// 엔딩
const Ending = {
  lines: [
    '마지막 조각이 제자리를 찾자, 왕관이 다시 빛났다.',
    '왕좌의 방에 오래 잠들어 있던 불이 하나둘 켜졌다.',
    '기사는 왕관을 쓰지 않았다.',
    '대신 등불 제단에 왕관을 내려놓고, 다시 길을 떠났다.',
    '',
    '무너진 왕관  —  끝',
  ],
  enter() { this.t = 0; FX.clear(); Music.play('title'); R.cam.x = 0; },
  update() {
    this.t++;
    Input.menuMode = true;
    if (Math.random() < 0.6) FX.add({ x: Math.random() * CFG.W, y: CFG.H + 2, vx: U.rand(-0.2, 0.3), vy: -U.rand(0.4, 1.1), g: -0.002, life: 240, col: '#ffe0a0', col2: '#8a4010', glow: true, wob: 0.02, ground: false });
    FX.update();
    if (this.t > 200 && (Input.pressed('confirm') || Input.mouse.click)) Scenes.go(Hub);
  },
  draw() {
    const { W, H } = CFG, c = R.ctx, g = R.gctx;
    R.beginFrame(); R.screen();
    c.fillStyle = '#06040a'; c.fillRect(0, 0, W, H);
    // 빛나는 왕관
    const cx = W / 2, cy = 64;
    PX.rect(c, cx - 16, cy, 32, 6, '#d8b050');
    for (let i = 0; i < 5; i++) { PX.rect(c, cx - 16 + i * 7, cy - 8 - (i % 2) * 4, 4, 9 + (i % 2) * 4, '#d8b050'); }
    PX.rect(c, cx - 2, cy + 1, 4, 3, '#ff4060');
    PX.rect(g, cx - 16, cy, 32, 6, '#f0d080');
    R.addScreenLight(cx, cy, 160, '#ffd890', 0.9);
    FX.draw(c, g);
    R.lighting('#3a3040');
    R.present();
    const u = R.u, S = Save.d;
    this.lines.forEach((l, i) => {
      const a = U.clamp((this.t - 40 - i * 50) / 40, 0, 1);
      Txt.draw(u, l, W / 2, 104 + i * 18, { size: i === this.lines.length - 1 ? 15 : 12, color: i === this.lines.length - 1 ? '#f0c878' : '#e8d8c0', align: 'center', alpha: a });
    });
    const a2 = U.clamp((this.t - 340) / 40, 0, 1);
    Txt.draw(u, '레벨 ' + S.level + '  ·  쓰러진 횟수 ' + S.totalDeaths, W / 2, 230, { size: 10, color: '#a89888', align: 'center', alpha: a2 });
    if (this.t > 200) Txt.draw(u, 'Enter', W / 2, 248, { size: 10, color: '#6a5a5a', align: 'center' });
  },
};
