// 여러 재질이 같이 쓰는 셰이더 조각과 uniform
// 트랙 공간: x = 좌우, y = 위, z = 앞(음수가 먼 쪽). 판정선은 z = 0.
SP.U = {
  uTime: { value: 0 },
  uBendX: { value: 0 },
  uBendY: { value: 0 },
  uView: { value: 110 },
  uSudden: { value: 999 },   // 이 거리보다 먼 노트는 안 보임
  uHidden: { value: 0 },     // 이 거리보다 가까운 노트는 안 보임
  uScroll: { value: 0 },
  uPulse: { value: 0 },      // 킥 박자에 맞춰 0→1
  uWave: { value: 0 },       // WAVE 기믹: 노트가 물결치는 세기
  uWaveBeat: { value: 0 },   // 지금 몇 번째 박인지 (물결을 박자에 맞추려고)
  uColA: { value: new THREE.Color('#2ef2ff') },
  uColB: { value: new THREE.Color('#6a5bff') },
  uColC: { value: new THREE.Color('#0a1640') },
};

SP.GLSL = {
  bend: /* glsl */`
    uniform float uBendX, uBendY, uView;
    vec3 bend(vec3 p) {
      float d = max(-p.z, 0.0) / uView;
      float k = d * d;
      p.x += uBendX * k * 30.0;
      p.y += uBendY * k * 20.0;
      return p;
    }`,
  // WAVE: far notes swing left-right, settle back to their lane near the judge line
  wave: /* glsl */`
    uniform float uWave, uWaveBeat;
    vec3 wave(vec3 p) {
      float d = max(-p.z, 0.0);
      // swings once every 2 beats, in time with the music's left-right sway
      p.x += uWave * sin(d * 0.09 - uWaveBeat * 3.14159) * smoothstep(4.0, 24.0, d) * 1.3;
      return p;
    }`,
  fade: /* glsl */`
    uniform float uSudden, uHidden, uView;
    float noteFade(float d) {
      float a = 1.0 - smoothstep(uView * 0.82, uView, d);
      a *= 1.0 - smoothstep(uSudden - 7.0, uSudden, d);
      // HIDDEN 이 켜졌을 때만 가까운 노트를 숨겨요 (판정선 뒤로 지나간 노트는 화면 밖까지 그대로)
      if (uHidden > 0.01) a *= smoothstep(uHidden, uHidden + 5.0, d);
      return a;
    }`,
  noise: /* glsl */`
    float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float vnoise(vec3 x) {
      vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * vnoise(p); p *= 2.03; a *= 0.5; } return v; }`,
};

// 노트/트랙처럼 '휘어지는' 물체용 재질 만들기
SP.bendMaterial = (opts) => new THREE.ShaderMaterial({
  uniforms: Object.assign({}, SP.U, opts.uniforms || {}),
  vertexShader: opts.vertex,
  fragmentShader: opts.fragment,
  transparent: opts.transparent !== false,
  depthWrite: !!opts.depthWrite,
  blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  side: opts.side || THREE.FrontSide,
});
