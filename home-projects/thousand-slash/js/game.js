/* 게임 본체 1 — 상태, 주인공, 아이템·부술 물건, 투사체, 스테이지 진행, 월드 그리기 */
(function () {
  'use strict';
  const BASES = Assets.BASES, SKINS = Assets.SKINS;
  const W = VIEW.W, H = VIEW.H, LANE_MIN = VIEW.LANE_MIN, LANE_MAX = VIEW.LANE_MAX, HORIZON = VIEW.HORIZON, LANE_MID = Math.round((VIEW.LANE_MIN + VIEW.LANE_MAX) / 2);
  const SPEED = 78, DASH_SPD = 330, JUMP_V = 270, GRAV = 820, RAGE_DRAIN = 10;

  const U = GM.U = {
    W, H, LANE_MIN, LANE_MAX, HORIZON, LANE_MID, GRAV,
    clamp: (v, a, b) => v < a ? a : (v > b ? b : v),
    rand: (a, b) => a + Math.random() * (b - a),
    pick: a => a[(Math.random() * a.length) | 0],
    sign: v => v < 0 ? -1 : 1,
    approach: (v, t, d) => v < t ? Math.min(t, v + d) : Math.max(t, v - d)
  };
  const { clamp, rand, pick, sign, approach } = U;

  const S = GM.S = {
    scene: 'boot', t: 0, p: null, enemies: [], projs: [], items: [], props: [], ghosts: [], fires: [],
    stage: 0, st: null, world: 2900, camX: 0, lockEnc: null, runEncs: [], encIdx: 0, encs: [],
    time: 0, ts: 1, tsT: 1, tsHold: 0, hitstop: 0, trauma: 0, invert: 0, flash: 0, redFlash: 0,
    score: 0, hi: 0, diff: 1, up: { hp: 0, dmg: 0, speed: 0, scroll: 0, gauge: 0, leech: 0, armor: 0, combo: 0 }, cp: null, deaths: 0, punch: 0, streak: 0, streakT: 0, streakMax: 0, combo: 0, comboT: 0, maxCombo: 0, gauge: 0, rage: false, rageAmt: 0,
    kills: 0, noDamage: true, stageTime: 0, nextLife: 50000, goT: 0, goCam: 0, lastHit: null, lastHitT: 0,
    bossDeadT: 0, bannerQ: [], warn: 0, demo: false, bot: false, bossE: [], stageDone: false, cleared: 0, over: false, decalC: null, decalX: null,
    pickupMsg: null, stageKills: 0, hitsTaken: 0, onOut: null
  };

  // ═══════ 이펙트 도우미 ═══════
  GM.addTrauma = v => { S.trauma = Math.min(1, S.trauma + v); };
  GM.hitstop = t => { S.hitstop = Math.max(S.hitstop, t); };
  GM.slowmo = (ts, dur) => { S.tsT = ts; S.tsHold = dur; };
  GM.invertFrame = () => { };   // 반전 번쩍임은 쓰지 않아요
  GM.whiteFlash = a => { if (GM.OPT.flash) S.flash = Math.max(S.flash, a); };
  GM.punch = v => { S.punch = Math.max(S.punch || 0, v); };   // 화면이 순간 확대되는 연출
  GM.OPT = GM.OPT || { shake: 1, flash: 1, scan: 1, int: 0 };

  GM.setAnim = function (e, name, fps, force) { if (e.anim !== name || force) { e.anim = name; e.t = 0; } e.fps = fps || 0; };
  GM.frameFor = function (skin, e) {
    const b = BASES[SKINS[skin].base], a = b.anims[e.anim];
    if (!a) return 0;
    const f = Math.floor(e.t * (e.fps || a[1]));
    return a[2] ? f % a[0] : Math.min(f, a[0] - 1);
  };
  GM.frameCount = (skin, anim) => { const a = BASES[SKINS[skin].base].anims[anim]; return a ? a[0] : 1; };

  // 땅에 남는 핏자국과 갈라짐
  GM.splat = function (x, y, n, cols, spread) {
    const dx = S.decalX; if (!dx) return;
    for (let i = 0; i < n; i++) {
      dx.fillStyle = pick(cols);
      dx.fillRect(Math.round(x + rand(-spread, spread)), Math.round(y - HORIZON + rand(-3, 3)), 1 + ((Math.random() * 3) | 0), 1 + (Math.random() < 0.4 ? 1 : 0));
    }
  };
  GM.crack = function crack(x, y, len, dir) {
    const dx = S.decalX; if (!dx) return;
    dx.fillStyle = '#12061a';
    let cx = x, cy = y - HORIZON;
    for (let i = 0; i < len; i++) {
      cx += dir; cy += Math.random() < 0.5 ? 0 : (Math.random() < 0.5 ? -1 : 1);
      dx.fillRect(Math.round(cx), Math.round(cy), 1, 1);
      if (Math.random() < 0.08) crack(cx, cy + HORIZON, (len - i) >> 1, dir);
    }
  };
  FX.onLand = (x, y, col) => { const dx = S.decalX; if (!dx) return; dx.fillStyle = col; dx.fillRect(Math.round(x), Math.round(y - HORIZON + 4 + Math.random() * 3), 1 + (Math.random() < 0.3 ? 1 : 0), 1); };
  FX.target = () => S.p ? { x: S.p.x, y: S.p.y - S.p.z - 26 } : null;
  FX.onSoul = v => { S.gauge = Math.min(100, S.gauge + v * (1 + 0.3 * S.up.gauge)); if (S.p) S.p.glow = 1; Snd.soul(); };

  // 점수 (챕터 등급을 매길 때만 쓰여요)
  GM.addScore = function (n) { if (!S.demo) S.score += n; };

  // ═══════ 주인공 ═══════
  function newPlayer() {
    return {
      x: 40, y: LANE_MID, z: 0, vx: 0, vy: 0, vz: 0, dir: 1, hp: 100 + 20 * S.up.hp, maxHp: 100 + 20 * S.up.hp, state: 'free', t: 0, anim: 'idle', fps: 0,
      comboIdx: 0, next: 0, nextT: 0, buf: 0, jbuf: 0, inv: 0, dashCd: 0, dashT: 0, hurtT: 0, atk: null, swingSet: null, fxDone: false,
      ghostT: 0, hw: 12, hurtAlt: 0, flash: 0, castT: 0, glow: 0, runDust: 0, finFx: false, scrolls: 1 + S.up.scroll, specT: 0, specN: 0, deadT: 0, respT: 0
    };
  }
  GM.newPlayer = newPlayer;

  const ATK = [
    { anim: 'attack', fps: 15, hit: [2, 3], reach: 58, depth: 20, dmg: 12, kb: 70, lunge: 70, hs: 0.045, shake: 1.5, ox: 20, slash: { a0: -85, a1: 45, rx: 42, ry: 30, th: 9, tail: 0.06, tilt: -10 } },
    { anim: 'attack_2', fps: 15, hit: [2, 3], reach: 64, depth: 20, dmg: 14, kb: 90, lunge: 80, hs: 0.05, shake: 2, ox: 20, slash: { a0: 70, a1: -75, rx: 46, ry: 30, th: 10, tail: 0.06, tilt: 10 } },
    { anim: 'attack', fps: 11, hit: [3, 4], reach: 104, depth: 30, dmg: 30, kb: 230, lunge: 110, hs: 0.11, shake: 6, launch: true, fin: true, ox: 24, slash: { a0: -115, a1: 65, rx: 82, ry: 54, th: 17, tail: 0.1, sweep: 0.14, life: 0.34, tilt: -6 } }
  ];
  const ATK_AIR = { anim: 'attack_2', fps: 15, hit: [1, 4], reach: 72, depth: 28, dmg: 13, kb: 100, hs: 0.05, shake: 2, spin: true, ox: 0, slash: { a0: -200, a1: 160, rx: 50, ry: 28, th: 8, tail: 0.1, sweep: 0.16, life: 0.26 } };
  const ATK_DASH = { anim: 'attack', fps: 18, hit: [2, 4], reach: 70, depth: 22, dmg: 17, kb: 170, lunge: 250, hs: 0.06, shake: 3, launch: false, dashatk: true, ox: 26, slash: { a0: -40, a1: 25, rx: 60, ry: 18, th: 9, tail: 0.08, sweep: 0.1, life: 0.28, tilt: 0 } };

  function updatePlayer(dt, inp) {
    const p = S.p;
    p.t += dt; p.flash = Math.max(0, p.flash - dt); p.inv = Math.max(0, p.inv - dt); p.sq = Math.max(0, (p.sq || 0) - dt * 7);
    p.dashCd = Math.max(0, p.dashCd - dt); p.buf = Math.max(0, p.buf - dt); p.jbuf = Math.max(0, p.jbuf - dt);
    p.nextT = Math.max(0, p.nextT - dt); p.glow = Math.max(0, p.glow - dt * 2);
    if (inp.atk) p.buf = 0.3;
    if (inp.jump) p.jbuf = 0.14;
    if (S.rage && p.state !== 'dead') {
      S.gauge -= RAGE_DRAIN * dt;
      if (S.gauge <= 0) { S.gauge = 0; GM.endRage(); }
    }
    const sp = SPEED * (S.rage ? 1.22 : 1) * (1 + 0.08 * S.up.speed);
    const air = p.z > 1;

    switch (p.state) {
      case 'free': {
        const acc = air ? 600 : 1500;
        p.vx = approach(p.vx, inp.mx * sp, acc * dt);
        p.vy = approach(p.vy, inp.my * sp * 0.62, acc * dt);
        if (inp.mx !== 0) p.dir = inp.mx > 0 ? 1 : -1;
        if (p.jbuf > 0 && p.z <= 0) { p.vz = JUMP_V; p.jbuf = 0; Snd.jump(); FX.dust(p.x, p.y, 4, 0); }
        if (inp.awaken && S.gauge >= 100 && !S.rage) { GM.startRage(); break; }
        if (inp.special) { if (startSpecial()) break; }
        if (inp.dash && p.dashCd <= 0) { startDash(inp); break; }
        if (p.buf > 0) { if (inp.face) p.dir = inp.face; startAttack(); break; }
        let an = 'idle';
        if (air) an = p.vz > 0 ? 'jump' : 'fall';
        else if (Math.abs(p.vx) + Math.abs(p.vy) > 10) an = 'run';
        GM.setAnim(p, an, an === 'run' && S.rage ? 18 : 0);
        if (an === 'run') { p.runDust -= dt; if (p.runDust <= 0) { FX.dust(p.x - p.dir * 8, p.y, 1, -p.vx); p.runDust = 0.13; } }
        break;
      }
      case 'attack': {
        const a = p.atk, mul = (S.rage ? 1.35 : 1) * 1.12, fps = a.fps * mul;
        p.fps = fps;
        const n = GM.frameCount('hero', a.anim), f = Math.floor(p.t * fps);
        if (f < a.hit[0] && inp.mx !== 0) p.dir = inp.mx > 0 ? 1 : -1;
        if (!a.spin) {
          if (f <= a.hit[1]) p.vx = p.dir * a.lunge * (1 - Math.min(1, p.t * fps / (a.hit[1] + 1)) * (a.dashatk ? 0.3 : 0.6));
          else p.vx = approach(p.vx, 0, 900 * dt);
          p.vy = approach(p.vy, inp.my * 40, 800 * dt);
        } else p.vx = approach(p.vx, inp.mx * sp * 0.6, 500 * dt);
        if (!p.fxDone && f >= a.hit[0]) { p.fxDone = true; swingFx(a); }
        if (f >= a.hit[0] && f <= a.hit[1]) doPlayerHits(a);
        if (f >= a.hit[0] + 1 && inp.dash && p.dashCd <= 0) { startDash(inp); break; }
        if (inp.awaken && S.gauge >= 100 && !S.rage && f >= a.hit[0]) { GM.startRage(); break; }
        if (inp.special && f >= a.hit[0] && startSpecial()) break;
        if (f >= a.hit[1] && p.buf > 0 && !a.spin && !a.dashatk && p.comboIdx < 2) { p.next = p.comboIdx + 1; p.nextT = 1; if (inp.face) p.dir = inp.face; startAttack(); break; }
        if (f >= n) {
          p.state = 'free'; p.t = 0; p.anim = 'idle'; p.fps = 0;
          if (!a.spin && !a.dashatk && p.comboIdx < 2) { p.next = p.comboIdx + 1; p.nextT = 0.35; } else p.nextT = 0;
        }
        break;
      }
      case 'dash': {
        p.dashT -= dt; p.ghostT -= dt;
        if (p.ghostT <= 0) { pushGhost(S.rage ? 'r' : 'c'); p.ghostT = 0.028; }
        if (Math.random() < 0.6) FX.dust(p.x, p.y, 1, -p.vx);
        if (inp.atk && p.dashT < 0.17) { p.buf = 0; startDashAttack(); break; }
        if (p.dashT <= 0) { p.state = 'free'; p.vx *= 0.3; p.vy *= 0.3; p.t = 0; }
        break;
      }
      case 'special': {
        p.specT += dt; p.vx = approach(p.vx, 0, 600 * dt); p.vy = approach(p.vy, 0, 600 * dt);
        const T = p.specT;
        // 두 바퀴 베기: attack → attack_2
        if (T < 0.3) { GM.setAnim(p, 'attack', 20); } else if (T < 0.62) { if (p.anim !== 'attack_2') GM.setAnim(p, 'attack_2', 20, true); }
        for (const tm of [0.1, 0.28, 0.46]) if (p.specN < (tm === 0.1 ? 1 : tm === 0.28 ? 2 : 3) && T >= tm) { p.specN++; specialPulse(p.specN === 3); }
        if (T > 0.66) { p.state = 'free'; p.t = 0; p.inv = Math.max(p.inv, 0.25); }
        break;
      }
      case 'hurt': {
        p.hurtT -= dt; p.vx = approach(p.vx, 0, 500 * dt); p.vy = approach(p.vy, 0, 500 * dt);
        if (p.hurtT <= 0) { p.state = 'free'; p.t = 0; }
        break;
      }
      case 'cast': { p.castT -= dt; p.vx = 0; p.vy = 0; if (p.castT <= 0) { p.state = 'free'; p.t = 0; } break; }
      case 'respawn': {
        p.respT += dt; p.vx = 0; p.vy = 0;
        GM.setAnim(p, 'fall', 0);
        if (p.z <= 0 && p.vz === 0) { p.state = 'free'; p.t = 0; Snd.ready(); FX.ring(p.x, p.y, 4, 2, 120, 0.4, '#6af0ff', 2); FX.dust(p.x, p.y, 8, 0); }
        break;
      }
      case 'win': { p.vx = approach(p.vx, 0, 600 * dt); p.vy = approach(p.vy, 0, 600 * dt); GM.setAnim(p, 'idle', 0); break; }
      case 'dead': {
        p.vx = approach(p.vx, 0, 300 * dt); p.vy = 0; p.deadT += dt;
        break;
      }
    }

    const camMin = S.camX + 10, camMax = S.camX + W - 10;
    p.x = clamp(p.x + p.vx * dt, Math.max(14, camMin), Math.min(S.world - 14, camMax));
    p.y = clamp(p.y + p.vy * dt, LANE_MIN, LANE_MAX);
    if (p.z > 0 || p.vz > 0) {
      p.vz -= GRAV * dt * (p.state === 'attack' && p.z > 1 ? 0.45 : 1);
      p.z += p.vz * dt;
      if (p.z <= 0) { if (p.vz < -140) { FX.dust(p.x, p.y, 6, 0); GM.addTrauma(0.05); Snd.land(); p.sq = 0.9; } p.z = 0; p.vz = 0; }
    }
    if (S.rage && p.state !== 'dead') {
      FX.flame(p.x, p.y - p.z - 2, 9); FX.flame(p.x, p.y - p.z - 2, 9);
      if (Math.random() < 0.5) FX.flame(p.x, p.y - p.z - 30 - Math.random() * 14, 7);
    }
  }

  function startAttack() {
    const p = S.p, air = p.z > 2;
    let idx = 0, a;
    if (air) { a = ATK_AIR; p.vz = Math.max(p.vz, 70); }
    else { idx = p.nextT > 0 ? p.next : 0; a = ATK[idx]; }
    p.comboIdx = idx; p.atk = a; p.state = 'attack';
    GM.setAnim(p, a.anim, 0, true);
    p.swingSet = new Set(); p.fxDone = false; p.finFx = false; p.buf = 0;
    Snd.slash(a.fin ? 2 : idx);
  }
  function startDashAttack() {
    const p = S.p, a = ATK_DASH;
    p.atk = a; p.comboIdx = 2; p.state = 'attack';
    GM.setAnim(p, a.anim, 0, true);
    p.swingSet = new Set(); p.fxDone = false; p.finFx = false; p.dashCd = 0.3; p.inv = Math.max(p.inv, 0.2);
    Snd.slash(1);
  }
  function swingFx(a) {
    const p = S.p, s = a.slash, cx = p.x + p.dir * a.ox, cy = p.y - p.z - 28, rage = S.rage;
    FX.slash({
      x: cx, y: cy, dir: p.dir, a0: s.a0, a1: s.a1, rx: s.rx * 1.2, ry: s.ry * 1.2, th: s.th * 1.25, tail: s.tail, sweep: s.sweep, life: s.life, tilt: s.tilt,
      cols: rage ? ['#fff6c0', '#ffb340', '#ff4a1a'] : ['#ffffff', '#bfe9ff', '#5fb3ff'], glow: rage ? '#ff7a1a' : '#6ab8ff'
    });
    if (a.fin) {
      const gx = p.x + p.dir * 58, gy = p.y;
      FX.ring(gx, gy, 6, 2, 260, 0.45, rage ? '#ffb340' : '#bfe9ff', 3); FX.ring(gx, gy, 2, 1, 170, 0.35, '#ffffff', 2);
      FX.dust(gx, gy, 14, p.dir * 80); GM.crack(gx, gy, 18, p.dir); GM.addTrauma(0.35);
    }
    if (a.spin) FX.ring(p.x, p.y - p.z - 4, 10, 4, 140, 0.25, rage ? '#ffb340' : '#bfe9ff', 2);
    if (rage) S.projs.push({ kind: 'wave', x: p.x + p.dir * 44, y: p.y, z: p.z, vx: p.dir * (a.fin ? 340 : 290), dir: p.dir, life: a.fin ? 0.75 : 0.55, max: a.fin ? 0.75 : 0.55, dmg: (a.fin ? 22 : 12) * (1 + 0.12 * S.up.dmg), depth: a.fin ? 34 : 24, h: a.fin ? 62 : 38, set: new Set(), fin: a.fin });
    p.vz = Math.max(p.vz, 0);
  }
  function doPlayerHits(a) {
    const p = S.p, mul = (S.rage ? 1.6 : 1) * (1 + 0.12 * S.up.dmg);
    for (const e of S.enemies) {
      if (e.state === 'dead' || p.swingSet.has(e) || e.untargetable) continue;
      const dx = (e.x - p.x) * p.dir, reach = a.reach * 1.1 + e.hw;
      if (a.spin) { if (Math.abs(e.x - p.x) > reach) continue; }
      else if (dx < -14 || dx > reach) continue;
      if (Math.abs(e.y - p.y) > a.depth) continue;
      if (Math.abs(e.z - p.z) > 48) continue;
      p.swingSet.add(e);
      const dir = a.spin ? sign(e.x - p.x) : p.dir;
      if (a.fin && !p.finFx) { p.finFx = true; GM.whiteFlash(0.3); GM.punch(0.7); }
      const crit = Math.random() < 0.16 + (a.fin ? 0.3 : 0);
      GM.hurtEnemy(e, a.dmg * mul * (crit ? 1.8 : 1), dir, a.kb, { launch: a.launch || crit, hs: a.hs, shake: a.shake, fin: a.fin, air: p.z > 6 || a.spin, dashatk: a.dashatk, crit });
    }
    for (const pr of S.props) {
      if (pr.dead || p.swingSet.has(pr)) continue;
      const dx = (pr.x - p.x) * p.dir, reach = a.reach + pr.hw;
      if (a.spin ? Math.abs(pr.x - p.x) > reach : (dx < -14 || dx > reach)) continue;
      if (Math.abs(pr.y - p.y) > a.depth + 6 || p.z > 30) continue;
      p.swingSet.add(pr); hitProp(pr, a.spin ? sign(pr.x - p.x) : p.dir, a.fin ? 2 : 1);
    }
    // 날아오는 표창을 쳐서 막아요
    for (const pr of S.projs) {
      if (!pr.hostile || pr.kind !== 'kunai') continue;
      const dx = (pr.x - p.x) * p.dir;
      if (dx > -10 && dx < a.reach && Math.abs(pr.y - p.y) < a.depth + 8) { pr.life = 0; FX.spark(pr.x, pr.y - pr.z, p.dir, 6, 1, FX.ICE); FX.label(pr.x, pr.y - pr.z - 8, '쳐냄', '#bfe9ff', 1); GM.addScore(50); Snd.block(); }
    }
  }

  function startDash(inp) {
    const p = S.p;
    p.state = 'dash'; p.dashT = 0.2; p.inv = Math.max(p.inv, 0.26); p.dashCd = (S.rage ? 0.3 : 0.42) * (1 - 0.15 * S.up.speed);
    let dx = inp.mx, dy = inp.my;
    if (dx === 0 && dy === 0) dx = p.dir;
    const l = Math.hypot(dx, dy);
    p.vx = dx / l * DASH_SPD; p.vy = dy / l * DASH_SPD * 0.6;
    if (dx !== 0) p.dir = dx > 0 ? 1 : -1;
    GM.setAnim(p, 'run', 26, true);
    p.ghostT = 0; p.buf = 0; p.nextT = 0;
    Snd.dash(); FX.dust(p.x, p.y, 5, -p.vx);
  }
  function pushGhost(v) { const p = S.p; S.ghosts.push({ x: p.x, y: p.y, z: p.z, dir: p.dir, anim: p.anim, f: GM.frameFor('hero', p), v, life: 0.3, max: 0.3 }); }

  // 필살기: 두루마리가 있으면 소모, 없으면 체력을 조금 써요
  function startSpecial() {
    const p = S.p;
    if (p.scrolls > 0) p.scrolls--;
    else {
      if (p.hp <= 14) { Snd.tell(); FX.label(p.x, p.y - 56, '두루마리 없음', '#ff8a8a', 1); return false; }
      p.hp -= 12; S.redFlash = 0.4; Snd.hurt(); FX.num(p.x, p.y - 50, 12, 1, '#ff6a6a');
    }
    p.state = 'special'; p.specT = 0; p.specN = 0; p.inv = Math.max(p.inv, 0.9); p.vx = 0; p.vy = 0; p.buf = 0;
    GM.setAnim(p, 'attack', 20, true);
    Snd.special(); GM.hitstop(0.05); GM.addTrauma(0.3);
    FX.ring(p.x, p.y, 6, 2, 220, 0.45, '#ffe27a', 3);
    return true;
  }
  function specialPulse(last) {
    const p = S.p, cy = p.y - p.z - 28, rage = S.rage;
    FX.slash({ x: p.x, y: cy, dir: 1, a0: -200, a1: 160, rx: last ? 70 : 54, ry: last ? 34 : 26, th: last ? 14 : 10, tail: 0.1, sweep: 0.12, life: 0.3, tilt: last ? 0 : 8, cols: rage ? ['#fff6c0', '#ffb340', '#ff4a1a'] : ['#ffffff', '#ffe9a0', '#ffb340'], glow: '#ffb340' });
    FX.slash({ x: p.x, y: cy + 4, dir: -1, a0: -200, a1: 160, rx: last ? 62 : 46, ry: last ? 28 : 22, th: 8, tail: 0.1, sweep: 0.12, life: 0.3, tilt: -8, cols: ['#ffffff', '#bfe9ff', '#5fb3ff'], glow: '#6ab8ff' });
    FX.ring(p.x, p.y, 6, 2, last ? 300 : 200, 0.4, last ? '#ffe27a' : '#ffffff', 3);
    GM.addTrauma(last ? 0.6 : 0.3); Snd.slash(2); if (last) { GM.hitstop(0.08); GM.whiteFlash(0.3); GM.punch(0.6); }
    const mul = (S.rage ? 1.5 : 1) * (1 + 0.12 * S.up.dmg);
    for (const e of S.enemies) {
      if (e.state === 'dead') continue;
      if (Math.abs(e.x - p.x) > 82 + e.hw || Math.abs(e.y - p.y) > 46) continue;
      GM.hurtEnemy(e, (last ? 24 : 15) * mul, sign(e.x - p.x || 1), last ? 300 : 160, { launch: last, hs: 0.03, shake: 1, fin: true, special: true, air: true });
    }
    for (const pr of S.props) if (!pr.dead && Math.abs(pr.x - p.x) < 90 && Math.abs(pr.y - p.y) < 50) hitProp(pr, sign(pr.x - p.x || 1), 2);
    for (const pr of S.projs) if (pr.hostile && Math.abs(pr.x - p.x) < 96 && Math.abs(pr.y - p.y) < 50 && pr.kind !== 'shock') { pr.life = 0; FX.puff(pr.x, pr.y - pr.z, 12, '#ffd060', 0.2); }
  }

  // 연속 처치: 짧은 시간 안에 계속 쓰러뜨리면 단계별로 화려한 연출이 터져요
  const STREAKS = [[8, '학살', '칼날이 멈추지 않는다', '#ffd060'], [16, '대학살', '쓰러진 자들이 쌓여 간다', '#ffa03a'], [30, '광란', '피가 끓어오른다', '#ff7a3a'], [50, '피의 폭풍', '아무도 막을 수 없다', '#ff4a4a'], [80, '천 개의 칼날', '전장이 침묵한다', '#ff3a6a'], [120, '전설', '이름이 남을 것이다', '#d88aff']];
  GM.registerKill = function () {
    S.streak++; S.streakT = 3.4; if (S.streak > S.streakMax) S.streakMax = S.streak;
    for (const m of STREAKS) if (S.streak === m[0] && !S.demo) {
      GM.banner(m[1], m[2], m[3]); GM.slowmo(0.4, 0.4); GM.addTrauma(0.6); GM.whiteFlash(0.3); GM.punch(0.8);
      S.gauge = Math.min(100, S.gauge + 15); Snd.milestone();
      const p = S.p; FX.ring(p.x, p.y, 8, 3, 460, 0.7, m[3], 4); FX.ring(p.x, p.y, 4, 1.5, 300, 0.55, '#ffffff', 3); FX.puff(p.x, p.y - 24, 70, m[3], 0.5);
    }
  };

  GM.startRage = function () {
    const p = S.p;
    S.rage = true; Snd.setRage(true); Snd.rage();
    p.state = 'cast'; p.castT = 0.5; p.inv = 1.4; p.vx = 0; p.vy = 0;
    GM.setAnim(p, 'attack_2', 0, true);
    GM.hitstop(0.2); GM.slowmo(0.35, 0.55); GM.addTrauma(1); GM.punch(1); GM.invertFrame(0.09); GM.whiteFlash(1);
    const cx = p.x, cy = p.y - p.z - 24;
    FX.ring(cx, p.y, 8, 3, 420, 0.7, '#ffe27a', 4); FX.ring(cx, p.y, 4, 1.5, 300, 0.55, '#ff7a1a', 3); FX.ring(cx, cy, 6, 6, 360, 0.5, '#ffffff', 3);
    FX.puff(cx, cy, 60, '#ff8a1c', 0.5); FX.star(cx, cy, 30, '#fff6c0', 0.3);
    FX.spark(cx, cy, 1, 22, 1.6, FX.FIRE); FX.spark(cx, cy, -1, 22, 1.6, FX.FIRE); FX.dust(cx, p.y, 18, 0);
    GM.crack(cx - 4, p.y, 22, -1); GM.crack(cx + 4, p.y, 22, 1);
    for (const e of S.enemies) {
      if (e.state === 'dead') continue;
      const d = e.x - cx;
      if (Math.abs(d) > 230) continue;
      GM.hurtEnemy(e, 26, sign(d || 1), 330, { launch: true, hs: 0, shake: 0, fin: true, src: 'rage', noCombo: true, air: true });
    }
    GM.banner('각성', '분노가 검을 달군다', '#ffb340');
  };
  GM.endRage = function () {
    S.rage = false; Snd.setRage(false); Snd.rageEnd();
    FX.puff(S.p.x, S.p.y - 24, 40, '#ff6a1a', 0.3);
  };

  GM.playerHurt = function (dmg, dir, kb, src) {
    const p = S.p;
    if (S.demo || p.state === 'dead' || p.state === 'respawn' || p.inv > 0) return;
    dmg = Math.max(1, Math.round(dmg * GM.DIFF[S.diff].dmg * (1 - 0.08 * S.up.armor)));
    if (S.rage) dmg = Math.ceil(dmg * 0.6);
    p.hp = Math.max(0, p.hp - dmg);
    S.combo = 0; S.noDamage = false; S.hitsTaken++;
    p.flash = 0.12; p.inv = 1.0;
    GM.addTrauma(0.5); S.redFlash = 0.55; GM.hitstop(0.075);
    const hy = p.y - p.z - 26;
    FX.spark(p.x, hy, dir, 12, 1.1, ['#ffffff', '#ff8a8a', '#ff3a3a']); FX.star(p.x, hy, 12, '#ff6a6a', 0.18);
    FX.num(p.x, hy - 16, dmg, 2, '#ff6a6a'); FX.blood(p.x, hy, dir, 8, p.y, FX.BLOOD);
    Snd.hurt();
    if (p.hp <= 0) { playerDie(dir); return; }
    if (!S.rage || dmg >= 22) {
      p.state = 'hurt'; p.hurtT = 0.32; p.vx = dir * kb; p.atk = null; p.nextT = 0; p.buf = 0;
      GM.setAnim(p, p.hurtAlt ? 'hit_2' : 'hit', 0, true); p.hurtAlt ^= 1;
    } else p.vx += dir * kb * 0.25;
  };
  function playerDie(dir) {
    const p = S.p;
    p.state = 'dead'; p.vx = dir * 120; p.atk = null; p.inv = 99; p.deadT = 0;
    GM.setAnim(p, 'death', 0, true);
    if (S.rage) GM.endRage();
    GM.slowmo(0.28, 1.4); GM.invertFrame(0.1); GM.whiteFlash(0.8); GM.addTrauma(0.8);
    Snd.over();
    FX.ring(p.x, p.y, 6, 2, 200, 0.6, '#ff3a3a', 3);
    S.combo = 0;
  }
  GM.respawnPlayer = function () {
    const p = S.p;
    p.maxHp = 100 + 20 * S.up.hp; p.hp = p.maxHp; p.state = 'respawn'; p.x = clamp(S.camX + 70, 20, S.world - 20); p.y = LANE_MID; p.z = 140; p.vz = 0; p.vx = 0; p.vy = 0; p.inv = 2.6; p.respT = 0;
    p.scrolls = Math.max(1 + S.up.scroll, p.scrolls); p.atk = null; p.nextT = 0; p.buf = 0; p.dir = 1;
    GM.setAnim(p, 'fall', 0, true);
    S.gauge = 0; S.rage = false; Snd.setRage(false);
    S.noDamage = false;
    // 가까운 적은 밀어내요
    for (const e of S.enemies) if (e.state !== 'dead' && Math.abs(e.x - p.x) < 70) { e.vx += sign(e.x - p.x || 1) * 200; }
  };

  // ═══════ 부술 물건 · 아이템 ═══════
  const sprites = {};
  function bake(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn(x); return c; }
  function discx(x, cx, cy, r) { for (let yy = -r; yy <= r; yy++) { const w = Math.floor(Math.sqrt(r * r - yy * yy + 0.25)); x.fillRect(cx - w, cy + yy, w * 2 + 1, 1); } }
  GM.bakeSprites = function () {
    sprites.barrel = bake(18, 22, x => {
      x.fillStyle = '#4a2a14'; x.fillRect(2, 2, 14, 19); x.fillRect(1, 5, 16, 12);
      x.fillStyle = '#7a4a24'; x.fillRect(3, 2, 12, 19); x.fillRect(2, 5, 14, 12);
      x.fillStyle = '#9a6a3a'; x.fillRect(5, 3, 2, 17); x.fillRect(9, 3, 1, 17);
      x.fillStyle = '#3a3a48'; x.fillRect(1, 5, 16, 2); x.fillRect(1, 15, 16, 2); x.fillStyle = '#6a6a7a'; x.fillRect(2, 5, 14, 1); x.fillRect(2, 15, 14, 1);
      x.fillStyle = '#b4824a'; x.fillRect(4, 1, 10, 2); x.fillStyle = '#2a1608'; x.fillRect(3, 20, 12, 2);
    });
    sprites.crate = bake(20, 19, x => {
      x.fillStyle = '#4a2a10'; x.fillRect(0, 1, 20, 18);
      x.fillStyle = '#a8742e'; x.fillRect(1, 2, 18, 16);
      x.fillStyle = '#c8943e'; x.fillRect(1, 2, 18, 2);
      x.fillStyle = '#6a4418'; x.fillRect(1, 8, 18, 1); x.fillRect(1, 13, 18, 1); x.fillRect(9, 2, 2, 16);
      x.fillStyle = '#5a3812'; for (let i = 0; i < 14; i++) { x.fillRect(3 + i, 3 + i, 1, 1); x.fillRect(16 - i, 3 + i, 1, 1); }
    });
    sprites.jar = bake(16, 20, x => {
      x.fillStyle = '#3a1c10'; discx(x, 8, 12, 7); x.fillRect(4, 2, 8, 5);
      x.fillStyle = '#b8683c'; discx(x, 8, 12, 6); x.fillRect(5, 3, 6, 5);
      x.fillStyle = '#d8884c'; x.fillRect(4, 9, 2, 6);
      x.fillStyle = '#c83030'; x.fillRect(2, 8, 12, 2);
      x.fillStyle = '#5a3a1a'; x.fillRect(3, 1, 10, 3); x.fillStyle = '#8a5a2a'; x.fillRect(4, 1, 8, 1);
    });
    sprites.lantern = bake(16, 27, x => {
      x.fillStyle = '#4a4a5e'; x.fillRect(2, 22, 12, 5); x.fillRect(6, 9, 4, 13); x.fillRect(1, 5, 14, 5);
      x.fillStyle = '#ffb347'; x.fillRect(4, 6, 8, 3); x.fillStyle = '#fff1b0'; x.fillRect(6, 7, 4, 1);
      x.fillStyle = '#6a6a82'; x.fillRect(2, 22, 12, 1); x.fillRect(1, 5, 14, 1);
      for (let r = 0; r < 5; r++) { x.fillStyle = '#4a4a5e'; x.fillRect(3 + r, 4 - r, 10 - r * 2, 1); }
      x.fillStyle = '#6a6a82'; x.fillRect(6, 0, 4, 1);
    });
    sprites.apple = bake(11, 11, x => {
      x.fillStyle = '#10051a'; discx(x, 5, 6, 5);
      x.fillStyle = '#e8283a'; discx(x, 5, 6, 4); x.fillStyle = '#ff9aa8'; x.fillRect(3, 4, 2, 2);
      x.fillStyle = '#5a3a1a'; x.fillRect(5, 0, 1, 3); x.fillStyle = '#3ac04a'; x.fillRect(6, 1, 3, 1);
    });
    sprites.meat = bake(16, 13, x => {
      x.fillStyle = '#10051a'; discx(x, 6, 7, 6); x.fillRect(10, 2, 6, 4);
      x.fillStyle = '#b84a1c'; discx(x, 6, 7, 5); x.fillStyle = '#e8803a'; discx(x, 5, 6, 3); x.fillStyle = '#ffc07a'; x.fillRect(3, 4, 2, 1);
      x.fillStyle = '#f4f0e0'; x.fillRect(10, 3, 4, 2); x.fillRect(13, 2, 2, 1); x.fillRect(13, 5, 2, 1);
    });
    sprites.scroll = bake(16, 12, x => {
      x.fillStyle = '#10051a'; x.fillRect(0, 1, 16, 10);
      x.fillStyle = '#f0e0b0'; x.fillRect(2, 2, 12, 8); x.fillStyle = '#c8a860'; x.fillRect(0, 2, 3, 8); x.fillRect(13, 2, 3, 8);
      x.fillStyle = '#8a5a20'; x.fillRect(0, 1, 2, 10); x.fillRect(14, 1, 2, 10);
      x.fillStyle = '#c83030'; x.fillRect(6, 2, 4, 8); x.fillStyle = '#ffd24a'; x.fillRect(7, 5, 2, 2);
    });
    sprites.orb = bake(14, 14, x => {
      x.fillStyle = '#10051a'; discx(x, 7, 7, 6);
      const g = x.createRadialGradient(5, 5, 0, 7, 7, 6); g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, '#7ad8ff'); g.addColorStop(1, '#2a6ad0');
      x.fillStyle = g; discx(x, 7, 7, 5);
      x.fillStyle = 'rgba(255,255,255,0.8)'; x.fillRect(4, 4, 2, 2);
    });
    sprites.elixir = bake(14, 18, x => {
      x.fillStyle = '#10051a'; x.fillRect(5, 0, 4, 4); discx(x, 7, 11, 6);
      x.fillStyle = '#5a3a1a'; x.fillRect(5, 1, 4, 2);
      const g = x.createLinearGradient(0, 5, 0, 17); g.addColorStop(0, '#ff9ac0'); g.addColorStop(1, '#c02a5a');
      x.fillStyle = g; discx(x, 7, 11, 5); x.fillRect(6, 4, 2, 3);
      x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(4, 9, 2, 4);
      x.fillStyle = '#ffd24a'; x.fillRect(5, 3, 4, 1);
    });
  };

  const DROP_ORDER = ['apple', 'meat', 'scroll', 'orb', 'elixir'];
  function rollItem() {
    const p = S.p; let tot = 0; const ws = [];
    for (const k of DROP_ORDER) {
      let w = GM.ITEMS[k].w;
      if ((k === 'apple' || k === 'meat' || k === 'elixir') && p.hp < p.maxHp * 0.4) w *= 2.4;
      if ((k === 'apple' || k === 'meat' || k === 'elixir') && p.hp > p.maxHp * 0.85) w *= 0.3;
      if (k === 'scroll' && p.scrolls < 1) w *= 2.2;
      if (k === 'scroll' && p.scrolls >= 3 + S.up.scroll) w *= 0.2;
      if (k === 'orb' && S.gauge > 70) w *= 0.4;
      ws.push(w); tot += w;
    }
    let r = Math.random() * tot;
    for (let i = 0; i < ws.length; i++) { r -= ws[i]; if (r <= 0) return DROP_ORDER[i]; }
    return 'apple';
  }
  GM.dropItem = function (x, y, type, vx) {
    type = type || rollItem();
    S.items.push({ type, x, y: clamp(y, LANE_MIN, LANE_MAX), z: 24, vz: 150, vx: vx === undefined ? rand(-30, 30) : vx, t: 0, landed: false });
  };
  function updateItems(dt) {
    const p = S.p;
    for (let i = S.items.length - 1; i >= 0; i--) {
      const k = S.items[i];
      k.t += dt;
      if (!k.landed) {
        k.vz -= GRAV * dt; k.z += k.vz * dt; k.x += k.vx * dt;
        if (k.z <= 0) { k.z = 0; if (k.vz < -80) k.vz = -k.vz * 0.4; else { k.landed = true; k.vz = 0; } }
      }
      if (k.t > 0.35 && p.state !== 'dead' && p.state !== 'respawn' && Math.abs(p.x - k.x) < 15 && Math.abs(p.y - k.y) < 13 && p.z < 18) {
        const d = GM.ITEMS[k.type];
        if (d.heal) { const before = p.hp; p.hp = Math.min(p.maxHp, p.hp + d.heal); FX.puff(p.x, p.y - 24, 34, '#6aff9a', 0.4); FX.heal(p.x, p.y - 54, Math.round(p.hp - before)); Snd.pick(); }
        else if (d.scroll) { p.scrolls = Math.min(3 + S.up.scroll, p.scrolls + 1); FX.puff(p.x, p.y - 24, 34, '#ffd060', 0.4); FX.label(p.x, p.y - 56, '두루마리 +1', '#ffe27a', 1); Snd.pick(); }
        else if (d.gauge) { S.gauge = Math.min(100, S.gauge + d.gauge); p.glow = 1; FX.puff(p.x, p.y - 24, 34, '#6ad0ff', 0.4); FX.label(p.x, p.y - 56, '각성 +' + d.gauge, '#9ae0ff', 1); Snd.pick(); }
        FX.star(p.x, p.y - 24, 12, '#ffffff', 0.2);
        S.items.splice(i, 1);
      } else if (k.t > 16) S.items.splice(i, 1);
    }
  }
  function hitProp(pr, dir, power) {
    pr.hp -= power; pr.shk = 0.12;
    FX.spark(pr.x, pr.y - 12, dir, 5, 0.6, ['#ffd9a0', '#c8943e', '#ffffff']);
    Snd.smash();
    if (pr.hp <= 0) {
      pr.dead = true;
      const cols = pr.kind === 'jar' ? ['#b8683c', '#d8884c', '#5a3a1a'] : pr.kind === 'lantern' ? ['#6a6a82', '#4a4a5e', '#ffb347'] : ['#7a4a24', '#9a6a3a', '#3a3a48'];
      FX.blood(pr.x, pr.y - 10, dir, 16, pr.y, cols); FX.dust(pr.x, pr.y, 6, dir * 40);
      GM.addTrauma(0.12); GM.splat(pr.x, pr.y, 4, cols, 8);
      if (pr.item !== null) GM.dropItem(pr.x, pr.y, pr.item === undefined ? undefined : pr.item, dir * 30);
      GM.addScore(50);
    }
  }
  GM.hitProp = hitProp;

  // ═══════ 투사체 ═══════
  GM.spawnProj = function (o) { S.projs.push(o); return o; };
  function explode(pr) {
    Snd.explode(); GM.addTrauma(0.3);
    FX.ring(pr.x, pr.y, 4, 2, 140, 0.4, '#ffb340', 3); FX.puff(pr.x, pr.y - 10, 40, '#ff7a1a', 0.35); FX.star(pr.x, pr.y - 10, 18, '#fff6c0', 0.2);
    FX.spark(pr.x, pr.y - 8, 1, 10, 1.1, FX.FIRE); FX.spark(pr.x, pr.y - 8, -1, 10, 1.1, FX.FIRE); FX.dust(pr.x, pr.y, 8, 0);
    GM.crack(pr.x, pr.y, 8, 1); GM.crack(pr.x, pr.y, 8, -1);
    const p = S.p;
    if (Math.abs(p.x - pr.x) < 28 && Math.abs(p.y - pr.y) < 18 && p.z < 30) GM.playerHurt(pr.dmg, sign(p.x - pr.x || 1), 200, null);
    S.fires.push({ x: pr.x, y: pr.y, w: 40, t: 3.2, tick: 0.3, seed: Math.random() * 9 });
  }
  function updateProjs(dt) {
    const p = S.p;
    for (let i = S.projs.length - 1; i >= 0; i--) {
      const pr = S.projs[i];
      pr.life -= dt; pr.t = (pr.t || 0) + dt;
      if (pr.kind === 'firepot') {
        const u = Math.min(1, pr.t / pr.T);
        pr.x = pr.sx + (pr.tx - pr.sx) * u; pr.y = pr.sy + (pr.ty - pr.sy) * u; pr.z = 30 + 70 * 4 * u * (1 - u);
        if (Math.random() < 0.7) FX.flame(pr.x, pr.y - pr.z, 2);
        if (u >= 1) { explode(pr); S.projs.splice(i, 1); }
        continue;
      }
      if (pr.kind === 'firecol') {
        if (pr.t > pr.delay && !pr.fired) {
          pr.fired = true; Snd.explode(); GM.addTrauma(0.15);
          FX.ring(pr.x, pr.y, 4, 2, 90, 0.3, '#ffb340', 2); FX.puff(pr.x, pr.y - 14, 40, '#ff7a1a', 0.4);
          if (Math.abs(p.x - pr.x) < 16 && Math.abs(p.y - pr.y) < 14 && p.z < 40) GM.playerHurt(pr.dmg, sign(p.x - pr.x || 1), 160, null);
        }
        if (pr.fired && Math.random() < 0.8) FX.flame(pr.x, pr.y, 8);
        if (pr.t > pr.delay + 0.4) S.projs.splice(i, 1);
        continue;
      }
      pr.x += pr.vx * dt;
      if (pr.vy) pr.y = clamp(pr.y + pr.vy * dt, LANE_MIN - 8, LANE_MAX + 8);
      if (pr.life <= 0 || pr.x < S.camX - 60 || pr.x > S.camX + W + 60 || pr.x < -40 || pr.x > S.world + 40) { S.projs.splice(i, 1); continue; }
      if (pr.kind === 'wave') {
        if (Math.random() < 0.8) FX.spark(pr.x - pr.dir * 4, pr.y - pr.z - 26 + rand(-pr.h * 0.4, pr.h * 0.4), -pr.dir, 1, 0.5, FX.FIRE);
        for (const e of S.enemies) {
          if (e.state === 'dead' || pr.set.has(e)) continue;
          if (Math.abs(e.x - pr.x) < e.hw + 12 && Math.abs(e.y - pr.y) < pr.depth && Math.abs(e.z - pr.z) < 50) { pr.set.add(e); GM.hurtEnemy(e, pr.dmg, pr.dir, 160, { launch: pr.fin, hs: 0.03, shake: 1, src: 'wave', fin: true }); }
        }
        for (const q of S.props) if (!q.dead && !pr.set.has(q) && Math.abs(q.x - pr.x) < q.hw + 12 && Math.abs(q.y - pr.y) < pr.depth) { pr.set.add(q); hitProp(q, pr.dir, 2); }
      } else if (pr.kind === 'shock') {
        if (Math.random() < 0.8) { FX.dust(pr.x, pr.y, 1, 0); FX.flame(pr.x, pr.y - 3, 6); }
        if (!pr.hit && Math.abs(p.x - pr.x) < 14 && Math.abs(p.y - pr.y) < pr.depth && p.z < 20) { pr.hit = true; GM.playerHurt(pr.dmg, pr.dir, 180, null); }
      } else if (pr.kind === 'kunai') {
        if (!pr.hit && Math.abs(p.x - pr.x) < 9 && Math.abs(p.y - pr.y) < 10 && Math.abs(p.z + 20 - pr.z) < 26 && p.state !== 'dead') {
          if (p.inv <= 0) { pr.hit = true; GM.playerHurt(pr.dmg, pr.dir, 120, null); pr.life = 0; }
        }
      } else if (pr.kind === 'swave') {
        if (Math.random() < 0.7) FX.spark(pr.x - pr.dir * 4, pr.y - 26 + rand(-12, 12), -pr.dir, 1, 0.5, ['#d8a0ff', '#8a3aff', '#ffffff']);
        if (!pr.hit && Math.abs(p.x - pr.x) < 12 && Math.abs(p.y - pr.y) < 24 && p.z < 40) { if (p.inv <= 0) { pr.hit = true; GM.playerHurt(pr.dmg, pr.dir, 160, null); } }
      }
    }
    // 바닥의 불 — 서 있으면 계속 아파요
    for (let i = S.fires.length - 1; i >= 0; i--) {
      const f = S.fires[i];
      f.t -= dt; f.tick -= dt;
      if (f.t <= 0) { S.fires.splice(i, 1); continue; }
      if (f.tick <= 0 && Math.abs(p.x - f.x) < f.w / 2 && Math.abs(p.y - f.y) < 12 && p.z < 8 && p.state !== 'dead') { f.tick = 0.5; GM.playerHurt(5, sign(p.x - f.x || 1), 60, null); }
      if (Math.random() < 0.4) FX.flame(f.x + rand(-f.w / 2, f.w / 2), f.y, 3);
    }
  }
  // 투사체 그리기
  function drawProj(c, pr) {
    const x = Math.round(pr.x), k = pr.life / (pr.max || 1);
    if (pr.kind === 'wave') {
      const y0 = Math.round(pr.y - pr.z - 26), h = pr.h, dir = pr.dir;
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6; Assets.glowAt(c, '#ff7a1a', x - 26, y0 - h * 0.7, 52, h * 1.4);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = Math.min(1, k * 2.5);
      for (let yy = -h / 2; yy <= h / 2; yy++) {
        const u = Math.abs(yy) / (h / 2), off = Math.round(u * u * 12) * -dir, th = Math.max(1, Math.round(7 * (1 - u * u)));
        c.fillStyle = '#ff4a1a'; c.fillRect(x + off - (dir > 0 ? th : 0), y0 + yy, th, 1);
        c.fillStyle = '#ffb340'; c.fillRect(x + off - (dir > 0 ? Math.round(th * 0.6) : 0), y0 + yy, Math.max(1, Math.round(th * 0.6)), 1);
        c.fillStyle = '#fff6c0'; c.fillRect(x + off - (dir > 0 ? Math.round(th * 0.25) : 0), y0 + yy, Math.max(1, Math.round(th * 0.25)), 1);
      }
      c.globalAlpha = 1;
    } else if (pr.kind === 'swave') {
      const y0 = Math.round(pr.y - 26), h = 34, dir = pr.dir;
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6; Assets.glowAt(c, '#8a3aff', x - 24, y0 - h * 0.7, 48, h * 1.4);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      for (let yy = -h / 2; yy <= h / 2; yy++) {
        const u = Math.abs(yy) / (h / 2), off = Math.round(u * u * 11) * -dir, th = Math.max(1, Math.round(7 * (1 - u * u)));
        c.fillStyle = '#6a1ad0'; c.fillRect(x + off - (dir > 0 ? th : 0), y0 + yy, th, 1);
        c.fillStyle = '#c890ff'; c.fillRect(x + off - (dir > 0 ? Math.round(th * 0.55) : 0), y0 + yy, Math.max(1, Math.round(th * 0.55)), 1);
        c.fillStyle = '#fff'; c.fillRect(x + off - (dir > 0 ? 1 : 0), y0 + yy, 1, 1);
      }
    } else if (pr.kind === 'shock') {
      const y = Math.round(pr.y), grow = Math.min(1, pr.t * 6), a = Math.min(1, k * 2);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5 * a; Assets.glowAt(c, '#ff3a2a', x - 22, y - 22, 44, 30);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = a;
      for (let i = -9; i <= 9; i++) {
        const hh = Math.round((20 * grow) * (1 - Math.abs(i) / 10) * (0.7 + 0.3 * Math.sin(i * 2.3 + S.time * 40)));
        if (hh < 1) continue;
        c.fillStyle = '#ff4a3a'; c.fillRect(x + i, y - hh, 1, hh); c.fillStyle = '#ffd0a0'; c.fillRect(x + i, y - hh, 1, Math.min(2, hh));
      }
      c.globalAlpha = 1;
    } else if (pr.kind === 'kunai') {
      const y = Math.round(pr.y - pr.z), d = pr.dir;
      c.fillStyle = '#10051a'; c.fillRect(x - 5, y - 1, 11, 3);
      c.fillStyle = '#c8d0e0'; c.fillRect(d > 0 ? x : x - 4, y, 5, 1); c.fillStyle = '#ffffff'; c.fillRect(d > 0 ? x + 4 : x - 4, y, 1, 1);
      c.fillStyle = '#5a3a2a'; c.fillRect(d > 0 ? x - 4 : x + 2, y, 3, 1);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5; Assets.glowAt(c, '#9aff9a', x - 7, y - 7, 14, 14); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      // 그림자
      c.fillStyle = 'rgba(8,2,14,0.4)'; c.fillRect(x - 2, Math.round(pr.y), 5, 1);
    } else if (pr.kind === 'firepot') {
      const y = Math.round(pr.y - pr.z);
      // 떨어질 자리 표시
      const u = Math.min(1, pr.t / pr.T);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35 + 0.3 * Math.sin(S.time * 24);
      Assets.glowAt(c, '#ff2a2a', Math.round(pr.tx - 24), Math.round(pr.ty - 7), 48, 14);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      c.fillStyle = '#10051a'; c.fillRect(x - 3, y - 3, 7, 7);
      c.fillStyle = '#8a3a10'; c.fillRect(x - 2, y - 2, 5, 5); c.fillStyle = '#ff8a1c'; c.fillRect(x - 1, y - 1, 3, 3); c.fillStyle = '#ffe27a'; c.fillRect(x, y - 1, 1, 1);
      c.fillStyle = 'rgba(8,2,14,0.4)'; c.fillRect(x - 2, Math.round(pr.y), 5, 1);
    } else if (pr.kind === 'firecol') {
      const y = Math.round(pr.y);
      if (!pr.fired) {
        const k2 = pr.t / pr.delay;
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.3 + 0.4 * k2; Assets.glowAt(c, '#ff2a2a', x - 18, y - 6, 36, 12);
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        if (Math.floor(S.time * 14) % 2) { c.fillStyle = '#ff5a3a'; for (let a = 0; a < 16; a++) { const an = a / 16 * Math.PI * 2; c.fillRect(Math.round(x + Math.cos(an) * 14), Math.round(y + Math.sin(an) * 5), 1, 1); } }
      } else {
        const g = Math.min(1, (pr.t - pr.delay) * 10);
        BG.flame(c, x, y, 14, Math.round(48 * g * (1 - (pr.t - pr.delay) / 0.4 * 0.4)), S.time, pr.x);
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6; Assets.glowAt(c, '#ff7a1a', x - 26, y - 44, 52, 52); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
      }
    }
  }

  // ═══════ 스테이지 ═══════
  // 체크포인트: 구역을 하나 끝낼 때마다 저장돼요. 쓰러지면 여기서 다시 시작해요.
  GM.makeCheckpoint = function () {
    const p = S.p;
    S.cp = { stage: S.stage, encIdx: S.encIdx, camX: Math.round(S.camX), hp: p.hp, scrolls: p.scrolls, time: S.stageTime, kills: S.stageKills, hits: S.hitsTaken };
  };
  GM.restoreCheckpoint = function () {
    const cp = S.cp, deaths = S.deaths;
    GM.loadStage(S.stage, true);
    S.deaths = deaths; if (cp) S.cp = cp;    // 시작 지점으로 덮어써지지 않게 되돌려요
    if (cp && cp.stage === S.stage) {
      for (let k = 0; k < cp.encIdx; k++) S.encs[k].state = 'done';
      S.encIdx = cp.encIdx; S.camX = cp.camX;
      S.stageTime = cp.time; S.stageKills = cp.kills; S.hitsTaken = cp.hits;
      S.props = S.props.filter(q => q.x > cp.camX - 10);
    }
    const p = S.p; p.maxHp = 100 + 20 * S.up.hp;
    S.noDamage = false; S.over = false; S.combo = 0; S.rage = false; S.gauge = 0; Snd.setRage(false);
    GM.respawnPlayer();
    p.hp = Math.max(cp ? cp.hp : 0, Math.round(p.maxHp * 0.65)); p.scrolls = Math.max(cp ? cp.scrolls : 0, 1 + S.up.scroll);
    S.goT = 4; S.goCam = S.camX;
  };
  GM.loadStage = function (i, keepPlayer) {
    const st = GM.STAGES[i];
    // 구역 위치는 예전 화면 폭(320) 기준이에요. 시야가 넓어진 만큼 월드를 늘려서 마지막 구역에도 카메라가 닿게 해요.
    const worldW = st.world + (W - 320);
    S.stage = i; S.st = st; S.world = worldW; S.camX = 0;
    BG.build(st.theme, worldW);
    S.enemies.length = 0; S.projs.length = 0; S.items.length = 0; S.props.length = 0; S.ghosts.length = 0; S.fires.length = 0; FX.clear();
    S.decalC = document.createElement('canvas'); S.decalC.width = worldW; S.decalC.height = H - HORIZON + 8; S.decalX = S.decalC.getContext('2d');
    S.encs = st.encs.map(e => ({ def: e, x: e.x, lock: e.lock !== false, boss: !!e.boss, state: 'idle', waveIdx: 0, queue: [], alive: 0, nextT: 0, total: 0, size: 0 }));
    S.encIdx = 0; S.runEncs = []; S.lockEnc = null; S.stageTime = 0; S.stageKills = 0; S.hitsTaken = 0; S.noDamage = true;
    S.goT = 4; S.goCam = 0; S.bossE = []; S.stageDone = false; S.bossDeadT = 0; S.combo = 0; S.warn = 0;
    if (!keepPlayer || !S.p) S.p = newPlayer();
    const p = S.p; p.x = 40; p.y = LANE_MID; p.z = 0; p.vx = p.vy = p.vz = 0; p.state = 'free'; p.t = 0; p.inv = 0.5; p.atk = null; p.dir = 1;
    GM.setAnim(p, 'idle', 0, true);
    // 부술 물건 배치
    const r = (function (s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })(st.id * 97 + 5);
    const n = Math.floor(worldW / 190);
    for (let k = 0; k < n; k++) {
      const x = 150 + k * ((worldW - 330) / n) + r() * 90;
      // 우두머리 구역에는 놓지 않아요
      if (x > worldW - 440) continue;
      const kind = st.props[(r() * st.props.length) | 0], d = GM.PROPS[kind];
      S.props.push({ kind, x, y: LANE_MIN + 4 + r() * (LANE_MAX - LANE_MIN - 8), hp: d.hp, hw: d.hw, h: d.h, dead: false, shk: 0, item: undefined });
    }
    // 우두머리 직전에는 확실한 회복
    S.over = false;
    S.props.push({ kind: 'barrel', x: worldW - 540, y: LANE_MIN + 16, hp: 3, hw: 9, h: 20, dead: false, shk: 0, item: 'meat' });
    S.props.push({ kind: 'crate', x: worldW - 510, y: LANE_MAX - 14, hp: 3, hw: 10, h: 18, dead: false, shk: 0, item: 'scroll' });
    GM.makeCheckpoint();
  };

  function aliveOf(enc) { let n = 0; for (const e of S.enemies) if (e.enc === enc && e.state !== 'dead') n++; return n; }
  function startEnc(enc) {
    enc.state = 'run'; S.encIdx++;
    if (enc.lock) { S.lockEnc = enc; S.goT = 0; }
    S.runEncs.push(enc);
    if (enc.boss) {
      S.warn = 3.2; Snd.siren(); Snd.music(S.stage === 5 ? 'final' : 'boss');
      GM.addTrauma(0.3);
    }
  }
  function updateEncs(dt) {
    // 다음 구역이 시작됐는지
    const next = S.encs[S.encIdx];
    if (next && S.camX >= next.x - 1.5) startEnc(next);
    const cap = GM.DIFF[S.diff].cap;
    for (let i = S.runEncs.length - 1; i >= 0; i--) {
      const enc = S.runEncs[i];
      enc.nextT -= dt;
      const alive = aliveOf(enc);
      // 다음 묶음
      if (!enc.queue.length && enc.waveIdx < enc.def.waves.length) {
        const thr = enc.waveIdx === 0 ? 99 : Math.max(2, Math.floor(enc.size * 0.4));
        if (alive <= thr && enc.nextT <= 0) {
          enc.queue = GM.expandWave(enc.def.waves[enc.waveIdx]).slice();
          enc.size = enc.queue.length; enc.waveIdx++; enc.nextT = 0.5;
        }
      }
      // 한 마리씩 들어와요
      if (enc.queue.length && enc.nextT <= 0) {
        let total = 0; for (const e of S.enemies) if (e.state !== 'dead' && !e.boss) total++;
        const isBoss = GM.ED[enc.queue[0]].boss;
        if (isBoss || total < cap) {
          GM.spawnEnemy(enc.queue.shift(), { enc });
          enc.nextT = isBoss ? 0.2 : (0.07 + Math.random() * 0.16);
        }
      }
      // 끝났나요
      if (!enc.queue.length && enc.waveIdx >= enc.def.waves.length && aliveOf(enc) === 0) {
        enc.state = 'done'; S.runEncs.splice(i, 1);
        if (enc.lock && !enc.boss) GM.makeCheckpoint();
        if (S.lockEnc === enc) { S.lockEnc = null; S.goT = 99; S.goCam = S.camX; GM.stageCleared(enc.boss); }
        if (enc.boss) { S.bossDeadT = 0.001; }
      }
    }
  }
  GM.stageCleared = function (boss) {
    if (!boss) { Snd.pick(); }
  };

  // 카메라: 오른쪽으로만 흘러가고, 잠긴 구역에서는 멈춰요
  function updateCamera(dt) {
    let maxCam = S.world - W;
    if (S.lockEnc) maxCam = Math.min(maxCam, S.lockEnc.x);
    else { const nx = S.encs[S.encIdx]; if (nx && nx.lock) maxCam = Math.min(maxCam, nx.x); }
    const target = clamp(S.p.x - Math.round(W * 0.46), S.camX, maxCam);
    S.camX += (target - S.camX) * Math.min(1, dt * 6);
    if (S.camX > maxCam) S.camX = maxCam;
    if (Math.abs(S.camX - maxCam) < 0.3 && target >= maxCam) S.camX = maxCam;
    // GO 화살표는 조금 걸으면 사라져요
    if (S.goT > 0 && !S.lockEnc) { if (S.camX - S.goCam > 70) S.goT = 0; else if (S.goT < 90) S.goT -= dt; }
    else if (S.lockEnc) S.goT = 0;
  }

  // ═══════ 한 프레임 ═══════
  GM.update = function (rdt, inp) {
    S.time += rdt;
    S.trauma = Math.max(0, S.trauma - rdt * 1.7); S.flash = Math.max(0, S.flash - rdt * 2.2); S.redFlash = Math.max(0, S.redFlash - rdt * 1.8);
    S.invert = Math.max(0, S.invert - rdt);
    if (S.tsHold > 0) { S.tsHold -= rdt; if (S.tsHold <= 0) S.tsT = 1; }
    S.ts += (S.tsT - S.ts) * Math.min(1, rdt * 7);
    if (Math.abs(S.ts - S.tsT) < 0.01) S.ts = S.tsT;
    S.rageAmt += ((S.rage ? 1 : 0) - S.rageAmt) * Math.min(1, rdt * 5);
    S.punch = Math.max(0, (S.punch || 0) - rdt * 3.2);
    if (S.streakT > 0) { S.streakT -= rdt; if (S.streakT <= 0) S.streak = 0; }
    if (S.warn > 0) S.warn -= rdt;
    if (S.lastHitT > 0) S.lastHitT -= rdt;
    const dt = rdt * S.ts;
    if (S.hitstop > 0) { S.hitstop -= rdt; FX.update(dt * 0.12); return; }

    S.stageTime += rdt;
    inp = inp || { mx: 0, my: 0, jump: false, atk: false, dash: false, special: false, awaken: false, face: 0 };
    updatePlayer(dt, inp);
    GM.updateEnemies(dt);
    updateProjs(dt);
    updateItems(dt);
    for (const q of S.props) if (q.shk > 0) q.shk -= dt;
    if (!S.stageDone) updateEncs(dt);
    if (S.comboT > 0) { S.comboT -= dt; if (S.comboT <= 0) S.combo = 0; }
    for (let i = S.ghosts.length - 1; i >= 0; i--) { S.ghosts[i].life -= dt; if (S.ghosts[i].life <= 0) S.ghosts.splice(i, 1); }
    FX.update(dt);
    updateCamera(rdt);
    Snd.setRage(S.rage);
    // 우두머리를 쓰러뜨린 뒤의 연출 → 클리어
    if (S.bossDeadT > 0) {
      S.bossDeadT += rdt;
      if (S.bossDeadT > 2.6 && !S.stageDone) { S.stageDone = true; if (GM.onStageDone) GM.onStageDone(); }
    }
    // 쓰러진 뒤: 목숨이 있으면 되살아나고, 없으면 끝
    const p = S.p;
    if (p.state === 'dead' && p.deadT > 1.7 && !S.over) { S.over = true; S.deaths++; if (GM.onDeath) GM.onDeath(); }
  };

  // ═══════ 그리기 ═══════
  // o: { outline, amb(분위기 색조 세기), lit(불빛 세기), sx, sy(찌그러짐) }
  function drawSprite(c, skin, v, anim, f, x, y, dir, alpha, o) {
    const s = SKINS[skin], b = BASES[s.base], sc = s.scale, img = Assets.sheet(skin, v, anim);
    if (!img) return;
    const sx = (o && o.sx) || 1, sy = (o && o.sy) || 1, a0 = alpha === undefined ? 1 : alpha;
    const dw = b.fw * sc, dh = b.fh * sc, dx = -b.cx * sc, dy = -b.foot * sc, sw = b.fw, sh = b.fh, fx = f * b.fw;
    c.save(); c.translate(Math.round(x), Math.round(y));
    c.scale(dir * sx, sy);
    if (o && o.outline) {   // 배경에서 또렷이 분리되는 은은한 외곽선
      const k = Assets.sheet(skin, 'k', anim), t = Math.max(1, Math.round(sc * 0.7));
      if (k) { c.globalAlpha = a0 * 0.62; c.drawImage(k, fx, 0, sw, sh, dx + t, dy, dw, dh); c.drawImage(k, fx, 0, sw, sh, dx - t, dy, dw, dh); c.drawImage(k, fx, 0, sw, sh, dx, dy + t, dw, dh); c.drawImage(k, fx, 0, sw, sh, dx, dy - t, dw, dh); }
    }
    c.globalAlpha = a0;
    c.drawImage(img, fx, 0, sw, sh, dx, dy, dw, dh);
    if (o && v === 'n') {
      if (o.amb > 0) { const m = Assets.sheet(skin, 'amb', anim); if (m) { c.globalAlpha = a0 * o.amb; c.drawImage(m, fx, 0, sw, sh, dx, dy, dw, dh); } }
      if (o.lit > 0.02) { const m = Assets.sheet(skin, 'lit', anim); if (m) { c.globalAlpha = a0 * Math.min(0.5, o.lit * 0.5); c.drawImage(m, fx, 0, sw, sh, dx, dy, dw, dh); } }
    }
    c.restore();
  }
  GM.drawSprite = drawSprite;
  function shadow(c, x, y, rx, z) {
    const k = Math.max(0.35, 1 - z / 90);
    Assets.shadowAt(c, Math.round(x), Math.round(y) + 1, rx * 1.25 * k, rx * 0.42 * k + 1.5, 0.9);
  }
  GM.shadow = shadow;

  function drawPlayer(c) {
    const p = S.p;
    let f = GM.frameFor('hero', p);
    if (p.state === 'cast') f = Math.min(3, Math.floor(p.t * 10));
    let v = 'n'; if (p.flash > 0) v = 'w';
    let alpha = 1;
    if (p.inv > 0 && p.state !== 'dead' && p.state !== 'dash' && p.state !== 'cast' && p.state !== 'special' && Math.floor(S.time * 24) % 2 === 0 && p.hp > 0) alpha = 0.45;
    if (S.rage) {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5 + 0.2 * Math.sin(S.time * 18);
      Assets.glowAt(c, '#ff6a1a', Math.round(p.x - 36), Math.round(p.y - 12), 72, 24);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    if (p.state === 'special') {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.45; Assets.glowAt(c, '#ffd060', Math.round(p.x - 40), Math.round(p.y - p.z - 60), 80, 80); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    const sqv = p.sq || 0, rise = p.vz > 0 ? Math.min(0.12, p.vz / 2400) : 0;
    drawSprite(c, 'hero', v, p.anim, f, p.x, p.y - p.z, p.dir, alpha, { outline: true, amb: 0.12, lit: Math.max(BG.lightAt(p.x, p.y - p.z - 20), S.rage ? 0.7 : 0), sx: 1 + 0.1 * sqv - rise * 0.5, sy: 1 - 0.12 * sqv + rise });
    if (S.rage && v === 'n') drawSprite(c, 'hero', 'o', p.anim, f, p.x, p.y - p.z, p.dir, 0.28 + 0.14 * Math.sin(S.time * 22));
    if (p.glow > 0) {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = p.glow * 0.7;
      Assets.glowAt(c, '#5ae0ff', Math.round(p.x - 22), Math.round(p.y - p.z - 50), 44, 44);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    // 부활 직후: 빛기둥
    if (p.state === 'respawn') {
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5; c.fillStyle = '#6af0ff';
      c.fillRect(Math.round(p.x) - 8, 0, 16, Math.round(p.y - p.z - 20)); c.globalAlpha = 0.25; c.fillRect(Math.round(p.x) - 14, 0, 28, Math.round(p.y - p.z - 20));
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
  }
  function drawHeldProp(c, pr) {
    const spr = sprites[pr.kind]; if (!spr) return;
    const sx = pr.shk > 0 ? ((Math.floor(S.time * 50) & 1) ? 1 : -1) : 0;
    c.drawImage(spr, Math.round(pr.x - spr.width / 2) + sx, Math.round(pr.y - spr.height + 2));
    if (pr.kind === 'lantern') { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.4 + 0.2 * Math.sin(S.time * 8 + pr.x); Assets.glowAt(c, '#ff8a2a', Math.round(pr.x - 16), Math.round(pr.y - 28), 32, 32); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
  }
  function drawItem(c, k) {
    const spr = sprites[k.type]; if (!spr) return;
    const bob = k.landed ? Math.round(Math.sin(S.time * 5 + k.x) * 1.5) : 0;
    if (k.t > 12 && Math.floor(S.time * 10) % 2 === 0) return;  // 사라지기 전 깜빡임
    c.drawImage(spr, Math.round(k.x - spr.width / 2), Math.round(k.y - k.z - spr.height + bob));
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.4 + 0.15 * Math.sin(S.time * 7 + k.x);
    const gc = k.type === 'apple' || k.type === 'meat' ? '#ff5a6a' : k.type === 'scroll' ? '#ffe27a' : k.type === 'orb' ? '#6ad0ff' : '#ffd24a';
    Assets.glowAt(c, gc, Math.round(k.x - 11), Math.round(k.y - k.z - spr.height / 2 - 11 + bob), 22, 22);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }

  const items = [];
  GM.drawWorld = function (c) {
    const cam = Math.round(S.camX);
    BG.drawBack(c, cam, S.time);
    c.drawImage(S.decalC, -cam, HORIZON);
    c.save(); c.translate(-cam, 0);
    items.length = 0;
    for (const e of S.enemies) { if (e.state === 'dead' && e.fade > 0.2) continue; GM.enemyShadow(c, e); items.push({ y: e.y, o: e, k: 1 }); }
    shadow(c, S.p.x, S.p.y, 13, S.p.z); items.push({ y: S.p.y, o: S.p, k: 0 });
    for (const k of S.items) { shadow(c, k.x, k.y, 5, k.z); items.push({ y: k.y, o: k, k: 2 }); }
    for (const q of S.props) if (!q.dead) { shadow(c, q.x, q.y, q.hw + 2, 0); items.push({ y: q.y, o: q, k: 5 }); }
    for (const g of S.ghosts) items.push({ y: g.y - 0.1, o: g, k: 3 });
    for (const pr of S.projs) items.push({ y: pr.y, o: pr, k: 4 });
    for (const f of S.fires) items.push({ y: f.y - 0.2, o: f, k: 6 });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      switch (it.k) {
        case 0: drawPlayer(c); break;
        case 1: GM.drawEnemy(c, it.o); break;
        case 2: drawItem(c, it.o); break;
        case 3: {
          const g = it.o; c.globalCompositeOperation = 'lighter';
          drawSprite(c, g.skin || 'hero', g.v, g.anim, g.f, g.x, g.y - g.z, g.dir, 0.5 * g.life / g.max);
          c.globalCompositeOperation = 'source-over'; break;
        }
        case 4: drawProj(c, it.o); break;
        case 5: drawHeldProp(c, it.o); break;
        case 6: { const f = it.o, a = Math.min(1, f.t * 2);
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5 * a; Assets.glowAt(c, '#ff6a1a', Math.round(f.x - f.w * 0.7), Math.round(f.y - 16), Math.round(f.w * 1.4), 24);
          c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
          BG.flame(c, f.x - 10, f.y, 12, Math.round(12 * a), S.time, f.seed); BG.flame(c, f.x + 10, f.y + 1, 12, Math.round(13 * a), S.time, f.seed + 2); BG.flame(c, f.x, f.y + 2, 14, Math.round(16 * a), S.time, f.seed + 4);
          break; }
      }
    }
    FX.draw(c);
    BG.drawLights(c, cam, S.time);
    c.restore();
  };

  // 앞쪽 연출(풀숲, 안개) — 월드 위에 따로 그려요
  GM.drawFront = function (c) { BG.drawFront(c, Math.round(S.camX), S.time); };

  GM.newGame = function (diff, up) {
    S.diff = diff; S.score = 0; S.over = false; S.deaths = 0;
    S.up = Object.assign({ hp: 0, dmg: 0, speed: 0, scroll: 0, gauge: 0, leech: 0, armor: 0, combo: 0 }, up || {});
    S.p = newPlayer(); S.gauge = 0; S.rage = false; S.combo = 0; S.maxCombo = 0; S.streak = 0; S.streakT = 0; S.streakMax = 0; S.kills = 0; S.cleared = 0;
    Snd.setRage(false);
  };
  GM.rollItem = rollItem;
})();
