// 후처리: 빛 번짐(블룸) + 색 번짐·주사선·글리치·비네트
SP.Post = class {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.composer = new THREE.EffectComposer(renderer);
    this.composer.addPass(new THREE.RenderPass(scene, camera));
    this.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(512, 512), 0.85, 0.5, 0.32);
    this.composer.addPass(this.bloom);
    this.final = new THREE.ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uTime: { value: 0 },
        uAberr: { value: 0.0015 },
        uGlitch: { value: 0 },
        uFlash: { value: 0 },
        uFlashCol: { value: new THREE.Color(1, 1, 1) },
        uDim: { value: 0 },
        uDanger: { value: 0 },
        uInvert: { value: 0 },
        uMirror: { value: 0 },
        uBlack: { value: 0 },
        uBeat: { value: 0 },
        uError: { value: 0 },
        uShut: { value: 0 },
        uStreak: { value: 1 },
        uRes: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform float uTime, uAberr, uGlitch, uFlash, uDim, uDanger, uInvert, uMirror, uBlack, uBeat, uError, uShut, uStreak; uniform vec3 uFlashCol; uniform vec2 uRes;
        varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec2 uv = vUv;
          // SHUTDOWN: old-TV power off, the picture squeezes into a thin line
          float sq = 1.0 - uShut * 0.985;
          float inside = step(abs(uv.y - 0.5), 0.5 * sq);
          uv.y = 0.5 + (uv.y - 0.5) / sq;
          // MIRROR: whole screen flipped left-right
          if (uMirror > 0.5) uv.x = 1.0 - uv.x;
          // ERROR: screen tears into shifted blocks
          if (uError > 0.0) {
            float tk = floor(uTime * 12.0);
            vec2 blk = floor(uv * vec2(6.0, 14.0));
            float rb = h(blk + tk);
            if (rb < 0.09 * uError) uv.x += (h(blk.yx + tk) - 0.5) * 0.18;
            if (rb > 1.0 - 0.05 * uError) uv.y += (h(blk + tk * 1.7) - 0.5) * 0.06;
          }
          // 글리치: 가로 띠가 옆으로 밀림
          if (uGlitch > 0.0) {
            float band = floor(uv.y * 24.0 + floor(uTime * 30.0));
            float r = h(vec2(band, floor(uTime * 20.0)));
            if (r < uGlitch * 0.6) uv.x += (h(vec2(band, 3.0)) - 0.5) * 0.12 * uGlitch;
          }
          vec2 c = uv - 0.5;
          float ab = uAberr + uGlitch * 0.012;
          vec3 col;
          col.r = texture2D(tDiffuse, uv + c * ab).r;
          col.g = texture2D(tDiffuse, uv).g;
          col.b = texture2D(tDiffuse, uv - c * ab).b;
          // anamorphic lens streak: bright lights stretch into thin horizontal flares
          if (uStreak > 0.0) {
            vec3 sk = vec3(0.0);
            for (int i = 1; i <= 8; i++) {
              float o = float(i) * 0.014;
              float w = 1.0 - float(i) / 9.0;
              sk += (max(texture2D(tDiffuse, uv + vec2(o, 0.0)).rgb - 0.8, 0.0) + max(texture2D(tDiffuse, uv - vec2(o, 0.0)).rgb - 0.8, 0.0)) * w;
            }
            col += vec3(dot(sk, vec3(0.3, 0.5, 0.2))) * vec3(0.45, 0.65, 1.0) * 0.16 * uStreak;
          }
          // 주사선 + 잡음
          col *= 0.94 + 0.06 * sin(uv.y * uRes.y * 1.6);
          col += (h(uv * uRes + uTime) - 0.5) * 0.025;
          // 비네트
          float v = smoothstep(0.95, 0.25, length(c * vec2(1.1, 1.0)));
          col *= mix(0.55, 1.0, v);
          col = mix(col, vec3(1.0, 0.05, 0.2) * length(col) * 0.6, uDanger * (1.0 - v) * 0.9);
          col += uFlashCol * uFlash;
          col *= 1.0 - uDim;
          col = col * inside * (1.0 + uShut * 1.5) * (1.0 - smoothstep(0.75, 1.0, uShut) * 0.9);
          // BLACKOUT: lights go out, only flashing on each beat
          col *= mix(1.0, 0.16 + 0.84 * uBeat, uBlack);
          // 부드러운 톤 매핑
          col = col / (1.0 + col * 0.18);
          // ERROR: colours inverted (plus a red/cyan cast)
          vec3 inv = (vec3(1.0) - clamp(col, 0.0, 1.0)) * vec3(0.9, 0.93, 1.0);
          col = mix(col, inv, uInvert);
          if (uError > 0.0) { float sl = step(0.5, fract(uv.y * 90.0 + uTime * 7.0)); col.r += sl * 0.06 * uError; col.gb *= 1.0 - sl * 0.05 * uError; }
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.composer.addPass(this.final);
  }
  setSize(w, h, pr) {
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    this.bloom.setSize(w * pr * 0.5, h * pr * 0.5);
    this.final.uniforms.uRes.value.set(w, h);
  }
  render(dt, enabled) {
    this.bloom.enabled = enabled;
    this.final.uniforms.uTime.value += dt;
    const u = this.final.uniforms;
    u.uGlitch.value = Math.max(0, u.uGlitch.value - dt * 2.5);
    u.uFlash.value = Math.max(0, u.uFlash.value - dt * 3);
    this.composer.render(dt);
  }
  glitch(a) { this.final.uniforms.uGlitch.value = Math.max(this.final.uniforms.uGlitch.value, a); }
  flash(a, color) { this.final.uniforms.uFlash.value = a; this.final.uniforms.uFlashCol.value.set(color || '#ffffff'); }
};
