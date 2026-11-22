/* 메인 — 입력(키보드·마우스·게임패드), 저장, 장면 흐름(메뉴 → 챕터 → 전투 → 결과 → 강화 → 엔딩), 그리기 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const S = GM.S, { clamp, rand, sign } = GM.U;
  const W = VIEW.W, H = VIEW.H;
  const cv = $('game'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const AUTO = !!new URLSearchParams(location.search).get('auto');

  // ═════════ 설정과 저장 ═════════
  const LS = 'qt2.thousand.';
  function lget(k, d) { try { const v = localStorage.getItem(LS + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lset(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { } }
  const OPT = GM.OPT;
  Object.assign(OPT, { music: 7, sfx: 8, shake: 1, flash: 1, bloom: 1 }, lget('opts4', {}));
  const ZERO_UP = () => ({ hp: 0, dmg: 0, speed: 0, scroll: 0, gauge: 0, leech: 0, armor: 0, combo: 0 });
  // 저장 데이터가 손상됐거나 일부가 비어 있어도 게임이 멈추지 않게 값을 다듬어요
  function normalizeSave(sv) {
    if (!sv || typeof sv !== 'object' || sv.v !== 1) return null;
    const z = ZERO_UP(), up = {};
    for (const k in z) up[k] = clamp(Math.floor(+(sv.up && sv.up[k]) || 0), 0, 9);
    const ranks = {};
    for (let i = 0; i < 6; i++) { const r = sv.ranks && sv.ranks[i]; if (typeof r === 'string' && 'SABC'.indexOf(r) >= 0 && r) ranks[i] = r; }
    return { v: 1, ch: clamp(Math.floor(+sv.ch || 0), 0, 6), unlocked: clamp(Math.floor(+sv.unlocked || 0), 0, 5), diff: clamp(Math.floor(+sv.diff || 0), 0, 2), up, ranks, deaths: Math.max(0, Math.floor(+sv.deaths || 0)) };
  }
  let save = normalizeSave(lget('save3', null));
  for (const k of ['music', 'sfx']) OPT[k] = clamp(Math.round(+OPT[k]), 0, 10) || 0;
  for (const k of ['shake', 'flash', 'bloom']) OPT[k] = OPT[k] ? 1 : 0;
  const persist = () => lset('save3', save);
  const freshSave = diff => ({ v: 1, ch: 0, unlocked: 0, diff, up: ZERO_UP(), ranks: {}, deaths: 0 });
  function applyAudioOpts() { Snd.setVol('music', OPT.music / 10); Snd.setVol('sfx', OPT.sfx / 10); }

  // ═════════ 입력 ═════════
  const keys = {}, pressed = {};
  addEventListener('keydown', e => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed[e.code] = true;
    keys[e.code] = true; Snd.init();
    if (e.code === 'KeyM' && scene !== 'boot') { Snd.toggleMute(); UI.toast(Snd.isMuted() ? '소리 끔' : '소리 켬', 1200); }
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (scene === 'play' && !UI.dlgActive()) openPause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && scene === 'play' && !UI.dlgActive()) openPause(); });
  $('stage').addEventListener('mousedown', e => { if (e.button === 0) { Snd.init(); if (scene === 'play' && !UI.dlgActive()) pressed.KeyJ = true; } });
  $('stage').addEventListener('contextmenu', e => e.preventDefault());
  const jp = (...c) => c.some(k => pressed[k]);
  const held = (...c) => c.some(k => keys[k]);

  // 게임패드: 스틱/십자키는 방향키로, 버튼은 키 이름으로 바꿔서 같은 코드로 처리해요
  const padPrev = {};
  function pollPad() {
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null; for (const g of list) if (g && g.connected) { gp = g; break; }
    if (!gp) { for (const k of ['PadLeft', 'PadRight', 'PadUp', 'PadDown']) keys[k] = false; return; }
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, b = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const st = {
      PadLeft: ax < -0.4 || b(14), PadRight: ax > 0.4 || b(15), PadUp: ay < -0.4 || b(12), PadDown: ay > 0.4 || b(13),
      PadA: b(0), PadB: b(1), PadX: b(2), PadY: b(3), PadLB: b(4), PadRB: b(5), PadRT: b(7), PadStart: b(9)
    };
    for (const k in st) { if (st[k] && !padPrev[k]) { pressed[k] = true; Snd.init(); } padPrev[k] = st[k]; keys[k] = st[k]; }
  }
  const K_CONFIRM = ['Enter', 'Space', 'KeyJ', 'KeyZ', 'PadA'], K_BACK = ['Escape', 'Backspace', 'PadB'], K_PAUSE = ['KeyP', 'Escape', 'PadStart'];
  const confirmP = () => jp(...K_CONFIRM);

  function readInput() {
    if (S.bot) return botInput();
    const L = held('ArrowLeft', 'KeyA', 'PadLeft'), R = held('ArrowRight', 'KeyD', 'PadRight'), Up = held('ArrowUp', 'KeyW', 'PadUp'), D = held('ArrowDown', 'KeyS', 'PadDown');
    return {
      mx: (R ? 1 : 0) - (L ? 1 : 0), my: (D ? 1 : 0) - (Up ? 1 : 0),
      jump: jp('Space', 'KeyK', 'PadA'), atk: jp('KeyJ', 'KeyZ', 'PadX'), dash: jp('KeyX', 'ShiftLeft', 'ShiftRight', 'PadB', 'PadLB'),
      special: jp('KeyL', 'KeyC', 'PadY'), awaken: jp('KeyU', 'KeyV', 'PadRB', 'PadRT'), face: 0
    };
  }

  // ═════════ 연습 상대(메뉴 배경 데모와 테스트용) ═════════
  let botDashT = 0;
  function botInput() {
    const P = S.p, inp = { mx: 0, my: 0, jump: false, atk: false, dash: false, special: false, awaken: false, face: 0 };
    let near = null, nd = 1e9, cnt = 0;
    for (const e of S.enemies) {
      if (e.state === 'dead' || e.untargetable) continue;
      const d = Math.abs(e.x - P.x) + Math.abs(e.y - P.y) * 2;
      if (d < 70) cnt++;
      if (d < nd) { nd = d; near = e; }
    }
    botDashT -= 0.016;
    if (!near) {
      let tgt = null, td = 1e9;
      for (const k of S.items) { const d = Math.abs(k.x - P.x) + Math.abs(k.y - P.y); if (d < td && d < 160) { td = d; tgt = k; } }
      if (!tgt) for (const q of S.props) if (!q.dead) { const d = Math.abs(q.x - P.x) + Math.abs(q.y - P.y); if (d < td && d < 130 && q.x >= S.camX + 10) { td = d; tgt = q; } }
      if (tgt) {
        const dx = tgt.x - P.x, dy = tgt.y - P.y;
        if (tgt.hp !== undefined) { if (Math.abs(dx) > 36) inp.mx = sign(dx); else inp.face = sign(dx); if (Math.abs(dy) > 8) inp.my = sign(dy); inp.atk = Math.abs(dx) < 50 && Math.abs(dy) < 14; }
        else { if (Math.abs(dx) > 6) inp.mx = sign(dx); if (Math.abs(dy) > 5) inp.my = sign(dy); }
      } else { inp.mx = 1; inp.my = clamp((GM.U.LANE_MID - P.y) / 20, -1, 1); }
      return inp;
    }
    const dx = near.x - P.x, dy = near.y - P.y;
    inp.face = sign(dx);
    if (Math.abs(dx) > 48) inp.mx = sign(dx); else if (Math.abs(dx) < 22 && Math.abs(dy) < 10) inp.mx = -sign(dx) * 0.4;
    if (Math.abs(dy) > 8) inp.my = sign(dy);
    if (Math.abs(dx) < 72 && Math.abs(dy) < 20) inp.atk = (S.time * 9 | 0) % 2 === 0 || P.state === 'attack';
    if (botDashT <= 0 && nd < 44 && near.state === 'windup' && Math.random() < 0.08) { inp.dash = true; inp.mx = -sign(dx); botDashT = 1.4; }
    if (S.gauge >= 100 && !S.rage) inp.awaken = true;
    if (cnt >= 4 && P.scrolls > 0 && Math.random() < 0.03) inp.special = true;
    if (cnt >= 3 && P.hp < 45 && P.scrolls > 0) inp.special = true;
    return inp;
  }

  // ═════════ 배경에 흩날리는 입자 ═════════
  let amb = [], ambKinds = [], lastAmb = 0;
  function initAmbient() {
    const th = BG.theme(); ambKinds = th ? th.amb : ['ember'];
    amb = []; const n = ambKinds.indexOf('snow') >= 0 ? 130 : 80;
    for (let i = 0; i < n; i++) amb.push({ x: Math.random() * S.world, y: Math.random() * H, ph: Math.random() * 6.28, k: ambKinds[i % ambKinds.length], s: rand(0.6, 1.4) });
  }
  function drawAmbient(c, cam) {
    const dt = Math.min(0.05, S.time - lastAmb); lastAmb = S.time;
    const rage = S.rageAmt, t = S.time;
    for (const a of amb) {
      let add = false, col = '#fff', alpha = 0.7, w = 1, h = 1;
      switch (a.k) {
        case 'ember': a.y -= (12 + 18 * a.s) * dt * (1 + rage * 1.6); a.x += Math.sin(t * 1.5 + a.ph) * 8 * dt; if (a.y < -4) { a.y = H + 4; a.x = Math.random() * S.world; } add = true; alpha = 0.5 + 0.4 * Math.sin(t * 6 + a.ph); col = rage > 0.5 ? '#ff4a2a' : '#ff9a3a'; break;
        case 'petal': a.y += (9 + 8 * a.s) * dt; a.x += (14 + Math.sin(t * 1.2 + a.ph) * 10) * dt; if (a.y > H + 4) { a.y = -4; a.x = Math.random() * S.world; } col = (Math.floor(t * 3 + a.ph) & 1) ? '#ffc0d8' : '#e890b8'; w = 2; break;
        case 'leaf': a.y += (14 + 10 * a.s) * dt; a.x += (10 + Math.sin(t * 1.6 + a.ph) * 14) * dt; if (a.y > H + 4) { a.y = -4; a.x = Math.random() * S.world; } col = (Math.floor(t * 4 + a.ph) & 1) ? '#5ac86a' : '#2a8a4a'; w = 2; break;
        case 'firefly': a.y += Math.sin(t * 0.9 + a.ph) * 8 * dt; a.x += Math.cos(t * 0.7 + a.ph * 2) * 10 * dt; if (a.x > S.world + 10) a.x = -10; add = true; alpha = Math.max(0, Math.sin(t * 2.2 + a.ph)) * 0.9; col = '#d8ff8a'; break;
        case 'snow': a.y += (26 + 26 * a.s) * dt; a.x += (22 + Math.sin(t * 1.4 + a.ph) * 14) * dt; if (a.y > H + 4) { a.y = -4; a.x = Math.random() * S.world; } if (a.x > S.world + 10) a.x = -10; col = '#ffffff'; alpha = 0.9; if (a.s > 1.1) { w = 2; h = 2; } break;
        case 'ash': a.y += (8 + 8 * a.s) * dt; a.x += (6 + Math.sin(t + a.ph) * 8) * dt; if (a.y > H + 4) { a.y = -4; a.x = Math.random() * S.world; } col = (Math.floor(t * 5 + a.ph) & 1) ? '#8a7a74' : '#3a2e2a'; alpha = 0.85; w = 2; break;
        case 'spark': a.y -= (24 + 30 * a.s) * dt; a.x += Math.sin(t * 3 + a.ph) * 12 * dt; if (a.y < -4) { a.y = H + 4; a.x = Math.random() * S.world; } add = true; alpha = 0.6 + 0.4 * Math.sin(t * 9 + a.ph); col = '#ffd860'; break;
        case 'wind': a.x += (300 + 140 * a.s) * dt; if (a.x > S.world + 40) { a.x = -40; a.y = Math.random() * H; } col = '#eaf4ff'; alpha = 0.22; w = 10 + Math.round(8 * a.s); break;
        case 'dust': a.y -= (3 + 3 * a.s) * dt; a.x += (4 + Math.sin(t * 0.8 + a.ph) * 3) * dt; if (a.y < -4) { a.y = H + 4; a.x = Math.random() * S.world; } alpha = 0.35; col = '#d8c8f0'; break;
      }
      const sx = Math.round(a.x - cam * (0.7 + a.s * 0.3)), sy = Math.round(a.y);
      const px = ((sx % (W + 40)) + W + 40) % (W + 40) - 20;
      c.globalCompositeOperation = add ? 'lighter' : 'source-over'; c.globalAlpha = alpha; c.fillStyle = col; c.fillRect(px, sy, w, h);
      if (add && a.s > 1.1) { c.globalAlpha = alpha * 0.4; c.fillRect(px - 1, sy, 3, 1); c.fillRect(px, sy - 1, 1, 3); }
    }
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }

  // ═════════ 그리기 ═════════
  const bloomC = document.createElement('canvas'); bloomC.width = Math.round(W / 2); bloomC.height = Math.round(H / 2);
  const bctx = bloomC.getContext('2d');
  function bloomPass(c) {
    if (!Assets.FILTER_OK || !OPT.bloom) return;
    bctx.clearRect(0, 0, bloomC.width, bloomC.height); bctx.imageSmoothingEnabled = true;
    bctx.filter = 'brightness(0.72) contrast(2.1) saturate(1.25) blur(1.4px)';
    bctx.drawImage(cv, 0, 0, bloomC.width, bloomC.height); bctx.filter = 'none';
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.38; c.imageSmoothingEnabled = true;
    c.drawImage(bloomC, 0, 0, W, H); c.restore(); c.imageSmoothingEnabled = false;
  }
  // 화면 위·아래를 살짝 흐리게(미니어처 같은 원근감)하고 색감을 보정해요
  const tsC = document.createElement('canvas'); tsC.width = W; tsC.height = H;
  const tsX = tsC.getContext('2d'), gcC = document.createElement('canvas'); gcC.width = W; gcC.height = H;
  const gcX = gcC.getContext('2d');
  let tsMask = null;
  function lensPass(c) {
    if (!Assets.FILTER_OK || !OPT.bloom) return;
    // 위·아래 흐림
    tsX.globalCompositeOperation = 'source-over'; tsX.clearRect(0, 0, W, H);
    tsX.filter = 'blur(1.6px)'; tsX.drawImage(cv, 0, 0); tsX.filter = 'none';
    if (!tsMask) {
      const g = tsX.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.2, 'rgba(0,0,0,0)'); g.addColorStop(0.8, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.9)');
      tsMask = g;
    }
    tsX.globalCompositeOperation = 'destination-in'; tsX.fillStyle = tsMask; tsX.fillRect(0, 0, W, H); tsX.globalCompositeOperation = 'source-over';
    c.drawImage(tsC, 0, 0);
    // 색감 보정 (대비·채도를 조금 올려요)
    gcX.clearRect(0, 0, W, H); gcX.filter = 'contrast(1.07) saturate(1.14)'; gcX.drawImage(cv, 0, 0); gcX.filter = 'none';
    c.drawImage(gcC, 0, 0);
  }
  let shake = { x: 0, y: 0 };
  function drawWorld(c) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#08040f'; c.fillRect(0, 0, W, H);
    const sh = OPT.shake ? S.trauma * S.trauma * 7 : 0;
    shake.x = Math.round(rand(-1, 1) * sh); shake.y = Math.round(rand(-1, 1) * sh * 0.6);
    c.save(); c.translate(shake.x, shake.y);
    GM.drawWorld(c); drawAmbient(c, Math.round(S.camX)); GM.drawFront(c);
    c.restore();
    BG.drawGrade(c);
    if (S.rageAmt > 0.01) {
      c.globalCompositeOperation = 'multiply';
      const k = S.rageAmt, tint = (BG.theme() && BG.theme().rageTint) || 1;
      c.fillStyle = 'rgb(255,' + Math.round(255 - 95 * k * tint) + ',' + Math.round(255 - 130 * k * tint) + ')'; c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.06 * k + 0.04 * k * Math.sin(S.time * 12);
      c.fillStyle = '#ff2a00'; c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      if (S.rageAmt > 0.3) {
        c.fillStyle = '#ffd9a0'; c.globalAlpha = 0.25 * S.rageAmt;
        for (let i = 0; i < 5; i++) { const yy = ((Math.sin(S.time * 31 + i * 7.7) * 0.5 + 0.5) * H) | 0, xx = ((S.time * 900 + i * 131) % (W + 80)) - 40; c.fillRect(S.p.dir > 0 ? W - xx : xx, yy, 24 + (i * 7) % 20, 1); }
        c.globalAlpha = 1;
      }
    }
    const low = S.p && S.p.hp < S.p.maxHp * 0.3 && !S.demo && S.p.state !== 'dead';
    BG.drawVig(c, S.redFlash * 0.9 + S.rageAmt * (0.35 + 0.12 * Math.sin(S.time * 9)) + (low ? 0.2 + 0.15 * Math.sin(S.time * 7) : 0), 0.7);
    bloomPass(c);
    lensPass(c);
    if (S.flash > 0.01) { c.globalAlpha = Math.min(1, S.flash); c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
  }

  // ═════════ 화면 흐름 ═════════
  let scene = 'boot', sceneT = 0, paused = false, chapter = 0, settingsFrom = null, prologue = false, introCb = null, tipT = 0;
  let demoT = 0, demoStage = 0, resultData = null;

  function setScene(s) { scene = s; sceneT = 0; }

  // ── 메뉴 ──
  function startDemo(i) {
    demoStage = i === undefined ? (demoStage + 1) % 6 : i; demoT = 0;
    S.demo = true; S.bot = true; GM.newGame(1); S.demo = true; S.bot = true;
    GM.loadStage(demoStage); initAmbient();
    const enc = S.encs[Math.min(2, S.encs.length - 2)];
    S.camX = Math.max(0, enc.x - 120); S.p.x = S.camX + 60; S.encIdx = S.encs.indexOf(enc);
    for (let k = 0; k < S.encIdx; k++) S.encs[k].state = 'done';
    S.p.scrolls = 2;
  }
  function toMenu() {
    setScene('menu'); paused = false; UI.hudShow(false); UI.hideAll();
    startDemo(Math.floor(Math.random() * 6)); Snd.music('menu'); Snd.intensity(0);
    menuUI(0);
  }
  function menuUI(start) {
    const items = [];
    if (save && save.ch < 6) items.push({ label: '이어하기', sub: '제 ' + (save.ch + 1) + '장 · ' + GM.STAGES[save.ch].name, act: () => { Snd.start(); beginChapter(save.ch, { fresh: true }); } });
    items.push({ label: '새 게임', act: newGameFlow });
    if (save && save.unlocked > 0) items.push({ label: '챕터 선택', act: openChapters });
    items.push({ label: '설정', act: () => openSettings('menu') });
    UI.show('Menu'); UI.setMenu(items, null, start || 0);
    if (!Snd.isReady()) UI.toast('아무 키나 누르면 소리가 켜져요', 3000);
  }
  function openSettings(from) {
    settingsFrom = from; UI.hideOne(from === 'menu' ? 'Menu' : 'Pause');
    const back = () => { UI.hideOne('Settings'); lset('opts4', OPT); if (from === 'menu') menuUI(items_settingsIdx()); else openPause(); };
    UI.settings(OPT, key => { applyAudioOpts(); lset('opts4', OPT); }, back);
  }
  const items_settingsIdx = () => (save && save.ch < 6 ? 1 : 0) + 1 + (save && save.unlocked > 0 ? 1 : 0);
  function newGameFlow() {
    UI.diffSelect(GM.DIFF, save ? save.diff : 1, i => { Snd.start(); save = freshSave(i); persist(); prologue = true; beginChapter(0, { fresh: true }); }, () => menuUI(save && save.ch < 6 ? 1 : 0));
  }
  function openChapters() {
    UI.chapterSelect(GM.STAGES, save.unlocked, save.ranks, i => { Snd.start(); beginChapter(i, { fresh: true }); }, () => menuUI(save && save.ch < 6 ? 2 : 1));
  }

  // ── 챕터 시작 ──
  function beginChapter(i, o) {
    chapter = i; S.demo = false; S.bot = AUTO;
    if (o && o.fresh) GM.newGame(save.diff, save.up);
    GM.loadStage(i, !(o && o.fresh)); initAmbient();
    const p = S.p; p.maxHp = 100 + 20 * S.up.hp; p.hp = p.maxHp; p.scrolls = 1 + S.up.scroll; p.state = 'free';
    S.gauge = 0; S.rage = false; paused = false; resultData = null;
    S.p.x = prologue ? 60 : 40;
    const st = GM.STAGES[i];
    setScene('intro'); UI.hudShow(false); UI.hideAll();
    UI.intro(i + 1, st.name, st.en, GM.STORY.chapters[i]);
    Snd.music(''); Snd.stageIntro();
  }
  function enterPlay() {
    setScene('play'); UI.hideAll(); UI.hudShow(true); paused = false; tipT = 0;
    Snd.music(S.st.music); Snd.intensity(0);
    if (prologue) { prologue = false; UI.dialogue(GM.STORY.prologue, null); }
  }

  // ── 전투 중 ──
  GM.onBossSpawn = function (e) {
    if (e.def.twin && e.type === 'twinB') return;
    const lines = GM.STORY.boss[e.type] || [];
    const name = e.def.twin ? '홍란 & 청란' : e.def.name, sub = e.def.sub;
    const fight = () => { UI.bossCard(name, sub); GM.slowmo(0.45, 1.2); Snd.boss(); };
    if (lines.length) UI.dialogue(lines, fight); else fight();
  };
  GM.onStageDone = () => finishChapter();
  GM.onDeath = () => openDeath();
  GM.banner = (t, sub, col) => UI.banner(t, sub, col);

  function openPause() {
    if (scene !== 'play') return;
    scene = 'pause'; sceneT = 0; Snd.intensity(0);
    const resume = () => { UI.hideOne('Pause'); scene = 'play'; };
    UI.pause([
      { label: '계속하기', act: resume },
      { label: '챕터 처음부터', act: () => { UI.hideOne('Pause'); beginChapter(S.stage, { fresh: true }); } },
      { label: '설정', act: () => openSettings('pause') },
      { label: '메인 메뉴', act: () => { toMenu(); } }
    ], resume);
  }
  function openDeath() {
    if (scene !== 'play' && scene !== 'pause') return;
    scene = 'death'; sceneT = 0; Snd.music(''); Snd.intensity(0);
    const retry = () => { UI.hideOne('Death'); GM.restoreCheckpoint(); setScene('play'); Snd.music(S.st.music); Snd.ready(); UI.banner('다시 일어선다', '체크포인트에서 재개', '#e9c27a'); };
    UI.death('체크포인트에서 다시 도전할 수 있어요', [
      { label: '체크포인트에서 재도전', act: retry },
      { label: '챕터 처음부터', act: () => { UI.hideOne('Death'); beginChapter(S.stage, { fresh: true }); } },
      { label: '메인 메뉴', act: () => toMenu() }
    ]);
  }

  // ── 결과 / 강화 / 엔딩 ──
  const RANKS = ['C', 'B', 'A', 'S'];
  function finishChapter() {
    setScene('results'); UI.hudShow(false); Snd.music(''); Snd.clear(); Snd.intensity(0);
    const par = 300 + S.stage * 25, time = S.stageTime;
    let pts = 70 + clamp((par - time) / par * 30, -25, 30) - Math.min(30, S.hitsTaken * 2.5) + Math.min(15, S.maxCombo * 0.3) - S.deaths * 8;
    const rank = pts >= 92 ? 'S' : pts >= 78 ? 'A' : pts >= 62 ? 'B' : 'C';
    const m = Math.floor(time / 60), sec = Math.round(time % 60);
    resultData = { rank, no: S.stage + 1, name: GM.STAGES[S.stage].name, tag: S.noDamage && S.deaths === 0 ? '피해 없이 돌파했어요' : S.deaths ? '쓰러진 뒤에도 일어섰어요' : '이 챕터를 마쳤어요' };
    resultData.rows = [['클리어 시간', m + '분 ' + sec + '초'], ['쓰러뜨린 적', S.stageKills + '명'], ['최대 연속 타격', S.maxCombo], ['받은 피해', S.hitsTaken + '회'], ['쓰러진 횟수', S.deaths + '회']];
    const cur = save.ranks[S.stage]; if (!cur || RANKS.indexOf(rank) > RANKS.indexOf(cur)) save.ranks[S.stage] = rank;
    save.unlocked = Math.max(save.unlocked, Math.min(5, S.stage + 1)); save.deaths += S.deaths; persist();
    UI.results(resultData, () => { UI.hideOne('Results'); if (S.stage >= 5) startEnding(); else openUpgrades(); });
  }
  function openUpgrades() {
    setScene('upgrade');
    const pool = GM.UPS.filter(u => (S.up[u.id] || 0) < u.max);
    for (let i = pool.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const opts = pool.slice(0, 3).map(u => Object.assign({}, u, { level: S.up[u.id] || 0 }));
    UI.upgrades(opts, u => {
      S.up[u.id] = (S.up[u.id] || 0) + 1; save.up = Object.assign({}, S.up); save.ch = S.stage + 1; persist();
      Snd.pick(); beginChapter(S.stage + 1, { fresh: false });
    });
  }
  function startEnding() {
    setScene('ending'); Snd.music('ending'); Snd.intensity(0);
    save.ch = 6; save.unlocked = 5; persist();
    UI.hideAll(); UI.hudShow(true);
    UI.dialogue(GM.STORY.ending, () => {
      UI.hudShow(false);
      UI.ending('쓰러진 횟수 ' + save.deaths + '회 · 모든 챕터를 마쳤어요', () => { toMenu(); });
    });
  }

  // ── 장면별 갱신 ──
  function uiNav() {
    if (jp('ArrowUp', 'KeyW', 'PadUp')) UI.rowMove(-1);
    if (jp('ArrowDown', 'KeyS', 'PadDown')) UI.rowMove(1);
    if (jp('ArrowLeft', 'KeyA', 'PadLeft')) UI.lr(-1);
    if (jp('ArrowRight', 'KeyD', 'PadRight')) UI.lr(1);
    if (jp('Enter', 'Space', 'KeyJ', 'KeyZ', 'PadA')) UI.act();
    if (jp(...K_BACK)) UI.back();
  }
  function hudInfo() {
    const info = { boss: null, objective: '', go: false, tip: '', chapter: '제 ' + (S.stage + 1) + '장 · ' + S.st.name };
    let boss = null, twin = false;
    for (const e of S.enemies) if (e.boss && e.state !== 'dead' && (!boss || e.maxHp > boss.maxHp)) boss = e;
    if (boss) {
      let hp = 0, max = 0; twin = !!boss.def.twin;
      if (twin) { for (const e of S.enemies) if (e.def.twin) { hp += Math.max(0, e.hp); max += e.maxHp; } } else { hp = boss.hp; max = boss.maxHp; }
      info.boss = { name: twin ? '홍란 & 청란' : boss.def.name, sub: boss.def.sub, hp, max };
    }
    if (S.stageDone || S.bossDeadT > 0) info.objective = '';
    else if (S.lockEnc) { let n = S.lockEnc.queue.length; for (const e of S.enemies) if (e.enc === S.lockEnc && e.state !== 'dead') n++; info.objective = boss ? '' : '적을 모두 쓰러뜨리세요 · 남은 적 ' + n; }
    else info.objective = '앞으로 나아가세요';
    info.go = S.goT > 0 && !S.lockEnc && !S.stageDone && !boss;
    if (S.stage === 0 && tipT < 14 && !UI.dlgActive()) info.tip = '<span class="k">J</span> 공격 &nbsp;<span class="k">Space</span> 점프 &nbsp;<span class="k">Shift</span> 대시 &nbsp;<span class="k">L</span> 필살기 &nbsp;<span class="k">U</span> 각성(게이지가 차면)';
    return info;
  }

  function update(dt) {
    switch (scene) {
      case 'boot': break;
      case 'menu': {
        demoT += dt; if (demoT > 40) startDemo();
        GM.update(dt, readInput()); if (S.p.hp < S.p.maxHp) S.p.hp = S.p.maxHp;
        uiNav(); break;
      }
      case 'intro': {
        if (UI.isOn('Intro') === false) UI.show('Intro');
        if (sceneT > 3.8 || (sceneT > 1.4 && confirmP())) enterPlay();
        break;
      }
      case 'play': {
        sceneT += 0; tipT += dt;
        if (UI.dlgActive()) { UI.dlgUpdate(dt, confirmP()); break; }
        if (jp(...K_PAUSE)) { openPause(); break; }
        GM.update(dt, readInput());
        Snd.intensity(S.lockEnc || S.combo >= 6 ? 1 : 0);
        break;
      }
      case 'pause': uiNav(); break;
      case 'death': GM.update(dt * 0.2, null); uiNav(); break;
      case 'results': GM.update(dt, null); uiNav(); break;
      case 'upgrade': uiNav(); break;
      case 'ending': {
        if (UI.dlgActive()) UI.dlgUpdate(dt, confirmP()); else uiNav();
        GM.update(dt, null); break;
      }
    }
  }

  function applyPunch() {
    const z = 1 + 0.028 * Math.pow(Math.min(1, S.punch || 0), 1.5);
    const ox = S.p ? clamp((S.p.x - S.camX) / W * 100, 10, 90) : 50;
    const t = z > 1.0005 ? 'scale(' + z.toFixed(4) + ')' : '';
    if (cv.style.transform !== t) { cv.style.transform = t; $('fxc').style.transform = t; }
    if (t) { cv.style.transformOrigin = $('fxc').style.transformOrigin = ox + '% 70%'; }
  }
  function render() {
    applyPunch();
    drawWorld(ctx);
    const inWorld = scene === 'play' || scene === 'pause' || scene === 'death' || scene === 'results' || scene === 'ending';
    UI.drawFx(inWorld ? FX.hud : [], Math.round(S.camX), shake.x, shake.y);
    if (inWorld && scene !== 'ending' || (scene === 'ending' && UI.dlgActive())) UI.hudUpdate(S, hudInfo());
  }

  // ═════════ 루프 ═════════
  let last = performance.now(), errShown = false;
  function step(rdt) { sceneT += rdt; pollPad(); update(rdt); }
  function frame(now) {
    requestAnimationFrame(frame);
    let rdt = (now - last) / 1000; last = now;
    if (rdt > 0.05) rdt = 0.05;
    if (rdt <= 0) return;
    if (scene !== 'boot') {
      try { step(rdt); render(); } catch (err) { showErr(err); }
    }
    for (const k in pressed) delete pressed[k];
  }
  function showErr(err) {
    console.error(err);
    if (errShown) return; errShown = true;
    const el = $('err'); el.classList.remove('hide');
    el.textContent = '오류가 났어요: ' + (err && err.message ? err.message : err) + (err && err.stack ? '\n' + err.stack.split('\n').slice(0, 3).join('\n') : '') + '\n(이 글을 알려 주세요. 누르면 복사되고 닫혀요)';
    el.style.whiteSpace = 'pre-wrap';
    const txt = el.textContent;
    el.onclick = () => { try { navigator.clipboard.writeText(txt); } catch (e) { } el.classList.add('hide'); errShown = false; };
  }
  addEventListener('error', e => showErr(e.error || e.message));
  addEventListener('unhandledrejection', e => showErr(e.reason));

  async function boot() {
    UI.build(); UI.fit(); addEventListener('resize', UI.fit);
    UI.show('Boot');
    try {
      await Assets.load(f => UI.bootProgress(f));
      GM.bakeSprites(); applyAudioOpts();
      setTimeout(() => { UI.hideOne('Boot'); toMenu(); }, 350);
    } catch (err) { showErr(err); }
    if (AUTO) { save = save || freshSave(1); }
  }

  // 개발용 훅: 장면과 시뮬레이션을 원하는 만큼 돌려 보기
  window.__G = {
    GM, S, UI, get scene() { return scene; }, get save() { return save; },
    advance(n, dt) { dt = dt || 1 / 60; for (let i = 0; i < n; i++) { step(dt); for (const k in pressed) delete pressed[k]; } render(); },
    press(...codes) { for (const k of codes) pressed[k] = true; },
    toMenu, openPause, openDeath, finishChapter, openUpgrades, startEnding,
    play(stage, encIdx, opts) {
      opts = opts || {};
      if (!save) { save = freshSave(opts.diff === undefined ? 1 : opts.diff); }
      S.demo = false; S.bot = opts.bot !== false; GM.newGame(opts.diff === undefined ? 1 : opts.diff, opts.up || save.up);
      GM.loadStage(stage, false); initAmbient();
      UI.hideAll(); UI.hudShow(true); setScene('play'); paused = false; tipT = 99;
      Snd.music('');
      if (encIdx) { const e = S.encs[encIdx]; for (let k = 0; k < encIdx; k++) S.encs[k].state = 'done'; S.encIdx = encIdx; S.camX = Math.max(0, e.x - 1); S.p.x = S.camX + 80; }
      if (opts.hp) S.p.hp = opts.hp;
    },
    begin(i) { if (!save) save = freshSave(1); beginChapter(i, { fresh: true }); },
    setSave(s) { save = s; }
  };

  requestAnimationFrame(frame);
  boot();
})();
