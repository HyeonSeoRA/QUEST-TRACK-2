// 빛의 트랙: 4줄 도로, 판정선 수신기, 양옆 스펙트럼 막대, 지나가는 관문 고리
SP.Track = class {
  constructor(scene) {
    const C = SP.config;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.W = C.LANE_W;
    this.half = C.LANE_W * 2;
    this.press = [0, 0, 0, 0];
    this.hit = [0, 0, 0, 0];
    this.U = {
      uPress: { value: [0, 0, 0, 0] },
      uHit: { value: [0, 0, 0, 0] },
      uLaneW: { value: C.LANE_W },
      uL0: { value: new THREE.Color(C.LANE_COLORS[0]) },
      uL1: { value: new THREE.Color(C.LANE_COLORS[1]) },
      uNovaFlash: { value: 0 },
      uDanger: { value: 0 },
    };
    this._surface();
    this._receptors();
    this._spectrum();
    this._gates();
  }

  _surface() {
    const L = 140;
    const geo = new THREE.PlaneGeometry(this.half * 2 + 0.5, L, 1, 220);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -L / 2 + 6);
    const mat = SP.bendMaterial({
      uniforms: this.U,
      vertex: `
        ${SP.GLSL.bend}
        varying vec3 vL;
        void main(){ vL = position; vec3 p = bend((modelMatrix * vec4(position,1.0)).xyz); gl_Position = projectionMatrix * viewMatrix * vec4(p,1.0); }`,
      fragment: `
        uniform float uScroll, uTime, uPulse, uLaneW, uNovaFlash, uDanger, uView;
        uniform float uPress[4]; uniform float uHit[4];
        uniform vec3 uL0, uL1, uColA, uColB;
        varying vec3 vL;
        void main(){
          float x = vL.x, z = vL.z, d = -z;
          float hw = uLaneW * 2.0;
          float ax = abs(x);
          if (ax > hw + 0.25) discard;
          vec3 col = vec3(0.012, 0.016, 0.045);
          float alpha = 0.86;
          // 바닥의 점 격자 (디지털 느낌)
          vec2 g = vec2(x * 3.0, (z - uScroll) * 1.5);
          vec2 gf = abs(fract(g) - 0.5);
          col += uColB * 0.05 * step(max(gf.x, gf.y), 0.08);
          // 가로 박자선 (흘러감)
          float zl = fract((d + uScroll) / 6.0);
          col += mix(uColA, uColB, 0.5) * 0.11 * smoothstep(0.03, 0.0, abs(zl - 0.5) - 0.47);
          // 줄 구분선
          float sep = min(abs(x - uLaneW), min(abs(x), abs(x + uLaneW)));
          col += uColB * 0.55 * smoothstep(0.045, 0.0, sep);
          // 양쪽 가장자리 레일
          float edge = smoothstep(0.12, 0.0, abs(ax - hw));
          col += mix(uColA, uColB, 0.3 + 0.3 * sin(d * 0.08 - uTime * 2.0)) * edge * (1.0 + uPulse * 0.8);
          col += vec3(1.0, 0.1, 0.25) * edge * uDanger * (0.6 + 0.4 * sin(uTime * 14.0));
          // 누르고 있는 줄은 빛 기둥
          int lane = int(clamp(floor((x + hw) / uLaneW), 0.0, 3.0));
          float pr = 0.0; float ht = 0.0;
          for (int i = 0; i < 4; i++) { if (i == lane) { pr = uPress[i]; ht = uHit[i]; } }
          vec3 lc = (lane == 0 || lane == 3) ? uL0 : uL1;
          float inLane = smoothstep(0.0, 0.25, uLaneW * 0.5 - abs(mod(x + hw, uLaneW) - uLaneW * 0.5) + 0.05);
          col += lc * pr * 0.3 * exp(-d * 0.12) * inLane;
          col += lc * ht * 0.55 * exp(-d * 0.3) * inLane;
          col += uColA * uNovaFlash * 0.35 * exp(-d * 0.2);
          // 판정선
          float jl = smoothstep(0.16, 0.0, abs(z));
          col += vec3(0.75, 0.95, 1.0) * jl * 1.3;
          // 판정선 뒤쪽은 어둡게
          if (z > 0.0) { col *= 0.45; alpha *= 1.0 - smoothstep(0.0, 6.0, z); }
          alpha *= 1.0 - smoothstep(uView * 0.8, uView * 1.05, d);
          col *= 1.0 - smoothstep(uView * 0.6, uView * 1.05, d) * 0.7;
          gl_FragColor = vec4(col, alpha);
        }`,
    });
    this.surface = new THREE.Mesh(geo, mat);
    this.surface.frustumCulled = false;
    this.surface.renderOrder = -1;
    this.group.add(this.surface);
  }

  _receptors() {
    const C = SP.config;
    this.receptors = [];
    const ringGeo = new THREE.RingGeometry(0.42, 0.52, 6);
    ringGeo.rotateX(-Math.PI / 2);
    const fillGeo = new THREE.CircleGeometry(0.4, 6);
    fillGeo.rotateX(-Math.PI / 2);
    for (let l = 0; l < 4; l++) {
      const col = new THREE.Color(C.LANE_COLORS[l]);
      const g = new THREE.Group();
      g.position.set((l - 1.5) * this.W, 0.02, 0);
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      const fill = new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }));
      g.add(ring, fill);
      g.userData = { ring, fill, col };
      this.receptors.push(g);
      this.group.add(g);
    }
  }

  _spectrum() {
    const N = 28;
    this.specN = N;
    const geo = new THREE.BoxGeometry(0.32, 1, 1.3);
    geo.translate(0, 0.5, 0);
    const mat = SP.bendMaterial({
      additive: true,
      vertex: `
        ${SP.GLSL.bend}
        varying float vH; varying float vD; varying vec3 vC;
        void main(){
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vH = position.y; vD = -w.z; vC = instanceColor;
          gl_Position = projectionMatrix * viewMatrix * vec4(bend(w.xyz), 1.0);
        }`,
      fragment: `
        uniform float uView; varying float vH; varying float vD; varying vec3 vC;
        void main(){
          float a = (0.25 + 0.75 * vH) * smoothstep(2.0, 12.0, vD) * (1.0 - smoothstep(uView * 0.4, uView * 0.75, vD));
          float stripe = step(0.35, fract(vH * 6.0));
          gl_FragColor = vec4(vC * a * (0.2 + 0.25 * stripe), 1.0);
        }`,
    });
    this.spec = new THREE.InstancedMesh(geo, mat, N * 2);
    this.spec.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 2 * 3), 3);
    this.spec.frustumCulled = false;
    this.specLevels = new Float32Array(N);
    this.group.add(this.spec);
    this._m = new THREE.Matrix4();
  }

  _gates() {
    const N = 7;
    this.gateN = N;
    this.gateGap = 22;
    const geo = new THREE.TorusGeometry(4.6, 0.05, 4, 6);
    geo.rotateZ(Math.PI / 6);
    const mat = SP.bendMaterial({
      additive: true,
      vertex: `
        ${SP.GLSL.bend}
        varying float vD; varying vec3 vC;
        void main(){
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vD = -w.z; vC = instanceColor;
          gl_Position = projectionMatrix * viewMatrix * vec4(bend(w.xyz), 1.0);
        }`,
      fragment: `
        uniform float uView, uPulse; varying float vD; varying vec3 vC;
        void main(){ float a = smoothstep(32.0, 55.0, vD) * (1.0 - smoothstep(uView * 0.7, uView * 0.95, vD)); gl_FragColor = vec4(vC * a * (0.3 + uPulse * 0.45), 1.0); }`,
    });
    this.gates = new THREE.InstancedMesh(geo, mat, N);
    this.gates.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    this.gates.frustumCulled = false;
    this.group.add(this.gates);
  }

  // 스킨: 줄 색 바꾸기
  setLaneColors(cols) {
    this.U.uL0.value.set(cols[0]);
    this.U.uL1.value.set(cols[1]);
    this.receptors.forEach((g, l) => {
      const c = new THREE.Color(cols[l]);
      g.userData.col = c;
      g.userData.ring.material.color.copy(c).multiplyScalar(1.6);
      g.userData.fill.material.color.copy(c);
    });
  }
  setPalette(a, b) {
    const ca = new THREE.Color(a), cb = new THREE.Color(b), c = new THREE.Color();
    for (let i = 0; i < this.specN * 2; i++) {
      c.copy(ca).lerp(cb, (i % this.specN) / this.specN).multiplyScalar(1.2);
      this.spec.setColorAt(i, c);
    }
    this.spec.instanceColor.needsUpdate = true;
    for (let i = 0; i < this.gateN; i++) { this.gates.setColorAt(i, i % 2 ? ca : cb); }
    this.gates.instanceColor.needsUpdate = true;
  }

  update(dt, s) {
    const m = this._m;
    // 수신기
    for (let l = 0; l < 4; l++) {
      const r = this.receptors[l];
      const held = s.held[l];
      this.press[l] = SP.util.damp(this.press[l], held ? 1 : 0, held ? 40 : 12, dt);
      this.hit[l] = Math.max(0, this.hit[l] - dt * 4.5);
      this.U.uPress.value[l] = this.press[l];
      this.U.uHit.value[l] = this.hit[l];
      const k = 1 - this.press[l] * 0.18 + this.hit[l] * 0.25;
      r.scale.setScalar(k);
      r.userData.fill.material.opacity = 0.08 + this.press[l] * 0.4 + this.hit[l] * 0.5;
      r.rotation.y = s.time * 0.6 * (l % 2 ? -1 : 1);
    }
    this.U.uNovaFlash.value = Math.max(0, this.U.uNovaFlash.value - dt * 3);
    this.U.uDanger.value = SP.util.damp(this.U.uDanger.value, s.danger, 5, dt);
    // 스펙트럼
    const sp = s.spectrum;
    for (let i = 0; i < this.specN; i++) {
      let v = 0;
      if (sp) {
        const bin = Math.floor(2 + Math.pow(i / this.specN, 1.6) * 70);
        v = sp[bin] / 255;
      } else v = 0.15 + 0.1 * Math.sin(s.time * 2 + i * 0.5);
      this.specLevels[i] = Math.max(v, this.specLevels[i] - dt * 2.2);
      const h = 0.1 + Math.pow(this.specLevels[i], 1.8) * 2.6;
      const z = -3 - i * 2.2;
      for (const side of [0, 1]) {
        const x = (side ? 1 : -1) * (this.half + 1.5);
        m.makeScale(1, h, 1); m.setPosition(x, -0.3, z);
        this.spec.setMatrixAt(side * this.specN + i, m);
      }
    }
    this.spec.instanceMatrix.needsUpdate = true;
    // 관문 고리
    const span = this.gateN * this.gateGap;
    for (let i = 0; i < this.gateN; i++) {
      let z = -(((i * this.gateGap - s.scroll) % span + span) % span) + 6;
      const sc = 1 + SP.U.uPulse.value * 0.05;
      m.makeRotationZ(s.time * 0.2 + i);
      m.scale(new THREE.Vector3(sc, sc * 0.72, sc));
      m.setPosition(0, 1.6, z);
      this.gates.setMatrixAt(i, m);
    }
    this.gates.instanceMatrix.needsUpdate = true;
  }
  flashLane(l) { if (l >= 0) this.hit[l] = 1; else this.U.uNovaFlash.value = 1; }
};
