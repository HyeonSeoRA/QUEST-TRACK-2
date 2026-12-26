'use strict';
// 3D 모델: 탑과 적을 기본 도형으로 조립한다 (각진 로우폴리 느낌)
TD.Models = (() => {
  const matCache = {};
  function mat(color, o = {}) {
    const key = color + JSON.stringify(o);
    if (!o.unique && matCache[key]) return matCache[key];
    const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.75, metalness: 0.05, flatShading: true }, o));
    delete m.unique;
    if (!o.unique) matCache[key] = m;
    return m;
  }
  function glow(color, intensity = 2.2, o = {}) { return mat(color, Object.assign({ emissive: color, emissiveIntensity: intensity, roughness: 0.4 }, o)); }
  function mesh(geo, m, x = 0, y = 0, z = 0) {
    const ms = new THREE.Mesh(geo, m);
    ms.position.set(x, y, z); ms.castShadow = true; ms.receiveShadow = true;
    return ms;
  }
  const G = {
    box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
    cyl: (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s),
    cone: (r, h, s = 8) => new THREE.ConeGeometry(r, h, s),
    sph: (r, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h),
    ico: (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
    dod: (r) => new THREE.DodecahedronGeometry(r, 0),
    oct: (r) => new THREE.OctahedronGeometry(r, 0),
    tor: (r, t, rs = 6, ts = 16, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, rs, ts, arc),
  };

  const STONE = '#a7a39a', STONE2 = '#8c887f', WOOD = '#8a5a35', WOOD2 = '#6b4428', GOLD = '#ffcf4a', IRON = '#3b3f47';

  // ---------- 탑 공통 받침 ----------
  function base(lvl, accent) {
    const g = new THREE.Group();
    g.add(mesh(G.cyl(1.0, 1.12, 0.5, 6), mat(STONE2), 0, 0.25, 0));
    g.add(mesh(G.cyl(0.92, 1.0, 0.2, 6), mat(STONE), 0, 0.6, 0));
    // 받침 둘레 작은 돌
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + 0.5;
      const s = mesh(G.dod(0.14 + (i % 2) * 0.05), mat(STONE2), Math.cos(a) * 1.1, 0.08, Math.sin(a) * 1.1);
      s.rotation.set(i, i * 2, 0); g.add(s);
    }
    if (lvl >= 1) g.add(mesh(G.tor(0.97, 0.05, 4, 6), mat(GOLD, { metalness: 0.7, roughness: 0.3 }), 0, 0.72, 0)).children.slice(-1)[0].rotation.x = Math.PI / 2;
    if (lvl >= 2) {
      for (let i = 0; i < 3; i++) {
        const a = i / 3 * Math.PI * 2;
        g.add(mesh(G.oct(0.12), glow(accent, 2.5), Math.cos(a) * 0.98, 0.95, Math.sin(a) * 0.98));
      }
    }
    return g;
  }

  // ---------- 화살탑 ----------
  function arrow(lvl) {
    const root = new THREE.Group(); root.add(base(lvl, '#ffd36b'));
    const h = 1.5 + lvl * 0.35;
    root.add(mesh(G.cyl(0.55, 0.7, h, 8), mat(WOOD), 0, 0.7 + h / 2, 0));
    // 나무 띠
    for (let i = 0; i < 2 + lvl; i++) {
      const b = mesh(G.cyl(0.6 + 0.02 * i, 0.6, 0.08, 8), mat(WOOD2), 0, 0.9 + i * (h / (2 + lvl)), 0); root.add(b);
    }
    const top = 0.7 + h;
    root.add(mesh(G.cyl(0.85, 0.65, 0.25, 8), mat(STONE), 0, top + 0.12, 0));
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      root.add(mesh(G.box(0.22, 0.3, 0.22), mat(STONE), Math.cos(a) * 0.72, top + 0.38, Math.sin(a) * 0.72));
    }
    // 지붕 대신 깃발 (레벨 3)
    if (lvl >= 2) {
      root.add(mesh(G.cyl(0.03, 0.03, 1.4, 4), mat(WOOD2), 0.62, top + 0.9, 0.62));
      const flag = mesh(G.box(0.02, 0.4, 0.6), mat('#d8443a'), 0.62, top + 1.4, 0.95); root.add(flag); root.userData.flag = flag;
    }
    const head = new THREE.Group(); head.position.set(0, top + 0.45, 0);
    head.add(mesh(G.box(0.18, 0.18, 1.0), mat(WOOD2), 0, 0, 0.05));
    const bow = mesh(G.tor(0.48, 0.05, 4, 10, Math.PI), mat(lvl >= 2 ? GOLD : WOOD, lvl >= 2 ? { metalness: 0.6 } : {}), 0, 0, 0.45);
    bow.rotation.x = Math.PI / 2; bow.rotation.z = Math.PI; head.add(bow);
    head.add(mesh(G.box(0.96, 0.02, 0.02), mat('#eeeeee'), 0, 0, 0.45));
    const bolt = mesh(G.cone(0.06, 0.4, 4), mat('#dddddd', { metalness: 0.6 }), 0, 0.08, 0.7); bolt.rotation.x = Math.PI / 2; head.add(bolt);
    root.add(head);
    return { root, head, muzzleY: top + 0.5 };
  }

  // ---------- 대포탑 ----------
  function cannon(lvl) {
    const root = new THREE.Group(); root.add(base(lvl, '#ff9a4a'));
    root.add(mesh(G.cyl(0.8, 0.95, 0.9, 8), mat(STONE2), 0, 1.15, 0));
    root.add(mesh(G.cyl(0.88, 0.82, 0.18, 8), mat(STONE), 0, 1.65, 0));
    const head = new THREE.Group(); head.position.set(0, 1.95, 0);
    head.add(mesh(G.sph(0.62, 10, 6), mat(IRON, { metalness: 0.6, roughness: 0.45 }), 0, 0, 0));
    const n = lvl >= 2 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const bx = n === 2 ? (i ? 0.25 : -0.25) : 0;
      const barrel = mesh(G.cyl(0.17 + lvl * 0.02, 0.24 + lvl * 0.02, 1.25, 10), mat(IRON, { metalness: 0.7, roughness: 0.35 }), bx, 0.12, 0.6);
      barrel.rotation.x = Math.PI / 2 - 0.35; head.add(barrel);
      const ring = mesh(G.tor(0.21 + lvl * 0.02, 0.05, 4, 10), mat(lvl >= 1 ? GOLD : STONE2, { metalness: 0.6 }), bx, 0.33, 1.16); ring.rotation.x = -0.35; head.add(ring);
    }
    // 뒤쪽 화약통
    head.add(mesh(G.cyl(0.22, 0.22, 0.4, 8), mat(WOOD), 0, 0.1, -0.6));
    root.add(head);
    return { root, head, muzzleY: 2.3 };
  }

  // ---------- 서리탑 ----------
  function frost(lvl) {
    const root = new THREE.Group(); root.add(base(lvl, '#9fe6ff'));
    root.add(mesh(G.cyl(0.45, 0.7, 1.1, 6), mat('#c9d6e2'), 0, 1.2, 0));
    const ice = mat('#9fe2ff', { emissive: '#3fb6ff', emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92 });
    const head = new THREE.Group(); head.position.set(0, 2.3 + lvl * 0.15, 0);
    const big = mesh(G.oct(0.55 + lvl * 0.08), ice, 0, 0.4, 0); big.scale.y = 1.8; head.add(big);
    for (let i = 0; i < 3 + lvl; i++) {
      const a = i / (3 + lvl) * Math.PI * 2;
      const s = mesh(G.oct(0.18), ice, Math.cos(a) * 0.75, 0.2 + (i % 2) * 0.35, Math.sin(a) * 0.75); s.scale.y = 2; head.add(s);
    }
    const ring = mesh(G.tor(0.95, 0.04, 4, 24), glow('#bff0ff', 1.6), 0, 0.1, 0); ring.rotation.x = Math.PI / 2; head.add(ring);
    root.add(head);
    return { root, head, spin: true, muzzleY: 2.7 };
  }

  // ---------- 번개탑 ----------
  function tesla(lvl) {
    const root = new THREE.Group(); root.add(base(lvl, '#d9b8ff'));
    const H = 2.0 + lvl * 0.35;
    root.add(mesh(G.cyl(0.18, 0.3, H, 8), mat(IRON, { metalness: 0.7, roughness: 0.35 }), 0, 0.7 + H / 2, 0));
    for (let i = 0; i < 3 + lvl; i++) {
      const c = mesh(G.tor(0.48 - i * 0.05, 0.08, 6, 16), mat('#c8743a', { metalness: 0.85, roughness: 0.3 }), 0, 1.1 + i * (H - 0.6) / (3 + lvl), 0);
      c.rotation.x = Math.PI / 2; root.add(c);
    }
    // 다리 3개
    for (let i = 0; i < 3; i++) {
      const a = i / 3 * Math.PI * 2;
      const leg = mesh(G.box(0.12, 1.2, 0.12), mat(IRON, { metalness: 0.6 }), Math.cos(a) * 0.45, 1.2, Math.sin(a) * 0.45);
      leg.rotation.z = Math.cos(a) * 0.35; leg.rotation.x = -Math.sin(a) * 0.35; root.add(leg);
    }
    const head = new THREE.Group(); head.position.set(0, 0.7 + H + 0.35, 0);
    const orb = mesh(G.ico(0.38 + lvl * 0.04, 1), glow('#d6b4ff', 2.6), 0, 0, 0); head.add(orb);
    const halo = mesh(G.tor(0.6, 0.03, 4, 20), glow('#fff0a0', 2.0), 0, 0, 0); head.add(halo);
    root.add(head);
    return { root, head, orb, halo, muzzleY: 0.7 + H + 0.35 };
  }

  const towerMakers = { arrow, cannon, frost, tesla };
  function tower(type, lvl) { return towerMakers[type](lvl); }

  // ---------- 적 ----------
  function eyes(group, y, z, sep, size, color = '#111', glowCol = null) {
    for (const s of [-1, 1]) {
      if (glowCol) group.add(mesh(G.sph(size, 6, 4), glow(glowCol, 3), s * sep, y, z));
      else {
        group.add(mesh(G.sph(size, 8, 6), mat('#ffffff', { roughness: 0.3 }), s * sep, y, z));
        group.add(mesh(G.sph(size * 0.55, 6, 4), mat(color), s * sep, y, z + size * 0.6));
      }
    }
  }

  function slime() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const m = mat('#6ee06a', { unique: true, roughness: 0.25, emissive: '#000000', transparent: true, opacity: 0.93, flatShading: false });
    const b = mesh(G.sph(0.55, 16, 12), m, 0, 0.45, 0); b.scale.set(1, 0.8, 1); body.add(b);
    body.add(mesh(G.sph(0.2, 8, 6), mat('#b8ffb0', { roughness: 0.2, flatShading: false }), -0.18, 0.72, 0.18));
    eyes(body, 0.55, 0.42, 0.18, 0.1);
    return { root, body, mats: [m], anim(t, e) { const k = Math.abs(Math.sin(t * 7 + e.id)); body.scale.set(1 + 0.12 * (1 - k), 0.85 + 0.25 * k, 1 + 0.12 * (1 - k)); body.position.y = k * 0.35; } };
  }

  function wolf() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const fur = mat('#7d8088', { unique: true, emissive: '#000000' }), dark = mat('#4b4d55'), belly = mat('#b9bcc4');
    body.add(mesh(G.box(0.5, 0.45, 1.0), fur, 0, 0.75, 0));
    body.add(mesh(G.box(0.42, 0.2, 0.8), belly, 0, 0.58, 0));
    const head = new THREE.Group(); head.position.set(0, 0.98, 0.58); body.add(head);
    head.add(mesh(G.box(0.42, 0.38, 0.42), fur, 0, 0, 0));
    head.add(mesh(G.box(0.24, 0.2, 0.3), dark, 0, -0.06, 0.32));
    for (const s of [-1, 1]) { const ear = mesh(G.cone(0.09, 0.24, 4), dark, s * 0.13, 0.28, -0.05); head.add(ear); }
    eyes(head, 0.06, 0.21, 0.12, 0.045, null, '#ff4030');
    const tail = mesh(G.box(0.12, 0.12, 0.55), dark, 0, 0.92, -0.68); tail.rotation.x = -0.6; body.add(tail);
    const legs = [];
    for (const [x, z] of [[-0.17, 0.35], [0.17, 0.35], [-0.17, -0.35], [0.17, -0.35]]) {
      const lg = new THREE.Group(); lg.position.set(x, 0.62, z);
      lg.add(mesh(G.box(0.13, 0.55, 0.13), dark, 0, -0.27, 0)); body.add(lg); legs.push(lg);
    }
    return { root, body, mats: [fur], anim(t, e) {
      const w = t * 16 + e.id;
      legs.forEach((l, i) => l.rotation.x = Math.sin(w + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.7);
      body.position.y = Math.abs(Math.sin(w)) * 0.1; tail.rotation.y = Math.sin(w * 0.5) * 0.4;
    } };
  }

  function golem(scale = 1, lava = false) {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const stone = mat(lava ? '#3a2c2a' : '#8b8478', { unique: true, emissive: '#000000' });
    const moss = mat(lava ? '#ff6a1a' : '#5e9a45', lava ? { emissive: '#ff4a10', emissiveIntensity: 2.2 } : {});
    const eyeC = lava ? '#ffdd55' : '#ff9a2a';
    const torso = mesh(G.dod(0.72), stone, 0, 1.25, 0); torso.scale.set(1.1, 1, 0.85); body.add(torso);
    body.add(mesh(G.dod(0.22), moss, 0.3, 1.75, 0.3));
    body.add(mesh(G.dod(0.18), moss, -0.4, 1.1, 0.45));
    const head = mesh(G.dod(0.36), stone, 0, 2.05, 0.15); body.add(head);
    eyes(body, 2.08, 0.46, 0.13, 0.07, null, eyeC);
    const arms = [];
    for (const s of [-1, 1]) {
      const a = new THREE.Group(); a.position.set(s * 0.85, 1.6, 0);
      a.add(mesh(G.dod(0.3), stone, 0, -0.1, 0)); a.add(mesh(G.dod(0.36), stone, 0, -0.7, 0.05));
      body.add(a); arms.push(a);
    }
    const legs = [];
    for (const s of [-1, 1]) { const l = mesh(G.box(0.38, 0.6, 0.42), stone, s * 0.35, 0.3, 0); body.add(l); legs.push(l); }
    if (lava) {
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2;
        const sp = mesh(G.cone(0.09, 0.4, 4), glow(GOLD, 1.4), Math.cos(a) * 0.25, 2.42, 0.15 + Math.sin(a) * 0.25); body.add(sp);
      }
      body.add(mesh(G.tor(0.3, 0.06, 4, 10), glow(GOLD, 1.2), 0, 2.3, 0.15)).children.slice(-1)[0].rotation.x = Math.PI / 2;
      const core = mesh(G.oct(0.25), glow('#ff5a10', 3.2), 0, 1.3, 0.62); body.add(core);
    }
    root.scale.setScalar(scale);
    return { root, body, mats: [stone], anim(t, e) {
      const w = t * 5 + e.id;
      legs[0].position.z = Math.sin(w) * 0.18; legs[1].position.z = -Math.sin(w) * 0.18;
      arms[0].rotation.x = Math.sin(w) * 0.4; arms[1].rotation.x = -Math.sin(w) * 0.4;
      body.rotation.z = Math.sin(w) * 0.05; body.position.y = Math.abs(Math.cos(w)) * 0.06;
    } };
  }

  function bat() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const skin = mat('#5a3d78', { unique: true, emissive: '#000000' }), wingM = mat('#3a2852', { side: THREE.DoubleSide });
    body.add(mesh(G.sph(0.32, 8, 6), skin, 0, 0, 0));
    for (const s of [-1, 1]) body.add(mesh(G.cone(0.08, 0.22, 4), skin, s * 0.14, 0.3, 0));
    eyes(body, 0.06, 0.26, 0.1, 0.05, null, '#ffe14a');
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(s * 0.25, 0.05, 0);
      const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(s * 0.9, 0.25); shape.lineTo(s * 0.75, -0.05); shape.lineTo(s * 0.55, 0.05); shape.lineTo(s * 0.35, -0.15); shape.lineTo(0, -0.1);
      const wm = mesh(new THREE.ShapeGeometry(shape), wingM); wm.rotation.x = -Math.PI / 2; w.add(wm);
      body.add(w); wings.push({ w, s });
    }
    return { root, body, mats: [skin], anim(t, e) {
      const f = Math.sin(t * 18 + e.id) * 0.9;
      wings.forEach(({ w, s }) => w.rotation.z = s * f);
      body.position.y = 2.6 + Math.sin(t * 3 + e.id) * 0.25;
    } };
  }

  function shaman() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const robe = mat('#b8323a', { unique: true, emissive: '#000000' });
    body.add(mesh(G.cone(0.5, 1.15, 7), robe, 0, 0.58, 0));
    body.add(mesh(G.tor(0.32, 0.06, 4, 10), mat(GOLD, { metalness: 0.6 }), 0, 0.85, 0)).children.slice(-1)[0].rotation.x = Math.PI / 2;
    const head = mesh(G.sph(0.28, 8, 6), mat('#7fb35a'), 0, 1.35, 0); body.add(head);
    for (const s of [-1, 1]) { const ear = mesh(G.cone(0.07, 0.3, 4), mat('#7fb35a'), s * 0.3, 1.4, 0); ear.rotation.z = -s * 1.2; body.add(ear); }
    eyes(body, 1.38, 0.24, 0.1, 0.05, null, '#7dff6a');
    const hat = mesh(G.cone(0.32, 0.6, 7), mat('#3a2a5a'), 0, 1.75, -0.03); hat.rotation.x = -0.25; body.add(hat);
    const staff = new THREE.Group(); staff.position.set(0.42, 0.2, 0.15); body.add(staff);
    staff.add(mesh(G.cyl(0.035, 0.035, 1.6, 5), mat(WOOD2), 0, 0.8, 0));
    staff.add(mesh(G.ico(0.15, 0), glow('#7dff6a', 3), 0, 1.68, 0));
    return { root, body, mats: [robe], anim(t, e) { body.position.y = Math.abs(Math.sin(t * 6 + e.id)) * 0.08; staff.rotation.z = Math.sin(t * 3 + e.id) * 0.15; body.rotation.z = Math.sin(t * 6 + e.id) * 0.04; } };
  }

  const enemyMakers = { slime, wolf, golem: () => golem(1.0), bat, shaman, boss: () => golem(1.9, true) };
  function enemy(type) { return enemyMakers[type](); }

  // ---------- 수정 ----------
  function keep(color) {
    const root = new THREE.Group();
    root.add(mesh(G.cyl(1.7, 2.0, 0.5, 8), mat(STONE2), 0, 0.25, 0));
    root.add(mesh(G.cyl(1.35, 1.5, 0.35, 8), mat(STONE), 0, 0.65, 0));
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      const p = mesh(G.box(0.35, 1.6 + (i % 2) * 0.5, 0.35), mat(STONE), Math.cos(a) * 1.85, 0.8 + (i % 2) * 0.25, Math.sin(a) * 1.85);
      p.rotation.y = -a; root.add(p);
      root.add(mesh(G.oct(0.14), glow(color, 2.4), Math.cos(a) * 1.85, 1.75 + (i % 2) * 0.5, Math.sin(a) * 1.85));
    }
    const cm = mat(color, { emissive: color, emissiveIntensity: 1.4, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.9, unique: true });
    const crystal = new THREE.Group(); crystal.position.y = 2.6; root.add(crystal);
    const c = mesh(G.oct(0.85), cm); c.scale.y = 1.9; crystal.add(c);
    const shards = [];
    for (let i = 0; i < 4; i++) { const s = mesh(G.oct(0.22), cm); s.scale.y = 1.8; crystal.add(s); shards.push(s); }
    return { root, crystal, cm, shards };
  }

  // 탑 미리보기 사진 (건설 단추에 쓰기)
  function thumbs(renderer) {
    const out = {};
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight('#dfefff', '#3a4a2a', 1.0));
    const sun = new THREE.DirectionalLight('#fff3dc', 2.4); sun.position.set(3, 6, 5); sc.add(sun);
    const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
    const rt = new THREE.WebGLRenderTarget(160, 160, { samples: 4 });
    const cv = document.createElement('canvas'); cv.width = cv.height = 160;
    const ctx = cv.getContext('2d');
    const px = new Uint8Array(160 * 160 * 4);
    for (const type of TD.TOWER_ORDER) {
      const m = tower(type, 2);
      sc.add(m.root);
      m.head.rotation.y = 0.7;
      const top = m.muzzleY + 0.6;
      cam.position.set(4.6, top * 0.55 + 2.4, 6.2); cam.lookAt(0, top * 0.48, 0);
      renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(sc, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, 160, 160, px);
      const img = ctx.createImageData(160, 160);
      for (let y = 0; y < 160; y++) for (let x = 0; x < 160; x++) {
        const si = ((159 - y) * 160 + x) * 4, di = (y * 160 + x) * 4;
        for (let k = 0; k < 3; k++) { const v = px[si + k] / 255; img.data[di + k] = Math.round(255 * Math.min(1, Math.pow(v, 1 / 2.2) * 1.05)); }
        img.data[di + 3] = px[si + 3];
      }
      ctx.clearRect(0, 0, 160, 160); ctx.putImageData(img, 0, 0);
      out[type] = cv.toDataURL();
      sc.remove(m.root);
    }
    renderer.setRenderTarget(null);
    rt.dispose();
    return out;
  }

  return { tower, enemy, keep, mat, glow, mesh, G, thumbs };
})();
