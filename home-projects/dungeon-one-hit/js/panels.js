/* 마을의 창들: 상점, 여관, 전직 교관, 게시판, 던전 입구 + 아이콘 그리기 */
'use strict';

// ───────── 작은 도트 아이콘 ─────────
// 14x14 칸에 밝은 면 · 중간 · 그늘 · 반짝임으로 그린 뒤 자동으로 어두운 테두리를 둘러 16x16 아이콘을 만들어요.
const Icons = {
  mk(size) { const c = document.createElement('canvas'); c.width = c.height = size; c.className = 'ic'; return c; },
  art(draw) {                                   // draw(R, g) 로 14x14 를 그리고 테두리를 붙여 반환
    const a = Pix.cv(14, 14), g = a.getContext('2d'), R = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    draw(R, g);
    const o = Pix.outline(a, '#08050f'); o.className = 'ic'; return o;
  },
  shop(id) {
    return this.art((R, g) => {
      if (id === 'armor') {                                                                          // 강철 흉갑
        R('#9aa6c0', 0, 1, 4, 3); R('#d8e0f0', 0, 1, 4, 1); R('#5a6684', 10, 1, 4, 3); R('#9aa6c0', 10, 1, 3, 1);       // 어깨 보호대
        R('#9aa6c0', 2, 2, 10, 10); R('#d8e0f0', 2, 2, 3, 9); R('#7a86a4', 5, 2, 3, 10); R('#5a6684', 9, 3, 3, 8); R('#3a4460', 2, 11, 10, 1);
        R('#3a4460', 5, 1, 4, 2); R('#08050f', 6, 1, 2, 1);
        R('#f2c869', 5, 5, 4, 4); R('#fff2cf', 5, 5, 1, 2); R('#a87a28', 8, 7, 1, 2); R('#a87a28', 5, 8, 4, 1);
        R('#5a6684', 3, 12, 8, 1); R('#3a4460', 4, 13, 6, 1); R('#ffffff', 3, 3, 1, 2);
      } else if (id === 'sword') {                                                                   // 칼날 → 날밑 → 손잡이
        for (let k = 0; k < 9; k++) { R('#d8e0f0', 12 - k, 1 + k, 2, 1); R('#ffffff', 12 - k, 1 + k, 1, 1); R('#8a96b4', 13 - k, 2 + k, 1, 1); }
        R('#d8e0f0', 13, 1, 1, 1);
        for (let j = -3; j <= 3; j++) { R('#f2c869', 4 + j, 8 + j, 2, 1); R('#a87a28', 5 + j, 9 + j, 1, 1); }
        R('#fff2cf', 3, 7, 1, 1);
        for (let k = 0; k < 4; k++) { R('#8a5a30', 4 - k, 10 + k, 1, 1); R('#5a3a1c', 5 - k, 10 + k, 1, 1); }
        R('#f2c869', 0, 13, 2, 1); R('#fff2cf', 0, 13, 1, 1);
      } else if (id === 'boot') {                                                                    // 바람 장화: 털 깃과 날개 장식
        R('#8a5a30', 4, 1, 5, 9); R('#a87a48', 4, 1, 2, 9); R('#5a3a1c', 8, 2, 1, 8);
        R('#8a5a30', 4, 8, 9, 4); R('#a87a48', 4, 8, 9, 1); R('#5a3a1c', 4, 11, 9, 1); R('#3a2410', 3, 12, 11, 2);
        R('#e8e0c8', 3, 0, 7, 2); R('#ffffff', 3, 0, 3, 1); R('#c8c0a8', 7, 1, 3, 1);
        R('#f2c869', 4, 5, 5, 1); R('#fff2cf', 5, 5, 1, 1); R('#a87a28', 4, 6, 5, 1);
        R('#9ad8ff', 10, 4, 3, 1); R('#d8f0ff', 11, 3, 2, 1); R('#9ad8ff', 10, 6, 4, 1); R('#d8f0ff', 11, 7, 3, 1);                    // 바람 줄기
      } else if (id === 'charm') {                                                                   // 행운의 부적: 네잎클로버 + 금 고리
        R('#c8c8d8', 6, 0, 2, 1); R('#8a8aa0', 5, 1, 1, 2); R('#8a8aa0', 8, 1, 1, 2); R('#e8e8f4', 6, 0, 1, 1);
        for (const [cx, cy] of [[4, 5], [9, 5], [4, 9], [9, 9]]) { Pix.disc(g, '#2a7a40', cx, cy, 2); Pix.disc(g, '#3fae5a', cx - 0.5, cy - 0.5, 1.6); R('#a8f0b0', cx - 1, cy - 1, 1, 1); }
        R('#2a7a40', 6, 5, 2, 5); R('#f2c869', 6, 6, 3, 3); R('#fff2cf', 6, 6, 1, 1); R('#a87a28', 8, 8, 1, 1);
      } else {                                                                                       // 회복약
        R('#8a5a30', 5, 0, 4, 2); R('#b07a44', 5, 0, 4, 1); R('#c8d4e8', 5, 2, 4, 3); R('#f4f8ff', 5, 2, 1, 3);
        R('#e0507a', 2, 6, 10, 7); R('#e0507a', 3, 5, 8, 1); R('#a02850', 9, 6, 3, 7); R('#ff8aa8', 3, 7, 2, 5); R('#ffd0dc', 3, 7, 1, 2);
        R('#a02850', 2, 12, 10, 1); R('#fff', 4, 5, 1, 1); R('#ffd0dc', 7, 8, 1, 1); R('#ffd0dc', 8, 10, 1, 1);
        g.clearRect(2, 6, 1, 1); g.clearRect(11, 6, 1, 1); g.clearRect(2, 12, 1, 1); g.clearRect(11, 12, 1, 1);
      }
    });
  },
  meal() {
    return this.art((R) => {
      R('#dcdce8', 3, 0, 1, 3); R('#dcdce8', 4, 1, 1, 2); R('#dcdce8', 8, 0, 1, 4); R('#dcdce8', 9, 1, 1, 2); R('#b4b4c8', 6, 2, 1, 2);        // 김
      R('#a8301c', 2, 5, 10, 3); R('#d8502a', 2, 5, 10, 1); R('#f08a50', 4, 5, 3, 1); R('#e8cc8a', 8, 6, 2, 1); R('#6aa856', 3, 6, 1, 1);     // 스튜
      R('#8a5a2a', 0, 7, 14, 2); R('#c9a050', 0, 7, 14, 1); R('#e8cc8a', 1, 7, 4, 1);                                                          // 그릇 테
      R('#8a5a2a', 1, 9, 12, 3); R('#c9a050', 1, 9, 12, 1); R('#a87a38', 2, 10, 9, 1); R('#5a3a1c', 9, 9, 4, 3); R('#5a3a1c', 3, 12, 8, 1);
    });
  },
  bed() {
    return this.art((R) => {
      R('#6a4630', 0, 3, 2, 10); R('#a07050', 0, 3, 1, 10); R('#6a4630', 12, 5, 2, 8); R('#4a2e1e', 13, 5, 1, 8);
      R('#6a4630', 0, 10, 14, 2); R('#a07050', 0, 10, 14, 1);
      R('#f4f4fa', 2, 6, 4, 4); R('#ffffff', 2, 6, 3, 1); R('#c8c8da', 2, 9, 4, 1);                                                             // 베개
      R('#3b5a9a', 6, 7, 6, 4); R('#6a8ad8', 6, 7, 6, 1); R('#2a4070', 6, 10, 6, 1); R('#8aa8f0', 7, 8, 1, 1); R('#f2c869', 9, 8, 1, 1);          // 이불
      R('#4a2e1e', 1, 12, 2, 2); R('#4a2e1e', 11, 12, 2, 2);
    });
  },
  book() {
    return this.art((R) => {
      R('#5a2a46', 1, 1, 12, 12); R('#8a4468', 2, 1, 10, 11); R('#a85a82', 2, 1, 2, 11); R('#5a2a46', 11, 1, 1, 11);                                 // 표지
      R('#3a1a30', 1, 1, 1, 12); R('#f2e8c8', 2, 12, 10, 1); R('#c8b88a', 2, 13, 10, 1);                                                         // 책등 · 종이 단면
      R('#f2c869', 5, 3, 6, 1); R('#a87a28', 5, 4, 6, 1); R('#f2c869', 6, 6, 4, 4); R('#fff2cf', 6, 6, 1, 1); R('#8a4468', 7, 7, 2, 2);          // 금박 제목과 문양
      R('#f2c869', 10, 1, 2, 3); R('#fff2cf', 10, 1, 1, 1);
    });
  },
  gate() {
    return this.art((R, g) => {
      R('#6a6684', 1, 4, 12, 10); Pix.arch(g, '#6a6684', 7, 6, 6); R('#9a96b8', 1, 6, 2, 8); R('#4a4658', 11, 6, 2, 8);
      Pix.arch(g, '#06040c', 7, 7, 4); R('#06040c', 3, 7, 8, 7);
      R('#7a3cff', 5, 10, 4, 4); R('#c88aff', 6, 9, 2, 4); R('#f0e0ff', 6, 11, 1, 2);                                                           // 안쪽 보랏빛
      R('#e8e2cc', 5, 0, 4, 3); R('#fff6dc', 5, 0, 1, 2); R('#14101a', 5, 1, 1, 1); R('#14101a', 8, 1, 1, 1);                                    // 해골 장식
      R('#3a3548', 1, 13, 12, 1);
    });
  },
  skill(def, size) {
    size = size || 24;
    const c = this.mk(size), g = c.getContext('2d'), s = size, col = (def.icon && def.icon.col) || '#cfd8ee';
    g.imageSmoothingEnabled = false;
    // 틀: 어두운 바탕을 띠 두 칸으로 나눠 위가 조금 밝게 (부드러운 그라데이션 아님)
    g.fillStyle = '#08050f'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#1c1630'; g.fillRect(1, 1, s - 2, Math.ceil((s - 2) * 0.45)); g.fillStyle = '#120e24'; g.fillRect(1, 1 + Math.ceil((s - 2) * 0.45), s - 2, s - 2 - Math.ceil((s - 2) * 0.45));
    g.fillStyle = col; g.fillRect(1, 1, s - 2, 1); g.fillRect(1, s - 2, s - 2, 1); g.fillRect(1, 1, 1, s - 2); g.fillRect(s - 2, 1, 1, s - 2);
    g.globalAlpha = 0.18; g.fillRect(2, 2, s - 4, s - 4); g.globalAlpha = 1;
    g.fillStyle = '#fff'; g.globalAlpha = 0.5; g.fillRect(1, 1, 1, 1); g.fillRect(s - 2, s - 2, 1, 1); g.globalAlpha = 1;
    const ic = def.icon || {};
    if (ic.asset) {
      const a = MANIFEST[ic.asset][ic.key], im = Assets.img[a.file], k = Math.min(1, (s - 6) / Math.max(a.fw, a.fh));
      const w = Math.max(2, Math.round(a.fw * k)), h = Math.max(2, Math.round(a.fh * k));
      g.drawImage(im, Math.min(ic.frame || 0, a.n - 1) * a.fw, 0, a.fw, a.fh, Math.round((s - w) / 2), Math.round((s - h) / 2), w, h);
    } else if (ic.shape) {
      const m = s / 24;
      const F = (cc, x, y, w, h) => { g.fillStyle = cc; g.fillRect(Math.round(x * m), Math.round(y * m), Math.max(1, Math.round(w * m)), Math.max(1, Math.round(h * m))); };
      const D = '#08050f', body = shade(col, 0.72), lit = shade(col, 1.2), dk = shade(col, 0.45);
      const half = [9, 9, 9, 9, 9, 8, 8, 7, 7, 6, 5, 4, 3, 2, 1];                                      // 방패 폭 (위 → 아래)
      const shield = (cx, top, sc) => {
        for (let r = 0; r < half.length; r++) {
          const hw = Math.max(1, Math.round(half[r] * sc)), y = top + r;
          F(D, cx - hw - 1, y, hw * 2 + 2, 1);
        }
        F(D, cx - Math.round(half[14] * sc) - 1, top + 15, 4, 1);
        for (let r = 0; r < half.length; r++) {
          const hw = Math.max(1, Math.round(half[r] * sc)), y = top + r;
          F(body, cx - hw, y, hw * 2, 1); F(lit, cx - hw, y, Math.max(1, Math.ceil(hw * 0.8)), 1); F(dk, cx + hw - 2, y, Math.min(2, hw), 1);
        }
        F(lit, cx - Math.round(9 * sc), top, Math.round(18 * sc), 1);                                  // 윗 테두리 하이라이트
        F('#fff', cx - Math.round(7 * sc), top + 1, 1, 5);
      };
      if (ic.shape === 'shield') {
        shield(12, 4, 1);
        F('#f2c869', 11, 7, 2, 8); F('#f2c869', 8, 10, 8, 2); F('#fff2cf', 11, 7, 1, 8); F('#fff2cf', 8, 10, 8, 1); F('#a87a28', 12, 8, 1, 7);        // 십자 문장
        F('#e8e8f4', 6, 6, 1, 1); F('#e8e8f4', 17, 6, 1, 1);
      } else if (ic.shape === 'bash') {
        shield(9, 5, 0.72);
        F('#f2c869', 8, 8, 2, 6); F('#fff2cf', 8, 8, 1, 6); F('#f2c869', 6, 10, 6, 2);
        for (const [y, len] of [[7, 5], [11, 7], [15, 4]]) { F('#d8d8e8', 16, y, len, 1); F('#9ec8ff', 16, y + 1, len - 1, 1); }                          // 부딪힌 충격선
        F('#fff', 17, 5, 1, 1); F('#fff', 19, 3, 1, 1); F('#ffe9a0', 18, 9, 1, 1); F('#fff', 20, 9, 1, 3); F('#fff', 19, 10, 3, 1);                           // 번쩍
      } else if (ic.shape === 'aegis') {
        F(D, 5, 3, 14, 15); F('#f2c869', 6, 4, 12, 13);                                                // 금빛 해 (둥근 원반 + 햇살)
        for (let r = 0; r < 13; r++) { const hw = Math.round(Math.sqrt(36 - (r - 6) * (r - 6))) ; F('#e8b840', 12 - hw, 4 + r, hw * 2, 1); F('#ffe9a0', 12 - hw, 4 + r, Math.max(1, hw - 1), 1); }
        F('#fff6d0', 8, 6, 3, 2); F('#fff', 8, 6, 1, 1); F('#a87a28', 14, 11, 3, 3);
        for (const [x, y] of [[12, 1], [12, 20], [2, 10], [21, 10], [5, 3], [19, 3], [5, 17], [19, 17]]) F('#ffe9a0', x, y, 1, 2);
        F(D, 9, 9, 6, 7); F(col, 10, 10, 4, 5); F('#fff', 10, 10, 1, 3);                                // 가운데 작은 방패
      }
    }
    return c;
  }
};

