/* 게임 본체 2 — 적과 우두머리: 생성, AI(역할별 행동), 피격·방어·처치, 우두머리 패턴과 페이즈, 그리기 */
(function () {
  'use strict';
  const S = GM.S, U = GM.U, ED = GM.ED, BASES = Assets.BASES, SKINS = Assets.SKINS;
  const { clamp, rand, pick, sign, approach, W, LANE_MIN, LANE_MAX, GRAV } = U;
  const MELEE_ROLES = { melee: 1, runner: 1, guard: 1, brute: 1 };

  GM.spawnEnemy = function (type, o) {
    o = o || {};
    const d = ED[type], diff = GM.DIFF[S.diff], sk = SKINS[d.skin], base = BASES[sk.base], sc = sk.scale, P = S.p;
    let side = Math.random() < 0.5 ? -1 : 1;
    if (d.twin) side = type === 'twinA' ? -1 : 1;
    else if (d.boss) side = 1;
    let x = S.camX + (side < 0 ? -34 : W + 34);
    if (x < 10 || x > S.world - 10) x = S.camX + (side < 0 ? W + 34 : -34);
    x = clamp(x, 10, S.world - 10);
    const hpMul = diff.hp * (d.boss ? 1 : 1);
    const e = {
      type, def: d, skin: d.skin, sc, bodyH: base.bodyH * sc, role: d.role, x, y: rand(LANE_MIN + 6, LANE_MAX - 4), z: 0, vx: 0, vy: 0, vz: 0, dir: x < P.x ? 1 : -1,
      hp: Math.round(d.hp * hpMul), maxHp: Math.round(d.hp * hpMul), poise: d.poise || 0, state: 'walk', t: rand(0, 1), anim: 'run', fps: 0, cool: rand(0.3, 1.2), flash: 0,
      laneOff: rand(-16, 16), hw: d.hw, tok: !!d.boss, atk: null, winT: 0, hitDone: false, relDone: false, orbit: rand(56, 112), stun: 0, deadT: 0, fade: 0, landed: false,
      bowl: new Set(), enc: o.enc || null, boss: !!d.boss, big: !!d.big, entering: true, phase: 0, guardUp: !!d.shield, blockAcc: 0, breakT: 0, retreatT: 0,
      strafe: Math.random() < 0.5 ? -1 : 1, hurtFlash: 0, untargetable: true, comboN: 0, leapT: 0, deathFx: 0, enraged: false
    };
    if (d.role === 'archer' || d.role === 'bomber') e.orbit = rand(120, 170);
    if (d.role === 'runner') e.orbit = rand(110, 170);
    S.enemies.push(e);
    if (d.big) { FX.ring(e.x, e.y, 4, 2, 150, 0.5, '#9a3aff', 3); GM.addTrauma(0.2); }
    if (d.boss && GM.onBossSpawn && !o.add) GM.onBossSpawn(e);
    return e;
  };

  const aliveCount = () => { let n = 0; for (const e of S.enemies) if (e.state !== 'dead') n++; return n; };
  GM.aliveCount = aliveCount;

  // 거리에 맞는 공격 고르기 (우두머리는 페이즈별 가중치)
  function pickAtk(e, ad, forceIdx) {
    const d = e.def;
    if (forceIdx !== undefined) return d.atks[forceIdx];
    const list = [];
    let tot = 0;
    for (const a of d.atks) {
      const w = a.pw ? a.pw[e.phase] : a.w;
      if (!w || ad < a.min || ad > a.max) continue;
      if (a.kind === 'summon') { let n = 0; for (const o of S.enemies) if (o.enc === e.enc && o.state !== 'dead' && !o.boss) n++; if (n >= (a.limit || 3)) continue; }
      list.push([a, w]); tot += w;
    }
    if (!list.length) return null;
    let r = Math.random() * tot;
    for (const [a, w] of list) { r -= w; if (r <= 0) return a; }
    return list[0][0];
  }

  function beginAttack(e, a, quick) {
    e.atk = a; e.state = 'windup';
    const wu = quick ? 0.12 : (a.windup || e.def.windup) * (e.boss ? (e.phase === 2 ? 0.8 : e.phase === 1 ? 0.9 : 1) : 1);
    e.winT = wu; e.winMax = wu; e.vx = 0; e.vy = 0;
    GM.setAnim(e, 'idle', 0, true);
    if (e.def.big && !quick) { Snd.tell(); FX.puff(e.x, e.y - e.bodyH * 0.5, 30, '#ff3a2a', wu); }
    else if (!quick) Snd.tell();
    e.guardUp = !!e.def.shield && !a.noGuard ? e.guardUp : false;
  }

  GM.updateEnemies = function (dt) {
    const P = S.p, diff = GM.DIFF[S.diff];
    // 공격권: 가까이서 때리는 적은 동시에 몇 명만 덤벼요
    let used = 0, ranged = 0;
    for (const e of S.enemies) { if (e.tok && !e.boss) used += e.big ? 2 : 1; if ((e.role === 'archer' || e.role === 'bomber') && (e.state === 'windup' || e.state === 'attack')) ranged++; }
    if (used < diff.tokens) {
      const cand = S.enemies.filter(e => e.state === 'walk' && !e.tok && !e.entering && MELEE_ROLES[e.role] && Math.abs(e.x - P.x) < 260).sort((a, b) => Math.abs(a.x - P.x) - Math.abs(b.x - P.x));
      for (const e of cand) { if (used >= diff.tokens) break; e.tok = true; used += e.big ? 2 : 1; }
    }
    // 쌍둥이: 한쪽이 쓰러지면 남은 쪽이 분노해요
    let twinsAlive = 0; for (const e of S.enemies) if (e.def.twin && e.state !== 'dead') twinsAlive++;

    for (let i = S.enemies.length - 1; i >= 0; i--) {
      const e = S.enemies[i], d = e.def;
      e.t += dt; e.flash = Math.max(0, e.flash - dt); e.sq = Math.max(0, (e.sq || 0) - dt * 8);
      if (e.boss) updatePhase(e, twinsAlive);
      // 화면 안으로 들어오는 중
      if (e.entering) {
        e.enterT = (e.enterT || 0) + dt;
        if (e.enterT > 7) { e.x = clamp(e.x, S.camX + 24, S.camX + W - 24); }   // 너무 오래 못 들어오면 화면 안으로 옮겨요
        if (e.x > S.camX + 12 && e.x < S.camX + W - 12) e.entering = false;
        e.untargetable = e.x < S.camX + 4 || e.x > S.camX + W - 4;
      } else e.untargetable = false;

      switch (e.state) {
        case 'walk': walkAI(e, dt, ranged); break;
        case 'retreat': {
          e.retreatT -= dt; e.dir = P.x >= e.x ? 1 : -1;
          e.vx = approach(e.vx, -e.dir * d.speed * 0.9, 600 * dt); e.vy = approach(e.vy, 0, 400 * dt);
          GM.setAnim(e, 'run', 0);
          if (e.retreatT <= 0) { e.state = 'walk'; e.cool = rand(d.cdMin, d.cdMax); }
          break;
        }
        case 'windup': {
          e.winT -= dt; e.vx = approach(e.vx, 0, 900 * dt); e.vy = approach(e.vy, 0, 900 * dt);
          if (e.winT > (e.winMax || 0.3) * 0.4 || e.big) e.dir = P.x >= e.x ? 1 : -1;
          if (e.winT <= 0) {
            const a = e.atk;
            if (a.blink) blink(e);
            e.state = 'attack'; e.hitDone = false; e.relDone = false;
            if (a.kind === 'leap') { startLeap(e, a); break; }
            GM.setAnim(e, a.anim, a.fps, true);
            if (d.mirror && a.anim.indexOf('attack') === 0 && !a.kind) mirrorSlash(e, a);
          }
          break;
        }
        case 'attack': attackAI(e, dt); break;
        case 'leap': leapAI(e, dt); break;
        case 'hurt': {
          e.stun -= dt; e.vx = approach(e.vx, 0, 520 * dt);
          if (e.stun <= 0) { e.state = 'walk'; e.cool = rand(0.2, 0.6); GM.setAnim(e, 'idle', 0, true); if (d.shield) e.guardUp = e.breakT <= 0; }
          break;
        }
        case 'air': GM.setAnim(e, e.vz > 0 ? 'jump' : 'fall', 0); break;
        case 'dead': {
          e.deadT += e.landed ? dt : 0;
          if (e.landed) e.vx = approach(e.vx, 0, 600 * dt);
          if (!e.landed && Math.abs(e.vx) > 70) {
            for (const o of S.enemies) {
              if (o === e || o.state === 'dead' || e.bowl.has(o) || o.untargetable) continue;
              if (Math.abs(o.x - e.x) < 28 + (o.big ? 10 : 0) && Math.abs(o.y - e.y) < 18 && Math.abs(o.z - e.z) < 40) { e.bowl.add(o); GM.hurtEnemy(o, 24, sign(e.vx), 150, { hs: 0.05, shake: 1.5, src: 'bowl', air: true, launch: true }); }
            }
            for (const q of S.props) if (!q.dead && Math.abs(q.x - e.x) < q.hw + 12 && Math.abs(q.y - e.y) < 14) GM.hitProp(q, sign(e.vx), 3);
          }
          if (e.boss && e.deadT < 1.6) bossDeathFx(e, dt);
          const hold = e.boss ? 1.8 : 0.7;
          if (e.deadT > hold) { e.fade += dt; if (e.fade > 0.45) { S.enemies.splice(i, 1); continue; } }
          break;
        }
      }
      // 이동·중력
      e.x += e.vx * dt;
      const lo = e.entering ? -60 : S.camX + 8, hi = e.entering ? S.world + 60 : S.camX + W - 8;
      e.x = clamp(e.x, Math.max(8, e.entering ? 8 : lo), Math.min(S.world - 8, e.entering ? S.world - 8 : hi));
      if (e.state !== 'dead' || !e.landed) e.y = clamp(e.y + e.vy * dt, LANE_MIN, LANE_MAX);
      if (e.z > 0 || e.vz > 0) {
        e.vz -= GRAV * dt; e.z += e.vz * dt;
        if (e.z <= 0) {
          e.z = 0;
          if (e.state === 'dead') {
            if (!e.landed && e.vz < -160) { e.vz = -e.vz * 0.28; e.vx *= 0.6; e.z = 0.01; FX.dust(e.x, e.y, 5, e.vx); GM.addTrauma(0.04); }
            else { e.vz = 0; e.landed = true; FX.dust(e.x, e.y, 4, e.vx); }
          } else if (e.state === 'leap') { e.vz = 0; }
          else { e.vz = 0; e.state = 'hurt'; e.stun = 0.34; GM.setAnim(e, 'hit', 0, true); e.t = 0.2; FX.dust(e.x, e.y, 4, 0); }
        }
      }
      // 겹침 밀어내기
      if (e.state === 'walk' || e.state === 'retreat') {
        for (let j = i - 1; j >= 0; j--) {
          const o = S.enemies[j];
          if (o.state !== 'walk' && o.state !== 'retreat') continue;
          const ox = e.x - o.x, oy = e.y - o.y;
          if (Math.abs(ox) < 12 && Math.abs(oy) < 7) { const s = (ox >= 0 ? 1 : -1) * 28 * dt; e.x += s; o.x -= s; e.y += (oy >= 0 ? 1 : -1) * 14 * dt; }
        }
      }
    }
  };

  // ── 걷기·거리 유지 AI ──
  function walkAI(e, dt, ranged) {
    const P = S.p, d = e.def, dx = P.x - e.x, ad = Math.abs(dx);
    e.dir = dx >= 0 ? 1 : -1;
    const spd = d.speed * (e.boss ? d.speedMul[e.phase] : 1) * (e.enraged ? 1.25 : 1);
    let mx = 0, my = 0;
    const role = e.role;
    // 화면 밖에서 들어오는 중: 거리 유지는 잊고 안쪽으로 곧장 걸어와요
    if (e.entering) {
      const tx = e.x < S.camX + W / 2 ? S.camX + 30 : S.camX + W - 30;
      e.dir = sign(tx - e.x || 1);
      e.vx = approach(e.vx, e.dir * spd * 1.15, 700 * dt); e.vy = approach(e.vy, 0, 400 * dt);
      GM.setAnim(e, 'run', 0);
      return;
    }
    if (role === 'archer' || role === 'bomber') {
      // 거리를 두고 같은 줄에서 쏴요
      const near = role === 'archer' ? 85 : 95, far = role === 'archer' ? 175 : 185;
      if (ad < near) mx = -e.dir * 1.15; else if (ad > far) mx = e.dir * 0.9;
      const dy = P.y - e.y;
      if (Math.abs(dy) > 5) my = sign(dy) * 0.8;
      e.vx = approach(e.vx, mx * spd, 520 * dt); e.vy = approach(e.vy, my * spd * 0.7, 520 * dt);
      // 구석에 몰리면 앞으로
      if (e.x < S.camX + 24 || e.x > S.camX + W - 24) { e.vx = approach(e.vx, e.dir * spd * 0.8, 800 * dt); }
      GM.setAnim(e, (Math.abs(e.vx) + Math.abs(e.vy) > 6) ? 'run' : 'idle', 0);
      e.cool -= dt;
      if (e.cool <= 0 && ranged < 2 && P.state !== 'dead' && !e.entering) {
        const a = pickAtk(e, ad);
        const aligned = role === 'bomber' || Math.abs(P.y - e.y) < 9;
        if (a && aligned && ad < a.max) { beginAttack(e, a, false); }
      }
      return;
    }
    const want = e.tok ? d.range * 0.82 : e.orbit;
    if (ad > want + 6) mx = e.dir; else if (ad < want - 14 && !e.tok) mx = -e.dir * 0.7;
    const ty = e.tok ? P.y : clamp(P.y + e.laneOff, LANE_MIN, LANE_MAX);
    const dy = ty - e.y;
    if (Math.abs(dy) > 4) my = sign(dy) * 0.8; else if (!e.tok) my = Math.sin(S.time * 0.8 + e.laneOff) * 0.35;
    if (role === 'runner' && !e.tok) { my += e.strafe * 0.5; if (Math.random() < 0.01) e.strafe *= -1; }
    const sp = spd * (e.tok ? 1 : 0.72);
    e.vx = approach(e.vx, mx * sp, 520 * dt); e.vy = approach(e.vy, my * sp * 0.7, 520 * dt);
    GM.setAnim(e, (Math.abs(e.vx) + Math.abs(e.vy) > 6) ? 'run' : 'idle', 0);
    e.cool -= dt;
    if (e.breakT > 0) { e.breakT -= dt; if (e.breakT <= 0 && e.def.shield) e.guardUp = true; }
    if (e.tok && e.cool <= 0 && P.state !== 'dead' && P.state !== 'respawn' && !e.entering) {
      const a = pickAtk(e, ad);
      if (!a) return;
      const inRange = a.dash || a.kind === 'throw' || a.kind === 'leap' || a.kind === 'summon' || a.kind === 'rain' || a.blink ? ad <= a.max : ad <= d.range + 6;
      if (inRange && (a.kind || Math.abs(P.y - e.y) < 12 || (e.boss && Math.abs(P.y - e.y) < 18))) beginAttack(e, a, false);
    }
  }

  // ── 공격 진행 ──
  function attackAI(e, dt) {
    const P = S.p, a = e.atk, d = e.def;
    const f = Math.floor(e.t * a.fps), n = GM.frameCount(e.skin, a.anim);
    if (a.dash && f >= a.dashF[0] && f <= a.dashF[1]) {
      e.vx = e.dir * a.dash; if (Math.random() < 0.7) FX.dust(e.x, e.y, 1, -e.vx);
      e.ghostT = (e.ghostT || 0) - dt;
      if (e.ghostT <= 0) { e.ghostT = 0.035; S.ghosts.push({ x: e.x, y: e.y, z: e.z, dir: e.dir, anim: e.anim, f: GM.frameFor(e.skin, e), v: 'r', skin: e.skin, life: 0.24, max: 0.24 }); }
    }
    else if (a.lunge && f < a.hit[1]) e.vx = e.dir * a.lunge;
    else e.vx = approach(e.vx, 0, 900 * dt);
    if (a.hit && f >= a.hit[0] && f <= a.hit[1] && !e.hitDone && a.reach) enemyStrike(e, a);
    if (a.rel !== undefined && f >= a.rel && !e.relDone) { e.relDone = true; releaseKind(e, a); }
    if (f >= n) {
      if (a.chain && Math.random() < a.chain) { beginAttack(e, d.atks[a.chainTo], true); return; }
      e.state = 'walk'; e.cool = rand(d.cdMin, d.cdMax) * (e.boss ? (e.phase === 2 ? 0.7 : 0.85) : 1); GM.setAnim(e, 'idle', 0, true); e.atk = null;
      if (a.retreat) { e.state = 'retreat'; e.retreatT = rand(0.5, 0.9); }
      if (d.role === 'melee' || d.role === 'runner' || d.role === 'guard' || d.role === 'brute') e.tok = false;
      if (d.shield) e.guardUp = e.breakT <= 0;
    }
  }
  function enemyStrike(e, a) {
    const P = S.p, dx = (P.x - e.x) * e.dir;
    if (dx < -10 || dx > a.reach + P.hw) return;
    if (Math.abs(P.y - e.y) > (a.depth || (e.big ? 24 : 18))) return;
    if (P.z > 26 || P.inv > 0) return;
    e.hitDone = true;
    GM.playerHurt(a.dmg, e.dir, a.kb || 120, e);
    if (e.big) GM.addTrauma(0.2);
  }
  function releaseKind(e, a) {
    const P = S.p, d = e.def, k = a.kind;
    if (k === 'throw') {
      const pr = a.proj, n = pr.count || 1;
      Snd.throwk();
      for (let i = 0; i < n; i++) {
        const off = n === 1 ? 0 : (i - (n - 1) / 2);
        if (pr.type === 'kunai') GM.spawnProj({ kind: 'kunai', hostile: true, x: e.x + e.dir * 16, y: e.y, z: e.bodyH * 0.5, vx: e.dir * pr.speed, vy: off * (pr.spread || 0.2) * pr.speed * 0.35, dir: e.dir, life: 2.4, max: 2.4, dmg: pr.dmg, hit: false });
        else if (pr.type === 'swave') GM.spawnProj({ kind: 'swave', hostile: true, x: e.x + e.dir * 20, y: e.y, z: 0, vx: e.dir * pr.speed, dir: e.dir, life: 2.2, max: 2.2, dmg: pr.dmg, hit: false });
        else if (pr.type === 'firepot') {
          const tx = clamp(P.x + P.vx * 0.45 + off * 90 * (pr.spread ? 1 : 0), S.camX + 14, S.camX + W - 14), ty = clamp(P.y + off * 18, LANE_MIN, LANE_MAX);
          GM.spawnProj({ kind: 'firepot', hostile: true, sx: e.x + e.dir * 14, sy: e.y, tx, ty, x: e.x, y: e.y, z: 30, T: 0.95 + Math.abs(tx - e.x) / 600, life: 5, max: 5, dmg: pr.dmg, t: 0 });
        }
      }
    } else if (k === 'shock') { makeShock(e, a); }
    else if (k === 'summon') {
      Snd.boss(); GM.addTrauma(0.25);
      FX.ring(e.x, e.y, 4, 2, 200, 0.5, '#9a3aff', 3);
      FX.label(e.x, e.y - e.bodyH - 8, '증원군!', '#ff8a8a', 1);
      for (const t of a.adds) GM.spawnEnemy(t, { enc: e.enc, add: true });
    } else if (k === 'rain') {
      Snd.tell();
      for (let i = 0; i < a.count; i++) {
        const tx = i === 0 ? P.x : clamp(P.x + rand(-110, 110), S.camX + 14, S.camX + W - 14);
        GM.spawnProj({ kind: 'firecol', hostile: true, x: tx, y: i === 0 ? P.y : rand(LANE_MIN, LANE_MAX), z: 0, delay: 0.9 + i * 0.12, t: 0, life: 4, max: 4, dmg: a.dmg, fired: false });
      }
    }
  }
  function makeShock(e, a) {
    Snd.shock();
    for (const s of [-1, 1]) GM.spawnProj({ kind: 'shock', hostile: true, x: e.x + s * 24 * e.sc * 0.5, y: e.y, vx: s * (e.type === 'lord' ? 190 : 150), dir: s, life: 0.9, max: 0.9, dmg: a.shock, depth: 22, hit: false, t: 0 });
    FX.ring(e.x, e.y, 6, 2, 300, 0.5, '#ff5a3a', 3); FX.dust(e.x, e.y, 12, 0);
    GM.crack(e.x, e.y, 16, -1); GM.crack(e.x, e.y, 16, 1);
    GM.addTrauma(e.type === 'lord' ? 0.5 : 0.35);
  }
  // 순간이동: 플레이어 등 뒤로
  function blink(e) {
    const P = S.p;
    FX.puff(e.x, e.y - 24, 30, '#8a3aff', 0.3); FX.spark(e.x, e.y - 24, 1, 8, 1, ['#d8a0ff', '#8a3aff', '#ffffff']);
    e.x = clamp(P.x - P.dir * 38, S.camX + 14, S.camX + W - 14); e.y = clamp(P.y + rand(-4, 4), LANE_MIN, LANE_MAX); e.dir = P.dir;
    FX.puff(e.x, e.y - 24, 34, '#8a3aff', 0.3); FX.star(e.x, e.y - 24, 14, '#d8a0ff', 0.2); Snd.dash();
  }
  function mirrorSlash(e, a) {
    const arc = a.anim === 'attack_2' ? { a0: 70, a1: -75, rx: 46, ry: 30, th: 10, tilt: 10 } : { a0: -85, a1: 45, rx: 42, ry: 30, th: 9, tilt: -10 };
    FX.slash({ x: e.x + e.dir * 20, y: e.y - 28, dir: e.dir, a0: arc.a0, a1: arc.a1, rx: arc.rx * (a.reach > 100 ? 1.8 : 1), ry: arc.ry * (a.reach > 100 ? 1.8 : 1), th: arc.th, tail: 0.06, tilt: arc.tilt, cols: ['#f0d8ff', '#b070ff', '#5a1ab0'], glow: '#8a3aff' });
  }
  // 도약: 플레이어 쪽으로 뛰어올라 내려찍어요
  function startLeap(e, a) {
    const P = S.p;
    e.state = 'leap'; e.leapT = 0; e.vz = 300; e.z = 1;
    const T = 0.73;
    e.vx = clamp((P.x - e.x) / T, -280, 280); e.vy = clamp((P.y - e.y) / T, -90, 90);
    e.dir = sign(P.x - e.x || 1);
    GM.setAnim(e, 'jump', 0, true); Snd.jump();
  }
  function leapAI(e, dt) {
    const a = e.atk; e.leapT += dt;
    GM.setAnim(e, e.vz > 0 ? 'jump' : 'fall', 0);
    if (e.z <= 0 && e.leapT > 0.2) {
      // 착지: 충격파
      e.vx = 0; e.vy = 0; e.state = 'walk'; e.cool = rand(0.5, 0.9); e.atk = null; GM.setAnim(e, 'idle', 0, true);
      FX.ring(e.x, e.y, 6, 2, 340, 0.5, '#ff5a3a', 4); FX.ring(e.x, e.y, 3, 1, 200, 0.4, '#ffffff', 2); FX.dust(e.x, e.y, 16, 0);
      GM.crack(e.x, e.y, 20, -1); GM.crack(e.x, e.y, 20, 1); GM.addTrauma(0.8); GM.hitstop(0.08); Snd.shock();
      const P = S.p;
      if (Math.abs(P.x - e.x) < a.reach + P.hw && Math.abs(P.y - e.y) < 28 && P.z < 24) GM.playerHurt(a.dmg, sign(P.x - e.x || 1), a.kb || 300, e);
      if (a.shock) for (const s of [-1, 1]) GM.spawnProj({ kind: 'shock', hostile: true, x: e.x + s * 20, y: e.y, vx: s * 170, dir: s, life: 0.9, max: 0.9, dmg: a.shock, depth: 22, hit: false, t: 0 });
    }
  }

  // 우두머리 페이즈 (체력이 줄수록 거칠어져요)
  function updatePhase(e, twinsAlive) {
    const r = e.hp / e.maxHp;
    let ph = r < 0.33 ? 2 : r < 0.66 ? 1 : 0;
    if (e.def.twin) { ph = twinsAlive <= 1 ? Math.max(ph, 1) : ph; if (twinsAlive <= 1 && !e.enraged) { e.enraged = true; FX.label(e.x, e.y - e.bodyH - 8, '격분!', '#ff6a6a', 1); FX.ring(e.x, e.y, 4, 2, 200, 0.5, '#ff3a2a', 3); GM.addTrauma(0.4); Snd.boss(); } }
    if (ph > e.phase) {
      e.phase = ph;
      FX.ring(e.x, e.y, 6, 2, 320, 0.6, '#ff3a2a', 4); FX.ring(e.x, e.y - e.bodyH * 0.5, 4, 4, 260, 0.5, '#ffffff', 3);
      FX.label(e.x, e.y - e.bodyH - 8, ph === 2 ? '폭주!' : '격분!', '#ff6a6a', 2);
      GM.addTrauma(0.7); GM.hitstop(0.12); GM.whiteFlash(0.4); GM.punch(0.6); Snd.boss();
      if (e.state === 'attack' || e.state === 'windup') { e.state = 'walk'; e.atk = null; }
    }
  }
  function bossDeathFx(e, dt) {
    e.deathFx -= dt;
    if (e.deathFx <= 0) {
      e.deathFx = 0.09;
      const bx = e.x + rand(-e.hw, e.hw), by = e.y - e.z - rand(10, e.bodyH);
      FX.star(bx, by, rand(10, 20), pick(['#ffffff', '#ffd24a', '#ff8a2a']), 0.22);
      FX.puff(bx, by, 34, '#ff7a1a', 0.3);
      FX.spark(bx, by, Math.random() < 0.5 ? 1 : -1, 8, 1.3, FX.FIRE);
      Snd.hit(1); GM.addTrauma(0.12);
    }
  }

  // ── 맞았을 때 ──
  GM.hurtEnemy = function (e, dmg, dir, kb, o) {
    o = o || {};
    if (e.state === 'dead' || e.untargetable) return false;
    const d = e.def;
    dmg = Math.round(dmg);
    const hy = e.y - e.z - e.bodyH * 0.55, hx = e.x - dir * 4;
    // 방패: 정면에서 오는 평범한 공격은 막아요
    if (d.shield && e.guardUp && !o.fin && !o.air && !o.special && (e.state === 'walk' || e.state === 'windup' || e.state === 'retreat')) {
      if (dir === -e.dir) {
        e.blockAcc += dmg; e.blockFlash = 0.15; e.hp -= Math.max(1, Math.round(dmg * 0.1));
        FX.spark(e.x + e.dir * (e.hw + 4), hy, dir, 8, 1, ['#ffffff', '#ffe27a', '#6aa8ff']); FX.star(e.x + e.dir * (e.hw + 4), hy, 10, '#ffe27a', 0.14);
        FX.label(e.x, hy - 14, '막힘', '#9ac8ff', 1); Snd.block(); GM.hitstop(0.03); GM.addTrauma(0.05);
        e.vx += dir * 50;
        if (e.blockAcc >= (e.boss ? 90 : 36)) {
          e.blockAcc = 0; e.guardUp = false; e.breakT = 2.6; e.state = 'hurt'; e.stun = e.boss ? 1.1 : 1.3; e.atk = null; e.tok = e.boss;
          GM.setAnim(e, 'hit', 0, true);
          FX.label(e.x, hy - 24, '가드 브레이크!', '#ffe27a', 2); FX.ring(e.x, e.y, 4, 2, 160, 0.4, '#ffe27a', 3); GM.addTrauma(0.3); GM.hitstop(0.09);
        }
        if (e.hp <= 0) { killEnemy(e, dir, kb, o); }
        return true;
      }
    }
    e.hp -= dmg; e.flash = 0.09; e.sq = e.big ? 0.6 : 1;
    S.lastHit = e; S.lastHitT = 2.8;
    if (!o.noCombo) {
      S.combo++; S.comboT = 2.8 + 0.6 * S.up.combo; if (S.combo > S.maxCombo) S.maxCombo = S.combo;
      if (!S.rage) S.gauge = Math.min(100, S.gauge + (o.fin ? 5 : 2.4) * (1 + 0.3 * S.up.gauge));
    }
    const big = o.fin || dmg >= 25 || o.crit;
    FX.spark(hx, hy, dir, big ? 28 : 15, big ? 1.5 : 1.15, S.rage ? FX.FIRE : FX.ICE);
    FX.star(hx, hy, big ? 17 : 9, S.rage ? '#ffd060' : '#ffffff');
    if (big) FX.puff(hx, hy, 30, S.rage ? '#ff8a1c' : '#7ac8ff', 0.22);
    if (o.crit) { FX.num(e.x, hy - 8, dmg, 3, '#ffb02a'); FX.label(e.x, hy - 28, '치명타!', '#ffb02a', 1); FX.ring(hx, hy, 3, 1.5, 120, 0.25, '#ffb02a', 3); GM.punch(0.3); }
    else if (o.src !== 'rage') FX.num(e.x, hy - 8, dmg, big ? 2 : 1, big ? '#ffd23a' : '#ffffff');
    Snd.hit(big ? 2 : 1);
    if (o.hs) GM.hitstop(o.hs);
    if (o.shake) GM.addTrauma(o.shake * 0.06);
    if (e.hp <= 0) { killEnemy(e, dir, kb, o); return true; }
    if (e.def.poise) {
      e.poise -= dmg * (o.fin ? 2.2 : 1);
      if (e.poise > 0) { e.vx += dir * kb * 0.04; return true; }
      e.poise = e.def.poise; e.dir = -dir;
      e.state = 'hurt'; e.stun = e.def.stun; e.vx = dir * kb * 0.25; GM.setAnim(e, 'hit', 0, true); e.atk = null; e.tok = e.boss;
      FX.ring(e.x, e.y, 6, 2, 200, 0.4, '#ffffff', 2);
      if (e.def.shield) { e.guardUp = false; e.breakT = 1.8; }
      return true;
    }
    e.dir = -dir; e.vy = 0;
    if (o.launch || e.state === 'air' || e.z > 1) {
      if (e.state !== 'air') { e.vz = 170; e.t = 0; } else e.vz = Math.max(e.vz, 100);
      e.state = 'air'; e.vx = dir * kb; e.z = Math.max(e.z, 1); e.tok = false; e.atk = null;
    } else {
      e.state = 'hurt'; e.stun = e.def.stun || 0.38; e.vx = dir * kb; GM.setAnim(e, 'hit', 0, true); e.tok = false; e.atk = null;
    }
    return true;
  };

  function killEnemy(e, dir, kb, o) {
    const d = e.def;
    e.state = 'dead'; e.t = 0; e.fps = 0; GM.setAnim(e, 'death', 0, true);
    e.landed = false; e.deadT = 0; e.tok = false; e.atk = null; e.hp = 0; e.vy = 0; e.deathFx = 0;
    e.vx = dir * (kb * 1.3 + 130) * (e.boss ? 0.35 : 1); e.vz = (o.launch || o.fin) ? 300 : 230; e.z = Math.max(e.z, 1);
    if (e.boss) e.vz = 200;
    S.kills++; S.stageKills++; GM.registerKill(e);
    const gain = Math.round(d.score * (1 + Math.floor(S.combo / 10) * 0.1));
    GM.addScore(gain);
    const cy = e.y - e.z - e.bodyH * 0.5;
    if (d.souls) FX.soul(e.x, cy, d.souls, d.soulVal);
    if (S.up.leech && !d.boss && S.p.state !== 'dead') { S.p.hp = Math.min(S.p.maxHp, S.p.hp + 2 * S.up.leech); }
    FX.blood(e.x, cy, dir, d.big ? 50 : 28, e.y, Math.random() < 0.4 ? FX.BLOOD : FX.INK);
    FX.spark(e.x, cy, dir, d.big ? 22 : 12, 1.3, S.rage ? FX.FIRE : FX.ICE);
    FX.star(e.x, cy, d.big ? 26 : 13, '#ffffff', 0.2);
    FX.ring(e.x, e.y, 4, 1.5, d.big ? 240 : 120, 0.3, S.rage ? '#ffb340' : '#9a8aff', 2);
    FX.puff(e.x, cy, d.big ? 50 : 26, S.rage ? '#ff6a1a' : '#9a6aff', 0.3);
    GM.splat(e.x + dir * 12, e.y, d.big ? 40 : 14, [...FX.INK, ...FX.BLOOD], d.big ? 22 : 10);
    Snd.kill();
    GM.hitstop(d.big ? 0.2 : 0.07); GM.addTrauma(d.big ? 0.8 : 0.16);
    if (d.big) { GM.slowmo(0.3, d.boss ? 1.2 : 0.55); GM.whiteFlash(0.5); GM.punch(d.boss ? 1 : 0.7); }
    if (d.boss) {
      FX.label(e.x, e.y - e.bodyH - 10, '격파!', '#ffe27a', 2);
      // 쌍둥이는 둘 다 쓰러졌을 때 클리어 연출
      GM.dropItem(e.x - 10, e.y, 'meat', -40); GM.dropItem(e.x + 10, e.y, 'orb', 40);
    } else if (Math.random() < d.drop) GM.dropItem(e.x, e.y, undefined, dir * 30);
    if (GM.onKill) GM.onKill(e);
  }

  // ── 그리기 ──
  function drawWarn(c, x, y, col) {   // 공격 예고 표시
    x = Math.round(x); y = Math.round(y);
    c.fillStyle = 'rgba(14,4,26,0.85)'; c.fillRect(x - 4, y - 11, 9, 13);
    c.fillStyle = col; c.fillRect(x - 1, y - 9, 3, 6); c.fillRect(x - 1, y - 2, 3, 2);
  }
  GM.enemyShadow = function (c, e) { GM.shadow(c, e.x, e.y, e.hw * e.sc * 0.9 + 4, e.z); };
  GM.drawEnemy = function (c, e) {
    const sc = e.sc;
    const f = GM.frameFor(e.skin, e);
    let v = 'n';
    if (e.flash > 0) v = 'w';
    const tell = e.state === 'windup' && Math.floor(S.time * 18) % 2 === 0;
    let jx = 0, alpha = 1;
    if (e.state === 'hurt' && e.stun > 0.05) jx = (Math.floor(S.time * 40) & 1) ? 1 : -1;
    if (e.state === 'dead' && e.fade > 0) alpha = (Math.floor(S.time * 30) & 1) ? 0.3 : 1 - e.fade / 0.45;
    if (e.state === 'windup' && e.atk) {
      const reach = e.atk.reach || 40;
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.35 + 0.25 * Math.sin(S.time * 30);
      if (e.atk.kind === 'leap') Assets.glowAt(c, '#ff2a2a', Math.round(S.p.x - 30), Math.round(S.p.y - 8), 60, 16);
      else Assets.glowAt(c, '#ff2a2a', Math.round(e.x + e.dir * reach * 0.4 - reach * 0.6), Math.round(e.y - 8), Math.round(Math.max(30, reach) * 1.2), 16);
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    if (e.big && e.state !== 'dead') {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.4 + 0.15 * Math.sin(S.time * 5 + e.x) + (e.phase * 0.1);
      const gw = e.bodyH * 1.3;
      Assets.glowAt(c, e.type === 'lord' || e.phase === 2 ? '#ff2a1a' : e.def.skin === 'shadow' ? '#8a3aff' : '#9a3aff', Math.round(e.x - gw * 0.5), Math.round(e.y - e.z - gw * 0.95), Math.round(gw), Math.round(gw));
      c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
    }
    const sqv = e.sq || 0;
    GM.drawSprite(c, e.skin, v, e.anim, f, e.x + jx, e.y - e.z, e.dir, alpha, { outline: true, amb: 0.1, lit: BG.lightAt(e.x, e.y - e.z - e.bodyH * 0.5), sx: 1 + (e.big ? 0.05 : 0.12) * sqv, sy: 1 - (e.big ? 0.05 : 0.12) * sqv });
    if (tell) GM.drawSprite(c, e.skin, 'r', e.anim, f, e.x + jx, e.y - e.z, e.dir, 0.36);
    // 방패 표시
    if (e.def.shield && e.state !== 'dead') {
      const on = e.guardUp, bf = e.blockFlash > 0; if (bf) e.blockFlash -= 0.016;
      const sx = Math.round(e.x + e.dir * (e.hw + 3)), top = Math.round(e.y - e.z - e.bodyH * 0.92), h = Math.round(e.bodyH * 0.7);
      if (on) {
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = bf ? 0.9 : 0.35 + 0.1 * Math.sin(S.time * 8);
        c.fillStyle = bf ? '#ffffff' : '#6aa8ff'; c.fillRect(sx - (e.dir > 0 ? 0 : 2), top + 2, 3, h);
        Assets.glowAt(c, '#6aa8ff', sx - 10, top + h / 2 - 12, 20, 24);
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
        c.fillStyle = '#9ac8ff'; c.fillRect(sx - (e.dir > 0 ? 0 : 2), top + 2, 1, h);
      } else if (e.breakT > 0 && Math.floor(S.time * 10) % 2 === 0) drawWarn(c, e.x, e.y - e.bodyH - 6, '#ffe27a');
    }
    if (e.state === 'windup') drawWarn(c, e.x, e.y - e.bodyH - 6 - (Math.floor(S.time * 20) & 1), '#ff3a3a');
  };
})();
