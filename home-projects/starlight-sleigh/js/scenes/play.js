// 플레이 — 대화 → 출발 → 배달 → (보스) → 결과로 이어지는 한 판의 흐름
(function () {
  const ui = XS.ui, I = XS.input, U = XS.U;
  let game, stage, mode, modeT, dialog, banner, paused, pauseSel, afterTalk, cards = [], cardSel = 1, cardT = 0;
  const PAUSE = ['계속하기', '처음부터 다시', '그만두기'];

  function talk(key, then) {
    const lines = XS.data.story[key];
    afterTalk = then;
    if (!lines) { then(); return; }
    mode = 'talk'; modeT = 0;
    dialog = new XS.Dialog(lines, () => { dialog = null; const f = afterTalk; afterTalk = null; f(); });
  }
  function showBanner(title, sub, time, col) { banner = { title, sub, t: 0, time, col }; }

  function begin() {
    mode = 'ready'; modeT = 0;
    showBanner(stage.id <= 0 ? stage.name : 'STAGE ' + stage.id + '  ' + stage.name, stage.sub, 2.2);
  }

  function toResult(cleared) {
    XS.go('result', {
      stage: stage.id, cleared, reason: game.failReason,
      stats: game.stats, score: game.score, dist: game.dist, goal: game.goal, theme: stage.theme
    });
  }

  XS.scenes.play = {
    enter(p) {
      stage = XS.stageById(p.stage);
      game = new XS.Game(stage);
      this.game = game;
      paused = false; pauseSel = 0; banner = null; dialog = null;
      XS.save.data.stats.plays++;
      XS.music.play(stage.song, { bpm: stage.songBpm });
      if (XS.query.get('skip')) { mode = 'play'; game.start(); return; }
      talk('intro' + stage.id, begin);
    },

    update(dt) {
      if (XS.sm.busy()) return;

      // 일시 정지
      if (paused) {
        pauseSel = ui.nav(pauseSel, PAUSE.length);
        if (I.back() || I.pressed('pause')) { paused = false; XS.sfx('uiBack'); return; }
        if (I.ok()) {
          XS.sfx('uiOk');
          if (pauseSel === 0) paused = false;
          else if (pauseSel === 1) XS.go('play', { stage: stage.id });
          else XS.go(stage.id <= 0 ? 'title' : 'map', { stage: stage.id });
        }
        return;
      }
      if (mode === 'play' && (I.pressed('pause') || I.back()) && (game.phase === 'run' || game.phase === 'boss')) {
        paused = true; pauseSel = 0; XS.sfx('uiOk');
        return;
      }

      // 강화 카드를 고르는 동안은 게임이 멈춘다
      if (mode === 'perk') {
        cardT += dt;
        cardSel = ui.nav(cardSel, cards.length, true);
        if (cardT > 0.5 && I.ok()) { game.applyPerk(cards[cardSel].id); mode = 'play'; XS.sfx('buy'); }
        return;
      }

      modeT += dt;
      if (banner) { banner.t += dt; if (banner.t > banner.time) banner = null; }
      game.update(dt);
      if (dialog) dialog.update(dt);

      if (mode === 'ready' && modeT > 1.6) { mode = 'play'; game.start(); }
      if (mode === 'bossWarn' && modeT > 2.4) {
        talk('boss' + stage.id, () => {
          mode = 'play';
          game.startBoss();
          showBanner(game.boss.name, '선물을 던져 맞히면 더 아파요!', 2, '#ff7c8a');
        });
      }

      // 게임이 알려 오는 일
      while (game.events.length) {
        const ev = game.events.shift();
        if (typeof ev === 'object') { showBanner(ev.banner[0], ev.banner[1], 2.4, ev.banner[2]); continue; }
        if (ev === 'perk') {
          cards = XS.rollPerks(game);
          if (cards.length) { mode = 'perk'; cardSel = Math.min(1, cards.length - 1); cardT = 0; XS.sfx('power'); }
          continue;
        }
        if (ev === 'boss') {
          mode = 'bossWarn'; modeT = 0;
          XS.music.play(stage.bossSong || 'godrest', { bpm: stage.bossBpm });
          XS.sfx('warn');
          showBanner('WARNING', '무언가 다가온다…', 2.3, '#ff5a4a');
        } else if (ev === 'clear') {
          showBanner(stage.boss || stage.rush ? '보스 격파!' : '배달 완료!', '메리 크리스마스!', 2.6, '#7ade84');
        } else if (ev === 'done') {
          if (stage.boss) talk('outro' + stage.id, () => toResult(true));
          else toResult(true);
        } else if (ev === 'fail') {
          showBanner('배달 실패…', '선물을 목표만큼 돌리지 못했어요', 2.2, '#aab4d8');
        } else if (ev === 'dead') {
          showBanner(stage.endless ? '밤이 끝났어요' : '썰매가 떨어졌어요…', '', 2.2, '#aab4d8');
        } else if (ev === 'over') {
          toResult(false);
        }
      }
    },

    draw(g) { game.draw(g); },

    drawUI(c) {
      game.drawUI(c, mode === 'talk' || mode === 'ready');
      if (banner) XS.hud.banner(c, banner.title, banner.sub, banner.t / banner.time, banner.col);
      if (dialog) dialog.draw(c);
      if (mode === 'perk') {
        ui.dim(c, 0.55);
        ui.title(c, '선물 상자를 열었어요!', XS.W / 2, 34, 16, '#ffd44f');
        XS.text(c, '이번 판 동안 쓸 힘을 하나 고르세요', XS.W / 2, 56, { size: 10, align: 'center', color: '#d8e0ff' });
        const k = U.easeOutBack(Math.min(1, cardT * 3));
        cards.forEach((cd, i) => {
          const on = i === cardSel, w = 124, h = 118, x = XS.W / 2 + (i - (cards.length - 1) / 2) * 136 - w / 2, y = 78 - (on ? 6 : 0) + (1 - k) * 40;
          if (ui.hot(x, y, w, h)) cardSel = i;
          ui.panel(c, x, y, w, h, { edge: on ? 'rgba(255,212,79,.95)' : 'rgba(255,255,255,.2)', fill: on ? 'rgba(52,40,96,.95)' : 'rgba(18,22,56,.92)' });
          const s = XS.sprites[cd.icon], sc = s.w > 20 ? 1 : 2;
          ui.spr(c, cd.icon, 0, x + (w - s.w * sc) / 2, y + 14 + (22 - s.h * sc) / 2, { scale: sc });
          XS.text(c, cd.name, x + w / 2, y + 46, { size: 12, align: 'center', color: on ? '#ffd44f' : '#fff' });
          XS.wrap(c, cd.desc, w - 18, 10).forEach((ln, r) => XS.text(c, ln, x + w / 2, y + 66 + r * 12, { size: 10, align: 'center', color: '#c8d0f0' }));
        });
        XS.text(c, '←→ · 마우스 고르기    Space / Enter · 클릭 결정', XS.W / 2, 214, { size: 10, align: 'center', color: '#aeb8e0' });
      }
      if (paused) {
        ui.dim(c, 0.6);
        ui.panel(c, 160, 70, 160, 124);
        ui.title(c, '잠깐 멈춤', XS.W / 2, 80, 16, '#ffd44f');
        PAUSE.forEach((s, i) => { if (ui.hot(176, 112 + i * 20, 128, 16)) pauseSel = i; ui.item(c, s, 176, 112 + i * 20, 128, i === pauseSel); });
        XS.text(c, 'Esc 계속하기', XS.W / 2, 176, { size: 8, align: 'center', color: '#8a94c0' });
      }
    },

    exit() { XS.fx.clear(); }
  };
})();
