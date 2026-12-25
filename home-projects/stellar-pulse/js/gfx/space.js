// 우주 배경: 성운 하늘, 흐르는 별, 워프 줄기, 펄서(빛나는 별), 떠다니는 디지털 도형, 육각 격자 바닥
SP.Space = class {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.U = {
      uTravel: { value: 0 },
      uStretch: { value: 1 },
    };
    this._sky();
    this._stars();
    this._streaks();
    this._pulsar();
    this.cel = new SP.Celestial(this.group);
    this._shapes();
    this._floor();
  }

  _sky() {
    const mat = new THREE.ShaderMaterial({
      uniforms: SP.U,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uTime, uPulse; uniform vec3 uColA, uColB, uColC;
        varying vec3 vDir;
        ${SP.GLSL.noise}
        void main(){
          vec3 d = normalize(vDir);
          float n = fbm(d * 2.2 + vec3(0.0, 0.0, uTime * 0.01));
          float n2 = fbm(d * 4.5 - vec3(uTime * 0.012, 0.0, 0.0) + n * 1.6);
          float band = exp(-pow(d.y * 2.4 + n * 0.8 - 0.25, 2.0));
          vec3 col = uColC * 0.55;
          col += uColB * pow(n2, 2.2) * 1.1 * band;
          col += uColA * pow(n2 * n, 2.5) * 1.3 * band;
          col += uColA * 0.04 * uPulse * band;
          // 화면 위쪽은 더 어둡게
          col *= 0.65 + 0.35 * (1.0 - smoothstep(0.2, 0.9, d.y));
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), mat);
    this.group.add(this.sky);
  }

  _stars() {
    const N = 3200;
    const pos = new Float32Array(N * 3), seed = new Float32Array(N), col = new Float32Array(N * 3);
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 9 + Math.pow(Math.random(), 0.6) * 160;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a) * r * 0.7 + 4;
      pos[i * 3 + 2] = -Math.random() * 400;
      seed[i] = Math.random();
      c.setHSL(0.5 + Math.random() * 0.35, 0.7, 0.75 + Math.random() * 0.25);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, SP.U, this.U),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTravel, uTime, uPulse; attribute float aSeed; attribute vec3 aCol;
        varying vec3 vCol; varying float vA;
        void main(){
          vec3 p = position;
          p.z = mod(p.z + uTravel * (0.6 + aSeed * 0.8), 400.0) - 403.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float tw = 0.6 + 0.4 * sin(uTime * (1.0 + aSeed * 3.0) + aSeed * 40.0);
          gl_PointSize = min(48.0, (1.2 + aSeed * 2.6) * (1.0 + uPulse * 0.4) * 300.0 / max(1.0, -mv.z));
          vA = tw * smoothstep(-403.0, -320.0, p.z) * smoothstep(-3.0, -14.0, p.z);
          vCol = aCol;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vCol; varying float vA;
        void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); float a = smoothstep(0.5, 0.0, d); a = a * a; gl_FragColor = vec4(vCol * a * vA * 1.6, 1.0); }`,
    });
    this.stars = new THREE.Points(g, mat);
    this.stars.frustumCulled = false;
    this.group.add(this.stars);
  }

  _streaks() {
    const N = 260;
    const pos = new Float32Array(N * 6), end = new Float32Array(N * 2), seed = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 7 + Math.random() * 40;
      const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.75 + 3, z = -Math.random() * 300;
      pos.set([x, y, z, x, y, z], i * 6);
      end.set([0, 1], i * 2);
      const s = Math.random();
      seed.set([s, s], i * 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, SP.U, this.U),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTravel, uStretch; attribute float aEnd, aSeed; varying float vA; varying float vE;
        void main(){
          vec3 p = position;
          float z = mod(p.z + uTravel * (1.4 + aSeed), 300.0) - 290.0;
          p.z = z - aEnd * uStretch * (2.0 + aSeed * 6.0);
          vA = smoothstep(-290.0, -200.0, z) * smoothstep(10.0, -2.0, z) * clamp(uStretch * 0.35 - 0.15, 0.0, 1.0);
          vE = aEnd;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 uColA, uColB; varying float vA; varying float vE;
        void main(){ gl_FragColor = vec4(mix(uColA, uColB, vE) * vA * (1.0 - vE * 0.8) * 1.4, 1.0); }`,
    });
    this.streaks = new THREE.LineSegments(g, mat);
    this.streaks.frustumCulled = false;
    this.group.add(this.streaks);
  }

  _pulsar() {
    const g = new THREE.Group();
    g.position.set(0, 26, -330);
    // 별 본체 (가장자리일수록 밝은 프레넬)
    const core = new THREE.Mesh(new THREE.SphereGeometry(16, 48, 32), new THREE.ShaderMaterial({
      uniforms: SP.U,
      vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        uniform vec3 uColA, uColB; uniform float uTime, uPulse; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        ${SP.GLSL.noise}
        void main(){
          float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.2);
          float n = fbm(vP * 0.18 + vec3(uTime * 0.15));
          vec3 col = mix(uColB * 0.35, uColA, n) * (0.35 + n * 0.9) + uColA * f * 2.4 + vec3(1.0) * f * f * 1.5;
          col *= 1.0 + uPulse * 0.5;
          gl_FragColor = vec4(col, 1.0);
        }`,
    }));
    g.add(core);
    // 빛무리
    const glowMat = new THREE.ShaderMaterial({
      uniforms: SP.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uColA; uniform float uPulse; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - d), 3.0) * (0.8 + uPulse * 0.6); gl_FragColor = vec4(uColA * a, 1.0); }`,
    });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), glowMat);
    glow.position.z = -2;
    g.add(glow);
    // 고리 두 개 (디지털 점선 느낌)
    const ringMat = new THREE.ShaderMaterial({
      uniforms: SP.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uColA, uColB; uniform float uTime; varying vec2 vUv;
        void main(){
          vec2 c = vUv - 0.5; float r = length(c) * 2.0; float ang = atan(c.y, c.x);
          float band = smoothstep(0.62, 0.64, r) * smoothstep(1.0, 0.96, r);
          float seg = step(0.35, fract(ang * 18.0 / 6.2831 + uTime * 0.05));
          float lines = 0.5 + 0.5 * sin(r * 160.0);
          vec3 col = mix(uColB, uColA, r) * band * (0.25 + 0.6 * lines * seg);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.rings = [];
    [[90, 1.25, 0.2], [64, -1.0, -0.35]].forEach(([size, tilt, rz]) => {
      const ring = new THREE.Mesh(new THREE.PlaneGeometry(size, size), ringMat);
      ring.rotation.x = tilt; ring.rotation.z = rz;
      g.add(ring);
      this.rings.push(ring);
    });
    // 펄서 빛줄기 (회전)
    const beamMat = new THREE.ShaderMaterial({
      uniforms: SP.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uColA; uniform float uPulse; varying vec2 vUv; void main(){ float a = pow(vUv.y, 2.0) * 0.6; gl_FragColor = vec4(uColA * a * (0.35 + uPulse * 0.5), 1.0); }`,
    });
    this.beam = new THREE.Group();
    for (const s of [1, -1]) {
      const b = new THREE.Mesh(new THREE.ConeGeometry(9, 260, 24, 1, true), beamMat);
      b.position.y = s * 130;
      if (s < 0) b.rotation.z = Math.PI;
      // 원뿔의 뾰족한 쪽이 별 쪽
      b.rotation.x = s > 0 ? Math.PI : 0;
      b.rotation.z = 0;
      this.beam.add(b);
    }
    this.beam.rotation.z = 0.5;
    g.add(this.beam);
    this.pulsar = g;
    this.group.add(g);
  }

  _shapes() {
    this.shapes = [];
    const geos = [new THREE.IcosahedronGeometry(1, 0), new THREE.OctahedronGeometry(1, 0), new THREE.TetrahedronGeometry(1, 0), new THREE.BoxGeometry(1.3, 1.3, 1.3)];
    for (let i = 0; i < 26; i++) {
      const geo = new THREE.EdgesGeometry(geos[i % geos.length]);
      const mat = new THREE.LineBasicMaterial({ color: i % 2 ? SP.U.uColA.value : SP.U.uColB.value, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
      const m = new THREE.LineSegments(geo, mat);
      const side = i % 2 ? 1 : -1;
      m.userData = {
        x: side * (11 + Math.random() * 26), y: -2 + Math.random() * 22, z: -Math.random() * 260,
        s: 0.8 + Math.random() * 3.2, rx: (Math.random() - 0.5) * 1.2, ry: (Math.random() - 0.5) * 1.2, k: Math.random(),
      };
      this.shapes.push(m);
      this.group.add(m);
    }
  }

  _floor() {
    const mat = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, SP.U, this.U), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uColA, uColB; uniform float uTravel, uPulse; varying vec3 vP;
        // 육각 격자
        float hexDist(vec2 p){ p = abs(p); return max(dot(p, normalize(vec2(1.0, 1.732))), p.x); }
        void main(){
          vec2 uv = vec2(vP.x, vP.y + uTravel) * 0.22;
          vec2 r = vec2(1.0, 1.732); vec2 h = r * 0.5;
          vec2 a = mod(uv, r) - h; vec2 b = mod(uv - h, r) - h;
          vec2 g = dot(a, a) < dot(b, b) ? a : b;
          float e = smoothstep(0.47, 0.5, hexDist(g));
          float dist = -vP.y;
          float fade = smoothstep(260.0, 30.0, abs(vP.y + 80.0)) * smoothstep(0.0, 18.0, abs(vP.x));
          vec3 col = mix(uColB, uColA, 0.5 + 0.5 * sin(vP.y * 0.02 + uTravel * 0.01)) * e * fade * (0.25 + uPulse * 0.35);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    // PlaneGeometry 의 y 를 앞뒤(z)로 눕혀서 씀
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(260, 400, 1, 1), mat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.set(0, -9, -150);
    this.group.add(this.floor);
  }

  update(dt, s) {
    this.U.uTravel.value = s.travel;
    this.U.uStretch.value = SP.util.damp(this.U.uStretch.value, s.stretch, 4, dt);
    const t = SP.U.uTime.value;
    this.beam.rotation.y += dt * 1.6;
    this.beam.rotation.z = 0.5 + Math.sin(t * 0.3) * 0.2;
    this.rings[0].rotation.z += dt * 0.05;
    this.rings[1].rotation.z -= dt * 0.08;
    const sc = 1 + SP.U.uPulse.value * 0.04;
    this.pulsar.scale.setScalar(sc);
    this.cel.update(dt, t);
    for (const m of this.shapes) {
      const u = m.userData;
      let z = ((u.z + s.travel * (0.9 + u.k)) % 260) - 250;
      m.position.set(u.x + Math.sin(t * 0.3 + u.k * 9) * 1.5, u.y + Math.cos(t * 0.4 + u.k * 7) * 1.2, z);
      m.rotation.x += u.rx * dt; m.rotation.y += u.ry * dt;
      m.scale.setScalar(u.s * (1 + SP.U.uPulse.value * 0.25));
      m.material.opacity = 0.65 * Math.min(1, (z + 250) / 60) * Math.min(1, (6 - z) / 10);
    }
  }
  // 하늘 한가운데 천체 바꾸기 (pulsar 면 원래 펄서)
  setSky(kind) {
    const k = kind && kind !== 'pulsar' ? kind : null;
    this.pulsar.visible = !k;
    this.cel.set(k);
  }
  setPalette() {
    this.shapes.forEach((m, i) => m.material.color.copy(i % 2 ? SP.U.uColA.value : SP.U.uColB.value));
  }
};
