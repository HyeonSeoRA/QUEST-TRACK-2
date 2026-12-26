'use strict';
// 그리기: 카메라, 후처리, 게임 상태를 3D 모형에 옮기기, 마우스로 칸 고르기
TD.View = class {
  constructor(canvas, quality, audio) {
    this.q = quality; this.audio = audio;
    THREE.ColorManagement.legacyMode = false;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !quality.post, powerPreference: 'high-performance', preserveDrawingBuffer: TD.params.has('cap') });
    // 해상도는 컴퓨터가 버거워하면 저절로 낮췄다가, 여유가 생기면 다시 올린다
    this.prMax = Math.min(window.devicePixelRatio || 1, quality.pixelRatio);
    this.prMin = Math.max(0.6, this.prMax * 0.5);
    this.pr = this.prMax; this.ft = 1 / 60; this.prT = 0; this.goodT = 0; this.frameN = 0;
    this.adaptive = !TD.params.has('cap') && !TD.params.has('norender');
    r.setPixelRatio(this.pr);
    r.shadowMap.enabled = quality.shadows; r.shadowMap.type = THREE.PCFSoftShadowMap;
    // 그림자는 두 프레임에 한 번만 다시 그린다 (적이 천천히 움직여서 티가 안 난다)
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 900);
    this.cam = { yaw: -0.35, pitch: 0.95, dist: 46, tx: 0, tz: 1.5, goal: null };
    this.layer = document.getElementById('fxLayer');
    this.fx = new TD.FX(this.scene, this.camera, this.layer);
    this.setupPost();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.enemyViews = new Map(); this.towerViews = new Map(); this.shotViews = new Map();
    this.time = 0;
    // 미리보기 (유령 탑 + 사정거리 고리)
    this.ghost = null; this.ghostType = null;
    const rg = new THREE.RingGeometry(0.97, 1, 96); rg.rotateX(-Math.PI / 2);
    this.rangeRing = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, depthWrite: false }));
    const dg = new THREE.CircleGeometry(1, 96); dg.rotateX(-Math.PI / 2);
    this.rangeDisc = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.1, depthWrite: false }));
    this.rangeRing.visible = this.rangeDisc.visible = false;
    this.scene.add(this.rangeRing, this.rangeDisc);
    const tg = new THREE.PlaneGeometry(1.9, 1.9); tg.rotateX(-Math.PI / 2);
    this.tileMark = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: '#7dff8a', transparent: true, opacity: 0.35, depthWrite: false }));
    this.tileMark.visible = false; this.scene.add(this.tileMark);
    this.selMark = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.06, 6, 40), new THREE.MeshBasicMaterial({ color: '#ffe680' }));
    this.selMark.rotation.x = Math.PI / 2; this.selMark.visible = false; this.scene.add(this.selMark);
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.barGeo = new THREE.PlaneGeometry(1, 0.13);
  }

  setupPost() {
    const r = this.renderer;
    if (!this.q.post) { r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; return; }
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.q.msaa });
    const comp = this.composer = new THREE.EffectComposer(r, rt);
    comp.addPass(new THREE.RenderPass(this.scene, this.camera));
    this.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.4, 1.25);
    comp.addPass(this.bloom);
    this.final = new THREE.ShaderPass({
      uniforms: { tDiffuse: { value: null }, exposure: { value: 1.0 }, vig: { value: 0.35 }, danger: { value: 0 }, sat: { value: 1.04 },
        tilt: { value: this.q.tilt || 0 }, px: { value: new THREE.Vector2(1 / 1024, 1 / 1024) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D tDiffuse; uniform float exposure, vig, danger, sat, tilt; uniform vec2 px; varying vec2 vUv;
        vec3 aces(vec3 x){ const float a=2.51, b=0.03, c=2.43, d=0.59, e=0.14; return clamp((x*(a*x+b))/(x*(c*x+d)+e), 0.0, 1.0); }
        void main(){
          vec3 c = texture2D(tDiffuse, vUv).rgb;
          // 미니어처 사진처럼 화면 위아래를 살짝 흐리게
          float bl = smoothstep(0.2, 0.52, abs(vUv.y - 0.5)) * tilt;
          if (bl > 0.02) {
            vec3 acc = c; float ws = 1.0;
            for (int i = 1; i < 10; i++) {
              float fi = float(i), r = sqrt(fi / 9.0) * bl * 7.0, a = fi * 2.39996;
              acc += texture2D(tDiffuse, vUv + vec2(cos(a), sin(a)) * r * px).rgb; ws += 1.0;
            }
            c = acc / ws;
          }
          c *= exposure;
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l), c, sat), 0.0);
          c = aces(c);
          c = pow(c, vec3(1.0/2.2));
          vec2 q = vUv - 0.5; float v = smoothstep(0.85, 0.2, length(q * vec2(1.0, 1.15)));
          c *= mix(1.0 - vig, 1.0, v);
          c = mix(c, c * vec3(1.25, 0.6, 0.6), danger * (1.0 - v));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    comp.addPass(this.final);
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); this.bloom.resolution.set(w / 2, h / 2); }
    const pr = this.renderer.getPixelRatio();
    if (this.final) this.final.uniforms.px.value.set(1 / (w * pr), 1 / (h * pr)).multiplyScalar(pr);
    TD.pxScale = h * pr / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
  }

  // ---------- 지도 바꾸기 ----------
  setGame(game) {
    if (this.world) this.world.dispose();
    for (const m of [this.enemyViews, this.towerViews, this.shotViews]) { for (const v of m.values()) this.scene.remove(v.root || v); m.clear(); }
    this.fx.clear();
    this.g = game;
    this.world = new TD.World(this.scene, game, this.q);
    const th = TD.THEMES[game.map.theme];
    this.dustCol = th.liquid === 'ice' ? '#e8f0f8' : th.liquid === 'lava' ? '#6a5048' : th.path;
    if (this.final) this.final.uniforms.exposure.value = th.exposure;
    else this.renderer.toneMappingExposure = TD.THEMES[game.map.theme].exposure;
    this.hideGhost(); this.select(null);
  }

  // ---------- 카메라 ----------
  updateCamera(dt) {
    const c = this.cam;
    c.pitch = Math.max(0.35, Math.min(1.35, c.pitch)); c.dist = Math.max(16, Math.min(72, c.dist));
    const lim = 18; c.tx = Math.max(-lim, Math.min(lim, c.tx)); c.tz = Math.max(-lim * 0.7, Math.min(lim * 0.7, c.tz));
    const s = this.fx.shake * 0.35;
    const cp = Math.cos(c.pitch);
    this.camera.position.set(c.tx + Math.sin(c.yaw) * cp * c.dist + (Math.random() - 0.5) * s, Math.sin(c.pitch) * c.dist + (Math.random() - 0.5) * s, c.tz + Math.cos(c.yaw) * cp * c.dist);
    this.camera.lookAt(c.tx, 0, c.tz);
  }

  pickTile(mx, my) {
    const v = new THREE.Vector2(mx / this.w * 2 - 1, -(my / this.h) * 2 + 1);
    this.ray.setFromCamera(v, this.camera);
    const p = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(this.plane, p)) return null;
    const t = this.g.worldToTile(p.x, p.z);
    return { c: t.c, r: t.r, x: p.x, z: p.z };
  }

  showGhost(type, c, r, ok) {
    if (this.ghostType !== type) {
      if (this.ghost) this.scene.remove(this.ghost.root);
      this.ghost = TD.Models.tower(type, 0); this.ghostType = type;
      this.ghost.root.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.55; o.castShadow = false; } });
      this.scene.add(this.ghost.root);
    }
    const p = this.g.tileToWorld(c, r);
    this.ghost.root.visible = true; this.ghost.root.position.set(p.x, 0, p.z);
    this.ghost.root.traverse(o => { if (o.material) o.material.emissive && o.material.emissive.set(ok ? '#103010' : '#501010'); });
    const R = TD.TOWERS[type].lv[0].range;
    this.showRange(p.x, p.z, R, ok ? '#a8ffb0' : '#ff7a7a');
    this.tileMark.visible = true; this.tileMark.position.set(p.x, 0.08, p.z); this.tileMark.material.color.set(ok ? '#7dff8a' : '#ff5a5a');
    this.world.gridLines.visible = true;
  }
  hideGhost() {
    if (this.ghost) this.ghost.root.visible = false;
    this.tileMark.visible = false;
    if (this.world) this.world.gridLines.visible = false;
    if (!this.selected) this.rangeRing.visible = this.rangeDisc.visible = false;
  }
  showRange(x, z, R, color) {
    for (const m of [this.rangeRing, this.rangeDisc]) { m.visible = true; m.position.set(x, 0.1, z); m.scale.setScalar(R); m.material.color.set(color); }
  }
  select(t) {
    this.selected = t;
    if (!t) { this.selMark.visible = false; this.rangeRing.visible = this.rangeDisc.visible = false; return; }
    this.selMark.visible = true; this.selMark.position.set(t.x, 0.15, t.z);
    this.showRange(t.x, t.z, this.g.stat(t).range, '#ffe680');
  }

  // ---------- 모형 맞추기 ----------
  makeTowerView(t) {
    const m = TD.Models.tower(t.type, t.lvl);
    m.root.position.set(t.x, 0, t.z);
    m.lvl = t.lvl; m.pop = 0.001; m.recoil = 0;
    this.scene.add(m.root);
    this.towerViews.set(t.id, m);
    return m;
  }
  makeEnemyView(e) {
    const m = TD.Models.enemy(e.type);
    const bar = new THREE.Group();
    const bg = new THREE.Mesh(this.barGeo, new THREE.MeshBasicMaterial({ color: '#1a1a1a', transparent: true, opacity: 0.75, depthWrite: false }));
    const fg = new THREE.Mesh(this.barGeo, new THREE.MeshBasicMaterial({ color: '#6dff6a', depthWrite: false }));
    fg.position.z = 0.001; bar.add(bg, fg);
    const sz = TD.ENEMIES[e.type].size;
    bar.position.y = e.fly ? 3.4 : (e.type === 'boss' ? 5.4 : e.type === 'golem' ? 2.9 : 1.6 + sz);
    bar.scale.x = e.type === 'boss' ? 3 : 1.1;
    bar.renderOrder = 10; bg.renderOrder = 10; fg.renderOrder = 11;
    m.root.add(bar); m.bar = bar; m.fg = fg; bar.visible = false;
    m.root.position.set(e.x, 0, e.z);
    m.root.scale.multiplyScalar(0.01); m.grow = 0;
    // 그림자 원 (날아다니는 적)
    if (e.fly) {
      const sh = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false }));
      sh.position.y = 0.06; m.root.add(sh);
    }
    m.baseScale = m.root.scale.x / 0.01;
    this.scene.add(m.root);
    this.enemyViews.set(e.id, m);
    return m;
  }

  sync(dt) {
    const g = this.g, t = this.time;
    // 적
    const alive = new Set();
    for (const e of g.enemies) {
      alive.add(e.id);
      const v = this.enemyViews.get(e.id) || this.makeEnemyView(e);
      v.grow = Math.min(1, v.grow + dt * 3);
      v.root.scale.setScalar(v.baseScale * (0.2 + 0.8 * v.grow));
      v.root.position.x += (e.x - v.root.position.x) * Math.min(1, dt * 20);
      v.root.position.z += (e.z - v.root.position.z) * Math.min(1, dt * 20);
      const ang = Math.atan2(e.dx, e.dz);
      let da = ang - v.root.rotation.y; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      v.root.rotation.y += da * Math.min(1, dt * 8);
      v.anim(t * (e.slowF ? 1 - e.slowF * 0.7 : 1), e);
      // 발밑 먼지
      if (!e.fly && Math.random() < dt * (e.type === 'boss' ? 7 : e.type === 'golem' ? 3 : e.type === 'wolf' ? 2.5 : 1.2)) {
        const big = e.type === 'boss' ? 1.6 : e.type === 'golem' ? 0.9 : 0.5;
        this.fx.dust(e.x + (Math.random() - 0.5) * 0.4, e.z + (Math.random() - 0.5) * 0.4, big, this.dustCol);
      }
      const hp = e.hp / e.maxHp;
      v.bar.visible = hp < 0.999 || e.type === 'boss';
      if (v.bar.visible) {
        v.bar.quaternion.copy(v.root.quaternion).invert().multiply(this.camera.quaternion);
        v.fg.scale.x = Math.max(0.001, hp); v.fg.position.x = -(1 - hp) / 2;
        v.fg.material.color.setHSL(hp * 0.33, 0.9, 0.55);
      }
      const hitK = Math.max(0, 1 - (g.time - e.hitT) * 8);
      for (const mm of v.mats) {
        if (e.slowF > 0) mm.emissive.setRGB(0.1 + hitK, 0.35 + hitK, 0.8 + hitK);
        else mm.emissive.setRGB(hitK, hitK, hitK);
        mm.emissiveIntensity = 1;
      }
    }
    for (const [id, v] of this.enemyViews) if (!alive.has(id)) { this.scene.remove(v.root); this.enemyViews.delete(id); }
    // 탑
    const tw = new Set();
    for (const tt of g.towers) {
      tw.add(tt.id);
      let v = this.towerViews.get(tt.id);
      if (v && v.lvl !== tt.lvl) { this.scene.remove(v.root); this.towerViews.delete(tt.id); v = null; }
      if (!v) v = this.makeTowerView(tt);
      if (v.pop < 1) { v.pop = Math.min(1, v.pop + dt * 3.5); const k = v.pop; const e = 1 + Math.sin(k * Math.PI) * 0.25; v.root.scale.set(k < 1 ? e : 1, k * e, k < 1 ? e : 1); }
      if (v.spin) { v.head.rotation.y += dt * (tt.stun > 0 ? 0 : 1.2); v.head.position.y = v.muzzleY - 0.4 + Math.sin(t * 2 + tt.id) * 0.12; }
      else {
        const want = Math.atan2(tt.aimX - tt.x, tt.aimZ - tt.z);
        let da = want - v.head.rotation.y; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        v.head.rotation.y += da * Math.min(1, dt * 12);
      }
      const rk = Math.max(0, 1 - (g.time - tt.fireT) * 6);
      if (tt.type === 'cannon') v.head.position.y = 1.95 - rk * 0.12;
      if (tt.type === 'tesla') { v.halo.rotation.x = t * 2; v.halo.rotation.y = t * 1.3; v.orb.scale.setScalar(1 + rk * 0.5 + Math.sin(t * 9) * 0.05); }
      if (v.root.userData.flag) v.root.userData.flag.rotation.y = Math.sin(t * 3 + tt.id) * 0.3;
      if (tt.stun > 0 && Math.random() < dt * 8) this.fx.spark(tt.x + (Math.random() - 0.5), 2 + Math.random() * 1.5, tt.z + (Math.random() - 0.5), '#ff7040', 0.5, 0.3);
    }
    for (const [id, v] of this.towerViews) if (!tw.has(id)) { this.scene.remove(v.root); this.towerViews.delete(id); }
    if (this.selected && !g.towers.includes(this.selected)) this.select(null);
    // 화살과 포탄
    const sh = new Set();
    for (const s of g.shots) {
      sh.add(s.id);
      let m = this.shotViews.get(s.id);
      if (!m) {
        if (s.kind === 'arrow') {
          m = new THREE.Group();
          const shaft = TD.Models.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 4).rotateX(Math.PI / 2), TD.Models.mat('#8a5a35'));
          const tip = TD.Models.mesh(new THREE.ConeGeometry(0.07, 0.2, 4).rotateX(Math.PI / 2), TD.Models.glow('#fff2b0', 1.5), 0, 0, 0.45);
          m.add(shaft, tip);
        } else {
          m = TD.Models.mesh(new THREE.SphereGeometry(0.24, 10, 8), TD.Models.mat('#222428', { metalness: 0.6, roughness: 0.4 }));
        }
        this.scene.add(m); this.shotViews.set(s.id, m);
      }
      m.position.set(s.x, s.y, s.z);
      if (s.kind === 'arrow' && s.vx !== undefined) m.lookAt(s.x + s.vx, s.y + s.vy, s.z + s.vz);
      if (s.kind === 'shell' && Math.random() < 0.7) this.fx.puff(s.x, s.y, s.z, 0.5, 0.6, '#b0aaa0');
    }
    for (const [id, m] of this.shotViews) if (!sh.has(id)) { this.scene.remove(m); this.shotViews.delete(id); }
    if (this.selected) this.selMark.rotation.z += dt;
    this.tileMark.material.opacity = 0.3 + Math.sin(t * 6) * 0.1;
  }

  // ---------- 사건 → 효과 ----------
  handle(ev) {
    const fx = this.fx, A = this.audio;
    switch (ev.k) {
      case 'shoot': {
        const t = ev.t, v = this.towerViews.get(t.id);
        if (t.type === 'arrow') A.play('arrow');
        if (t.type === 'cannon') {
          A.play('cannon');
          const a = Math.atan2(t.aimX - t.x, t.aimZ - t.z);
          const mx = t.x + Math.sin(a) * 1.3, mz = t.z + Math.cos(a) * 1.3;
          fx.sparks(mx, 2.4, mz, '#ffb060', 6, 3, 0.6);
          for (let i = 0; i < 4; i++) fx.puff(mx, 2.4, mz, 0.9, 0.9);
          fx.flash(mx, 2.6, mz, '#ffaa55', 3, 6);
        }
        break;
      }
      case 'hit': fx.sparks(ev.x, ev.y, ev.z, '#fff0b0', 3, 2.5, 0.35); A.play('hit'); break;
      case 'boom':
        A.play('boom');
        fx.sparks(ev.x, 0.6, ev.z, '#ffa040', 14, 7, 1.2);
        fx.spark(ev.x, 0.8, ev.z, '#ffd080', ev.r * 2.2, 0.3);
        fx.burst(ev.x, 0.3, ev.z, TD.THEMES[this.g.map.theme].path2, 8, 5, 0.14);
        for (let i = 0; i < 6; i++) fx.puff(ev.x + (Math.random() - 0.5) * ev.r, 0.5, ev.z + (Math.random() - 0.5) * ev.r, 1.4, 1.2, '#6a625a');
        fx.ring(ev.x, 0.12, ev.z, '#ffb070', 0.3, ev.r, 0.45);
        fx.flash(ev.x, 1.5, ev.z, '#ff9a40', 8, 12);
        fx.addShake(0.25);
        break;
      case 'pulse': {
        const t = ev.t; A.play('frost');
        fx.ring(t.x, 0.15, t.z, '#a8ecff', 0.5, ev.range, 0.55, 0.9);
        fx.ring(t.x, 1.2, t.z, '#e0f8ff', 0.3, ev.range * 0.6, 0.4, 0.5);
        for (let i = 0; i < 10; i++) { const a = Math.random() * 6.28, r = Math.random() * ev.range; fx.spark(t.x + Math.cos(a) * r, 0.4 + Math.random(), t.z + Math.sin(a) * r, '#bff0ff', 0.4, 0.6, 0, 0.8, 0); }
        break;
      }
      case 'zap':
        A.play('zap');
        fx.bolt(ev.pts, '#d8b8ff');
        for (let i = 1; i < ev.pts.length; i++) fx.sparks(ev.pts[i].x, ev.pts[i].y, ev.pts[i].z, '#e6d0ff', 3, 3, 0.45);
        fx.flash(ev.pts[0].x, ev.pts[0].y, ev.pts[0].z, '#c9a2ff', 3, 8);
        break;
      case 'kill': {
        const e = ev.e, E = TD.ENEMIES[e.type];
        const y = e.fly ? 2.6 : 0.6;
        const col = { slime: '#6ee06a', wolf: '#7d8088', golem: '#8b8478', bat: '#5a3d78', shaman: '#b8323a', boss: '#ff6a1a' }[e.type];
        fx.burst(e.x, y, e.z, col, e.type === 'boss' ? 60 : e.type === 'golem' ? 16 : 9, e.type === 'boss' ? 9 : 4.5, e.type === 'boss' ? 0.4 : 0.17);
        fx.sparks(e.x, y + 0.3, e.z, '#ffffff', 4, 3, 0.4);
        fx.text(e.x, y + 1.2, e.z, '+' + e.gold, 'gold');
        A.play('kill'); A.play('coin');
        if (e.type === 'boss') { fx.addShake(1); fx.flash(e.x, 3, e.z, '#ffaa40', 10, 20); for (let i = 0; i < 12; i++) fx.puff(e.x + (Math.random() - 0.5) * 3, 1, e.z + (Math.random() - 0.5) * 3, 2.2, 1.6, '#4a3a34'); }
        break;
      }
      case 'leak': {
        const e = ev.e, k = this.world.keep.root.position;
        this.world.keepFlash = 1;
        fx.sparks(k.x, 2.8, k.z, '#ff5060', 14, 6, 0.8);
        fx.ring(k.x, 0.2, k.z, '#ff4050', 0.5, 4, 0.5);
        fx.text(k.x, 4.5, k.z, '-' + e.lives + ' ♥', 'hurt');
        fx.addShake(0.5);
        A.play('leak');
        break;
      }
      case 'heal': fx.ring(ev.e.x, 0.15, ev.e.z, '#7dff6a', 0.3, 3.6, 0.6, 0.7); fx.sparks(ev.e.x, 1.8, ev.e.z, '#9dff8a', 5, 2, 0.4); A.play('heal'); break;
      case 'roar':
        fx.ring(ev.e.x, 0.2, ev.e.z, '#ff7a3a', 0.5, 6.5, 0.8, 0.9); fx.ring(ev.e.x, 0.25, ev.e.z, '#ffd070', 0.3, 5, 0.6, 0.6);
        fx.addShake(0.8); A.play('roar');
        for (const t of ev.towers) fx.text(t.x, 3.6, t.z, '멈춤!', 'stun');
        break;
      case 'build': {
        const t = ev.t; A.play('build');
        fx.burst(t.x, 0.3, t.z, '#b8b0a0', 10, 3.5, 0.15);
        for (let i = 0; i < 5; i++) fx.puff(t.x + (Math.random() - 0.5) * 1.6, 0.3, t.z + (Math.random() - 0.5) * 1.6, 1.0, 0.8, '#c8c0b0');
        fx.ring(t.x, 0.12, t.z, '#ffffff', 0.5, 1.8, 0.4, 0.6);
        break;
      }
      case 'upgrade': {
        const t = ev.t; A.play('upgrade');
        fx.ring(t.x, 0.15, t.z, TD.TOWERS[t.type].color, 0.4, 2.4, 0.6);
        for (let i = 0; i < 18; i++) fx.spark(t.x + (Math.random() - 0.5) * 1.6, 0.4 + Math.random() * 2, t.z + (Math.random() - 0.5) * 1.6, TD.TOWERS[t.type].color, 0.5, 0.9, 0, 2.5, 0);
        const v = this.towerViews.get(t.id); if (v) v.pop = 0.6;
        if (this.selected === t) this.select(t);
        break;
      }
      case 'sell': {
        const t = ev.t; A.play('sell');
        fx.burst(t.x, 1.2, t.z, '#a7a39a', 18, 4, 0.2);
        fx.text(t.x, 2.5, t.z, '+' + this.g.sellValue(t), 'gold');
        for (let i = 0; i < 6; i++) fx.puff(t.x + (Math.random() - 0.5) * 1.6, 0.4, t.z + (Math.random() - 0.5) * 1.6, 1.2, 1, '#c8c0b0');
        break;
      }
      case 'spawn': {
        const p = (this.world.portals[ev.e.ri] || this.world.portal).position;
        fx.sparks(p.x, 1.8, p.z, '#d090ff', 4, 2.5, 0.5);
        break;
      }
    }
  }

  consume() { for (const ev of this.g.events) this.handle(ev); this.g.events.length = 0; }
  adapt(dt) {
    if (!this.adaptive || document.hidden) return;
    this.ft += (dt - this.ft) * 0.05;
    this.prT += dt; if (this.prT < 1) return; this.prT = 0;
    let pr = this.pr;
    if (this.ft > 1 / 45 && pr > this.prMin) { pr = Math.max(this.prMin, pr - 0.15); this.goodT = 0; }
    else if (this.ft < 1 / 57) { this.goodT++; if (this.goodT >= 6 && pr < this.prMax) { pr = Math.min(this.prMax, pr + 0.1); this.goodT = 0; } }
    else this.goodT = 0;
    if (pr !== this.pr) { this.pr = pr; this.renderer.setPixelRatio(pr); this.resize(); }
  }
  render(dt) {
    this.time += dt;
    this.adapt(dt);
    if (this.q.shadows && (this.frameN++ & 1) === 0) this.renderer.shadowMap.needsUpdate = true;
    if (this.g) {
      this.world.update(this.time, dt);
      this.consume();
      this.sync(dt);
    }
    this.fx.update(dt, this.w, this.h);
    this.updateCamera(dt);
    if (this.final && this.g) {
      const d = this.g.lives / this.g.maxLives < 0.3 && this.g.state === 'play' ? 0.4 + Math.sin(this.time * 4) * 0.15 : 0;
      this.final.uniforms.danger.value += (d - this.final.uniforms.danger.value) * Math.min(1, dt * 4);
    }
    if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
  }
};
