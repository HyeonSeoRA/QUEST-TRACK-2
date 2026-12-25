'use strict';
// 전투 화면 위 글자와 막대 (체력, 기력, 물약, 보스 체력)
const HUD = {
  // 테두리가 있는 막대 (위쪽 밝은 줄, 아래 그림자, 끝의 반짝임)
  bar(u, x, y, w, h, frac, lag, col, colHi, lagCol = '#f0e0b0') {
    x = Math.round(x); y = Math.round(y); w = Math.round(w);
    u.fillStyle = '#050208'; u.fillRect(x - 2, y - 2, w + 4, h + 4);
    u.fillStyle = '#5a4434'; u.fillRect(x - 1, y - 1, w + 2, 1); u.fillRect(x - 1, y + h, w + 2, 1);
    u.fillStyle = '#3a2a22'; u.fillRect(x - 1, y, 1, h); u.fillRect(x + w, y, 1, h);
    u.fillStyle = '#140c10'; u.fillRect(x, y, w, h);
    if (lag > frac) { u.fillStyle = lagCol; u.fillRect(x, y, Math.round(w * U.clamp(lag, 0, 1)), h); }
    const fw = Math.round(w * U.clamp(frac, 0, 1));
    if (fw > 0) {
      const g = u.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, colHi); g.addColorStop(0.45, col); g.addColorStop(1, U.mix(col, '#000000', 0.45));
      u.fillStyle = g; u.fillRect(x, y, fw, h);
      u.fillStyle = 'rgba(255,255,255,0.35)'; u.fillRect(x, y, fw, 1);
      if (fw > 3) { u.fillStyle = 'rgba(255,255,255,0.55)'; u.fillRect(x + fw - 2, y, 2, h); }
    }
  },
  // 작은 보석 장식
  gem(u, x, y, col = '#c8a060') {
    PX.poly(u, [x, y - 3, x + 3, y, x, y + 3, x - 3, y], '#050208');
    PX.poly(u, [x, y - 2, x + 2, y, x, y + 2, x - 2, y], col);
  },
  flask(u, x, y, full) {
    PX.rect(u, x + 2, y, 3, 2, full ? '#c8b090' : '#4a4048');
    PX.rect(u, x + 1, y + 2, 5, 1, '#3a2a20');
    PX.rect(u, x, y + 3, 7, 6, full ? '#ff8a30' : '#2a2028');
    if (full) { PX.rect(u, x + 1, y + 4, 2, 2, '#ffd890'); PX.rect(u, x, y + 8, 7, 1, '#c85a1a'); }
    else PX.rect(u, x, y + 8, 7, 1, '#1a1418');
  },
  emberIcon(u, x, y, t = 0) {
    const f = Math.sin(t * 0.2) > 0 ? 1 : 0;
    PX.poly(u, [x, y + 8, x + 6, y + 8, x + 5, y + 3, x + 3, y - f, x + 1, y + 3], '#ff7a20');
    PX.poly(u, [x + 1.5, y + 8, x + 4.5, y + 8, x + 4, y + 5, x + 3, y + 3, x + 2, y + 5], '#ffe080');
  },
  player(u, p, t) {
    // 직업 초상화
    const fx = 10, fy = 8, fs = 38;
    u.fillStyle = '#050208'; u.fillRect(fx - 2, fy - 2, fs + 4, fs + 4);
    u.fillStyle = '#5a4434'; u.fillRect(fx - 1, fy - 1, fs + 2, fs + 2);
    const bg = u.createLinearGradient(0, fy, 0, fy + fs);
    bg.addColorStop(0, '#1a1018'); bg.addColorStop(1, U.mix(p.C.col, '#100810', 0.75));
    u.fillStyle = bg; u.fillRect(fx, fy, fs, fs);
    u.save(); u.beginPath(); u.rect(fx, fy, fs, fs); u.clip();
    const d = SPR[p.spr].anims.idle;
    drawSprite(u, p.spr, 'idle', Math.floor(t / 6) % d.frames, fx + fs / 2, fy + 5 + (p.C.ph || 45), 1, 1, p.hp <= 0 ? { alpha: 0.4 } : {});
    u.restore();
    for (const [gx, gy] of [[fx - 1, fy - 1], [fx + fs, fy - 1], [fx - 1, fy + fs], [fx + fs, fy + fs]]) HUD.gem(u, gx, gy, '#c8a060');
    // 막대
    const bx = fx + fs + 8;
    const hpW = p.maxHp * 0.26, stW = p.maxSt * 1.0;
    HUD.bar(u, bx, 10, hpW, 7, p.hp / p.maxHp, p.hpLag / p.maxHp, p.hp < p.maxHp * 0.3 && (t >> 4) % 2 ? '#d02a2a' : '#a41c22', '#ff7a6a');
    HUD.bar(u, bx, 23, stW, 4, Math.max(0, p.st) / p.maxSt, 0, p.st < 15 ? '#6a7a3a' : '#2f8a48', '#8ae09a');
    for (let i = 0; i < p.maxFlasks; i++) HUD.flask(u, bx + i * 10, 33, i < p.flasks);
    // 직업 기술 (Q) 아이콘
    const qx = bx + Math.max(p.maxFlasks, 3) * 10 + 8, qy = 32, qs = 12;
    const ready = p.cskillCD <= 0;
    u.fillStyle = '#050208'; u.fillRect(qx - 1, qy - 1, qs + 2, qs + 2);
    u.fillStyle = ready ? U.mix(p.C.col, '#000000', 0.3) : '#2a2026'; u.fillRect(qx, qy, qs, qs);
    if (!ready) { const k = p.cskillCD / p.C.skill.cd; u.fillStyle = 'rgba(0,0,0,0.55)'; u.fillRect(qx, qy, qs, Math.round(qs * k)); }
    Txt.draw(u, 'Q', qx + qs / 2, qy + 1, { size: 10, color: ready ? '#ffffff' : '#8a7a7a', align: 'center' });
    if (ready && (t >> 3) % 6 === 0) { u.fillStyle = 'rgba(255,255,255,0.5)'; u.fillRect(qx, qy, qs, 1); }
    Txt.draw(u, p.C.name + ' · ' + p.wpn.name, bx, 47, { size: 10, color: '#a89a8a' });
    Object.keys(p.rel || {}).forEach((id, i) => drawRelic(u, bx + Txt.width(u, p.C.name + ' · ' + p.wpn.name, 10) + 12 + i * 13, 53, id, 0.8));
  },
  boss(u, b, name, t) {
    const { W, H } = CFG;
    const w = 380, x = Math.round(W / 2 - w / 2), y = H - 20;
    // 이름판
    const nw = Txt.width(u, name, 12);
    u.fillStyle = 'rgba(0,0,0,0.55)'; u.fillRect(W / 2 - nw / 2 - 14, y - 18, nw + 28, 14);
    u.fillStyle = '#8a6a4a'; u.fillRect(W / 2 - nw / 2 - 40, y - 11, 24, 1); u.fillRect(W / 2 + nw / 2 + 16, y - 11, 24, 1);
    HUD.gem(u, W / 2 - nw / 2 - 42, y - 11, '#c8a060'); HUD.gem(u, W / 2 + nw / 2 + 42, y - 11, '#c8a060');
    Txt.draw(u, name, W / 2, y - 17, { size: 12, color: '#efe2c8', align: 'center', outline: '#0a0608' });
    if (b.dmgShown > 0 && b.dmgT > 0) Txt.draw(u, String(b.dmgShown), x + w, y - 15, { size: 10, color: '#f0e0b0', align: 'right', outline: '#0a0608', alpha: Math.min(1, b.dmgT / 20) });
    HUD.bar(u, x, y, w, 6, b.hp / b.maxHp, b.hpLag / b.maxHp, b.phase >= 2 ? '#9a1a3a' : '#8a1c1c', b.phase >= 2 ? '#ff6a8a' : '#e0604a');
    // 2페이즈 눈금과 양 끝 장식
    u.fillStyle = '#050208'; u.fillRect(x + w / 2, y - 1, 1, 8);
    HUD.gem(u, x - 6, y + 3, b.phase >= 2 ? '#ff6a6a' : '#c8a060'); HUD.gem(u, x + w + 6, y + 3, b.phase >= 2 ? '#ff6a6a' : '#c8a060');
  },
  embers(u, n, t, gain) {
    const { W, H } = CFG;
    const s = String(Math.floor(n));
    const tw = Txt.width(u, s, 12);
    const x = W - 16 - tw;
    HUD.emberIcon(u, x - 12, H - 22, t);
    Txt.draw(u, s, x, H - 23, { size: 12, color: '#f0d8a0', outline: '#0a0608' });
    if (gain > 0) Txt.draw(u, '+' + Math.floor(gain), W - 16, H - 36, { size: 10, color: '#ffc870', align: 'right', outline: '#0a0608' });
  },
  // 큰 글자 띠 (쓰러졌을 때, 이겼을 때, 보스 등장)
  banner(u, text, sub, col, a, size = 30) {
    const { W, H } = CFG;
    if (a <= 0) return;
    const y = Math.round(H * 0.42);
    u.globalAlpha = a * 0.75;
    u.fillStyle = '#000000'; u.fillRect(0, y - 14, W, size + 28 + (sub ? 14 : 0));
    u.globalAlpha = a * 0.35;
    u.fillRect(0, y - 20, W, 6); u.fillRect(0, y + size + 20 + (sub ? 14 : 0), W, 6);
    u.globalAlpha = 1;
    Txt.draw(u, text, W / 2, y, { size, color: col, align: 'center', outline: '#0a0406', od: 2, alpha: a });
    if (sub) Txt.draw(u, sub, W / 2, y + size + 6, { size: 12, color: '#b8a898', align: 'center', alpha: a });
  },
  bossTitle(u, name, title, a) {
    const { W, H } = CFG;
    if (a <= 0) return;
    const y = Math.round(H * 0.68);
    Txt.draw(u, title, W / 2, y - 16, { size: 10, color: '#a89888', align: 'center', alpha: a, outline: '#000' });
    Txt.draw(u, name, W / 2, y, { size: 30, color: '#e8d8b8', align: 'center', alpha: a, outline: '#0a0406', od: 2 });
    u.globalAlpha = a;
    const lw = Math.round(Txt.width(u, name, 30) / 2 + 20);
    u.fillStyle = '#8a7050';
    u.fillRect(W / 2 - lw - 60, y + 16, 60, 1); u.fillRect(W / 2 + lw, y + 16, 60, 1);
    PX.rect(u, W / 2 - lw - 2, y + 15, 3, 3, '#c8a060'); PX.rect(u, W / 2 + lw - 1, y + 15, 3, 3, '#c8a060');
    u.globalAlpha = 1;
  },
  panel(u, x, y, w, h, a = 0.88) {
    u.globalAlpha = a;
    u.fillStyle = '#0a070c'; u.fillRect(x, y, w, h);
    u.globalAlpha = 1;
    u.fillStyle = '#4a3a42'; u.fillRect(x, y, w, 1); u.fillRect(x, y + h - 1, w, 1); u.fillRect(x, y, 1, h); u.fillRect(x + w - 1, y, 1, h);
    u.fillStyle = '#8a6a4a';
    for (const [cx, cy] of [[x, y], [x + w - 2, y], [x, y + h - 2], [x + w - 2, y + h - 2]]) u.fillRect(cx, cy, 2, 2);
  },
};
