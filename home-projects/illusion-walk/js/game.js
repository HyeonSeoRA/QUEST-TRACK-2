// 착시 산책 — 본체: 장면 만들기, 카메라 회전, 걷기, 손잡이, 힌트, 화면 흐름, 저장
(function () {
  'use strict';
  const $ = (s) => document.querySelector(s);
  if (!window.THREE) {
    $('#title-msg').textContent = 'Three.js를 불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.';
    $('#btn-select').disabled = true; $('#btn-continue').disabled = true;
    return;
  }

  const { levels } = Levels, { THEMES } = World;
  const QUARTER = Math.PI / 2, BASE = Math.PI / 4;
  const ELEV = Math.asin(1 / Math.sqrt(3));            // 등각 투영의 높이각 — 착시가 맞아떨어지는 값
  const MENU_LEVEL = 6;

  // ───────── 저장 ─────────
  const SAVE_KEY = 'illusionWalk.v2';
  let save = { stars: {} };
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.stars) save = s; } catch (e) { /* 저장소를 못 쓰면 이번 판만 */ }
  let testMode = false, noRender = false;
  const persist = () => { if (testMode) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* 무시 */ } };
  const unlocked = (i) => i === 0 || (save.stars[i - 1] || 0) > 0;

  // 각 레벨의 최소 조작 수(par) — 풀이 탐색으로 계산
  const pars = levels.map((lv) => {
    const r = Logic.solve(lv, { tile: lv.start, view: lv.startView, rots: lv.rotators.map(() => 0) });
    return r ? r.cost : 0;
  });

  // ───────── 렌더러 ─────────
  const renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 400);
  const sky = World.Sky($('#bg'));

  // ───────── 상태 ─────────
  let scene = null, fx = null, plr = null;
  let idx = 0, lvl = null, theme = THEMES[0], menuMode = true;
  let rots = [], pos = [], groups = [], rotAngle = [], rotTarget = [], tileObjs = [], crankObjs = [], props = [], gem = null, beam = null;
  let center = new THREE.Vector3(), radius = 5;
  let playerTile = 0, walk = null, busy = null, won = false, playing = false, turns = 0, lastView = 0, stepCount = 0;
  let yaw = 0, targetYaw = 0, dragActive = false, pressed = null, longTimer = 0;
  let linkKey = '', linkGroup = null, time = 0, introT = 0, hintCrank = -1, hintUntil = 0;
  let sparkleCool = 0, cloudScene = null, clouds = [], effects = [], arrow = null, menuShift = 0, menuShiftTarget = 0;

  const top = (t) => new THREE.Vector3(t.p[0] + 0.5, t.stair ? t.p[1] + 0.5 : t.p[1] + 1, t.p[2] + 0.5);
  const viewIndex = () => (((Math.round((targetYaw - BASE) / QUARTER)) % 4) + 4) % 4;
  const viewActive = () => !menuMode && !dragActive && !busy && !won && Math.abs(yaw - targetYaw) < 0.004;
  const curView = () => (viewActive() ? viewIndex() : null);

  // 타일 i 의 "지금 눈에 보이는" 윗면 중앙 (회전 장치가 돌고 있는 중에도 맞게)
  function visualTop(i) {
    const t = lvl.tiles[i];
    let x = t.p[0] + 0.5, z = t.p[2] + 0.5; const y = t.stair ? t.p[1] + 0.5 : t.p[1] + 1;
    if (t.rot >= 0) {
      const pv = lvl.rotators[t.rot].pivot, th = rotAngle[t.rot], ox = x - pv[0], oz = z - pv[1];
      x = pv[0] + ox * Math.cos(th) + oz * Math.sin(th); z = pv[1] - ox * Math.sin(th) + oz * Math.cos(th);
    }
    return new THREE.Vector3(x, y, z);
  }

  // ───────── 알림 ─────────
  let toastTimer = 0;
  function toast(text, ms, kind) {
    const el = $('#toast'); el.textContent = text; el.className = 'on ' + (kind || '');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.className = ''; }, ms || 2200);
  }

  // ───────── 장면 만들기 ─────────
  function disposeLevel() {
    if (fx) { fx.dispose(); fx = null; }
    if (scene) {
      scene.traverse((o) => {
        if (o.geometry && !o.geometry.userData.shared && o.geometry.type !== 'BoxGeometry') o.geometry.dispose();
      });
      scene = null;
    }
  }

  function buildLevel(i, menu) {
    disposeLevel();
    idx = i; lvl = levels[i]; theme = THEMES[lvl.chapter]; menuMode = !!menu;
    won = false; walk = null; busy = null; turns = 0; stepCount = 0; linkKey = ''; introT = 0; hintCrank = -1;
    scene = new THREE.Scene();

    // 면(방향)마다 밝기가 항상 같도록 방향 조명만 사용 — 그림자는 없다
    const night = lvl.chapter === 2;
    scene.add(new THREE.AmbientLight(night ? 0xdfe5ff : 0xffffff, night ? 0.42 : 0.35));
    [[0, 10, 0, 0.65], [10, 0, 0, 0.35], [0, 0, 10, 0.16], [-10, 0, 0, 0.08], [0, 0, -10, 0.24]].forEach(([x, y, z, k]) => {
      const l = new THREE.DirectionalLight(night ? 0xe6ebff : 0xffffff, k); l.position.set(x, y, z); scene.add(l);
    });

    rots = lvl.rotators.map(() => 0); pos = Logic.positions(lvl, rots);
    rotAngle = lvl.rotators.map(() => 0); rotTarget = lvl.rotators.map(() => 0);
    groups = lvl.rotators.map((r) => { const g = new THREE.Group(); g.position.set(r.pivot[0], 0, r.pivot[1]); scene.add(g); return g; });
    const mats = World.stoneMats(lvl.chapter);
    const parentOf = (t) => (t.rot >= 0 ? groups[t.rot] : scene);
    const localOf = (t, x, y, z) => (t.rot >= 0 ? new THREE.Vector3(x - lvl.rotators[t.rot].pivot[0], y, z - lvl.rotators[t.rot].pivot[1]) : new THREE.Vector3(x, y, z));
    const start = lvl.tiles[lvl.start];

    tileObjs = lvl.tiles.map((t, n) => {
      const o = t.stair ? World.stairObject(mats.stone, t.dir) : World.tileMesh(n === lvl.goal ? mats.goal : mats.stone);
      o.position.copy(localOf(t, t.p[0] + 0.5, t.p[1] + 0.5, t.p[2] + 0.5));
      o.traverse((m) => { if (m.isMesh) m.userData.tile = n; });
      parentOf(t).add(o);
      const d = Math.hypot(t.p[0] - start.p[0], t.p[1] - start.p[1], t.p[2] - start.p[2]);
      return { obj: o, base: o.position.y, delay: 0.15 + d * 0.07 + Math.random() * 0.12 };
    });

    // 도착점: 빛기둥 + 떠 있는 보석
    {
      const gt = lvl.tiles[lvl.goal], par = parentOf(gt);
      const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 5, 20, 1, true),
        World.additive(new THREE.MeshBasicMaterial({ map: World.beamTexture(), color: new THREE.Color(theme.gold), transparent: true, depthWrite: false, side: THREE.DoubleSide })));
      bm.position.copy(localOf(gt, gt.p[0] + 0.5, gt.p[1] + 1 + 2.5, gt.p[2] + 0.5)); par.add(bm); beam = bm;
      gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshLambertMaterial({ color: 0xfff2a8, emissive: 0xffb400 }));
      par.add(gem); gem.userData.base = localOf(gt, gt.p[0] + 0.5, gt.p[1] + 1.55, gt.p[2] + 0.5);
      const halo = new THREE.Sprite(World.additive(new THREE.SpriteMaterial({ map: World.glowTexture(), color: new THREE.Color(theme.gold), transparent: true, depthWrite: false, opacity: 0.4 })));
      halo.scale.set(1.5, 1.5, 1); halo.position.copy(gem.userData.base); par.add(halo);
    }

    // 손잡이
    crankObjs = [];
    lvl.cranks.forEach((c) => {
      const t = lvl.tiles[c.tile], cr = World.buildCrank(theme);
      cr.group.position.copy(localOf(t, t.p[0] + 0.5 + 0.27, t.p[1] + 1, t.p[2] + 0.5 + 0.27));
      cr.hit.userData.crank = c.rot;
      parentOf(t).add(cr.group); crankObjs[c.rot] = cr;
    });

    // 장식
    props = [];
    const R = World.rng(idx * 131 + 17), crankTiles = new Set(lvl.cranks.map((c) => c.tile));
    lvl.tiles.forEach((t, n) => {
      if (t.stair || n === lvl.start || n === lvl.goal || crankTiles.has(n) || R() > 0.22) return;
      const p = World.buildProp(Math.floor(R() * 4), theme, R);
      const cx = R() < 0.5 ? -0.3 : 0.3, cz = cx > 0 ? -0.3 : (R() < 0.5 ? -0.3 : 0.3);
      p.position.copy(localOf(t, t.p[0] + 0.5 + cx, t.p[1] + 1, t.p[2] + 0.5 + cz));
      p.rotation.y = R() * 6;
      p.userData.t0 = tileObjs[n]; props.push(p); parentOf(t).add(p);
    });

    // 주인공
    plr = World.buildPlayer(theme);
    playerTile = lvl.start; plr.group.position.copy(visualTop(playerTile)); plr.setFaceNow(Math.PI * 0.25);
    scene.add(plr.group);

    linkGroup = new THREE.Group(); scene.add(linkGroup);
    effects = []; arrow = null;
    fx = World.Particles(scene, 800);

    // 카메라 영역: 회전 장치의 모든 자세를 합친 크기
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9], nr = lvl.rotators.length;
    for (let c = 0; c < Math.pow(4, nr); c++) {
      const r = lvl.rotators.map((_, k) => Math.floor(c / Math.pow(4, k)) % 4);
      Logic.positions(lvl, r).forEach((t) => {
        mn[0] = Math.min(mn[0], t.p[0]); mx[0] = Math.max(mx[0], t.p[0] + 1);
        mn[1] = Math.min(mn[1], t.p[1]); mx[1] = Math.max(mx[1], t.p[1] + 2);
        mn[2] = Math.min(mn[2], t.p[2]); mx[2] = Math.max(mx[2], t.p[2] + 1);
      });
    }
    center.set((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2);
    radius = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2;

    // 발밑의 구름바다 (별도 패스로 맨 뒤에 그려서 블록을 가리지 않는다)
    cloudScene = new THREE.Scene(); clouds = [];
    {
      const R2 = World.rng(idx * 9 + 3), col = new THREE.Color(`rgb(${theme.cloud})`);
      for (let k = 0; k < 20; k++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: World.puffTexture(), color: col, transparent: true, opacity: (lvl.chapter === 2 ? 0.2 : 0.3) + R2() * 0.3, depthWrite: false }));
        const ang = R2() * 6.283, rr = radius * (0.4 + R2() * 1.5);
        sp.position.set(center.x + Math.cos(ang) * rr, mn[1] - 1.5 - R2() * 5.5, center.z + Math.sin(ang) * rr);
        const sz = 4 + R2() * 8; sp.scale.set(sz, sz * 0.5, 1);
        sp.userData = { ox: sp.position.x, ph: R2() * 6 }; cloudScene.add(sp); clouds.push(sp);
      }
    }
    // 처음 손잡이가 나오는 레벨: 손잡이 위에 안내 화살표
    if (idx === 7 && !(save.stars[7] > 0) && crankObjs[0]) {
      arrow = new THREE.Sprite(new THREE.SpriteMaterial({ map: World.arrowTexture(), transparent: true, depthTest: false }));
      arrow.scale.set(0.45, 0.45, 1); arrow.renderOrder = 22;
      const cg = crankObjs[0].group; arrow.userData.base = cg.position.y + 0.95; arrow.position.set(cg.position.x, arrow.userData.base, cg.position.z);
      cg.parent.add(arrow);
    }

    yaw = targetYaw = BASE + lvl.startView * QUARTER; lastView = lvl.startView;
    sky.setTheme(lvl.chapter); Sound.theme(theme.chords);
    resize();
    updateHud();
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight, a = w / h;
    renderer.setSize(w, h, false); sky.resize();
    const s = (radius * 1.02 + 1.0) * Math.max(1, 0.9 / a);
    camera.left = -s * a; camera.right = s * a; camera.top = s * 0.98; camera.bottom = -s * 1.02;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  function placeCamera() {
    const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(ELEV), Math.sin(ELEV), Math.cos(yaw) * Math.cos(ELEV));
    const tgt = center.clone();
    if (menuShift > 0.001) tgt.add(new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(-menuShift * radius * 0.95));
    camera.position.copy(tgt).addScaledVector(d, 80);
    camera.up.set(0, 1, 0); camera.lookAt(tgt);
  }

  // ───────── 착시 다리 표시 ─────────
  function stepOf(a, b, v) {
    const d = Logic.DIRS[v];
    for (const s of Logic.STEPS) {
      const dx = b.p[0] - (a.p[0] + s[0]), dy = b.p[1] - a.p[1], dz = b.p[2] - (a.p[2] + s[1]), t = dx / d[0];
      if (t !== 0 && Number.isInteger(t) && dy / d[1] === t && dz / d[2] === t) return s;
    }
    return null;
  }

  function refreshLinks() {
    const v = curView();
    const links = v === null ? [] : Logic.activeLinks(pos, v);
    const k = v === null ? 'x' : v + ':' + links.map((l) => l.join('-')).join('|');
    if (k === linkKey) return;
    const had = linkKey !== '' && linkKey !== 'x' && !/^\d+:$/.test(linkKey);
    linkKey = k;
    while (linkGroup.children.length) {
      const c = linkGroup.children.pop();
      if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose();
    }
    links.forEach(([i, j]) => {
      const a = pos[i], b = pos[j], s = stepOf(a, b, v);
      const ids = [i, j];
      ids.forEach((n) => {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.38, 32),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.accent), side: THREE.DoubleSide, transparent: true, opacity: 0.95 }));
        ring.rotation.x = -Math.PI / 2; ring.position.copy(visualTop(n)).add(new THREE.Vector3(0, 0.03, 0));
        linkGroup.add(ring);
      });
      if (s) { // 화면에서 두 길이 맞닿는 이음새에 빛
        const sp = new THREE.Sprite(World.additive(new THREE.SpriteMaterial({ map: World.glowTexture(), color: new THREE.Color(theme.glow), transparent: true, depthTest: false, depthWrite: false, opacity: 0.85 })));
        const at = visualTop(i).add(new THREE.Vector3(s[0] / 2, 0.05, s[1] / 2));
        sp.position.copy(at); sp.scale.set(1.5, 1.5, 1); sp.renderOrder = 25; sp.userData.seam = true; linkGroup.add(sp);
        fx.burst(at, theme.glow, 22, 1.7, 0.9); shock(at);
      }
    });
    if (links.length && !had && playing) { toast('찰칵! 길이 이어졌어요', 1800); Sound.link(); }
  }

  function shock(at) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48),
      World.additive(new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.glow), transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide })));
    m.position.copy(at); m.renderOrder = 24; scene.add(m); effects.push({ m, t: 0 });
  }

  // ───────── 걷기 ─────────
  function walkTo(target) {
    if (walk || busy || won || !playing || target === playerTile) return;
    const path = Logic.findPath(pos, playerTile, target, curView());
    if (!path) { toast('거기로는 갈 수 없어요 — 화면을 돌려 보세요', 1700); Sound.nope(); return; }
    walk = { path, i: 0, t: 0 };
  }

  function updateWalk(dt) {
    if (!walk) return;
    const ia = walk.path[walk.i], ib = walk.path[walk.i + 1], a = pos[ia], b = pos[ib];
    const isLink = !Logic.adj(a, b);
    const va = visualTop(ia), vb = visualTop(ib);
    if (walk.t === 0) {
      plr.setDepth(!isLink);
      let dx, dz;
      if (isLink) { const s = stepOf(a, b, viewIndex()) || [0, 1]; dx = s[0]; dz = s[1]; } else { dx = vb.x - va.x; dz = vb.z - va.z; }
      plr.face(Math.atan2(dx, dz));
    }
    walk.t += dt / (isLink ? 0.55 : 0.3);
    const k = Math.min(1, walk.t);
    plr.group.position.lerpVectors(va, vb, k);
    plr.group.position.y += Math.sin(k * Math.PI) * (isLink ? 0.05 : 0.1);
    if (isLink && Math.random() < 0.6) fx.burst(plr.group.position.clone().add(new THREE.Vector3(0, 0.3, 0)), theme.glow, 1, 0.5, 0.7);
    if (walk.t >= 1) {
      walk.i++; walk.t = 0; playerTile = ib; plr.setDepth(true); Sound.step(stepCount++);
      if (walk.i >= walk.path.length - 1) {
        walk = null; plr.group.position.copy(visualTop(playerTile));
        if (playerTile === lvl.goal) win();
      }
    }
  }

  // ───────── 손잡이 ─────────
  function turnCrank(g, dir) {
    if (walk || busy || won || !playing || !crankObjs[g]) return;
    rots[g] = (rots[g] + dir + 4) % 4; pos = Logic.positions(lvl, rots);
    busy = { g, from: rotAngle[g], to: rotAngle[g] + dir * QUARTER, t: 0 };
    turns++; updateHud(); Sound.crank(); hintCrank = -1;
    if (arrow) { arrow.parent.remove(arrow); arrow.material.dispose(); arrow = null; }
    const cr = crankObjs[g]; fx.burst(cr.group.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.3, 0)), theme.glow, 14, 1.4, 0.8);
  }
  function updateBusy(dt) {
    if (!busy) return;
    busy.t += dt / 0.7;
    const k = U_ease(Math.min(1, busy.t));
    rotAngle[busy.g] = busy.from + (busy.to - busy.from) * k;
    groups[busy.g].rotation.y = rotAngle[busy.g];
    crankObjs[busy.g].wheel.rotation.y = -(busy.from + (busy.to - busy.from) * k) * 3;
    if (busy.t >= 1) { rotAngle[busy.g] = busy.to; groups[busy.g].rotation.y = busy.to; busy = null; plr.group.position.copy(visualTop(playerTile)); }
  }
  function U_ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  // ───────── 도착 ─────────
  function win() {
    won = true; playing = false;
    Sound.win();
    fx.confetti(plr.group.position, ['#ffd36b', '#ff7aa8', '#7be0d0', '#a99bff', '#ffffff']);
    const par = pars[idx], stars = turns <= par ? 3 : turns <= par + 2 ? 2 : 1;
    save.stars[idx] = Math.max(save.stars[idx] || 0, stars); persist();
    setTimeout(() => {
      $('#clear-eyebrow').textContent = `LEVEL ${idx + 1} CLEAR`;
      $('#clear-title').textContent = lvl.name;
      $('#clear-stars').innerHTML = [1, 2, 3].map((n) => `<span class="${n <= stars ? 'on' : ''}" style="animation-delay:${0.15 + n * 0.22}s">★</span>`).join('');
      $('#clear-lead').textContent = `조작 ${turns}번 · 최소 ${par}번` + (stars === 3 ? ' — 완벽해요!' : '');
      const last = idx === levels.length - 1;
      $('#next').textContent = last ? '엔딩 보기 →' : '다음 레벨 →';
      show('#clear'); $('#hud').classList.add('hidden'); $('#controls').classList.add('hidden');
    }, 1300);
  }

  // ───────── 회전 ─────────
  function rotate(dir) {
    if (walk || busy || won || !playing) return;
    targetYaw = Math.round((targetYaw - BASE) / QUARTER) * QUARTER + BASE + dir * QUARTER;
    turns++; lastView = viewIndex(); updateHud(); Sound.swoosh(); hideHand();
  }
  function snap() {
    targetYaw = Math.round((yaw - BASE) / QUARTER) * QUARTER + BASE;
    const v = viewIndex();
    if (v !== lastView) { turns += Logic.cyc(lastView, v); lastView = v; updateHud(); Sound.swoosh(); hideHand(); }
  }

  // ───────── 힌트 ─────────
  function hint() {
    if (!playing || menuMode) return;
    Sound.init(); Sound.hint();
    const v = viewIndex();
    const sol = Logic.solve(lvl, { tile: playerTile, view: v, rots: rots.slice() });
    if (!sol) { toast('길이 막혔어요. ↺ 로 처음부터 해 보세요', 3500, 'hint'); return; }
    const act = sol.actions.find((a) => a.type !== 'walk');
    if (!act) { toast('길이 이어져 있어요! 금빛 블록까지 걸어가 보세요', 3500, 'hint'); return; }
    if (act.type === 'view') {
      const diff = (act.to - v + 4) % 4;
      const msg = diff === 1 ? '⟳ 화면을 오른쪽으로 한 번 돌려 보세요' : diff === 3 ? '⟲ 화면을 왼쪽으로 한 번 돌려 보세요' : '화면을 두 번 돌려 보세요 (반대편에서 볼 차례예요)';
      toast(msg, 4500, 'hint');
      const btn = diff === 3 ? $('#rl') : $('#rr'); btn.classList.add('pulse'); setTimeout(() => btn.classList.remove('pulse'), 4200);
    } else {
      hintCrank = act.g; hintUntil = time + 5;
      toast(act.dir === 1 ? '금빛 손잡이를 눌러 돌려 보세요' : '금빛 손잡이를 길게 눌러 반대로 돌려 보세요', 4500, 'hint');
    }
  }

  // ───────── 입력 ─────────
  const canvas = $('#gl'), ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(e) {
    if (!scene) return null;
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const objs = [];
    scene.traverse((o) => { if (o.isMesh && (o.userData.tile !== undefined || o.userData.crank !== undefined)) objs.push(o); });
    const hit = ray.intersectObjects(objs, false)[0];
    return hit ? hit.object.userData : null;
  }
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    if (!playing) return;
    Sound.init();
    pressed = { x: e.clientX, y: e.clientY, moved: 0, handled: false, hit: pick(e), btn: e.button };
    canvas.setPointerCapture(e.pointerId);
    if (pressed.hit && pressed.hit.crank !== undefined) {
      const g = pressed.hit.crank;
      if (e.button === 2) { pressed.handled = true; turnCrank(g, -1); }
      else longTimer = setTimeout(() => { if (pressed && !pressed.handled && pressed.moved < 8) { pressed.handled = true; turnCrank(g, -1); } }, 480);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!pressed) return;
    const dx = e.clientX - pressed.x; pressed.x = e.clientX; pressed.moved += Math.abs(dx);
    if (pressed.moved > 8 && !pressed.handled && !walk && !busy && !won) { dragActive = true; yaw -= dx * 0.008; targetYaw = yaw; clearTimeout(longTimer); }
  });
  const release = (e) => {
    clearTimeout(longTimer);
    if (!pressed) return;
    const p = pressed, wasDrag = dragActive;
    pressed = null; dragActive = false;
    if (wasDrag) { snap(); return; }
    if (p.handled || e.type === 'pointercancel' || p.btn === 2) return;
    const h = p.hit;
    if (!h) return;
    if (h.crank !== undefined) turnCrank(h.crank, 1);
    else if (h.tile !== undefined) walkTo(h.tile);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') rotate(-1);
    else if (e.key === 'ArrowRight') rotate(1);
    else if (e.key === 'r' || e.key === 'R') { if (playing) restart(); }
    else if (e.key === 'h' || e.key === 'H') hint();
    else if (e.key === 'm' || e.key === 'M') toggleMute();
    else if (e.key === 'Escape') { if (playing || !$('#clear').classList.contains('hidden')) goSelect(); }
    else if (e.key === 'Enter' && !$('#clear').classList.contains('hidden')) $('#next').click();
  });

  // ───────── 화면 흐름 ─────────
  const screens = ['#title', '#select', '#clear', '#ending'];
  function show(id) { screens.forEach((s) => $(s).classList.toggle('hidden', s !== id)); menuShiftTarget = id === '#title' && window.innerWidth >= 900 ? 1 : 0; }
  function hideAll() { screens.forEach((s) => $(s).classList.add('hidden')); menuShiftTarget = 0; }
  function hideHand() { $('#hand').classList.add('hidden'); }

  function updateHud() {
    if (menuMode) return;
    $('#chap').textContent = `${lvl.chapter + 1}장 · ${THEMES[lvl.chapter].name}`;
    $('#lvl').textContent = `${idx + 1}. ${lvl.name}`;
    $('#hint').textContent = lvl.hint;
    $('#counter').textContent = `조작 ${turns} · 최소 ${pars[idx]}`;
  }

  function fadeTo(fn) {
    const f = $('#fade'); f.classList.add('on');
    setTimeout(() => { fn(); requestAnimationFrame(() => f.classList.remove('on')); }, 380);
  }

  function enterMenuScene() { buildLevel(MENU_LEVEL, true); playing = false; $('#hud').classList.add('hidden'); $('#controls').classList.add('hidden'); hideHand(); }

  function startLevel(i) {
    Sound.init(); Sound.ui();
    fadeTo(() => {
      hideAll(); buildLevel(i, false); playing = true;
      $('#hud').classList.remove('hidden'); $('#controls').classList.remove('hidden');
      if (i === 0 && !(save.stars[0] > 0)) $('#hand').classList.remove('hidden'); else hideHand();
      if (levels.findIndex((l) => l.chapter === lvl.chapter) === i) { // 챕터 첫 레벨이면 타이틀 카드
        const c = $('#chapcard'); $('.n', c).textContent = `${lvl.chapter + 1}장`; $('.t', c).textContent = THEMES[lvl.chapter].name;
        c.classList.remove('on'); void c.offsetWidth; c.classList.add('on');
      }
    });
  }
  function restart() { startLevel(idx); }

  function goSelect() {
    Sound.init(); Sound.ui(); buildSelect();
    fadeTo(() => { enterMenuScene(); show('#select'); });
  }
  function goTitle() { fadeTo(() => { enterMenuScene(); show('#title'); refreshTitle(); }); }

  function buildSelect() {
    const wrap = $('#chapters'); wrap.innerHTML = '';
    THEMES.forEach((th, c) => {
      const sec = document.createElement('section'); sec.className = 'chapter ch' + c;
      sec.innerHTML = `<h3><span>${c + 1}장</span> ${th.name}</h3>`;
      const row = document.createElement('div'); row.className = 'cards';
      levels.forEach((lv, i) => {
        if (lv.chapter !== c) return;
        const ok = unlocked(i), st = save.stars[i] || 0;
        const b = document.createElement('button'); b.className = 'card-lv' + (ok ? '' : ' locked'); b.disabled = !ok;
        b.innerHTML = `<div class="num">${ok ? i + 1 : '🔒'}</div><div class="nm">${lv.name}</div><div class="st">${'★'.repeat(st)}<i>${'★'.repeat(3 - st)}</i></div>`;
        b.addEventListener('click', () => startLevel(i)); row.appendChild(b);
      });
      sec.appendChild(row); wrap.appendChild(sec);
    });
    const total = Object.values(save.stars).reduce((a, b) => a + b, 0);
    $('#total-stars').textContent = `★ ${total} / ${levels.length * 3}`;
  }

  function refreshTitle() {
    const next = levels.findIndex((_, i) => unlocked(i) && !(save.stars[i] > 0));
    const cont = $('#btn-continue');
    if (next === -1 && Object.keys(save.stars).length) { cont.textContent = '다시 보기'; cont.onclick = () => { Sound.init(); goSelect(); }; }
    else if (next > 0) { cont.textContent = `이어하기 (${next + 1}. ${levels[next].name})`; cont.onclick = () => startLevel(next); }
    else { cont.textContent = '시작하기'; cont.onclick = () => startLevel(0); }
  }

  $('#btn-select').addEventListener('click', goSelect);
  $('#back-title').addEventListener('click', () => { Sound.ui(); goTitle(); });
  $('#next').addEventListener('click', () => {
    if (idx === levels.length - 1) { fadeTo(() => { enterMenuScene(); show('#ending'); const total = Object.values(save.stars).reduce((a, b) => a + b, 0); $('#ending-lead').textContent = `별 ${total} / ${levels.length * 3} 개를 모았어요.`; }); }
    else startLevel(idx + 1);
  });
  $('#retry').addEventListener('click', restart);
  $('#clear-select').addEventListener('click', goSelect);
  $('#ending-select').addEventListener('click', goSelect);
  $('#rl').addEventListener('click', () => rotate(-1));
  $('#rr').addEventListener('click', () => rotate(1));
  $('#restart').addEventListener('click', () => { if (playing) restart(); });
  $('#b-hint').addEventListener('click', hint);
  $('#b-menu').addEventListener('click', goSelect);
  function toggleMute() {
    Sound.init(); Sound.setMuted(!Sound.isMuted()); $('#b-mute').textContent = Sound.isMuted() ? '🔇' : '🔊';
  }
  $('#b-mute').addEventListener('click', toggleMute);
  $('#b-mute').textContent = Sound.isMuted() ? '🔇' : '🔊';

  // ───────── 루프 ─────────
  const SPEED = new URLSearchParams(location.search).has('fast') ? 8 : 1; // 개발용: 빨리 감기
  let last = performance.now();
  function tick(dt) {
    time += dt;
    if (!scene) return;
    menuShift += (menuShiftTarget - menuShift) * Math.min(1, dt * 3);
    clouds.forEach((c) => { c.position.x = c.userData.ox + Math.sin(time * 0.1 + c.userData.ph) * 1.6; });
    for (let i = effects.length - 1; i >= 0; i--) {
      const e = effects[i]; e.t += dt / 0.8;
      e.m.scale.setScalar(0.2 + e.t * 2.6); e.m.material.opacity = Math.max(0, 1 - e.t); e.m.quaternion.copy(camera.quaternion);
      if (e.t >= 1) { scene.remove(e.m); e.m.geometry.dispose(); e.m.material.dispose(); effects.splice(i, 1); }
    }
    if (arrow) { arrow.position.y = arrow.userData.base + Math.sin(time * 4) * 0.08; }
    introT += dt;

    // 회전: 메뉴에서는 천천히 계속 돈다
    if (menuMode) { yaw += dt * 0.16; targetYaw = yaw; }
    else if (!dragActive) {
      const diff = targetYaw - yaw;
      yaw = Math.abs(diff) < 0.0008 ? targetYaw : yaw + diff * Math.min(1, dt * 9);
    }
    placeCamera();
    sky.draw(yaw, time);

    // 블록 등장 연출
    tileObjs.forEach((t) => {
      const k = Math.min(1, Math.max(0, (introT - t.delay) / 0.75)), e = 1 - Math.pow(1 - k, 3);
      t.obj.position.y = t.base - (1 - e) * 6; t.obj.visible = k > 0;
    });
    props.forEach((p) => { const k = Math.min(1, Math.max(0, (introT - 0.9) / 0.5)); p.scale.setScalar(Math.max(0.001, k)); if (p.userData.glow) p.userData.glow.material.emissiveIntensity = 0.8 + Math.sin(time * 5 + p.id) * 0.2; if (p.userData.cloth) p.userData.cloth.rotation.y = Math.sin(time * 3 + p.id) * 0.35; });

    updateBusy(dt);
    if (!menuMode) { updateWalk(dt); refreshLinks(); }
    if (!walk && !busy) plr.group.position.copy(visualTop(playerTile));
    plr.update(dt, !!walk, time);
    plr.group.scale.setScalar(menuMode ? 0.001 : Math.min(1, Math.max(0.001, (introT - 1.0) / 0.4)));

    // 도착점/손잡이/이음새 장식
    const gt = lvl.tiles[lvl.goal];
    gem.position.copy(gem.userData.base); gem.position.y += Math.sin(time * 2) * 0.07; gem.rotation.y = time * 1.5;
    beam.material.opacity = 0.6 + Math.sin(time * 2.2) * 0.15;
    crankObjs.forEach((cr, g) => {
      if (!cr) return;
      const hinted = hintCrank === g && time < hintUntil, pulse = 0.7 + Math.sin(time * (hinted ? 9 : 3)) * (hinted ? 0.3 : 0.12);
      cr.glow.material.opacity = pulse; cr.glow.scale.setScalar(hinted ? 1.35 + Math.sin(time * 9) * 0.15 : 1);
    });
    linkGroup.children.forEach((c) => {
      if (c.userData.seam) { const s = 1.4 + Math.sin(time * 5) * 0.25; c.scale.set(s, s, 1); }
      else c.scale.setScalar(1 + Math.sin(time * 4) * 0.08);
    });

    // 떠다니는 빛 가루
    sparkleCool -= dt;
    if (sparkleCool < 0) { sparkleCool = 0.17; fx.dust(center, radius * 0.9, theme.glow); }
    fx.update(dt);

    if (!noRender) {
      renderer.autoClear = true;
      if (cloudScene) { renderer.render(cloudScene, camera); renderer.autoClear = false; renderer.clearDepth(); }
      renderer.render(scene, camera);
      renderer.autoClear = true;
    }
  }
  (function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05) * SPEED; last = now;
    tick(dt);
  })(performance.now());

  // ───────── 시작 ─────────
  enterMenuScene(); refreshTitle(); buildSelect(); show('#title');
  $('#hud').classList.add('hidden');

  // 개발용 자동 테스트: ?test=1 → 풀이를 따라 실제 게임 함수(회전·손잡이·걷기)로 모든 레벨을 플레이한다
  function runTests() {
    testMode = true; noRender = true;
    const out = [], saved = JSON.stringify(save);
    const settle = () => { let n = 0; while ((walk || busy || Math.abs(yaw - targetYaw) > 0.001) && n++ < 4000) tick(1 / 30); };
    levels.forEach((lv, i) => {
      hideAll(); buildLevel(i, false); playing = true; introT = 99;
      let err = '';
      for (let guard = 0; guard < 40 && !won && !err; guard++) {
        const sol = Logic.solve(lvl, { tile: playerTile, view: viewIndex(), rots: rots.slice() });
        if (!sol) { err = '풀이없음'; break; }
        const k = sol.actions.findIndex((a) => a.type !== 'walk'), end = (k === -1 ? sol.actions.length : k) - 1;
        if (end >= 0) { const before = playerTile; walkTo(sol.actions[end].to); settle(); if (playerTile === before && !won) { err = '걷기실패'; break; } }
        if (won || k === -1) continue;
        const a = sol.actions[k];
        if (a.type === 'view') { const d = (a.to - viewIndex() + 4) % 4; if (d === 3) rotate(-1); else for (let n = 0; n < d; n++) rotate(1); }
        else turnCrank(a.g, a.dir);
        settle();
      }
      out.push({ lv: i + 1, name: lv.name, won, turns, par: pars[i], err });
    });
    save = JSON.parse(saved); testMode = false;
    const ok = out.every((r) => r.won && r.turns === r.par && !r.err);
    const pre = document.createElement('pre'); pre.id = 'testout';
    pre.textContent = (ok ? 'TEST PASS' : 'TEST FAIL') + '\n' + out.map((r) => `L${r.lv} ${r.name}: ${r.won ? '도착' : '실패'} 조작 ${r.turns}/최소 ${r.par} ${r.err}`).join('\n');
    document.body.appendChild(pre);
  }

  // 개발용: ?level=2&view=0 (레벨·시점 고정), &go=1 (목표까지 이동 시도), &menu=select
  const q = new URLSearchParams(location.search);
  if (q.get('test')) runTests();
  else if (q.has('level')) {
    const i = Math.max(0, Math.min(levels.length - 1, parseInt(q.get('level'), 10) - 1 || 0));
    hideAll(); buildLevel(i, false); playing = true; introT = 99;
    $('#hud').classList.remove('hidden'); $('#controls').classList.remove('hidden');
    if (q.has('view')) { yaw = targetYaw = BASE + (parseInt(q.get('view'), 10) || 0) * QUARTER; lastView = viewIndex(); }
    if (q.has('crank')) q.get('crank').split(',').forEach((c) => { const [g, k] = c.split(':').map(Number); for (let n = 0; n < k; n++) { rots[g] = (rots[g] + 1) % 4; rotAngle[g] += QUARTER; } pos = Logic.positions(lvl, rots); groups[g].rotation.y = rotAngle[g]; });
    if (q.has('go')) setTimeout(() => walkTo(lvl.goal), 400);
    if (q.has('hint')) setTimeout(hint, 500);
    if (q.has('win')) setTimeout(() => { turns = pars[idx]; plr.group.position.copy(visualTop(lvl.goal)); win(); }, 300);
  } else if (q.get('menu') === 'select') { buildSelect(); show('#select'); }
})();
