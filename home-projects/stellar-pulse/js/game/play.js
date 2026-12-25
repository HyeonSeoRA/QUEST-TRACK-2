// 플레이 한 판: 곡 준비 → 시작 → 입력·판정 → 실패/완주 → 결과
SP.play = (() => {
  const C = SP.config;
  const compCache = new Map();
  const chartCache = new Map();
  let S = null;          // 지금 판의 상태
  let menuTravel = 0;

  function composed(song) {
    if (!compCache.has(song.id)) compCache.set(song.id, SP.composer.compose(song));
    return compCache.get(song.id);
  }
  // world: 세계선 (안 주면 지금 고른 세계선)
  function chartOf(song, diffIdx, world) {
    world = world || SP.store.data.world;
    const key = song.id + '#' + diffIdx + '@' + world;
    if (!chartCache.has(key)) {
      const ch = SP.chart.generate(composed(song), diffIdx, world);
      ch.notes.forEach((n) => { n.pos = ch.timeline.posAt(n.t); if (n.type === 'hold') n.endPos = ch.timeline.posAt(n.end); });
      chartCache.set(key, ch);
    }
    return chartCache.get(key);
  }
  async function prepare(song, onProgress) {
    const comp = composed(song);
    return SP.audio.render(comp, onProgress);
  }

  let starting = false;
  async function start(songIdx, diffIdx) {
    if (starting) return;
    starting = true;
    try { await begin(songIdx, diffIdx); } finally { starting = false; }
  }
  async function begin(songIdx, diffIdx) {
    const song = SP.SONGS[songIdx];
    SP.ui.loading(true, 'SYNTHESIZING ' + song.title.toUpperCase());
    const buffer = await prepare(song, (p) => SP.ui.loading(true, 'SYNTHESIZING ' + song.title.toUpperCase() + '  ' + Math.round(p * 100) + '%'));
    SP.ui.loading(false);
    const world = SP.store.data.world;
    const chart = chartOf(song, diffIdx, world);
    const mods = Object.assign({}, SP.store.data.mods);
    const st = SP.store.settings;
    const comp = composed(song);
    S = {
      song, songIdx, diffIdx, chart, comp, buffer, mods, world,
      state: 'playing',
      held: [false, false, false, false],
      novaHeld: false,
      sparkT: 0, warnIdx: 0, endAt: null, failAt: null,
      lastNoteT: chart.notes.reduce((m, n) => Math.max(m, n.type === 'hold' ? n.end : n.t), 0),
      offset: st.offset / 1000,
      k: C.BASE_SPEED * st.speed,
      travel: 0,
      t: -C.LEAD_IN,
      minGauge: 100,
      auto: /[?&]auto/.test(location.search),
    };
    if (S.auto) console.log('CHART', song.id, C.DIFFS[diffIdx].id, JSON.stringify({ notes: chart.count, holds: chart.holds, mines: chart.mines, peak: chart.peak, units: chart.units }));
    S.judge = new SP.Judge(chart, { world, diff: diffIdx, mirror: mods.mirror, death: mods.death, perfectOnly: mods.perfectOnly, nofail: mods.nofail }, {
      judge: onJudge,
      mine: (m) => { SP.world.mine(m.lane); SP.audio.sfx('mine'); SP.hud.mine(); },
    });
    SP.world.reset();
    SP.world.setPalette(song.colors);
    SP.world.setSky(song.sky);
    // 가림막(SUDDEN / 레인 커버), HIDDEN
    SP.U.uSudden.value = mods.sudden ? 48 : st.laneCover > 0 ? C.VIEW_DIST * (1 - st.laneCover / 100) : 999;
    SP.U.uHidden.value = 0;
    SP.hud.begin(S);
    SP.ui.show('play');
    SP.audio.resume();
    SP.audio.play(buffer, C.LEAD_IN, 0);
    SP.audio.scheduleFx(chart.timeline.audioFx, comp.spb, 0);
  }

  function onJudge(j, note, delta, lane, isTail) {
    if (j.id === 'miss') { SP.world.miss(); if (S.auto) console.log('MISS', note.type, note.t.toFixed(3), lane, isTail ? 'tail' : 'head', S.t.toFixed(3)); }
    else if (!isTail) SP.world.hit(lane, j);
    SP.hud.judge(j, delta, S.judge, isTail);
  }

  const gameTime = (perf) => SP.audio.songTimeAt(perf) - S.offset;

  function onKey(type, code, ts) {
    if (!S) return false;
    const st = SP.store.settings;
    if (S.state === 'playing') {
      if (type === 'down' && (code === 'Escape' || code === 'Backspace')) { pause(); return true; }
      const lane = st.keys.indexOf(code);
      const isNova = code === C.NOVA_KEY;
      if (lane < 0 && !isNova) return true;
      const t = gameTime(ts);
      if (type === 'down') {
        if (isNova) { S.novaHeld = true; S.judge.press(-1, t); if (st.hitsound) SP.audio.sfx('nova'); }
        else { S.held[lane] = true; S.judge.press(lane, t); if (st.hitsound) SP.audio.sfx('tick'); }
      } else if (type === 'up') {
        if (isNova) S.novaHeld = false;
        else { S.held[lane] = false; S.judge.release(lane, t); }
      }
      return true;
    }
    if (S.state === 'paused' && type === 'down') {
      if (code === 'Escape') resume();
      else if (code === 'KeyR') retry();
      else if (code === 'KeyQ') quit();
      return true;
    }
    if ((S.state === 'failing' || S.state === 'ending') && type === 'down') return true;
    return false;
  }

  function pause() {
    if (!S || S.state !== 'playing') return;
    S.state = 'paused';
    S.pausedAt = SP.audio.songTimeAt(performance.now());
    SP.audio.stop();
    for (let l = 0; l < 4; l++) { if (S.held[l]) S.judge.release(l, S.t); S.held[l] = false; }
    SP.ui.show('pause', true);
  }
  function resume() {
    if (!S || S.state !== 'paused') return;
    SP.ui.hide('pause');
    // 2초 되감고 다시 (박자를 다시 잡을 시간)
    const from = Math.max(-C.LEAD_IN, S.pausedAt - 2);
    S.state = 'playing';
    SP.audio.resume();
    if (from < 0) SP.audio.play(S.buffer, -from + 0.05, 0);
    else SP.audio.play(S.buffer, 0.05, from);
    SP.audio.scheduleFx(S.chart.timeline.audioFx, S.comp.spb, Math.max(0, from));
    SP.hud.center('RESUME', 900);
  }
  function retry() {
    if (!S) return;
    const { songIdx, diffIdx } = S;
    SP.audio.stop();
    SP.ui.hide('pause');
    S = null;
    start(songIdx, diffIdx);
  }
  function quit() {
    SP.hud.errorFx(false);
    SP.audio.stop();
    SP.ui.hide('pause');
    S = null;
    SP.select.open();
  }

  function finish(failed) {
    const J = S.judge;
    const res = {
      song: S.song, songIdx: S.songIdx, diffIdx: S.diffIdx, mods: S.mods, world: S.world,
      score: failed ? J.score : J.score, acc: J.acc, counts: J.counts, maxCombo: J.maxCombo,
      fast: J.fast, slow: J.slow, deltas: J.deltas, failed, lamp: J.lamp(), nofail: !!S.mods.nofail,
      total: S.chart.units,
      minGauge: S.minGauge, playTime: Math.max(0, Math.min(S.t, S.lastNoteT)),
    };
    const diffId = C.recKey(C.DIFFS[S.diffIdx].id, S.world);
    const sub = SP.store.submit(S.song.id, diffId, { score: failed ? 0 : res.score, acc: res.acc, lamp: res.lamp, maxCombo: res.maxCombo, nofail: res.nofail });
    res.isNew = sub.isNew; res.prev = sub.prev;
    // 레벨·업적·오늘의 신호 (난이도와 상관없는 보상)
    res.prog = SP.progress.record(res, SP.select.isLocked);
    if (/[?&]auto/.test(location.search)) console.log('RESULT', JSON.stringify({ score: res.score, acc: res.acc, counts: res.counts, maxCombo: res.maxCombo, failed }));
    S = null;
    SP.hud.errorFx(false);
    SP.result.show(res);
  }

  // 시험용 자동 연주 (?auto)
  function autoPlay(t) {
    const J = S.judge;
    for (let l = 0; l < 4; l++) {
      if (!J.active[l]) S.held[l] = false;
      const list = J.lanes[l];
      for (let i = J.ptr[l]; i < list.length && list[i].t <= t; i++) {
        const n = list[i];
        if (n.done) continue;
        J.press(l, n.t);
        S.held[l] = n.type === 'hold';
      }
    }
    let i = J.novaPtr;
    while (i < J.nova.length && J.nova[i].done) i++;
    if (J.nova[i] && t >= J.nova[i].t) J.press(-1, J.nova[i].t);
  }

  // 매 프레임
  function frame(dt, time) {
    if (!S) {
      menuTravel += dt * 14 * SP.story.warp;
      return { mode: 'menu', time, travel: menuTravel, scroll: menuTravel * 0.5, pulse: 0.5 + 0.5 * Math.sin(time * 3.6), stretch: SP.story.stretch, spectrum: SP.audio.spectrum() };
    }
    const tl = S.chart.timeline;
    if (S.state === 'playing') S.t = gameTime(performance.now());
    const t = S.t;
    const J = S.judge;
    if (S.state === 'playing') {
      if (S.auto) autoPlay(t);
      J.update(t, S.held);
      S.minGauge = Math.min(S.minGauge, J.gauge);
      if (J.failed) {
        S.state = 'failing'; S.failAt = performance.now();
        SP.audio.windDown(1.4);
        SP.world.fail();
        SP.hud.center('SIGNAL LOST', 99999, 'fail');
      } else if (t > S.lastNoteT + 0.3 && J.finished) {
        S.state = 'ending'; S.endAt = performance.now();
        SP.audio.fadeOut(2.4);
        const lamp = J.lamp();
        SP.hud.center(lamp >= 6 ? 'ALL STELLAR' : lamp === 5 ? 'ALL PERFECT' : lamp === 4 ? 'FULL COMBO' : 'CLEAR', 99999, lamp >= 4 ? 'fc' : 'clear');
        if (lamp >= 4) SP.world.post.flash(0.4, '#ffffff');
      }
      // 롱노트 누르는 중 불꽃
      S.sparkT -= dt;
      if (S.sparkT <= 0) { S.sparkT = 0.05; for (let l = 0; l < 4; l++) if (J.active[l]) SP.world.holdSpark(l); }
      // 연출 경고
      const W = tl.warns;
      while (S.warnIdx < W.length && W[S.warnIdx].t <= t) { SP.hud.warn(W[S.warnIdx]); S.warnIdx++; }
    }
    if (S.state === 'failing' && performance.now() - S.failAt > 2000) { finish(true); return frame(dt, time); }
    if (S.state === 'ending' && performance.now() - S.endAt > 2600) { SP.audio.stop(); finish(false); return frame(dt, time); }

    const view = tl.view(Math.max(0, t));
    // 어두운 구간(STELLAR): 판정선 가까이 노트가 흐려져요 + HIDDEN 모드
    const wantHidden = (S.mods.hidden ? 20 : 0) + (view.dark ? 8 : 0);
    SP.U.uHidden.value = SP.util.damp(SP.U.uHidden.value, wantHidden, 3, dt);
    const curPos = tl.posAt(t);
    const speed = tl.speedAt(t);
    S.travel += dt * 22 * speed * (view.type === 'drop' ? 1.8 : 1) * (S.state === 'failing' ? 0.2 : 1);
    SP.world.notes.update(J.notes, t, curPos, S.k, time);
    // 킥 박자
    const ks = S.chart.kicks;
    let lo = 0, hi = ks.length - 1, last = -9;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (ks[m] <= t) { last = ks[m]; lo = m + 1; } else hi = m - 1; }
    const pulse = Math.exp(-(t - last) * 7);
    SP.hud.update(S, t);
    SP.hud.errorFx(!!view.error && S.state !== 'paused', performance.now());
    return {
      mode: 'play', time, travel: S.travel, scroll: curPos * S.k, pulse,
      held: S.held.map((h, l) => h || !!J.active[l]), spectrum: SP.audio.spectrum(),
      view, stretch: speed * (view.type === 'drop' ? 2.4 : view.type === 'build' ? 1.5 : 1),
      danger: J.gauge < 30 && !S.mods.nofail ? 1 - J.gauge / 30 : 0,
      dim: S.state === 'failing' ? Math.min(0.7, (performance.now() - S.failAt) / 2000) : 0,
    };
  }

  return { start, frame, onKey, prepare, chartOf, composed, pause, resume, retry, quit, get active() { return !!S; } };
})();
