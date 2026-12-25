// 플레이 중 화면 글자: 점수, 정확도, 콤보, 판정, 게이지, 경고
SP.hud = (() => {
  const { $, pad } = SP.util;
  let els = null;
  let judgeTimer = 0, warnTimer = 0, centerTimer = 0;
  let shownScore = 0;
  function E() {
    if (els) return els;
    els = {
      title: $('#hudTitle'), diff: $('#hudDiff'), score: $('#hudScore'), acc: $('#hudAcc'), prog: $('#hudProg'),
      gauge: $('#gaugeFill'), gaugeLbl: $('#gaugeLbl'), judge: $('#judge'), fs: $('#fastslow'), combo: $('#combo'),
      comboNum: $('#comboNum'), warn: $('#warn'), errFx: $('#errFx'), center: $('#centerMsg'), keys: $('#keysHint'), root: $('#scr-play'),
    };
    return els;
  }
  function begin(S) {
    const e = E();
    const d = SP.config.DIFFS[S.diffIdx];
    e.title.textContent = S.song.title;
    e.diff.textContent = SP.config.WORLDS[S.world].name + ' · ' + d.name + ' ' + SP.config.levelOf(S.song, d.id, S.world);
    e.diff.style.color = d.color;
    e.judge.textContent = ''; e.fs.textContent = '';
    e.combo.classList.remove('show');
    e.warn.className = 'warn';
    e.center.className = 'center-msg';
    errorFx(false);
    shownScore = 0;
    const mods = Object.keys(S.mods).filter((k) => S.mods[k]).map((k) => SP.config.MODS.find((m) => m.id === k)).filter(Boolean).map((m) => m.name);
    const keys = SP.store.settings.keys.map(SP.input.keyName).join(' ');
    e.keys.innerHTML = `<span>${keys} · SPACE</span>${mods.length ? '<b>' + mods.join(' · ') + '</b>' : ''}`;
    e.keys.classList.remove('fade'); void e.keys.offsetWidth; e.keys.classList.add('fade');
    center('READY', 1600);
    update(S, -9);
  }
  function judge(j, delta, J, isTail) {
    const e = E();
    if (!isTail || j.id === 'miss') {
      e.judge.textContent = j.name;
      e.judge.style.color = j.color;
      e.judge.className = 'judge pop ' + j.id;
      void e.judge.offsetWidth;
      e.judge.classList.add('go');
      clearTimeout(judgeTimer);
      judgeTimer = setTimeout(() => { e.judge.className = 'judge'; e.fs.textContent = ''; }, 520);
      const showMs = SP.store.settings.showMs;
      if (delta != null && j.id !== 'stellar' && j.id !== 'miss') {
        const ms = Math.round(delta * 1000);
        e.fs.textContent = (delta < 0 ? 'FAST' : 'SLOW') + (showMs ? ' ' + (ms > 0 ? '+' : '') + ms + 'ms' : '');
        e.fs.className = 'fastslow ' + (delta < 0 ? 'fast' : 'slow');
      } else e.fs.textContent = '';
    }
    if (J.combo >= 4) {
      e.comboNum.textContent = J.combo;
      e.combo.classList.add('show');
      e.combo.classList.remove('bump'); void e.combo.offsetWidth; e.combo.classList.add('bump');
      if (J.combo % 100 === 0) center(J.combo + ' COMBO', 900, 'combo');
    } else e.combo.classList.remove('show');
    if (j.id === 'miss') {
      e.root.classList.remove('hurt'); void e.root.offsetWidth; e.root.classList.add('hurt');
    }
  }
  function mine() {
    const e = E();
    e.judge.textContent = 'MINE!';
    e.judge.style.color = SP.config.MINE_COLOR;
    e.judge.className = 'judge pop miss';
    void e.judge.offsetWidth; e.judge.classList.add('go');
    e.combo.classList.remove('show');
    e.root.classList.remove('hurt'); void e.root.offsetWidth; e.root.classList.add('hurt');
  }
  function warn(w) {
    const e = E();
    e.warn.textContent = '⚠ ' + w.text;
    e.warn.className = 'warn show ' + w.kind;
    clearTimeout(warnTimer);
    warnTimer = setTimeout(() => { e.warn.className = 'warn'; }, 1500);
  }
  // 화면 오류 기믹 중에 화면 가장자리에 가짜 오류 글자가 번쩍여요 (판정선 가운데는 비워 둠)
  const ERR_TXT = ['ERR 0x7F3A  PULSE DESYNC', 'SIGNAL CORRUPTED', '!! BUFFER OVERFLOW !!', 'NO CARRIER', '404  STAR NOT FOUND',
    'SEGFAULT @ 0xDEAD', 'CHECKSUM FAIL', 'SYNC LOST  RETRYING…', '▓▒░ DATA ROT ░▒▓', 'UNKNOWN SOURCE', 'FATAL: BEAT UNDERRUN', '?!?!?!?!'];
  let errOn = false, errNext = 0;
  function errorFx(on, now) {
    const e = E();
    if (!on) { if (errOn) { e.errFx.innerHTML = ''; e.errFx.classList.remove('on'); errOn = false; } return; }
    if (!errOn) { errOn = true; e.errFx.classList.add('on'); errNext = 0; }
    if (now < errNext) return;
    errNext = now + 90 + Math.random() * 120;
    let html = '';
    const n = 2 + (Math.random() * 3 | 0);
    for (let i = 0; i < n; i++) {
      const left = Math.random() < 0.5;
      const x = left ? 2 + Math.random() * 18 : 64 + Math.random() * 18;
      const y = 14 + Math.random() * 72;
      const txt = ERR_TXT[Math.random() * ERR_TXT.length | 0];
      html += `<span style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;font-size:${(11 + Math.random() * 12).toFixed(0)}px">${txt}</span>`;
    }
    if (Math.random() < 0.35) html += '<b>SYSTEM ERROR</b>';
    e.errFx.innerHTML = html;
  }
  function center(text, ms, cls) {
    const e = E();
    e.center.textContent = text;
    e.center.className = 'center-msg show ' + (cls || '');
    clearTimeout(centerTimer);
    centerTimer = setTimeout(() => { e.center.className = 'center-msg'; }, ms);
  }
  function update(S, t) {
    const e = E();
    const J = S.judge;
    shownScore += (J.score - shownScore) * 0.25;
    if (Math.abs(J.score - shownScore) < 1) shownScore = J.score;
    e.score.textContent = pad(shownScore, 7);
    e.acc.textContent = J.acc.toFixed(2) + '%';
    const g = J.gauge;
    e.gauge.style.height = g + '%';
    e.gauge.classList.toggle('low', g < 30);
    e.gaugeLbl.textContent = Math.ceil(g);
    const p = Math.max(0, Math.min(1, t / S.lastNoteT));
    e.prog.style.width = (p * 100).toFixed(2) + '%';
  }
  return { begin, judge, mine, warn, center, update, errorFx };
})();
