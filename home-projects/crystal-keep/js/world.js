'use strict';
// 세상 만들기: 하늘, 빛, 땅(언덕과 길), 물·용암, 나무·바위, 구름, 떠다니는 알갱이, 문과 수정
TD.World = class {
  constructor(scene, game, quality) {
    this.scene = scene; this.g = game; this.q = quality;
    this.th = TD.THEMES[game.map.theme];
    this.root = new THREE.Group(); scene.add(this.root);
    this.rand = TD.seeded(game.mapIndex * 101 + 7);
    this.anims = [];
    this.buildSky();
    this.buildLights();
    this.buildTerrain();
    this.buildLiquid();
    this.buildDeco();
    this.buildClouds();
    this.buildParticles();
    this.buildPortal();
    this.buildKeep();
    this.buildGridLines();
  }
  dispose() {
    this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    this.scene.remove(this.root);
    this.scene.fog = null;
  }

  // ---------- 높이 ----------
  pathDist(x, z) {
    const P = this.g.pts; let best = 1e9;
    // 입구 바깥으로 길을 더 늘여서 문까지 이어지게
    const a0 = P[0], a1 = P[1];
    const ext = { x: a0.x - (a1.x - a0.x) / Math.hypot(a1.x - a0.x, a1.z - a0.z) * 6, z: a0.z - (a1.z - a0.z) / Math.hypot(a1.x - a0.x, a1.z - a0.z) * 6 };
    const segs = [[ext, a0]];
    for (let i = 0; i < P.length - 1; i++) segs.push([P[i], P[i + 1]]);
    for (const [a, b] of segs) {
      const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz;
      let t = L2 ? ((x - a.x) * dx + (z - a.z) * dz) / L2 : 0; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
      if (d < best) best = d;
    }
    return best;
  }
  liquidDist(x, z) {
    let best = 1e9; const S = TD.TILE, M = this.g.map;
    for (const [c0, r0, w, h, kind] of M.block) {
      if (kind !== 'water') continue;
      const a = this.g.tileToWorld(c0, r0);
      const x0 = a.x - S / 2, z0 = a.z - S / 2, x1 = x0 + w * S, z1 = z0 + h * S;
      const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1);
      const inside = dx === 0 && dz === 0;
      const d = inside ? -Math.min(x - x0, x1 - x, z - z0, z1 - z) : Math.hypot(dx, dz);
      if (d < best) best = d;
    }
    return best + TD.fbm(x * 0.35 + 11, z * 0.35) * 0.45;   // 물가를 울퉁불퉁하게
  }
  outside(x, z) {
    const M = this.g.map, S = TD.TILE;
    const hw = M.cols * S / 2 + 0.6, hh = M.rows * S / 2 + 0.6;
    const dx = Math.max(0, Math.abs(x) - hw), dz = Math.max(0, Math.abs(z) - hh);
    return Math.hypot(dx, dz);
  }
  height(x, z) {
    const n = TD.fbm(x * 0.09, z * 0.09);
    const o = this.outside(x, z);
    let h = n * 0.12;
    if (o > 0) {
      const k = Math.min(1, o / 3);
      h += (k * k * (3 - 2 * k)) * (1.5 + o * 0.55) * (0.65 + 0.7 * TD.fbm(x * 0.05 + 9, z * 0.05 - 3)) + TD.fbm(x * 0.2, z * 0.2) * o * 0.12;
    }
    const pd = this.pathDist(x, z);
    if (pd < 1.6) { const k = 1 - Math.max(0, pd - 0.9) / 0.7; h = h * (1 - k) - 0.14 * k; }
    const ld = this.liquidDist(x, z);
    if (ld < 0.6) { const k = Math.min(1, (0.6 - ld) / 1.4); h = h * (1 - k) - 1.0 * k; }
    return h;
  }

  buildSky() {
    const th = this.th;
    const geo = new THREE.SphereGeometry(420, 32, 16);
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(th.skyTop) }, bot: { value: new THREE.Color(th.skyBot) }, sunDir: { value: new THREE.Vector3(0.5, 0.45, -0.6).normalize() }, sunCol: { value: new THREE.Color(th.sun) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top, bot, sunDir, sunCol; varying vec3 vP;
        void main(){ float h = clamp(vP.y * 1.6 + 0.15, 0.0, 1.0); vec3 c = mix(bot, top, pow(h, 0.8));
          float s = max(dot(vP, sunDir), 0.0); c += sunCol * (pow(s, 300.0) * 3.0 + pow(s, 8.0) * 0.25);
          gl_FragColor = vec4(c, 1.0); }`,
    });
    this.sky = new THREE.Mesh(geo, m); this.root.add(this.sky);
    this.scene.fog = new THREE.Fog(new THREE.Color(th.fog), th.fogNear, th.fogFar);
  }

  buildLights() {
    const th = this.th;
    this.hemi = new THREE.HemisphereLight(th.hemiSky, th.hemiGround, th.hemiI); this.root.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(th.sun, th.sunI);
    sun.position.set(22, 30, -16);
    sun.castShadow = this.q.shadows;
    const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 28; sc.bottom = -28; sc.near = 5; sc.far = 90;
    sun.shadow.mapSize.set(this.q.shadowSize, this.q.shadowSize);
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    this.root.add(sun); this.root.add(sun.target);
    // 반대쪽에서 은은한 빛
    const fill = new THREE.DirectionalLight(th.skyTop, 0.35); fill.position.set(-20, 12, 20); this.root.add(fill);
  }

  buildTerrain() {
    const th = this.th, R = this.rand;
    const W = 130, H = 104, SEG_W = this.q.terrainSeg * 1.25 | 0, SEG_H = this.q.terrainSeg;
    const geo = new THREE.PlaneGeometry(W, H, SEG_W, SEG_H); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, cols = new Float32Array(pos.count * 3);
    const grass = th.grass.map(c => new THREE.Color(c)), pathC = new THREE.Color(th.path), path2 = new THREE.Color(th.path2);
    const hill = new THREE.Color(th.hill), hill2 = new THREE.Color(th.hill2), peak = new THREE.Color(th.peak), rock = new THREE.Color(th.rock);
    const liq = new THREE.Color(th.liquid === 'lava' ? '#2a1a16' : th.liquid === 'ice' ? '#cfe6f2' : '#8a7a58');
    const c = new THREE.Color(), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = this.height(x, z); pos.setY(i, h);
      const n = TD.fbm(x * 0.25 + 3, z * 0.25 - 7), n2 = TD.fbm(x * 0.07, z * 0.07);
      const gi = Math.max(0, Math.min(grass.length - 1.001, (n2 * 0.5 + 0.5) * (grass.length - 1)));
      c.copy(grass[gi | 0]).lerp(grass[(gi | 0) + 1], gi % 1);
      c.multiplyScalar(0.93 + n * 0.12);
      const o = this.outside(x, z);
      if (o > 0) {
        const k = Math.min(1, o / 6);
        tmp.copy(hill).lerp(hill2, Math.max(0, Math.min(1, n2 * 0.8 + 0.4)));
        c.lerp(tmp, k);
        if (h > 7) c.lerp(peak, Math.min(1, (h - 7) / 5));
      }
      const pd = this.pathDist(x, z);
      if (pd < 1.25) { tmp.copy(pathC).lerp(path2, Math.max(0, Math.min(1, n * 0.9 + 0.5))); c.lerp(tmp, Math.min(1, (1.25 - pd) / 0.3)); }
      const ld = this.liquidDist(x, z);
      if (ld < 1.4 && th.liquid === 'water') c.lerp(new THREE.Color('#d8c48a'), Math.max(0, Math.min(1, (1.4 - ld) / 0.5)) * 0.8);
      if (ld < 0.8) c.lerp(liq, Math.min(1, (0.8 - ld) / 0.6));
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: this.q.flatTerrain });
    const t = new THREE.Mesh(geo, m); t.receiveShadow = true; this.root.add(t);
    this.terrain = t;
    // 길가 돌 조각
    const stones = [];
    for (let i = 0; i < this.g.pts.length - 1; i++) {
      const a = this.g.pts[i], b = this.g.pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z);
      for (let d = 0; d < L; d += 0.9) {
        for (const s of [-1, 1]) {
          if (R() < 0.45) continue;
          const nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
          const x = a.x + (b.x - a.x) * d / L + nx * s * (1.15 + R() * 0.2), z = a.z + (b.z - a.z) * d / L + nz * s * (1.15 + R() * 0.2);
          if (this.pathDist(x, z) < 1.05) continue;
          stones.push([x, this.height(x, z), z, 0.08 + R() * 0.12]);
        }
      }
    }
    this.instanced(new THREE.DodecahedronGeometry(1, 0), TD.Models.mat(th.rock), stones.map(([x, y, z, s]) => ({ x, y: y + s * 0.3, z, s, ry: R() * 6, rx: R() * 6 })), true);
  }

  instanced(geo, m, items, shadow = true, colors = null) {
    if (!items.length) return null;
    const im = new THREE.InstancedMesh(geo, m, items.length);
    const o = new THREE.Object3D();
    items.forEach((it, i) => {
      o.position.set(it.x, it.y, it.z);
      o.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
      if (it.sx) o.scale.set(it.sx, it.sy, it.sz); else o.scale.setScalar(it.s || 1);
      o.updateMatrix(); im.setMatrixAt(i, o.matrix);
      if (colors) im.setColorAt(i, colors[i]);
    });
    im.castShadow = shadow; im.receiveShadow = true;
    this.root.add(im);
    return im;
  }

  buildLiquid() {
    const th = this.th, S = TD.TILE;
    const kind = th.liquid;
    const tex = TD.liquidTexture(kind);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    this.liquidTex = tex;
    let m;
    if (kind === 'lava') m = new THREE.MeshStandardMaterial({ color: '#ff6a1a', emissive: '#ff4a0a', emissiveIntensity: 1.6, emissiveMap: tex, map: tex, roughness: 0.6 });
    else if (kind === 'ice') m = new THREE.MeshStandardMaterial({ color: '#cdefff', map: tex, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.92 });
    else m = new THREE.MeshStandardMaterial({ color: th.water, map: tex, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.82 });
    for (const [c0, r0, w, h, k] of this.g.map.block) {
      if (k !== 'water') continue;
      const a = this.g.tileToWorld(c0, r0);
      const geo = new THREE.PlaneGeometry(w * S + 1.0, h * S + 1.0); geo.rotateX(-Math.PI / 2);
      const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 0.6, uv.getY(i) * h * 0.6);
      const p = new THREE.Mesh(geo, m);
      p.position.set(a.x - S / 2 + w * S / 2, kind === 'ice' ? -0.12 : -0.32, a.z - S / 2 + h * S / 2);
      p.receiveShadow = true; this.root.add(p);
      if (kind === 'lava') {
        const L = new THREE.PointLight('#ff6a20', 1.6, 9, 2); L.position.set(p.position.x, 1.2, p.position.z); this.root.add(L);
        this.anims.push(t => { L.intensity = 1.3 + Math.sin(t * 3 + c0) * 0.35; });
      }
    }
    this.anims.push((t, dt) => { tex.offset.x += dt * (kind === 'lava' ? 0.03 : 0.02); tex.offset.y += dt * 0.012; });
  }

  buildDeco() {
    const th = this.th, R = this.rand, g = this.g, S = TD.TILE;
    const trees = [], rocks = [], tufts = [], flowers = [];
    const fol = th.foliage.map(c => new THREE.Color(c));
    const okTree = (x, z) => this.pathDist(x, z) > 2.2 && this.liquidDist(x, z) > 0.8 && Math.hypot(x - g.pts[g.pts.length - 1].x, z - g.pts[g.pts.length - 1].z) > 3.5;
    // 막힌 칸
    for (let r = 0; r < g.map.rows; r++) for (let c = 0; c < g.map.cols; c++) {
      const k = g.blockKind[r][c]; if (!k) continue;
      const p = g.tileToWorld(c, r);
      if (k === 'tree') for (let i = 0; i < 2; i++) trees.push({ x: p.x + (R() - 0.5) * 1.4, z: p.z + (R() - 0.5) * 1.4, s: 0.8 + R() * 0.5 });
      if (k === 'rock') for (let i = 0; i < 3; i++) rocks.push({ x: p.x + (R() - 0.5) * 1.2, z: p.z + (R() - 0.5) * 1.2, s: 0.35 + R() * 0.45 });
    }
    // 바깥 언덕
    const M = g.map, hw = M.cols * S / 2, hh = M.rows * S / 2;
    for (let i = 0; i < this.q.treeCount; i++) {
      const x = (R() - 0.5) * 120, z = (R() - 0.5) * 96;
      const o = this.outside(x, z);
      if (o < 0.4 + R() * 6 || !okTree(x, z)) continue;
      if (R() < 0.18) rocks.push({ x, z, s: 0.5 + R() * 1.2 });
      else trees.push({ x, z, s: 0.8 + R() * 0.9 + Math.min(0.5, o * 0.03) });
    }
    // 풀
    for (let i = 0; i < this.q.tuftCount; i++) {
      const x = (R() - 0.5) * (hw * 2 + 12), z = (R() - 0.5) * (hh * 2 + 10);
      if (this.pathDist(x, z) < 1.3 || this.liquidDist(x, z) < 0.5) continue;
      tufts.push({ x, z, s: 0.5 + R() * 0.7 });
      if (th.flowers && R() < 0.22) flowers.push({ x: x + 0.2, z: z + 0.1, s: 0.07 + R() * 0.05 });
    }
    for (const t of trees) t.y = this.height(t.x, t.z);
    for (const r of rocks) r.y = this.height(r.x, r.z) + r.s * 0.2;
    for (const t of tufts) t.y = this.height(t.x, t.z);
    for (const f of flowers) f.y = this.height(f.x, f.z) + 0.25;

    const trunkM = TD.Models.mat(th.trunk);
    if (th.trees === 'round') {
      this.instanced(new THREE.CylinderGeometry(0.12, 0.2, 1.2, 6), trunkM, trees.map(t => ({ x: t.x, y: t.y + 0.6 * t.s, z: t.z, s: t.s })));
      const fm = new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true });
      this.instanced(new THREE.IcosahedronGeometry(0.85, 0), fm, trees.map(t => ({ x: t.x, y: t.y + 1.6 * t.s, z: t.z, s: t.s, ry: R() * 6, rx: R() }))
        , true, trees.map(() => fol[(R() * fol.length) | 0].clone().multiplyScalar(0.9 + R() * 0.25)));
      this.instanced(new THREE.IcosahedronGeometry(0.6, 0), fm, trees.map(t => ({ x: t.x + 0.3 * t.s, y: t.y + 2.2 * t.s, z: t.z - 0.1, s: t.s, ry: R() * 6 }))
        , true, trees.map(() => fol[(R() * fol.length) | 0].clone().multiplyScalar(1.0 + R() * 0.25)));
    } else if (th.trees === 'pine') {
      this.instanced(new THREE.CylinderGeometry(0.1, 0.16, 0.8, 6), trunkM, trees.map(t => ({ x: t.x, y: t.y + 0.4 * t.s, z: t.z, s: t.s })));
      const fm = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
      const snowM = TD.Models.mat('#f6f9fc');
      for (const [y, r, h] of [[1.1, 0.95, 1.2], [1.8, 0.72, 1.0], [2.4, 0.48, 0.8]]) {
        this.instanced(new THREE.ConeGeometry(r, h, 7), fm, trees.map(t => ({ x: t.x, y: t.y + y * t.s, z: t.z, s: t.s, ry: R() * 6 })), true, trees.map(() => fol[(R() * fol.length) | 0]));
        this.instanced(new THREE.ConeGeometry(r * 0.62, h * 0.42, 7), snowM, trees.map(t => ({ x: t.x, y: t.y + (y + h * 0.32) * t.s, z: t.z, s: t.s })), false);
      }
    } else {
      // 죽은 나무와 현무암 기둥
      this.instanced(new THREE.CylinderGeometry(0.06, 0.18, 2.0, 5), trunkM, trees.map(t => ({ x: t.x, y: t.y + 1.0 * t.s, z: t.z, s: t.s, rz: (R() - 0.5) * 0.3 })));
      this.instanced(new THREE.CylinderGeometry(0.03, 0.08, 0.9, 4), trunkM, trees.map(t => ({ x: t.x + 0.25 * t.s, y: t.y + 1.4 * t.s, z: t.z, s: t.s, rz: -0.9 })));
      this.instanced(new THREE.CylinderGeometry(0.03, 0.07, 0.7, 4), trunkM, trees.map(t => ({ x: t.x - 0.2 * t.s, y: t.y + 1.7 * t.s, z: t.z, s: t.s, rz: 0.8 })));
      const bas = [];
      for (let i = 0; i < 70; i++) { const x = (R() - 0.5) * 110, z = (R() - 0.5) * 90; if (this.outside(x, z) < 1 || !okTree(x, z)) continue; bas.push({ x, y: this.height(x, z), z, sx: 0.6 + R(), sy: 1.5 + R() * 4, sz: 0.6 + R(), ry: R() * 6 }); }
      this.instanced(new THREE.CylinderGeometry(0.5, 0.6, 1, 6), TD.Models.mat('#2a2224'), bas.map(b => Object.assign(b, { y: b.y + b.sy * 0.5 })));
    }
    this.instanced(new THREE.DodecahedronGeometry(1, 0), TD.Models.mat(th.rock), rocks.map(r => ({ ...r, ry: R() * 6, rx: R() * 6 })));
    // 풀잎: 작은 원뿔 3개 묶음
    const tuftGeo = TD.mergeCones();
    const tuftM = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
    const tc = th.theme === 'lava' ? null : 1;
    this.instanced(tuftGeo, tuftM, tufts.map(t => ({ ...t, ry: R() * 6 })), false, tufts.map(() => {
      const base = th.liquid === 'lava' ? new THREE.Color('#5a3a2a') : th.liquid === 'ice' ? new THREE.Color('#c9d8e6') : fol[(R() * fol.length) | 0].clone().lerp(new THREE.Color('#9ad46a'), R() * 0.5);
      return base;
    }));
    if (flowers.length) {
      const fc = ['#ffffff', '#ffe066', '#ff8fb1', '#c69cff', '#ff7a5a'].map(c => new THREE.Color(c));
      this.instanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.6, flatShading: true }), flowers, false, flowers.map(() => fc[(R() * fc.length) | 0]));
    }
    // 길 모퉁이 등불
    const P = g.pts;
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], b = P[i], c = P[i + 1];
      const ox = Math.sign(a.x - b.x) + Math.sign(c.x - b.x), oz = Math.sign(a.z - b.z) + Math.sign(c.z - b.z);
      const x = b.x - ox * 1.35, z = b.z - oz * 1.35, y = this.height(x, z);
      const lamp = new THREE.Group(); lamp.position.set(x, y, z);
      lamp.add(TD.Models.mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.5, 5), TD.Models.mat('#3b3530'), 0, 0.75, 0));
      lamp.add(TD.Models.mesh(new THREE.BoxGeometry(0.26, 0.3, 0.26), TD.Models.glow('#ffc870', 2.2), 0, 1.6, 0));
      lamp.add(TD.Models.mesh(new THREE.ConeGeometry(0.24, 0.2, 4), TD.Models.mat('#3b3530'), 0, 1.85, 0));
      this.root.add(lamp);
    }
  }

  buildClouds() {
    const R = this.rand;
    // 구름은 화면에는 안 보이고 땅에 그림자만 드리운다 (카메라를 가리지 않게)
    const m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    this.clouds = [];
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Group();
      const n = 4 + (R() * 4 | 0);
      for (let k = 0; k < n; k++) {
        const s = TD.Models.mesh(new THREE.IcosahedronGeometry(1.4 + R() * 1.4, 1), m, (k - n / 2) * 1.6, R() * 0.8, (R() - 0.5) * 2);
        s.scale.y = 0.6; s.receiveShadow = false; c.add(s);
      }
      c.position.set((R() - 0.5) * 120, 17 + R() * 6, (R() - 0.5) * 90);
      c.userData.v = 0.6 + R() * 0.8;
      this.root.add(c); this.clouds.push(c);
    }
    this.anims.push((t, dt) => {
      for (const c of this.clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 70) c.position.x = -70; }
    });
  }

  buildParticles() {
    const kind = this.th.particles, N = this.q.particles;
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), seed = new Float32Array(N);
    const R = this.rand;
    for (let i = 0; i < N; i++) { pos[i * 3] = (R() - 0.5) * 60; pos[i * 3 + 1] = R() * 16; pos[i * 3 + 2] = (R() - 0.5) * 44; seed[i] = R() * 100; }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const col = kind === 'snow' ? '#ffffff' : kind === 'ember' ? '#ff8a3a' : '#fff6b0';
    const m = new THREE.PointsMaterial({ color: col, size: kind === 'snow' ? 0.28 : 0.2, map: TD.dotTexture(), transparent: true, depthWrite: false,
      blending: kind === 'snow' ? THREE.NormalBlending : THREE.AdditiveBlending, opacity: kind === 'snow' ? 0.9 : 1 });
    const pts = new THREE.Points(geo, m); this.root.add(pts);
    this.anims.push((t, dt) => {
      for (let i = 0; i < N; i++) {
        let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; const s = seed[i];
        if (kind === 'snow') { y -= dt * (1.2 + (s % 1)); x += Math.sin(t + s) * dt * 0.6; }
        else if (kind === 'ember') { y += dt * (1 + (s % 1.5)); x += Math.sin(t * 2 + s) * dt * 0.8; }
        else { y += Math.sin(t * 0.8 + s) * dt * 0.3; x += Math.cos(t * 0.5 + s) * dt * 0.4; z += Math.sin(t * 0.6 + s * 2) * dt * 0.4; }
        if (y < 0) y = 16; if (y > 16) y = 0.2;
        if (kind === 'pollen' && (y > 6)) y = 0.5;
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      }
      geo.attributes.position.needsUpdate = true;
    });
  }

  buildPortal() {
    const g = this.g, a = g.pts[0], b = g.pts[1];
    const port = new THREE.Group();
    const y = this.height(a.x, a.z);
    port.position.set(a.x - Math.sign(b.x - a.x) * 1.2, y, a.z - Math.sign(b.z - a.z) * 1.2);
    port.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    const stone = TD.Models.mat('#5a5560');
    for (const s of [-1, 1]) {
      port.add(TD.Models.mesh(new THREE.BoxGeometry(0.6, 3.6, 0.7), stone, s * 1.6, 1.8, 0));
      port.add(TD.Models.mesh(new THREE.OctahedronGeometry(0.22), TD.Models.glow('#c07aff', 3), s * 1.6, 3.85, 0));
    }
    port.add(TD.Models.mesh(new THREE.BoxGeometry(4.0, 0.55, 0.8), stone, 0, 3.6, 0));
    const vm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} ',
      fragmentShader: `uniform float t; varying vec2 vUv;
        void main(){ vec2 p = vUv - 0.5; p.y *= 0.85; float r = length(p); float a = atan(p.y, p.x);
          float sw = sin(a * 3.0 + r * 18.0 - t * 4.0) * 0.5 + 0.5;
          vec3 c = mix(vec3(0.25,0.05,0.45), vec3(0.85,0.45,1.6), sw * (1.0 - r * 1.6));
          float al = smoothstep(0.5, 0.36, r);
          gl_FragColor = vec4(c * 1.6, al * 0.95); }`,
    });
    const v = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 3.3), vm); v.position.y = 1.7; port.add(v);
    const L = new THREE.PointLight('#b070ff', 2, 10, 2); L.position.set(0, 2, 1); port.add(L);
    this.root.add(port);
    this.portal = port;
    this.anims.push(t => { vm.uniforms.t.value = t; L.intensity = 1.6 + Math.sin(t * 4) * 0.5; });
  }

  buildKeep() {
    const g = this.g, e = g.pts[g.pts.length - 1];
    const k = this.keep = TD.Models.keep(this.th.crystal);
    k.root.position.set(e.x, this.height(e.x, e.z), e.z);
    this.root.add(k.root);
    const L = this.keepLight = new THREE.PointLight(this.th.crystal, 3, 16, 2); L.position.set(e.x, 3.2, e.z); this.root.add(L);
    this.keepFlash = 0;
    this.anims.push((t, dt) => {
      k.crystal.rotation.y += dt * 0.6;
      k.crystal.position.y = 2.6 + Math.sin(t * 1.6) * 0.18;
      k.shards.forEach((s, i) => { const a = t * 1.2 + i * Math.PI / 2; s.position.set(Math.cos(a) * 1.45, Math.sin(t * 2 + i) * 0.4, Math.sin(a) * 1.45); s.rotation.y = a; });
      const life = g.lives / g.maxLives;
      const base = new THREE.Color(this.th.crystal).lerp(new THREE.Color('#ff3040'), 1 - life);
      this.keepFlash = Math.max(0, this.keepFlash - dt * 2.5);
      k.cm.color.copy(base); k.cm.emissive.copy(base).lerp(new THREE.Color('#ffffff'), this.keepFlash * 0.6);
      k.cm.emissiveIntensity = 0.9 + life * 0.8 + this.keepFlash * 2 + Math.sin(t * 3) * 0.15;
      L.color.copy(base); L.intensity = 2 + life * 1.5 + this.keepFlash * 5;
    });
  }

  buildGridLines() {
    // 탑을 지을 수 있는 칸 표시 (짓는 중에만 보임)
    const g = this.g, S = TD.TILE, pts = [];
    for (let r = 0; r < g.map.rows; r++) for (let c = 0; c < g.map.cols; c++) {
      if (g.grid[r][c] !== 0) continue;
      const p = g.tileToWorld(c, r), h = S / 2 - 0.12, y = 0.06;
      const cs = [[-h, -h], [h, -h], [h, h], [-h, h]];
      for (let i = 0; i < 4; i++) { const a = cs[i], b = cs[(i + 1) % 4]; pts.push(p.x + a[0], y, p.z + a[1], p.x + b[0], y, p.z + b[1]); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.gridLines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.22, depthWrite: false }));
    this.gridLines.visible = false; this.root.add(this.gridLines);
  }

  update(t, dt) { for (const f of this.anims) f(t, dt); }
};

// ---------- 도우미 ----------
TD.seeded = function (s) { s = s % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; };
TD.noise2 = (() => {
  const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
    return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
  };
})();
TD.fbm = (x, y) => TD.noise2(x, y) * 0.55 + TD.noise2(x * 2.1 + 5, y * 2.1 - 3) * 0.3 + TD.noise2(x * 4.3 - 7, y * 4.3 + 1) * 0.15;
TD.mergeCones = function () {
  const parts = [[0, 0, 0.35, 0], [0.12, 0.05, 0.28, 0.3], [-0.1, -0.06, 0.25, -0.3]];
  const pos = [], idx = [];
  for (const [x, z, h, tilt] of parts) {
    const c = new THREE.ConeGeometry(0.06, h, 4); c.rotateZ(tilt); c.translate(x, h / 2, z);
    const p = c.attributes.position, base = pos.length / 3;
    for (let i = 0; i < p.count; i++) pos.push(p.getX(i), p.getY(i), p.getZ(i));
    const ix = c.index.array; for (let i = 0; i < ix.length; i++) idx.push(ix[i] + base);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
};
TD.dotTexture = (() => {
  let tex = null;
  return () => {
    if (tex) return tex;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    tex = new THREE.CanvasTexture(c); return tex;
  };
})();
TD.liquidTexture = function (kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const base = kind === 'lava' ? '#c23a08' : kind === 'ice' ? '#d9f1fb' : '#4fb2e8';
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  const R = TD.seeded(kind.length * 13);
  for (let i = 0; i < 70; i++) {
    const px = R() * 256, py = R() * 256, r = 10 + R() * 40;
    const gr = x.createRadialGradient(px, py, 0, px, py, r);
    const col = kind === 'lava' ? 'rgba(255,210,80,' : kind === 'ice' ? 'rgba(255,255,255,' : 'rgba(190,240,255,';
    gr.addColorStop(0, col + (0.35 + R() * 0.3) + ')'); gr.addColorStop(1, col + '0)');
    x.fillStyle = gr;
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { x.save(); x.translate(ox, oy); x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.restore(); }
  }
  if (kind === 'ice') { x.strokeStyle = 'rgba(255,255,255,0.6)'; x.lineWidth = 1.5; for (let i = 0; i < 14; i++) { x.beginPath(); let px = R() * 256, py = R() * 256; x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (R() - 0.5) * 60; py += (R() - 0.5) * 60; x.lineTo(px, py); } x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
};
