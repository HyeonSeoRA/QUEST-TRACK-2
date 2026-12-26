// 열두 번째 종 — 게임 흐름 · 입력 · 화면
(function () {
  'use strict';
  const E = window.Engine, R = window.Render, S = window.Sound, LV = window.LEVELS;
  const $ = id => document.getElementById(id);
  const Q = new URLSearchParams(location.search);

  // ───────── 저장 ─────────
  const KEY = 'twelfth-bell:v1';
  let save = { done: {}, seenStory: false, seenAct: {}, music: true, sfx: true };
  try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
  S.setMusic(save.music); S.setSfx(save.sfx);

  const LIST = LV.list;
  const parSteps = def => def.sol.reduce((n, s) => n + s.length, 0);
  const unlocked = i => Q.has('unlock') || i === 0 || !!save.done[LIST[i - 1].id] || !!save.done[LIST[i].id];
  const totalStars = () => LIST.reduce((n, d) => n + (save.done[d.id] ? save.done[d.id].stars : 0), 0);

  // ───────── 상태 ─────────
  const G = {
    scene: 'title', idx: 0, def: null, lv: null,
    echoes: [], cur: [], states: [], forecast: [],
    anim: null, busy: false, queue: [], rw: null,
    flash: null, shake: 0, banner: null, won: false, caught: false,
    tSmooth: 0, xArm: 0, toastT: 0,
  };

  R.init($('cv'));

  // ───────── 화면 전환 ─────────
  const screens = ['scr-title', 'scr-story', 'scr-select', 'scr-pause', 'scr-clear', 'scr-ending'];
  function show(id) {
    for (const s of screens) $(s).classList.toggle('hidden', s !== id);
    const inGame = !id || id === 'scr-pause' || id === 'scr-clear';
    $('hudBtns').classList.toggle('hidden', !inGame || G.scene !== 'game');
    $('touch').classList.toggle('hidden', !(isTouch && G.scene === 'game' && !id));
    if (id) $('tipBox').classList.add('hidden');
  }
  const isTouch = window.matchMedia && matchMedia('(pointer: coarse)').matches;

  function toast(msg, cls = '', ms = 1800) {
    const t = $('toast');
    t.textContent = msg; t.className = 'show ' + cls;
    clearTimeout(G.toastT);
    G.toastT = setTimeout(() => { t.className = cls; }, ms);
  }

  function goTitle() {
    G.scene = 'title';
    R.setTheme(0); S.playSong('title'); S.setLayers(1);
    $('bPlay').textContent = Object.keys(save.done).length ? '이어하기' : '시작하기';
    $('bTitleSound').textContent = save.music ? '음악 켜짐' : '음악 꺼짐';
    show('scr-title');
  }

  function goSelect() {
    G.scene = 'select';
    R.setTheme(0); S.playSong('title'); S.setLayers(1);
    const box = $('acts'); box.innerHTML = '';
    const tints = { 1: 'rgba(90,200,220,.18)', 2: 'rgba(240,170,90,.18)', 3: 'rgba(200,120,255,.18)' };
    for (const act of LV.ACTS) {
      const card = document.createElement('div');
      card.className = 'act'; card.style.setProperty('--tint', tints[act.id]);
      card.style.animationDelay = (act.id - 1) * 0.08 + 's';
      card.innerHTML = `<div class="num">CHAPTER ${act.id}</div><h3>${act.name}</h3><div class="en">${act.en}</div>`;
      LIST.forEach((d, i) => {
        if (d.act !== act.id) return;
        const b = document.createElement('button');
        b.className = 'lvl'; b.disabled = !unlocked(i);
        const st = save.done[d.id] ? save.done[d.id].stars : 0;
        const stars = '★'.repeat(st) + '<i>' + '★'.repeat(3 - st) + '</i>';
        b.innerHTML = `<span class="id">${d.id}</span><span class="nm">${b.disabled ? '🔒 ' : ''}${d.name}</span><span class="ec">메아리 ${d.E}</span><span class="st">${stars}</span>`;
        b.onclick = () => { b.blur(); S.ui(); startLevel(i); };
        card.appendChild(b);
      });
      box.appendChild(card);
    }
    $('selStars').textContent = `★ ${totalStars()} / ${LIST.length * 3}`;
    show('scr-select');
    const first = box.querySelector('.lvl:not(:disabled)');
    if (first) first.focus({ preventScroll: true });
  }

  // 이야기 / 장 소개
  let storyQueue = null;
  function playStory(kicker, title, lines, done) {
    G.scene = 'story';
    show('scr-story');
    $('storyKicker').textContent = kicker; $('storyTitle').textContent = title;
    const box = $('storyLines'); box.innerHTML = '';
    lines.forEach((l, i) => { const d = document.createElement('div'); d.textContent = l; d.style.animationDelay = (0.3 + i * 0.9) + 's'; box.appendChild(d); });
    storyQueue = { done, ready: performance.now() + 500 };
  }
  function storyNext() {
    if (!storyQueue || performance.now() < storyQueue.ready) return;
    const d = storyQueue.done; storyQueue = null; S.ui(); d();
  }

  const OPENING = [
    '시계탑의 열두 번째 종은 백 년 동안 울리지 않았어요.',
    '종이 멈추자 시간도 멈췄어요. 탑 안의 모든 것이 같은 순간을 맴돌아요.',
    '태엽 정령 ‘틱’이 눈을 떴어요. 종을 다시 울리러 갈 거예요.',
    '혼자서는 못 가요. 하지만 시간을 되감으면, 방금 전의 내가 함께 걸어 줘요.',
  ];

  function startLevel(i, skipIntro) {
    const def = LIST[i];
    const act = LV.ACTS.find(a => a.id === def.act);
    if (!skipIntro && !save.seenStory) {
      save.seenStory = true; persist();
      S.playSong('title');
      playStory('PROLOGUE', '멈춘 시계탑', OPENING, () => startLevel(i));
      return;
    }
    if (!skipIntro && !save.seenAct[def.act] && LIST.findIndex(d => d.act === def.act) === i) {
      save.seenAct[def.act] = true; persist();
      R.setTheme(def.act);
      S.playSong(def.id === '3-4' ? 'finale' : 'act' + def.act);
      playStory('CHAPTER ' + act.id, act.name, act.intro, () => startLevel(i, true));
      return;
    }
    loadLevel(i);
  }

  function loadLevel(i) {
    G.idx = i; G.def = LIST[i]; G.lv = E.parse(G.def);
    G.echoes = []; G.cur = []; G.queue = []; G.busy = false; G.rw = null; G.won = false; G.caught = false;
    G.undos = 0;
    recompute();
    const s = G.states[0];
    G.anim = { from: s, to: s, start: 0, dur: 1 };
    G.scene = 'game';
    R.setTheme(G.def.act); R.resetSmooth();
    S.playSong(G.def.id === '3-4' ? 'finale' : 'act' + G.def.act);
    S.setLayers(0);
    G.banner = { t0: performance.now() };
    $('tipText').textContent = G.def.tip;
    $('tipBox').classList.add('hidden');
    show(null);
    updateSoundBtn();
    R.ring(G.lv.start.x, G.lv.start.y, 'rgba(255,214,140,0.9)');
  }

  function recompute() {
    G.states = E.simulate(G.lv, G.echoes, G.cur);
    G.forecast = E.forecast(G.lv, G.echoes, G.cur);
  }
  const last = () => G.states[G.states.length - 1];

  // ───────── 행동 ─────────
  function act(a) {
    if (G.scene !== 'game') return;
    if (G.busy || (G.anim && animP() < 0.55)) { if (G.queue.length < 2 && !G.busy) G.queue.push(a); else if (G.busy && G.queue.length < 1) G.queue.push(a); return; }
    if (G.cur.length >= G.lv.L) return;
    S.init();
    const prev = last();
    G.cur.push(a);
    recompute();
    const next = last();
    const bumps = {};
    const n = next.actors.length;
    for (const ev of next.events) {
      if (ev.type === 'bump') bumps[ev.i] = true;
      const isP = ev.i === n - 1;
      if (ev.type === 'move' && isP) S.step();
      if (ev.type === 'bump' && isP) S.bump();
      if (ev.type === 'push') { S.push(); }
      if (ev.type === 'fill') { S.fill(); R.burst(ev.x, ev.y, '#e8b86a', 14, 1, 0); }
      if (ev.type === 'lever') { S.lever(); R.burst(ev.x, ev.y, R.CH_COL[0], 6, 0.8); }
      if (ev.type === 'channel') S.channel(ev.ch, ev.on);
      if (ev.type === 'erase') { S.erase(); R.burst(ev.x, ev.y, '#a9d6ff', 26, 1.6); R.ring(ev.x, ev.y, 'rgba(140,200,255,0.9)'); toast('메아리 ' + (ev.i + 1) + '이(가) 푸른 빛에 지워졌어요', 'blue'); }
    }
    if (a === 'W') S.wait();
    G.anim = { from: prev, to: next, start: performance.now(), dur: G.queue.length ? 95 : 150, bumps };
    G.lastT = performance.now();

    if (next.caught) {
      G.busy = true; G.caught = true;
      S.caught(); G.shake = 10; G.flash = { color: '#ff2050', a: 0.35 };
      const P = next.actors[n - 1];
      R.burst(P.x, P.y, '#ff6080', 16, 1.2);
      toast('붉은 눈에 들켰어요! 한 걸음 되돌아가요', 'red');
      setTimeout(() => {
        G.cur.pop(); recompute();
        G.anim = { from: next, to: last(), start: performance.now(), dur: 220 };
        G.busy = false; G.caught = false; G.queue = [];
      }, 750);
      return;
    }
    if (next.won) { win(); return; }
    if (G.cur.length >= G.lv.L) {
      G.busy = true;
      setTimeout(() => {
        S.toll(); G.flash = { color: '#ffd890', a: 0.25 }; G.shake = 4;
        const left = G.lv.E - G.echoes.length;
        toast(left > 0 ? '종이 울렸어요 — 시간이 되감겨요' : '종이 울렸어요 — 이 고리를 처음부터', '', 1600);
        setTimeout(() => { G.busy = false; rewind(true); }, 650);
      }, 180);
    }
  }

  function animP() { return G.anim ? Math.max(0, Math.min(1, (performance.now() - G.anim.start) / G.anim.dur)) : 1; }

  function rewind(auto) {
    if (G.scene !== 'game' || G.busy || G.won) return;
    if (!G.cur.length) { if (!auto) toast('아직 움직이지 않았어요'); return; }
    const record = G.echoes.length < G.lv.E;
    if (!record && !auto) toast(G.lv.E ? '촛불이 다 꺼졌어요. 이 고리를 처음부터 다시 걸어요' : '처음 자리로 돌아가요');
    S.init(); S.rewind();
    G.busy = true; G.queue = [];
    const list = G.states.slice();
    G.rw = { list, start: performance.now(), dur: Math.max(520, Math.min(1100, list.length * 60)) };
    setTimeout(() => {
      if (record) G.echoes.push(G.cur.slice());
      G.cur = []; recompute();
      const s = last();
      G.anim = { from: s, to: s, start: 0, dur: 1 };
      G.rw = null; G.busy = false;
      if (record) {
        const k = G.echoes.length - 1;
        S.spawn(k); S.setLayers(G.echoes.length);
        R.ring(G.lv.start.x, G.lv.start.y, `rgba(${R.ECHO_RGB[k % 3]},0.9)`);
        R.burst(G.lv.start.x, G.lv.start.y, R.ECHO_COL[k % 3], 20, 1.3);
        G.flash = { color: R.ECHO_COL[k % 3], a: 0.18 };
      } else {
        R.ring(G.lv.start.x, G.lv.start.y, 'rgba(255,214,140,0.9)');
      }
    }, G.rw.dur);
  }

  function undo() {
    if (G.scene !== 'game' || G.busy || G.won) return;
    S.init();
    if (G.cur.length) {
      const prev = last();
      G.cur.pop(); recompute();
      G.anim = { from: prev, to: last(), start: performance.now(), dur: 120 };
      G.undos++;
      S.wait();
      return;
    }
    if (G.echoes.length) {
      const k = G.echoes.length - 1;
      G.cur = G.echoes.pop();
      if (G.cur.length >= G.lv.L) G.cur.pop();
      recompute();
      const s = last();
      G.anim = { from: s, to: s, start: 0, dur: 1 };
      S.setLayers(G.echoes.length); S.erase();
      G.flash = { color: R.ECHO_COL[k % 3], a: 0.15 };
      toast('메아리 ' + (k + 1) + '을(를) 거두고 그 고리로 돌아왔어요', 'blue');
      return;
    }
    toast('더 되돌릴 게 없어요');
  }

  function restartLevel() {
    if (G.scene !== 'game') return;
    G.busy = false; G.won = false;
    const list = G.states.slice();
    S.init(); S.rewind();
    G.busy = true;
    G.rw = { list, start: performance.now(), dur: 700, all: true };
    setTimeout(() => {
      G.echoes = []; G.cur = []; recompute();
      const s = last(); G.anim = { from: s, to: s, start: 0, dur: 1 };
      G.rw = null; G.busy = false; S.setLayers(0);
      R.ring(G.lv.start.x, G.lv.start.y, 'rgba(255,214,140,0.9)');
    }, 700);
  }

  function win() {
    G.busy = true; G.won = true;
    const steps = G.echoes.reduce((n, e) => n + e.length, 0) + G.cur.length;
    const par = parSteps(G.def);
    const stars = steps <= par ? 3 : steps <= par + Math.max(4, Math.ceil(par * 0.3)) ? 2 : 1;
    const prevBest = save.done[G.def.id];
    save.done[G.def.id] = { stars: Math.max(stars, prevBest ? prevBest.stars : 0), steps: Math.min(steps, prevBest ? prevBest.steps : 1e9) };
    persist();
    setTimeout(() => {
      S.win(); G.flash = { color: '#fff0c0', a: 0.5 }; G.shake = 6;
      const ex = G.lv.exit;
      R.burst(ex.x, ex.y, '#ffd890', 40, 2.2, 0.5); R.ring(ex.x, ex.y, 'rgba(255,220,140,1)');
      setTimeout(() => R.ring(ex.x, ex.y, 'rgba(255,240,200,0.8)'), 200);
    }, 140);
    setTimeout(() => {
      if (G.scene !== 'game') return;
      $('clearName').textContent = `${G.def.id} · ${G.def.name}`;
      const spans = $('clearStars').querySelectorAll('span');
      spans.forEach(s => s.classList.remove('on'));
      for (let k = 0; k < stars; k++) setTimeout(() => { spans[k].classList.add('on'); S.star(k); }, 350 + k * 260);
      $('clearStats').innerHTML = `걸음 <b>${steps}</b> · 목표 ${par} 걸음 이하<br>메아리 <b>${G.echoes.length}</b>명과 함께` + (stars < 3 ? '<br><span style="opacity:.7">더 적은 걸음으로 풀면 별 셋!</span>' : '');
      const isLast = G.idx === LIST.length - 1;
      $('bNext').textContent = isLast ? '탑 꼭대기로 →' : '다음 단계 →';
      show('scr-clear');
      $('bNext').focus({ preventScroll: true });
    }, 1700);
  }

  function nextLevel() {
    if (G.idx >= LIST.length - 1) { ending(); return; }
    startLevel(G.idx + 1);
  }

  function ending() {
    G.scene = 'ending';
    R.setTheme(0);
    show('scr-ending');
    S.init(); S.grandBell(); S.playSong('title'); S.setLayers(3);
    const lines = ['뎅 — 뎅 — 뎅.', '백 년 만에, 열두 번째 종이 울렸어요.', '멈춰 있던 모래가 흐르고, 톱니바퀴가 다시 돌기 시작해요.', '함께 걸어 준 메아리들이 하나둘 빛이 되어 흩어졌어요.', '고마워, 어제의 나.'];
    const box = $('endLines'); box.innerHTML = '';
    lines.forEach((l, i) => { const d = document.createElement('div'); d.textContent = l; d.style.animationDelay = (0.6 + i * 1.6) + 's'; box.appendChild(d); });
    $('endStats').classList.add('hidden'); $('endMenu').classList.add('hidden');
    G.endT = performance.now();
    setTimeout(() => {
      $('endStats').textContent = `모든 단계 완료 · ★ ${totalStars()} / ${LIST.length * 3}`;
      $('endStats').classList.remove('hidden'); $('endMenu').classList.remove('hidden');
    }, 0.6e3 + lines.length * 1600 + 400);
  }

  function pause() {
    if (G.scene !== 'game' || G.won) return;
    G.scene = 'pause'; show('scr-pause');
    $('bSfx').textContent = save.sfx ? '효과음 켜짐' : '효과음 꺼짐';
    document.querySelector('#scr-pause .btn.primary').focus({ preventScroll: true });
  }
  function resume() { G.scene = 'game'; show(null); }

  function toggleMusic() {
    save.music = !save.music; persist(); S.init(); S.setMusic(save.music); updateSoundBtn();
    toast(save.music ? '음악 켜짐' : '음악 꺼짐');
  }
  function updateSoundBtn() {
    $('bSound').classList.toggle('off', !save.music);
    $('bTitleSound').textContent = save.music ? '음악 켜짐' : '음악 꺼짐';
  }
  function toggleHint() {
    if (G.scene !== 'game') return;
    $('tipBox').classList.toggle('hidden');
    S.ui();
  }

  // ───────── 단추 ─────────
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-go]');
    if (!b) return;
    S.init(); S.ui();
    const go = b.dataset.go;
    if (go === 'play') {
      let i = LIST.findIndex(d => !save.done[d.id]);
      if (i < 0) i = 0;
      startLevel(i);
    } else if (go === 'select') goSelect();
    else if (go === 'title') goTitle();
    else if (go === 'sound') { toggleMusic(); }
    else if (go === 'resume') resume();
    else if (go === 'restart') { b.blur(); G.scene = 'game'; show(null); if (G.won) loadLevel(G.idx); else restartLevel(); }
    else if (go === 'next') nextLevel();
    else if (go === 'toggleSfx') { save.sfx = !save.sfx; persist(); S.setSfx(save.sfx); b.textContent = save.sfx ? '효과음 켜짐' : '효과음 꺼짐'; }
  });
  $('bMenu').onclick = e => { e.currentTarget.blur(); S.init(); pause(); };
  $('bSound').onclick = e => { e.currentTarget.blur(); toggleMusic(); };
  $('bHint').onclick = e => { e.currentTarget.blur(); S.init(); toggleHint(); };
  $('scr-story').addEventListener('click', storyNext);

  // 터치
  for (const b of document.querySelectorAll('#touch button')) {
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); S.init();
      const k = b.dataset.k;
      if (k === 'rewind') rewind(false); else if (k === 'undo') undo(); else act(k);
    });
  }
  let swipe = null;
  $('cv').addEventListener('pointerdown', e => { if (G.scene === 'game') swipe = { x: e.clientX, y: e.clientY }; });
  $('cv').addEventListener('pointerup', e => {
    if (!swipe || G.scene !== 'game') return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y; swipe = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
    act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'));
  });

  // ───────── 키보드 ─────────
  const KEYMAP = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', KeyW: 'U', KeyS: 'D', KeyA: 'L', KeyD: 'R', Space: 'W', Period: 'W' };
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const code = e.code;
    if (G.scene === 'title') {
      if (code === 'Enter' || code === 'Space') { if (document.activeElement && document.activeElement.tagName === 'BUTTON') return; e.preventDefault(); $('bPlay').click(); }
      return;
    }
    if (G.scene === 'story') { if (code === 'Enter' || code === 'Space' || code === 'Escape') { e.preventDefault(); storyNext(); } return; }
    if (G.scene === 'select') { if (code === 'Escape') goTitle(); return; }
    if (G.scene === 'pause') { if (code === 'Escape' || code === 'KeyP') { e.preventDefault(); resume(); } return; }
    if (G.scene === 'ending') return;
    if (G.scene !== 'game') return;
    if (!$('scr-clear').classList.contains('hidden')) {
      if (code === 'KeyR') { e.preventDefault(); loadLevel(G.idx); }
      if (code === 'Escape') goSelect();
      return;
    }
    if (KEYMAP[code]) {
      e.preventDefault();
      if (e.repeat && (G.busy || G.queue.length)) return;
      act(KEYMAP[code]);
      return;
    }
    if (e.repeat) return;
    if (code === 'KeyR') { e.preventDefault(); rewind(false); }
    else if (code === 'KeyZ' || code === 'Backspace') { e.preventDefault(); undo(); }
    else if (code === 'KeyX') {
      const now = performance.now();
      if (now - G.xArm < 1600) { G.xArm = 0; restartLevel(); toast('처음부터 다시'); }
      else { G.xArm = now; toast('X 를 한 번 더 누르면 이 단계를 처음부터 해요'); }
    }
    else if (code === 'KeyH') toggleHint();
    else if (code === 'KeyM') toggleMusic();
    else if (code === 'Escape' || code === 'KeyP') pause();
  });
  document.addEventListener('pointerdown', () => S.init(), { once: true });
  document.addEventListener('keydown', () => S.init(), { once: true });

  // ───────── 말풍선 도움 ─────────
  function bubble() {
    if (G.busy || !G.def) return null;
    const s = last();
    const P = s.actors[s.actors.length - 1];
    const id = G.def.id, n = G.cur.length, ec = G.echoes.length;
    const tile = E.tileAt(G.lv, P.x, P.y);
    if (id === '1-1' && n === 0) return { x: P.x, y: P.y, text: '방향키로 걸어요' };
    if (id === '1-2' && ec === 0 && n === 0) return { x: P.x, y: P.y, text: '아래 발판을 밟아 봐요' };
    if ((id === '1-2' || id === '1-3') && ec < G.lv.E && n > 0 && tile.t === 'plate') return { x: P.x, y: P.y, text: 'R : 시간 되감기!' };
    if (id === '1-2' && ec === 1 && n === 0) return { x: P.x, y: P.y, text: '메아리가 발판을 밟아 줄 거예요' };
    if (id === '1-4' && ec === 0 && n === 1) return { x: P.x, y: P.y, text: 'Space : 한 박 기다리기' };
    if (id === '2-2' && ec === 0 && s.events.some(e => e.type === 'bump' && e.box)) return { x: P.x, y: P.y, text: '막혀도 계속 밀어 둬요' };
    if (id === '3-2' && ec === 1 && n === 0) return { x: P.x, y: P.y, text: '푸른 빛 앞을 막아 줘요' };
    if (n === G.lv.L - 2) return { x: P.x, y: P.y, text: '곧 종이 울려요!' };
    return null;
  }

  // ───────── 그리기 ─────────
  let lastFrame = performance.now();
  const CAP = Q.has('cap') ? 40 : 0; // 시험용(화면 없는 브라우저): 그리기 횟수 줄이기
  let lastDrawn = 0;
  function frame(ts) {
    if (CAP && ts - lastDrawn < CAP) { requestAnimationFrame(frame); return; }
    lastDrawn = ts;
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
    const { W, H } = R.size();
    const cx = R.ctx();
    if (G.scene === 'game' || G.scene === 'pause') drawGame(now, dt);
    else if (G.scene === 'ending') drawEnding(now);
    else drawTitle(now);
    R.drawParticles(dt);
    R.drawVignette();
    if (G.flash) {
      R.fill(G.flash.color, G.flash.a);
      G.flash.a -= dt * 0.9; if (G.flash.a <= 0) G.flash = null;
    }
    G.shake = Math.max(0, G.shake - dt * 40);
    // 줄 서 있던 입력
    if (G.scene === 'game' && !G.busy && G.queue.length && animP() >= 0.55) act(G.queue.shift());
    if (PERF) { const ms = performance.now() - now; PERF.n++; PERF.sum += ms; PERF.max = Math.max(PERF.max, ms); if (PERF.n % 10 === 0) document.title = `perf n=${PERF.n} avg=${(PERF.sum / PERF.n).toFixed(1)} max=${PERF.max.toFixed(0)} won=${G.won}`; }
    requestAnimationFrame(frame);
  }
  const PERF = Q.has('perf') ? { n: 0, sum: 0, max: 0 } : null;

  function drawGame(now, dt) {
    const { W, H } = R.size();
    R.drawBackground(now, G.rw ? { spin: -40 } : null);
    const lv = G.lv;
    let sFrom, sTo, p;
    if (G.rw) {
      const k = Math.max(0, Math.min(1, (now - G.rw.start) / G.rw.dur));
      const list = G.rw.list;
      const pos = (1 - k * k * (3 - 2 * k)) * (list.length - 1);
      const i0 = Math.floor(pos), i1 = Math.min(list.length - 1, i0 + 1);
      sFrom = list[i1]; sTo = list[i0]; p = 1 - (pos - i0);
      if (list.length === 1) { sFrom = sTo = list[0]; p = 1; }
    } else {
      sFrom = G.anim.from; sTo = G.anim.to; p = animP();
    }
    const rows = G.echoes.length + 1;
    const shakeX = G.shake ? (Math.random() - 0.5) * G.shake : 0, shakeY = G.shake ? (Math.random() - 0.5) * G.shake : 0;
    R.drawBoard({
      lv, def: G.def, sFrom, sTo, p, time: now, dt, rows,
      forecast: G.rw ? null : G.forecast, actorsFrom: sTo,
      bumps: G.anim && G.anim.bumps, shakeX, shakeY, caught: G.caught, won: G.won,
      bubble: G.rw ? null : bubble(),
    });
    // 되감기 화면 효과
    if (G.rw) {
      const k = Math.max(0, Math.min(1, (now - G.rw.start) / G.rw.dur));
      const a = Math.sin(Math.PI * k);
      R.fill('#4060ff', 0.12 * a);
      const c = R.ctx();
      c.save(); c.globalCompositeOperation = 'lighter';
      const cxp = W / 2, cyp = H / 2;
      for (let i = 0; i < 3; i++) {
        const r = ((k * 1.4 + i * 0.33) % 1) * Math.max(W, H) * 0.7;
        c.strokeStyle = `rgba(150,190,255,${0.25 * a * (1 - r / (Math.max(W, H) * 0.7))})`; c.lineWidth = 3;
        c.beginPath(); c.arc(cxp, cyp, r, 0, 6.283); c.stroke();
      }
      c.restore();
      R.drawText(G.rw.all ? '처음으로' : '되감는 중', W / 2, H * 0.5 + 12, 34, `rgba(220,235,255,${0.85 * a})`, 'center', 'bold', '"Gowun Batang", serif');
    }
    // 위쪽 정보
    const act = LV.ACTS.find(a => a.id === G.def.act);
    R.drawText(`${act.id}장 · ${act.name}`, 26, 34, 13, 'rgba(255,216,144,0.8)');
    R.drawText(`${G.def.id}  ${G.def.name}`, 26, 64, 26, '#fff3d6', 'left', 'bold', '"Gowun Batang", serif');
    R.wrapText(G.def.hint, 26, 90, Math.min(420, W * 0.3), 19, 14, 'rgba(246,236,216,0.62)');
    const t = G.rw ? 0 : last().t;
    G.tSmooth += (t - G.tSmooth) * Math.min(1, dt * 12);
    const L = lv.L;
    R.drawClock(W / 2, 54, 30, t, L, G.tSmooth, now, L - t <= 2 && t > 0);
    R.drawText(`${t} / ${L} 박`, W / 2, 112, 13, L - t <= 2 && t > 0 ? '#ff9a9a' : 'rgba(255,216,144,0.85)', 'center');
    if (lv.E > 0) {
      R.drawCandles(W - 190, 40, lv.E, lv.E - G.echoes.length, now);
      R.drawText('메아리', W - 190 - (lv.E - 1) * 26 - 16, 82, 12, 'rgba(255,216,144,0.7)', 'left');
    }
    // 시간표
    R.drawTimeline({ L, echoes: G.echoes, cur: G.cur, states: G.states, tNow: t, time: now });
    R.drawText('↑↓←→ 걷기 · Space 기다리기 · R 되감기 · Z 되돌리기 · H 도움말 · Esc 메뉴', W / 2, H - 14, 12, 'rgba(246,236,216,0.38)', 'center', 'normal');
    // 단계 이름 띠
    if (G.banner) {
      const k = (now - G.banner.t0) / 2200;
      if (k > 1) G.banner = null;
      else {
        const a = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
        R.fill('#000', 0.35 * a);
        R.drawText(G.def.id, W / 2, H * 0.42, 18, `rgba(255,216,144,${a})`, 'center', 'bold', 'Cinzel, serif');
        R.drawText(G.def.name, W / 2, H * 0.42 + 52, 46, `rgba(255,243,214,${a})`, 'center', 'bold', '"Gowun Batang", serif');
        const sub = G.lv.E ? `메아리 ${G.lv.E} · 한 고리 ${L}박` : `한 고리 ${L}박`;
        R.drawText(sub, W / 2, H * 0.42 + 86, 15, `rgba(246,236,216,${0.7 * a})`, 'center', 'normal');
      }
    }
  }

  // 제목 화면: 종과, 원을 따라 걷는 틱과 메아리들
  function drawTitle(now) {
    const { W, H } = R.size();
    R.drawBackground(now);
    const T = Math.min(64, Math.max(40, W / 22));
    const by = H * 0.17;
    if (G.scene === 'title' || G.scene === 'story') R.drawBellAt(W / 2, by + T * 0.6, T * 1.7, now, false);
    // 원 궤도
    const cxp = W / 2, cyp = H * 0.83, rx = Math.min(W * 0.32, 360), ry = H * 0.06;
    const c = R.ctx();
    c.strokeStyle = 'rgba(255,216,144,0.12)'; c.lineWidth = 2; c.setLineDash([6, 8]);
    c.beginPath(); c.ellipse(cxp, cyp, rx, ry, 0, 0, 6.283); c.stroke(); c.setLineDash([]);
    const base = now * 0.00035;
    const who = [];
    for (let i = 3; i >= 0; i--) {
      const a = base - i * 0.55;
      const step = (now * 0.006 - i * 1.3);
      who.push({ i, a, x: cxp + Math.cos(a) * rx, y: cyp + Math.sin(a) * ry, hop: Math.abs(Math.sin(step)) * T * 0.12 });
    }
    who.sort((p, q) => p.y - q.y);
    for (const w of who) {
      const dx = -Math.sin(w.a), dy = Math.cos(w.a);
      const dir = Math.abs(dx) > Math.abs(dy) * 3 ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U');
      R.drawTickAt(w.x, w.y, T, { echo: w.i === 0 ? null : w.i - 1, alpha: w.i === 0 ? 1 : 0.75, dir, hop: w.hop, moved: true, p: 0.5, time: now, idx: w.i });
    }
  }

  function drawEnding(now) {
    const { W, H } = R.size();
    const k = (now - G.endT) / 1000;
    R.drawBackground(now, { spin: 6 });
    const T = Math.min(70, W / 16);
    R.drawBellAt(W / 2, H * 0.2, T * 1.8, now, k < 6);
    // 흩어지는 빛
    if (Math.random() < 0.25) {
      const L0 = { x: Math.random() * W, y: H * (0.6 + Math.random() * 0.4) };
      R.burstScreen && R.burstScreen(L0.x, L0.y);
    }
    const c = R.ctx();
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const r = ((k * 0.35 + i / 3) % 1) * Math.max(W, H) * 0.8;
      c.strokeStyle = `rgba(255,220,150,${0.18 * (1 - r / (Math.max(W, H) * 0.8))})`; c.lineWidth = 3;
      c.beginPath(); c.arc(W / 2, H * 0.2, r, 0, 6.283); c.stroke();
    }
    c.restore();
  }

  // ───────── 시작 ─────────
  R.onResize = () => {};
  goTitle();
  // 시험용: ?level=1-3 바로 시작, ?auto 자동 풀이
  const qLevel = Q.get('level');
  if (qLevel) {
    const i = LIST.findIndex(d => d.id === qLevel);
    if (i >= 0) { save.seenStory = true; save.seenAct = { 1: true, 2: true, 3: true }; loadLevel(i); }
  }
  if (Q.get('scene') === 'select') goSelect();
  if (Q.get('scene') === 'ending') ending();
  if (Q.has('auto') && G.scene === 'game') autoPlay();

  function autoPlay() {
    const sol = G.def.sol;
    let li = 0, ai = 0;
    const speed = +(Q.get('speed') || 1);
    const STOP = Q.get('stop') ? Q.get('stop').split(',').map(Number) : null; // 예: stop=2,4 → 3번째 고리 5번째 걸음 전에 멈춤
    const tickMs = 170 / speed;
    const iv = setInterval(() => {
      if (G.won) { clearInterval(iv); document.title = 'AUTO-WON ' + G.def.id; return; }
      if (G.busy || G.scene !== 'game' || G.queue.length || animP() < 1) return;
      if (STOP && li === STOP[0] && ai === STOP[1]) { clearInterval(iv); return; }
      if (G.won) { clearInterval(iv); return; }
      const s = sol[li];
      if (ai < s.length) { act(s[ai]); ai++; return; }
      if (li < sol.length - 1) {
        if (G.cur.length === s.length && G.cur.length < G.lv.L) rewind(false);
        li++; ai = 0;
      }
    }, tickMs);
  }
  window.__G = G;
  requestAnimationFrame(frame);
})();
