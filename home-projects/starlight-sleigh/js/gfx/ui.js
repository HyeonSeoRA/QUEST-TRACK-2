// 메뉴·창·막대 같은 화면 부품 (UI 층에 그림)
(function () {
  const ui = XS.ui = {};

  // 도트 느낌의 창: 모서리를 한 칸 깎고 두 겹 테두리를 두른다
  ui.panel = function (c, x, y, w, h, o) {
    o = o || {};
    const fill = o.fill || 'rgba(16,20,52,.92)';
    const edge = o.edge || '#f4e6c0';
    const dark = o.dark || '#1a1423';
    c.fillStyle = dark;
    c.fillRect(x + 1, y - 1, w - 2, h + 2);
    c.fillRect(x - 1, y + 1, w + 2, h - 2);
    c.fillStyle = edge;
    c.fillRect(x + 1, y, w - 2, h);
    c.fillRect(x, y + 1, w, h - 2);
    c.fillStyle = fill.startsWith('rgba') ? '#10143a' : fill;
    c.fillRect(x + 2, y + 1, w - 4, h - 2);
    c.fillRect(x + 1, y + 2, w - 2, h - 4);
    if (fill.startsWith('rgba')) {
      c.fillStyle = fill;
      c.fillRect(x + 1, y + 1, w - 2, h - 2);
    }
    if (o.shine !== false) {
      c.fillStyle = 'rgba(255,255,255,.07)';
      c.fillRect(x + 2, y + 2, w - 4, 2);
    }
  };

  // 채워지는 막대
  ui.bar = function (c, x, y, w, h, ratio, col, o) {
    o = o || {};
    ratio = XS.U.clamp(ratio, 0, 1);
    c.fillStyle = o.out || '#1a1423';
    c.fillRect(x - 1, y - 1, w + 2, h + 2);
    c.fillStyle = o.back || '#2a2f55';
    c.fillRect(x, y, w, h);
    const fw = Math.round(w * ratio);
    if (fw > 0) {
      c.fillStyle = col;
      c.fillRect(x, y, fw, h);
      c.fillStyle = 'rgba(255,255,255,.35)';
      c.fillRect(x, y, fw, 1);
      c.fillStyle = 'rgba(0,0,0,.22)';
      c.fillRect(x, y + h - 1, fw, 1);
    }
  };

  // 메뉴 한 줄. 고른 줄은 리본처럼 밝게
  ui.item = function (c, label, x, y, w, sel, o) {
    o = o || {};
    const h = o.h || 16;
    if (sel) {
      const pulse = 0.5 + 0.5 * Math.sin(XS.time * 6);
      c.fillStyle = '#1a1423';
      c.fillRect(x - 1, y - 1, w + 2, h + 2);
      c.fillStyle = o.selCol || '#c62f3f';
      c.fillRect(x, y, w, h);
      c.fillStyle = 'rgba(255,255,255,' + (0.12 + pulse * 0.12).toFixed(2) + ')';
      c.fillRect(x, y, w, Math.floor(h / 2));
      c.fillStyle = '#ffd44f';
      c.fillRect(x, y, 2, h);
      c.fillRect(x + w - 2, y, 2, h);
    }
    XS.text(c, label, o.align === 'left' ? x + 8 : x + w / 2, y + (h - (o.size || 12)) / 2 - 0.5, {
      size: o.size || 12, align: o.align === 'left' ? 'left' : 'center',
      color: o.disabled ? '#6a7090' : sel ? '#fff' : (o.color || '#d8e0ff')
    });
  };

  // 스프라이트를 UI 층에 또렷하게
  ui.spr = function (c, name, frame, x, y, o) {
    c.imageSmoothingEnabled = false;
    XS.spr(c, name, frame, x, y, o);
  };

  // 아래쪽 조작 안내 한 줄
  ui.hint = function (c, str) {
    const gr = c.createLinearGradient(0, XS.H - 24, 0, XS.H);
    gr.addColorStop(0, 'rgba(4,6,24,0)'); gr.addColorStop(1, 'rgba(4,6,24,.7)');
    c.fillStyle = gr; c.fillRect(0, XS.H - 24, XS.W, 24);
    XS.text(c, str, XS.W / 2, XS.H - 13, { size: 10, align: 'center', color: '#aeb8e0' });
  };

  // 큰 제목 글자 (두꺼운 테두리 + 아래 그림자)
  ui.title = function (c, str, x, y, size, col, o) {
    o = o || {};
    XS.text(c, str, x, y + 2, { size, align: o.align || 'center', color: o.under || '#7a1f38', shadow: false, bold: true });
    XS.text(c, str, x, y, { size, align: o.align || 'center', color: col || '#fff', outline: o.out || '#1a1423', bold: true });
  };

  // 화면을 어둡게 덮기
  ui.dim = function (c, a) {
    c.fillStyle = 'rgba(5,6,20,' + a + ')';
    c.fillRect(0, 0, XS.W, XS.H);
  };

  // ── 새 창 모양: 둥근 모서리, 반투명 유리, 얇은 테두리, 부드러운 그림자 ──
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h);
  }
  ui.panel = function (c, x, y, w, h, o) {
    o = o || {};
    const r = o.r == null ? 5 : o.r;
    c.save();
    c.fillStyle = 'rgba(0,0,12,.38)';
    rr(c, x + 1, y + 2.5, w, h, r); c.fill();
    let fill = o.fill;
    if (!fill) {
      fill = c.createLinearGradient(0, y, 0, y + h);
      fill.addColorStop(0, 'rgba(30,38,92,.9)');
      fill.addColorStop(1, 'rgba(10,12,40,.94)');
    }
    c.fillStyle = fill;
    rr(c, x, y, w, h, r); c.fill();
    c.lineWidth = 1;
    c.strokeStyle = o.edge && o.edge !== '#f4e6c0' ? o.edge : 'rgba(255,255,255,.24)';
    rr(c, x + 0.5, y + 0.5, w - 1, h - 1, r); c.stroke();
    if (o.shine !== false) {
      const sh = c.createLinearGradient(0, y, 0, y + Math.min(14, h / 2));
      sh.addColorStop(0, 'rgba(255,255,255,.12)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = sh;
      rr(c, x + 1, y + 1, w - 2, Math.min(14, h / 2), r); c.fill();
    }
    c.restore();
  };
  ui.bar = function (c, x, y, w, h, ratio, col, o) {
    o = o || {};
    ratio = XS.U.clamp(ratio, 0, 1);
    const r = Math.min(3, h / 2);
    c.fillStyle = 'rgba(0,0,14,.6)';
    rr(c, x - 1, y - 1, w + 2, h + 2, r + 1); c.fill();
    c.fillStyle = o.back || 'rgba(60,70,130,.7)';
    rr(c, x, y, w, h, r); c.fill();
    const fw = w * ratio;
    if (fw > 0.5) {
      c.fillStyle = col;
      rr(c, x, y, Math.max(fw, h), h, r); c.fill();
      c.fillStyle = 'rgba(255,255,255,.4)';
      c.fillRect(x + 1, y, Math.max(0, fw - 2), Math.max(0.5, h * 0.3));
    }
  };
  ui.item = function (c, label, x, y, w, sel, o) {
    o = o || {};
    const h = o.h || 16;
    if (sel) {
      const pulse = 0.5 + 0.5 * Math.sin(XS.time * 6);
      c.save();
      c.shadowColor = 'rgba(255,90,110,.6)'; c.shadowBlur = 6 + pulse * 4;
      const gr = c.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, o.selCol || '#e8506a'); gr.addColorStop(1, o.selCol || '#a8243c');
      c.fillStyle = gr;
      rr(c, x, y, w, h, 4); c.fill();
      c.restore();
      c.fillStyle = 'rgba(255,255,255,' + (0.12 + pulse * 0.1).toFixed(2) + ')';
      rr(c, x + 1, y + 1, w - 2, h / 2 - 1, 3); c.fill();
      c.fillStyle = '#ffd44f';
      rr(c, x + 2, y + 3, 2, h - 6, 1); c.fill();
    }
    if (label) XS.text(c, label, o.align === 'left' ? x + 10 : x + w / 2, y + (h - (o.size || 12)) / 2 - 0.5, {
      size: o.size || 12, align: o.align === 'left' ? 'left' : 'center',
      color: o.disabled ? '#6a7090' : sel ? '#fff' : (o.color || '#d8e0ff')
    });
  };

  // 마우스가 이 네모 위에서 움직였으면 true — 메뉴 줄을 마우스로 고를 때 쓴다
  // (가만히 올려 둔 마우스가 키보드 선택을 덮어쓰지 않도록 '움직였을 때' 만 참)
  ui.hot = function (x, y, w, h) {
    const I = XS.input;
    I._items++;
    if (I.mx < x || I.mx > x + w || I.my < y || I.my > y + h) return false;
    I._hover = true;
    return I.mMoved;
  };

  // 위아래 키로 메뉴 고르기. 바뀐 번호를 돌려준다
  ui.nav = function (sel, n, horizontal) {
    const I = XS.input, prev = horizontal ? 'left' : 'up', next = horizontal ? 'right' : 'down';
    if (I.pressed(prev)) { sel = (sel + n - 1) % n; XS.sfx('uiMove'); }
    if (I.pressed(next)) { sel = (sel + 1) % n; XS.sfx('uiMove'); }
    return sel;
  };

  // 메뉴 화면 뒤에 까는 풍경 (천천히 흐르는 배경 + 눈)
  ui.Backdrop = function (theme, seed) {
    XS.post.snow = 1; XS.post.wind = 0;
    this.bg = new XS.Background(theme, seed || 11);
    this.weather = new XS.Weather(1);
    this.dist = 0;
  };
  ui.Backdrop.prototype.update = function (dt, speed) {
    this.dist += (speed == null ? 14 : speed) * dt;
    this.weather.update(dt, speed == null ? 14 : speed);
  };
  ui.Backdrop.prototype.draw = function (g) {
    this.bg.draw(g, this.dist, XS.time);
    this.weather.draw(g, 'far');
    this.bg.drawGround(g, this.dist);
    this.bg.drawFore(g, this.dist);
    this.weather.draw(g, 'near');
  };

  // ── 알림 띠 (업적 달성 같은 것) ──
  const toasts = [];
  XS.toast = function (title, sub) { toasts.push({ title, sub: sub || '', t: 0 }); };
  ui.updateToasts = function (dt) {
    if (!toasts.length) return;
    toasts[0].t += dt;
    if (toasts[0].t > 3.2) toasts.shift();
  };
  ui.drawToasts = function (c) {
    if (!toasts.length) return;
    const t = toasts[0];
    const k = t.t < 0.3 ? XS.U.easeOut(t.t / 0.3) : t.t > 2.9 ? 1 - (t.t - 2.9) / 0.3 : 1;
    const w = 190, x = XS.W - w - 6, y = -34 + k * 40;
    ui.panel(c, x, y, w, 30, { edge: '#ffd44f' });
    ui.spr(c, 'star', 0, x + 7, y + 10);
    XS.text(c, t.title, x + 22, y + 4, { size: 12, color: '#ffd44f' });
    XS.text(c, t.sub, x + 22, y + 17, { size: 10, color: '#d8e0ff' });
  };
})();
