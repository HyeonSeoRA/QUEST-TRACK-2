// 노트 그리기: 같은 모양을 한 번에 많이 그리는 InstancedMesh 를 써서 빠르게
SP.NoteRenderer = class {
  constructor(scene) {
    const C = SP.config;
    this.group = new THREE.Group();
    scene.add(this.group);
    const W = C.LANE_W;
    const boxVert = `
      ${SP.GLSL.bend}
      ${SP.GLSL.wave}
      attribute float aFx;
      varying vec3 vCol; varying vec3 vLoc; varying float vDist; varying float vFx;
      void main(){
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vDist = -w.z; vCol = instanceColor; vLoc = position; vFx = aFx;
        gl_Position = projectionMatrix * viewMatrix * vec4(bend(wave(w.xyz)), 1.0);
      }`;
    const boxFrag = `
      ${SP.GLSL.fade}
      uniform vec3 uSize;
      varying vec3 vCol; varying vec3 vLoc; varying float vDist; varying float vFx;
      void main(){
        vec3 e = abs(vLoc) / (uSize * 0.5);
        float rim = max(e.x, e.z);
        float edge = smoothstep(0.7, 0.97, rim);
        vec3 c = vCol * (0.55 + edge * 2.6 + smoothstep(0.8, 1.0, e.y) * 0.4) + vec3(1.0) * pow(edge, 3.0) * 0.9;
        c += vCol * smoothstep(0.16, 0.0, e.z) * step(e.x, 0.78) * 1.4;
        float a = noteFade(vDist);
        if (a < 0.01) discard;
        gl_FragColor = vec4(c * vFx, a * (vFx < 0.6 ? 0.55 : 1.0));
      }`;
    const mk = (geo, size, cap, frag, vert) => {
      const mat = SP.bendMaterial({ uniforms: { uSize: { value: size } }, vertex: vert || boxVert, fragment: frag || boxFrag, depthWrite: true });
      const mesh = new THREE.InstancedMesh(geo, mat, cap);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      const fx = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1);
      geo.setAttribute('aFx', fx);
      mesh.userData.fx = fx;
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      return mesh;
    };
    const tapSize = new THREE.Vector3(W * 0.88, 0.26, 0.56);
    this.taps = mk(new THREE.BoxGeometry(tapSize.x, tapSize.y, tapSize.z), tapSize, 700);
    const novaSize = new THREE.Vector3(W * 4.15, 0.16, 0.4);
    this.novas = mk(new THREE.BoxGeometry(novaSize.x, novaSize.y, novaSize.z), novaSize, 64);

    // 롱노트 몸통: 넓고 밝게, 양쪽 테두리가 빛나고 에너지 줄무늬가 흘러요
    const HW = W * 0.72;
    const holdGeo = new THREE.BoxGeometry(HW, 0.1, 1, 1, 1, 40);
    holdGeo.translate(0, 0, -0.5);
    this.holds = mk(holdGeo, new THREE.Vector3(1, 1, 1), 160, `
      ${SP.GLSL.fade}
      uniform float uTime;
      varying vec3 vCol; varying vec3 vLoc; varying float vDist; varying float vFx;
      void main(){
        float a = noteFade(vDist);
        if (a < 0.01) discard;
        float ex = abs(vLoc.x) / ${(W * 0.36).toFixed(4)};
        float on = step(1.5, vFx);
        float br = vFx > 1.5 ? 1.0 : vFx;
        float rail = smoothstep(0.7, 0.95, ex);   // edge rails
        float core = smoothstep(0.25, 0.0, ex);   // center line
        float stripe = smoothstep(0.55, 1.0, 0.5 + 0.5 * sin(vDist * 1.6 - uTime * (on > 0.5 ? 18.0 : 6.0)));
        // calm inside, bright rails; while held the stripes run fast and the rails glow white
        vec3 c = vCol * (0.6 + rail * 1.5 + core * 0.3 + stripe * (0.3 + on * 0.25));
        c += vec3(1.0) * rail * (0.15 + on * 0.35);
        gl_FragColor = vec4(c * br, a * 0.92 * (br < 0.6 ? 0.6 : 1.0));
      }`);

    this.mines = mk(new THREE.OctahedronGeometry(0.36, 0), new THREE.Vector3(1, 1, 1), 160, `
      ${SP.GLSL.fade}
      uniform float uTime;
      varying vec3 vCol; varying vec3 vLoc; varying float vDist; varying float vFx;
      void main(){
        float a = noteFade(vDist);
        if (a < 0.01) discard;
        float r = length(vLoc) / 0.36;
        float p = 0.5 + 0.5 * sin(uTime * 18.0 + vDist);
        vec3 c = vCol * (0.6 + r * 2.0 + p * 0.8);
        gl_FragColor = vec4(c, a);
      }`);

    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._v = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._c = new THREE.Color();
    this.laneCol = C.LANE_COLORS.map((c) => new THREE.Color(c));
    this.novaCol = new THREE.Color(C.NOVA_COLOR);
    this.mineCol = new THREE.Color(C.MINE_COLOR);
    this.grey = new THREE.Color('#3a4560');
    this.start = 0;
  }

  reset() { this.start = 0; this.taps.count = this.novas.count = this.holds.count = this.mines.count = 0; }

  _put(mesh, i, x, y, z, sx, sy, sz, col, fx, rot) {
    const m = this._m;
    if (rot) { this._e.set(rot, rot * 0.7, 0); this._q.setFromEuler(this._e); } else this._q.identity();
    m.compose(this._v.set(x, y, z), this._q, this._s.set(sx, sy, sz));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, col);
    mesh.userData.fx.array[i] = fx;
  }

  // notes: 판정 정보가 붙은 노트 목록, t: 지금 곡 시간, curPos: 지금 스크롤 위치, k: 거리 배율
  update(notes, t, curPos, k, time) {
    const C = SP.config;
    const W = C.LANE_W;
    const VIEW = C.VIEW_DIST;
    let nt = 0, nn = 0, nh = 0, nm = 0;
    while (this.start < notes.length) {
      const n = notes[this.start];
      const endT = n.type === 'hold' ? n.end : n.t;
      if (endT < t - 2.0) this.start++; else break;
    }
    for (let i = this.start; i < notes.length; i++) {
      const n = notes[i];
      const z0 = -(n.pos - curPos) * k;
      if (-z0 > VIEW) break;
      const x = (n.lane - 1.5) * W;
      if (n.type === 'tap') {
        if (n.done && n.judged !== 'miss') continue;
        if (z0 > 14) continue;
        const missed = n.judged === 'miss';
        this._put(this.taps, nt++, x, 0.12, z0, 1, 1, 1, missed ? this.grey : this.laneCol[n.lane], missed ? 0.45 : 1.15);
      } else if (n.type === 'nova') {
        if (n.done && n.judged !== 'miss') continue;
        if (z0 > 14) continue;
        const missed = n.judged === 'miss';
        this._put(this.novas, nn++, 0, 0.1, z0, 1, 1, 1, missed ? this.grey : this.novaCol, missed ? 0.45 : 1.3);
      } else if (n.type === 'mine') {
        if (n.exploded || z0 > 14) continue;
        this._put(this.mines, nm++, x, 0.35, z0, 1, 1, 1, this.mineCol, 1, time * 3 + n.id);
      } else if (n.type === 'hold') {
        const z1 = -(n.endPos - curPos) * k;
        if (n.finished || z1 > 14) continue;
        const holding = n.holding;
        const dead = n.dropped || (n.judged === 'miss');
        let head = holding ? Math.min(0, z0) : z0;
        if (holding) head = 0;
        const len = Math.max(0.01, head - z1);
        const col = dead ? this.grey : this.laneCol[n.lane];
        if (nh < 160) this._put(this.holds, nh++, x, 0.07, head, 1, 1, len, col, holding ? 2 : dead ? 0.45 : 1);
        // 머리 (누르는 중이면 판정선에 붙어 있음)
        if (!holding && !(n.done && !dead)) this._put(this.taps, nt++, x, 0.12, head, 1, 1, 1, col, dead ? 0.45 : 1.15);
        else if (holding) this._put(this.taps, nt++, x, 0.12, 0, 1.05, 1.2, 1, col, 1.6);
        // 꼬리
        this._put(this.taps, nt++, x, 0.11, z1, 0.95, 0.8, 0.7, col, dead ? 0.4 : 1.15);
      }
      if (nt > 690 || nm > 155 || nn > 60) break;
    }
    for (const [mesh, c] of [[this.taps, nt], [this.novas, nn], [this.holds, nh], [this.mines, nm]]) {
      mesh.count = c;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.userData.fx.needsUpdate = true;
    }
  }
};
