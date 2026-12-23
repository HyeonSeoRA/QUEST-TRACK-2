'use strict';
// 사람 모양 인형 그리기 — 관절 위치를 계산해서 도트로 그려요.
// 기사(플레이어)와 마지막 보스(무너진 왕)가 이 인형을 같이 써요. 오른쪽을 보는 모습으로 그리고, 필요하면 뒤집어요.
const Rig = (() => {
  const D = Math.PI / 180;
  // 두 마디 팔/다리의 굽은 관절 위치 (bend: +1/-1 굽는 방향)
  function ik(ax, ay, bx, by, l1, l2, bend) {
    let dx = bx - ax, dy = by - ay, d = Math.hypot(dx, dy);
    const maxd = l1 + l2 - 0.01;
    if (d > maxd) { bx = ax + dx / d * maxd; by = ay + dy / d * maxd; dx = bx - ax; dy = by - ay; d = maxd; }
    if (d < 0.01) d = 0.01;
    const a = Math.atan2(dy, dx);
    const cosA = U.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const ang = a + Math.acos(cosA) * bend;
    return { x: ax + Math.cos(ang) * l1, y: ay + Math.sin(ang) * l1, ex: bx, ey: by };
  }
  // 회전 (구르기 할 때 몸 전체를 돌려요)
  function rot(p, cx, cy, a) {
    if (!a) return p;
    const s = Math.sin(a), c = Math.cos(a), x = p.x - cx, y = p.y - cy;
    return { x: cx + x * c - y * s, y: cy + x * s + y * c };
  }

  // 무기 그리기: (hx,hy) 손잡이 위치, ang 방향, k 크기 배율
  function weapon(c, hx, hy, ang, look, k = 1, glowOn = false) {
    const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx;
    const L = look.len * k;
    const P = t => [hx + dx * t, hy + dy * t];
    const col = look.col || ['#4a4e5a', '#9aa0b0', '#e8ecf4'];
    switch (look.type) {
      case 'sword': case 'greatsword': case 'kingsword': case 'dagger': {
        const wB = (look.w || 1.5) * k;
        const [bx0, by0] = P(2 * k), [tx, ty] = P(L), [px, py] = P(-3 * k);
        PX.line(c, hx, hy, px, py, look.grip || '#3a2418', Math.max(1, Math.round(1.4 * k)));
        PX.circle(c, px, py, 1.2 * k, look.gold || '#c8a040');
        PX.blade(c, bx0, by0, tx - dx * 2 * k, ty - dy * 2 * k, wB, wB * 0.8, col[1]);
        PX.poly(c, [tx - dx * 3 * k + nx * wB * 0.8, ty - dy * 3 * k + ny * wB * 0.8, tx, ty, tx - dx * 3 * k - nx * wB * 0.8, ty - dy * 3 * k - ny * wB * 0.8], col[1]);
        PX.line(c, bx0 + nx * wB * 0.5, by0 + ny * wB * 0.5, tx - dx * 2 * k, ty - dy * 2 * k, col[2]);
        if (wB >= 2) PX.line(c, bx0 - nx * wB * 0.6, by0 - ny * wB * 0.6, tx - dx * 3 * k - nx * wB * 0.5, ty - dy * 3 * k - ny * wB * 0.5, col[0]);
        if (look.rune && glowOn) {
          for (let t = 5 * k; t < L - 4 * k; t += 3 * k) { const [rx, ry] = P(t); PX.rect(c, rx, ry, 1, 1, look.rune); Spr.glow(rx, ry, 0.6, look.rune, 0, 0); }
        }
        const gw = (look.guard || 4) * k;
        PX.line(c, hx + dx * 2 * k + nx * gw, hy + dy * 2 * k + ny * gw, hx + dx * 2 * k - nx * gw, hy + dy * 2 * k - ny * gw, look.gold || '#8a7040', Math.max(1, Math.round(1.3 * k)));
        break;
      }
      case 'halberd': {
        const [bx, by] = P(-L * 0.28), [tx, ty] = P(L);
        PX.line(c, bx, by, tx, ty, look.shaft || '#4a3226', Math.max(1, Math.round(1.6 * k)));
        const [ax, ay] = P(L * 0.8);
        // 도끼날
        PX.poly(c, [ax + nx * 1 * k, ay + ny * 1 * k, ax + dx * 9 * k + nx * 2 * k, ay + dy * 9 * k + ny * 2 * k,
          ax + dx * 11 * k + nx * 8 * k, ay + dy * 11 * k + ny * 8 * k, ax + dx * 2 * k + nx * 9 * k, ay + dy * 2 * k + ny * 9 * k,
          ax - dx * 2 * k + nx * 4 * k, ay - dy * 2 * k + ny * 4 * k], col[1]);
        PX.line(c, ax + dx * 11 * k + nx * 8 * k, ay + dy * 11 * k + ny * 8 * k, ax + dx * 2 * k + nx * 9 * k, ay + dy * 2 * k + ny * 9 * k, col[2]);
        // 뒤 갈고리
        PX.poly(c, [ax + dx * 3 * k, ay + dy * 3 * k, ax + dx * 1 * k - nx * 5 * k, ay + dy * 1 * k - ny * 5 * k, ax + dx * 6 * k, ay + dy * 6 * k], col[0]);
        // 창끝
        PX.blade(c, tx - dx * 2 * k, ty - dy * 2 * k, tx + dx * 7 * k, ty + dy * 7 * k, 1.4 * k, 0.3, col[2]);
        break;
      }
      case 'staff': {
        const [bx, by] = P(-L * 0.35), [tx, ty] = P(L);
        PX.line(c, bx, by, tx, ty, look.shaft || '#3a2a1e', Math.max(1, Math.round(1.4 * k)));
        // 꼬인 머리
        PX.line(c, tx, ty, tx + nx * 3 * k - dx * 2 * k, ty + ny * 3 * k - dy * 2 * k, look.shaft || '#3a2a1e');
        PX.line(c, tx, ty, tx - nx * 3 * k - dx * 2 * k, ty - ny * 3 * k - dy * 2 * k, look.shaft || '#3a2a1e');
        PX.circle(c, tx + dx * 2 * k, ty + dy * 2 * k, 2.2 * k, look.gem || '#7aff6a');
        PX.circle(c, tx + dx * 2 * k - 0.6, ty + dy * 2 * k - 0.6, 0.9 * k, '#eaffd8');
        Spr.glow(tx + dx * 2 * k, ty + dy * 2 * k, 2.2 * k, look.gem || '#7aff6a', 30 * k, 0.5);
        break;
      }
      case 'hammer': {
        const [bx, by] = P(-3 * k), [tx, ty] = P(L);
        PX.line(c, bx, by, tx, ty, look.shaft || '#3a2a22', Math.max(1, Math.round(1.6 * k)));
        const hw = 5 * k, hl = 4.5 * k;
        PX.poly(c, [tx + nx * hw - dx * hl, ty + ny * hw - dy * hl, tx + nx * hw + dx * hl, ty + ny * hw + dy * hl,
          tx - nx * hw * 0.6 + dx * hl, ty - ny * hw * 0.6 + dy * hl, tx - nx * hw * 0.6 - dx * hl, ty - ny * hw * 0.6 - dy * hl], col[1]);
        PX.line(c, tx + nx * hw - dx * hl, ty + ny * hw - dy * hl, tx + nx * hw + dx * hl, ty + ny * hw + dy * hl, col[2]);
        PX.circle(c, tx + nx * hw * 0.2, ty + ny * hw * 0.2, 1.4 * k, look.gold || '#d8b050');
        break;
      }
      case 'claw': {
        for (let i = -1; i <= 1; i++) {
          const sx = hx + nx * i * 1.5 * k, sy = hy + ny * i * 1.5 * k;
          const a2 = ang + i * 0.18;
          PX.line(c, sx, sy, sx + Math.cos(a2) * L, sy + Math.sin(a2) * L, col[1]);
          PX.rect(c, sx + Math.cos(a2) * L, sy + Math.sin(a2) * L, 1, 1, col[2]);
        }
        PX.circle(c, hx, hy, 1.8 * k, look.grip || '#4a3a30');
        break;
      }
    }
  }

  // 사람 인형. pose 는 관절 목표, look 은 색과 생김새
  // pose: crouch, lean, fx,fy(앞발) bx,by(뒷발), hand(무기 손 위치) wAng, back(뒷손 위치), guardUp, rot, cape, head
  function human(c, pose, look, k = 1) {
    const col = look.col;
    const hipY = (-13 + (pose.crouch || 0)) * k;
    const lean = pose.lean || 0;
    const cxr = 0, cyr = -8 * k, ra = pose.rot || 0;
    const R0 = p => rot(p, cxr, cyr, ra);
    const hip = R0({ x: (pose.hipX || 0) * k, y: hipY });
    const neck = R0({ x: hip.x + Math.sin(lean) * 10 * k, y: hip.y - Math.cos(lean) * 10 * k });
    const head = R0({ x: (pose.hipX || 0) * k + Math.sin(lean) * 14 * k + (pose.headX || 0) * k, y: hipY - Math.cos(lean) * 14.5 * k });
    const shF = { x: neck.x + 1 * k, y: neck.y + 1.5 * k }, shB = { x: neck.x - 1 * k, y: neck.y + 1.5 * k };
    const fF = R0({ x: (pose.fx || 3) * k, y: (pose.fy || 0) * k }), fB = R0({ x: (pose.bx || -3) * k, y: (pose.by || 0) * k });
    const legL = 6.6 * k;
    const kneeF = ik(hip.x + 1 * k, hip.y, fF.x, fF.y, legL, legL, -1);
    const kneeB = ik(hip.x - 1 * k, hip.y, fB.x, fB.y, legL, legL, -1);
    const armL = 5 * k;
    const hF = pose.hand ? R0({ x: pose.hand.x * k, y: pose.hand.y * k }) : { x: shF.x + 5 * k, y: shF.y + 6 * k };
    const hB = pose.back ? R0({ x: pose.back.x * k, y: pose.back.y * k }) : { x: shB.x + 3 * k, y: shB.y + 7 * k };
    const elF = ik(shF.x, shF.y, hF.x, hF.y, armL, armL, 1);
    const elB = ik(shB.x, shB.y, hB.x, hB.y, armL, armL, 1);
    const wAng = (pose.wAng || 0) + ra;

    // 망토 (뒤로 휘날려요)
    if (look.cape) {
      const cl = (pose.cape || 0), sway = Math.sin((pose.t || 0) * 0.08) * 1.2;
      const top1 = { x: neck.x - 2 * k, y: neck.y + 1 * k }, top2 = { x: neck.x + 1 * k, y: neck.y + 1 * k };
      const len = (look.capeLen || 15) * k;
      const bx = top1.x - (3 + cl * 7 + sway) * k, by = top1.y + len - cl * 5 * k;
      const pts = [top2.x, top2.y, top1.x, top1.y, bx - 2 * k, by - 1 * k];
      // 찢어진 끝자락
      const nTeeth = 4;
      for (let i = 0; i <= nTeeth; i++) {
        const t = i / nTeeth;
        const ex = U.lerp(bx - 2 * k, hip.x + 1 * k - cl * 2 * k, t), ey = U.lerp(by, hip.y + 6 * k - cl * 2 * k, t);
        pts.push(ex, ey + (i % 2 ? -2 * k : 0));
      }
      PX.poly(c, pts, look.capeCol[0]);
      PX.line(c, top1.x, top1.y + 1, bx - 1 * k, by - 2 * k, look.capeCol[1]);
    }
    // 뒷다리, 뒷팔
    PX.limb(c, hip.x - 1 * k, hip.y, kneeB.x, kneeB.y, 1.9 * k, 1.6 * k, col.dark);
    PX.limb(c, kneeB.x, kneeB.y, kneeB.ex, kneeB.ey - 1 * k, 1.6 * k, 1.4 * k, col.dark);
    PX.rect(c, kneeB.ex - 1 * k, kneeB.ey - 2 * k, 4 * k, 2 * k, col.boot);
    const shieldFront = pose.guardUp;
    if (!shieldFront) drawBackArm();
    function drawBackArm() {
      PX.limb(c, shB.x, shB.y, elB.x, elB.y, 1.5 * k, 1.3 * k, shieldFront ? col.mid : col.dark);
      PX.limb(c, elB.x, elB.y, elB.ex, elB.ey, 1.3 * k, 1.2 * k, shieldFront ? col.mid : col.dark);
      if (look.dual && look.weapon && !pose.noWeapon) weapon(c, elB.ex, elB.ey, (pose.wAng2 != null ? pose.wAng2 + ra : wAng + 0.5), look.weapon, k);
      if (look.shield) {
        const sx = elB.ex + (shieldFront ? 1 * k : -1 * k), sy = elB.ey - 1 * k;
        const sw = look.shield.w * k, sh = look.shield.h * k;
        const sc = look.shield.col;
        PX.poly(c, [sx - sw / 2, sy - sh / 2, sx + sw / 2, sy - sh / 2, sx + sw / 2, sy + sh * 0.2, sx, sy + sh / 2 + 1 * k, sx - sw / 2, sy + sh * 0.2], sc[0]);
        PX.poly(c, [sx - sw / 2 + 1 * k, sy - sh / 2 + 1 * k, sx + sw / 2 - 1 * k, sy - sh / 2 + 1 * k, sx + sw / 2 - 1 * k, sy + sh * 0.15, sx, sy + sh / 2 - 0.5 * k, sx - sw / 2 + 1 * k, sy + sh * 0.15], sc[1]);
        PX.line(c, sx, sy - sh / 2 + 2 * k, sx, sy + sh / 2 - 2 * k, sc[2]);
        PX.line(c, sx - sw / 2 + 2 * k, sy - sh * 0.15, sx + sw / 2 - 2 * k, sy - sh * 0.15, sc[2]);
      }
    }
    // 몸통
    const tw = 3.6 * k;
    PX.blade(c, hip.x, hip.y + 1 * k, neck.x, neck.y + 1 * k, tw * 0.9, tw, col.mid);
    // 가슴판 밝은 면
    PX.blade(c, hip.x + Math.cos(lean) * 1.2 * k, hip.y - 1 * k, neck.x + Math.cos(lean) * 1.2 * k, neck.y + 2 * k, tw * 0.35, tw * 0.45, col.light);
    // 허리띠와 겉옷
    PX.blade(c, hip.x, hip.y - 1 * k, hip.x + Math.sin(lean) * 2 * k, hip.y - 3 * k, tw * 1.05, tw * 1.05, col.cloth[0]);
    PX.poly(c, [hip.x - tw, hip.y - 1 * k, hip.x + tw, hip.y - 1 * k, hip.x + tw + 1 * k, hip.y + 5 * k, hip.x - tw - 1 * k, hip.y + 5 * k], col.cloth[0]);
    PX.line(c, hip.x - tw + 1 * k, hip.y + 1 * k, hip.x + tw - 1 * k, hip.y + 1 * k, col.cloth[1]);
    if (look.belt) PX.rect(c, hip.x - 1 * k, hip.y - 2 * k, 2 * k, 2 * k, look.belt);
    // 앞다리
    PX.limb(c, hip.x + 1 * k, hip.y, kneeF.x, kneeF.y, 2 * k, 1.7 * k, col.mid);
    PX.limb(c, kneeF.x, kneeF.y, kneeF.ex, kneeF.ey - 1 * k, 1.7 * k, 1.5 * k, col.mid);
    PX.rect(c, kneeF.x - 1 * k, kneeF.y - 1 * k, 2 * k, 2 * k, col.light);
    PX.rect(c, kneeF.ex - 1 * k, kneeF.ey - 2 * k, 4 * k, 2 * k, col.boot);
    // 머리 (투구)
    const hx = head.x, hy = head.y;
    if (look.helm === 'king') {
      PX.circle(c, hx, hy, 3.6 * k, col.mid);
      PX.rect(c, hx - 3 * k, hy - 1 * k, 6.5 * k, 4 * k, col.mid);
      PX.rect(c, hx + 0.5 * k, hy - 0.5 * k, 3.5 * k, 1 * k, '#120a10');
      Spr.glow(hx + 2.5 * k, hy, 0.8 * k, look.eye || '#ffd070', 10 * k, 0.4);
      PX.rect(c, hx - 2.5 * k, hy - 3.6 * k, 5 * k, 1 * k, col.light);
      // 왕관
      if (!pose.noCrown) {
        const cr = look.crown || '#d8b050';
        PX.rect(c, hx - 3.5 * k, hy - 5 * k, 7 * k, 1.6 * k, cr);
        for (let i = 0; i < 4; i++) PX.rect(c, hx - 3.5 * k + i * 2.2 * k, hy - 7 * k - (i % 2) * 1 * k, 1 * k, 2.2 * k + (i % 2) * k, cr);
        PX.rect(c, hx - 0.5 * k, hy - 5 * k, 1 * k, 1 * k, look.gem || '#ff4060');
        Spr.glow(hx, hy - 4.5 * k, 0.8 * k, look.gem || '#ff4060', 8 * k, 0.4);
      }
    } else {
      PX.circle(c, hx, hy, 3.4 * k, col.mid);
      PX.rect(c, hx - 3 * k, hy, 6.4 * k, 3.4 * k, col.mid);
      PX.rect(c, hx - 1.5 * k, hy - 3 * k, 3 * k, 1 * k, col.light);
      PX.rect(c, hx + 1 * k, hy - 0.5 * k, 2.6 * k, 1 * k, '#0a0608');
      Spr.glow(hx + 2.4 * k, hy, 0.6, look.eye || '#ffb050', 0, 0);
      // 깃털 장식
      if (look.plume) PX.poly(c, [hx - 1 * k, hy - 3 * k, hx - 6 * k, hy - 5 * k - (pose.cape || 0) * k, hx - 7 * k, hy - 2 * k, hx - 2 * k, hy - 1 * k], look.plume);
    }
    // 앞팔 + 무기 (방패를 든 경우 방패가 앞에 와요)
    if (shieldFront) drawBackArm();
    if (pose.wBehind && look.weapon) weapon(c, hF.x, hF.y, wAng, look.weapon, k, pose.wGlow);
    PX.limb(c, shF.x, shF.y, elF.x, elF.y, 1.6 * k, 1.4 * k, col.mid);
    PX.limb(c, elF.x, elF.y, elF.ex, elF.ey, 1.4 * k, 1.3 * k, col.light);
    PX.circle(c, shF.x, shF.y - 0.5 * k, 2.1 * k, col.light);
    if (pose.flask) {
      PX.rect(c, elF.ex - 1 * k, elF.ey - 3 * k, 2 * k, 3 * k, '#ff9a30');
      Spr.glow(elF.ex, elF.ey - 2 * k, 1.2 * k, '#ffb050', 34, 0.7);
    }
    if (!pose.wBehind && look.weapon && !pose.noWeapon) weapon(c, hF.x, hF.y, wAng, look.weapon, k, pose.wGlow);
    PX.circle(c, elF.ex, elF.ey, 1.2 * k, col.dark);
    return { hand: hF, head, hip, neck };
  }

  return { ik, rot, weapon, human, D };
})();
