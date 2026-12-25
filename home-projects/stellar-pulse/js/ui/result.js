// 결과 화면
SP.result = (() => {
  const { $, pad } = SP.util;
  const C = SP.config;
  let last = null;

  function show(r) {
    last = r;
    SP.ui.show('result');
    const d = C.DIFFS[r.diffIdx];
    const rk = C.rankOf(r.score);
    const state = $('#resState');
    state.textContent = r.failed ? 'SIGNAL LOST' : SP.LAMPS[r.lamp];
    state.className = 'res-state ' + (r.failed ? 'fail' : r.lamp >= 4 ? 'fc' : 'clear');
    const rank = $('#resRank');
    rank.textContent = r.failed ? 'F' : rk.r;
    rank.style.color = r.failed ? '#ff3d6e' : rk.color;
    rank.classList.remove('in'); void rank.offsetWidth; rank.classList.add('in');
    $('#resSong').innerHTML = `<b>${r.song.title}</b><span style="color:${d.color}">${d.name} ${C.levelOf(r.song, d.id, r.world)}</span><i class="res-world" style="color:${C.WORLDS[r.world].color}">${C.WORLDS[r.world].name}</i>` +
      (Object.keys(r.mods).filter((k) => r.mods[k]).length ? `<em>${Object.keys(r.mods).filter((k) => r.mods[k]).map((k) => (C.MODS.find((m) => m.id === k) || {}).name).join(' · ')}</em>` : '');
    // 점수 올라가는 연출
    const sc = $('#resScore');
    const t0 = performance.now();
    const step = () => {
      const p = Math.min(1, (performance.now() - t0) / 900);
      sc.textContent = pad(r.score * SP.util.easeOut(p), 7);
      if (p < 1 && last === r) requestAnimationFrame(step);
    };
    step();
    $('#resNew').textContent = r.failed ? '' : r.isNew ? (r.prev ? `NEW RECORD  +${r.score - r.prev}` : 'NEW RECORD') : (r.prev ? `BEST ${pad(r.prev, 7)}` : '');
    const c = r.counts;
    const rows = C.JUDGE.map((j) => `<div><span style="color:${j.color}">${j.name}</span><b>${c[j.id]}</b></div>`).join('') +
      `<div><span style="color:${C.MISS.color}">MISS</span><b>${c.miss}</b></div>` +
      `<div><span style="color:${C.MINE_COLOR}">MINE</span><b>${c.mine}</b></div>` +
      `<div class="sep"><span>MAX COMBO</span><b>${r.maxCombo}</b></div>` +
      `<div><span>ACCURACY</span><b>${r.acc.toFixed(2)}%</b></div>` +
      `<div><span style="color:#5fd0ff">FAST</span><b>${r.fast}</b></div>` +
      `<div><span style="color:#ff8a5f">SLOW</span><b>${r.slow}</b></div>`;
    $('#resTable').innerHTML = rows;
    showProg(r.prog);
    drawHist(r.deltas);
    SP.audio.sfx(r.failed ? 'mine' : 'confirm');
  }

  // 얻은 XP, 레벨 업, 새 업적
  function showProg(g) {
    const box = $('#resProg');
    if (!g) { box.innerHTML = ''; return; }
    const lvUp = g.after.lv > g.before.lv;
    box.innerHTML = SP.profile.levelHtml(g.xpTotal) +
      `<div class="xp-line"><b>+${g.gained} XP</b>${g.parts.map((p) => `<span>${p.name} +${p.xp}</span>`).join('')}${lvUp ? `<em>LEVEL UP! LV ${g.after.lv}</em>` : ''}</div>` +
      (g.dailyNow ? '<div class="xp-daily">★ 오늘의 신호 완료!</div>' : '') +
      (g.got.length ? `<div class="xp-ach">${g.got.map((a) => `<span>${a.icon} ${a.name}</span>`).join('')}</div>` : '');
    g.got.forEach((a, i) => setTimeout(() => SP.progress.toast(a), 700 + i * 500));
    if (lvUp) {
      const newSkin = SP.progress.SKINS.find((s) => !s.ach && s.lv > g.before.lv && s.lv <= g.after.lv);
      if (newSkin) setTimeout(() => SP.progress.toast({ icon: '🎨', name: '새 스킨: ' + newSkin.name, desc: '프로필(P) → 스킨에서 고를 수 있어요', tag: 'NEW SKIN' }), 600);
    }
  }

  // 타이밍 분포 그래프 (왼쪽이 일찍, 오른쪽이 늦게)
  function drawHist(deltas) {
    const cv = $('#resHist');
    const g = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    const range = 0.11, bins = 44;
    const h = new Array(bins).fill(0);
    for (const d of deltas) { const i = Math.floor(((d + range) / (2 * range)) * bins); if (i >= 0 && i < bins) h[i]++; }
    const mx = Math.max(1, ...h);
    C.JUDGE.slice().reverse().forEach((j) => {
      const w = (j.win / range) * (W / 2);
      g.fillStyle = j.color + '14';
      g.fillRect(W / 2 - w, 0, w * 2, H - 16);
    });
    for (let i = 0; i < bins; i++) {
      const bh = (h[i] / mx) * (H - 22);
      const x = (i / bins) * W;
      const center = Math.abs((i + 0.5) / bins - 0.5) * 2 * range;
      const j = C.JUDGE.find((q) => center <= q.win) || C.JUDGE[3];
      g.fillStyle = j.color;
      g.fillRect(x + 1, H - 16 - bh, W / bins - 2, bh);
    }
    g.fillStyle = '#ffffff55';
    g.fillRect(W / 2, 0, 1, H - 16);
    g.font = '600 11px Rajdhani, sans-serif';
    g.fillStyle = '#9fb3d9';
    g.fillText('FAST', 4, H - 3);
    g.textAlign = 'right'; g.fillText('SLOW', W - 4, H - 3);
    const avg = deltas.length ? deltas.reduce((a, b) => a + b, 0) / deltas.length : 0;
    g.textAlign = 'center'; g.fillText('평균 ' + (avg > 0 ? '+' : '') + Math.round(avg * 1000) + 'ms', W / 2, H - 3);
    g.textAlign = 'left';
  }

  function back() {
    const seen = SP.store.data.seen;
    if (last && !last.failed && last.lamp >= 3 && last.song.chapter === 3 && !seen.epilogue) {
      seen.epilogue = true; SP.store.save();
      SP.story.play('epilogue', () => { SP.select.open(); SP.progress.check(); });
    } else SP.select.open();
  }
  function onKey(type, code) {
    if (SP.ui.current !== 'result' || type !== 'down') return false;
    if (code === 'KeyR') SP.play.start(last.songIdx, last.diffIdx);
    else if (code === 'Enter' || code === 'Escape') back();
    return true;
  }
  document.addEventListener('DOMContentLoaded', () => {
    $('#btnResRetry').onclick = () => SP.play.start(last.songIdx, last.diffIdx);
    $('#btnResBack').onclick = back;
  });
  return { show, onKey };
})();
