// 하늘 한가운데 떠 있는 천체. 곡마다 달라요 (songs.js 의 sky):
//   planet 얼음 행성과 고리 · sun 이글거리는 태양과 홍염 · galaxy 도는 나선 은하 · blackhole 강착 원반과 빛의 고리
// (pulsar 는 space.js 에 원래 있던 펄서를 그대로 써요)
SP.Celestial = class {
  constructor(parent) {
    this.root = new THREE.Group();
    this.root.position.set(0, 26, -330);
    parent.add(this.root);
    this.kinds = {
      planet: this._planet(),
      sun: this._sun(),
      galaxy: this._galaxy(),
      blackhole: this._blackhole(),
    };
    for (const k in this.kinds) { this.kinds[k].visible = false; this.root.add(this.kinds[k]); }
    this.cur = null;
  }

  static vert() {
    return `varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec3 vON;
      void main(){ vN = normalize(normalMatrix * normal); vON = normal; vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }`;
  }
  static add(o) {
    return Object.assign({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }, o);
  }
  static uvVert() { return `varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`; }

  // ---------- 얼음 행성 (해왕성 너머 중계소) ----------
  _planet() {
    const g = new THREE.Group();
    const R = 19;
    const body = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 40), new THREE.ShaderMaterial({
      uniforms: SP.U,
      vertexShader: SP.Celestial.vert(),
      fragmentShader: `
        uniform vec3 uColA, uColB; uniform float uTime, uPulse;
        varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec3 vON;
        ${SP.GLSL.noise}
        void main(){
          vec3 n = normalize(vON);
          vec3 L = normalize(vec3(-0.75, 0.35, 0.55));
          float lit = smoothstep(-0.2, 0.7, dot(n, L));
          float lat = vP.y / ${R.toFixed(1)};
          // turbulent cloud bands
          float w = fbm(vP * 0.11 + vec3(uTime * 0.03, 0.0, uTime * 0.02));
          float band = 0.5 + 0.5 * sin(lat * 13.0 + w * 4.0);
          vec3 deep = vec3(0.03, 0.12, 0.36), mid = vec3(0.12, 0.45, 0.85), hi = vec3(0.65, 0.9, 1.0);
          vec3 col = mix(deep, mid, band);
          col = mix(col, hi, smoothstep(0.62, 0.9, w) * 0.6);
          // great dark storm
          float st = length(vec2(atan(vP.z, vP.x) - 0.9 - uTime * 0.02, lat * 3.0 + 0.6));
          col *= 1.0 - smoothstep(0.35, 0.1, st) * 0.6;
          col = mix(col, col * uColA * 1.6, 0.25);
          col *= 0.12 + lit * 1.1;
          // night side: faint digital grid of the relay network
          float lon = atan(vP.z, vP.x) / 6.2831;
          float grid = max(step(0.965, fract(lat * 9.0)), step(0.975, fract(lon * 36.0)));
          col += uColA * grid * (1.0 - lit) * (0.25 + uPulse * 0.35);
          // atmosphere rim
          float f = pow(1.0 - max(dot(vN, vV), 0.0), 3.0);
          col += mix(vec3(0.3, 0.7, 1.0), uColA, 0.4) * f * (0.4 + lit * 1.8);
          gl_FragColor = vec4(col, 1.0);
        }`,
    }));
    g.add(body);
    // 고리
    const ring = new THREE.Mesh(new THREE.RingGeometry(R * 1.35, R * 2.3, 160, 1), new THREE.ShaderMaterial(SP.Celestial.add({
      uniforms: SP.U,
      vertexShader: SP.Celestial.uvVert(),
      fragmentShader: `
        uniform vec3 uColA; uniform float uPulse; varying vec3 vP;
        ${SP.GLSL.noise}
        void main(){
          float r = (length(vP.xy) - ${(R * 1.35).toFixed(2)}) / ${(R * 0.95).toFixed(2)};
          float bands = vnoise(vec3(r * 38.0, 0.0, 0.0)) * 0.7 + vnoise(vec3(r * 120.0, 3.0, 0.0)) * 0.3;
          float gap = smoothstep(0.02, 0.05, abs(r - 0.62));
          float edge = smoothstep(0.0, 0.06, r) * smoothstep(1.0, 0.85, r);
          // planet shadow on the far side of the ring
          float sh = 1.0 - (1.0 - smoothstep(-4.0, 4.0, vP.x + vP.y * 0.3)) * step(0.0, -vP.y) * 0.8;
          vec3 col = mix(vec3(0.55, 0.75, 0.95), uColA, 0.35) * bands * gap * edge * sh * (0.55 + uPulse * 0.25);
          gl_FragColor = vec4(col, 1.0);
        }`,
    })));
    ring.rotation.x = -1.32;
    ring.rotation.y = 0.28;
    g.add(ring);
    // 작은 위성
    const moon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 16), new THREE.ShaderMaterial({
      uniforms: SP.U,
      vertexShader: SP.Celestial.vert(),
      fragmentShader: `uniform vec3 uColA; varying vec3 vN; varying vec3 vV; varying vec3 vON; varying vec3 vP;
        ${SP.GLSL.noise}
        void main(){ float lit = smoothstep(-0.1, 0.8, dot(normalize(vON), normalize(vec3(-0.75,0.35,0.55))));
          float c = 0.5 + 0.5 * fbm(vP * 1.3);
          float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.5);
          gl_FragColor = vec4(vec3(0.75, 0.8, 0.9) * c * (0.05 + lit) + uColA * f * 0.6, 1.0); }`,
    }));
    g.add(moon);
    g.userData.update = (dt, t) => {
      body.rotation.y += dt * 0.04;
      const a = t * 0.12;
      moon.position.set(Math.cos(a) * 46, Math.sin(a) * 9 + 4, Math.sin(a) * 30);
    };
    g.position.y = -2;
    g.scale.setScalar(1.45);
    return g;
  }

  // ---------- 태양 ----------
  _sun() {
    const g = new THREE.Group();
    const R = 21;
    const body = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 40), new THREE.ShaderMaterial({
      uniforms: SP.U,
      vertexShader: SP.Celestial.vert(),
      fragmentShader: `
        uniform float uTime, uPulse; varying vec3 vN; varying vec3 vV; varying vec3 vP;
        ${SP.GLSL.noise}
        void main(){
          float mu = max(dot(vN, vV), 0.0);
          // boiling granulation + slow large cells
          float gr = fbm(vP * 0.55 + vec3(0.0, uTime * 0.35, uTime * 0.2));
          float big = fbm(vP * 0.12 - vec3(uTime * 0.05));
          float n = gr * 0.65 + big * 0.55;
          // sunspots
          float spot = smoothstep(0.62, 0.72, vnoise(vP * 0.16 + vec3(5.0, uTime * 0.01, 0.0)));
          vec3 hot = vec3(1.0, 0.92, 0.55), warm = vec3(1.0, 0.5, 0.08), deep = vec3(0.6, 0.12, 0.02);
          vec3 col = mix(deep, warm, smoothstep(0.25, 0.6, n));
          col = mix(col, hot, smoothstep(0.55, 0.85, n));
          col *= 1.0 - spot * 0.75;
          // limb darkening, glowing edge
          col *= 0.45 + 0.75 * pow(mu, 0.45);
          col += vec3(1.0, 0.45, 0.1) * pow(1.0 - mu, 3.0) * 1.2;
          col *= 0.62 + uPulse * 0.2;
          gl_FragColor = vec4(col, 1.0);
        }`,
    }));
    g.add(body);
    // 코로나 (바깥으로 뻗는 빛줄기)
    const corona = new THREE.Mesh(new THREE.PlaneGeometry(190, 190), new THREE.ShaderMaterial(SP.Celestial.add({
      uniforms: SP.U,
      vertexShader: SP.Celestial.uvVert(),
      fragmentShader: `
        uniform float uTime, uPulse; varying vec2 vUv;
        ${SP.GLSL.noise}
        void main(){
          vec2 c = (vUv - 0.5) * 2.0; float d = length(c);
          float r0 = ${(R / 95).toFixed(4)};
          float x = max(d - r0, 0.0);
          vec2 dir = c / max(d, 1e-4);
          float rays = vnoise(vec3(dir * 5.0, x * 3.0 - uTime * 0.25)) * 0.7 + vnoise(vec3(dir * 14.0, uTime * 0.1)) * 0.5;
          float a = exp(-x * 7.0) * (0.55 + rays * 0.9) + exp(-x * 22.0) * 0.8;
          a *= smoothstep(r0 * 0.9, r0 * 1.02, d) * (0.85 + uPulse * 0.4);
          vec3 col = mix(vec3(1.0, 0.35, 0.05), vec3(1.0, 0.8, 0.4), exp(-x * 10.0));
          gl_FragColor = vec4(col * a * 0.55, 1.0);
        }`,
    })));
    corona.position.z = -3;
    g.add(corona);
    // 홍염 (가장자리에서 솟는 불꽃 고리)
    const promMat = new THREE.ShaderMaterial(SP.Celestial.add({
      uniforms: SP.U,
      vertexShader: SP.Celestial.uvVert(),
      fragmentShader: `uniform float uTime, uPulse; varying vec2 vUv;
        ${SP.GLSL.noise}
        void main(){ float n = vnoise(vec3(vUv.x * 30.0, vUv.y * 4.0, uTime * 0.8));
          float a = (0.35 + n * 0.9) * sin(vUv.x * 3.14159);
          gl_FragColor = vec4(vec3(1.0, 0.3, 0.06) * a * (0.55 + uPulse * 0.3), 1.0); }`,
    }));
    this.proms = [];
    [[0.5, 6, 1.0], [2.3, 4.5, 0.8], [3.9, 7.5, 1.1], [5.3, 3.8, 0.7]].forEach(([ang, size, k]) => {
      const p = new THREE.Mesh(new THREE.TorusGeometry(size, size * 0.16, 8, 48, Math.PI), promMat);
      const pivot = new THREE.Group();
      pivot.rotation.z = ang;
      p.position.y = R - size * 0.25;
      pivot.add(p);
      pivot.userData = { k, ang };
      g.add(pivot);
      this.proms.push(pivot);
    });
    g.userData.update = (dt, t) => {
      body.rotation.y += dt * 0.03;
      this.proms.forEach((pv, i) => {
        const s = 0.75 + 0.35 * Math.sin(t * 0.5 * pv.userData.k + i * 2.0) + SP.U.uPulse.value * 0.12;
        pv.children[0].scale.setScalar(s);
        pv.rotation.z = pv.userData.ang + Math.sin(t * 0.07 + i) * 0.05;
      });
    };
    g.scale.setScalar(1.3);
    return g;
  }

  // ---------- 나선 은하 ----------
  _galaxy() {
    const g = new THREE.Group();
    const N = 16000, ARMS = 3, RMAX = 70;
    const pos = new Float32Array(N * 3), aR = new Float32Array(N), aRnd = new Float32Array(N);
    const rnd = SP.util.rng('galaxy');
    const gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += rnd(); return (s - 2) / 2; };
    for (let i = 0; i < N; i++) {
      const r = Math.pow(rnd(), 0.55) * RMAX;
      const arm = i % ARMS;
      const spread = 1.0 / (r * 0.05 + 0.45);
      const th = r * 0.085 + arm * Math.PI * 2 / ARMS + gauss() * spread;
      const thick = 2.6 * Math.exp(-r / 25) + 0.5;
      pos[i * 3] = Math.cos(th) * r + gauss() * 1.2;
      pos[i * 3 + 1] = gauss() * thick;
      pos[i * 3 + 2] = Math.sin(th) * r + gauss() * 1.2;
      aR[i] = r / RMAX; aRnd[i] = rnd();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aR', new THREE.BufferAttribute(aR, 1));
    geo.setAttribute('aRnd', new THREE.BufferAttribute(aRnd, 1));
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({
      uniforms: SP.U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform vec3 uColA, uColB; uniform float uPulse, uTime; attribute float aR, aRnd; varying vec3 vC;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float tw = 0.75 + 0.25 * sin(uTime * (1.0 + aRnd * 3.0) + aRnd * 40.0);
          gl_PointSize = min(6.0, (1.2 + aRnd * aRnd * 3.5) * 300.0 / -mv.z) * (1.0 + uPulse * 0.15);
          vec3 core = vec3(1.0, 0.85, 0.6);
          vec3 arm = mix(uColA, uColB, aRnd);
          arm = mix(arm, vec3(0.6, 0.75, 1.0), step(0.85, aRnd) * 0.7);
          vC = mix(core, arm, smoothstep(0.05, 0.4, aR)) * tw * (1.2 - aR * 0.6);
        }`,
      fragmentShader: `varying vec3 vC; void main(){ vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(c)); gl_FragColor = vec4(vC * a * 0.26, 1.0); }`,
    }));
    const disk = new THREE.Group();
    disk.add(pts);
    // 은하 중심 빛
    const core = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShaderMaterial(SP.Celestial.add({
      uniforms: SP.U,
      vertexShader: SP.Celestial.uvVert(),
      fragmentShader: `uniform vec3 uColB; uniform float uPulse; varying vec2 vUv; void main(){ float d = length(vUv - 0.5) * 2.0;
        float a = exp(-d * 9.0) * 0.9 + exp(-d * 3.0) * 0.18;
        gl_FragColor = vec4(mix(uColB, vec3(1.0, 0.88, 0.65), exp(-d * 6.0)) * a * (0.9 + uPulse * 0.3), 1.0); }`,
    })));
    core.rotation.x = -Math.PI / 2;
    disk.add(core);
    disk.rotation.x = 0.95;
    disk.rotation.z = 0.35;
    g.add(disk);
    // 정면에서도 보이는 중심 빛무리
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), core.material);
    g.add(halo);
    g.userData.update = (dt) => { pts.rotation.y += dt * 0.035; };
    return g;
  }

  // ---------- 블랙홀 ----------
  _blackhole() {
    const g = new THREE.Group();
    const R = 11;
    const hole = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    hole.renderOrder = -1;
    g.add(hole);
    const diskFrag = (lensed) => `
      uniform vec3 uColA, uColB; uniform float uTime, uPulse; varying vec3 vP;
      ${SP.GLSL.noise}
      void main(){
        float r = length(vP.xy);
        float x = (r - ${(R * 1.25).toFixed(2)}) / ${(R * 3.0).toFixed(2)};
        if (x < 0.0 || x > 1.0) discard;
        // inner parts orbit faster
        float w = uTime * 0.9 / (0.25 + x * 2.0);
        float cs = cos(w), sn = sin(w);
        vec2 q = mat2(cs, -sn, sn, cs) * vP.xy;
        float n = fbm(vec3(q * 0.16, x * 3.0));
        float streak = 0.6 + 0.4 * sin(r * 2.2 + n * 6.0);
        float temp = pow(1.0 - x, 2.2);
        vec3 col = mix(uColA * 0.8 + vec3(0.25, 0.02, 0.0), vec3(1.0, 0.92, 0.75), temp);
        col = mix(col, uColB, smoothstep(0.55, 1.0, x) * 0.5);
        float a = (0.25 + n * 1.1) * streak * smoothstep(0.0, 0.04, x) * smoothstep(1.0, 0.55, x);
        ${lensed ? 'a *= smoothstep(0.0, 6.0, vP.y) * 0.75;' : '// doppler beaming: approaching side is brighter\n        a *= 0.55 + 0.9 * smoothstep(-1.0, 1.0, vP.x / max(r, 1.0));'}
        gl_FragColor = vec4(col * a * (1.4 + temp * 1.6) * (0.9 + uPulse * 0.35), 1.0);
      }`;
    // 강착 원반 (거의 옆에서 본 모습)
    const disk = new THREE.Mesh(new THREE.RingGeometry(R * 1.25, R * 4.25, 200, 6), new THREE.ShaderMaterial(SP.Celestial.add({
      uniforms: SP.U, vertexShader: SP.Celestial.uvVert(), fragmentShader: diskFrag(false),
    })));
    disk.rotation.x = -1.42;
    g.add(disk);
    // 중력에 휘어 블랙홀 위로 넘어 보이는 원반 뒷면
    const lens = new THREE.Mesh(new THREE.RingGeometry(R * 1.25, R * 4.25, 200, 6), new THREE.ShaderMaterial(SP.Celestial.add({
      uniforms: SP.U, vertexShader: SP.Celestial.uvVert(), fragmentShader: diskFrag(true),
    })));
    lens.scale.set(0.62, 0.62, 1);
    lens.position.z = -1;
    g.add(lens);
    // 빛의 고리 (photon ring)
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(R * 4, R * 4), new THREE.ShaderMaterial(SP.Celestial.add({
      uniforms: SP.U, vertexShader: SP.Celestial.uvVert(),
      fragmentShader: `uniform vec3 uColA; uniform float uPulse, uTime; varying vec2 vUv;
        void main(){ float d = length(vUv - 0.5) * 4.0;
          float a = exp(-pow((d - 1.03) * 28.0, 2.0)) * 1.5 + exp(-max(d - 1.0, 0.0) * 5.0) * step(1.0, d) * 0.25;
          a *= 0.85 + 0.15 * sin(uTime * 3.0) + uPulse * 0.4;
          gl_FragColor = vec4(mix(vec3(1.0, 0.85, 0.7), uColA, 0.3) * a, 1.0); }`,
    })));
    ring.position.z = 0.5;
    g.add(ring);
    g.userData.update = () => {};
    g.scale.setScalar(2.0);
    return g;
  }

  set(kind) {
    if (kind === this.cur) return;
    this.cur = kind;
    for (const k in this.kinds) this.kinds[k].visible = k === kind;
  }
  update(dt, t) {
    const k = this.kinds[this.cur];
    if (k) {
      k.userData.update(dt, t);
      const sc = 1 + SP.U.uPulse.value * 0.02;
      this.root.scale.setScalar(sc);
    }
  }
};
