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
        uRes: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform float uTime, uAberr, uGlitch, uFlash, uDim, uDanger; uniform vec3 uFlashCol; uniform vec2 uRes;
        varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec2 uv = vUv;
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
          // 주사선 + 잡음
          col *= 0.94 + 0.06 * sin(uv.y * uRes.y * 1.6);
          col += (h(uv * uRes + uTime) - 0.5) * 0.025;
          // 비네트
          float v = smoothstep(0.95, 0.25, length(c * vec2(1.1, 1.0)));
          col *= mix(0.55, 1.0, v);
          col = mix(col, vec3(1.0, 0.05, 0.2) * length(col) * 0.6, uDanger * (1.0 - v) * 0.9);
          col += uFlashCol * uFlash;
          col *= 1.0 - uDim;
          // 부드러운 톤 매핑
          col = col / (1.0 + col * 0.18);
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
