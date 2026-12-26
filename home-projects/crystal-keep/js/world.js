'use strict';
// 세상 만들기: 하늘, 빛, 땅(언덕과 길), 물·용암, 나무·바위, 구름, 떠다니는 알갱이, 문과 수정
TD.World = class {
  constructor(scene, game, quality) {
    this.scene = scene; this.g = game; this.q = quality;
    this.th = TD.THEMES[game.map.theme];
    this.root = new THREE.Group(); scene.add(this.root);
    this.rand = TD.seeded(game.mapIndex * 101 + 7);
    this.anims = [];
    this.windU = { value: 0 };
    this.buildSegs();
    this.buildSky();
    this.buildLights();
    this.buildTerrain();
    this.buildLiquid();
    this.buildDeco();
    this.buildProps();
    this.buildCritters();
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
  // 모든 갈래의 길 조각 (입구 바깥으로 길을 더 늘여서 문까지 이어지게)
  buildSegs() {
    this.segs = []; this.roads = [];
    const seen = new Set();
    for (const R of this.g.routes) {
      const P = R.pts, a0 = P[0], a1 = P[1], L0 = Math.hypot(a1.x - a0.x, a1.z - a0.z);
      const ext = { x: a0.x - (a1.x - a0.x) / L0 * 6, z: a0.z - (a1.z - a0.z) / L0 * 6 };
      this.segs.push([ext, a0]);
      for (let i = 0; i < P.length - 1; i++) {
        const key = [P[i].x, P[i].z, P[i + 1].x, P[i + 1].z].join(',');
        if (seen.has(key)) continue;   // 갈래가 만난 뒤 겹치는 길은 한 번만
        seen.add(key); this.segs.push([P[i], P[i + 1]]); this.roads.push([P[i], P[i + 1]]);
      }
    }
  }
  pathDist(x, z) {
    let best = 1e9;
    for (const [a, b] of this.segs) {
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
      if (x < x0 - 3 || x > x1 + 3 || z < z0 - 3 || z > z1 + 3) { const d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)); if (d < best) best = d; continue; }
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
      uniforms: { top: { value: new THREE.Color(th.skyTop) }, bot: { value: new THREE.Color(th.skyBot) }, sunDir: { value: new THREE.Vector3(0.5, 0.45, -0.6).normalize() }, sunCol: { value: new THREE.Color(th.sun) }, night: { value: th.night ? 1 : 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top, bot, sunDir, sunCol; uniform float night; varying vec3 vP;
        float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main(){ float h = clamp(vP.y * 1.6 + 0.15, 0.0, 1.0); vec3 c = mix(bot, top, pow(h, 0.8));
          float s = max(dot(vP, sunDir), 0.0);
          if (night > 0.5) {   // 밤: 큰 달과 별
            c += sunCol * (smoothstep(0.9985, 0.9989, s) * 1.6 + pow(s, 40.0) * 0.25);
            vec3 q = floor(vP * 260.0); float st = hash(q); c += vec3(step(0.9965, st) * smoothstep(0.0, 0.3, vP.y) * 1.4);
          } else
          c += sunCol * (pow(s, 300.0) * 3.0 + pow(s, 8.0) * 0.25);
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
    const liq = new THREE.Color(th.liquid === 'lava' ? '#2a1a16' : th.liquid === 'ice' ? '#cfe6f2' : th.liquid === 'bog' ? '#2a3a26' : '#8a7a58');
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
    for (const [a, b] of this.roads) {
      const L = Math.hypot(b.x - a.x, b.z - a.z);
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
    else if (kind === 'bog') m = new THREE.MeshStandardMaterial({ color: th.water, map: tex, roughness: 0.85, metalness: 0, transparent: true, opacity: 0.94 });
    else m = new THREE.MeshStandardMaterial({ color: th.water, map: tex, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.82 });
    for (const [c0, r0, w, h, k] of this.g.map.block) {
      if (k !== 'water') continue;
      const a = this.g.tileToWorld(c0, r0);
      const geo = new THREE.PlaneGeometry(w * S + 1.0, h * S + 1.0); geo.rotateX(-Math.PI / 2);
      const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 0.6, uv.getY(i) * h * 0.6);
      const p = new THREE.Mesh(geo, m);
      p.position.set(a.x - S / 2 + w * S / 2, kind === 'ice' ? -0.12 : -0.32, a.z - S / 2 + h * S / 2);
      p.receiveShadow = true; this.root.add(p);
      if (kind !== 'ice') this.buildShore(c0, r0, w, h, p.position.y + 0.02, kind);
      if (kind === 'lava') {
        const L = new THREE.PointLight('#ff6a20', 1.6, 9, 2); L.position.set(p.position.x, 1.2, p.position.z); this.root.add(L);
        this.anims.push(t => { L.intensity = 1.3 + Math.sin(t * 3 + c0) * 0.35; });
      }
    }
    this.anims.push((t, dt) => { tex.offset.x += dt * (kind === 'lava' ? 0.03 : 0.02); tex.offset.y += dt * 0.012; });
    if (kind === 'water' || kind === 'ice') this.buildSparkles();
    if (this.th.lily) this.buildLily();
  }

  // 물가의 하얀 거품과 물가에서 퍼져 나가는 물결 줄무늬 (용암은 빛나는 테두리)
  buildShore(c0, r0, w, h, y, kind) {
    const S = TD.TILE, a = this.g.tileToWorld(c0, r0), m = 1.6;
    const x0 = a.x - S / 2 - m, z0 = a.z - S / 2 - m, W = w * S + m * 2, H = h * S + m * 2;
    const N = 96, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = x0 + (i + 0.5) / N * W, z = z0 + (j + 0.5) / N * H;
      const d = Math.max(0, Math.min(1, (this.liquidDist(x, z) + 1.5) / 3));
      const k = (j * N + i) * 4; img.data[k] = d * 255; img.data[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(cv); tex.flipY = false;
    const col = kind === 'lava' ? new THREE.Color('#ffc060').multiplyScalar(3) : kind === 'bog' ? new THREE.Color('#bfe8b0') : new THREE.Color('#ffffff');
    const sm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: kind === 'lava' ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { map: { value: tex }, t: this.windU, col: { value: col }, op: { value: kind === 'bog' ? 0.25 : kind === 'lava' ? 0.9 : 0.6 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D map; uniform float t, op; uniform vec3 col; varying vec2 vUv;
        void main(){
          float ld = texture2D(map, vUv).r * 3.0 - 1.5;
          float d = 0.18 - ld;                       // 물 안쪽으로 들어간 거리
          if (d < -0.1) discard;
          float breathe = 0.04 * sin(t * 1.6 + vUv.x * 9.0 + vUv.y * 7.0);
          float foam = smoothstep(0.2, 0.0, abs(d - 0.03 - breathe)) * (0.7 + 0.3 * sin(t * 2.0 + vUv.x * 40.0 + vUv.y * 23.0));
          float a = foam * op;
          gl_FragColor = vec4(col, a);
        }`,
    });
    const geo = new THREE.PlaneGeometry(W, H); geo.rotateX(-Math.PI / 2);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    const ms = new THREE.Mesh(geo, sm); ms.position.set(x0 + W / 2, y, z0 + H / 2); ms.renderOrder = 2;
    this.root.add(ms);
  }

  // 물 위에서 반짝이는 햇빛
  buildSparkles() {
    const R = this.rand, S = TD.TILE, pos = [], seed = [], col = [];
    for (const [c0, r0, w, h, k] of this.g.map.block) {
      if (k !== 'water') continue;
      const a = this.g.tileToWorld(c0, r0);
      for (let i = 0; i < w * h * 5; i++) {
        const x = a.x - S / 2 + R() * w * S, z = a.z - S / 2 + R() * h * S;
        if (this.liquidDist(x, z) > -0.2) continue;
        pos.push(x, this.th.liquid === 'ice' ? -0.08 : -0.26, z); seed.push(R() * 100); col.push(1, 1, 0.92);
      }
    }
    if (!pos.length) return;
    const pm = this.pointsMat({ map: TD.starTexture(), size: 0.42, twinkle: 1, bright: 2.2, additive: true, speed: 2.5 });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const pts = new THREE.Points(geo, pm); pts.frustumCulled = false; this.root.add(pts);
  }

  // 연잎과 연꽃
  buildLily() {
    const R = this.rand, S = TD.TILE, pads = [], lotus = [];
    for (const [c0, r0, w, h, k] of this.g.map.block) {
      if (k !== 'water') continue;
      const a = this.g.tileToWorld(c0, r0);
      for (let i = 0; i < w * h * 1.6; i++) {
        const x = a.x - S / 2 + R() * w * S, z = a.z - S / 2 + R() * h * S;
        if (this.liquidDist(x, z) > -0.35) continue;
        const s = 0.28 + R() * 0.25;
        pads.push({ x, y: -0.29, z, s, ry: R() * 6 });
        if (R() < 0.3) lotus.push({ x: x + 0.05, y: -0.2, z: z + 0.05, s: s * 0.5, ry: R() * 6 });
      }
    }
    const pg = new THREE.CircleGeometry(1, 12, 0.5, Math.PI * 2 - 0.9); pg.rotateX(-Math.PI / 2);
    const padM = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide });
    const greens = ['#4f9a3a', '#5fae44', '#3f8a34', '#6ab84a'].map(c => new THREE.Color(c));
    const ims = this.instanced(pg, padM, pads, false, pads.map(() => greens[(R() * 4) | 0]));
    if (lotus.length) this.instanced(new THREE.ConeGeometry(0.6, 0.7, 6, 1, true), TD.Models.mat(this.th.night ? '#ffd6f0' : '#ff9fc8', this.th.night ? { emissive: '#ff8ad0', emissiveIntensity: 0.8, side: THREE.DoubleSide } : { side: THREE.DoubleSide }), lotus.map(l => ({ ...l, rx: Math.PI })), false);
  }

  // 나무·풀·꽃이 바람에 흔들리게 (정점 셰이더에서 위쪽일수록 많이 밀기)
  wind(m, amp, yBase = 0, yMul = 1, rMul = 0) {
    const U = this.windU;
    m.onBeforeCompile = sh => {
      sh.uniforms.uWind = U;
      sh.vertexShader = 'uniform float uWind;\n' + sh.vertexShader.replace('#include <project_vertex>', `
        vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
          vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 ip = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #endif
        float wk = ${amp.toFixed(3)} * max(0.0, ${yBase.toFixed(3)} + transformed.y * ${yMul.toFixed(3)} + length(transformed.xz) * ${rMul.toFixed(3)});
        float gust = 0.65 + 0.35 * sin(uWind * 0.45 + ip.x * 0.04);
        float ph = uWind * 1.7 + ip.x * 0.23 + ip.z * 0.17;
        mvPosition.x += (sin(ph) * 0.8 + 0.5) * wk * gust;
        mvPosition.z += sin(ph * 0.8 + 1.3) * wk * 0.45 * gust;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`);
    };
    m.customProgramCacheKey = () => 'wind' + amp + '_' + yBase + '_' + yMul + '_' + rMul;
    return m;
  }

  // 탑을 지을 수 없는 곳(바깥이나 막힌 칸)인지
  okProp(x, z, near = 1.7) {
    const g = this.g, e = g.pts[g.pts.length - 1];
    if (this.pathDist(x, z) < near || this.liquidDist(x, z) < 0.5 || Math.hypot(x - e.x, z - e.z) < 3.6) return false;
    if (this.outside(x, z) > 0.2) return true;
    const t = g.worldToTile(x, z);
    return g.inGrid(t.c, t.r) && g.grid[t.r][t.c] === 2 && g.blockKind[t.r][t.c] !== 'water';
  }

  buildDeco() {
    const th = this.th, R = this.rand, g = this.g, S = TD.TILE;
    const trees = [], rocks = [], tufts = [], flowers = [], decals = [];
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
    const tuftRate = th.tuftRate || 1;
    for (let i = 0; i < this.q.tuftCount; i++) {
      const x = (R() - 0.5) * (hw * 2 + 12), z = (R() - 0.5) * (hh * 2 + 10);
      if (this.pathDist(x, z) < 1.3 || this.liquidDist(x, z) < 0.5) continue;
      if (R() < tuftRate) tufts.push({ x, z, s: 0.5 + R() * 0.7 });
      if (th.flowers && R() < 0.22) flowers.push({ x: x + 0.2, z: z + 0.1, s: 0.07 + R() * 0.05 });
      if ((th.trees === 'blossom' || th.trees === 'autumn') && R() < 0.35) decals.push({ x: x - 0.3, z: z + 0.2, s: 0.07 + R() * 0.06 });
    }
    for (const t of trees) t.y = this.height(t.x, t.z);
    for (const r of rocks) r.y = this.height(r.x, r.z) + r.s * 0.2;
    for (const t of tufts) t.y = this.height(t.x, t.z);
    for (const f of flowers) f.y = this.height(f.x, f.z) + 0.25;
    for (const d of decals) d.y = this.height(d.x, d.z) + 0.03;

    const fol = th.foliage.map(c => new THREE.Color(c));
    const pickFol = (k = 1) => fol[(R() * fol.length) | 0].clone().multiplyScalar(k * (0.9 + R() * 0.25));
    const trunkM = TD.Models.mat(th.trunk);
    const roundTrees = (list, blobs) => {
      if (!list.length) return;
      this.instanced(new THREE.CylinderGeometry(0.12, 0.2, 1.2, 6), trunkM, list.map(t => ({ x: t.x, y: t.y + 0.6 * t.s, z: t.z, s: t.s })));
      const fm = this.wind(new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }), 0.07, 1.0, 0.4);
      const B = [[0, 1.6, 0, 0.85], [0.3, 2.2, -0.1, 0.6], [-0.35, 1.85, 0.3, 0.55], [0.1, 1.7, -0.45, 0.5]].slice(0, blobs);
      for (const [ox, oy, oz, r] of B) {
        this.instanced(new THREE.IcosahedronGeometry(r, 0), fm, list.map(t => ({ x: t.x + ox * t.s, y: t.y + oy * t.s, z: t.z + oz * t.s, s: t.s, ry: R() * 6, rx: R() })), true, list.map(() => pickFol(oy > 2 ? 1.08 : 1)));
      }
    };
    const pineTrees = (list, snowy, cols) => {
      if (!list.length) return;
      this.instanced(new THREE.CylinderGeometry(0.1, 0.16, 0.8, 6), trunkM, list.map(t => ({ x: t.x, y: t.y + 0.4 * t.s, z: t.z, s: t.s })));
      const fm = this.wind(new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), 0.05, 1.0, 0.5);
      const snowM = this.wind(TD.Models.mat('#f6f9fc').clone(), 0.05, 1.0, 0.5);
      for (const [y, r, h] of [[1.1, 0.95, 1.2], [1.8, 0.72, 1.0], [2.4, 0.48, 0.8]]) {
        this.instanced(new THREE.ConeGeometry(r, h, 7), fm, list.map(t => ({ x: t.x, y: t.y + y * t.s, z: t.z, s: t.s, ry: R() * 6 })), true, list.map(() => cols[(R() * cols.length) | 0]));
        if (snowy) this.instanced(new THREE.ConeGeometry(r * 0.62, h * 0.42, 7), snowM, list.map(t => ({ x: t.x, y: t.y + (y + h * 0.32) * t.s, z: t.z, s: t.s })), false);
      }
    };
    if (th.trees === 'round') roundTrees(trees, 2);
    else if (th.trees === 'blossom') {
      roundTrees(trees, 4);
    } else if (th.trees === 'autumn') {
      const pines = trees.filter(() => R() < 0.22), rest = trees.filter(t => !pines.includes(t));
      roundTrees(rest, 3);
      pineTrees(pines, false, ['#2f5d3a', '#3a6a40', '#28503a'].map(c => new THREE.Color(c)));
    } else if (th.trees === 'pine') pineTrees(trees, true, fol);
    else if (th.trees === 'palm') this.palms(trees);
    else if (th.trees === 'mushroom') this.bigMushrooms(trees);
    else {
      // 죽은 나무와 현무암 기둥
      this.instanced(new THREE.CylinderGeometry(0.06, 0.18, 2.0, 5), trunkM, trees.map(t => ({ x: t.x, y: t.y + 1.0 * t.s, z: t.z, s: t.s, rz: (R() - 0.5) * 0.3 })));
      this.instanced(new THREE.CylinderGeometry(0.03, 0.08, 0.9, 4), trunkM, trees.map(t => ({ x: t.x + 0.25 * t.s, y: t.y + 1.4 * t.s, z: t.z, s: t.s, rz: -0.9 })));
      this.instanced(new THREE.CylinderGeometry(0.03, 0.07, 0.7, 4), trunkM, trees.map(t => ({ x: t.x - 0.2 * t.s, y: t.y + 1.7 * t.s, z: t.z, s: t.s, rz: 0.8 })));
      const bas = [];
      for (let i = 0; i < 70; i++) { const x = (R() - 0.5) * 110, z = (R() - 0.5) * 90; if (this.outside(x, z) < 1 || !okTree(x, z)) continue; bas.push({ x, y: this.height(x, z), z, sx: 0.6 + R(), sy: 1.5 + R() * 4, sz: 0.6 + R(), ry: R() * 6 }); }
      this.instanced(new THREE.CylinderGeometry(0.5, 0.6, 1, 6), TD.Models.mat('#2a2224'), bas.map(b => Object.assign(b, { y: b.y + b.sy * 0.5 })));
    }
    this.instanced(new THREE.DodecahedronGeometry(1, 0), TD.Models.mat(th.rock), rocks.map(r => ({ ...r, ry: R() * 6, rx: R() * 6 })));
    // 풀잎: 작은 원뿔 3개 묶음 (바람에 살랑살랑)
    const tuftM = this.wind(new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), 0.45, 0, 1);
    const tc = th.tuft ? th.tuft.map(c => new THREE.Color(c)) : null;
    this.instanced(TD.mergeCones(), tuftM, tufts.map(t => ({ ...t, ry: R() * 6 })), false, tufts.map(() => {
      if (tc) return tc[(R() * tc.length) | 0].clone().multiplyScalar(0.9 + R() * 0.2);
      return th.liquid === 'lava' ? new THREE.Color('#5a3a2a') : th.liquid === 'ice' ? new THREE.Color('#c9d8e6') : fol[(R() * fol.length) | 0].clone().lerp(new THREE.Color('#9ad46a'), R() * 0.5);
    }));
    if (flowers.length) {
      const fc = (th.flowerCols || ['#ffffff', '#ffe066', '#ff8fb1', '#c69cff', '#ff7a5a']).map(c => new THREE.Color(c));
      this.instanced(new THREE.IcosahedronGeometry(1, 0), this.wind(new THREE.MeshStandardMaterial({ roughness: 0.6, flatShading: true }), 0.06, 1, 0), flowers, false, flowers.map(() => fc[(R() * fc.length) | 0]));
    }
    // 땅에 떨어진 꽃잎·낙엽
    if (decals.length) {
      const dg = new THREE.CircleGeometry(1, 5); dg.rotateX(-Math.PI / 2); dg.scale(1, 1, 0.6);
      this.instanced(dg, new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide }), decals.map(d => ({ ...d, ry: R() * 6 })), false, decals.map(() => pickFol()));
    }
    this.buildLamps();
  }

  // 길 모퉁이 등불 (밤에는 진짜 빛을 낸다)
  buildLamps() {
    const seen = new Set(), lamps = [];
    for (const R of this.g.routes) {
      const P = R.pts;
      for (let i = 1; i < P.length - 1; i++) {
        const a = P[i - 1], b = P[i], c = P[i + 1];
        const ox = Math.sign(a.x - b.x) + Math.sign(c.x - b.x), oz = Math.sign(a.z - b.z) + Math.sign(c.z - b.z);
        const x = b.x - ox * 1.35, z = b.z - oz * 1.35, key = Math.round(x * 10) + ',' + Math.round(z * 10);
        if (seen.has(key) || this.pathDist(x, z) < 0.9 || this.liquidDist(x, z) < 0.6) continue;
        seen.add(key); lamps.push({ x, z });
      }
    }
    const night = this.th.night;
    let nl = 0;
    for (const { x, z } of lamps) {
      const y = this.height(x, z);
      const lamp = new THREE.Group(); lamp.position.set(x, y, z);
      lamp.add(TD.Models.mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.5, 5), TD.Models.mat('#3b3530'), 0, 0.75, 0));
      lamp.add(TD.Models.mesh(new THREE.BoxGeometry(0.26, 0.3, 0.26), TD.Models.glow('#ffc870', night ? 3.2 : 2.2), 0, 1.6, 0));
      lamp.add(TD.Models.mesh(new THREE.ConeGeometry(0.24, 0.2, 4), TD.Models.mat('#3b3530'), 0, 1.85, 0));
      if (night && nl < 6 && this.q.shadows) {
        const L = new THREE.PointLight('#ffb860', 1.4, 7.5, 2); L.position.set(0, 1.6, 0); lamp.add(L); nl++;
        const ph = x * 0.7;
        this.anims.push(t => { L.intensity = 1.3 + Math.sin(t * 7 + ph) * 0.08 + Math.sin(t * 13 + ph) * 0.05; });
      }
      this.root.add(lamp);
    }
  }

  // ---------- 나무 종류 ----------
  palms(list) {
    const R = this.rand, th = this.th;
    const near = list.filter(t => this.liquidDist(t.x, t.z) < 9 || R() < 0.35);
    const cact = list.filter(t => !near.includes(t));
    // 야자: 휘어진 줄기 세 마디 + 늘어진 잎 일곱 장
    const trunkM = TD.Models.mat(th.trunk);
    const lean = near.map(() => ({ a: R() * 6, k: 0.15 + R() * 0.2 }));
    const seg = new THREE.CylinderGeometry(0.13, 0.17, 1.1, 6);
    let top = near.map(t => ({ x: t.x, y: t.y, z: t.z }));
    for (let i = 0; i < 3; i++) {
      this.instanced(seg, trunkM, near.map((t, j) => {
        const L = lean[j], p = top[j], tilt = L.k * (i + 1);
        const dx = Math.sin(tilt) * 1.05 * t.s, dy = Math.cos(tilt) * 1.05 * t.s;
        const it = { x: p.x + Math.cos(L.a) * dx / 2, y: p.y + dy / 2, z: p.z + Math.sin(L.a) * dx / 2, s: t.s * (1 - i * 0.12) };
        // 기울기: 방향 a 쪽으로 tilt 만큼
        it.rx = Math.sin(L.a) * tilt; it.rz = -Math.cos(L.a) * tilt;
        top[j] = { x: p.x + Math.cos(L.a) * dx, y: p.y + dy, z: p.z + Math.sin(L.a) * dx };
        return it;
      }));
    }
    const lg = new THREE.ConeGeometry(0.28, 1.7, 4); lg.rotateZ(-Math.PI / 2); lg.scale(1, 0.18, 1); lg.translate(0.85, 0, 0);
    const lm = this.wind(new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true, side: THREE.DoubleSide }), 0.08, 0, 0, 0.6);
    const fol = th.foliage.map(c => new THREE.Color(c));
    for (let k = 0; k < 7; k++) {
      this.instanced(lg, lm, near.map((t, j) => ({ x: top[j].x, y: top[j].y, z: top[j].z, s: t.s * (0.9 + R() * 0.3), ry: k / 7 * Math.PI * 2 + R() * 0.4, rz: -0.25 - R() * 0.45 })), true, near.map(() => fol[(R() * fol.length) | 0]));
    }
    this.instanced(new THREE.IcosahedronGeometry(0.12, 0), TD.Models.mat('#7a4a28'), near.flatMap((t, j) => [0, 1, 2].map(k => ({ x: top[j].x + Math.cos(k * 2.1) * 0.15, y: top[j].y - 0.12, z: top[j].z + Math.sin(k * 2.1) * 0.15, s: t.s }))));
    this.cacti(cact);
  }
  cacti(list, small = false) {
    if (!list.length) return;
    const R = this.rand, cm = TD.Models.mat('#4f9a50'), body = new THREE.CapsuleGeometry(0.28, 1.0, 4, 8);
    const arm = new THREE.CapsuleGeometry(0.15, 0.45, 3, 6);
    this.instanced(body, cm, list.map(t => ({ x: t.x, y: t.y + 0.75 * t.s, z: t.z, s: t.s })));
    const arms = [];
    for (const t of list) {
      const a = R() * 6;
      for (const side of [-1, 1]) {
        if (R() < 0.3) continue;
        const h = 0.6 + R() * 0.5;
        arms.push({ x: t.x + Math.cos(a) * side * 0.42 * t.s, y: t.y + (h + 0.25) * t.s, z: t.z + Math.sin(a) * side * 0.42 * t.s, s: t.s });
        arms.push({ x: t.x + Math.cos(a) * side * 0.25 * t.s, y: t.y + h * t.s, z: t.z + Math.sin(a) * side * 0.25 * t.s, s: t.s * 0.75, rz: Math.cos(a) * side * 1.57, rx: -Math.sin(a) * side * 1.57 });
      }
    }
    this.instanced(arm, cm, arms);
    const fl = list.filter(() => R() < 0.6);
    this.instanced(new THREE.IcosahedronGeometry(0.1, 0), TD.Models.mat('#ff6fa8', { emissive: '#ff4f90', emissiveIntensity: 0.3 }), fl.map(t => ({ x: t.x, y: t.y + 1.42 * t.s, z: t.z, s: t.s })), false);
  }
  bigMushrooms(list) {
    const R = this.rand, th = this.th;
    const stem = new THREE.CylinderGeometry(0.16, 0.26, 1.4, 7);
    this.instanced(stem, TD.Models.mat(th.trunk), list.map(t => ({ x: t.x, y: t.y + 0.7 * t.s, z: t.z, s: t.s, rz: (R() - 0.5) * 0.2 })));
    const cap = new THREE.SphereGeometry(0.85, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 0.6, 1);
    const cm = new THREE.MeshStandardMaterial({ roughness: 0.5, flatShading: true });
    this.glowInstanced(cm, 0.55);
    const fol = th.foliage.map(c => new THREE.Color(c));
    const caps = list.map(t => ({ x: t.x, y: t.y + 1.35 * t.s, z: t.z, s: t.s * (0.8 + R() * 0.5) }));
    this.instanced(cap, cm, caps, true, caps.map(() => fol[(R() * fol.length) | 0]));
    // 갓 위의 흰 점
    const dots = [];
    caps.forEach(c => { for (let k = 0; k < 4; k++) { const a = R() * 6, r = 0.3 + R() * 0.35; dots.push({ x: c.x + Math.cos(a) * r * c.s, y: c.y + (0.48 - r * 0.42) * c.s, z: c.z + Math.sin(a) * r * c.s, s: 0.07 * c.s }); } });
    this.instanced(new THREE.IcosahedronGeometry(1, 0), TD.Models.mat('#fff6e8', { emissive: '#fff0d0', emissiveIntensity: 0.6 }), dots, false);
  }
  // 인스턴스 색이 그대로 빛나게 (밤 버섯)
  glowInstanced(m, k) {
    m.onBeforeCompile = sh => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef USE_COLOR
          totalEmissiveRadiance += vColor.rgb * ${k.toFixed(2)};
        #endif`);
    };
    m.customProgramCacheKey = () => 'glow' + k;
    return m;
  }

  // ---------- 지도마다 다른 작은 소품 ----------
  spots(n, test) {
    const R = this.rand, M = this.g.map, hw = M.cols * TD.TILE / 2 + 9, hh = M.rows * TD.TILE / 2 + 7, out = [];
    for (let i = 0; i < n * 8 && out.length < n; i++) {
      const x = (R() * 2 - 1) * hw, z = (R() * 2 - 1) * hh;
      if (test(x, z)) out.push({ x, y: this.height(x, z), z, s: 0.75 + R() * 0.5, ry: R() * 6 });
    }
    return out;
  }
  // 회전·크기를 반영한 부품 위치
  part(it, ox, oy, oz, s = 1, extra = {}) {
    const c = Math.cos(it.ry), sn = Math.sin(it.ry);
    return Object.assign({ x: it.x + (ox * c + oz * sn) * it.s, y: it.y + oy * it.s, z: it.z + (-ox * sn + oz * c) * it.s, s: s * it.s, ry: it.ry }, extra);
  }
  mushrooms(list, capCol, glow = 0) {
    if (!list.length) return;
    const R = this.rand, items = [];
    for (const it of list) { const n = 1 + (R() * 3 | 0); for (let k = 0; k < n; k++) items.push({ x: it.x + (R() - 0.5) * 0.6, y: it.y, z: it.z + (R() - 0.5) * 0.6, s: it.s * (0.6 + R() * 0.6), ry: R() * 6 }); }
    this.instanced(new THREE.CylinderGeometry(0.05, 0.07, 0.24, 6), TD.Models.mat('#f2ead8'), items.map(i => this.part(i, 0, 0.12, 0)), false);
    const cap = new THREE.SphereGeometry(0.16, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    const cm = glow ? TD.Models.mat(capCol, { emissive: capCol, emissiveIntensity: glow }) : TD.Models.mat(capCol);
    this.instanced(cap, cm, items.map(i => this.part(i, 0, 0.22, 0)), true);
    if (!glow) this.instanced(new THREE.IcosahedronGeometry(0.035, 0), TD.Models.mat('#ffffff'), items.flatMap(i => [this.part(i, 0.07, 0.33, 0.02), this.part(i, -0.05, 0.34, -0.05), this.part(i, 0, 0.37, 0.07)]), false);
  }
  buildProps() {
    const kind = this.th.props, R = this.rand, M = TD.Models, G = M.G;
    const edge = (x, z) => this.okProp(x, z);
    if (kind === 'meadow') {
      this.mushrooms(this.spots(26, edge), '#e8443a');
      // 통나무
      const logs = this.spots(8, edge);
      this.instanced(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 8), M.mat('#7a5232'), logs.map(l => ({ ...l, y: l.y + 0.18, rz: Math.PI / 2 })));
      this.instanced(new THREE.CylinderGeometry(0.16, 0.16, 1.22, 8), M.mat('#d8b884'), logs.map(l => ({ ...l, y: l.y + 0.18, rz: Math.PI / 2 })), false);
    } else if (kind === 'blossom') {
      // 돌 등롱
      const L = this.spots(10, edge), stone = M.mat('#b8b2a8');
      this.instanced(G.box(0.4, 0.12, 0.4), stone, L.map(i => this.part(i, 0, 0.06, 0)));
      this.instanced(G.cyl(0.08, 0.1, 0.6, 6), stone, L.map(i => this.part(i, 0, 0.42, 0)));
      this.instanced(G.box(0.34, 0.26, 0.34), M.glow('#ffd890', 1.6), L.map(i => this.part(i, 0, 0.85, 0)));
      this.instanced(G.cone(0.36, 0.28, 4), stone, L.map(i => this.part(i, 0, 1.12, 0, 1, { ry: i.ry + Math.PI / 4 })));
      this.mushrooms(this.spots(10, edge), '#ff9fc0');
    } else if (kind === 'autumn') {
      // 호박
      const P = this.spots(22, edge);
      const pg = new THREE.SphereGeometry(0.3, 10, 7); pg.scale(1, 0.72, 1);
      this.instanced(pg, M.mat('#f08a24', { roughness: 0.6 }), P.map(i => this.part(i, 0, 0.2, 0)));
      this.instanced(G.cyl(0.03, 0.05, 0.14, 5), M.mat('#5a6a2a'), P.map(i => this.part(i, 0, 0.42, 0)), false);
      this.mushrooms(this.spots(16, edge), '#b86a3a');
      // 낙엽 더미
      const H = this.spots(14, edge), hg = new THREE.SphereGeometry(0.5, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2); hg.scale(1, 0.4, 1);
      const fol = this.th.foliage.map(c => new THREE.Color(c));
      this.instanced(hg, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), H, true, H.map(() => fol[(R() * fol.length) | 0]));
    } else if (kind === 'desert') {
      this.cacti(this.spots(12, edge).map(i => ({ ...i, s: i.s * 0.55 })));
      // 항아리
      const P = this.spots(12, edge), clay = M.mat('#c8704a');
      const pot = new THREE.LatheGeometry([[0.01, 0], [0.18, 0.02], [0.26, 0.2], [0.22, 0.42], [0.12, 0.52], [0.14, 0.6]].map(([a, b]) => new THREE.Vector2(a, b)), 8);
      this.instanced(pot, clay, P);
      // 모래 언덕 무늬 돌
      const S2 = this.spots(16, edge);
      this.instanced(new THREE.DodecahedronGeometry(0.5, 0), M.mat('#d8a070'), S2.map(i => ({ ...i, sx: i.s * 1.4, sy: i.s * 0.35, sz: i.s, s: undefined })));
    } else if (kind === 'snow') {
      // 눈사람
      const S2 = this.spots(7, edge), snow = M.mat('#f6f9fc', { roughness: 0.9, flatShading: false });
      this.instanced(new THREE.SphereGeometry(0.34, 12, 9), snow, S2.map(i => this.part(i, 0, 0.3, 0)));
      this.instanced(new THREE.SphereGeometry(0.25, 12, 9), snow, S2.map(i => this.part(i, 0, 0.78, 0)));
      this.instanced(new THREE.SphereGeometry(0.18, 12, 9), snow, S2.map(i => this.part(i, 0, 1.13, 0)));
      const nose = new THREE.ConeGeometry(0.04, 0.22, 6); nose.rotateX(Math.PI / 2);
      this.instanced(nose, M.mat('#ff8a2a'), S2.map(i => this.part(i, 0, 1.12, 0.26)), false);
      this.instanced(new THREE.SphereGeometry(0.03, 6, 4), M.mat('#222'), S2.flatMap(i => [this.part(i, 0.07, 1.2, 0.15), this.part(i, -0.07, 1.2, 0.15), this.part(i, 0, 0.82, 0.24), this.part(i, 0, 0.7, 0.25)]), false);
      this.instanced(G.cyl(0.26, 0.26, 0.08, 10), M.mat('#d8443a'), S2.map(i => this.part(i, 0, 0.98, 0)), false);
      // 얼음 결정
      const C = this.spots(18, edge);
      this.instanced(new THREE.OctahedronGeometry(0.25, 0), M.mat('#bfe8ff', { emissive: '#7fc8ff', emissiveIntensity: 0.5, roughness: 0.1, metalness: 0.2 }), C.map(i => ({ ...i, y: i.y + 0.25, sx: i.s * 0.6, sy: i.s * 1.6, sz: i.s * 0.6, s: undefined, rz: (R() - 0.5) * 0.6 })));
    } else if (kind === 'swamp') {
      // 빛나는 작은 버섯 무리
      this.mushrooms(this.spots(16, edge), '#5fe8ff', 1.6);
      this.mushrooms(this.spots(14, edge), '#ff7ad8', 1.6);
      // 부들 (물가)
      const C = this.spots(40, (x, z) => { const d = this.liquidDist(x, z); return d > 0.25 && d < 1.4 && this.pathDist(x, z) > 1.6 && this.okPropLoose(x, z); });
      const stalk = this.wind(M.mat('#5a8a4a').clone(), 0.12, 0, 1);
      const head = this.wind(M.mat('#6a4a2a').clone(), 0.12, 1.0, 1);
      const items = C.flatMap(i => [0, 1, 2].map(k => ({ x: i.x + (R() - 0.5) * 0.4, y: i.y, z: i.z + (R() - 0.5) * 0.4, s: i.s * (0.7 + R() * 0.5), ry: 0 })));
      this.instanced(G.cyl(0.02, 0.03, 1.2, 4), stalk, items.map(i => ({ ...i, y: i.y + 0.6 * i.s })), false);
      const hg = new THREE.CapsuleGeometry(0.05, 0.18, 2, 5); hg.translate(0, 0.0, 0);
      this.instanced(hg, head, items.map(i => ({ ...i, y: i.y + 1.05 * i.s })), false);
    } else if (kind === 'lava') {
      const C = this.spots(26, edge);
      this.instanced(new THREE.OctahedronGeometry(0.3, 0), M.mat('#ff7a2a', { emissive: '#ff5a10', emissiveIntensity: 2.2 }), C.map(i => ({ ...i, y: i.y + 0.2, sx: i.s * 0.5, sy: i.s * 1.5, sz: i.s * 0.5, s: undefined, rz: (R() - 0.5) * 0.7 })), false);
    }
  }
  okPropLoose(x, z) {
    if (this.outside(x, z) > 0.2) return true;
    const t = this.g.worldToTile(x, z);
    return this.g.inGrid(t.c, t.r) && this.g.grid[t.r][t.c] === 2;
  }

  // ---------- 나비와 굴러가는 회전초 ----------
  buildCritters() {
    const R = this.rand, th = this.th, M = this.g.map, hw = M.cols * TD.TILE / 2, hh = M.rows * TD.TILE / 2;
    this.bugs = [];
    if (th.critters === 'butterfly') {
      const wg = new THREE.CircleGeometry(0.2, 6); wg.translate(0.17, 0, 0); wg.rotateX(-Math.PI / 2); wg.scale(1, 1, 1.2);
      const cols = ['#ffd84a', '#ffffff', '#8fd0ff', '#ff9a4a', '#ffb0d8'];
      for (let i = 0; i < 12; i++) {
        const b = new THREE.Group(), m = TD.Models.mat(cols[i % cols.length], { side: THREE.DoubleSide, roughness: 0.6 });
        const L = new THREE.Mesh(wg, m), Rw = new THREE.Mesh(wg, m); Rw.scale.x = -1; L.castShadow = Rw.castShadow = true;
        b.add(L, Rw, TD.Models.mesh(new THREE.CapsuleGeometry(0.03, 0.18, 2, 4).rotateX(Math.PI / 2), TD.Models.mat('#3a2a22')));
        b.userData = { L, R: Rw, cx: (R() - 0.5) * hw * 1.8, cz: (R() - 0.5) * hh * 1.8, ph: R() * 10, sp: 0.25 + R() * 0.2, rad: 2 + R() * 4 };
        this.root.add(b); this.bugs.push(b);
      }
      this.anims.push((t, dt) => {
        for (const b of this.bugs) {
          const u = b.userData, a = t * u.sp + u.ph;
          const x = u.cx + Math.cos(a) * u.rad + Math.sin(a * 2.3) * 0.8, z = u.cz + Math.sin(a * 1.3) * u.rad;
          const y = 1.0 + Math.sin(a * 3.1) * 0.4 + Math.sin(t * 9 + u.ph) * 0.06;
          b.rotation.y = Math.atan2(x - b.position.x, z - b.position.z) - Math.PI / 2;
          b.position.set(x, y + Math.max(0, this.height(x, z)), z);
          const f = Math.sin(t * 16 + u.ph) * 1.1;
          u.L.rotation.z = f; u.R.rotation.z = -f;
        }
      });
    }
    if (th.props === 'desert') {
      const tm = new THREE.MeshStandardMaterial({ color: '#b08a58', wireframe: true });
      for (let i = 0; i < 4; i++) {
        const w = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1), tm); w.castShadow = true;
        w.userData = { x: -50 - R() * 60, z: (R() - 0.5) * hh * 2.4, v: 2.5 + R() * 2, ph: R() * 6 };
        this.root.add(w); this.bugs.push(w);
      }
      this.anims.push((t, dt) => {
        for (const w of this.bugs) {
          const u = w.userData; u.x += u.v * dt; if (u.x > 55) { u.x = -55; u.z = (R() - 0.5) * hh * 2.4; }
          const hop = Math.abs(Math.sin(t * 3 + u.ph)) * 0.6;
          w.position.set(u.x, Math.max(0, this.height(u.x, u.z)) + 0.45 + hop, u.z + Math.sin(t * 0.7 + u.ph) * 1.5);
          w.rotation.z -= u.v * dt / 0.45;
        }
      });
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

  // 반짝이고 빙글빙글 도는 알갱이 재료
  pointsMat(o) {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { map: { value: o.map }, uTime: this.windU, uScale: { value: TD.pxScale || 800 }, uSize: { value: o.size }, uTwinkle: { value: o.twinkle || 0 },
        uSpin: { value: o.spin ? 1 : 0 }, uBright: { value: o.bright || 1 }, uOpacity: { value: o.opacity || 1 }, uSpeed: { value: o.speed || 1 } },
      vertexShader: `attribute float seed; attribute vec3 color; uniform float uTime, uScale, uSize, uTwinkle, uSpeed; varying vec3 vC; varying float vA, vR;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          float tw = 0.5 + 0.5 * sin(uTime * uSpeed * (1.3 + fract(seed * 3.7) * 2.2) + seed * 6.283);
          vA = mix(1.0, smoothstep(0.2, 1.0, tw), uTwinkle);
          vR = seed * 6.283 + uTime * (0.8 + fract(seed * 5.3) * 1.6) * (fract(seed) > 0.5 ? 1.0 : -1.0);
          gl_PointSize = uSize * (0.7 + fract(seed * 7.13) * 0.6) * uScale / max(0.5, -mv.z); vC = color; }`,
      fragmentShader: `uniform sampler2D map; uniform float uOpacity, uSpin, uBright; varying vec3 vC; varying float vA, vR;
        void main(){ vec2 p = gl_PointCoord - 0.5;
          if (uSpin > 0.5) { float c = cos(vR), s = sin(vR); p = mat2(c, -s, s, c) * p; p.x /= 0.35 + 0.65 * abs(sin(vR * 0.7)); }
          vec4 t = texture2D(map, p + 0.5); float a = t.a * vA * uOpacity; if (a < 0.01) discard;
          gl_FragColor = vec4(vC * uBright, a);
          #include <encodings_fragment>
        }`,
    });
    this.pointMats = this.pointMats || []; this.pointMats.push(m);
    return m;
  }

  buildParticles() {
    const kind = this.th.particles, R = this.rand;
    const N = kind === 'firefly' ? Math.round(this.q.particles * 0.5) : this.q.particles;
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3), seed = new Float32Array(N), col = new Float32Array(N * 3);
    const palette = {
      snow: ['#ffffff'], ember: ['#ff8a3a', '#ffb04a'], pollen: ['#fff6b0'], petal: ['#ffc2d8', '#ffb0cc', '#ffe0ea', '#ffffff'],
      leaf: ['#e0562a', '#f08a2a', '#f6b733', '#c8402a'], sand: ['#f2dcb0', '#e8c890'], firefly: ['#d8ff6a', '#a8ff8a', '#fff08a'],
    }[kind].map(c => new THREE.Color(c));
    const top = kind === 'firefly' ? 3.5 : kind === 'sand' ? 2.5 : kind === 'pollen' ? 6 : 16;
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (R() - 0.5) * 60; pos[i * 3 + 1] = R() * top; pos[i * 3 + 2] = (R() - 0.5) * 44; seed[i] = R() * 100;
      const c = palette[(R() * palette.length) | 0]; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const flake = kind === 'petal' || kind === 'leaf';
    const m = this.pointsMat({
      map: flake ? TD.petalTexture() : TD.dotTexture(), spin: flake,
      size: { snow: 0.28, ember: 0.2, pollen: 0.18, petal: 0.32, leaf: 0.42, sand: 0.12, firefly: 0.34 }[kind],
      additive: kind === 'ember' || kind === 'pollen' || kind === 'firefly', twinkle: kind === 'firefly' ? 1 : kind === 'pollen' ? 0.5 : 0,
      bright: kind === 'firefly' ? 3.0 : kind === 'ember' ? 1.6 : 1, opacity: kind === 'sand' ? 0.6 : kind === 'snow' ? 0.9 : 1, speed: kind === 'firefly' ? 1.2 : 1,
    });
    const pts = new THREE.Points(geo, m); pts.frustumCulled = false; this.root.add(pts);
    this.anims.push((t, dt) => {
      for (let i = 0; i < N; i++) {
        let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; const s = seed[i];
        if (kind === 'snow') { y -= dt * (1.2 + (s % 1)); x += Math.sin(t + s) * dt * 0.6; }
        else if (kind === 'ember') { y += dt * (1 + (s % 1.5)); x += Math.sin(t * 2 + s) * dt * 0.8; }
        else if (flake) { y -= dt * (kind === 'leaf' ? 0.9 : 0.6) * (0.7 + (s % 0.6)); x += (Math.sin(t * 1.3 + s) * 1.2 + 0.6) * dt; z += Math.cos(t * 0.9 + s * 2) * dt * 0.6; }
        else if (kind === 'sand') { x += dt * (4 + (s % 3)); y += Math.sin(t * 3 + s) * dt * 0.4; if (x > 30) x = -30; }
        else if (kind === 'firefly') { x += Math.cos(t * 0.6 + s) * dt * 0.9; z += Math.sin(t * 0.5 + s * 2) * dt * 0.9; y += Math.sin(t * 1.1 + s * 3) * dt * 0.5; if (y < 0.3) y = 0.3; if (y > top) y = top - 0.2; }
        else { y += Math.sin(t * 0.8 + s) * dt * 0.3; x += Math.cos(t * 0.5 + s) * dt * 0.4; z += Math.sin(t * 0.6 + s * 2) * dt * 0.4; }
        if (y < 0) { y = top; if (flake) x = (Math.random() - 0.5) * 60 - 4; }
        if (y > top && kind !== 'firefly') y = kind === 'ember' ? 0.2 : 0.5;
        if (x > 34) x = -30; if (x < -34) x = 30; if (z > 24) z = -22; if (z < -24) z = 22;
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      }
      geo.attributes.position.needsUpdate = true;
    });
  }

  buildPortal() {
    this.portals = [];
    for (const R of this.g.routes) {
      const a = R.pts[0], b = R.pts[1];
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
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: this.windU },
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
      this.portals.push(port);
      const ph = this.portals.length;
      this.anims.push(t => { L.intensity = 1.6 + Math.sin(t * 4 + ph) * 0.5; });
    }
    this.portal = this.portals[0];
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

  update(t, dt) {
    this.windU.value = t;
    if (this.pointMats) for (const m of this.pointMats) m.uniforms.uScale.value = TD.pxScale || 800;
    for (const f of this.anims) f(t, dt);
  }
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
TD.starTexture = (() => {
  let tex = null;
  return () => {
    if (tex) return tex;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 10); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    x.fillStyle = 'rgba(255,255,255,0.9)';
    x.beginPath(); x.moveTo(32, 2); x.lineTo(35, 29); x.lineTo(62, 32); x.lineTo(35, 35); x.lineTo(32, 62); x.lineTo(29, 35); x.lineTo(2, 32); x.lineTo(29, 29); x.closePath(); x.fill();
    tex = new THREE.CanvasTexture(c); return tex;
  };
})();
TD.petalTexture = (() => {
  let tex = null;
  return () => {
    if (tex) return tex;
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.beginPath(); x.ellipse(32, 32, 28, 15, 0, 0, Math.PI * 2); x.fill();
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(62, 32, 7, 0, 7); x.fill();
    tex = new THREE.CanvasTexture(c); return tex;
  };
})();
TD.liquidTexture = function (kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const base = kind === 'lava' ? '#c23a08' : kind === 'ice' ? '#d9f1fb' : kind === 'bog' ? '#2a5a46' : '#4fb2e8';
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  const R = TD.seeded(kind.length * 13);
  for (let i = 0; i < 70; i++) {
    const px = R() * 256, py = R() * 256, r = 10 + R() * 40;
    const gr = x.createRadialGradient(px, py, 0, px, py, r);
    const col = kind === 'lava' ? 'rgba(255,210,80,' : kind === 'ice' ? 'rgba(255,255,255,' : kind === 'bog' ? 'rgba(90,160,110,' : 'rgba(190,240,255,';
    gr.addColorStop(0, col + (0.35 + R() * 0.3) + ')'); gr.addColorStop(1, col + '0)');
    x.fillStyle = gr;
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { x.save(); x.translate(ox, oy); x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); x.restore(); }
  }
  if (kind === 'ice') { x.strokeStyle = 'rgba(255,255,255,0.6)'; x.lineWidth = 1.5; for (let i = 0; i < 14; i++) { x.beginPath(); let px = R() * 256, py = R() * 256; x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (R() - 0.5) * 60; py += (R() - 0.5) * 60; x.lineTo(px, py); } x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
};
