/* 게임 전체: 방 들어가기 → 적 웨이브 → 문 열림 → 다음 방
   (5번째마다 쉬어 가는 방, 4·9·14…번째는 정예가 나오는 방) */
'use strict';
const ZONES = ['서늘한 지하실', '자줏빛 납골당', '이끼 낀 하수도'];
const Game = {
  mode: 'boot',              // boot · title · town · play · pause · trans · over
  canvas: null, ctx: null,
  room: null, player: null, promptSpot: null, enemies: [], pickups: [], projectiles: [], pbolts: [], timers: [], coinFrac: 0, resetArmed: false,
  roomIndex: 1, stats: { coins: 0, gems: 0, kills: 0 }, time: 0, tick: 0,
  cam: { x: 0 },
  queue: [], waves: [], waveIdx: 0, waveWait: 1, cleared: false,
  fade: 1, fadeDir: -1, transPhase: '', menuFocus: 0, how: false, overT: 0,
  flags: { attacked: false },
  god: false, manual: false, prevBest: 0, titleT: 0, demoT: 0, aimOn: false,

  invincible() { return this.god || this.mode === 'title' || this.mode === 'town'; },

  // ───────── 시작 ─────────
  async init() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    UI.init(); Panels.init(); Save.load(); Input.init();
    this.onResize();
    const q = new URLSearchParams(location.search);
    this.god = q.has('god'); this.manual = q.has('manual');
    if (q.has('bot')) this.installBot();
    try {
      await Assets.load((p) => UI.setProgress(p));
    } catch (e) { UI.error(e.message); return; }
    UI.setProgress(1, '준비 끝!');
    this.bindMenus();
    this.enterTitle();
    document.addEventListener('visibilitychange', () => { if (document.hidden && (this.mode === 'play' || this.mode === 'town') && !Panels.isOpen) this.pause(); });
    window.addEventListener('blur', () => { if ((this.mode === 'play' || this.mode === 'town') && !Panels.isOpen) this.pause(); });
    let last = 0, acc = 0;
    const frame = (ts) => {
      requestAnimationFrame(frame);
      if (!last) last = ts;
      acc += Math.min(0.1, (ts - last) / 1000); last = ts;
      let n = 0;
      while (!this.manual && acc >= DT && n < 5) { this.step(); acc -= DT; n++; }
      if (n === 5) acc = 0;
      this.draw();
    };
    requestAnimationFrame(frame);
    if (q.has('start')) this.startRun();      // 시험용: 타이틀 건너뛰기
    else if (q.has('town')) this.enterTown();
  },

  // 창 크기가 바뀌면 화면 해상도도 맞춰요 (ui.js 가 setView 로 W, H 를 바꾼 뒤 불러요)
  onResize() {
    const c = this.canvas;
    if (c.width !== W) c.width = W;
    if (c.height !== H) c.height = H;
    this.ctx = c.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    Lighting.resize(); Bloom.resize();
  },

  bindMenus() {
    const E = UI.el;
    E.btnStart.onclick = () => this.enterTown();
    E.btnHow.onclick = () => this.toggleHow(true);
    E.btnHowClose.onclick = () => this.toggleHow(false);
    E.btnResume.onclick = () => this.resume();
    E.btnQuit.onclick = () => this.enterTitle();
    E.btnPauseTown.onclick = () => this.returnToTown();
    E.btnRetry.onclick = () => this.startRun();
    E.btnOverTown.onclick = () => this.goTown();
    E.btnTitle.onclick = () => this.enterTitle();
    E.btnReset.onclick = () => {                      // 실수로 지우지 않게 두 번 눌러야 해요
      if (!this.resetArmed) {
        this.resetArmed = true; E.btnReset.textContent = '정말 지울까요? 한 번 더 누르면 지워져요';
        setTimeout(() => { this.resetArmed = false; if (this.mode === 'title') UI.titleRecords(); }, 3500);
      } else { Save.reset(); this.resetArmed = false; UI.titleRecords(); UI.toast('저장을 지웠어요', '#ffb0a0'); }
    };
  },
  toggleHow(on) { this.how = on; UI.el.how.classList.toggle('hide', !on); Sound.start(); Sound.sfx('select'); },

  // ───────── 화면 전환 ─────────
  enterTitle() {
    this.mode = 'title'; this.menuFocus = 0; this.titleT = 0; this.demoT = 0;
    this.stats = { coins: 0, gems: 0, kills: 0 };
    this.room = new Room(2, 'combat'); this.player = new Player(this.room.w * 0.45);
    this.enemies = []; this.pickups = []; this.projectiles = []; this.pbolts = []; this.timers = [];
    Fx.reset(); this.cam.x = 0; this.updateCam(1);
    Panels.close(); Input.demo = (I) => this.demoBot(I);
    UI.showHud(false); UI.showSkillbar(false); UI.prompt(null); UI.hint(''); UI.boss(null); UI.remain(''); UI.titleRecords(); UI.show('scrTitle'); UI.setFocus(this.titleButtons(), 0);
    document.body.classList.remove('town');
    Sound.theme = 'dungeon'; Sound.setTheme('dungeon'); Sound.intensity = 0; this.fade = 0; this.fadeDir = 0;
  },
  titleButtons() { return UI.el.btnReset.classList.contains('hide') ? [UI.el.btnStart, UI.el.btnHow] : [UI.el.btnStart, UI.el.btnHow, UI.el.btnReset]; },
  pauseButtons() { return this.room.type === 'town' ? [UI.el.btnResume, UI.el.btnQuit] : [UI.el.btnResume, UI.el.btnPauseTown, UI.el.btnQuit]; },
  pause() {
    this.prevMode = this.mode === 'trans' ? 'play' : this.mode;
    this.mode = 'pause'; UI.el.btnPauseTown.classList.toggle('hide', this.room.type === 'town');
    UI.show('scrPause'); UI.setFocus(this.pauseButtons(), 0); this.menuFocus = 0; Sound.intensity = 0; UI.prompt(null);
  },
  resume() { this.mode = this.prevMode || 'play'; UI.show(''); },

  startRun() {
    Sound.start(); Sound.sfx('start');
    Input.demo = null; Input.latch = {}; Input.latchUp = {};
    this.stats = { coins: 0, gems: 0, kills: 0 }; this.time = 0; this.tick = 0;
    this.roomIndex = 1; this.flags.attacked = false; this.prevBest = Save.data.bestRoom;
    this.coinFrac = 0; this.pbolts = []; this.timers = [];
    this.player = this.newPlayer(60);
    Panels.close(); UI.show(''); UI.showHud(true); UI.showSkillbar(true); UI.resetHud(); UI.prompt(null); UI.zone('');
    Sound.theme = 'dungeon'; Sound.setTheme('dungeon');
    this.loadRoom(1);
    this.mode = 'play'; this.fade = 1; this.fadeDir = -1;
  },

  roomType(i) { return i % 5 === 0 ? 'rest' : (i >= 4 && i % 5 === 4 ? 'elite' : 'combat'); },

  loadRoom(i) {
    this.roomIndex = i;
    const type = this.roomType(i);
    this.room = new Room(i, type);
    const p = this.player;
    p.x = 60; p.y = FLOOR; p.vx = 0; p.vy = 0; p.dir = 1; p.state = 'idle'; p.grounded = true;
    this.enemies = []; this.pickups = []; this.queue = []; this.projectiles = []; this.pbolts = []; this.timers = [];
    Fx.reset();
    this.waves = this.makeWaves(i, type); this.waveIdx = 0; this.waveWait = 1.0; this.cleared = false;
    this.cam.x = 0;
    Save.data.bestRoom = Math.max(Save.data.bestRoom, i);
    const zone = type === 'elite' ? '핏빛 성소' : type === 'rest' ? '고요한 쉼터' : ZONES[Math.floor((i - 1) / 3) % ZONES.length];
    UI.zone(zone);
    if (type === 'rest') UI.banner(zone, '제단 앞에 서면 몸이 회복돼요', 2.6);
    else if (type === 'elite') UI.banner(zone, i + '번째 방 · 타락한 천사가 기다려요', 2.6);
    else UI.banner(zone, i + '번째 방' + (i === 1 ? ' · 적을 모두 쓰러뜨리면 문이 열려요' : ''), 2.2);
    if (i === 1 && !this.flags.attacked) UI.hint('<kbd>A</kbd><kbd>D</kbd> 이동 &nbsp; <kbd>Space</kbd> 점프 &nbsp; <kbd>마우스 클릭</kbd> 공격 &nbsp; <kbd>Shift</kbd> 대쉬(무적)');
    else UI.hint('');
  },

  // 방 번호가 클수록 적이 많아지고, 방패 해골·유령이 섞여요
  makeWaves(i, type) {
    if (type === 'rest') return [];
    if (type === 'elite') return [['rag', 'rag', i >= 9 ? 'shield' : 'ghost'], ['angel']];
    const total = i === 1 ? 3 : Math.min(3 + Math.floor(i * 1.25), 13);
    const nW = i < 2 ? 1 : i < 4 ? 2 : 3;
    const shieldChance = i < 2 ? 0 : Math.min(0.4, 0.12 + 0.05 * i);
    const ghostChance = i < 3 ? 0 : Math.min(0.32, 0.1 + 0.04 * i);
    const maxShield = 1 + Math.floor(i / 4), maxGhost = 1 + Math.floor(i / 5);
    const waves = []; let left = total;
    for (let w = 0; w < nW; w++) {
      const n = w === nW - 1 ? left : Math.max(2, Math.round(total / nW));
      left -= n;
      const arr = []; let sh = 0, gh = 0;
      for (let k = 0; k < n; k++) {
        const r = Math.random();
        if (sh < maxShield && r < shieldChance) { arr.push('shield'); sh++; }
        else if (gh < maxGhost && r < shieldChance + ghostChance) { arr.push('ghost'); gh++; }
        else arr.push('rag');
      }
      if (arr.length) waves.push(arr);
    }
    return waves;
  },

  // ───────── 한 번 계산 ─────────
  step() {
    // 멈칫(히트스톱) 동안은 입력도 모아 뒀다가 나중에 써요
    if (this.mode === 'play' && Fx.hitstopT > 0) { Fx.hitstopT -= DT; return; }
    Input.update();
    this.tick++;
    if (this.tick % 30 === 0) UI.measure();
    const I = Input;
    if (I.pressed.mute) { const m = Sound.toggleMute(); UI.banner(m ? '소리 끔' : '소리 켬', '', 0.8); }
    if (I.pressed.full) this.toggleFull();
    if (this.fadeDir) {
      this.fade = clamp(this.fade + this.fadeDir * DT / 0.4, 0, 1);
      if (this.fade === 0 || this.fade === 1) { if (this.mode !== 'trans') this.fadeDir = 0; }
    }
    switch (this.mode) {
      case 'title': this.stepTitle(); break;
      case 'town': this.stepTown(); break;
      case 'play': this.stepPlay(); break;
      case 'trans': this.stepTrans(); break;
      case 'pause':
        this.stepMenu(this.pauseButtons(), this.room.type === 'town' ? [() => this.resume(), () => this.enterTitle()] : [() => this.resume(), () => this.returnToTown(), () => this.enterTitle()]);
        if (I.pressed.pause) this.resume();
        break;
      case 'over':
        this.overT += DT;
        if (this.overT > 0.6) this.stepMenu([UI.el.btnRetry, UI.el.btnOverTown, UI.el.btnTitle], [() => this.startRun(), () => this.goTown(), () => this.enterTitle()]);
        break;
    }
  },

  stepMenu(btns, acts) {
    const I = Input;
    if (I.pressed.down) { this.menuFocus = (this.menuFocus + 1) % btns.length; UI.setFocus(btns, this.menuFocus); Sound.sfx('select'); }
    if (I.pressed.up) { this.menuFocus = (this.menuFocus + btns.length - 1) % btns.length; UI.setFocus(btns, this.menuFocus); Sound.sfx('select'); }
    if (I.pressed.confirm) acts[this.menuFocus]();
  },

  // 타이틀 뒤에서 영웅이 알아서 싸워요 (시연)
  stepTitle() {
    const I = Input, p = this.player;
    this.titleT += DT; this.demoT -= DT;
    if (this.demoT <= 0 && this.enemies.filter((e) => e.state !== 'dying').length < 2) {
      this.demoT = rand(1.4, 2.6);
      const t = pick(['rag', 'rag', 'shield', 'ghost']);
      this.spawn(t, clamp(p.x + pick([-1, 1]) * rand(220, 320), this.room.minX + 60, this.room.maxX - 60));
    }
    p.update(DT);
    this.updateEnemies(DT);
    this.separate();
    this.enemies = this.enemies.filter((e) => !e.remove);
    for (const k of this.pickups) k.update(DT);
    this.pickups = this.pickups.filter((k) => !k.remove);
    for (const pr of this.projectiles) pr.update(DT);
    this.projectiles = this.projectiles.filter((k) => !k.remove);
    this.room.update(DT); Fx.update(DT);
    this.updateCam(DT, -W * 0.2);
    if (this.how) { if (I.pressed.pause || I.pressed.confirm) this.toggleHow(false); return; }
    this.stepMenu(this.titleButtons(), [() => this.enterTown(), () => this.toggleHow(true), () => UI.el.btnReset.onclick()]);
  },

  stepPlay() {
    const I = Input, p = this.player, room = this.room;
    if (I.pressed.pause) { this.pause(); return; }
    this.time += DT;
    if (I.pressed.attack && !this.flags.attacked) { this.flags.attacked = true; UI.hintFade(); }

    p.update(DT);
    this.spawnLogic(DT);
    this.updateEnemies(DT);
    this.separate();
    this.enemies = this.enemies.filter((e) => !e.remove);
    for (const b of this.pbolts) b.update(DT);
    this.pbolts = this.pbolts.filter((b) => !b.remove);
    this.runTimers(DT);
    for (const pr of this.projectiles) pr.update(DT);
    this.projectiles = this.projectiles.filter((k) => !k.remove);
    for (const k of this.pickups) k.update(DT);
    this.pickups = this.pickups.filter((k) => !k.remove);
    room.update(DT);
    this.altarLogic();
    Fx.update(DT);
    this.updateCam(DT);
    UI.hud(this);
    this.updateInfo();

    const alive = this.enemies.filter((e) => e.state !== 'dying').length;
    Sound.intensity = alive > 0 && p.state !== 'dead' ? Math.min(1, 0.45 + alive * 0.15) : 0;

    if (p.state === 'dead' && p.deadT > 1.5) this.gameOver();
    if (room.gate >= 1 && p.state !== 'dead' && p.x >= room.maxX - 3) {
      this.mode = 'trans'; this.transPhase = 'out'; this.fadeDir = 1;
      Sound.sfx('select');
    }
  },

  // 위쪽 안내: 남은 적 수, 정예 체력 막대
  updateInfo() {
    const left = this.enemies.filter((e) => e.state !== 'dying').length + this.queue.length + this.waves.slice(this.waveIdx).reduce((a, w) => a + w.length, 0);
    UI.remain(this.room.type !== 'rest' && !this.cleared && left > 0 ? '남은 적 ' + left : '');
    const el = this.enemies.find((e) => e.elite && e.state !== 'dying' && e.state !== 'spawn');
    UI.boss(el || null);
  },

  // 쉬어 가는 방의 제단: 서 있으면 체력이 다 차고, 최대 체력이 1칸 늘어요
  altarLogic() {
    const a = this.room.altar, p = this.player;
    if (!a || a.used || p.state === 'dead') return;
    if (Math.abs(p.x - a.x) < 34 && p.grounded) {
      a.used = true; Quests.add('altar', 1);
      p.maxHp = Math.min(7, p.maxHp + 1); p.hp = p.maxHp;
      Fx.spawn('radiant-heal', 'appear', p.x, p.y - 28, { add: true, follow: p, oy: -28, speed: 1.0, scale: 1.4 });
      Fx.flash('#8ad0ff', 0.25);
      Sound.sfx('heart'); Sound.sfx('clear');
      UI.banner('몸이 가벼워졌다', '체력이 다 찼고, 최대 체력이 1칸 늘었어요', 2.4);
      for (let i = 0; i < 24; i++) Fx.burst(a.x, FLOOR - 36, 1, { min: 30, max: 140, up: 40, color: ['#9ad8ff', '#fff'], life: 0.8, add: true });
    }
  },

  stepTrans() {
    const p = this.player;
    if (this.transPhase === 'dungeon' || this.transPhase === 'town') {      // 마을 ↔ 던전 오가는 화면 전환
      Fx.update(DT); this.room.update(DT);
      if (this.fade >= 1) { if (this.transPhase === 'dungeon') this.startRun(); else this.enterTown(true); }
      return;
    }
    if (this.transPhase === 'out') {
      Input.down.right = true; Input.down.left = false;      // 문 안으로 걸어 들어가요
      p.update(DT); Fx.update(DT); this.room.update(DT);
      if (this.fade >= 1) {
        this.loadRoom(this.roomIndex + 1);
        this.transPhase = 'in'; this.fadeDir = -1;
      }
    } else {
      this.stepPlay();
      if (this.mode === 'pause') this.mode = 'trans';
      if (this.fade <= 0) { this.mode = 'play'; this.fadeDir = 0; }
    }
  },

  // 적끼리 한 자리에 겹쳐 서지 않게 살짝 밀어 줘요
  separate() {
    const a = this.enemies;
    for (let i = 0; i < a.length; i++) {
      if (!a[i].solid || !a[i].alive) continue;
      for (let j = i + 1; j < a.length; j++) {
        if (!a[j].solid || !a[j].alive) continue;
        const d = a[j].x - a[i].x, min = 16;
        if (Math.abs(d) < min) {
          const push = (min - Math.abs(d)) * 0.25 * (d >= 0 ? 1 : -1);
          a[i].x = clamp(a[i].x - push, this.room.minX + 6, this.room.maxX - 6);
          a[j].x = clamp(a[j].x + push, this.room.minX + 6, this.room.maxX - 6);
        }
      }
    }
  },

  // ───────── 적 나오는 순서 ─────────
  spawnLogic(dt) {
    if (this.cleared || this.player.state === 'dead') return;
    for (const q of this.queue) q.t -= dt;
    while (this.queue.length && this.queue[0].t <= 0) { const q = this.queue.shift(); this.spawn(q.type, q.x); }
    if (this.queue.length) return;
    const alive = this.enemies.filter((e) => e.state !== 'dying').length;
    if (this.waveIdx < this.waves.length) {
      if (alive <= 1) { this.waveWait -= dt; if (this.waveWait <= 0) this.nextWave(); }
    } else if (alive === 0) this.clearRoom();
  },
  nextWave() {
    const types = this.waves[this.waveIdx++];
    this.waveWait = 0.8;
    const taken = [];
    types.forEach((type, i) => {
      let x = 0;
      for (let tries = 0; tries < 24; tries++) {
        x = rand(this.room.minX + 80, this.room.maxX - 80);
        if (Math.abs(x - this.player.x) > 200 && taken.every((t) => Math.abs(t - x) > 60)) break;
      }
      if (type === 'angel') x = clamp(this.player.x + (Math.random() < 0.5 ? -1 : 1) * 200, this.room.minX + 80, this.room.maxX - 80);
      taken.push(x);
      this.queue.push({ t: i * 0.35 + rand(0, 0.25), type, x });
    });
    this.queue.sort((a, b) => a.t - b.t);
  },
  spawn(type, x) {
    let e;
    if (type === 'shield') e = new ShieldSkeleton(x);
    else if (type === 'ghost') e = new Ghost(x);
    else if (type === 'angel') e = new Angel(x, Math.floor(this.roomIndex / 5));
    else e = new RagSkeleton(x);
    e.dir = x < this.player.x ? 1 : -1;
    this.enemies.push(e);
  },
  clearRoom() {
    this.cleared = true;
    this.room.openGate();
    const rest = this.room.type === 'rest';
    Sound.sfx('gate'); if (!rest) Sound.sfx('clear');
    if (!rest) UI.banner('방 클리어!', '오른쪽 문이 열렸어요 →', 2);
    const p = this.player;
    // 보너스: 문 쪽에서 코인이 튀어나오고, 가끔 하트도 나와요
    const n = rest ? 0 : 3 + Math.min(4, this.roomIndex) + (this.room.type === 'elite' ? 6 : 0);
    for (let i = 0; i < n; i++) {
      const c = new Pickup('coin', this.room.w - 60, FLOOR - 50);
      c.vx = rand(-150, -30); c.vy = rand(-230, -140); this.pickups.push(c);
    }
    if (!rest && Math.random() < 0.25 + (p.maxHp - p.hp) * 0.12) {
      const h = new Pickup('heart', this.room.w - 64, FLOOR - 60); h.vx = rand(-110, -50); this.pickups.push(h);
    }
  },

  // ───────── 죽였을 때 / 주웠을 때 ─────────
  onKill(e) {
    if (this.mode === 'title') return;
    this.stats.kills++; Save.data.kills++;
    const p = this.player;
    Quests.add('kill.' + e.kind, 1);
    if (e.rangedHit) Quests.add('ranged', 1);
    if (p.mods.killHeal && Math.random() < p.mods.killHeal && p.hp < p.maxHp) p.heal(0.5, true);
    const T = { rag: [1.5, 0.04, 0.06], shield: [2.5, 0.14, 0.14], ghost: [2, 0.1, 0.08], angel: [10, 1, 1] }[e.kind] || [1, 0, 0];
    const coins = Math.floor(T[0]) + (Math.random() < T[0] % 1 ? 1 : 0);
    const oy = e.y - (e.kind === 'angel' ? 40 : 24);
    for (let i = 0; i < coins; i++) this.pickups.push(new Pickup('coin', e.x, oy));
    const lowBoost = p.hp <= 2 ? 1.7 : 1;
    if (e.kind === 'angel') {
      for (let i = 0; i < 2 + randi(0, 1); i++) this.pickups.push(new Pickup('gem', e.x, oy));
      this.pickups.push(new Pickup('heart', e.x, oy));
      return;
    }
    if (Math.random() < T[1]) this.pickups.push(new Pickup('gem', e.x, oy));
    if (Math.random() < T[2] * lowBoost) this.pickups.push(new Pickup('heart', e.x, oy));
  },
  onPickup() { },

  // 던전을 마칠 때 (쓰러지거나 마을로 돌아올 때): 코인과 보석을 마을 지갑으로
  endRun() {
    const d = Save.data;
    d.runs++; d.totalCoins += this.stats.coins; d.bestCoins = Math.max(d.bestCoins, this.stats.coins);
    d.bestRoom = Math.max(d.bestRoom, this.roomIndex);
    d.gold += this.stats.coins; d.gems += this.stats.gems;
    Save.save();
  },
  gameOver() {
    this.mode = 'over'; this.overT = 0; this.menuFocus = 0;
    const newBest = this.roomIndex > this.prevBest && this.roomIndex > 1;
    Save.data.deaths++;
    this.endRun();
    UI.overStats(this, newBest);
    UI.show('scrOver'); UI.setFocus([UI.el.btnRetry, UI.el.btnOverTown, UI.el.btnTitle], 0);
    Sound.intensity = 0; UI.showHud(false); UI.showSkillbar(false); UI.hint(''); UI.boss(null); UI.remain('');
  },
  // 던전 한가운데서 마을로 돌아가기 (일시정지 메뉴): 모은 건 모두 가져가요
  returnToTown() {
    this.endRun();
    UI.show(''); this.mode = 'trans'; this.transPhase = 'town'; this.fadeDir = 1;
    Sound.intensity = 0; UI.hint(''); UI.boss(null); UI.remain('');
  },
  goTown() { UI.show(''); this.mode = 'trans'; this.transPhase = 'town'; this.fadeDir = 1; },
  goDungeon() { this.mode = 'trans'; this.transPhase = 'dungeon'; this.fadeDir = 1; UI.prompt(null); Sound.sfx('start'); },

  // ───────── 마을 ─────────
  newPlayer(x, keepMeal) {
    const p = new Player(x, buildMods(), Jobs.cur());
    if (Save.data.meal && !keepMeal) { p.maxHp += 2; p.hp = p.maxHp; Save.data.meal = false; Save.save(); UI.toast('든든한 식사 덕에 힘이 넘쳐요! (체력 +2칸)', '#ffe9a0'); }
    return p;
  },
  enterTown(fromDungeon) {
    Panels.close(); Input.demo = null; Input.latch = {}; Input.latchUp = {};
    const first = !Save.data.seenTown;
    this.mode = 'town'; Save.data.seenTown = true; Save.save();
    this.room = new Town();
    this.player = this.newPlayer(fromDungeon ? TOWN.gate - 150 : TOWN.spawn, true);
    this.player.dir = fromDungeon ? -1 : 1;
    this.enemies = [new Dummy(TOWN.job - 250), new Dummy(TOWN.job + 250)];
    this.pickups = []; this.projectiles = []; this.pbolts = []; this.timers = [];
    Fx.reset(); this.cam.x = 0; this.updateCam(1); this.cam.x = clamp(this.player.x - W / 2, 0, this.room.w - W);
    UI.show(''); UI.showHud(true); UI.showSkillbar(true); UI.resetHud(); UI.boss(null); UI.remain(''); UI.zone('평화로운 마을');
    UI.banner('평화로운 마을', first ? '여관, 잡화점, 길드를 둘러보고 오른쪽 끝의 던전으로 가요' : (fromDungeon ? '무사히 돌아왔네요' : '오늘도 좋은 하루'), 2.6);
    UI.hint(first ? '<kbd>E</kbd> 로 사람과 건물에 말 걸기 &nbsp; · &nbsp; 오른쪽 끝이 <b>던전 입구</b>예요' : '');
    if (first) setTimeout(() => UI.hintFade(), 14000);
    Sound.theme = 'town'; Sound.setTheme('town'); Sound.intensity = 0;
    this.fade = 1; this.fadeDir = -1;
  },
  stepTown() {
    const I = Input, p = this.player, room = this.room;
    if (Panels.isOpen) {
      this.promptSpot = null; Panels.step(); room.update(DT); Fx.update(DT); this.updateCam(DT); UI.hud(this);
      return;
    }
    if (I.pressed.pause) { this.pause(); return; }
    const spot = p.state === 'dead' ? null : room.nearSpot(p.x);
    this.promptSpot = spot;                       // 위치는 그릴 때 그 순간 카메라로 계산해요
    if (spot) {                                       // E 는 스킬 2 와 같은 키: 말 걸 대상이 있으면 말을 걸어요
      if (I.pressed.interact && p.state === 'idle') { I.pressed.skill2 = false; Panels.open(spot.id); UI.hintFade(); return; }
      I.pressed.skill2 = false;
    }
    p.update(DT);
    this.updateEnemies(DT);
    for (const b of this.pbolts) b.update(DT);
    this.pbolts = this.pbolts.filter((b) => !b.remove);
    this.runTimers(DT);
    room.update(DT); Fx.update(DT);
    this.updateCam(DT);
    UI.hud(this);
  },
  // 직업이 바뀌었어요: 새 능력치로 영웅을 다시 만들어요
  onJobChanged() {
    const old = this.player;
    this.player = this.newPlayer(old.x, true); this.player.dir = old.dir;
    UI.resetHud();
    Fx.burst(old.x, old.y - 24, 40, { min: 40, max: 200, color: [Jobs.cur().color, '#fff'], life: 0.9, add: true, grav: 0 });
    Fx.spawn('radiant-heal', 'appear', old.x, old.y - 28, { add: true, scale: 1.8 });
    Fx.flash('#fff', 0.35);
  },

  // ───────── 공용 도구 ─────────
  after(sec, fn) { this.timers.push({ t: sec, fn }); },
  runTimers(dt) {
    if (!this.timers.length) return;
    for (const t of this.timers) t.t -= dt;
    const due = this.timers.filter((t) => t.t <= 0);
    this.timers = this.timers.filter((t) => t.t > 0);
    for (const t of due) t.fn();
  },
  toast(msg, col) { UI.toast(msg, col); },
  addCoins(n) {
    const m = this.player ? this.player.mods.coin : 1;
    this.coinFrac += n * m;
    const w = Math.floor(this.coinFrac); this.coinFrac -= w;
    this.stats.coins += w;
    if (w) Quests.add('coin', w);
  },
  // 적 갱신: 기절하면 멈추고, 불붙으면 서서히 타요
  updateEnemies(dt) {
    for (const e of this.enemies) {
      if (e.reflectedT > 0) e.reflectedT -= dt;
      if (e.burnT > 0) {
        e.burnT -= dt; e.burnAcc += dt;
        if (e.burnAcc >= 0.5) { e.burnAcc -= 0.5; e.applyDot(e.burnDps * 0.5); }
        if (Math.random() < dt * 18) Fx.burst(e.x + rand(-6, 6), e.y - rand(8, 38), 1, { angle: -Math.PI / 2, spread: 0.4, min: 10, max: 30, grav: -20, life: 0.4, color: ['#ff6a3a', '#ffd070'], add: true });
        if (e.burnT <= 0) e.burnDps = 0;
      }
      if (e.stunT > 0) { e.stunT -= dt; continue; }
      e.update(dt);
    }
  },

  // 카메라: 영웅 앞쪽을 더 보여 줘요. shift = 화면에서 영웅을 얼마나 옮겨 놓을지(타이틀에서 오른쪽으로)
  updateCam(dt, shift) {
    const p = this.player;
    const target = clamp(p.x - W / 2 + p.dir * 36 + (shift || 0), 0, Math.max(0, this.room.w - W));
    this.cam.x += (target - this.cam.x) * (dt >= 1 ? 1 : 1 - Math.exp(-6 * dt));
  },

  toggleFull() {
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    } catch (e) { /* 무시 */ }
  },

  // ───────── 그리기 ─────────
  draw() {
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (!this.room) { ctx.fillStyle = '#05030a'; ctx.fillRect(0, 0, W, H); return; }
    const camX = Math.round(this.cam.x), room = this.room, p = this.player;
    UI.prompt(this.mode === 'town' ? this.promptSpot : null, camX);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(Fx.shakeX, Fx.shakeY);
    room.drawBack(ctx, camX);
    ctx.save(); ctx.translate(-camX, VOFF);
    if (room.drawEntsBack) room.drawEntsBack(ctx);
    for (const k of this.pickups) k.draw(ctx);
    for (const e of this.enemies) if (e.state === 'dying') e.draw(ctx);
    for (const e of this.enemies) if (e.state !== 'dying') e.draw(ctx);
    if (p) p.draw(ctx);
    for (const pr of this.projectiles) pr.draw(ctx);
    for (const b of this.pbolts) b.draw(ctx);
    ctx.restore();
    ctx.restore();

    // 빛
    const lights = room.lights(camX);
    if (p) lights.push({ x: p.x - camX, y: p.y - 28 + VOFF, r: 118, k: 0.62, color: 'rgba(255,215,160,A)' });
    for (const k of this.pickups) { const sx = k.x - camX; if (sx > -30 && sx < W + 30) lights.push({ x: sx, y: k.y - 3 + VOFF, r: 30, k: 0.7, color: k.glow() }); }
    for (const pr of this.projectiles) lights.push({ x: pr.x - camX, y: pr.y + VOFF, r: 60, k: 0.9, color: 'rgba(255,150,60,A)' });
    for (const b of this.pbolts) lights.push({ x: b.x - camX, y: b.y + VOFF, r: 54, k: 0.85, color: b.light });
    for (const e of this.enemies) {
      if (e.kind === 'ghost' && e.alpha > 0.3) lights.push({ x: e.x - camX, y: e.y - 20 + VOFF, r: 46, k: 0.6, color: 'rgba(150,110,255,A)' });
      else if (e.kind === 'angel') lights.push({ x: e.x - camX, y: e.y - 40 + VOFF, r: 150, k: 0.5 * e.alpha, color: 'rgba(255,190,150,A)' });
    }
    for (const e of Fx.effects) {
      if (e.def.file.indexOf('dark-bolt') === 0 && e.a.frame < 9) lights.push({ x: e.x - camX, y: e.y - 40 + VOFF, r: 120, k: 0.95, color: 'rgba(170,110,255,A)' });
      else if (e.def.file.indexOf('radiant') === 0) lights.push({ x: e.x - camX, y: e.y + VOFF, r: 80, k: 0.8, color: 'rgba(160,255,200,A)' });
      else if (e.def.file.indexOf('fire-bomb') === 0) lights.push({ x: e.x - camX, y: e.y + VOFF, r: 160, k: 1, color: 'rgba(255,170,80,A)' });
    }
    Lighting.render(ctx, lights, room.ambient ? room.ambient() : 'rgba(4,3,14,0.5)');

    // 빛난 뒤에 그리는 것들 (번쩍이는 효과는 어둠에 눌리지 않게)
    ctx.save(); ctx.translate(Fx.shakeX - camX, Fx.shakeY + VOFF);
    Fx.drawEffects(ctx); Fx.drawParts(ctx); Fx.drawText(ctx);
    ctx.restore();
    Fx.drawMotes(ctx, camX, room.t);
    room.drawFront(ctx, camX, p ? p.x - camX : W / 2);
    Bloom.render(ctx, 0.2);
    Fx.drawGrain(ctx);
    Fx.drawFlash(ctx);
    if (this.fade > 0) { ctx.globalAlpha = this.fade; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  },

  // ───────── 시험용 / 시연용 자동 조종 ─────────
  // 가까운 적에게 가서 때려요. aggressive 가 아니면 적이 없을 때 방 가운데를 어슬렁거려요.
  autoPilot(I, wander) {
    const g = this, p = g.player;
    const foes = g.enemies.filter((e) => e.alive);
    let t = null, bd = 1e9;
    for (const e of foes) { const d = Math.abs(e.x - p.x) + (e.y < FLOOR - 50 ? 30 : 0); if (d < bd) { bd = d; t = e; } }
    if (t) {
      const dx = t.x - p.x, reach = t.elite ? 40 : 34;
      if (Math.abs(dx) > reach + 2) { I.down.right = dx > 0; I.down.left = dx < 0; }
      else if (Math.abs(dx) < 14) { I.down.right = dx < 0; I.down.left = dx > 0; }
      if (Math.abs(dx) < 62) { p.dir = dx > 0 ? 1 : -1; if (g.tick % 11 === 0) I.pressed.attack = true; }
      if ((t.state === 'wind' || t.state === 'dash') && Math.abs(dx) < 60 && p.grounded) I.pressed.jump = true;
      if (t.y < FLOOR - 40 && Math.abs(dx) < 50 && p.grounded && g.tick % 40 === 0) I.pressed.jump = true;
    } else if (wander) {
      const tx = g.room.w * 0.45, dx = tx - p.x;
      if (Math.abs(dx) > 40) { I.down.right = dx > 0; I.down.left = dx < 0; p.dir = dx > 0 ? 1 : -1; }
    } else if (g.cleared) { I.down.right = true; }
  },
  demoBot(I) { if (this.mode === 'title' && this.player) this.autoPilot(I, true); },
  installBot() {
    Input.bot = (I) => {
      const g = Game;
      if (g.mode === 'title') { I.pressed.confirm = true; return; }
      if (g.mode === 'town') { if (!g.botGo) { g.botGo = true; g.goDungeon(); } return; }
      if (g.mode === 'over') { I.pressed.confirm = true; return; }
      if (g.mode !== 'play' || !g.player) return;
      g.autoPilot(I, false);
      if (g.enemies.some((e) => e.alive)) { if (g.tick % 47 === 0) I.pressed.skill1 = true; if (g.tick % 71 === 0) I.pressed.skill2 = true; }
      const a = g.room.altar;
      if (a && !a.used) { const dx = a.x - g.player.x; I.down.right = dx > 6; I.down.left = dx < -6; }
    };
  }
};

window.addEventListener('DOMContentLoaded', () => Game.init());
