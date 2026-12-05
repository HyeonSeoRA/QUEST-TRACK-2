// 미니게임 · 얼음 골짜기 — 끝없이 이어지는 얼음 기둥 사이를 빠져나가며 점수를 쌓는다
// 배달도 방해꾼도 없다. 피하고, 별을 줍고, 멀리 갈수록 점수가 커진다
(function () {
  const U = XS.U, ui = XS.ui, I = XS.input, px = XS.px, fx = XS.fx;
  const THEMES = ['pole', 'space', 'mountain', 'candy', 'dawn', 'harbor'];
  const NAMES = { pole: '북극의 골짜기', space: '별나라 골짜기', mountain: '오로라 골짜기', candy: '사탕 골짜기', dawn: '새벽 골짜기', harbor: '얼음 바다 골짜기' };
  let S, sel = 0, psel = 0, stormCv = null, darkCv = null;

  function reset() {
    const dif = XS.DIFF[2], hp = Math.max(1, 1 + dif.hp);      // 미니게임은 설정과 상관없이 늘 '어려움'
    S = {
      t: 0, dist: 0, x: 100, y: 120, vx: 0, vy: 0,
      hp, maxHp: hp, inv: 0, dashT: 0, dashCd: 0,
      score: 0, mult: 1, stars: 0, passed: 0,
      gates: [], picks: [], nextGate: 240, lastC: 118,
      over: false, overT: 0, newBest: false, earned: 0,
      theme: 0, nextTheme: 1800,
      bg: new XS.Background(THEMES[0], 7), weather: new XS.Weather(1),
      tail: [], spr: XS.sleighSpr(XS.sleigh()),
      tilt: 0, sTilt: 0, stormT: U.rand(9, 18), dark: 0, darkK: 0, bolt: 0, boltT: 1,      // 먹구름: 9~18초 사이 아무 때나 몰려와 앞이 잘 안 보인다
      slowK: 0.7 + 0.3 * dif.bullet,          // 쉬울수록 느리고
      gapBonus: (1 - dif.bullet) * 46,        // 쉬울수록 틈이 넓다
      best: XS.save.data.stats.miniBest || 0
    };
    fx.clear();
    XS.post.snow = 1; XS.post.wind = 0;
    sel = 0;
    fx.text(XS.W / 2, 96, '출발!', '#ffd44f', 20);
    fx.shock(S.x, S.y, 70, '#ffd44f', 0.5);
  }

  const speed = () => (150 + Math.min(160, S.dist / 50)) * S.slowK;

  function spawnGate() {
    const h = Math.max(44, Math.max(48, 66 - S.passed * 0.4) + S.gapBonus);
    const c = U.clamp(S.lastC + U.rand(-22, 22),      // 앞 틈과 높이 차이를 작게 — 부드럽게 이어서 지나갈 수 있다
      30 + h / 2, 214 - h / 2);
    const x = XS.W + 20;
    S.gates.push({ x, c, h, w: 22, passed: false });
    // 틈 한가운데의 별, 그리고 앞 틈에서 이어지는 별 길
    S.picks.push({ x: x + 11, y: c, kind: 'star' });
    for (let i = 1; i <= 2; i++) S.picks.push({ x: x - i * 44, y: U.lerp(c, S.lastC, i / 3), kind: 'star' });
    if (S.passed > 0 && S.passed % 9 === 0 && S.hp < S.maxHp) S.picks.push({ x: x + 11, y: c - 14, kind: 'cookie' });
    S.lastC = c;
  }

  function rectsOf(g) {
    const top = g.c - g.h / 2, bot = g.c + g.h / 2;
    return [
      { x: g.x, y: -20, w: g.w, h: top - 10 + 20 }, { x: g.x + 7, y: top - 10, w: 8, h: 8 },         // 위 기둥과 그 끝
      { x: g.x, y: bot + 10, w: g.w, h: 300 }, { x: g.x + 7, y: bot + 2, w: 8, h: 8 }                // 아래 기둥과 그 끝
    ];
  }

  function hit() {
    if (S.inv > 0 || XS.cheat) return;
    S.hp--; S.inv = 1.7; S.mult = 1;
    XS.sfx('hurt'); fx.shake(4, 0.3); fx.flash('#d83a48', 0.18);
    fx.burst(S.x, S.y, 14, { cols: ['#c4ecff', '#fff', '#84c8f0'], min: 30, max: 110, life: 0.6 });
    fx.shock(S.x, S.y, 40, '#ff7c8a', 0.35);
    if (S.hp <= 0) gameOver();
  }

  function gameOver() {
    S.over = true; S.overT = 0;
    const sv = XS.save.data, score = Math.floor(S.score);
    S.newBest = score > S.best;
    sv.stats.miniBest = Math.max(S.best, score);
    S.earned = Math.round((Math.floor(score / 40) + S.stars) * XS.DIFF[2].star);
    sv.stars += S.earned;
    XS.save.commit();
    XS.ach.check(null);
    XS.music.stop(0.3);
    XS.sfx('boom'); XS.sfx('fail');
  }

  XS.scenes.minigame = {
    enter() { reset(); XS.music.play('jingle', { bpm: 208 }); },

    update(dt) {
      if (XS.sm.busy()) return;
      S.t += dt;
      if (S.over) {
        S.overT += dt;
        fx.update(dt, 20);
        S.weather.update(dt, 20);
        if (S.overT > 1) {
          sel = ui.nav(sel, 2);
          if (I.ok()) { XS.sfx('uiOk'); if (sel === 0) { reset(); XS.music.play('jingle', { bpm: 208 }); } else XS.go('title'); }
          if (I.pressed('retry')) { reset(); XS.music.play('jingle', { bpm: 208 }); }
        }
        if (I.back()) XS.go('title');
        return;
      }
      // 잠깐 멈춤 (Esc / P)
      if (S.paused) {
        psel = ui.nav(psel, 2);
        if (I.back() || I.pressed('pause')) { S.paused = false; XS.sfx('uiBack'); return; }
        if (I.ok()) { XS.sfx('uiOk'); S.paused = false; if (psel === 1) gameOver(); }
        return;
      }
      if (I.back() || I.pressed('pause')) { S.paused = true; psel = 0; XS.sfx('uiOk'); return; }

      const sp = speed(), dx = sp * dt;
      S.dist += dx;
      S.score += (dx / 10) * S.mult;
      if (S.inv > 0) S.inv -= dt;
      if (S.dashCd > 0) S.dashCd -= dt;

      // 움직임
      let ax = I.axisX(), ay = I.axisY();
      if (ax && ay) { ax *= 0.7071; ay *= 0.7071; }
      if (I.pressed('dash') && S.dashCd <= 0) {
        S.dashT = 0.2; S.dashCd = 1.4; S.inv = Math.max(S.inv, 0.36);
        S.ddx = ax || ay ? ax : 1; S.ddy = ay;
        XS.sfx('dash'); fx.shock(S.x, S.y, 26, '#c4ecff', 0.3);
      }
      if (S.dashT > 0) { S.dashT -= dt; S.vx = S.ddx * 440; S.vy = S.ddy * 440; }
      else { S.vx = U.approach(S.vx, ax * 137, 1700 * dt); S.vy = U.approach(S.vy, ay * 150, 1900 * dt); }
      S.x = U.clamp(S.x + S.vx * dt, 24, 230);
      S.y = U.clamp(S.y + S.vy * dt, 20, XS.GROUND - 14);
      // 루돌프는 가는 쪽으로 먼저 기울고, 썰매는 늦게 따라온다
      S.tilt += (U.clamp(S.vy / 150, -1, 1) - S.tilt) * Math.min(1, dt * 10);
      S.sTilt += (S.tilt - S.sTilt) * Math.min(1, dt * 4);
      for (const pt of S.tail) pt[0] -= sp * 1.1 * dt;
      S.tail.push([S.x - 13, S.y + 7]);
      if (S.tail.length > 24) S.tail.shift();
      if (sp > 210 && Math.random() < 0.35) fx.add({ x: XS.W + 4, y: U.rand(10, XS.GROUND - 6), vx: -sp * 2.4, life: 0.5, col: 'rgba(255,255,255,.45)', size: 1 });   // 빠를 때 스치는 속도선
      if (Math.random() < 0.4) fx.add({ x: S.x - 14, y: S.y + 8, vx: -sp * 0.6, vy: U.rand(-6, 10), life: 0.5, col: U.pick(['#ffd44f', '#fff', '#c4ecff']), kind: U.chance(0.3) ? 'spark' : 'px' });

      // 기둥
      if (S.dist >= S.nextGate) { spawnGate(); S.nextGate = S.dist + Math.max(100, 132 - S.passed * 0.5) + S.gapBonus * 0.5; }
      const body = [{ x: S.x - 10, y: S.y - 3, w: 20, h: 9 }, { x: S.x + 19, y: S.y - 3, w: 12, h: 7 }];
      for (const g of S.gates) {
        g.x -= dx;
        if (!g.passed && g.x + g.w < S.x - 12) {
          g.passed = true; S.passed++;
          // 기둥 끝을 스치듯 지나가면 보너스
          const near = Math.min(S.y - (g.c - g.h / 2), (g.c + g.h / 2) - S.y);
          if (near < 13 && S.inv <= 0) {
            const bonus = Math.round(30 * S.mult);
            S.score += bonus;
            XS.sfx('combo');
            fx.text(S.x + 10, S.y + (S.y < g.c ? 16 : -30), '아슬아슬! +' + bonus, '#ff7c8a', 12);
            fx.glow(S.x + 10, S.y, 30, '#ff7c8a', 0.25);
          }
          S.mult = Math.min(5, S.mult + 0.1);
          S.score += 20 * S.mult;
          XS.sfx('star');
          fx.text(S.x + 10, S.y - 20, '+' + Math.round(20 * S.mult), '#c4ecff');
          if (S.passed % 10 === 0) { XS.sfx('combo'); fx.text(XS.W / 2, 70, S.passed + '번째 틈 통과!', '#ffd44f', 14); fx.shock(S.x, S.y, 60, '#ffd44f', 0.4); }
        }
        if (g.x < 300 && g.x > -30) for (const r of rectsOf(g)) for (const b of body) if (U.overlap(r, b)) { hit(); S.vy = S.y < g.c ? 120 : -120; }
        if (g.x < -40) g.dead = true;
      }
      U.sweep(S.gates);

      // 줍는 것
      for (const o of S.picks) {
        const d = U.dist(o.x, o.y, S.x + 8, S.y);
        if (d < 34) { o.x += (S.x + 8 - o.x) * Math.min(1, dt * 9); o.y += (S.y - o.y) * Math.min(1, dt * 9); }
        else o.x -= dx;
        if (d < 13) {
          o.dead = true;
          if (o.kind === 'star') { S.stars++; S.score += 10 * S.mult; XS.sfx('star'); fx.add({ x: o.x, y: o.y, kind: 'glow', r1: 14, col: '#ffd44f', life: 0.2 }); }
          else { S.hp = Math.min(S.maxHp, S.hp + 1); XS.sfx('heal'); fx.text(o.x, o.y - 10, '체력 +1', '#ff7c8a'); }
        }
        if (o.x < -14) o.dead = true;
      }
      U.sweep(S.picks);

      // 먹구름
      if (XS.query.get('storm')) S.dark = Math.max(S.dark, 3);      // 점검용: 주소에 ?storm=1 을 붙이면 먹구름이 계속 낀다
      if (S.dark > 0) {
        S.dark -= dt;
        S.darkK = U.approach(S.darkK, S.dark > 0.9 ? 1 : 0, dt * 1.3);
        if (S.bolt > 0) S.bolt -= dt;
        S.boltT -= dt;
        if (S.boltT <= 0 && S.dark > 1) { S.boltT = U.rand(1.6, 2.6); S.bolt = 0.2; XS.sfx('thunder'); }     // 번개 (소리와 구름 번쩍임뿐, 앞은 안 보인다)
        if (S.dark <= 0) { S.darkK = 0; S.stormT = U.rand(9, 18); }
      } else {
        S.stormT -= dt;
        if (S.stormT <= 0) {
          S.dark = 4; S.boltT = 1.8; S.bolt = 0;
          XS.sfx('wind'); XS.sfx('charge');
          fx.text(XS.W / 2, 60, '먹구름이 몰려온다!', '#c8ced8', 14);
        }
      }

      // 풍경이 바뀐다
      if (S.dist >= S.nextTheme) {
        S.nextTheme += 1800;
        S.theme = (S.theme + 1) % THEMES.length;
        S.bg = new XS.Background(THEMES[S.theme], Math.floor(S.dist));
        fx.flash('#fff', 0.4); XS.sfx('power');
        fx.text(XS.W / 2, 60, NAMES[THEMES[S.theme]], '#fff', 16);
      }
      fx.update(dt, sp);
      S.weather.update(dt, sp);
    },

    draw(g) {
      const t = S.t, off = fx.offset();
      XS.post.ox = off[0]; XS.post.oy = off[1];
      g.save();
      g.translate(off[0], off[1]);
      S.bg.draw(g, S.dist, t);
      S.weather.draw(g, 'far');
      S.bg.drawGround(g, S.dist);

      // 얼음 기둥
      for (const q of S.gates) {
        const x = Math.round(q.x), top = Math.round(q.c - q.h / 2), bot = Math.round(q.c + q.h / 2), w = q.w;
        for (const [y0, y1, tip] of [[-4, top - 10, top], [bot + 10, XS.GROUND + 4, bot]]) {
          px.rect(g, x - 1, y0, w + 2, y1 - y0, '#243262');
          px.rect(g, x, y0, w, y1 - y0, '#84c8f0');
          px.rect(g, x, y0, 6, y1 - y0, '#c4ecff');
          px.rect(g, x + w - 6, y0, 6, y1 - y0, '#5ca0dc');
          px.rect(g, x + 3, y0, 1, y1 - y0, '#ffffff');
          for (let yy = y0 + 5 + (Math.round(q.c) % 7); yy < y1 - 3; yy += 13) {      // 얼음 결과 금
            px.rect(g, x + 7, yy, 9, 1, '#a8dcf8');
            px.rect(g, x + 16, yy + 2, 5, 1, '#4c8cc8');
            px.rect(g, x + 10, yy + 5, 1, 4, '#dff4ff');
          }
          if (tip !== top) { px.rect(g, x + 7, tip + 2, 8, 2, '#ffffff'); px.rect(g, x + 5, tip + 4, 3, 1, '#ffffff'); }     // 아래 기둥 끝에 쌓인 눈
          const base = tip === top ? y1 : y0;
          px.tri(g, x - 1, base, x + w, base, x + 11, tip, '#243262');
          px.tri(g, x + 1, base, x + w - 2, base, x + 11, tip + (tip === top ? -2 : 2), '#84c8f0');
          px.tri(g, x + 1, base, x + 8, base, x + 11, tip + (tip === top ? -2 : 2), '#c4ecff');
          XS.light(x + 11, tip, 16, 16, '#84c8f0', 0.5);
        }
        XS.light(x + 11, q.c, 20, q.h * 0.7, '#c4ecff', q.passed ? 0.05 : 0.14);
      }
      for (const o of S.picks) {
        if (o.kind === 'star') { XS.spr(g, 'star', Math.floor(t * 6), o.x - 4, o.y - 4); XS.light(o.x, o.y, 9, 9, '#ffd44f', 0.4); }
        else { XS.spr(g, 'cookie', 0, o.x - 4, o.y - 4); XS.light(o.x, o.y, 12, 12, '#ff7c8a', 0.4); }
      }

      // 썰매
      if (!S.over || S.overT < 0.1) {
        const x = Math.round(S.x), y = Math.round(S.y), bob = Math.round(Math.sin(t * 5) * 1.2);
        if (S.tail.length > 3) XS.ribbon(S.tail, '#ffc860', 3);
        if (!(S.inv > 0 && S.dashT <= 0 && Math.floor(t * 20) % 2 === 0)) {
          const lead = Math.round(S.tilt * 8), ang = S.tilt * 0.4;
          px.line(g, x + 12, y - 2 + bob + Math.round(Math.sin(S.sTilt * 0.4) * 12), x + 26, y - 1 + lead, '#5a3626');
          XS.drawTilt(g, 'reindeer', Math.floor(t * 12) % 4, x + 27, y - 1 + Math.round(Math.sin(t * 5 + 1.2) * 1.5) + lead, ang);
          XS.drawTilt(g, S.spr, 0, x, y - 1 + bob, S.sTilt * 0.4);
          XS.light(x + 38, y - 4 + lead + Math.round(Math.sin(ang) * 11), 16, 16, '#ff5a4a', 0.75);
          XS.light(x + 60, y - 2, 46, 20, '#ff8a6a', 0.12);
        }
      }
      fx.draw(g);
      S.bg.drawFore(g, S.dist);
      S.weather.draw(g, 'near');
      g.restore();
    },

    drawUI(c) {
      // 먹구름: 화면이 까맣게 덮이고 썰매 둘레만 보인다
      if (S.darkK > 0 && !S.over) {
        if (!stormCv) {
          stormCv = px.canvas(XS.W, XS.H);
          const g = stormCv.getContext('2d');
          for (let i = 0; i < 34; i++) {
            const x = (i * 97) % XS.W, y = (i * 53) % XS.H, r = 50 + (i % 5) * 16;
            const gr = g.createRadialGradient(x, y, 0, x, y, r);
            gr.addColorStop(0, 'rgba(58,64,86,.55)'); gr.addColorStop(1, 'rgba(58,64,86,0)');
            g.fillStyle = gr;
            for (const ox of [0, -XS.W, XS.W]) { g.setTransform(1, 0, 0, 1, ox, 0); g.fillRect(x - r, y - r, r * 2, r * 2); }
          }
          g.setTransform(1, 0, 0, 1, 0, 0);
        }
        // 어둠을 따로 그린 뒤 썰매 둘레만 동그랗게 뚫는다. 그 밖은 기둥도 별도 거의 안 보인다
        if (!darkCv) darkCv = px.canvas(XS.W, XS.H);
        const d = darkCv.getContext('2d');
        d.globalCompositeOperation = 'source-over';
        d.globalAlpha = 1;
        d.fillStyle = '#04050c';
        d.fillRect(0, 0, XS.W, XS.H);
        const ox = -((S.t * 40) % XS.W);
        d.drawImage(stormCv, ox, 0); d.drawImage(stormCv, ox + XS.W, 0);
        if (S.bolt > 0.12) { d.globalAlpha = 0.12; d.fillStyle = '#dfe8ff'; d.fillRect(0, 0, XS.W, XS.H); d.globalAlpha = 1; }   // 번개: 구름만 살짝 밝아진다
        const hx = S.x + 30, hy = S.y, R = 170;      // 또렷한 범위는 반지름 80쯤, 그 바깥은 아주 희미하게
        const hole = d.createRadialGradient(hx, hy, 0, hx, hy, R);
        hole.addColorStop(0, 'rgba(0,0,0,1)'); hole.addColorStop(0.44, 'rgba(0,0,0,.95)'); hole.addColorStop(0.6, 'rgba(0,0,0,.2)'); hole.addColorStop(1, 'rgba(0,0,0,0)');
        d.globalCompositeOperation = 'destination-out';
        d.fillStyle = hole;
        d.fillRect(hx - R, hy - R, R * 2, R * 2);
        c.globalAlpha = 0.985 * S.darkK;
        c.drawImage(darkCv, 0, 0);
        c.globalAlpha = 1;
      }
      fx.drawTexts(c);
      for (let i = 0; i < S.maxHp; i++) ui.spr(c, 'heart', i < S.hp ? 0 : 1, 8 + i * 11, 8);
      const dr = 1 - U.clamp(S.dashCd / 1.4, 0, 1);
      ui.bar(c, 8, 22, 40, 3, dr, dr >= 1 ? '#5cc8f2' : '#3c5c90');
      XS.text(c, 'Shift 질주', 52, 18, { size: 10, color: dr >= 1 ? '#c4ecff' : '#6a7090' });

      ui.title(c, U.fmt(S.score), XS.W / 2, 4, 20, '#fff');
      XS.text(c, 'x' + S.mult.toFixed(1), XS.W / 2 + 4 + XS.textW(c, U.fmt(S.score), 20, true) / 2, 12, { size: 12, color: S.mult >= 3 ? '#ff7c8a' : '#ffd44f', outline: '#1a1423' });
      XS.text(c, U.fmt(S.dist / 10) + ' m  ·  틈 ' + S.passed, XS.W / 2, 28, { size: 10, align: 'center', color: '#c4ecff' });
      XS.text(c, '최고 ' + U.fmt(Math.max(S.best, S.score)), XS.W - 8, 6, { size: 10, align: 'right', color: S.score > S.best && S.best > 0 ? '#ff7c8a' : '#aeb8e0' });
      ui.spr(c, 'star', 0, XS.W - 17, 20);
      XS.text(c, S.stars, XS.W - 20, 20, { size: 10, align: 'right', color: '#ffd44f' });
      if (S.t < 6 && !S.over) XS.text(c, '방향키로 얼음 기둥 사이를 빠져나가세요. 먹구름이 불쑥 몰려와요', XS.W / 2, XS.H - 20, { size: 10, align: 'center', color: '#fff', alpha: Math.min(1, 6 - S.t), outline: '#1a1423' });
      fx.drawFlash(c);

      if (S.paused && !S.over) {
        ui.dim(c, 0.6);
        ui.panel(c, 160, 84, 160, 100);
        ui.title(c, '잠깐 멈춤', XS.W / 2, 94, 16, '#ffd44f');
        ['계속하기', '그만두기'].forEach((s, i) => { if (ui.hot(176, 124 + i * 20, 128, 16)) psel = i; ui.item(c, s, 176, 124 + i * 20, 128, i === psel); });
      }
      if (S.over) {
        const k = U.easeOut(Math.min(1, S.overT * 2.5));
        ui.dim(c, 0.55 * k);
        c.globalAlpha = k;
        ui.panel(c, 130, 50 + (1 - k) * 20, 220, 170);
        ui.title(c, '얼음 골짜기 기록', XS.W / 2, 60, 16, '#ffd44f');
        ui.title(c, U.fmt(S.score), XS.W / 2, 84, 24, '#fff');
        if (S.newBest && Math.floor(S.overT * 3) % 2 === 0) XS.text(c, '새 기록!', XS.W / 2, 112, { size: 12, align: 'center', color: '#ff7c8a' });
        else XS.text(c, '최고 ' + U.fmt(Math.max(S.best, S.score)), XS.W / 2, 112, { size: 10, align: 'center', color: '#aeb8e0' });
        XS.text(c, U.fmt(S.dist / 10) + ' m  ·  틈 ' + S.passed + '개  ·  별 ' + S.stars, XS.W / 2, 128, { size: 10, align: 'center', color: '#c4ecff' });
        XS.text(c, '얻은 별  +' + S.earned, XS.W / 2, 142, { size: 12, align: 'center', color: '#ffd44f' });
        ['다시 달리기', '타이틀로'].forEach((s, i) => { if (S.overT > 1 && ui.hot(160, 164 + i * 20, 160, 16)) sel = i; ui.item(c, s, 160, 164 + i * 20, 160, S.overT > 1 && i === sel); });
        c.globalAlpha = 1;
      }
    },

    exit() { fx.clear(); }
  };
})();
