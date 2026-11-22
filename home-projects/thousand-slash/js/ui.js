/* UI — 메뉴·설정·HUD·대사·결과·강화 선택. 게임 화면과 별개로 화면 해상도 그대로 선명하게 그려요. */
const UI = (function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const FONT = '"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
  const stage = $('stage'), fxc = $('fxc'), fx = fxc.getContext('2d');
  let K = 4, DPR = 1;
  const scr = {};

  function h(tag, props) {
    const el = document.createElement(tag);
    for (const k in props || {}) {
      if (k === 'class') el.className = props[k];
      else if (k === 'html') el.innerHTML = props[k];
      else el.setAttribute(k, props[k]);
    }
    for (let i = 2; i < arguments.length; i++) {
      const c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      if (Array.isArray(c)) c.forEach(x => x && el.append(x.nodeType ? x : document.createTextNode(x)));
      else el.append(c.nodeType ? c : document.createTextNode(c));
    }
    return el;
  }

  // ── 크기 ──
  function fit() {
    const w = Math.floor(Math.min(innerWidth, innerHeight * 16 / 9)), hh = Math.floor(w * 9 / 16);
    stage.style.width = w + 'px'; stage.style.height = hh + 'px';
    document.documentElement.style.setProperty('--u', (hh / 720) + 'px');
    DPR = Math.min(2, window.devicePixelRatio || 1);
    fxc.width = Math.round(w * DPR); fxc.height = Math.round(hh * DPR);
    K = w / VIEW.W;
  }

  // ── 화면 켜고 끄기 ──
  function make(name, cls, kids) {
    const el = h('section', { class: 'screen ' + (cls || ''), id: 'scr' + name }, kids);
    $('screens').append(el); scr[name] = el; return el;
  }
  function show(name) {
    $('toast').classList.remove('on');
    for (const k in scr) if (k !== name) hideOne(k);
    const el = scr[name]; if (!el) return;
    el.classList.add('on'); void el.offsetWidth; el.classList.add('vis');
  }
  function hideOne(name) {
    const el = scr[name]; if (!el || !el.classList.contains('on')) return;
    el.classList.remove('vis'); el.classList.remove('on');
  }
  function hideAll() { for (const k in scr) hideOne(k); }
  function showOver(name) { const el = scr[name]; el.classList.add('on'); void el.offsetWidth; el.classList.add('vis'); }   // 다른 화면을 끄지 않고 위에 얹어요
  const isOn = name => !!scr[name] && scr[name].classList.contains('on');

  // ── 키보드/게임패드 이동 ──
  const nav = { items: [], idx: 0, onBack: null, cols: 0 };
  function setNav(items, onBack, start, cols) {
    nav.items = items; nav.idx = start || 0; nav.onBack = onBack || null; nav.cols = cols || 0;
    items.forEach((el, i) => {
      el.onmouseenter = () => { if (nav.idx !== i && !el.classList.contains('disabled')) { nav.idx = i; refresh(); Snd.move(); } };
      el.onclick = () => { if (el.classList.contains('disabled')) return; nav.idx = i; refresh(); act(); };
    });
    if (nav.items[nav.idx] && nav.items[nav.idx].classList.contains('disabled')) move(1, true);
    refresh();
  }
  function refresh() { nav.items.forEach((el, i) => el.classList.toggle('focus', i === nav.idx)); }
  function move(d, silent) {
    if (!nav.items.length) return;
    for (let n = 0; n < nav.items.length; n++) {
      nav.idx = (nav.idx + d + nav.items.length) % nav.items.length;
      if (!nav.items[nav.idx].classList.contains('disabled')) break;
    }
    refresh(); if (!silent) Snd.move();
  }
  function rowMove(d) {
    if (nav.cols) { const n = nav.idx + d * nav.cols; if (n >= 0 && n < nav.items.length && !nav.items[n].classList.contains('disabled')) { nav.idx = n; refresh(); Snd.move(); } }
    else move(d);
  }
  // 카드 격자에서는 좌우도 이동으로 써요
  function act() { const el = nav.items[nav.idx]; if (el && el._act) { Snd.ui(); el._act(); } }
  function lr(d) { const el = nav.items[nav.idx]; if (!el) return false; if (el._lr) { el._lr(d); return true; } if (el.classList.contains('card')) { move(d); return true; } return false; }
  function back() { if (nav.onBack) { Snd.back(); nav.onBack(); } }

  // ── 목록 메뉴 ──
  function listMenu(container, items) {
    container.innerHTML = '';
    const els = items.map(it => {
      const b = h('button', { class: 'mi' + (it.disabled ? ' disabled' : '') }, it.label, it.sub ? h('small', {}, it.sub) : null);
      b._act = it.act; container.append(b); return b;
    });
    return els;
  }

  // ── 부팅 ──
  function build() {
    make('Boot', '', h('div', { class: 'c' }, h('div', { class: 'lg' }, '千人斬'), h('div', { class: 'bar' }, h('i'))));
    make('Menu', '', [h('div', { class: 'wrap' }, h('div', { class: 'logo-h' }, '千人斬'), h('div', { class: 'logo-k' }, '천인참'), h('div', { class: 'logo-t' }, '천 개의 칼날, 한 사람의 길'), h('div', { class: 'menu', id: 'mainMenu' })),
      h('div', { class: 'foot', html: '<span class="k">↑</span><span class="k">↓</span> 선택 &nbsp; <span class="k">Enter</span> 확인' }), h('div', { class: 'ver' }, 'v1.0')]);
    make('Diff', '', [h('div', { class: 'dim' }), h('div', { class: 'hdr' }, h('div', { class: 'title-sm' }, '난이도'), h('div', { class: 'sub-sm' }, '나중에 챕터 선택에서 바꿀 수는 없어요')), h('div', { class: 'cards c3', id: 'diffCards' }), h('div', { class: 'hint' }, '← → 선택 · Enter 확인 · Esc 뒤로')]);
    make('Chapters', '', [h('div', { class: 'dim' }), h('div', { class: 'hdr' }, h('div', { class: 'title-sm' }, '챕터 선택')), h('div', { class: 'cards', id: 'chapCards' }), h('div', { class: 'hint' }, '방향키 선택 · Enter 확인 · Esc 뒤로')]);
    make('Settings', '', [h('div', { class: 'dim' }), h('div', { class: 'box panel' }, h('div', { class: 'title-sm' }, '설정'), h('div', { id: 'setRows', style: 'margin-top:calc(var(--u)*18)' }),
      h('div', { class: 'keys', html: '<div><b>이동</b> 방향키 / WASD</div><div><b>공격</b> J / Z / 클릭</div><div><b>점프</b> Space / K</div><div><b>대시</b> Shift / X</div><div><b>필살기</b> L / C</div><div><b>각성</b> U / V</div><div><b>일시정지</b> P / Esc</div><div><b>게임패드</b> 지원 (A 점프 · X 공격 · B 대시 · Y 필살기 · RB 각성)</div>' })), h('div', { class: 'hint' }, '↑ ↓ 선택 · ← → 조절 · Esc 뒤로')]);
    make('Intro', '', h('div', { class: 'c' }, h('div', { class: 'ch-no', id: 'inNo' }), h('div', { class: 'ch-nm', id: 'inNm' }), h('div', { class: 'line' }), h('div', { class: 'ch-en', id: 'inEn' }), h('div', { class: 'ch-qt', id: 'inQt' })));
    make('Pause', '', [h('div', { class: 'dim' }), h('div', { class: 'box' }, h('div', { class: 'big-t' }, '일시정지'), h('div', { class: 'menu', id: 'pauseMenu' }))]);
    make('Death', '', [h('div', { class: 'dim' }), h('div', { class: 'box' }, h('div', { class: 'big-t' }, '쓰러졌다'), h('div', { class: 'sub-sm', id: 'deathSub', style: 'margin:calc(var(--u)*-14) 0 calc(var(--u)*26)' }), h('div', { class: 'menu', id: 'deathMenu' }))]);
    make('Results', '', [h('div', { class: 'dim' }), h('div', { class: 'box panel' },
      h('div', { class: 'res-top' }, h('div', { class: 'rank', id: 'resRank' }), h('div', {}, h('div', { class: 'sub-sm', id: 'resNo', style: 'margin:0 0 calc(var(--u)*6);letter-spacing:.3em;color:var(--gold)' }), h('div', { class: 'title-sm', id: 'resNm' }), h('div', { class: 'sub-sm', id: 'resTag' }))),
      h('div', { class: 'stats', id: 'resStats' }), h('div', { style: 'text-align:right' }, h('div', { class: 'btn', id: 'resBtn' }, '계속')))]);
    make('Up', '', [h('div', { class: 'dim' }), h('div', { class: 'hdr' }, h('div', { class: 'title-sm' }, '강화'), h('div', { class: 'sub-sm' }, '검을 한 단계 벼리세요. 같은 강화를 거듭하면 더 강해져요')), h('div', { class: 'cards c3', id: 'upCards' }), h('div', { class: 'hint' }, '← → 선택 · Enter 확인')]);
    make('Ending', '', h('div', { class: 'c' }, h('div', { class: 'ch-no', style: 'animation:fadeUp 1s .3s forwards' }, '— 完 —'), h('div', { class: 'ch-nm', style: 'animation:fadeUp 1.2s .7s forwards' }, '천인참'), h('div', { class: 'line', style: 'animation:grow 1.2s 1.2s forwards' }), h('div', { class: 'ch-qt', id: 'endQt', style: 'animation:fadeUp 1.2s 1.6s forwards' }),
      h('div', { class: 'btn', id: 'endBtn', style: 'opacity:0;animation:fadeUp 1s 2.6s forwards' }, '메인 메뉴로')));

    // HUD
    $('hud').innerHTML = `
      <div class="hud-tl">
        <div class="portrait" id="hPort"><canvas id="hPc" width="34" height="32"></canvas></div>
        <div class="vit">
          <div class="nm">무영<small>無影</small></div>
          <div class="hp" id="hHp"><div class="trail"></div><div class="fill"></div><div class="gloss"></div><span class="num"></span></div>
          <div class="chips">
            <div class="chip sp" id="hSp"><span class="key">L</span><span class="ico">巻</span><span class="pips"></span><span class="cost">체력 -12</span></div>
            <div class="chip aw" id="hAw"><svg viewBox="0 0 44 44"><circle class="bg" cx="22" cy="22" r="18"/><circle class="pg" cx="22" cy="22" r="18"/></svg><span class="key">U</span><span class="ico">覚</span></div>
          </div>
        </div>
      </div>
      <div class="hud-tr"><div class="ch" id="hCh"></div><div class="obj" id="hObj"></div></div>
      <div class="boss" id="hBoss"><div class="bn"><b></b><small></small></div><div class="bb"><div class="trail"></div><div class="fill"></div><div class="gloss"></div><i style="left:66%"></i><i style="left:33%"></i></div></div>
      <div class="combo" id="hCombo"><b>0</b><span>연속 타격</span><div class="cm"><i></i></div><div class="kst"></div></div>
      <div class="gohint" id="hGo"><span>나아가세요</span><i></i><i></i><i></i></div>
      <div class="tip" id="hTip"></div>
      <div class="bars" id="hBars"><i></i><i></i></div>
      <div class="dlg panel" id="hDlg"><div class="who"></div><p></p><em>▶ 계속</em></div>`;
    hud.port = $('hPort'); hud.pc = $('hPc').getContext('2d'); hud.pc.imageSmoothingEnabled = false;
    hud.hp = $('hHp'); hud.hpT = hud.hp.querySelector('.trail'); hud.hpF = hud.hp.querySelector('.fill'); hud.hpN = hud.hp.querySelector('.num');
    hud.sp = $('hSp'); hud.pips = hud.sp.querySelector('.pips'); hud.aw = $('hAw'); hud.awP = hud.aw.querySelector('.pg');
    hud.ch = $('hCh'); hud.obj = $('hObj'); hud.boss = $('hBoss'); hud.combo = $('hCombo'); hud.go = $('hGo'); hud.tip = $('hTip'); hud.bars = $('hBars'); hud.dlg = $('hDlg');
  }
  const hud = { lastHp: -1, pipsN: -1, pipsOn: -1, combo: 0, bossName: '' };

  function hudShow(v) { $('hud').classList.toggle('hide', !v); }
  function hudUpdate(S, info) {
    const p = S.p, mx = p.maxHp, pct = Math.max(0, p.hp / mx * 100);
    hud.hpF.style.width = pct + '%'; hud.hpT.style.width = pct + '%';
    const t = Math.ceil(p.hp) + ' / ' + mx; if (hud.hpN.textContent !== t) hud.hpN.textContent = t;
    hud.hp.classList.toggle('low', p.hp > 0 && p.hp < mx * 0.3);
    if (p.hp < hud.lastHp - 0.5) { hud.port.classList.remove('hurt'); void hud.port.offsetWidth; hud.port.classList.add('hurt'); }
    hud.lastHp = p.hp;
    hud.port.classList.toggle('rage', S.rage);
    // 포트레이트
    const img = Assets.sheet('hero', p.flash > 0 ? 'w' : 'n', 'idle');
    hud.pc.clearRect(0, 0, 34, 32); if (img) hud.pc.drawImage(img, 12, 14, 34, 32, 0, 0, 34, 32);
    // 필살기
    const tot = 3 + S.up.scroll;
    if (hud.pipsN !== tot || hud.pipsOn !== p.scrolls) {
      hud.pipsN = tot; hud.pipsOn = p.scrolls; hud.pips.innerHTML = '';
      for (let i = 0; i < tot; i++) hud.pips.append(h('i', { class: i < p.scrolls ? '' : 'off' }));
    }
    hud.sp.classList.toggle('empty', p.scrolls < 1);
    // 각성
    hud.awP.style.strokeDashoffset = String(113 * (1 - Math.min(1, S.gauge / 100)));
    hud.aw.classList.toggle('full', S.gauge >= 100 && !S.rage); hud.aw.classList.toggle('active', S.rage);
    // 콤보
    const c = S.combo;
    hud.combo.querySelector('.kst').textContent = S.streak >= 3 ? '연속 처치  ' + S.streak : '';
    if (c >= 2) {
      hud.combo.classList.add('on');
      const b = hud.combo.querySelector('b');
      if (c !== hud.combo.cnt) { b.textContent = c; b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); hud.combo.cnt = c; }
      hud.combo.className = 'combo on ' + (c >= 50 ? 't4' : c >= 25 ? 't3' : c >= 10 ? 't2' : '');
      hud.combo.querySelector('.cm i').style.width = Math.max(0, Math.min(1, S.comboT / (2.4 + 0.6 * S.up.combo)) * 100) + '%';
    } else { hud.combo.classList.remove('on'); hud.combo.cnt = 0; }
    // 보스
    const bs = info.boss;
    if (bs) {
      hud.boss.classList.add('on');
      if (hud.bossName !== bs.name) { hud.bossName = bs.name; hud.boss.querySelector('b').textContent = bs.name; hud.boss.querySelector('small').textContent = bs.sub || ''; }
      const bp = Math.max(0, bs.hp / bs.max * 100) + '%';
      hud.boss.querySelector('.fill').style.width = bp; hud.boss.querySelector('.trail').style.width = bp;
    } else { hud.boss.classList.remove('on'); hud.bossName = ''; }
    // 목표·길 안내
    if (info.chapter && hud.ch.textContent !== info.chapter) hud.ch.textContent = info.chapter;
    if (hud.obj.textContent !== info.objective) hud.obj.textContent = info.objective;
    hud.go.classList.toggle('on', !!info.go);
    hud.tip.classList.toggle('on', !!info.tip); if (info.tip && hud.tip.dataset.t !== info.tip) { hud.tip.dataset.t = info.tip; hud.tip.innerHTML = info.tip; }
  }

  // ── 배너 / 보스 카드 / 알림 ──
  function banner(text, sub, color) {
    const b = $('banner'); b.innerHTML = '<b style="color:' + (color || '#fff') + '">' + text + '</b>' + (sub ? '<small>' + sub + '</small>' : '');
    b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
  }
  function bossCard(name, sub) {
    const b = $('bossCard'); b.innerHTML = '<b>' + name + '</b><small>' + (sub || '') + '</small>';
    b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
  }
  let toastT = null;
  function toast(msg, ms) {
    const t = $('toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms || 2400);
  }
  function cine(on) { hud.bars.classList.toggle('on', !!on); $('hud').classList.toggle('cin', !!on); }

  // ── 대사 ──
  const dlg = { lines: [], i: 0, c: 0, done: null, active: false, full: false };
  function dialogue(lines, done) {
    dlg.lines = lines.slice(); dlg.i = 0; dlg.c = 0; dlg.done = done; dlg.active = true; dlg.full = false;
    hud.dlg.classList.add('on'); cine(true); setLine();
  }
  function setLine() { const l = dlg.lines[dlg.i]; hud.dlg.querySelector('.who').textContent = l.who || ''; hud.dlg.querySelector('.who').style.visibility = l.who ? 'visible' : 'hidden'; hud.dlg.querySelector('p').textContent = ''; dlg.c = 0; dlg.full = false; }
  function dlgUpdate(dt, confirm) {
    if (!dlg.active) return false;
    const l = dlg.lines[dlg.i];
    if (!dlg.full) { dlg.c += dt * 42; const n = Math.min(l.text.length, Math.floor(dlg.c)); hud.dlg.querySelector('p').textContent = l.text.slice(0, n); if (n >= l.text.length) dlg.full = true; if (n > 0 && (n % 3 === 0) && Math.floor(dlg.c - dt * 42) !== n) Snd.tick(); }
    if (confirm) {
      if (!dlg.full) { dlg.full = true; hud.dlg.querySelector('p').textContent = l.text; }
      else {
        dlg.i++;
        if (dlg.i >= dlg.lines.length) { dlg.active = false; hud.dlg.classList.remove('on'); cine(false); const d = dlg.done; dlg.done = null; if (d) d(); }
        else { setLine(); Snd.ui(); }
      }
    }
    return true;
  }
  const dlgActive = () => dlg.active;

  // ── 각 화면 ──
  function setMenu(items, onBack, start) {
    const els = listMenu($('mainMenu'), items); setNav(els, onBack, start);
  }
  function bootProgress(f) { const i = scr.Boot && scr.Boot.querySelector('.bar i'); if (i) i.style.width = Math.round(f * 100) + '%'; }

  function diffSelect(diffs, cur, onPick, onBack) {
    const box = $('diffCards'); box.innerHTML = '';
    const els = diffs.map((d, i) => { const c = h('div', { class: 'card' }, h('div', { class: 'no' }, String(i + 1)), h('div', { class: 'nm' }, d.name), h('div', { class: 'ds' }, d.desc)); c._act = () => onPick(i); box.append(c); return c; });
    show('Diff'); setNav(els, onBack, cur, 3);
  }
  function chapterSelect(stages, unlocked, ranks, onPick, onBack) {
    const box = $('chapCards'); box.innerHTML = '';
    const els = stages.map((s, i) => {
      const lock = i > unlocked;
      const c = h('div', { class: 'card' + (lock ? ' locked' : '') }, h('div', { class: 'no' }, '第 ' + (i + 1) + ' 章'), h('div', { class: 'nm' }, s.name), h('div', { class: 'ds' }, lock ? '이전 챕터를 마치면 열려요' : s.en), h('div', { class: 'ic' }, ['廃', '竹', '焔', '雪', '殿', '血'][i]), ranks[i] ? h('div', { class: 'rk' }, ranks[i]) : null);
      c._act = () => onPick(i); box.append(c); return c;
    });
    show('Chapters');
    // 잠긴 카드는 이동에서 빼요 (위·아래는 3칸 건너뛰기)
    els.forEach((c, i) => { if (i > unlocked) c.classList.add('disabled'); });
    setNav(els, onBack, Math.min(unlocked, els.length - 1), 3);
  }
  function settings(opt, onChange, onBack) {
    const rows = $('setRows'); rows.innerHTML = '';
    const items = [];
    const slider = (label, key) => {
      const fill = h('i'), knob = h('b'), val = h('div', { class: 'val' }), track = h('div', { class: 'slider' }, fill, knob);
      const row = h('div', { class: 'row' }, h('div', { class: 'lb' }, label), track, val);
      const set = v => { opt[key] = Math.max(0, Math.min(10, v)); fill.style.width = opt[key] * 10 + '%'; knob.style.left = opt[key] * 10 + '%'; val.textContent = opt[key]; onChange(key); };
      set(opt[key]); row._lr = d => { set(opt[key] + d); Snd.move(); };
      track.onpointerdown = e => { const f = ev => { const r = track.getBoundingClientRect(); set(Math.round(Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * 10)); }; f(e); track.setPointerCapture(e.pointerId); track.onpointermove = f; track.onpointerup = () => { track.onpointermove = null; }; };
      row._act = () => { }; rows.append(row); items.push(row);
    };
    const toggle = (label, key, note) => {
      const tg = h('div', { class: 'tg' + (opt[key] ? ' on' : '') });
      const row = h('div', { class: 'row' }, h('div', { class: 'lb' }, label), h('div', { style: 'flex:1;color:var(--muted);font-size:calc(var(--u)*14)' }, note || ''), tg);
      const flip = () => { opt[key] = opt[key] ? 0 : 1; tg.classList.toggle('on', !!opt[key]); onChange(key); };
      row._act = flip; row._lr = flip; rows.append(row); items.push(row);
    };
    slider('음악', 'music'); slider('효과음', 'sfx');
    toggle('화면 흔들림', 'shake', '타격할 때 화면이 흔들려요'); toggle('번쩍임', 'flash', '빛이 번쩍이는 효과 (민감하면 끄세요)'); toggle('고급 화면 효과', 'bloom', '빛 번짐, 위아래 원근 흐림, 색감 보정 (느리면 끄세요)');
    const back = h('div', { class: 'btn', style: 'margin-top:calc(var(--u)*14)' }, '돌아가기'); back._act = onBack; rows.append(back); items.push(back);
    showOver('Settings'); setNav(items, onBack, 0);
  }
  function intro(no, name, en, quote) {
    $('inNo').textContent = '第 ' + no + ' 章'; $('inNm').textContent = name; $('inEn').textContent = en; $('inQt').textContent = quote;
    const el = scr.Intro; el.classList.remove('vis', 'on'); show('Intro');
  }
  function pause(items, onBack) { const els = listMenu($('pauseMenu'), items); show('Pause'); setNav(els, onBack, 0); }
  function death(sub, items) { $('deathSub').textContent = sub; const els = listMenu($('deathMenu'), items); show('Death'); setNav(els, null, 0); }
  function results(d, onNext) {
    $('resRank').textContent = d.rank; $('resNo').textContent = '第 ' + d.no + ' 章 완료'; $('resNm').textContent = d.name; $('resTag').textContent = d.tag;
    const box = $('resStats'); box.innerHTML = '';
    d.rows.forEach((r, i) => { const s = h('div', { class: 'st', style: 'animation-delay:' + (0.6 + i * 0.12) + 's' }, h('span', {}, r[0]), h('b', {}, r[1])); box.append(s); });
    const btn = $('resBtn'); btn._act = onNext; showOver('Results'); setNav([btn], null, 0);
  }
  function upgrades(opts, onPick) {
    const box = $('upCards'); box.innerHTML = '';
    const els = opts.map((u, i) => { const c = h('div', { class: 'card' }, h('div', { class: 'ic' }, u.icon), h('div', { class: 'no' }, '강화 ' + (i + 1)), h('div', { class: 'nm' }, u.name), h('div', { class: 'ds' }, u.desc), h('div', { class: 'lv' }, u.level ? '현재 ' + u.level + '단계 → ' + (u.level + 1) + '단계' : '새로운 강화')); c._act = () => onPick(u); box.append(c); return c; });
    show('Up'); setNav(els, null, 1, 3);
  }
  function ending(text, onDone) { $('endQt').textContent = text; const b = $('endBtn'); b._act = onDone; show('Ending'); setNav([b], null, 0); }

  // ── 화면 위 글자(데미지 숫자 등) ──
  function drawFx(list, cam, shx, shy) {
    fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, fxc.width, fxc.height);
    if (!list.length) return;
    const sc = fxc.width / VIEW.W;
    fx.textAlign = 'center'; fx.textBaseline = 'middle'; fx.lineJoin = 'round';
    for (const it of list) {
      const big = it.s >= 2;
      let size = (it.k === 'num' ? 6.6 : 5.2) * sc * (0.85 + 0.3 * it.s) * (it.pop ? 1.28 : 1);
      if (it.heal) size *= 0.95;
      const x = (it.x - cam + shx) * sc, y = (it.y + shy) * sc;
      fx.font = '800 ' + size + 'px ' + FONT;
      fx.globalAlpha = it.a;
      fx.lineWidth = Math.max(2, size * 0.2); fx.strokeStyle = 'rgba(12,6,22,0.92)';
      if (big) { fx.shadowColor = it.col; fx.shadowBlur = size * 0.6; }
      fx.strokeText(it.text, x, y); fx.shadowBlur = 0;
      fx.fillStyle = it.col; fx.fillText(it.text, x, y);
    }
    fx.globalAlpha = 1;
  }

  return { build, fit, show, hideAll, hideOne, showOver, isOn, setNav, move, rowMove, act, lr, back, setMenu, bootProgress, diffSelect, chapterSelect, settings, intro, pause, death, results, upgrades, ending,
    hudShow, hudUpdate, banner, bossCard, toast, cine, dialogue, dlgUpdate, dlgActive, drawFx, h };
})();