// ───────── 창 ─────────
const Panels = {
  cur: null, sel: 0, rows: [], msg: '', msgCol: '', el: {}, tipN: 0, built: false,

  init() {
    const $ = (id) => document.getElementById(id);
    for (const id of ['scrPanel', 'panel', 'pTitle', 'pSub', 'pGold', 'pBody', 'pMsg', 'pFoot']) this.el[id] = $(id);
  },
  get isOpen() { return !!this.cur; },

  open(kind) {
    this.cur = kind; this.sel = 0; this.msg = ''; this.msgCol = '';
    Sound.start();
    this.render();
    UI.showPanel(true);
    Sound.sfx('select');
  },
  close() {
    if (!this.cur) return;
    this.cur = null; UI.showPanel(false); Sound.sfx('select');
  },

  // 매 계산마다 (키보드)
  step() {
    const I = Input;
    if (I.pressed.pause || I.pressed.back) { this.close(); return; }
    if (I.pressed.down) this.move(1);
    if (I.pressed.up) this.move(-1);
    if (I.pressed.confirm) this.act(this.sel);
  },
  move(d) {
    const n = this.rows.filter((r) => !r.skip).length;
    if (!n) return;
    const idx = this.rows.map((r, i) => (r.skip ? -1 : i)).filter((i) => i >= 0);
    let p = idx.indexOf(this.sel); if (p < 0) p = 0;
    this.sel = idx[(p + d + idx.length) % idx.length];
    Sound.sfx('select'); this.highlight();
  },
  act(i) {
    const r = this.rows[i];
    if (!r || !r.act) return;
    this.sel = i;
    const res = r.act();
    if (res && res.msg !== undefined) { this.msg = res.msg; this.msgCol = res.ok ? '#7dffb0' : '#ff9a8a'; }
    if (this.cur) this.render();
  },
  highlight() {
    const kids = this.el.pBody.querySelectorAll('.row');
    kids.forEach((k) => k.classList.toggle('sel', +k.dataset.i === this.sel));
    const s = this.el.pBody.querySelector('.row.sel'); if (s && s.scrollIntoView) s.scrollIntoView({ block: 'nearest' });
  },

  render() {
    const E = this.el, d = Save.data;
    E.pBody.innerHTML = ''; this.rows = [];
    E.pGold.innerHTML = '<span class="ico coin"></span><b>' + d.gold + '</b><span class="ico gem"></span><b>' + d.gems + '</b>';
    ({ shop: () => this.shop(), inn: () => this.inn(), job: () => this.job(), board: () => this.board(), gate: () => this.gate() })[this.cur]();
    E.pMsg.textContent = this.msg; E.pMsg.style.color = this.msgCol || '';
    if (!this.rows[this.sel] || this.rows[this.sel].skip) this.sel = Math.max(0, this.rows.findIndex((r) => !r.skip));
    this.highlight();
  },
  head(title, sub, foot) { this.el.pTitle.textContent = title; this.el.pSub.textContent = sub || ''; this.el.pFoot.innerHTML = foot || '<kbd>↑</kbd><kbd>↓</kbd> 고르기 · <kbd>Enter</kbd> 선택 · <kbd>Esc</kbd> 닫기'; },
  row(o) {
    const i = this.rows.length, el = document.createElement('div');
    el.className = 'row' + (o.cls ? ' ' + o.cls : '') + (o.dim ? ' dim' : '');
    el.dataset.i = i;
    if (o.icon) { const w = document.createElement('div'); w.className = 'icw'; w.appendChild(o.icon); el.appendChild(w); }
    const main = document.createElement('div'); main.className = 'main'; main.innerHTML = o.html; el.appendChild(main);
    if (o.right) { const r = document.createElement('div'); r.className = 'right'; r.innerHTML = o.right; el.appendChild(r); }
    if (!o.skip && o.act) { el.onclick = () => this.act(i); el.onmouseenter = () => { if (this.sel !== i) { this.sel = i; this.highlight(); } }; }
    this.el.pBody.appendChild(el);
    this.rows.push(o);
    return el;
  },
  note(html) { const e = document.createElement('div'); e.className = 'note'; e.innerHTML = html; this.el.pBody.appendChild(e); this.rows.push({ skip: true }); },
  pips(n, max) { let s = ''; for (let i = 0; i < max; i++) s += '<i class="' + (i < n ? 'on' : '') + '"></i>'; return '<span class="pips">' + s + '</span>'; },

  // ── 잡화점 ──
  shop() {
    this.head('잡화점', '“어서 와요, 모험가님. 쓸 만한 물건 많아요.”');
    for (const it of SHOP_ITEMS) {
      const lv = Shop.level(it), maxed = Shop.maxed(it), price = Shop.price(it), can = !maxed && Save.data.gold >= price;
      this.row({
        icon: Icons.shop(it.icon), dim: maxed,
        html: '<b>' + it.name + '</b>' + (it.potion ? '<em>보유 ' + lv + '/5</em>' : this.pips(lv, it.max)) + '<small>' + it.desc + '</small>',
        right: maxed ? '<span class="tag">' + (it.potion ? '가득' : '최대') + '</span>' : '<span class="price' + (can ? '' : ' no') + '"><span class="ico coin"></span>' + price + '</span>',
        act: () => { const r = Shop.buy(it); if (r.ok) { Sound.sfx('coin'); return { ok: true, msg: it.name + ' 구매!' }; } Sound.sfx('block'); return { ok: false, msg: r.why }; }
      });
    }
  },
  // ── 여관 ──
  inn() {
    const d = Save.data, tods = ['낮', '저녁', '밤'];
    this.head('달빛 여관', '“따뜻한 수프와 푹신한 침대가 있답니다.”');
    this.row({
      icon: Icons.meal(), dim: d.meal,
      html: '<b>든든한 식사</b><small>다음 던전에서 최대 체력이 2칸 늘어난 채로 시작해요 (한 번 쓰면 사라져요)</small>',
      right: d.meal ? '<span class="tag">먹었어요</span>' : '<span class="price' + (d.gold >= 20 ? '' : ' no') + '"><span class="ico coin"></span>20</span>',
      act: () => {
        if (d.meal) return { ok: false, msg: '이미 든든하게 먹었어요' };
        if (d.gold < 20) { Sound.sfx('block'); return { ok: false, msg: '골드가 모자라요' }; }
        d.gold -= 20; d.meal = true; Save.save(); Sound.sfx('heart'); return { ok: true, msg: '맛있다! 힘이 솟아요' };
      }
    });
    this.row({
      icon: Icons.bed(),
      html: '<b>푹 자기</b><small>지금은 ' + tods[d.tod] + '. 자고 나면 시간이 흘러 하늘이 바뀌어요</small>',
      right: '<span class="price' + (d.gold >= 5 ? '' : ' no') + '"><span class="ico coin"></span>5</span>',
      act: () => {
        if (d.gold < 5) { Sound.sfx('block'); return { ok: false, msg: '골드가 모자라요' }; }
        d.gold -= 5; Game.room.setTod((d.tod + 1) % 3); Sound.sfx('clear'); Save.save();
        this.close(); Game.toast('푹 잤어요 — 이제 ' + tods[Save.data.tod] + '이에요', '#cfe4ff'); return null;
      }
    });
    const tips = ['방패 해골은 앞에서 막으니, 뒤로 돌아가거나 스킬로 방패를 뚫어 보세요.', '대쉬는 움직이는 동안 무적이에요. 불꽃탄 사이로 지나갈 수 있어요.', '3연타의 마지막 일격은 가장 강하고 멀리 밀어내요.', '쉼터의 제단은 체력을 채우고 최대 체력도 늘려 줘요.', '유령이 붉게 빛나면 돌진 신호예요. 대쉬로 피해 보세요.', '천사가 바닥에 내려앉으면 공격할 기회예요. 방금 쓴 힘이 빠져 있거든요.'];
    this.row({
      icon: Icons.book(),
      html: '<b>모험 이야기 듣기</b><small>여관 주인이 던전에 대한 이야기를 들려줘요</small>', right: '<span class="tag">무료</span>',
      act: () => { const t = tips[this.tipN++ % tips.length]; Sound.sfx('select'); return { ok: true, msg: '“' + t + '”' }; }
    });
  },
  // ── 던전 입구 ──
  gate() {
    this.head('던전 입구', '어둡고 차가운 바람이 계단 아래에서 올라와요.');
    this.note('던전에서 모은 <b>코인과 보석</b>은 쓰러지거나 마을로 돌아오면 모두 가져와요.<br>회복약 <b>' + Save.data.potions + '</b>개 · ' + (Save.data.meal ? '식사 효과 <b>있음</b>' : '식사 효과 없음'));
    this.row({ icon: Icons.gate(), html: '<b>내려간다</b><small>' + Jobs.cur().name + ' · 최고 ' + (Save.data.bestRoom || 0) + '번째 방</small>', right: '<span class="tag go">출발</span>', act: () => { this.close(); Game.goDungeon(); return null; } });
    this.row({ html: '<b>조금 더 준비한다</b>', act: () => { this.close(); return null; } });
  },
  // ── 게시판 ──
  board() {
    const d = Save.data;
    this.head('모험 게시판', '던전을 오간 사람들의 기록이 붙어 있어요.', '<kbd>Esc</kbd> 닫기');
    this.note('<div class="stats2"><span>최고 도달</span><b>' + (d.bestRoom || 0) + '번째 방</b><span>도전 횟수</span><b>' + d.runs + '번</b><span>쓰러뜨린 적</span><b>' + d.kills + '마리</b><span>모은 코인(누적)</span><b>' + d.totalCoins + '</b></div>');
    this.note('<h4>직업의 길</h4>' + this.tree());
    this.rows.push({ skip: true });
  },
  tree() {
    const cur = Save.data.job, has = Save.data.jobs;
    const node = (id) => {
      const j = JOBS[id], k = id === cur ? ' cur' : (has.indexOf(id) >= 0 ? ' had' : '');
      return '<div class="jn' + k + '" style="--jc:' + j.color + '"><b>' + j.name + '</b></div>';
    };
    let h = '<div class="tree"><div class="t0">' + node('warrior') + '</div><div class="t1">';
    for (const c1 of JOB_CHILDREN.warrior) {
      h += '<div class="br">' + node(c1) + '<div class="t2">';
      for (const c2 of JOB_CHILDREN[c1]) h += node(c2);
      h += '</div></div>';
    }
    return h + '</div></div>';
  },
  // ── 전직 교관 ──
  job() {
    const cur = Jobs.cur(), q = Quests.active();
    this.head('모험가 길드', '“' + (cur.tier === 0 ? '강해지고 싶다면 길을 골라라. 퀘스트를 마치면 전직시켜 주지.' : cur.tier === 1 ? '훌륭하군. 이제 더 깊은 길로 갈 때다.' : '자네는 이미 끝에 다다랐군. 더 가르칠 게 없네.') + '”');
    // 지금 직업 카드
    const skills = cur.skills.map((id) => { const d = Skills.defs[id]; return '<div class="sk"><span data-sk="' + id + '"></span><div><b>' + d.name + '</b><small>' + d.desc + '</small></div></div>'; }).join('');
    this.note('<div class="jobcard" style="--jc:' + cur.color + '"><div class="jh"><b>' + cur.name + '</b><em>' + cur.tag + '</em></div><p>' + cur.desc + '</p><div class="sks">' + skills + '</div></div>');
    const kids = JOB_CHILDREN[cur.id] || [];
    if (!kids.length) { this.note('<div class="muted2">더 이상 전직할 수 없어요. 던전에서 실력을 보여 주세요!</div>'); this.fillIcons(); this.rows.push({ skip: true }); return; }
    this.note('<h4>' + (cur.tier === 0 ? '1차 전직' : '2차 전직') + ' — 갈 수 있는 길</h4>');
    for (const id of kids) {
      const j = JOBS[id], qd = QUEST_DEFS[id], mine = q === id, prog = Quests.progress(id), done = Quests.done(id);
      const goals = prog.map((g) => '<div class="goal"><span>' + g.label + '</span><div class="gb"><i style="width:' + Math.round(g.have / g.n * 100) + '%"></i></div><b>' + (mine ? g.have : 0) + '/' + g.n + '</b></div>').join('');
      const skl = j.skills.map((s) => Skills.defs[s].name).join(' · ');
      let right, act;
      if (done) { right = '<span class="tag go">전직 가능</span>'; act = () => { const r = Jobs.change(id); if (r.ok) { Sound.sfx('clear'); Game.onJobChanged(); return { ok: true, msg: j.name + '(으)로 전직했어요!' }; } Sound.sfx('block'); return { ok: false, msg: r.why }; }; }
      else if (mine) { right = '<span class="tag">진행 중</span>'; act = () => ({ ok: false, msg: '아직 목표를 다 채우지 못했어요' }); }
      else if (q) { right = '<span class="tag no">다른 퀘스트 중</span>'; act = () => ({ ok: false, msg: '진행 중인 퀘스트를 먼저 포기해야 해요' }); }
      else { right = '<span class="tag go">퀘스트 받기</span>'; act = () => { Quests.accept(id); Sound.sfx('select'); return { ok: true, msg: '퀘스트를 받았어요: ' + qd.title }; }; }
      this.row({
        cls: 'jobrow', dim: !mine && !!q && !done,
        html: '<div class="jt" style="--jc:' + j.color + '"><b>' + j.name + '</b><em>' + j.tag + '</em></div><small>' + j.desc + '</small><small class="sl">기술: ' + skl + '</small>'
          + '<div class="quest"><b>퀘스트 · ' + qd.title + '</b><span>' + qd.text + '</span>' + goals
          + '<span class="fee">전직 비용: <span class="ico coin"></span>' + j.fee.gold + ' · <span class="ico gem"></span>' + j.fee.gems + '</span></div>',
        right, act
      });
    }
    if (q) this.row({ cls: 'abandon', html: '<b>진행 중인 퀘스트 포기</b>', right: '<span class="tag no">포기</span>', act: () => { Quests.abandon(); Sound.sfx('block'); return { ok: false, msg: '퀘스트를 포기했어요' }; } });
    this.fillIcons();
  },
  fillIcons() { this.el.pBody.querySelectorAll('[data-sk]').forEach((s) => { s.appendChild(Icons.skill(Skills.defs[s.dataset.sk], 28)); }); }
};
