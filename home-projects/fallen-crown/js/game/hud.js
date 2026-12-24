'use strict';
// 전투 화면 위 글자와 막대 (체력, 기력, 물약, 보스 체력)
const HUD = {
  bar(u, x, y, w, h, frac, lag, col, colHi, lagCol = '#e8d8a0') {
    x = Math.round(x); y = Math.round(y); w = Math.round(w);
    u.fillStyle = '#05030a'; u.fillRect(x - 2, y - 2, w + 4, h + 4);
    u.fillStyle = '#3a3040'; u.fillRect(x - 1, y - 1, w + 2, h + 2);
    u.fillStyle = '#120c14'; u.fillRect(x, y, w, h);
    if (lag > frac) { u.fillStyle = lagCol; u.fillRect(x, y, Math.round(w * U.clamp(lag, 0, 1)), h); }
    const fw = Math.round(w * U.clamp(frac, 0, 1));
    u.fillStyle = col; u.fillRect(x, y, fw, h);
    u.fillStyle = colHi; u.fillRect(x, y, fw, 1);
    u.fillStyle = 'rgba(0,0,0,0.3)'; u.fillRect(x, y + h - 1, fw, 1);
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
    const hpW = p.maxHp * 0.24, stW = p.maxSt * 0.95;
    HUD.bar(u, 14, 12, hpW, 5, p.hp / p.maxHp, p.hpLag / p.maxHp, '#a41c22', '#e0504a');
    HUD.bar(u, 14, 22, stW, 3, Math.max(0, p.st) / p.maxSt, 0, p.st < 15 ? '#6a7a3a' : '#3a8a4a', '#7ad08a');
    for (let i = 0; i < p.maxFlasks; i++) HUD.flask(u, 14 + i * 10, 31, i < p.flasks);
    Txt.draw(u, p.wpn.name, 14, 44, { size: 10, color: '#a89a8a' });
    Object.keys(p.rel || {}).forEach((id, i) => drawRelic(u, Txt.width(u, p.wpn.name, 10) + 26 + i * 13, 50, id, 0.8));
  },
  boss(u, b, name, t) {
    const { W, H } = CFG;
    const w = 300, x = Math.round(W / 2 - w / 2), y = H - 20;
    Txt.draw(u, name, x, y - 14, { size: 12, color: '#e8dcc8', outline: '#0a0608' });
    if (b.dmgShown > 0 && b.dmgT > 0) Txt.draw(u, String(b.dmgShown), x + w, y - 13, { size: 10, color: '#f0e0b0', align: 'right', outline: '#0a0608', alpha: Math.min(1, b.dmgT / 20) });
    HUD.bar(u, x, y, w, 4, b.hp / b.maxHp, b.hpLag / b.maxHp, b.phase >= 2 ? '#8a1a3a' : '#8a1c1c', b.phase >= 2 ? '#d04a7a' : '#d0503a');
    // 2페이즈 표시 눈금
    u.fillStyle = '#05030a'; u.fillRect(x + w / 2, y - 1, 1, 6);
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
