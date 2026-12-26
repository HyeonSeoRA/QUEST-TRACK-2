'use strict';
// 효과: 파편, 빛 알갱이, 퍼지는 고리, 번개, 연기, 번쩍이는 빛, 떠오르는 글자
TD.FX = class {
  constructor(scene, camera, layer) {
    this.scene = scene; this.camera = camera; this.layer = layer;
    this.root = new THREE.Group(); scene.add(this.root);
    // 파편 (상자 조각)
    this.DN = 600;
    this.debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.7, flatShading: true }), this.DN);
    this.debris.castShadow = true; this.debris.frustumCulled = false;
    this.dp = []; this.dIdx = 0;
    const o = new THREE.Object3D(); o.scale.setScalar(0); o.updateMatrix();
    for (let i = 0; i < this.DN; i++) { this.debris.setMatrixAt(i, o.matrix); this.debris.setColorAt(i, new THREE.Color(1, 1, 1)); this.dp.push({ life: 0 }); }
    this.root.add(this.debris);
    this.tmpO = new THREE.Object3D(); this.tmpC = new THREE.Color();
    // 빛 알갱이 (더하기 섞기)
    this.sprites = []; this.sIdx = 0;
    const tex = TD.dotTexture();
    for (let i = 0; i < 260; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.visible = false; s.userData = { life: 0 }; this.root.add(s); this.sprites.push(s);
    }
    // 연기
    this.smoke = []; this.kIdx = 0;
    for (let i = 0; i < 200; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: '#9a948c' }));
      s.visible = false; s.userData = { life: 0 }; this.root.add(s); this.smoke.push(s);
    }
    // 고리
    this.rings = [];
    const rg = new THREE.RingGeometry(0.85, 1, 48); rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.visible = false; m.userData = { life: 0 }; this.root.add(m); this.rings.push(m);
    }
    // 번개
    this.bolts = [];
    for (let i = 0; i < 24; i++) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(64 * 3), 3));
      const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#e8d8ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      l.visible = false; l.frustumCulled = false; l.userData = { life: 0 }; this.root.add(l); this.bolts.push(l);
    }
    // 번쩍이는 빛 (개수를 고정해야 셰이더가 다시 만들어지지 않음)
    this.lights = [];
    for (let i = 0; i < 3; i++) { const L = new THREE.PointLight('#ffaa55', 0, 10, 2); this.root.add(L); this.lights.push(L); }
    this.lIdx = 0;
    // 떠오르는 글자
    this.texts = [];
    this.shake = 0;
  }

  // ---------- 만들기 ----------
  burst(x, y, z, color, n = 10, speed = 4, size = 0.18) {
    const C = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const p = this.dp[this.dIdx]; const idx = this.dIdx; this.dIdx = (this.dIdx + 1) % this.DN;
      const a = Math.random() * Math.PI * 2, up = 0.4 + Math.random() * 0.9, sp = speed * (0.4 + Math.random() * 0.8);
      Object.assign(p, { x, y, z, vx: Math.cos(a) * sp, vy: up * speed * 1.2, vz: Math.sin(a) * sp, life: 1.2 + Math.random() * 0.8, max: 2, s: size * (0.6 + Math.random() * 0.8), rx: Math.random() * 6, ry: Math.random() * 6, spin: (Math.random() - 0.5) * 12 });
      this.tmpC.copy(C).multiplyScalar(0.75 + Math.random() * 0.4);
      this.debris.setColorAt(idx, this.tmpC);
    }
    this.debris.instanceColor.needsUpdate = true;
  }
  spark(x, y, z, color, size = 0.6, life = 0.35, vx = 0, vy = 0, vz = 0) {
    const s = this.sprites[this.sIdx]; this.sIdx = (this.sIdx + 1) % this.sprites.length;
    s.visible = true; s.position.set(x, y, z); s.material.color.set(color); s.scale.setScalar(size);
    s.userData = { life, max: life, size, vx, vy, vz };
  }
  sparks(x, y, z, color, n, spread = 3, size = 0.35) {
    for (let i = 0; i < n; i++) this.spark(x, y, z, color, size * (0.6 + Math.random()), 0.3 + Math.random() * 0.4, (Math.random() - 0.5) * spread, Math.random() * spread, (Math.random() - 0.5) * spread);
  }
  puff(x, y, z, size = 0.8, life = 1.0, color = '#9a948c') {
    const s = this.smoke[this.kIdx]; this.kIdx = (this.kIdx + 1) % this.smoke.length;
    s.visible = true; s.position.set(x, y, z); s.material.color.set(color);
    s.userData = { life, max: life, size, vx: (Math.random() - 0.5) * 0.6, vy: 0.8 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.6 };
  }
  dust(x, z, size = 0.5, color = '#b8a080') {
    const s = this.smoke[this.kIdx]; this.kIdx = (this.kIdx + 1) % this.smoke.length;
    s.visible = true; s.position.set(x, 0.15, z); s.material.color.set(color);
    s.userData = { life: 0.7, max: 0.7, size, vx: (Math.random() - 0.5) * 0.5, vy: 0.25, vz: (Math.random() - 0.5) * 0.5 };
  }
  ring(x, y, z, color, from, to, life = 0.6, opacity = 0.9) {
    const r = this.rings.find(r => r.userData.life <= 0) || this.rings[0];
    r.visible = true; r.position.set(x, y, z); r.material.color.set(color);
    r.userData = { life, max: life, from, to, opacity };
  }
  bolt(pts, color = '#e8d8ff') {
    for (let k = 0; k < 2; k++) {
      const l = this.bolts.find(b => b.userData.life <= 0); if (!l) return;
      const arr = l.geometry.attributes.position.array; let n = 0;
      for (let i = 0; i < pts.length - 1 && n < 63; i++) {
        const a = pts[i], b = pts[i + 1], segs = 6;
        for (let j = 0; j < segs && n < 63; j++) {
          const t = j / segs, j2 = (j === 0) ? 0 : 0.45;
          arr[n * 3] = a.x + (b.x - a.x) * t + (Math.random() - 0.5) * j2;
          arr[n * 3 + 1] = a.y + (b.y - a.y) * t + (Math.random() - 0.5) * j2;
          arr[n * 3 + 2] = a.z + (b.z - a.z) * t + (Math.random() - 0.5) * j2; n++;
        }
      }
      const e = pts[pts.length - 1]; arr[n * 3] = e.x; arr[n * 3 + 1] = e.y; arr[n * 3 + 2] = e.z; n++;
      l.geometry.setDrawRange(0, n); l.geometry.attributes.position.needsUpdate = true;
      l.material.color.set(k ? '#ffffff' : color);
      l.visible = true; l.userData = { life: 0.16, max: 0.16 };
    }
  }
  flash(x, y, z, color, intensity = 6, dist = 10) {
    const L = this.lights[this.lIdx]; this.lIdx = (this.lIdx + 1) % this.lights.length;
    L.position.set(x, y, z); L.color.set(color); L.intensity = intensity; L.distance = dist; L.userData.max = intensity;
  }
  text(x, y, z, str, cls = '') {
    const el = document.createElement('div'); el.className = 'ftext ' + cls; el.textContent = str;
    this.layer.appendChild(el);
    this.texts.push({ el, x, y, z, life: 1.1, max: 1.1 });
  }
  addShake(v) { this.shake = Math.min(1.2, this.shake + v); }

  // ---------- 매 프레임 ----------
  update(dt, w, h) {
    const O = this.tmpO;
    let any = false;
    for (let i = 0; i < this.DN; i++) {
      const p = this.dp[i]; if (p.life <= 0) continue;
      any = true;
      p.life -= dt;
      p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < p.s * 0.5) { p.y = p.s * 0.5; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; p.spin *= 0.6; }
      p.rx += p.spin * dt; p.ry += p.spin * dt * 0.7;
      const s = p.life <= 0 ? 0 : p.s * Math.min(1, p.life / 0.4);
      O.position.set(p.x, p.y, p.z); O.rotation.set(p.rx, p.ry, 0); O.scale.setScalar(s); O.updateMatrix();
      this.debris.setMatrixAt(i, O.matrix);
    }
    if (any || this._dAny) this.debris.instanceMatrix.needsUpdate = true;
    this._dAny = any;
    for (const s of this.sprites) {
      const u = s.userData; if (u.life <= 0) continue;
      u.life -= dt; if (u.life <= 0) { s.visible = false; continue; }
      const k = u.life / u.max;
      s.position.x += u.vx * dt; s.position.y += u.vy * dt; s.position.z += u.vz * dt;
      s.material.opacity = k; s.scale.setScalar(u.size * (0.5 + k * 0.5));
    }
    for (const s of this.smoke) {
      const u = s.userData; if (u.life <= 0) continue;
      u.life -= dt; if (u.life <= 0) { s.visible = false; continue; }
      const k = u.life / u.max;
      s.position.x += u.vx * dt; s.position.y += u.vy * dt; s.position.z += u.vz * dt;
      s.material.opacity = k * 0.55; s.scale.setScalar(u.size * (1.6 - k));
    }
    for (const r of this.rings) {
      const u = r.userData; if (u.life <= 0) continue;
      u.life -= dt; if (u.life <= 0) { r.visible = false; continue; }
      const k = 1 - u.life / u.max, e = 1 - (1 - k) * (1 - k);
      r.scale.setScalar(u.from + (u.to - u.from) * e); r.material.opacity = (1 - k) * u.opacity;
    }
    for (const b of this.bolts) {
      const u = b.userData; if (u.life <= 0) continue;
      u.life -= dt; if (u.life <= 0) b.visible = false; else b.material.opacity = u.life / u.max;
    }
    for (const L of this.lights) if (L.intensity > 0) L.intensity = Math.max(0, L.intensity - dt * (L.userData.max || 6) * 4);
    // 글자
    const v = new THREE.Vector3();
    this.texts = this.texts.filter(t => {
      t.life -= dt;
      if (t.life <= 0) { t.el.remove(); return false; }
      const k = 1 - t.life / t.max;
      v.set(t.x, t.y + k * 1.6, t.z).project(this.camera);
      t.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%,-50%) scale(${0.8 + Math.min(1, k * 6) * 0.3})`;
      t.el.style.opacity = Math.min(1, t.life / 0.35);
      return true;
    });
    this.shake = Math.max(0, this.shake - dt * 2.5);
  }
  clear() {
    for (const t of this.texts) t.el.remove();
    this.texts = [];
    for (const p of this.dp) p.life = 0;
    for (const a of [this.sprites, this.smoke, this.rings, this.bolts]) for (const s of a) { s.visible = false; s.userData.life = 0; }
    const o = this.tmpO; o.scale.setScalar(0); o.updateMatrix();
    for (let i = 0; i < this.DN; i++) this.debris.setMatrixAt(i, o.matrix);
    this.debris.instanceMatrix.needsUpdate = true;
  }
};
