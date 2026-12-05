// 결과 — 한 판의 성적을 세어 보여 주고, 별과 기록을 저장한다
(function () {
  const U = XS.U, ui = XS.ui, I = XS.input;
  let R, back, t, sel, items, rank, earned, isBest, gotAch, firstEnding, newMedals = [], popN = 0;

  function rankOf(r) {
    if (!r.cleared) return 0;
    const ratio = r.stats.total ? r.stats.delivered / r.stats.total : 1;
    if (ratio >= 0.9 && r.stats.hits <= 1) return 3;
    if (ratio >= 0.72) return 2;
    return 1;
  }

  XS.scenes.result = {
    enter(p) {
      // 점검용: 주소로 바로 들어오면 보기용 성적을 채운다
      if (!p.stats) p = { stage: p.stage || 1, cleared: true, reason: '', score: 12340, dist: 0, goal: 12, theme: 'village', stats: { delivered: 22, perfect: 9, total: 25, missed: 3, wasted: 4, kills: 14, hits: 1, stars: 0, maxCombo: 12 } };
      R = p; t = 0; sel = 0; popN = 0;
      R.endless = R.stage === 0; R.side = R.stage <= 0;
      back = new ui.Backdrop(R.theme || 'village', 41);
      const sv = XS.save.data, st = R.stats;
      rank = rankOf(R);
      earned = Math.round((st.stars + (R.cleared ? rank * 20 : 0) + (R.endless ? Math.floor(R.dist / 200) : 0) + (R.stage === -1 && R.cleared ? 100 : 0)) * XS.dif().star);
      sv.stars += earned;
      sv.stats.delivered += st.delivered; sv.stats.perfect += st.perfect; sv.stats.kills += st.kills;
      isBest = false; firstEnding = false;
      if (R.endless) {
        isBest = R.score > sv.stats.endlessBest;
        sv.stats.endlessBest = Math.max(sv.stats.endlessBest, R.score);
        sv.stats.endlessDist = Math.max(sv.stats.endlessDist, Math.floor(R.dist / 10));
      } else if (R.cleared) {
        const old = XS.save.stage(R.stage);
        isBest = R.score > old.best;
        if (R.stage === 6 && !sv.seenEnding) firstEnding = true;
        if (R.stage === 12 && !sv.seenEnding2) firstEnding = true;
        sv.stages[R.stage] = { cleared: true, rank: Math.max(old.rank, rank), best: Math.max(old.best, R.score), combo: Math.max(old.combo, st.maxCombo) };
      }
      // 도전 메달: 처음 딴 것마다 별 15개
      newMedals = [];
      if (R.cleared && R.stage > 0) {
        const had = (sv.medals[R.stage] || [false, false, false]).slice();
        XS.medals(R.stage).forEach((m, i) => { if (m.test(st) && !had[i]) { had[i] = true; newMedals.push(i); sv.stars += 15; earned += 15; } });
        sv.medals[R.stage] = had;
      }
      XS.save.commit();
      gotAch = XS.ach.check({ cleared: R.cleared, endless: R.endless, stats: st, stage: R.stage });

      const hasNext = R.cleared && R.stage > 0 && R.stage < XS.data.stages.length;
      items = [];
      if (firstEnding) items.push({ label: '이야기의 끝으로', go: () => XS.go('ending', { part: R.stage === 12 ? 2 : 1 }) });
      else if (hasNext) items.push({ label: '다음 스테이지', go: () => XS.go('play', { stage: R.stage + 1 }) });
      items.push({ label: '다시 하기', go: () => XS.go('play', { stage: R.stage }) });
      items.push({ label: '상점', go: () => XS.go('shop', { from: R.side ? 'title' : 'map' }) });
      items.push({ label: R.side ? '타이틀로' : '지도로', go: () => XS.go(R.side ? 'title' : 'map', { stage: R.stage }) });
      XS.music.play(R.cleared || R.endless ? 'joy' : 'silent');
    },

    update(dt) {
      t += dt;
      // 별이 하나씩 켜질 때마다 소리
      while (!R.endless && popN < rank && t > 0.5 + popN * 0.35) { popN++; XS.sfx(popN === 3 ? 'perfect' : 'deliver'); }
      back.update(dt, 10);
      if (XS.sm.busy()) return;
      if (t < 2.2) { if (I.ok()) t = 2.2; return; }      // 세는 동안 누르면 바로 끝까지
      sel = ui.nav(sel, items.length);
      if (I.ok()) { XS.sfx('uiOk'); items[sel].go(); }
      if (I.pressed('retry')) XS.go('play', { stage: R.stage });
    },

    draw(g) {
      back.draw(g);
      g.fillStyle = 'rgba(6,8,30,.55)';
      g.fillRect(0, 0, XS.W, XS.H);
    },

    drawUI(c) {
      const st = R.stats, k = U.clamp(t / 1.6, 0, 1), cnt = v => Math.floor(v * U.easeOut(k));
      const good = R.cleared || R.endless;
      ui.panel(c, 40, 14, 400, 242);
      ui.title(c, R.endless ? '끝없는 밤 — 기록' : R.cleared ? (R.stage === -1 ? '보스 러시 완주!' : '배달 완료!') : '배달 실패…', XS.W / 2, 22, 20, good ? '#ffd44f' : '#aab4d8');
      const stage = XS.stageById(R.stage);
      let sub = stage.name;
      if (!good) sub = R.reason === 'quota' ? '선물이 모자랐어요 — 목표 ' + R.goal + '개 중 ' + st.delivered + '개' : '썰매가 떨어졌어요. 상점에서 썰매를 튼튼하게 해 보세요';
      XS.text(c, sub, XS.W / 2, 48, { size: 10, align: 'center', color: '#d8e0ff' });

      // 별 등급
      if (!R.endless) {
        for (let i = 0; i < 3; i++) {
          const at = 0.5 + i * 0.35, on = i < rank && t > at;
          const pop = on ? 1 + Math.max(0, 0.3 - (t - at)) * 2 : 1;
          const s = Math.round(3 * pop);
          c.globalAlpha = on ? 1 : 0.25;
          ui.spr(c, 'star', on ? Math.floor(XS.time * 4) : 0, XS.W / 2 - 46 + i * 34 + (27 - 9 * s) / 2, 62 + (27 - 9 * s) / 2, { scale: s });
          c.globalAlpha = 1;
        }
      } else {
        XS.text(c, U.fmt(R.dist / 10) + ' m', XS.W / 2, 64, { size: 20, align: 'center', color: '#c4ecff', outline: '#1a1423' });
      }

      const rows = [
        ['배달한 선물', R.endless ? cnt(st.delivered) + ' 개' : cnt(st.delivered) + ' / ' + st.total],
        ['완벽 배달', cnt(st.perfect) + ' 번'],
        ['최고 연속 배달', cnt(st.maxCombo) + ' 연속'],
        ['물리친 방해꾼', cnt(st.kills)],
        ['맞은 횟수', st.hits + ' 번']
      ];
      rows.forEach((r, i) => {
        const y = 98 + i * 15;
        XS.text(c, r[0], 70, y, { size: 12, color: '#aeb8e0' });
        XS.text(c, r[1], 250, y, { size: 12, align: 'right', color: '#fff' });
      });
      c.fillStyle = '#4a5280'; c.fillRect(70, 175, 180, 1);
      XS.text(c, '점수', 70, 180, { size: 12, color: '#ffd44f' });
      XS.text(c, U.fmt(cnt(R.score)), 250, 180, { size: 12, align: 'right', color: '#ffd44f' });
      if (isBest && t > 1.6 && Math.floor(t * 3) % 2 === 0) XS.text(c, '새 기록!', 256, 181, { size: 10, color: '#ff7c8a' });
      ui.spr(c, 'star', 0, 70, 199);
      XS.text(c, '얻은 별  +' + cnt(earned), 84, 197, { size: 12, color: '#fff' });
      XS.text(c, '모은 별 ' + U.fmt(XS.save.data.stars) + '   난이도 ' + XS.dif().name, 84, 213, { size: 10, color: '#8a94c0' });
      if (gotAch.length) XS.text(c, '새 업적 ' + gotAch.length + '개!', 70, 230, { size: 10, color: '#7ade84' });

      // 메뉴
      const show = t >= 2.2;
      items.forEach((it, i) => {
        c.globalAlpha = show ? 1 : 0.3;
        if (show && ui.hot(286, 104 + i * 20, 136, 16)) sel = i;
        ui.item(c, it.label, 286, 104 + i * 20, 136, show && i === sel);
      });
      c.globalAlpha = 1;
      if (R.stage > 0) {
        const med = XS.save.data.medals[R.stage] || [];
        XS.medals(R.stage).forEach((m, i) => {
          const fresh = newMedals.indexOf(i) >= 0;
          XS.text(c, (med[i] && R.cleared ? '● ' : '○ ') + m.name + (fresh ? '  새 메달! +15' : ''), 286, 190 + i * 12, { size: 10, color: fresh ? '#ffd44f' : med[i] ? '#ff9cac' : '#6a7090' });
        });
      }
      XS.text(c, 'R 다시 하기', 354, 234, { size: 8, align: 'center', color: '#8a94c0' });
    }
  };
})();
