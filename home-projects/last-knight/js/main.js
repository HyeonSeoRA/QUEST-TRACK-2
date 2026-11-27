'use strict';
// =============================================================
//  게임 진행 — 시작, 한 프레임 계산, 그리기, 레벨 업, 끝
// =============================================================

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
canvas.width = W; canvas.height = H;

const Game = {
  state: 'load',     // load, title, play, levelup, pause, dying, winning, result
  attract: false,    // 시작 화면 뒤에서 혼자 싸우는 중인가
  time: 0,           // 이번 판이 흐른 시간(초)
  clock: 0,          // 화면 연출용 시계
  player: null, enemies: [], boss: null,
  levels: {}, level: 1, xp: 0, xpNeed: 5, pending: 0,
  run: { kills: 0, dmg: {}, hurt: 0 },
  timers: [], endT: 0, choices: [],

  after(sec, fn) { this.timers.push({ t: sec, fn }); },
  xpFor(lv) { return Math.round(5 + lv * 3 + lv * lv * 0.5); },
  score(win) { return this.run.kills * 10 + this.level * 100 + Math.floor(this.time) * 5 + (win ? 5000 + Math.ceil(this.player.hp) * 10 : 0); },

  start(attract) {
    this.attract = attract;
    this.time = 0; this.level = 1; this.xp = 0; this.xpNeed = this.xpFor(1); this.pending = 0;
    this.levels = { slash: 1 };
    this.run = { kills: 0, dmg: {}, hurt: 0 };
    this.enemies = []; this.boss = null; this.timers = [];
    Gems.length = 0; Pickups.length = 0; EShots.length = 0; Corpses.length = 0;
    clearFx();
    this.player = new Player();
    Weapons.reset(); Director.reset();
    Input.bot = attract ? { x: 0, y: 0, roll: false } : null;
    Sfx.quiet = attract;
    if (attract) {
      // 시작 화면 배경: 스킬을 여러 개 가진 채로 3분쯤 지난 전장을 보여 줘요.
      Object.assign(this.levels, { slash: 4, blades: 3, lightning: 3, meteor: 2, frost: 2, bolt: 3, sanctum: 2 });
      this.time = 150; Director.next = 3;
      this.player.recalc();
      this.state = 'play';
      for (let i = 0; i < 300; i++) this.update(1 / 30);   // 몬스터가 모여 있는 장면부터 보이게 미리 10초 돌려요.
    } else {
      UI.cache = {};
      UI.slots();
      UI.show('');
      $('hud').classList.remove('hidden');
      Sfx.resume(); Sfx.startMusic();
      UI.banner('살아남아라', '8분 뒤, 날개 악마가 온다');
    }
    this.state = 'play';
  },

  toTitle() {
    $('hud').classList.add('hidden');
    Sfx.stopMusic();
    this.start(true);
    UI.show('title');
  },

  togglePause() {
    if (this.attract) return;
    if (this.state === 'play') { this.state = 'pause'; UI.show('pause'); }
    else if (this.state === 'pause') { this.state = 'play'; UI.show(''); }
  },

  addXp(v) {
    this.xp += v;
    while (this.xp >= this.xpNeed) {
      this.xp -= this.xpNeed;
      this.level++; this.pending++;
      this.xpNeed = this.xpFor(this.level);
    }
  },

  // 레벨 업 카드 3장 뽑기
  rollChoices() {
    const pool = [];
    const owned = WEAPON_IDS.filter((id) => this.levels[id]).length;
    for (const id in UPGRADES) {
      const lv = this.levels[id] || 0, u = UPGRADES[id];
      if (lv >= u.max) continue;
      let w = lv > 0 ? 1.4 : 1;
      if (u.kind === 'weapon' && lv === 0) w = owned < 3 ? 1.8 : owned < 5 ? 1 : 0.6;
      pool.push({ id, w });
    }
    const out = [];
    while (out.length < 3 && pool.length) {
      let r = Math.random() * pool.reduce((s, q) => s + q.w, 0);
      let k = 0;
      while (k < pool.length - 1 && (r -= pool[k].w) > 0) k++;
      out.push(pool[k].id); pool.splice(k, 1);
    }
    while (out.length < 1) out.push('_heal');
    return out;
  },

  openLevelUp() {
    this.choices = this.rollChoices();
    levelUpFx();
    if (Input.bot) { this.choose(Debug.botPick(this.choices)); return; }
    Sfx.levelup();
    this.state = 'levelup';
    UI.levelUp(this.choices);
  },

  choose(id) {
    if (id === '_heal') this.player.heal(40);
    else {
      this.levels[id] = (this.levels[id] || 0) + 1;
      this.player.recalc();
    }
    this.pending--;
    if (!Input.bot) {
      Sfx.select(); UI.slots();
      if (this.pending > 0) { this.openLevelUp(); return; }
      this.state = 'play'; UI.show('');
      this.player.inv = Math.max(this.player.inv, 0.4);   // 카드를 고른 직후 잠깐 무적
    }
  },

  onPlayerDead() {
    if (this.state !== 'play') return;
    this.state = 'dying'; this.endT = 1.4;
    Sfx.stopMusic(); Sfx.lose();
    Shake.add(8);
  },

  onWin() {
    if (this.state !== 'play') return;
    this.state = 'winning'; this.endT = 3.2;
    Sfx.stopMusic(); Sfx.win();
    UI.banner('날개 악마를 쓰러뜨렸다!', '');
  },

  // ---------- 한 프레임 계산 ----------
  update(dt) {
    this.clock += dt;
    const s = this.state;
    if (s === 'play') {
      this.time += dt;
      if (Input.bot) Debug.bot();
      for (let i = this.timers.length - 1; i >= 0; i--) {
        const t = this.timers[i];
        if ((t.t -= dt) <= 0) { this.timers.splice(i, 1); t.fn(); }
      }
      Director.update(dt);
      this.player.update(dt);
      updateEnemies(dt);
      Weapons.update(dt);
      updateEShots(dt);
      updateDrops(dt);
      if (this.pending > 0 && this.state === 'play') this.openLevelUp();
      if (this.attract && this.time > 232) this.start(true);   // 배경 화면은 보스 전에 다시 시작
    } else if (s === 'dying') {
      this.player.update(dt);
      if ((this.endT -= dt) <= 0) { this.state = 'result'; UI.result(false); }
    } else if (s === 'winning') {
      // 남은 몬스터가 차례로 터져요.
      for (let k = 0; k < 4 && this.enemies.length; k++) {
        const e = this.enemies.pop();
        e.hy = e.y - e.def.cy;
        if (!e.dead) killEnemy(e);
      }
      EShots.length = 0;
      for (const g of Gems) if (!g.pull) { g.pull = true; g.sp = 60; }
      this.player.update(dt); updateDrops(dt);
      for (let i = Corpses.length - 1; i >= 0; i--) if ((Corpses[i].t += dt) >= Corpses[i].dur) Corpses.splice(i, 1);
      if ((this.endT -= dt) <= 0) { this.state = 'result'; UI.result(true); }
    }
    if (s === 'play' || s === 'dying' || s === 'winning') {
      updateParts(dt); updateEffects(dt); updateDecals(dt); updateTexts(dt);
      Shake.update(dt);
    }
    const p = this.player;
    View.set(p.x + Shake.x, p.y - 14 + Shake.y);
  },

  // ---------- 그리기 ----------
  drawList: [],

  render() {
    const p = this.player;
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.imageSmoothingEnabled = false;
    Ground.draw(ctx);

    // 바닥 층: 자국, 마법진, 경고 표시, 그림자
    View.apply(ctx);
    ctx.imageSmoothingEnabled = true;
    drawDecals(ctx);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.13;
    ctx.drawImage(glowSprite('255,225,170'), p.x - 110, p.y - 100, 220, 190);   // 기사 주변의 은은한 빛
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (const e of this.enemies) {              // 보스는 어두운 바닥에서도 잘 보이게 발밑에 빛을 깔아요.
      if (!e.boss) continue;
      const R = e.r * 2.6;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.3 + 0.06 * Math.sin(this.clock * 4);
      ctx.drawImage(glowSprite(e.type === 'demon' ? '40,150,255' : '255,110,50'), e.x - R, e.y - R * 0.75, R * 2, R * 1.5);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    drawEffects(ctx, 'ground');
    drawParts(ctx, 'ground');
    Weapons.drawGround(ctx);

    // 화면 안에 있는 것만 골라 아래쪽에 있는 것이 앞에 오게 정렬
    const list = this.drawList;
    list.length = 0;
    const mx = VW / 2 + 100, my = VH / 2 + 130;
    for (const e of this.enemies) {
      if (!e.dead && Math.abs(e.x - p.x) < mx && Math.abs(e.y - p.y) < my) list.push(e);
    }
    list.push(p);
    list.sort((a, b) => a.y - b.y);
    ctx.globalAlpha = 0.34;
    for (const e of list) drawShadow(ctx, e.x, e.y, e === p ? 6 : e.r * (e.def.fly ? 0.9 : 0.8));
    ctx.globalAlpha = 1;

    // 도트 그림 층
    ctx.imageSmoothingEnabled = false;
    drawDrops(ctx);
    drawCorpses(ctx);
    for (const e of list) { if (e === p) p.draw(ctx); else drawEnemy(ctx, e); }
    drawEShots(ctx);

    // 이펙트 층
    View.apply(ctx);
    ctx.imageSmoothingEnabled = true;
    drawParts(ctx, 'norm');
    drawEffects(ctx, 'norm');
    ctx.globalCompositeOperation = 'lighter';
    drawDropGlow(ctx);
    Weapons.drawAdd(ctx);
    drawEffects(ctx, 'add');
    drawParts(ctx, 'add');
    drawEShotsGlow(ctx);
    ctx.globalCompositeOperation = 'source-over';
    Weapons.drawSwords(ctx);
    drawTexts(ctx);

    Ground.drawVignette(ctx);
    if (Shake.flash > 0.01) {
      ctx.fillStyle = `rgba(${Shake.flashCol},${Math.min(0.5, Shake.flash)})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (!this.attract && this.state !== 'result') UI.hud();
  },
};

// ---------- 자동 조작 (시작 화면 배경, 시험용) ----------
const Debug = {
  prefer: null,

  // 12방향을 살펴보고, 몬스터가 가장 적고 보석에 가까워지는 쪽으로 걸어요.
  bot() {
    const p = Game.player, b = Input.bot;
    let gx = 0, gy = 0, gd = 170 * 170, near = 1e9;
    for (const g of Gems) {
      const dx = g.x - p.x, dy = g.y - p.y, d2 = dx * dx + dy * dy;
      if (d2 < gd) { gd = d2; gx = dx; gy = dy; }
    }
    const gl = Math.hypot(gx, gy) || 1;
    gx /= gl; gy /= gl;
    const close = [];
    for (const e of Game.enemies) {
      const dx = e.x - p.x, dy = e.y - p.y, d2 = dx * dx + dy * dy, lim = e.boss ? 200 : 110;
      if (d2 < lim * lim) { close.push(e); near = Math.min(near, Math.sqrt(d2) - e.r); }
    }
    let best = -1e9, bx = 0, by = 0;
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * TAU, cx = Math.cos(a), cy = Math.sin(a);
      const px = p.x + cx * 34, py = p.y + cy * 34;
      let danger = 0;
      for (const e of close) {
        const safe = e.boss ? 110 : 30 + e.r;
        const d = Math.hypot(e.x - px, e.y - py);
        if (d < safe) danger += (e.boss ? 5 : 1) * (1 - d / safe) * (1 - d / safe);
      }
      for (const s of EShots) {
        const d = Math.hypot(s.x + s.vx * 0.3 - px, s.y + s.vy * 0.3 - py);
        if (d < 30) danger += 2 * (1 - d / 30);
      }
      const score = -danger * 4 + (cx * gx + cy * gy) * 1.0 + (cx * b.x + cy * b.y) * 0.25;
      if (score > best) { best = score; bx = cx; by = cy; }
    }
    b.x = bx; b.y = by;
    b.roll = near < 7;
  },

  botPick(choices) {
    if (this.prefer) for (const id of this.prefer) if (choices.includes(id)) return id;
    return pick(choices);
  },

  // 주소 뒤에 ?sim=240 처럼 붙이면 자동으로 그만큼 플레이하고 결과를 글자로 보여 줘요 (밸런스 시험용).
  run(q) {
    const secs = +q.get('sim');
    if (q.get('prefer')) this.prefer = q.get('prefer').split(',');
    Game.start(false);
    Input.bot = { x: 0, y: 0, roll: false };
    Sfx.quiet = true; Sfx.stopMusic();
    if (q.get('lv')) for (const id of WEAPON_IDS) Game.levels[id] = +q.get('lv');
    if (q.get('only')) { Game.levels = {}; for (const id of q.get('only').split(',')) Game.levels[id] = +q.get('lv') || 1; }
    if (q.get('t0')) { Game.time = +q.get('t0'); while (Director.next < Director.events.length && Director.events[Director.next].t < Game.time) Director.next++; }
    if (q.get('boss')) { const e = Director.boss(q.get('boss'), 1, true); e.x = Game.player.x + 110; e.y = Game.player.y; }
    Game.player.recalc();
    const god = q.get('god');
    const log = [], t0 = performance.now();
    let maxE = 0, steps = 0;
    const end = Game.time + secs;
    while (Game.time < end && (Game.state === 'play' || (god && Game.state === 'dying'))) {
      if (god) { Game.player.hp = Game.player.stats.maxHp; Game.player.dead = false; Game.state = 'play'; }
      Game.update(1 / 30); Input.endFrame(); steps++;
      maxE = Math.max(maxE, Game.enemies.length);
      if (steps % 900 === 0) log.push(`${fmtTime(Game.time)} lv${Game.level} hp${Math.round(Game.player.hp)} e${Game.enemies.length} k${Game.run.kills} hurt${Game.run.hurt}` + (Game.boss ? ` boss${Math.round(Game.boss.hp)}` : ''));
    }
    const out = {
      state: Game.state, time: fmtTime(Game.time), level: Game.level, hp: Math.round(Game.player.hp), kills: Game.run.kills,
      hurt: Game.run.hurt, maxEnemies: maxE, msPerStep: +((performance.now() - t0) / steps).toFixed(3),
      levels: Game.levels, dmg: Game.run.dmg, parts: Parts.length, log,
    };
    window.__simOut = out;
    const pre = document.createElement("pre");
    pre.id = 'test-out'; pre.textContent = JSON.stringify(out);
    document.body.appendChild(pre);
    if (q.get('fx')) {       // 스킬을 지금 바로 쓰게 하고, 그 뒤 fx 초가 지난 장면을 봐요.
      Game.state = 'play'; Game.player.dead = false; Game.pending = 0;
      for (const k in Weapons.timers) Weapons.timers[k] = 0;
      for (let i = 0; i < Math.round(+q.get('fx') * 60); i++) { Game.player.hp = 999; Game.update(1 / 60); Game.pending = 0; }
    }
    if (q.get('perf')) {     // 그리기 속도 재기: 60프레임을 계산+그리기 해서 평균 시간을 화면에 적어요.
      Game.state = 'play';
      const n = 60, t1 = performance.now();
      for (let i = 0; i < n; i++) { Game.player.hp = 999; Game.player.dead = false; Game.state = 'play'; Game.pending = 0; Game.update(1 / 60); Game.render(); }
      const ms = (performance.now() - t1) / n;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#000'; ctx.fillRect(500, 400, 600, 60);
      ctx.fillStyle = '#0f0'; ctx.font = '30px monospace';
      ctx.fillText(`${ms.toFixed(2)} ms/frame  e=${Game.enemies.length} p=${Parts.length} fx=${Effects.length}`, 510, 440);
      Game.state = 'frozen';
      return;
    }
    if (q.get('shot')) {
      Game.state = 'play'; Game.player.dead = false;
      Game.render();
      if (q.get('shot') === 'ui' && Game.pending === 0) { Game.pending = 1; Input.bot = null; Game.openLevelUp(); }
      if (q.get('shot') === 'result') { Input.bot = null; UI.result(q.get('win') === '1'); }
      Game.state = 'frozen';
    }
  },
};

// ---------- 시작 ----------
let lastT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastT) / 1000 || 0);
  lastT = now;
  if (Game.state === 'load' || Game.state === 'frozen') return;

  if (Input.hit('Escape') || Input.hit('KeyP')) Game.togglePause();
  if (Input.hit('KeyM')) UI.setMute(Sfx.toggleMute());
  if (Game.state === 'levelup') {
    for (let i = 0; i < Game.choices.length; i++) {
      if (Input.hit('Digit' + (i + 1)) || Input.hit('Numpad' + (i + 1))) { Game.choose(Game.choices[i]); break; }
    }
  }
  if (Game.attract && Input.hit('Enter') && !$('screen-title').classList.contains('hidden')) { Sfx.resume(); Game.start(false); }

  Game.update(dt);
  Game.render();
  Input.endFrame();
}

window.addEventListener('blur', () => { if (Game.state === 'play' && !Game.attract) Game.togglePause(); });

(function boot() {
  Save.load();
  Input.init();
  UI.init();
  buildPixelSprites();
  buildDecals();
  Ground.build();
  // 불러오는 코드: 여기서 assets.js 의 loadAssets() 로 모든 스프라이트 시트를 불러와요.
  loadAssets((r) => { $('load-pct').textContent = Math.round(r * 100); })
    .then(() => {
      const q = new URLSearchParams(location.search);
      if (q.get('sim')) { $('screen-loading').classList.add('hidden'); Debug.run(q); }
      else { Game.start(true); UI.show('title'); }
      requestAnimationFrame(frame);
    })
    .catch((err) => { $('load-msg').textContent = err.message; });
})();
