// 보스 그림 — 몸집이 크고 부위가 따로 움직여서, 도형을 쌓아 그린다
(function () {
  const px = XS.px, K = '#1a1423';
  const A = XS.bossArt = {};

  // 까악 대왕: 왕관 쓴 큰 까마귀. (x, y) 는 몸 가운데
  A.crowking = function (g, x, y, t, o) {
    o = o || {};
    const C = c => (o.flash ? '#ffffff' : c);
    const flap = Math.sin(t * (o.fast ? 16 : 9));
    x = Math.round(x); y = Math.round(y);
    // 뒤 날개
    px.tri(g, x + 2, y - 4, x + 36, y - 6 - 22 * flap, x + 26, y + 8, C(K));
    px.tri(g, x + 4, y - 3, x + 32, y - 6 - 18 * flap, x + 24, y + 5, C('#221c30'));
    // 꼬리
    px.tri(g, x + 16, y + 2, x + 40, y + 2, x + 36, y + 16, C(K));
    px.tri(g, x + 18, y + 4, x + 37, y + 4, x + 34, y + 13, C('#2a2438'));
    // 몸
    px.ellO(g, x + 4, y + 2, 20, 13, C('#2a2438'), C(K));
    px.ell(g, x - 2, y + 7, 12, 6, C('#3e3654'));
    // 머리
    px.ellO(g, x - 17, y - 8, 10, 9, C('#2a2438'), C(K));
    // 부리
    px.tri(g, x - 25, y - 11, x - 41, y - 4, x - 25, y, C(K));
    px.tri(g, x - 25, y - 9, x - 38, y - 4, x - 25, y - 5, C('#ffd44f'));
    px.tri(g, x - 25, y - 4, x - 36, y - 4, x - 25, y - 1, C('#dd962a'));
    // 눈
    px.rect(g, x - 22, y - 13, 5, 4, C(K));
    px.rect(g, x - 21, y - 12, 3, 3, C(o.angry ? '#ff5a3c' : '#d83a48'));
    px.rect(g, x - 21, y - 12, 1, 1, C('#ffffff'));
    px.rect(g, x - 24, y - 15, 7, 1, C(K));
    // 왕관
    px.rect(g, x - 24, y - 21, 14, 4, C(K));
    px.rect(g, x - 23, y - 20, 12, 3, C('#ffd44f'));
    for (let i = 0; i < 3; i++) {
      px.tri(g, x - 23 + i * 5, y - 20, x - 20 + i * 5, y - 20, x - 22 + i * 5, y - 26, C('#ffd44f'));
      px.rect(g, x - 22 + i * 5, y - 19, 1, 1, C('#d83a48'));
    }
    // 앞 날개
    px.tri(g, x - 4, y - 2, x + 30, y - 2 + 20 * flap, x + 18, y + 10, C(K));
    px.tri(g, x - 2, y - 1, x + 27, y - 1 + 17 * flap, x + 17, y + 8, C('#3e3654'));
    // 발
    px.rect(g, x - 2, y + 15, 2, 4, C('#dd962a')); px.rect(g, x + 6, y + 15, 2, 4, C('#dd962a'));
    px.rect(g, x - 4, y + 18, 5, 1, C('#dd962a')); px.rect(g, x + 4, y + 18, 5, 1, C('#dd962a'));
  };

  // 눈거인 블리자: 땅에 선 세 덩이 눈사람 거인. (x, gy) 는 발밑
  A.golem = function (g, x, gy, t, o) {
    o = o || {};
    const C = c => (o.flash ? '#ffffff' : c);
    x = Math.round(x); gy = Math.round(gy);
    const sway = Math.round(Math.sin(t * 1.6) * 2), arm = Math.sin(t * 2.2) * 5 + (o.raise ? -22 : 0);
    // 아래 덩이
    px.ellO(g, x, gy - 24, 32, 26, C('#f4f8ff'), C(K));
    px.ell(g, x + 9, gy - 16, 21, 17, C('#c4d2ee'));
    px.ell(g, x + 3, gy - 22, 21, 17, C('#f4f8ff'));
    // 가운데 덩이
    px.ellO(g, x + sway * 0.5, gy - 62, 23, 20, C('#f4f8ff'), C(K));
    px.ell(g, x + 7 + sway * 0.5, gy - 57, 14, 13, C('#c4d2ee'));
    px.ell(g, x + 2 + sway * 0.5, gy - 62, 15, 14, C('#f4f8ff'));
    // 가슴의 얼음 심장
    const beat = 0.5 + 0.5 * Math.sin(t * 5);
    px.tri(g, x - 6 + sway, gy - 60, x + 4 + sway, gy - 60, x - 1 + sway, gy - 70, C('#2c80c2'));
    px.tri(g, x - 6 + sway, gy - 60, x + 4 + sway, gy - 60, x - 1 + sway, gy - 51, C('#5cc8f2'));
    if (!o.flash) px.glow(g, x - 1 + sway, gy - 60, 9 + beat * 4, '#5cc8f2', 0.18);
    // 팔 (얼음 바위)
    px.ellO(g, x - 30 + sway, gy - 66 + arm, 9, 7, C('#84c8f0'), C(K));
    px.ellO(g, x - 40 + sway, gy - 56 + arm * 1.4, 8, 8, C('#c4ecff'), C(K));
    px.ellO(g, x + 28 + sway, gy - 66 - arm * 0.5, 8, 6, C('#5ca0dc'), C(K));
    // 머리
    const hx = x - 3 + sway, hy = gy - 96;
    px.ellO(g, hx, hy, 16, 14, C('#f4f8ff'), C(K));
    px.ell(g, hx + 5, hy + 4, 9, 8, C('#c4d2ee'));
    px.ell(g, hx + 1, hy, 10, 9, C('#f4f8ff'));
    // 얼음 왕관
    for (let i = 0; i < 4; i++) {
      const cx = hx - 11 + i * 7, ch = i % 2 ? 13 : 9;
      px.tri(g, cx - 3, hy - 11, cx + 3, hy - 11, cx, hy - 11 - ch, C(K));
      px.tri(g, cx - 2, hy - 11, cx + 2, hy - 11, cx, hy - 9 - ch, C(i % 2 ? '#c4ecff' : '#84c8f0'));
    }
    // 눈과 입
    px.rect(g, hx - 11, hy - 4, 6, 4, C(K)); px.rect(g, hx - 1, hy - 4, 6, 4, C(K));
    px.rect(g, hx - 10, hy - 3, 3, 2, C('#5cc8f2')); px.rect(g, hx, hy - 3, 3, 2, C('#5cc8f2'));
    px.line(g, hx - 12, hy - 7, hx - 6, hy - 5, C(K)); px.line(g, hx + 5, hy - 7, hx - 1, hy - 5, C(K));
    const mouth = o.mouth ? 6 : 2;
    px.rect(g, hx - 9, hy + 4, 13, mouth, C(K));
    if (o.mouth) px.rect(g, hx - 8, hy + 5, 11, mouth - 2, C('#2c80c2'));
    for (let i = 0; i < 4; i++) px.rect(g, hx - 8 + i * 3, hy + 4, 1, 1, C('#f4f8ff'));
  };

  // 서리 왕자 잭: 얼음 판을 타고 나는 소년 요정. (x, y) 는 몸 가운데
  A.frost = function (g, x, y, t, o) {
    o = o || {};
    const C = c => (o.flash ? '#ffffff' : c);
    x = Math.round(x); y = Math.round(y);
    const wv = Math.round(Math.sin(t * 6) * 2);
    // 얼음 판
    px.ellO(g, x + 2, y + 20, 22, 3, C('#84c8f0'), C(K));
    px.rect(g, x - 14, y + 19, 18, 1, C('#ffffff'));
    px.tri(g, x - 20, y + 20, x - 30, y + 17, x - 20, y + 23, C('#c4ecff'));
    // 망토
    px.tri(g, x + 2, y - 4, x + 26 + wv, y + 14, x + 6, y + 18, C(K));
    px.tri(g, x + 3, y - 2, x + 23 + wv, y + 13, x + 7, y + 16, C('#243262'));
    // 몸
    px.tri(g, x - 9, y + 18, x + 10, y + 18, x, y - 6, C(K));
    px.tri(g, x - 7, y + 17, x + 8, y + 17, x, y - 3, C('#2c80c2'));
    px.tri(g, x - 7, y + 17, x - 1, y + 17, x, y - 3, C('#5cc8f2'));
    px.rect(g, x - 1, y + 4, 2, 2, C('#ffffff')); px.rect(g, x - 1, y + 9, 2, 2, C('#ffffff'));
    // 지팡이
    px.line(g, x - 12, y + 14, x - 17, y - 16, C(K), 2);
    px.line(g, x - 12, y + 14, x - 17, y - 16, C('#c4ecff'));
    px.rect(g, x - 20, y - 20, 7, 1, C('#ffffff')); px.rect(g, x - 17, y - 23, 1, 7, C('#ffffff'));
    px.rect(g, x - 19, y - 22, 1, 1, C('#c4ecff')); px.rect(g, x - 15, y - 22, 1, 1, C('#c4ecff'));
    px.rect(g, x - 19, y - 18, 1, 1, C('#c4ecff')); px.rect(g, x - 15, y - 18, 1, 1, C('#c4ecff'));
    if (!o.flash) px.glow(g, x - 17, y - 20, 6 + (o.charge ? 5 : 0), '#c4ecff', 0.22);
    px.rect(g, x - 13, y + 6, 4, 3, C('#e4ecf7'));        // 손
    // 머리
    px.ellO(g, x, y - 11, 7, 7, C('#e4ecf7'), C(K));
    // 삐죽한 얼음 머리카락
    for (let i = 0; i < 4; i++) {
      const hx = x - 6 + i * 4;
      px.tri(g, hx - 2, y - 14, hx + 3, y - 14, hx + 3 + i, y - 22 - (i % 2) * 3, C(K));
      px.tri(g, hx - 1, y - 14, hx + 2, y - 14, hx + 2 + i, y - 20 - (i % 2) * 3, C(i % 2 ? '#c4ecff' : '#84c8f0'));
    }
    px.rect(g, x - 7, y - 15, 13, 2, C('#84c8f0'));
    // 얼굴
    px.rect(g, x - 5, y - 11, 2, 3, C('#243262')); px.rect(g, x - 1, y - 11, 2, 3, C('#243262'));
    px.rect(g, x - 5, y - 11, 1, 1, C('#5cc8f2')); px.rect(g, x - 1, y - 11, 1, 1, C('#5cc8f2'));
    px.rect(g, x - 4, y - 6, 4, 1, C('#243262'));
    if (o.angry) { px.line(g, x - 6, y - 13, x - 3, y - 12, C(K)); px.line(g, x + 1, y - 13, x - 2, y - 12, C(K)); }
  };
})();
