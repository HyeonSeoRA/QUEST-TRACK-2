// 게임 중 화면 표시 — 체력, 기적 게이지, 능력 칸, 배달 수, 점수, 연속 배달, 보스 체력
(function () {
  const U = XS.U, ui = XS.ui;

  // 아래쪽 능력 칸 하나 (아이콘 + 키 이름 + 채워지는 대기 시간)
  function slot(c, x, y, spr, key, ratio, count) {
    const ready = ratio >= 1 && count !== 0;
    ui.panel(c, x, y, 22, 22, { r: 4, fill: ready ? 'rgba(30,38,90,.85)' : 'rgba(14,16,40,.8)', edge: ready ? 'rgba(255,212,79,.8)' : 'rgba(255,255,255,.15)', shine: false });
    const s = XS.sprites[spr];
    c.globalAlpha = ready ? 1 : 0.4;
    ui.spr(c, spr, 0, x + (22 - s.w) / 2, y + (22 - s.h) / 2);
    c.globalAlpha = 1;
    if (ratio < 1) { c.fillStyle = 'rgba(92,200,242,.55)'; c.fillRect(x + 2, y + 20 - Math.round(18 * ratio), 18, 1); c.fillStyle = 'rgba(0,0,10,.45)'; c.fillRect(x + 1, y + 1, 20, Math.round(20 * (1 - ratio))); }
    XS.text(c, key, x + 11, y + 23, { size: 10, align: 'center', color: ready ? '#ffd44f' : '#7a84b0' });
    if (count != null) XS.text(c, 'x' + count, x + 21, y - 3, { size: 10, align: 'right', color: count ? '#fff' : '#7a84b0', outline: '#1a1423' });
  }

  XS.hud = {
    draw(c, g) {
      const p = g.player, st = g.stats;

      // 글자가 잘 읽히게 깔아 주는 반투명 바탕판
      const plate = { fill: 'rgba(8,12,36,.42)', edge: 'rgba(255,255,255,.1)', shine: false, r: 5 };
      ui.panel(c, 3, 3, Math.max(126, p.maxHp * 11 + 26), 28, plate);
      ui.panel(c, XS.W - 76, 3, 73, 28, plate);
      ui.panel(c, 178, 3, 124, 24, plate);
      if (p.hp === 1 && p.maxHp > 1 && Math.floor(XS.time * 3) % 2 === 0) XS.light(12, 12, 14, 14, '#ff5a4a', 0.5);

      // 체력
      for (let i = 0; i < p.maxHp; i++) ui.spr(c, 'heart', i < p.hp ? 0 : 1, 8 + i * 11, 8);

      if (g.revives > 0) XS.text(c, '+' + g.revives, 10 + p.maxHp * 11, 6, { size: 10, color: '#ffd44f' });

      // 기적 게이지
      const full = g.gauge >= 100, on = g.miracleT > 0;
      ui.spr(c, 'bell', 0, 8, 21);
      ui.bar(c, 20, 24, 62, 5, on ? g.miracleT / g.miracleMax : g.gauge / 100, on ? '#ff7c8a' : full ? (Math.floor(XS.time * 6) % 2 ? '#fff' : '#ffd44f') : '#ffd44f');
      if (full && !on) XS.text(c, 'C 기적!', 86, 21, { size: 10, color: Math.floor(XS.time * 4) % 2 ? '#ffd44f' : '#fff' });

      // 도움 상자 남은 시간, 고른 강화 카드
      let px = 8;
      const pw = (spr, ratio) => { ui.spr(c, spr, 0, px, 34); if (ratio != null) ui.bar(c, px, 46, 11, 2, ratio, '#7ade84'); px += 15; };
      if (p.magnetT > 0) pw('pw_magnet', p.magnetT / 12);
      if (p.tripleT > 0) pw('pw_triple', p.tripleT / 12);
      if (p.shield) pw('pw_shield');
      let ky = 52;
      for (const pk of XS.data.perks) if (g.perks[pk.id]) { XS.text(c, '◆ ' + pk.name + (g.perks[pk.id] > 1 ? ' x' + g.perks[pk.id] : ''), 8, ky, { size: 10, color: '#c4ecff', alpha: 0.85 }); ky += 11; }

      // 왼쪽 아래: 능력 칸
      if (g.phase === 'run' || g.phase === 'boss') {
        const y = XS.H - 40;
        slot(c, 8, y, 'miniSleigh', 'Shift', 1 - U.clamp(p.dashCd / p.dashMax, 0, 1));
        slot(c, 36, y, 'bell', 'E', 1 - U.clamp(p.bellCd / p.bellMax, 0, 1));
        slot(c, 64, y, 'pw_bomb', 'Q', 1, g.bombs);
      }

      // 가운데 위: 배달 수와 진행 막대
      if (g.stage.rush) {
        XS.text(c, '보스 러시  ' + Math.max(1, g.bossNo) + ' / ' + g.stage.rush.length, 240, 6, { size: 12, align: 'center', color: '#ff7c8a', outline: '#1a1423' });
      } else if (!g.endless) {
        const goal = g.goal, okGoal = st.delivered >= goal;
        ui.spr(c, 'present', 0, 186, 7);
        XS.text(c, st.delivered + ' / ' + g.director.total, 198, 6, { size: 12, color: okGoal ? '#7ade84' : '#fff' });
        XS.text(c, okGoal ? '목표 달성!' : '목표 ' + goal, 252, 8, { size: 10, color: okGoal ? '#7ade84' : '#ffd44f' });
        const prog = g.phase === 'boss' || g.phase === 'bossIntro' ? 1 : g.director.progress();
        ui.bar(c, 186, 21, 108, 3, prog, '#c4ecff');
        ui.spr(c, 'miniSleigh', 0, 182 + Math.round(108 * prog) - 4, 17);
      } else {
        XS.text(c, U.fmt(g.dist / 10) + ' m', 240, 6, { size: 14, align: 'center', color: '#c4ecff', outline: '#1a1423' });
        ui.spr(c, 'present', 1, 216, 23);
        XS.text(c, st.delivered, 228, 22, { size: 10, color: '#fff' });
      }

      // 오른쪽 위: 점수와 별
      XS.text(c, U.fmt(g.score), XS.W - 8, 6, { size: 12, align: 'right', color: '#fff' });
      ui.spr(c, 'star', 0, XS.W - 17, 20);
      XS.text(c, Math.floor(st.stars), XS.W - 20, 20, { size: 10, align: 'right', color: '#ffd44f' });

      // 연속 배달
      if (g.combo >= 2) {
        const pop = g.comboPop > 0 ? 1 + g.comboPop * 2 : 1;
        XS.text(c, g.combo + '연속', XS.W - 8, 36, { size: Math.round(14 * pop), align: 'right', color: g.combo >= 10 ? '#ff7c8a' : '#ffd44f', outline: '#1a1423' });
        ui.bar(c, XS.W - 50, 54, 42, 2, Math.min(1, g.combo / 20), '#ff7c8a');
      }

      // 보스 체력
      if (g.boss && g.boss.state !== 'enter' && !g.boss.dead) {
        const b = g.boss, w = 220, x = (XS.W - w) / 2, y = XS.H - 20;
        XS.text(c, b.name, XS.W / 2, y - 13, { size: 10, align: 'center', color: '#ffd0c8', outline: '#1a1423' });
        ui.bar(c, x, y, w, 6, b.hp / b.maxHp, b.enraged ? '#ff5a4a' : '#d83a48', { back: '#3a1c30' });
        c.fillStyle = '#1a1423'; c.fillRect(x + w / 2, y, 1, 6);
      }

      // 기적 중 알림
      if (on) XS.text(c, '크리스마스의 기적!', XS.W / 2, 34, { size: 12, align: 'center', color: Math.floor(XS.time * 8) % 2 ? '#ffd44f' : '#fff', outline: '#7a1f38' });

      // 첫 스테이지 조작 안내
      if (g.stage.tutorial && g.phase === 'run' && g.t < 18) {
        const a = g.t > 16 ? (18 - g.t) / 2 : Math.min(1, g.t);
        c.globalAlpha = a;
        ui.panel(c, 104, XS.H - 46, 352, 36);
        XS.text(c, '방향키 이동    Space 선물    X 빛탄    Shift 질주', 280, XS.H - 42, { size: 10, align: 'center', color: '#fff' });
        XS.text(c, 'E 종 울리기(탄 지우기)    Q 폭죽 폭탄    C 기적', 280, XS.H - 28, { size: 10, align: 'center', color: '#ffd44f' });
        c.globalAlpha = 1;
      }
    },

    // 가운데에 크게 뜨는 띠 글자
    banner(c, title, sub, k, col) {
      const w = XS.W, y = 100;
      const open = U.easeOut(Math.min(1, k * 4)) * (k > 0.85 ? Math.max(0, (1 - k) / 0.15) : 1);
      const h = Math.round(44 * open);
      if (h < 2) return;
      const gr = c.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, 'rgba(8,10,34,0)'); gr.addColorStop(0.2, 'rgba(8,10,34,.85)'); gr.addColorStop(0.8, 'rgba(8,10,34,.85)'); gr.addColorStop(1, 'rgba(8,10,34,0)');
      c.fillStyle = gr;
      c.fillRect(0, y + 22 - h / 2, w, h);
      c.globalAlpha = 0.8;
      c.fillStyle = col || '#ffd44f';
      c.fillRect(w * 0.2, y + 22 - h / 2, w * 0.6, 1); c.fillRect(w * 0.2, y + 21 + h / 2, w * 0.6, 1);
      c.globalAlpha = 1;
      if (open > 0.8) {
        ui.title(c, title, w / 2, y + 6, 20, col || '#ffd44f');
        if (sub) XS.text(c, sub, w / 2, y + 30, { size: 10, align: 'center', color: '#d8e0ff' });
      }
    }
  };
})();
