// 게임 한 판 — 모든 것을 움직이고, 부딪힘을 따지고, 그린다
(function () {
  const U = XS.U, fx = XS.fx;
  const THEME_NAME = { village: '눈꽃 마을', forest: '전나무 숲', city: '별빛 도시', harbor: '얼음 항구', mountain: '오로라 산맥', pole: '북극의 밤' };

  XS.Game = function (stage) {
    this.stage = stage; this.endless = !!stage.endless;
    this.t = 0; this.dist = 0; this.speed = stage.speed; this.baseSpeed = stage.speed;
    fx.clear();
    this.perks = {};            // 이번 판에 고른 강화 카드
    this.bombs = 1 + XS.upLv('bomb');    // 폭죽 폭탄 수
    this.guardT = 0;
    this.bg = new XS.Background(stage.theme, stage.id * 77 + 3);
    this.weather = new XS.Weather(stage.snow);
    XS.post.snow = stage.snow;
    this.player = new XS.Player(this);
    const pd = XS.petDef();
    this.pet = pd.id !== 'none' ? new XS.Pet(this, pd) : null;
    this.houses = []; this.props = []; this.enemies = []; this.bullets = [];
    this.shots = []; this.presents = []; this.pickups = [];
    this.stats = { delivered: 0, perfect: 0, total: 0, missed: 0, wasted: 0, kills: 0, hits: 0, stars: 0, maxCombo: 0 };
    this.score = 0; this.combo = 0; this.comboPop = 0;
    this.gauge = 0; this.miracleT = 0; this.miracleMax = 6;
    this.windX = 0; this.windY = 0; this.hitstop = 0;
    this.phase = 'intro'; this.phaseT = 0; this.events = []; this.boss = null; this.failReason = '';
    this.director = new XS.Director(this);
    this.quota = U.clamp(stage.quota + XS.dif().quota, 0.15, 0.9);
    this.revives = XS.dif().revive;
    this.goal = this.endless ? 0 : Math.ceil(this.director.total * this.quota);
    this.stats.total = this.endless ? 0 : this.director.total;
    this.perkDone = false; this.nextPerk = 1800;
    this.bossQueue = stage.rush ? stage.rush.slice() : stage.boss ? [stage.boss] : [];
    this.bossNo = 0; this.regenT = 25;
  };
  const G = XS.Game.prototype;

  // ── 바깥(장면)에서 부르는 것 ──
  G.start = function () {
    this.phase = 'run'; this.phaseT = 0;
    this.player.control = true;
    this.director.nextAt = this.dist + 110;
  };
  G.startBoss = function () {
    this.phase = 'boss'; this.phaseT = 0;
    this.boss = XS.bosses[this.bossQueue.shift()](this);
    this.bossNo++;
  };

  // 강화 카드 적용
  G.applyPerk = function (id) {
    const p = this.player;
    this.perks[id] = (this.perks[id] || 0) + 1;
    if (id === 'heart') { p.maxHp++; p.hp = p.maxHp; }
    if (id === 'bombs') this.bombs = Math.min(5, this.bombs + 2);
    if (id === 'guard') p.shield = true;
    p.inv = Math.max(p.inv, 1.2);
    XS.sfx('power');
    fx.ring(p.x + 10, p.y, 60, '#ffd44f', 0.5);
  };

  // ── 판 안에서 일어나는 일 ──
  G.addScore = function (n) { this.score += Math.round(n); };
  G.addStars = function (n) { this.stats.stars += n * (this.perks.lucky ? 2 : 1) * (this.player.sleigh.star || 1); };
  G.addGauge = function (n) {
    if (this.miracleT > 0 || this.gauge >= 100) return;
    this.gauge = Math.min(100, this.gauge + n * (1 + 0.2 * XS.upLv('miracle')) * (this.player.sleigh.gauge || 1) * (this.perks.spark ? 1.5 : 1));
    if (this.gauge >= 100) { XS.sfx('power'); fx.text(this.player.x + 10, this.player.y - 22, '기적 준비! (C)', '#ffd44f', 12); }
  };
  G.addBullet = function (kind, x, y, vx, vy, o) {
    // 난이도와 '느긋한 밤' 카드에 따라 곧게 나는 탄이 느려진다 (포물선 탄은 그대로)
    const k = o && o.g ? 1 : XS.dif().bullet * (this.perks.slow ? 0.75 : 1);
    if (this.bullets.length < 240) this.bullets.push(new XS.Bullet(kind, x, y, vx * k, vy * k, o));
  };
  G.spawnEnemy = function (type, x, y, o) {
    const e = new XS.Enemy(this, type, x, y, o);
    this.enemies.push(e);
    return e;
  };
  G.spawnStars = function (x, y, n) {
    for (let i = 0; i < n; i++) this.pickups.push(new XS.Pickup(this, 'star', x, y, { pop: true, vx: U.rand(-60, 60), vy: U.rand(-120, -50) }));
  };
  G.breakCombo = function () { this.combo = 0; };

  G.dropPresent = function () {
    // 보스전에서는 선물을 앞으로 던진다 (보스는 썰매보다 앞에 있으니까)
    const lob = this.phase === 'boss';
    const p = this.player, x = p.x + (lob ? 10 : 2), y = p.y + (lob ? 2 : 11), vx = p.vx * 0.35 + (lob ? 200 : 0);
    const make = (vx2, vy) => {
      const pr = new XS.Present(this, x, y, vx2, vy, p.gift);
      p.gift = (p.gift + 1) % 4;
      if (this.miracleT > 0) pr.home = this.findHome(x);
      this.presents.push(pr);
    };
    const n = 1 + (p.sleigh.double ? 1 : 0) + (this.perks.twin ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 30;
      make(vx + off, (lob ? -70 : 30) - Math.abs(off) * 0.3);
    }
    if (p.tripleT > 0) { make(vx - 62, lob ? -110 : 5); make(vx + 62, lob ? -30 : 5); }
    XS.sfx('drop');
  };

  G.findHome = function (x) {
    let best = null, bd = 1e9;
    for (const h of this.houses) {
      if (h.rem <= 0) continue;
      const cx = h.x + h.def.chimX;
      if (cx < 10 || cx > XS.W - 6) continue;
      const d = Math.abs(cx - x);
      if (d < bd) { bd = d; best = h; }
    }
    return best;
  };

  G.fireShot = function () {
    const p = this.player, x = p.noseX() + 2, y = p.noseY(), pierce = !!this.perks.pierce, dmg = p.shotDmg + (this.perks.bigshot ? 1 : 0);
    this.shots.push(new XS.Shot(this, x, y, dmg, 0, pierce));
    if (this.perks.spread) {
      this.shots.push(new XS.Shot(this, x, y, dmg, -70, pierce));
      this.shots.push(new XS.Shot(this, x, y, dmg, 70, pierce));
    }
    XS.sfx('shot');
  };

  // 종 울리기 (E): 가까운 탄을 지우고 방해꾼을 때린다
  G.ringBell = function () {
    const p = this.player, R = this.perks.bigbell ? 78 : 54, cx = p.x + 10, cy = p.y;
    XS.sfx('deliver'); XS.sfx('shield');
    fx.ring(cx, cy, R, '#ffd44f', 0.4); fx.ring(cx, cy, R * 0.7, '#fff', 0.3);
    fx.shock(cx, cy, R, '#ffd44f', 0.45); fx.shock(cx, cy, R * 0.6, '#ffffff', 0.3); fx.glow(cx, cy, R, '#ffd44f', 0.3, 0.5);
    fx.burst(cx, cy, 14, { cols: ['#ffd44f', '#fff'], kind: 'note', min: 30, max: 80, g: -20, life: 0.7 });
    let n = 0;
    for (const b of this.bullets) if (U.dist(b.x, b.y, cx, cy) < R) { b.dead = true; n++; fx.add({ x: b.x, y: b.y, kind: 'spark', life: 0.4, col: '#ffd44f' }); }
    for (const e of this.enemies) if (!e.noHit && U.dist(e.x, e.y, cx, cy) < R) e.hit(1, 'bell');
    if (n) { this.addGauge(n * 1.5); this.addScore(n * 20); fx.text(cx, cy - 26, '탄 ' + n + '개 지움!', '#ffd44f'); }
    p.inv = Math.max(p.inv, 0.25);
  };

  // 폭죽 폭탄 (Q): 화면의 탄을 모두 지우고 방해꾼에게 큰 피해
  G.useBomb = function () {
    if (this.bombs <= 0) { XS.sfx('deny'); return; }
    this.bombs--;
    XS.sfx('firework'); XS.sfx('boom');
    fx.flash('#fff', 0.3); fx.shake(5, 0.4);
    const sets = [['#ff58a6', '#ffd44f'], ['#5cc8f2', '#fff'], ['#7ade84', '#ffd44f'], ['#ff7c8a', '#fff']];
    for (let i = 0; i < 7; i++) {
      const bx = U.rand(60, XS.W - 40), by = U.rand(40, 170);
      fx.burst(bx, by, 26, { cols: U.pick(sets), kind: 'spark', min: 30, max: 130, g: 40, life: 1 });
      fx.ring(bx, by, 30, '#fff', 0.4);
      fx.glow(bx, by, 64, U.pick(['#ff58a6', '#5cc8f2', '#7ade84', '#ffd44f']), 0.6);
      fx.shock(bx, by, 48, '#ffffff', 0.5); fx.confetti(bx, by, 8);
    }
    for (const b of this.bullets) b.dead = true;
    for (const e of this.enemies) if (!e.noHit && e.x < XS.W + 10) e.hit(5, 'bomb');
    if (this.boss && this.boss.canHit()) this.boss.hit(12);
    this.player.inv = Math.max(this.player.inv, 1);
  };

  // 크리스마스의 기적: 잠깐 무적 + 선물이 굴뚝을 스스로 찾아감 + 화면의 탄환이 별로 바뀜
  G.startMiracle = function () {
    if (this.gauge < 100 || this.miracleT > 0) return;
    this.gauge = 0; this.miracleT = this.miracleMax;
    XS.sfx('miracle'); fx.flash('#fff0a0', 0.35); fx.shake(3, 0.3);
    fx.ring(this.player.x + 10, this.player.y, 120, '#ffd44f', 0.6);
    fx.shock(this.player.x + 10, this.player.y, 220, '#ffd44f', 0.7); fx.shock(this.player.x + 10, this.player.y, 120, '#ffffff', 0.5);
    fx.glow(this.player.x + 10, this.player.y, 160, '#ffd44f', 0.6); fx.confetti(this.player.x + 10, this.player.y, 30);
    let n = 0;
    for (const b of this.bullets) { b.dead = true; if (n++ < 24) this.pickups.push(new XS.Pickup(this, 'star', b.x, b.y)); }
    for (const e of this.enemies) if (!e.noHit && e.x < XS.W) e.hit(3, 'miracle');
  };

  G.deliver = function (h, pr, perfect) {
    const st = this.stats, gold = h.kind === 'gold';
    h.rem--; st.delivered++;
    if (perfect) st.perfect++;
    this.combo++; this.comboPop = 0.15;
    st.maxCombo = Math.max(st.maxCombo, this.combo);
    const mult = Math.min(3, 1 + this.combo * 0.05) * (gold ? 3 : 1);
    this.addScore((perfect ? 200 : 100) * mult);
    this.addStars((perfect ? 2 : 1) + (gold ? 5 : 0) + (this.perks.tip ? 1 : 0));
    this.addGauge((perfect ? 9 : 6) + (gold ? 14 : 0));
    const cx = h.x + h.def.chimX, cy = h.top + 2;
    fx.sparkle(cx, cy, gold ? 30 : perfect ? 16 : 9);
    fx.ring(cx, cy, perfect ? 18 : 12, perfect ? '#ffd44f' : '#fff', 0.3);
    fx.beam(cx, cy, perfect || gold ? 96 : 60, gold ? '#ffd44f' : perfect ? '#ffe89a' : '#ffffff', 0.5);
    fx.glow(cx, cy, perfect || gold ? 36 : 22, '#ffd44f', 0.3);
    if (perfect || gold) { fx.confetti(cx, cy - 4, gold ? 26 : 12); fx.shock(cx, cy, gold ? 46 : 30, '#ffd44f', 0.35); }
    fx.text(cx, cy - 16, gold ? '금빛 배달!' : perfect ? '완벽!' : '배달!', perfect || gold ? '#ffd44f' : '#fff', perfect || gold ? 12 : 10);
    XS.sfx(perfect || gold ? 'perfect' : 'deliver');
    if (gold) this.spawnStars(cx, cy - 8, 4);
    if (h.rem === 0) {
      h.lit = true;
      fx.glow(h.x + h.w / 2, h.top + h.h * 0.6, h.w * 1.1, '#ffb84a', 0.5, 0.6);
      fx.burst(h.x + h.w / 2, h.top + h.h * 0.5, 6, { cols: ['#ff7c8a', '#ffd44f'], kind: U.chance(0.5) ? 'heart' : 'note', min: 12, max: 40, g: -30, life: 1.1 });
    }
    if (this.combo > 0 && this.combo % 5 === 0) {
      XS.sfx('combo');
      fx.text(this.player.x + 10, this.player.y - 24, this.combo + '연속 배달!', '#ff7c8a', 12);
      this.spawnStars(cx, cy - 8, 2);
    }
  };

  // 장난꾸러기 집에 선물을 넣어 버렸을 때
  G.coalHit = function (h) {
    h.fooled = true;
    this.combo = 0;
    this.score = Math.max(0, this.score - 150);
    XS.sfx('deny'); XS.sfx('miss');
    fx.text(h.x + h.def.chimX, h.top - 14, '장난꾸러기 집이었어!', '#b48cff', 10);
    fx.burst(h.x + h.def.chimX, h.top, 12, { cols: ['#2a2438', '#4c318c', '#8c62d8'], min: 20, max: 70, life: 0.7 });
    for (let i = 0; i < 3; i++) this.addBullet('coal', h.x + h.def.chimX, h.top, U.rand(-40, 20), U.rand(-150, -110), { g: 200 });
  };

  G.missHouse = function (h) {
    this.stats.missed += h.rem;
    if (!this.perks.sticky) this.combo = 0;
    XS.sfx('miss');
    fx.text(26, Math.max(40, h.top - 8), '놓쳤다…', '#aab4d8');
  };

  G.setTheme = function (theme) {
    this.bg = new XS.Background(theme, Math.floor(this.dist) + 5);
    fx.flash('#fff', 0.5);
    fx.text(XS.W / 2, 70, THEME_NAME[theme] || '', '#fff', 16);
    XS.sfx('power');
  };

  G.clearThreats = function () {
    for (const e of this.enemies) { e.dead = true; fx.snowPuff(e.x, e.y, 6); }
    this.bullets.length = 0;
    this.windX = 0; this.windY = 0; this.weather.wind = 0;
  };

  G.win = function () {
    this.phase = 'clear'; this.phaseT = 0;
    this.clearThreats();
    this.player.control = false; this.player.autoX = 620; this.player.autoY = 80;
    this.player.inv = 0;
    XS.music.stop(0.3);
    XS.sfx('clear');
    this.events.push('clear');
  };
  G.fail = function (reason) {
    this.phase = 'fail'; this.phaseT = 0; this.failReason = reason;
    this.clearThreats();
    this.player.control = false; this.player.autoX = 90; this.player.autoY = 110;
    XS.music.stop(0.3);
    XS.sfx('fail');
    this.events.push('fail');
  };
  G.onPlayerDead = function () {
    this.phase = 'dead'; this.phaseT = 0; this.failReason = 'dead';
    this.windX = 0; this.windY = 0;
    XS.music.stop(0.3);
    XS.sfx('boom'); XS.sfx('fail');
    this.events.push('dead');
  };
  G.onBossDead = function () {
    if (this.bossQueue.length) {      // 보스 러시: 숨을 돌리고 다음 보스로
      this.player.heal(1); this.bombs = Math.min(5, this.bombs + 1);
      this.phase = 'bossIntro'; this.phaseT = 0; this.clearThreats();
      this.events.push('boss');
    } else this.win();
  };

  // ── 매 프레임 ──
  G.update = function (dt) {
    if (this.hitstop > 0) { this.hitstop -= dt; return; }
    const p = this.player;
    this.t += dt; this.phaseT += dt;
    if (this.comboPop > 0) this.comboPop -= dt;
    if (this.miracleT > 0) this.miracleT -= dt;
    if (this.perks.regen && p.hp < p.maxHp && !p.dead) { this.regenT -= dt; if (this.regenT <= 0) { this.regenT = 25; p.heal(1); XS.sfx('heal'); fx.text(p.x, p.y - 20, '체력 +1', '#ff7c8a'); } }
    if (this.perks.guard && !p.shield && this.guardT > 0) { this.guardT -= dt; if (this.guardT <= 0) { p.shield = true; XS.sfx('power'); } }

    if (this.endless) this.baseSpeed = this.stage.speed + Math.min(50, this.dist / 420);
    const k = this.phase === 'boss' || this.phase === 'bossIntro' ? 0.7 : this.phase === 'clear' ? 1.5 : this.phase === 'dead' || this.phase === 'fail' ? 0.45 : 1;
    this.speed = U.approach(this.speed, this.baseSpeed * k, 70 * dt);
    const dx = this.speed * dt;
    this.dist += dx;

    if (this.phase === 'run') this.director.update(dt);
    p.update(dt);
    if (this.pet) this.pet.update(dt);

    for (const h of this.houses) {
      h.update(dt, dx);
      if (h.dead && this.phase === 'run') {
        if (h.rem > 0) this.missHouse(h);
        else if (h.kind === 'coal' && !h.fooled) { this.addScore(80); this.addStars(1); fx.text(34, h.top - 8, '잘 참았어! +80', '#b48cff'); }
      }
    }
    for (const pr of this.props) {
      pr.update(dt, dx);
      if (pr.hazard && p.control && !p.dead) {
        const r = pr.rect();
        for (const b of p.rects()) if (U.overlap(r, b)) { if (p.hit()) p.vy = -120; break; }
      }
    }
    for (const o of this.presents) o.update(dt);
    for (const o of this.shots) o.update(dt);
    for (const e of this.enemies) {
      e.update(dt, dx);
      if (e.dead || e.noHit || !p.control) continue;
      const r = e.rect();
      for (const b of p.rects()) if (U.overlap(r, b)) { if (p.dashT > 0 && this.perks.dashhit) e.hit(3, 'dash'); else p.hit(); break; }
    }
    if (this.boss && !this.boss.dead) this.boss.update(dt);
    for (const b of this.bullets) {
      b.update(dt, this);
      if (b.dead || !p.control) continue;
      for (const r of p.rects()) {
        if (U.circleRect(b.x, b.y, b.r * 0.8, r)) {
          if (this.miracleT > 0) { b.dead = true; this.pickups.push(new XS.Pickup(this, 'star', b.x, b.y)); }
          else if (p.inv <= 0) { p.hit(); b.dead = true; }
          break;
        }
      }
    }
    for (const o of this.pickups) o.update(dt);

    fx.update(dt, this.speed);
    this.weather.update(dt, this.speed);
    U.sweep(this.houses); U.sweep(this.props); U.sweep(this.presents); U.sweep(this.shots);
    U.sweep(this.enemies); U.sweep(this.bullets); U.sweep(this.pickups);

    // 강화 카드를 고를 때
    if (this.phase === 'run' && p.control && !p.dead) {
      if (!this.endless && !this.perkDone && this.director.progress() >= 0.38) { this.perkDone = true; this.events.push('perk'); }
      if (this.endless && this.dist >= this.nextPerk) { this.nextPerk += 2200; this.events.push('perk'); }
    }

    // 단계 넘어가기
    if (this.phase === 'run' && this.director.done() && this.houses.length === 0) {
      if (this.stats.delivered < this.goal && !XS.cheat) this.fail('quota');
      else if (this.bossQueue.length) { this.phase = 'bossIntro'; this.phaseT = 0; this.clearThreats(); this.events.push('boss'); }
      else this.win();
    }
    if (this.phase === 'clear' && this.phaseT > 2.8 && !this.sentDone) { this.sentDone = true; this.events.push('done'); }
    if ((this.phase === 'dead' || this.phase === 'fail') && this.phaseT > 2.2 && !this.sentDone) { this.sentDone = true; this.events.push('over'); }
  };

  // 선물이 어디쯤 떨어질지 점선으로 보여 준다 (지금 집 위치 기준)
  G.drawGuide = function (g) {
    const p = this.player;
    if (!XS.save.data.settings.guide || !p.control || p.dead || this.miracleT > 0) return;
    if (this.phase !== 'run' && this.phase !== 'boss') return;
    const lob = this.phase === 'boss';
    let x = p.x + (lob ? 10 : 2), y = p.y + (lob ? 2 : 11), vy = lob ? -70 : 30;
    const vx = p.vx * 0.35 + (lob ? 200 : this.speed), step = 0.045;
    g.fillStyle = 'rgba(255,240,160,.8)';
    for (let i = 0; i < 26; i++) {
      vy += 500 * step; x += vx * step; y += vy * step;
      if (y > XS.GROUND - 4) break;
      if (i % 2 === 0 && i > 1) g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  };

  G.draw = function (g) {
    const t = this.t, off = fx.offset(), p = this.player;
    XS.post.ox = off[0]; XS.post.oy = off[1];
    XS.post.wind = this.weather.wind;
    g.save();
    g.translate(off[0], off[1]);
    this.bg.draw(g, this.dist, t);
    this.weather.draw(g, 'far');
    this.bg.drawGround(g, this.dist);
    // 썰매 그림자: 낮게 날수록 짙다
    if (!p.dead && p.y < XS.H) {
      const hgt = U.clamp((XS.GROUND - p.y) / 200, 0, 1);
      g.globalAlpha = 0.22 * (1 - hgt * 0.7);
      XS.px.ell(g, p.x + 8, XS.GROUND + 4, 22 - hgt * 8, 2, '#1a2452');
      g.globalAlpha = 1;
    }
    for (const pr of this.props) if (!pr.hazard) pr.draw(g, t);
    for (const h of this.houses) h.draw(g, t);
    for (const pr of this.props) if (pr.hazard) pr.draw(g, t);
    if (this.boss && !this.boss.dead) XS.drawLit(g, this.boss.rects(), c => this.boss.draw(c));
    for (const e of this.enemies) e.draw(g, t);
    for (const o of this.pickups) o.draw(g);
    this.drawGuide(g);
    for (const o of this.presents) o.draw(g);
    for (const o of this.shots) o.draw(g);
    if (this.pet && !p.dead) this.pet.draw(g);
    if (p.y < XS.H + 40) p.draw(g);
    for (const b of this.bullets) b.draw(g);
    fx.draw(g);
    this.bg.drawFore(g, this.dist);
    this.weather.draw(g, 'near');
    if (this.miracleT > 0) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.07 + 0.03 * Math.sin(t * 10);
      g.fillStyle = '#ffd44f';
      g.fillRect(0, 0, XS.W, XS.H);
      g.restore();
    }
    g.restore();
  };

  G.drawUI = function (c, hideHud) {
    fx.drawTexts(c);
    if (!hideHud) XS.hud.draw(c, this);
    fx.drawFlash(c);
  };
})();
