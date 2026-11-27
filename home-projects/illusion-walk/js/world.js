// 보이는 것들: 챕터별 분위기, 돌 질감 블록, 계단, 캐릭터, 손잡이, 장식, 하늘, 파티클
(function (root) {
  'use strict';

  // ───────── 색 도우미 ─────────
  const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const mix = (a, b, t) => {
    const x = hex(a), y = hex(b);
    return `rgb(${Math.round(x[0] + (y[0] - x[0]) * t)},${Math.round(x[1] + (y[1] - x[1]) * t)},${Math.round(x[2] + (y[2] - x[2]) * t)})`;
  };
  const rng = (seed) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }

  // ───────── 챕터 분위기 ─────────
  const THEMES = [
    { // 황혼
      name: '황혼의 길', sky: ['#f7b79d', '#d08fb0', '#6c5cae'], sun: [0.74, 0.3, 120, '255,226,176'], cloud: '255,238,230',
      far: ['#9b78b8', '#7d63a8'], stars: false,
      stone: { top: '#f7e7cd', side: '#dcc2a5', edge: '#fff7e8', dark: '#9e8068', mortar: '#c2a487' },
      gold: '#ffc94d', leaf: '#e98aa0', glow: '#ffd7a0', accent: '#ffb400',
      chords: [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]],
    },
    { // 새벽 바다
      name: '새벽 바다', sky: ['#c9efe4', '#8ed0d8', '#4b86b8'], sun: [0.3, 0.34, 100, '255,244,214'], cloud: '240,255,252',
      far: ['#5f9fc2', '#4a86b0'], stars: false,
      stone: { top: '#eef6f0', side: '#bfd8d0', edge: '#ffffff', dark: '#6f9890', mortar: '#a4c3bb' },
      gold: '#ffd36b', leaf: '#5fc6a8', glow: '#bff6ea', accent: '#1fb7a3',
      chords: [[293.7, 370, 440], [246.9, 293.7, 370], [329.6, 392, 493.9], [220, 277.2, 329.6]],
    },
    { // 별밤
      name: '별밤의 탑', sky: ['#0b0e2e', '#262869', '#5d4c96'], sun: [0.76, 0.24, 84, '224,230,255'], cloud: '150,160,220',
      far: ['#3c3a7e', '#2d2c68'], stars: true,
      stone: { top: '#d4d9f2', side: '#98a0cd', edge: '#f4f6ff', dark: '#5a6296', mortar: '#7f88b8' },
      gold: '#ffd873', leaf: '#8f7be8', glow: '#bfc8ff', accent: '#ffcf4d',
      chords: [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 311.1], [164.8, 207.7, 246.9]],
    },
  ];

  // ───────── 돌 질감 ─────────
  const matCache = {};
  function stoneMats(ti) {
    if (matCache[ti]) return matCache[ti];
    const th = THEMES[ti], st = th.stone, R = rng(ti * 77 + 5);
    const speckle = (g, w, h, n, alpha) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * alpha})`;
        g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2);
      }
    };
    const top = (base, ring) => canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      g.fillStyle = mix(base, '#ffffff', 0.35); g.fillRect(0, 0, w, 5); g.fillRect(0, 0, 5, h);
      g.fillStyle = mix(base, '#000000', 0.18); g.fillRect(0, h - 5, w, 5); g.fillRect(w - 5, 0, 5, h);
      g.fillStyle = mix(base, '#000000', 0.045); g.fillRect(12, 12, w - 24, h - 24);
      g.strokeStyle = mix(base, '#000000', 0.2); g.lineWidth = 2; g.strokeRect(12, 12, w - 24, h - 24);
      if (ring) {
        g.strokeStyle = ring; g.lineWidth = 5; g.beginPath(); g.arc(w / 2, h / 2, 32, 0, 7); g.stroke();
        g.lineWidth = 3; g.beginPath(); g.arc(w / 2, h / 2, 16, 0, 7); g.stroke();
      }
      speckle(g, w, h, 160, 0.07);
    });
    const side = (base, dark) => canvasTex(128, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, base); gr.addColorStop(1, mix(base, dark, 0.85));
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, h / 2 - 1, w, 3);
      g.fillRect(w * 0.3, 0, 3, h / 2); g.fillRect(w * 0.72, h / 2, 3, h / 2);
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, w, 4);
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, 3, h); g.fillRect(w - 3, 0, 3, h);
      speckle(g, w, h, 200, 0.08);
    });
    const L = (map) => new THREE.MeshLambertMaterial({ map });
    const sTop = L(top(st.top)), sSide = L(side(st.side, st.dark));
    const gTop = L(top(mix(th.gold, '#ffffff', 0.15).replace(/rgb\((\d+),(\d+),(\d+)\)/, (m, r, g2, b) => '#' + [r, g2, b].map((v) => (+v).toString(16).padStart(2, '0')).join('')), '#fff6c0'));
    const gSide = L(side(th.gold, '#7a4a00'));
    const res = {
      stone: [sSide, sSide, sTop, sSide, sSide, sSide],
      goal: [gSide, gSide, gTop, gSide, gSide, gSide],
    };
    matCache[ti] = res; return res;
  }

  function additive(m) {
    m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation;
    m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneFactor;
    m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor;
    return m;
  }

  const BOX = new THREE.BoxGeometry(1, 1, 1);

  // 일반 타일: 칸 한 개. 칸의 아래 모서리 기준 위치는 호출한 쪽이 정한다.
  function tileMesh(mats) { return new THREE.Mesh(BOX, mats); }

  // 계단: 칸 안에서 높이 y → y+1 로 4단 (올라가는 방향 dir=[dx,dz])
  function stairObject(mats, dir) {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const h = (i + 1) / 4, along = dir[0] !== 0;
      const m = new THREE.Mesh(BOX, mats);
      m.scale.set(along ? 0.25 : 1, h, along ? 1 : 0.25);
      const o = ((i + 0.5) / 4 - 0.5) * (along ? dir[0] : dir[1]);
      m.position.set(along ? o : 0, h / 2 - 0.5, along ? 0 : o);   // 칸 중심 기준 (칸 높이 −0.5 ~ +0.5)
      g.add(m);
    }
    return g;
  }

  // ───────── 캐릭터 ─────────
  function buildPlayer(theme) {
    const g = new THREE.Group(), body = new THREE.Group();
    const lam = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0x000000 });
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.21, 0.5, 18, 1, true), new THREE.MeshLambertMaterial({ color: 0x2f2a63, side: THREE.DoubleSide }));
    cloak.position.y = 0.27;
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.022, 8, 24), lam(0xffd36b, 0x4a3300));
    trim.rotation.x = Math.PI / 2; trim.position.y = 0.03;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 16), lam(0xffe6d0));
    head.position.y = 0.6;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.26, 18), lam(0xd9486a));
    hat.position.y = 0.8;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 20), lam(0xb83657));
    brim.position.y = 0.69;
    const eyeM = new THREE.MeshBasicMaterial({ color: 0x1b1530 });
    const eyes = [-0.045, 0.045].map((x) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), eyeM); e.position.set(x, 0.605, 0.105); return e;
    });
    const cheek = [-0.075, 0.075].map((x) => {
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff9a9a })); c.position.set(x, 0.575, 0.095); return c;
    });
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.26), lam(0xffd36b, 0x4a3300));
    scarf.position.set(0, 0.5, -0.2);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.03, 8, 20), lam(0xffd36b, 0x4a3300));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.5;
    const feet = [-0.07, 0.07].map((x) => {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), lam(0x3a2b55)); f.position.set(x, 0.04, 0); g.add(f); return f;
    });
    body.add(cloak, trim, head, hat, brim, ring, scarf, ...eyes, ...cheek);
    g.add(body);
    let blink = 0, nextBlink = 2, phase = 0, face = 0;
    return {
      group: g,
      face(angle) { face = angle; },
      setFaceNow(angle) { face = angle; g.rotation.y = angle; },
      update(dt, walking, t) {
        let d = face - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
        g.rotation.y += d * Math.min(1, dt * 14);
        if (walking) phase += dt * 14; else phase += dt * 2;
        const sw = walking ? Math.sin(phase) : 0;
        feet[0].position.z = sw * 0.09; feet[1].position.z = -sw * 0.09;
        feet[0].position.y = 0.04 + Math.max(0, sw) * 0.05; feet[1].position.y = 0.04 + Math.max(0, -sw) * 0.05;
        body.position.y = walking ? Math.abs(Math.sin(phase)) * 0.035 : Math.sin(t * 2) * 0.008;
        body.scale.y = walking ? 1 : 1 + Math.sin(t * 2) * 0.012;
        scarf.rotation.x = walking ? -0.35 + Math.sin(phase * 0.5) * 0.2 : -0.1 + Math.sin(t * 2.4) * 0.08;
        scarf.rotation.z = Math.sin(t * 3) * 0.1;
        nextBlink -= dt;
        if (nextBlink < 0) { blink = 0.12; nextBlink = 2 + Math.random() * 3; }
        blink -= dt;
        eyes.forEach((e) => { e.scale.y = blink > 0 ? 0.15 : 1; });
      },
      setDepth(on) {
        g.traverse((o) => { if (o.material) o.material.depthTest = on; o.renderOrder = on ? 0 : 20; });
      },
    };
  }

  // ───────── 손잡이(크랭크) ─────────
  function buildCrank(theme) {
    const g = new THREE.Group(), wheel = new THREE.Group();
    const brass = new THREE.MeshLambertMaterial({ color: 0xe0a83a, emissive: 0x4a3100 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.1, 20), brass);
    base.position.y = 0.05;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 12), brass); hub.position.y = 0.16;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 8, 24), brass); rim.rotation.x = Math.PI / 2;
    wheel.add(rim);
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.03), brass); sp.rotation.y = (i * Math.PI) / 4; wheel.add(sp);
    }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshLambertMaterial({ color: 0xff6b6b, emissive: 0x551010 }));
    knob.position.set(0.17, 0.05, 0); wheel.add(knob);
    wheel.position.y = 0.24;
    const glow = new THREE.Mesh(new THREE.RingGeometry(0.27, 0.34, 32), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.01;
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.2;
    g.add(base, hub, wheel, glow, hit);
    return { group: g, wheel, glow, hit };
  }

  // ───────── 장식 (걷는 데 방해 안 되게 칸 모서리에 작게) ─────────
  function buildProp(kind, th, R) {
    const g = new THREE.Group();
    const lam = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: e || 0 });
    if (kind === 0) { // 등불
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.42, 6), lam(0x3b3358)); pole.position.y = 0.21;
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.1), lam(0xfff0b0, 0xffc040)); lamp.position.y = 0.46;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.07, 4), lam(0x3b3358)); cap.position.y = 0.55; cap.rotation.y = Math.PI / 4;
      g.add(pole, lamp, cap); g.userData.glow = lamp;
    } else if (kind === 1) { // 작은 나무
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.2, 6), lam(0x6b4a35)); trunk.position.y = 0.1;
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.3, 7), lam(new THREE.Color(th.leaf))); c1.position.y = 0.3;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 7), lam(new THREE.Color(th.leaf))); c2.position.y = 0.46;
      g.add(trunk, c1, c2);
    } else if (kind === 2) { // 수정
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), lam(new THREE.Color(th.glow), new THREE.Color(th.glow).multiplyScalar(0.35)));
      c.scale.y = 1.9; c.position.y = 0.2;
      const c2 = c.clone(); c2.scale.set(0.7, 1.3, 0.7); c2.position.set(0.08, 0.12, 0.03);
      g.add(c, c2);
    } else { // 깃발
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6), lam(0xe8e0d0)); pole.position.y = 0.25;
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.12), new THREE.MeshLambertMaterial({ color: new THREE.Color(th.accent), side: THREE.DoubleSide }));
      cloth.position.set(0.1, 0.43, 0); g.add(pole, cloth); g.userData.cloth = cloth;
    }
    return g;
  }

  // ───────── 하늘 (2D 캔버스, 시점에 따라 시차) ─────────
  function Sky(canvas) {
    const ctx = canvas.getContext('2d');
    let w = 1, h = 1, th = THEMES[0], clouds = [], stars = [], base = null;
    const R = rng(42);
    const cloudImg = () => {
      const c = document.createElement('canvas'); c.width = 260; c.height = 100;
      const g = c.getContext('2d'), n = 6 + Math.floor(R() * 4);
      for (let i = 0; i < n; i++) {
        const x = 40 + R() * 180, y = 50 + (R() - 0.5) * 24, r = 22 + R() * 26;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, `rgba(${th.cloud},.9)`); gr.addColorStop(1, `rgba(${th.cloud},0)`);
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
      return c;
    };
    function renderBase() {
      base = document.createElement('canvas'); base.width = w; base.height = h;
      const g = base.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, th.sky[2]); gr.addColorStop(0.55, th.sky[1]); gr.addColorStop(1, th.sky[0]);
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const [sx, sy, sr, sc] = th.sun, X = sx * w, Y = sy * h, Rr = sr * Math.max(1, Math.min(w, h) / 700);
      const sg = g.createRadialGradient(X, Y, 0, X, Y, Rr * 3.2);
      sg.addColorStop(0, `rgba(${sc},.95)`); sg.addColorStop(0.18, `rgba(${sc},.8)`); sg.addColorStop(0.19, `rgba(${sc},.28)`); sg.addColorStop(1, `rgba(${sc},0)`);
      g.fillStyle = sg; g.fillRect(0, 0, w, h);
      // 멀리 있는 산/섬 실루엣
      th.far.forEach((col, k) => {
        g.fillStyle = col; g.globalAlpha = 0.55 + k * 0.25; g.beginPath(); g.moveTo(0, h);
        const Rk = rng(9 + k * 5 + THEMES.indexOf(th));
        for (let x = 0; x <= w + 40; x += 40) g.lineTo(x, h * (0.8 - k * 0.07) - Math.sin(x * 0.004 + k) * 40 - Rk() * 50);
        g.lineTo(w, h); g.closePath(); g.fill(); g.globalAlpha = 1;
      });
    }
    return {
      setTheme(i) {
        th = THEMES[i]; clouds = Array.from({ length: 12 }, (_, k) => ({ img: cloudImg(), x: R(), y: 0.08 + R() * 0.55, s: 0.6 + R() * 0.9, l: 0.3 + (k % 3) * 0.35 }));
        stars = th.stars ? Array.from({ length: 140 }, () => ({ x: R(), y: R() * 0.75, r: 0.5 + R() * 1.4, p: R() * 6 })) : [];
        if (w > 1) renderBase();
      },
      resize() {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        w = Math.max(1, Math.floor(window.innerWidth * dpr)); h = Math.max(1, Math.floor(window.innerHeight * dpr));
        canvas.width = w; canvas.height = h; renderBase();
      },
      draw(yaw, t) {
        if (!base) return;
        ctx.drawImage(base, 0, 0);
        for (const s of stars) {
          ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.8 + s.p));
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x * w - (yaw * 18 % w), s.y * h, s.r, 0, 7); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (const c of clouds) {
          const cw = 260 * c.s * (w / 1100), chh = 100 * c.s * (w / 1100), span = w + cw * 2;
          let x = ((c.x * span - yaw * 120 * c.l - t * 6 * c.l) % span + span) % span - cw;
          ctx.globalAlpha = 0.35 + c.l * 0.45;
          ctx.drawImage(c.img, x, c.y * h, cw, chh);
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  // ───────── 파티클 (반짝임, 꽃가루) ─────────
  function Particles(scene, max) {
    max = max || 700;
    const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), vel = new Float32Array(max * 3);
    const life = new Float32Array(max), total = new Float32Array(max), cc = new Float32Array(max * 3), grav = new Float32Array(max);
    const tex = canvasTex(64, 64, (g, w, h) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({ size: 9, map: tex, vertexColors: true, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false });
    additive(mat);
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 30;
    scene.add(pts);
    let head = 0;
    const c = new THREE.Color();
    function spawn(p, v, color, l, g) {
      const i = head; head = (head + 1) % max;
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      vel[i * 3] = v.x; vel[i * 3 + 1] = v.y; vel[i * 3 + 2] = v.z;
      c.set(color); cc[i * 3] = c.r; cc[i * 3 + 1] = c.g; cc[i * 3 + 2] = c.b;
      life[i] = total[i] = l; grav[i] = g || 0;
    }
    return {
      burst(p, color, n, speed, l) {
        for (let k = 0; k < n; k++) {
          const a = Math.random() * 6.283, e = (Math.random() - 0.3) * 1.2, s = speed * (0.4 + Math.random() * 0.8);
          spawn(p, { x: Math.cos(a) * s, y: Math.sin(e) * s + speed * 0.3, z: Math.sin(a) * s }, color, l * (0.6 + Math.random() * 0.6), 0);
        }
      },
      confetti(p, colors) {
        for (let k = 0; k < 160; k++) {
          const a = Math.random() * 6.283, s = 1.5 + Math.random() * 3.5;
          spawn({ x: p.x + (Math.random() - 0.5) * 0.4, y: p.y + 0.5, z: p.z + (Math.random() - 0.5) * 0.4 },
            { x: Math.cos(a) * s, y: 3 + Math.random() * 4, z: Math.sin(a) * s }, colors[k % colors.length], 1.6 + Math.random() * 1.2, -7);
        }
      },
      dust(center, radius, color) {
        spawn({ x: center.x + (Math.random() - 0.5) * radius * 2, y: center.y + (Math.random() - 0.5) * radius * 2, z: center.z + (Math.random() - 0.5) * radius * 2 },
          { x: (Math.random() - 0.5) * 0.15, y: 0.1 + Math.random() * 0.15, z: (Math.random() - 0.5) * 0.15 }, color, 4 + Math.random() * 3, 0);
      },
      update(dt) {
        for (let i = 0; i < max; i++) {
          if (life[i] <= 0) { col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; }
          life[i] -= dt;
          vel[i * 3 + 1] += grav[i] * dt;
          pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
          const k = Math.max(0, life[i] / total[i]), f = Math.min(1, k * 2.2) * 0.9;
          col[i * 3] = cc[i * 3] * f; col[i * 3 + 1] = cc[i * 3 + 1] * f; col[i * 3 + 2] = cc[i * 3 + 2] * f;
        }
        geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
      },
      clear() { life.fill(0); },
      dispose() { scene.remove(pts); geo.dispose(); mat.dispose(); tex.dispose(); },
    };
  }

  // 은은한 빛 번짐 스프라이트 텍스처 (다리 이음새, 도착점 빔)
  let glowTexCache = null;
  function glowTexture() {
    if (!glowTexCache) glowTexCache = canvasTex(128, 128, (g, w, h) => {
      const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    return glowTexCache;
  }
  let puffCache = null;
  function puffTexture() {
    if (!puffCache) puffCache = canvasTex(256, 128, (g, w, h) => {
      const R = rng(7);
      for (let i = 0; i < 9; i++) {
        const x = 40 + R() * 176, y = 64 + (R() - 0.5) * 30, r = 26 + R() * 30;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      }
    });
    return puffCache;
  }
  let arrowCache = null;
  function arrowTexture() {
    if (!arrowCache) arrowCache = canvasTex(96, 96, (g, w, h) => {
      g.fillStyle = '#ffd36b'; g.strokeStyle = '#7a4a00'; g.lineWidth = 6; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(26, 14); g.lineTo(70, 14); g.lineTo(48, 74); g.closePath(); g.fill(); g.stroke();
    });
    return arrowCache;
  }
  let beamTexCache = null;
  function beamTexture() {
    if (!beamTexCache) beamTexCache = canvasTex(8, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, h, 0, 0);
      gr.addColorStop(0, 'rgba(255,240,170,.8)'); gr.addColorStop(0.6, 'rgba(255,240,170,.25)'); gr.addColorStop(1, 'rgba(255,240,170,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    return beamTexCache;
  }

  root.World = { puffTexture, arrowTexture, additive, THEMES, stoneMats, tileMesh, stairObject, buildPlayer, buildCrank, buildProp, Sky, Particles, glowTexture, beamTexture, rng, canvasTex };
})(this);
