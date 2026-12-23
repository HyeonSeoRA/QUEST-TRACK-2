'use strict';
// 제목 화면
const Title = {
  enter() {
    this.t = 0; this.state = 'press'; this.sel = 0; this.confirm = false; this.showCtl = false;
    this.bg = this.bg || Arenas.paintTitle();
    R.cam.x = 0; R.cam.y = 0;
    FX.clear();
    Music.play('title');
    this.buildItems();
  },
  buildItems() {
    const has = Save.has() && (Save.d.level > 1 || Object.keys(Save.d.beaten).length || Save.d.totalDeaths);
    this.items = has ? ['이어하기', '새로 시작', '조작법'] : ['시작하기', '조작법'];
    this.has = has;
  },
  update() {
    this.t++;
    Input.menuMode = true;
    if (Math.random() < 0.5) FX.add({ x: Math.random() * CFG.W, y: CFG.H + 2, vx: U.rand(-0.2, 0.5), vy: -U.rand(0.3, 1), g: -0.002, life: 220, col: '#ffb060', col2: '#5a1010', glow: true, wob: 0.02, ground: false });
    FX.update();
    if (this.showCtl) { if (Input.pressed('confirm') || Input.pressed('back') || Input.mouse.click) { this.showCtl = false; Snd.ui(); } return; }
    if (this.state === 'press') {
      if (this.t > 30 && (Input.pressed('confirm') || Input.mouse.click || Input.pressed('light') || Input.pressed('jump'))) { this.state = 'menu'; Snd.ok(); }
      return;
    }
    if (this.confirm) {
      if (Input.pressed('confirm') || Input.mouse.click) { Save.reset(); Snd.ok(); this.confirm = false; Scenes.go(Hub, { fresh: true }); }
      else if (Input.pressed('back')) { this.confirm = false; Snd.no(); }
      return;
    }
    this.sel = Menu.nav(this.sel, this.items.length, this.rects);
    let pick = Input.pressed('confirm') ? this.sel : -1;
    const ck = this.rects ? Menu.clicked(this.rects) : -1;
    if (ck >= 0) pick = ck;
    if (pick < 0) return;
    const it = this.items[pick];
    if (it === '조작법') { this.showCtl = true; Snd.ok(); }
    else if (it === '새로 시작') { this.confirm = true; Snd.ui(); }
    else { Snd.ok(); Scenes.go(Hub, { fresh: !this.has }); }
  },
  draw() {
    const { W, H } = CFG, c = R.ctx, g = R.gctx;
    R.beginFrame();
    R.screen();
    const OFF = H - 270;
    c.fillStyle = '#06040c'; c.fillRect(0, 0, W, OFF + 1);
    c.drawImage(this.bg, 0, OFF);
    // 언덕 위의 기사
    drawSprite(c, 'knight', 'idle', Math.floor(this.t / 6) % 10, 150, 210 + OFF, 2, 1, { alpha: 1 });
    FX.draw(c, g);
    Arenas.fog(c, this.t, '#3a1a2a', 0.25, H - 18, 0.01, 6);
    R.addScreenLight(330, 112 + OFF, 300, '#ff9a7a', 0.55);
    R.addScreenLight(150, 170 + OFF, 90, '#ffb070', 0.35);
    R.lighting('#5a4058');
    R.present();
    const u = R.u;
    const a = Math.min(1, this.t / 60);
    Txt.draw(u, '무너진 왕관', W / 2 + 70, 40, { size: 30, color: '#f0c878', align: 'center', outline: '#1a0608', od: 2, alpha: a });
    Txt.draw(u, 'F A L L E N   C R O W N', W / 2 + 70, 78, { size: 10, color: '#e8b8a0', align: 'center', alpha: a, outline: '#1a0608' });
    Txt.draw(u, '2D 도트 하드코어 보스 레이드', W / 2 + 70, 92, { size: 10, color: '#c8a090', align: 'center', alpha: a, outline: '#1a0608' });
    if (this.showCtl) { Controls.draw(u); return; }
    if (this.state === 'press') {
      if ((this.t >> 5) % 2 === 0 && this.t > 30) Txt.draw(u, '아무 키나 누르세요', W / 2 + 120, 250, { size: 12, color: '#e8d8c0', align: 'center', outline: '#0a0406' });
    } else {
      this.rects = Menu.draw(u, this.items, this.sel, W / 2 + 120, 230, { align: 'center', gap: 18 });
    }
    if (this.confirm) {
      HUD.panel(u, W / 2 - 120, H / 2 - 30, 240, 60);
      Txt.draw(u, '저장된 기록을 지우고 새로 시작할까요?', W / 2, H / 2 - 16, { size: 12, align: 'center', color: '#f0d8c0' });
      Txt.draw(u, 'Enter 예    ·    Esc 아니요', W / 2, H / 2 + 6, { size: 10, align: 'center', color: '#a89888' });
    }
    Txt.draw(u, 'M 소리  ·  F4 전체 화면', 8, H - 14, { size: 10, color: '#5a4a4a' });
  },
};
