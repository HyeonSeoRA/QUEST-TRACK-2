'use strict';
// 보스전 화면 — 플레이어, 보스, 위험 요소, 카메라, 맞히기 판정, 죽음과 승리
const Battle = {
  enter(o) {
    const def = bossById(o.boss || 'warden');
    this.def = def;
    this.arena = Arenas.get(def.arena);
    this.arena.phase = 1;
    FX.clear();
    this.hazards = []; this.extras = []; this.dps = [];
    this.t = 0; this.state = 'intro'; this.stT = 0;
    this.hitstopT = 0; this.slowT = 0;
    this.run = 0; this.gainT = 0; this.gain = 0;
    this.paused = false; this.pauseSel = 0; this.showCtl = false; this.endSel = 0;
    this.inputLocked = true;
    this.dmgTaken = CFG.GOD ? 0 : 1;
    this.player = new Player(this);
    this.boss = new BOSS_CLASS[def.id](this, def);
    this.isDummy = def.id === 'dummy';
    if (CFG.HPF) { this.boss.hp = this.boss.hpLag = Math.round(this.boss.maxHp * CFG.HPF); }
    const S = Save.d;
    if (!this.isDummy) { S.tries[def.id] = (S.tries[def.id] || 0) + 1; Save.write(); }
    this.firstTry = (S.tries[def.id] || 0) <= 1;
    this.drop = S.drop && S.drop.boss === def.id && S.drop.amount > 0 ? { x: S.drop.x, amount: S.drop.amount } : null;
    this.boss.gen = this.boss.intro ? this.boss.intro() : null;
    this.boss.restT = 50;
    if (this.isDummy) { this.state = 'fight'; this.inputLocked = false; this.boss.gen = null; }
    R.cam.x = U.clamp(this.boss.x - CFG.W / 2 - 40, 0, this.arena.w - CFG.W);
    R.cam.shake = 0;
    Music.play(def.music);
    Input.menuMode = false;
    this.bot = CFG.BOT ? { t: 0, mode: 'approach' } : null;
  },
  // ───── 판정 도우미 ─────
  spawn(h) { this.hazards.push(h); return h; },
  targets() {
    const arr = [];
    if (this.boss && !this.boss.dead) arr.push(this.boss);
    for (const e of this.extras) if (!e.dead) arr.push(e);
    return arr;
  },
  nearestTarget(x) {
    let best = null, bd = 1e9;
    for (const t of this.targets()) { const d = Math.abs(t.x - x); if (d < bd) { bd = d; best = t; } }
    return best;
  },
  hitstop(n) { this.hitstopT = Math.max(this.hitstopT, n); },
  hitPlayer(box, info, src) {
    if (this.state === 'dead' || this.state === 'victory') return false;
    const p = this.player;
    if (!U.overlap(box, p.hurtbox())) return false;
    return p.receive(info, src);
  },
  hitTargets(box, info, src, hitSet) {
    let any = false;
    for (const tg of this.targets()) {
      if (hitSet && hitSet.has(tg)) continue;
      if (tg.invuln) continue;
      for (const hb of tg.hurtboxes()) {
        if (!U.overlap(box, hb)) continue;
        if (hitSet) hitSet.add(tg);
        this.damageTarget(tg, info, box, hb, src);
        any = true;
        break;
      }
    }
    return any;
  },
  damageTarget(tg, info, box, hb, src) {
    const hx = (Math.max(box.x, hb.x) + Math.min(box.x + box.w, hb.x + hb.w)) / 2;
    const hy = (Math.max(box.y, hb.y) + Math.min(box.y + box.h, hb.y + hb.h)) / 2;
    const dir = (src && src.x != null ? (tg.x > src.x ? 1 : -1) : 1);
    const ok = tg.takeDamage(Math.round(info.dmg), info.poise || 10, src);
    if (!ok) { FX.spark(hx, hy, dir > 0 ? Math.PI : 0, 6, '#ffffff'); return; }
    FX.spark(hx, hy, dir > 0 ? 0 : Math.PI, 9, info.fire ? '#ffb060' : '#ffe8c0');
    if (tg.bleeds !== false) FX.blood(hx, hy, dir, 7);
    else FX.debris(hx, hy, 5, '#c8a860', 2);
    Snd.hit(info.heavy || 0);
    this.hitstop(info.heavy ? 6 : 3);
    R.shake(info.heavy ? 3.5 : 1.5);
    if (!this.isDummy && tg === this.boss) this.addEmbers(Math.round(info.dmg * 0.35));
    if (info.leech && src === this.player) this.player.hp = Math.min(this.player.maxHp, this.player.hp + info.leech);
  },
  addEmbers(n) { this.run += n; this.gain += n; this.gainT = 90; },
  critHit(tg, dmg, pl) {
    tg.takeDamage(dmg, 0, pl, { crit: true });
    tg.critEnd && tg.critEnd();
    const hb = tg.hurtboxes()[0];
    const x = hb.x + hb.w / 2, y = hb.y + hb.h * 0.45;
    FX.blood(x, y, pl.face, 26); FX.spark(x, y, pl.face > 0 ? 0 : Math.PI, 20, '#fff0c0', 1.2, 6);
    FX.text(x, hb.y - 8, '치명타!', '#ffd060', 12, 70);
    Snd.crit(); R.shake(9); R.flash('#ff3030', 0.2);
    this.hitstop(16);
    if (!this.isDummy && tg === this.boss) this.addEmbers(Math.round(dmg * 0.35));
  },
  onParry(src, pl) {
    const ok = src && src.onParried ? src.onParried() : false;
    Snd.parry(); R.flash('#fff8e0', 0.35);
    this.hitstop(12); this.slowT = 36;
    const x = pl.x + pl.face * 10, y = pl.y - 18;
    FX.spark(x, y, pl.face > 0 ? 0 : Math.PI, 22, '#fff6c0', 1.5, 6);
    FX.ring(x, y, 2, 26, '#fff6c0', 16, 2);
    R.addLight(x, y, 90, '#fff0c0', 1);
    if (!ok) FX.text(pl.x, pl.y - 36, '튕겨 냄', '#d8d8f0', 10, 40);
  },
  onPlayerDeath() {
    const S = Save.d;
    this.state = 'dead'; this.stT = 0; this.slowT = 70;
    Music.stop(2); Snd.death();
    if (!this.isDummy) {
      const amt = S.embers + this.run;
      S.drop = amt > 0 ? { boss: this.def.id, x: Math.round(this.player.x), amount: amt } : null;
      S.embers = 0; this.run = 0;
      S.deaths[this.def.id] = (S.deaths[this.def.id] || 0) + 1;
      S.totalDeaths++;
      Save.write();
    }
  },
  onBossDeath(b) {
    const S = Save.d, def = this.def;
    this.state = 'victory'; this.stT = 0; this.slowT = 100;
    this.hazards.forEach(h => { if (h.owner === 'boss') h.dead = true; });
    this.extras.forEach(e => e.takeDamage && e.takeDamage());
    Music.stop(3); this.hitstop(24);
    R.flash('#ffffff', 0.7, 0.93); R.shake(10); Snd.boom(1.6); Snd.crit();
    const first = !S.beaten[def.id];
    const reward = Math.round(def.reward * (first ? 1 : 0.5));
    if (this.drop) { this.run += this.drop.amount; this.drop = null; S.drop = null; }
    this.result = { reward, run: this.run, first, time: this.t, weapon: first && def.weapon ? WEAPONS[def.weapon].name : null, flask: first && S.flasks < 7 };
    S.embers += this.run + reward; this.run = 0;
    S.beaten[def.id] = true;
    S.best[def.id] = Math.min(S.best[def.id] || 1e9, this.t);
    if (first) {
      if (S.flasks < 7) S.flasks++;
      if (def.weapon && !S.weapons.includes(def.weapon)) S.weapons.push(def.weapon);
      if (def.id === 'king') S.cleared = true;
    }
    Save.write();
  },
  retreat() {
    if (!this.isDummy) { Save.d.embers += this.run; this.run = 0; Save.write(); }
    Scenes.go(Hub);
  },

  // ───── 매 프레임 ─────
  update() {
    const p = this.player, b = this.boss;
    Input.menuMode = this.paused || this.state === 'dead' || this.state === 'result';
    if (this.paused) return this.updatePause();
    if (Input.pressed('pause') && (this.state === 'fight' || this.state === 'intro')) { this.paused = true; this.pauseSel = 0; Snd.ui(); return; }
    this.stT++;
    if (this.state === 'intro') {
      if (!b.gen || CFG.BOT || (this.stT > 40 && Input.pressed('confirm') && !this.firstTry)) {
        if (b.gen && b.intro) { b.gen = null; if (b.fade !== undefined) { b.fade = 1; b.invuln = false; } b.targetY = null; }
        this.state = 'fight'; this.stT = 0; this.inputLocked = false;
        b.restT = 40;
      }
    }
    if (this.hitstopT > 0) { this.hitstopT--; this.updateCam(); return; }
    if (this.slowT > 0) { this.slowT--; if (this.slowT % 2 === 0) { this.updateCam(); return; } }
    this.t++;
    if (this.bot) this.runBot();
    p.update();
    if (this.state === 'intro') { if (b.gen) { const r = b.gen.next(); if (r.done) b.gen = null; } b.updateIntroPhysics ? b.updateIntroPhysics() : this.introStep(b); }
    else b.update();
    for (const e of this.extras) e.update(this);
    this.extras = this.extras.filter(e => !e.dead);
    for (const h of this.hazards) h.update(this);
    this.hazards = this.hazards.filter(h => !h.dead);
    FX.update();
    if (this.gainT > 0 && --this.gainT === 0) this.gain = 0;
    // 잃어버린 잔불 줍기
    if (this.drop && Math.abs(p.x - this.drop.x) < 12 && !p.dead) {
      this.addEmbers(this.drop.amount);
      FX.text(this.drop.x, CFG.GROUND - 30, '잔불 ' + this.drop.amount + ' 회수', '#ffd080', 10, 80);
      FX.embers(this.drop.x, CFG.GROUND - 8, 20, '#ffe080', '#ff6020', 6);
      Snd.ember(); Snd.heal();
      Save.d.drop = null; Save.write();
      this.drop = null;
    }
    if (this.isDummy) this.dps = this.dps.filter(d => this.t - d.t < 300);
    this.updateCam();
    if (this.state === 'dead' && this.stT > 200) {
      this.state = 'result'; this.stT = 0; this.endSel = 0;
    }
    if (this.state === 'victory' && this.stT > 300) { this.state = 'result'; this.stT = 0; }
    if (this.state === 'result') this.updateResult();
  },
  introStep(b) {
    // 등장 연출 중에도 보스 자세와 물리는 움직여요
    b.t++;
    if (b.anim) { b.anim.update(); if (b.lock > 0) b.lock--; else b.autoAnim(); }
    if (b.flash > 0) b.flash -= 0.14;
    for (const k in b.T) { const v = b.P[k]; b.P[k] = v === undefined ? b.T[k] : v + (b.T[k] - v) * b.ps; }
    if (b.tick) b.tick();
    if (b.flying) { b.y += b.vy; b.vy *= 0.9; }
  },
  updateCam() {
    const p = this.player, b = this.boss, W = CFG.W;
    let tx;
    if (this.state === 'intro') tx = b.x - W / 2;
    else {
      tx = p.x * 0.65 + (b.dead ? p.x : b.x) * 0.35 - W / 2;
      tx = U.clamp(tx, p.x - W + 110, p.x - 110);
    }
    tx = U.clamp(tx, 0, this.arena.w - W);
    R.cam.x += (tx - R.cam.x) * (this.state === 'intro' ? 0.05 : 0.1);
  },
  updatePause() {
    if (this.showCtl) { if (Input.pressed('confirm') || Input.pressed('back') || Input.mouse.click) { this.showCtl = false; Snd.ui(); } return; }
    if (Input.pressed('pause') || Input.pressed('back')) { this.paused = false; Snd.ui(); return; }
    const items = this.pauseItems();
    this.pauseSel = Menu.nav(this.pauseSel, items.length, this.pauseRects);
    let pick = Input.pressed('confirm') ? this.pauseSel : -1;
    const ck = this.pauseRects ? Menu.clicked(this.pauseRects) : -1;
    if (ck >= 0) pick = ck;
    if (pick === 0) { this.paused = false; Snd.ui(); Input.clearAll(); }
    if (pick === 1) { this.showCtl = true; Snd.ui(); }
    if (pick === 2) { Snd.ok(); this.paused = false; this.retreat(); }
  },
  pauseItems() { return ['계속하기', '조작법', this.isDummy ? '제단으로 돌아가기' : '포기하고 제단으로']; },
  updateResult() {
    if (this.stT < 30) return;
    if (this.player.dead) {
      this.endSel = Menu.nav(this.endSel, 2, this.endRects);
      let pick = Input.pressed('confirm') ? this.endSel : -1;
      const ck = this.endRects ? Menu.clicked(this.endRects) : -1;
      if (ck >= 0) pick = ck;
      if (pick === 0) { Snd.ok(); Scenes.go(Battle, { boss: this.def.id }); }
      if (pick === 1) { Snd.ok(); Scenes.go(Hub); }
    } else if (Input.pressed('confirm') || Input.mouse.click) {
      Snd.ok();
      if (this.def.id === 'king' && this.result && this.result.first) Scenes.go(Ending);
      else Scenes.go(Hub);
    }
  },
  // 테스트용 자동 조종 (?bot)
  runBot() {
    const p = this.player, b = this.boss, bt = this.bot;
    const V = Input.virtual;
    for (const k in V) V[k] = false;
    bt.t++;
    const d = b.x - p.x, ad = Math.abs(d);
    const danger = b.hitboxes.length > 0 || this.hazards.some(h => h.owner === 'boss' && Math.abs(h.x - p.x) < 50);
    if (p.hp < p.maxHp * 0.4 && p.flasks > 0 && !danger && bt.t % 20 === 0) { V.heal = true; return; }
    if (danger && bt.t % 7 === 0) { V.roll = true; V[d > 0 ? 'left' : 'right'] = Math.random() < 0.3; return; }
    if (ad > 56) V[d > 0 ? 'right' : 'left'] = true;
    else if (bt.t % 9 === 0) V[Math.random() < 0.8 ? 'light' : Math.random() < 0.5 ? 'heavy' : 'skill'] = true;
    if (bt.t % 97 === 0) V.jump = true;
    if (b.stunT > 0 && ad < 60) V.light = true;
  },

  // ───── 그리기 ─────
  draw() {
    const c = R.ctx, g = R.gctx, A = this.arena, t = this.t + this.stT;
    R.beginFrame();
    A.drawBack(c, t);
    R.world();
    FX.drawDecals(c);
    if (this.drop) this.drawDrop(c, g);
    const isBack = h => h instanceof Pillar || h instanceof Wave || h instanceof Pool;
    for (const h of this.hazards) if (isBack(h)) h.draw(c, g);
    this.boss.draw(c, g);
    for (const e of this.extras) e.draw(c, g);
    this.player.draw(c, g);
    for (const h of this.hazards) if (!isBack(h)) h.draw(c, g);
    FX.draw(c, g);
    A.drawFront(c, g, t);
    A.addLights(t);
    if (CFG.DEBUG) this.drawDebug(c);
    R.lighting(A.ambientNow());
    R.present();
    this.drawUI(R.u);
  },
  drawDrop(c, g) {
    const x = this.drop.x, y = CFG.GROUND, t = this.t;
    const pulse = 0.6 + Math.sin(t * 0.1) * 0.4;
    PX.ellipse(c, x, y, 6, 1.5, '#3a6a2a');
    PX.ellipse(g, x, y - 1, 4 + pulse * 2, 1.5, '#a0ff60');
    if (t % 4 === 0) FX.add({ x: x + U.rand(-4, 4), y: y - 2, vy: -U.rand(0.3, 0.8), life: 40, col: '#c0ff70', col2: '#2a6a1a', glow: true, ground: false });
    R.addLight(x, y - 6, 34, '#a0ff60', 0.5);
  },
  drawDebug(c) {
    c.globalAlpha = 0.5;
    const hb = this.player.hurtbox();
    c.strokeStyle = '#00ff00'; c.strokeRect(hb.x, hb.y, hb.w, hb.h);
    for (const t of this.targets()) for (const h of t.hurtboxes()) { c.strokeStyle = '#00ffff'; c.strokeRect(h.x, h.y, h.w, h.h); }
    for (const h of this.boss.hitboxes) { const b = this.boss.worldBox(h.box); c.strokeStyle = '#ff0000'; c.strokeRect(b.x, b.y, b.w, b.h); }
    const p = this.player;
    if (p.state === 'attack' && p.move && p.move.box) { const b = p.box(p.move.box); c.strokeStyle = '#ffff00'; c.strokeRect(b.x, b.y, b.w, b.h); }
    c.globalAlpha = 1;
  },
  drawUI(u) {
    const { W, H } = CFG, p = this.player, b = this.boss, S = Save.d;
    FX.drawTexts(u);
    if (this.state === 'fight' && this.boss.drawTag) this.boss.drawTag(u);
    const showHud = this.state !== 'intro' || this.stT > 120;
    if (showHud && this.state !== 'result') {
      HUD.player(u, p, this.t);
      if (!b.dead || this.stT < 60) {
        if (this.isDummy) {
          const sum = this.dps.reduce((a, d) => a + d.d, 0);
          Txt.draw(u, b.def.name, W / 2, H - 34, { size: 12, color: '#e8dcc8', align: 'center', outline: '#0a0608' });
          Txt.draw(u, '5초 피해 ' + sum + '   ·   초당 ' + Math.round(sum / 5), W / 2, H - 18, { size: 10, color: '#f0d8a0', align: 'center', outline: '#0a0608' });
        } else HUD.boss(u, b, this.def.name, this.t);
      }
      if (!this.isDummy) HUD.embers(u, S.embers + this.run, this.t, this.gainT > 0 ? this.gain : 0);
    }
    if (this.isDummy && this.stT < 600) {
      const a = Math.min(1, (600 - this.stT) / 60);
      const lines = ['J 약공격 (연타)  ·  K 강공격 (꾹 누르면 모으기)', 'Shift 구르기  ·  S 방어/패링  ·  U 기술  ·  R 물약', 'Space 점프 중 J = 점프 공격  ·  Esc 메뉴'];
      lines.forEach((l, i) => Txt.draw(u, l, W / 2, 60 + i * 13, { size: 10, color: '#d8ccb8', align: 'center', outline: '#0a0608', alpha: a }));
    }
    if (this.state === 'intro') {
      const a = U.clamp((this.stT - 50) / 30, 0, 1) * U.clamp((170 - this.stT) / 30, 0, 1);
      HUD.bossTitle(u, this.def.name, this.def.title, a);
      if (!this.firstTry && this.stT > 40) Txt.draw(u, 'Enter 건너뛰기', W - 10, H - 14, { size: 10, color: '#6a5a5a', align: 'right' });
    }
    if (this.state === 'fight' && b.phase >= 2 && b.W.banner2 > 0) b.W.banner2--;
    // 쓰러짐
    if (this.player.dead && (this.state === 'dead' || this.state === 'result')) {
      const st = this.state === 'dead' ? this.stT : 200 + this.stT;
      const a = U.clamp((st - 50) / 60, 0, 1);
      u.globalAlpha = a * 0.45; u.fillStyle = '#100004'; u.fillRect(0, 0, W, H); u.globalAlpha = 1;
      HUD.banner(u, '불씨가 꺼졌다', null, '#b8202a', a);
      if (this.state === 'result') {
        const lost = S.drop ? S.drop.amount : 0;
        if (lost > 0) Txt.draw(u, '잔불 ' + lost + ' 을(를) 쓰러진 자리에 떨어뜨렸어요. 다시 와서 주우세요.', W / 2, H * 0.42 + 50, { size: 10, color: '#c8a090', align: 'center' });
        this.endRects = Menu.draw(u, ['다시 도전', '제단으로 돌아가기'], this.endSel, W / 2, H * 0.42 + 72, { align: 'center', gap: 16 });
      }
    }
    // 승리
    if (this.state === 'victory' || (this.state === 'result' && !this.player.dead)) {
      const st = this.state === 'victory' ? this.stT : 300 + this.stT;
      const a = U.clamp((st - 90) / 50, 0, 1) * (st > 260 ? U.clamp((330 - st) / 30, 0.35, 1) : 1);
      if (st === 92) Snd.victory();
      const title = this.isDummy ? '수련 끝' : this.def.id === 'king' ? '왕관이 다시 빛난다' : '왕관 조각을 되찾았다';
      HUD.banner(u, title, null, '#f0c868', a);
      if (this.state === 'result') {
        const r = this.result, x = W / 2;
        HUD.panel(u, x - 110, 160, 220, 86);
        const rows = [['얻은 잔불', String(r.reward + r.run)], ['걸린 시간', U.fmtTime(r.time)]];
        if (r.weapon) rows.push(['새 무기', r.weapon]);
        if (r.flask) rows.push(['물약', '+1 (' + S.flasks + '개)']);
        rows.forEach((row, i) => {
          Txt.draw(u, row[0], x - 98, 170 + i * 14, { size: 10, color: '#a89888' });
          Txt.draw(u, row[1], x + 98, 170 + i * 14, { size: 10, color: '#f0d8a0', align: 'right' });
        });
        if (this.stT > 30) Txt.draw(u, 'Enter', x, 232, { size: 10, color: '#8a7a6a', align: 'center' });
      }
    }
    if (this.paused) {
      u.globalAlpha = 0.6; u.fillStyle = '#000'; u.fillRect(0, 0, W, H); u.globalAlpha = 1;
      if (this.showCtl) { Controls.draw(u); return; }
      Txt.draw(u, '일시정지', W / 2, 80, { size: 15, color: '#e8c890', align: 'center' });
      this.pauseRects = Menu.draw(u, this.pauseItems(), this.pauseSel, W / 2, 118, { align: 'center', gap: 18 });
      if (!this.isDummy) Txt.draw(u, '포기해도 지금까지 모은 잔불은 가져가요', W / 2, 190, { size: 10, color: '#7a6a6a', align: 'center' });
    }
  },
};
