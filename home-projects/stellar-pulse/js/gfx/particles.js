// 타격 효과: 불꽃 입자, 퍼지는 고리, 판정 빛
SP.Particles = class {
  constructor(scene) {
    const N = 1600;
    this.N = N;
    this.pos = new Float32Array(N * 3);
    this.vel = new Float32Array(N * 3);
    this.col = new Float32Array(N * 3);
    this.life = new Float32Array(N);
    this.max = new Float32Array(N);
    this.size = new Float32Array(N);
    this.head = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('aLife', new THREE.BufferAttribute(this.life, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.geo = g;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec3 aCol; attribute float aLife; attribute float aSize; varying vec3 vC; varying float vL;
        void main(){ vC = aCol; vL = aLife; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = min(64.0, aSize * aLife * 260.0 / max(0.5, -mv.z)); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `
        varying vec3 vC; varying float vL;
        void main(){ if (vL <= 0.0) discard; vec2 c = gl_PointCoord - 0.5; float d = length(c); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vC * a * a * 1.3 * vL, 1.0); }`,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);

    // 고리
    this.rings = [];
    const rg = new THREE.RingGeometry(0.85, 1, 6);
    rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.visible = false;
      m.userData.life = 0;
      scene.add(m);
      this.rings.push(m);
    }
    this.ringHead = 0;

    // 수직 빛 기둥
    this.beams = [];
    const bg = new THREE.PlaneGeometry(1, 1);
    bg.translate(0, 0.5, 0);
    const bm = () => new THREE.ShaderMaterial({
      uniforms: { uCol: { value: new THREE.Color() }, uA: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uCol; uniform float uA; varying vec2 vUv; void main(){ float a = (1.0 - vUv.y) * smoothstep(0.5, 0.1, abs(vUv.x - 0.5)) * uA; gl_FragColor = vec4(uCol * a * 0.35, 1.0); }`,
    });
    for (let l = 0; l < 5; l++) {
      const m = new THREE.Mesh(bg, bm());
      m.visible = false;
      scene.add(m);
      this.beams.push(m);
    }
  }

  burst(x, y, z, color, n, power) {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const i = this.head; this.head = (this.head + 1) % this.N;
      this.pos.set([x + (Math.random() - 0.5) * 0.6, y, z + (Math.random() - 0.5) * 0.3], i * 3);
      const a = Math.random() * Math.PI * 2;
      const sp = (1.5 + Math.random() * 5) * power;
      this.vel.set([Math.cos(a) * sp * 0.6, 2 + Math.random() * 6 * power, Math.sin(a) * sp * 0.4 - 1], i * 3);
      const w = Math.random() < 0.3 ? 1 : 0;
      this.col.set([c.r + w * 0.5, c.g + w * 0.5, c.b + w * 0.5], i * 3);
      this.max[i] = this.life[i] = 0.35 + Math.random() * 0.45;
      this.size[i] = 0.08 + Math.random() * 0.16;
    }
  }
  ring(x, z, color, scale) {
    const m = this.rings[this.ringHead]; this.ringHead = (this.ringHead + 1) % this.rings.length;
    m.position.set(x, 0.05, z);
    m.material.color.set(color);
    m.userData.life = 1;
    m.userData.scale = scale || 1;
    m.visible = true;
  }
  beam(lane, x, color, width) {
    const m = this.beams[lane < 0 ? 4 : lane];
    m.position.set(x, 0, 0);
    m.scale.set(width, 2.6, 1);
    m.material.uniforms.uCol.value.set(color);
    m.material.uniforms.uA.value = 1;
    m.visible = true;
  }
  update(dt, camera) {
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt / this.max[i] * this.max[i] * 2.2;
      const j = i * 3;
      this.vel[j + 1] -= 14 * dt;
      this.pos[j] += this.vel[j] * dt;
      this.pos[j + 1] += this.vel[j + 1] * dt;
      this.pos[j + 2] += this.vel[j + 2] * dt;
      if (this.life[i] < 0) this.life[i] = 0;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aLife.needsUpdate = true;
    this.geo.attributes.aCol.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    for (const m of this.rings) {
      if (!m.visible) continue;
      m.userData.life -= dt * 2.6;
      if (m.userData.life <= 0) { m.visible = false; continue; }
      const k = (1 - m.userData.life);
      m.scale.setScalar((0.35 + k * 0.75) * m.userData.scale);
      m.material.opacity = m.userData.life * 0.55;
    }
    for (const m of this.beams) {
      if (!m.visible) continue;
      const u = m.material.uniforms.uA;
      u.value -= dt * 5;
      if (u.value <= 0) { m.visible = false; continue; }
      // 기둥이 항상 카메라를 향하도록 (y 축만)
      m.rotation.y = Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z);
    }
  }
};
