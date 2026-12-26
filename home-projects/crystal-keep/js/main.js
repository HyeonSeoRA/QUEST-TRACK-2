'use strict';
// 시작, 화면 전환, 조작, 매 프레임 돌리기
(() => {
  const $ = id => document.getElementById(id);
  const P = TD.params;
  const SAVE_KEY = 'crystalKeep.v1';

  // ---------- 저장 ----------
  const save = (() => {
    let d = {};
    try { d = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { d = {}; }
    // 별은 지도 이름으로 저장 (예전 저장은 [초록, 서리, 용암] 순서 배열)
    if (Array.isArray(d.stars)) { const old = d.stars; d.stars = { meadow: old[0] || 0, snow: old[1] || 0, lava: old[2] || 0 }; }
    d.stars = d.stars || {};
    d.settings = Object.assign({ vol: 0.8, sfx: 0.8, music: 0.6, quality: 'high' }, d.settings || {});
    return d;
  })();
  const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } };

  // ---------- 그래픽 품질 ----------
  const qName = P.get('q') || save.settings.quality;
  const Q = {
    high: { post: true, shadows: true, shadowSize: 2048, msaa: 4, pixelRatio: 2, terrainSeg: 210, treeCount: 1100, tuftCount: 3400, particles: 380, flatTerrain: false, tilt: 1 },
    mid:  { post: true, shadows: true, shadowSize: 1024, msaa: 2, pixelRatio: 1.25, terrainSeg: 150, treeCount: 750, tuftCount: 1800, particles: 220, flatTerrain: false, tilt: 0.8 },
    low:  { post: false, shadows: false, shadowSize: 512, msaa: 0, pixelRatio: 1, terrainSeg: 100, treeCount: 350, tuftCount: 600, particles: 100, flatTerrain: true },
  }[qName] || null;

  const audio = new TD.Audio(save.settings);
  const view = new TD.View($('gl'), Q, audio);

  // ---------- 상태 ----------
  let game = null, bot = null, mode = 'title', speed = 1, paused = false;
  let buildType = null, hover = null, mapIndex = 0, demo = false;
  const auto = P.has('auto');
  const turbo = Number(P.get('turbo') || 1);

  // 탑 사진
  const thumbs = TD.Models.thumbs(view.renderer);

  // ---------- 화면 ----------
  const screens = ['scr-title', 'scr-maps', 'scr-pause', 'scr-end', 'scr-settings', 'scr-how'];
  function show(id, keep = false) {
    for (const s of screens) if (!keep || s === id) $(s).classList.toggle('hidden', s !== id);
  }
  function hideAll() { for (const s of screens) $(s).classList.add('hidden'); }
  let overlayBack = null;

  function startDemo() {
    demo = true; mode = 'title';
    game = new TD.Game(0); bot = new TD.AutoBot(game);
    view.setGame(game);
    view.cam = { yaw: -0.6, pitch: 0.62, dist: 52, tx: 0, tz: 0 };
    $('hud').classList.add('hidden');
    show('scr-title');
  }

  function startGame(i) {
    audio.init();
    demo = false; mapIndex = i; mode = 'play'; paused = false; speed = 1; buildType = null;
    game = new TD.Game(i); bot = auto ? new TD.AutoBot(game) : null;
    view.setGame(game);
    view.cam = { yaw: -0.35, pitch: 0.98, dist: 44, tx: 0, tz: 1.5 };
    hideAll(); $('hud').classList.remove('hidden'); $('towerPanel').classList.add('hidden');
    $('hMap').textContent = game.map.name;
    setSpeed(auto ? turbo : 1);
    audio.startMusic(game.map.theme);
    banner(game.map.name, game.map.desc);
    // 시험용: 앞부분을 화면 없이 빨리 돌리기 (?auto&skip=초)
    if (P.get('cam')) { const [yaw, pitch, dist, tx, tz] = P.get('cam').split(',').map(Number); view.cam = { yaw, pitch, dist, tx, tz }; }
    const skip = Number(P.get('skip') || 0);
    if (bot && skip) { while (game.time < skip && game.state === 'play') { bot.tick(1 / 30); game.update(1 / 30); game.events.length = 0; } }
    refreshBuild(); refreshHud(true);
    if (P.has('selfirst') && game.towers.length) setTimeout(() => selectTower(game.towers[game.towers.length - 1]), 50);
  }

  function endGame() {
    mode = 'end';
    const won = game.state === 'won', st = game.stars();
    if (won) {
      save.stars[game.map.id] = Math.max(save.stars[game.map.id] || 0, st);
      store();
    }
    audio.play(won ? 'win' : 'lose'); audio.setIntensity(0);
    $('endTitle').textContent = won ? '수정을 지켜 냈다!' : '수정이 깨졌다…';
    $('endTitle').className = won ? 'win' : 'lose';
    $('endStars').innerHTML = [0, 1, 2].map(i => `<span class="${i < st ? 'on' : ''}" style="animation-delay:${0.3 + i * 0.25}s">★</span>`).join('');
    $('endStats').innerHTML = `<div>웨이브 <b>${game.wave}/${game.waves.length}</b></div><div>남은 수정 <b>${game.lives}</b></div><div>쓰러뜨린 적 <b>${game.stats.kills}</b></div><div>지은 탑 <b>${game.stats.built}</b></div>`;
    $('btnNext').style.display = won && mapIndex < TD.MAPS.length - 1 ? '' : 'none';
    setTimeout(() => { if (mode === 'end') show('scr-end'); }, 1400);
    if (auto) setTimeout(() => document.title = (won ? 'AUTO-WON' : 'AUTO-LOST') + ` lives=${game.lives} wave=${game.wave}`, 50);
  }

  // ---------- 지도 카드 ----------
  // 지도 모양 미리보기 (길·물·수정·문을 작은 그림으로)
  function mapSvg(m, th) {
    const W = m.cols, H = m.rows, paths = m.paths || [m.path];
    const blocks = m.block.map(([c, r, w, h, k]) => k === 'water'
      ? `<rect x="${c}" y="${r}" width="${w}" height="${h}" rx="0.8" fill="${th.water}" opacity=".9"/>`
      : `<rect x="${c + 0.15}" y="${r + 0.15}" width="${w - 0.3}" height="${h - 0.3}" rx="0.5" fill="${k === 'tree' ? th.foliage[0] : th.rock}" opacity=".85"/>`).join('');
    const lines = paths.map(P => `<polyline points="${P.map(([c, r]) => `${c + 0.5},${r + 0.5}`).join(' ')}" fill="none" stroke="${th.path}" stroke-width="1" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
    const doors = paths.map(P => `<circle cx="${Math.max(0.5, Math.min(W - 0.5, P[0][0] + 0.5))}" cy="${Math.max(0.5, Math.min(H - 0.5, P[0][1] + 0.5))}" r="0.75" fill="#b070ff"/>`).join('');
    const e = paths[0][paths[0].length - 1];
    return `<svg class="mc-svg" viewBox="-0.5 -0.5 ${W + 1} ${H + 1}" preserveAspectRatio="xMidYMid slice">
      <rect x="-0.5" y="-0.5" width="${W + 1}" height="${H + 1}" fill="${th.grass[0]}"/>${blocks}${lines}${doors}
      <polygon points="${e[0] + 0.5},${e[1] - 0.6} ${e[0] + 1.2},${e[1] + 0.5} ${e[0] + 0.5},${e[1] + 1.6} ${e[0] - 0.2},${e[1] + 0.5}" fill="${th.crystal}" class="mc-crys"/></svg>`;
  }
  function mapCards() {
    $('mapCards').innerHTML = '';
    TD.MAPS.forEach((m, i) => {
      const locked = i > 0 && !save.stars[TD.MAPS[i - 1].id] && !P.has('unlock');
      const got = save.stars[m.id] || 0;
      const th = TD.THEMES[m.theme];
      const el = document.createElement('button');
      el.className = 'map-card' + (locked ? ' locked' : '');
      el.style.setProperty('--a', th.skyTop); el.style.setProperty('--b', th.grass[0]); el.style.setProperty('--c', th.crystal);
      el.innerHTML = `<div class="mc-art">${mapSvg(m, th)}<div class="mc-num">${i + 1}</div>${m.paths ? '<div class="mc-tag">두 갈래 길</div>' : ''}</div>
        <div class="mc-body"><div class="mc-en">${m.en}</div><div class="mc-name">${m.name}</div><div class="mc-desc">${m.desc}</div>
        <div class="mc-meta">웨이브 ${m.waves} · 시작 💰${m.gold}</div>
        <div class="mc-stars">${[0, 1, 2].map(k => `<span class="${k < got ? 'on' : ''}">★</span>`).join('')}</div></div>
        ${locked ? '<div class="mc-lock"><span>🔒 앞 지도를 깨면 열려요</span></div>' : ''}`;
      el.onclick = () => { if (locked) { audio.init(); audio.play('deny'); return; } audio.play('click'); startGame(i); };
      $('mapCards').appendChild(el);
    });
  }

  // ---------- 건설 단추 ----------
  function buildBar() {
    const bb = $('buildBar'); bb.innerHTML = '';
    for (const type of TD.TOWER_ORDER) {
      const T = TD.TOWERS[type];
      const b = document.createElement('button');
      b.className = 'tcard'; b.dataset.type = type;
      b.style.setProperty('--tc', T.color);
      b.innerHTML = `<img src="${thumbs[type]}" alt=""><div class="tc-name">${T.name}</div><div class="tc-cost">💰${T.cost}</div><kbd>${T.key}</kbd>${T.air ? '' : '<span class="tc-noair">땅만</span>'}`;
      b.onclick = (e) => { e.stopPropagation(); chooseBuild(buildType === type ? null : type); };
      b.onmouseenter = () => tip(`<b style="color:${T.color}">${T.name}</b> 💰${T.cost}<br>${T.desc}<br><span class="dim">사정거리 ${T.lv[0].range} · 피해 ${T.lv[0].dmg}${T.lv[0].chain ? ' · 튀는 수 ' + T.lv[0].chain : ''}${T.lv[0].splash ? ' · 폭발 범위 ' + T.lv[0].splash : ''}${T.lv[0].slow ? ' · 느리게 ' + Math.round(T.lv[0].slow * 100) + '%' : ''}</span>`, b);
      b.onmouseleave = () => tip(null);
      bb.appendChild(b);
    }
  }
  function refreshBuild() {
    for (const b of $('buildBar').children) {
      const T = TD.TOWERS[b.dataset.type];
      b.classList.toggle('on', buildType === b.dataset.type);
      b.classList.toggle('poor', game && game.gold < T.cost);
    }
  }
  function chooseBuild(type) {
    audio.init();
    if (type && game.gold < TD.TOWERS[type].cost) { audio.play('deny'); flashRes('hGold'); return; }
    buildType = type; selectTower(null);
    if (!type) view.hideGhost();
    audio.play('click');
    refreshBuild();
  }
  function flashRes(id) { const el = $(id).parentElement; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }

  // ---------- 탑 정보 창 ----------
  let selected = null;
  function selectTower(t) {
    selected = t; view.select(t);
    $('towerPanel').classList.toggle('hidden', !t);
    if (t) refreshPanel();
  }
  const MODE_NAME = { first: '맨 앞', strong: '가장 튼튼', close: '가장 가까움' };
  function refreshPanel() {
    const t = selected; if (!t) return;
    const T = TD.TOWERS[t.type], S = T.lv[t.lvl], N = T.lv[t.lvl + 1];
    $('tpImg').src = thumbs[t.type];
    $('tpName').textContent = T.name; $('tpName').style.color = T.color;
    $('tpLvl').innerHTML = [0, 1, 2].map(i => `<span class="${i <= t.lvl ? 'on' : ''}">◆</span>`).join('') + ` <span class="dim">레벨 ${t.lvl + 1}</span>`;
    const row = (k, a, b) => `<div><span>${k}</span><b>${a}</b>${b != null && b !== a ? `<i>→ ${b}</i>` : ''}</div>`;
    let h = row('피해', S.dmg, N && N.dmg) + row('사정거리', S.range, N && N.range) + row('공격 간격', S.rate + '초', N && N.rate + '초');
    if (S.splash) h += row('폭발 범위', S.splash, N && N.splash);
    if (S.slow) h += row('느리게', Math.round(S.slow * 100) + '%', N && Math.round(N.slow * 100) + '%');
    if (S.chain) h += row('튀는 수', S.chain, N && N.chain);
    h += `<div class="dim small">쓰러뜨림 ${t.kills} · 준 피해 ${Math.round(t.dealt)}</div>`;
    $('tpStats').innerHTML = h;
    $('tpMode').innerHTML = t.type === 'frost' ? '<span class="dim">둘레의 모든 적을 얼려요</span>' :
      `노리는 적 <kbd>T</kbd> ` + Object.keys(MODE_NAME).map(m => `<button data-m="${m}" class="${t.mode === m ? 'on' : ''}">${MODE_NAME[m]}</button>`).join('');
    for (const b of $('tpMode').querySelectorAll('button')) b.onclick = () => { t.mode = b.dataset.m; audio.play('click'); refreshPanel(); };
    const up = game.upgradeCost(t);
    $('btnUp').innerHTML = up == null ? '최고 레벨' : `강화 💰${up} <kbd>U</kbd>`;
    $('btnUp').disabled = up == null;
    $('btnUp').classList.toggle('poor', up != null && game.gold < up);
    $('btnSell').innerHTML = `팔기 💰${game.sellValue(t)} <kbd>X</kbd>`;
  }
  function doUpgrade() {
    if (!selected) return;
    if (!game.upgrade(selected)) { audio.play('deny'); flashRes('hGold'); return; }
    refreshPanel();
  }
  function doSell() { if (!selected) return; game.sell(selected); selectTower(null); }

  // ---------- 위쪽 정보 ----------
  let lastHud = '';
  function refreshHud(force) {
    if (!game) return;
    $('hGold').textContent = game.gold;
    $('hLives').textContent = game.lives;
    $('hWave').textContent = `${game.wave}/${game.waves.length}`;
    const key = game.wave + '|' + (game.countdown === null ? 'n' : Math.ceil(game.countdown)) + '|' + game.spawnQ.length;
    if (key !== lastHud || force) {
      lastHud = key;
      const n = game.wave; // 다음 웨이브 번호 (0부터)
      const info = game.waveInfo(n);
      const box = $('waveBox');
      box.classList.toggle('hidden', !info);
      if (info) {
        $('wbTitle').textContent = `다음 웨이브 ${n + 1}` + (game.waves[n].some(g => g.type === 'boss') ? ' · 거인!' : '');
        $('wbList').innerHTML = Object.entries(info).map(([k, v]) => `<span class="en en-${k}" title="${TD.ENEMIES[k].name}: ${TD.ENEMIES[k].desc}"><i></i>${TD.ENEMIES[k].name} ×${v}</span>`).join('');
        const cd = game.countdown;
        $('btnWave').innerHTML = game.wave === 0 ? '웨이브 시작 <kbd>Space</kbd>' : cd === null ? '아직 나오는 중…' : `지금 부르기 (${Math.ceil(cd)}) <kbd>Space</kbd>`;
        $('btnWave').disabled = game.wave > 0 && cd === null;
        $('wbBonus').textContent = cd !== null && game.wave > 0 ? `일찍 부르면 +💰${Math.floor(cd * 2)}` : '';
      }
    }
    refreshBuild();
    if (selected) {
      const up = game.upgradeCost(selected);
      $('btnUp').classList.toggle('poor', up != null && game.gold < up);
    }
  }

  // ---------- 알림 ----------
  let bannerT = null;
  function banner(big, small = '', cls = '') {
    const b = $('banner');
    b.className = 'banner show ' + cls;
    b.innerHTML = `<div class="bn-big">${big}</div>${small ? `<div class="bn-small">${small}</div>` : ''}`;
    clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('show'), 2400);
  }
  function tip(html, anchor) {
    const t = $('tip');
    if (!html) { t.classList.add('hidden'); return; }
    t.innerHTML = html; t.classList.remove('hidden');
    const r = anchor.getBoundingClientRect();
    t.style.left = Math.max(8, Math.min(innerWidth - 290, r.left + r.width / 2 - 140)) + 'px';
    t.style.bottom = (innerHeight - r.top + 10) + 'px';
  }

  function onEvents() {
    for (const ev of game.events) {
      if (ev.k === 'wave' && !demo) {
        audio.play(ev.boss ? 'boss' : 'wave');
        let s = ev.bonus ? `일찍 불러서 +💰${ev.bonus}` : '';
        if (ev.wg) s += (s ? ' · ' : '') + `웨이브 보급 +💰${ev.wg}`;
        if (ev.boss) banner('용암 거인이 깨어났다!', '포효하면 가까운 탑이 잠시 멈춰요', 'boss');
        else banner(`웨이브 ${ev.n}`, s);
        audio.setIntensity(1);
      }
      if (ev.k === 'leak' && !demo) flashRes('hLives');
      if ((ev.k === 'won' || ev.k === 'lost') && !demo) setTimeout(endGame, 10);
    }
  }

  // ---------- 조작 ----------
  const cv = $('gl');
  let drag = null;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointerdown', e => {
    audio.init();
    drag = { b: e.button, x: e.clientX, y: e.clientY, moved: 0, shift: e.shiftKey };
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      const c = view.cam;
      if (drag.b === 2 || (drag.b === 0 && drag.moved > 8 && !buildType && mode !== 'play') || (drag.b === 0 && drag.moved > 8 && e.altKey)) { c.yaw -= dx * 0.006; c.pitch += dy * 0.005; }
      else if (drag.b === 1 || (drag.b === 0 && drag.moved > 8 && mode === 'play')) {
        const k = c.dist * 0.0016;
        c.tx -= (Math.cos(c.yaw) * dx - Math.sin(c.yaw) * dy) * k;
        c.tz -= (-Math.sin(c.yaw) * dx - Math.cos(c.yaw) * dy) * k;
      }
    }
    if (mode !== 'play' || !game) return;
    hover = view.pickTile(e.clientX, e.clientY);
    updateGhost();
  });
  cv.addEventListener('pointerup', e => {
    const d = drag; drag = null;
    if (!d || mode !== 'play' || paused) return;
    if (d.moved > 8) return;
    if (d.b === 2) { chooseBuild(null); selectTower(null); return; }
    if (d.b !== 0) return;
    const p = view.pickTile(e.clientX, e.clientY); if (!p) return;
    if (buildType) {
      if (game.canBuild(p.c, p.r) && game.gold >= TD.TOWERS[buildType].cost) {
        game.build(buildType, p.c, p.r);
        if (!e.shiftKey && game.gold < TD.TOWERS[buildType].cost) { buildType = null; view.hideGhost(); }
        else if (!e.shiftKey) { buildType = null; view.hideGhost(); }
        refreshBuild(); updateGhost();
      } else audio.play('deny');
      return;
    }
    const t = game.inGrid(p.c, p.r) ? game.towerAt(p.c, p.r) : null;
    selectTower(t);
    if (t) audio.play('click');
  });
  cv.addEventListener('wheel', e => { e.preventDefault(); view.cam.dist *= Math.exp(e.deltaY * 0.0012); }, { passive: false });
  function updateGhost() {
    if (!buildType || !hover || !game.inGrid(hover.c, hover.r)) { if (buildType) view.hideGhost(); if (buildType && hover) view.world.gridLines.visible = true; return; }
    view.showGhost(buildType, hover.c, hover.r, game.canBuild(hover.c, hover.r) && game.gold >= TD.TOWERS[buildType].cost);
  }

  const keys = new Set();
  window.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    keys.add(e.code);
    if (mode !== 'play') { if (e.code === 'Escape' && overlayBack) overlayBack(); return; }
    if (e.code === 'Escape') { if (buildType || selected) { chooseBuild(null); selectTower(null); } else togglePause(); return; }
    if (paused) return;
    const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
    if (n >= 0) chooseBuild(buildType === TD.TOWER_ORDER[n] ? null : TD.TOWER_ORDER[n]);
    if (e.code === 'Space') { e.preventDefault(); callWave(); }
    if (e.code === 'KeyU') doUpgrade();
    if (e.code === 'KeyX' || e.code === 'Delete') doSell();
    if (e.code === 'KeyT' && selected && selected.type !== 'frost') { const ms = Object.keys(MODE_NAME); selected.mode = ms[(ms.indexOf(selected.mode) + 1) % 3]; audio.play('click'); refreshPanel(); }
    if (e.code === 'KeyF') setSpeed(speed % 3 + 1);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  function callWave() {
    if (!game || game.state !== 'play') return;
    if (game.wave > 0 && game.countdown === null) { audio.play('deny'); return; }
    audio.init();
    game.callWave();
    refreshHud(true);
  }
  function setSpeed(s) {
    speed = s;
    for (const b of $('speedBtns').children) b.classList.toggle('on', Number(b.dataset.s) === Math.min(3, s));
  }
  function togglePause(v) {
    paused = v === undefined ? !paused : v;
    if (paused) { show('scr-pause'); overlayBack = () => togglePause(false); }
    else { hideAll(); overlayBack = null; }
  }

  // ---------- 단추 ----------
  $('btnStart').onclick = () => { audio.init(); audio.play('click'); mapCards(); show('scr-maps'); overlayBack = () => show('scr-title'); audio.startMusic('title'); };
  $('btnMapsBack').onclick = () => { audio.play('click'); show('scr-title'); };
  $('btnHow').onclick = () => { audio.init(); audio.play('click'); show('scr-how'); overlayBack = () => show('scr-title'); };
  $('btnHowClose').onclick = () => { audio.play('click'); show('scr-title'); };
  $('btnSettings').onclick = () => { audio.init(); openSettings(() => show('scr-title')); };
  $('btnPauseSettings').onclick = () => openSettings(() => show('scr-pause'));
  $('btnWave').onclick = callWave;
  $('btnUp').onclick = doUpgrade;
  $('btnSell').onclick = doSell;
  $('btnPause').onclick = () => togglePause(true);
  $('btnResume').onclick = () => togglePause(false);
  $('btnRestart').onclick = () => startGame(mapIndex);
  $('btnQuit').onclick = () => { audio.stopMusic(); startDemo(); mapCards(); show('scr-maps'); audio.startMusic('title'); };
  $('btnRetry').onclick = () => startGame(mapIndex);
  $('btnNext').onclick = () => startGame(mapIndex + 1);
  $('btnEndMaps').onclick = () => { startDemo(); mapCards(); show('scr-maps'); audio.startMusic('title'); };
  for (const b of $('speedBtns').children) b.onclick = () => { setSpeed(Number(b.dataset.s)); audio.play('click'); };

  function openSettings(back) {
    const s = save.settings;
    $('sVol').value = s.vol; $('sSfx').value = s.sfx; $('sMusic').value = s.music; $('sQuality').value = s.quality;
    show('scr-settings');
    overlayBack = $('btnSettingsClose').onclick = () => { audio.play('click'); back(); };
  }
  for (const [id, k] of [['sVol', 'vol'], ['sSfx', 'sfx'], ['sMusic', 'music']]) {
    $(id).oninput = () => { save.settings[k] = Number($(id).value); audio.applyVolume(); store(); };
  }
  $('sQuality').onchange = () => { save.settings.quality = $('sQuality').value; store(); location.reload(); };

  // 하는 방법: 적 소개
  $('howGrid').innerHTML = Object.entries(TD.ENEMIES).map(([k, E]) => `<div class="en en-${k}"><i></i><b>${E.name}</b><span>${E.desc}</span></div>`).join('');

  // ---------- 매 프레임 ----------
  let last = performance.now(), hudT = 0, frames = 0;
  const capMode = P.has('cap'), noRender = P.has('norender');
  function frame() {
    if (noRender) setTimeout(frame, 4); else requestAnimationFrame(frame);
    const now = performance.now();
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (capMode) dt = 1 / 30;
    frames++; if (auto) document.body.dataset.f = frames;
    if (game) {
      if (!paused && (mode === 'play' || mode === 'title')) {
        const steps = mode === 'title' ? 1 : speed;
        for (let i = 0; i < steps; i++) {
          if (bot) bot.tick(dt);
          game.update(dt);
          // 시험용(?norender): 사건 처리 코드도 같이 돌려 본다
          if (noRender && mode === 'play') { onEvents(); view.consume(); view.sync(dt); }
        }
        if (mode === 'title' && game.state !== 'play') startDemo();
        if (auto && mode === 'play' && frames % 15 === 0) document.title = `AUTO t=${game.time.toFixed(0)} wave=${game.wave} en=${game.enemies.length} gold=${game.gold} lives=${game.lives}`;
      }
      if (mode === 'play') {
        onEvents();
        hudT -= dt; if (hudT <= 0) { hudT = 0.1; refreshHud(); if (selected) refreshPanel(); }
        // 키보드로 카메라
        const c = view.cam, k = dt * c.dist * 0.9;
        const f = (keys.has('KeyW') ? 1 : 0) - (keys.has('KeyS') ? 1 : 0), r = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
        c.tx += (-Math.sin(c.yaw) * f + Math.cos(c.yaw) * r) * k; c.tz += (-Math.cos(c.yaw) * f - Math.sin(c.yaw) * r) * k;
        if (keys.has('KeyQ')) c.yaw += dt * 1.5; if (keys.has('KeyE')) c.yaw -= dt * 1.5;
        if (game.state === 'play' && !game.enemies.length && !game.spawnQ.length) audio.setIntensity(0);
      } else if (mode === 'title') {
        view.cam.yaw += dt * 0.05;
      }
    }
    if (!noRender || frames % 300 === 0) view.render(dt);
  }

  // ---------- 시작 ----------
  buildBar();
  $('loading').remove();
  const mp = P.get('map');
  if (mp !== null) startGame(Math.max(0, Math.min(TD.MAPS.length - 1, Number(mp))));
  else startDemo();
  if (P.has('maps') && mp === null) { mapCards(); show('scr-maps'); }   // 시험용: 지도 고르기 화면 바로 보기
  if (P.has('shot')) {
    // 표지 사진 모드: 화면 글자를 숨긴다
    document.body.classList.add('shot');
  }
  frame();

  // ---------- 시험용: 마우스·키보드를 흉내 내서 화면 조작을 확인 (?uitest) ----------
  if (P.has('uitest')) setTimeout(() => {
    const fails = [];
    const check = (ok, name) => { if (!ok) fails.push(name); };
    const key = code => window.dispatchEvent(new KeyboardEvent('keydown', { code }));
    const clickTile = (c, r, button = 0) => {
      const p = game.tileToWorld(c, r);
      const v = new THREE.Vector3(p.x, 0, p.z).project(view.camera);
      const x = (v.x * 0.5 + 0.5) * view.w, y = (-v.y * 0.5 + 0.5) * view.h;
      for (const t of ['pointermove', 'pointerdown', 'pointerup']) cv.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, button, pointerId: 1, bubbles: true }));
    };
    $('btnStart').click(); check(!$('scr-maps').classList.contains('hidden'), 'maps');
    $('mapCards').children[0].click(); check(mode === 'play' && game.mapIndex === 0, 'start');
    view.updateCamera(0); view.camera.updateMatrixWorld();
    let spot = null;
    for (let r = 0; r < game.map.rows && !spot; r++) for (let c = 0; c < game.map.cols; c++) if (game.canBuild(c, r) && Math.abs(c - 9) + Math.abs(r - 6) < 4) { spot = { c, r }; break; }
    key('Digit1'); check(buildType === 'arrow', 'choose');
    clickTile(spot.c, spot.r); check(game.towers.length === 1, 'build');
    const g0 = game.gold;
    clickTile(spot.c, spot.r); check(selected === game.towers[0], 'select');
    key('KeyU'); check(game.towers[0].lvl === 1 && game.gold === g0 - 70, 'upgrade');
    key('KeyT'); check(game.towers[0].mode === 'strong', 'mode');
    key('KeyX'); check(game.towers.length === 0 && !selected, 'sell');
    key('Digit2'); clickTile(spot.c, spot.r); check(game.towers.length === 1 && game.towers[0].type === 'cannon', 'build2');
    key('Space'); check(game.wave === 1, 'wave');
    key('Escape'); check(paused && !$('scr-pause').classList.contains('hidden'), 'pause');
    key('Escape'); check(!paused && $('scr-pause').classList.contains('hidden'), 'resume');
    key('KeyF'); check(speed === 2, 'speed');
    $('btnPause').click(); $('btnPauseSettings').click(); check(!$('scr-settings').classList.contains('hidden'), 'settings');
    $('btnSettingsClose').click(); check(!$('scr-pause').classList.contains('hidden'), 'settingsBack');
    $('btnRestart').click(); check(game.towers.length === 0 && game.wave === 0 && !paused, 'restart');
    game.lives = 0; game.update(0.01);
    const t0 = performance.now();
    const wait = () => {
      if (mode === 'play') onEvents();   // 화면 없는 시험에서는 그림 틀이 거의 안 돌아서 직접 사건을 처리
      if ($('scr-end').classList.contains('hidden') && performance.now() - t0 < 60000) return setTimeout(wait, 200);
      check(!$('scr-end').classList.contains('hidden'), 'endScreen');
      $('btnEndMaps').click(); check(!$('scr-maps').classList.contains('hidden') && mode === 'title', 'backToMaps');
      document.title = fails.length ? 'UITEST FAIL ' + fails.join(',') : 'UITEST OK';
    };
    wait();
  }, 300);
})();
