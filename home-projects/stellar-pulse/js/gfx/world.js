// 3D 세계를 묶는 곳: 렌더러·카메라·장면과 매 프레임 갱신
SP.world = (() => {
  let renderer, scene, camera, post, space, track, notes, parts;
  const v = { roll: 0, bendX: 0, bendY: 0, flip: 0, spin: 0, shake: 0, menu: 1, error: 0, mirror: 0, blackout: 0, shut: 0, half: -1 };
  const look = new THREE.Vector3();
  let W = 1, H = 1;

  function init(canvas) {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.setClearColor(0x02030a, 1);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1500);
    space = new SP.Space(scene);
    track = new SP.Track(scene);
    notes = new SP.NoteRenderer(scene);
    parts = new SP.Particles(scene);
    post = new SP.Post(renderer, scene, camera);
    resize();
    window.addEventListener('resize', resize);
  }
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    const q = SP.store.settings.quality;
    const pr = Math.min(window.devicePixelRatio || 1, q === 'high' ? 1.5 : q === 'mid' ? 1 : 0.75);
    renderer.setPixelRatio(pr);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = W / H < 1.2 ? 78 : 62;
    camera.updateProjectionMatrix();
    post.setSize(W, H, pr);
  }
  function setSky(kind) { space.setSky(kind); }
  // 스킨: 노트·판정선·불꽃의 줄 색 (보기만 바뀌어요)
  function setLaneColors(cols) {
    const C = SP.config;
    for (let l = 0; l < 4; l++) C.LANE_COLORS[l] = cols[l];
    notes.laneCol.forEach((c, l) => c.set(cols[l]));
    track.setLaneColors(cols);
  }
  function setPalette(colors) {
    SP.U.uColA.value.set(colors[0]);
    SP.U.uColB.value.set(colors[1]);
    SP.U.uColC.value.set(colors[2]);
    track.setPalette(colors[0], colors[1]);
    space.setPalette();
  }

  // s: { mode:'menu'|'play', time, scroll, held[4], spectrum, view, pulse, danger, stretch, dim }
  function frame(dt, s) {
    const U = SP.U;
    U.uTime.value = s.time;
    U.uScroll.value = s.scroll;
    U.uPulse.value = s.pulse || 0;
    const d = SP.util.damp;
    const tv = s.view || { roll: 0, bendX: 0, bendY: 0, flip: 0, spin: 0 };
    v.roll = d(v.roll, tv.roll, 3, dt);
    v.bendX = d(v.bendX, tv.bendX, 2, dt);
    v.bendY = d(v.bendY, tv.bendY, 2, dt);
    // 셧다운으로 화면이 꺼진 사이에는 바로 뒤집어요 (돌아가는 모습이 안 보이게)
    v.flip = (tv.shut || 0) > 0.7 ? tv.flip : d(v.flip, tv.flip, 7, dt);
    v.spin = tv.spin ? tv.spin : d(v.spin, 0, 4, dt);
    if (!tv.spin && Math.abs(v.spin) < 0.001) v.spin = 0;
    v.menu = d(v.menu, s.mode === 'menu' ? 1 : 0, 2.5, dt);
    U.uBendX.value = v.bendX;
    U.uBendY.value = v.bendY;
    U.uWave.value = d(U.uWave.value, tv.wave || 0, 1.5, dt);
    U.uWaveBeat.value = tv.beat || 0;
    gimmicks(dt, tv);

    // 카메라
    const m = v.menu;
    const t = s.time;
    camera.position.set(
      Math.sin(t * 0.17) * 2.2 * m,
      3.35 + m * (1.6 + Math.sin(t * 0.23) * 0.6),
      4.9 + m * 2.5
    );
    look.set(Math.sin(t * 0.11) * 1.5 * m, -0.2 + m * 1.2, -15);
    if (v.shake > 0) {
      v.shake = Math.max(0, v.shake - dt * 3);
      const k = v.shake * v.shake * 0.25;
      camera.position.x += (Math.random() - 0.5) * k;
      camera.position.y += (Math.random() - 0.5) * k;
    }
    camera.lookAt(look);
    camera.rotateZ(v.roll + v.flip * Math.PI + v.spin + Math.sin(t * 0.21) * 0.05 * m);
    // 점점 빨라지면 카메라 화각도 넓게
    const wantFov = (W / H < 1.2 ? 78 : 62) + Math.min(10, Math.max(0, (s.stretch || 1) - 1) * 6);
    if (Math.abs(camera.fov - wantFov) > 0.05) { camera.fov = d(camera.fov, wantFov, 3, dt); camera.updateProjectionMatrix(); }

    space.update(dt, { travel: s.travel, stretch: s.stretch || 1 });
    track.update(dt, { held: s.held || [0, 0, 0, 0], time: t, spectrum: s.spectrum, scroll: s.scroll, danger: s.danger || 0 });
    track.group.visible = notes.group.visible = m < 0.98 || s.mode === 'play';
    parts.update(dt, camera);
    post.final.uniforms.uDim.value = s.dim || 0;
    post.final.uniforms.uDanger.value = d(post.final.uniforms.uDanger.value, s.danger || 0, 4, dt);
    post.final.uniforms.uStreak.value = SP.store.settings.bloom && SP.store.settings.quality === 'high' ? 1 : 0;
    post.render(dt, SP.store.settings.bloom);
  }

  // 화면 기믹: 오류(색 반전·찢어짐), 거울, 정전. 켜지고 꺼질 때 글리치가 터져요
  function gimmicks(dt, tv) {
    const u = post.final.uniforms;
    const err = tv.error ? 1 : 0, mir = tv.mirror ? 1 : 0, blk = tv.blackout ? 1 : 0;
    if (err !== v.error) { post.glitch(1.4); post.flash(0.25, err ? '#ff2050' : '#7ff9ff'); v.error = err; }
    if (mir !== v.mirror) { post.glitch(1.0); v.mirror = mir; }
    if (blk !== v.blackout) { post.glitch(0.6); v.blackout = blk; }
    // 오류 중에는 반 박마다(음악의 지글거림에 맞춰) 글리치가 튀고, 4번째 16분음표마다 반전이 잠깐 풀려요
    const beat = tv.beat || 0;
    const q = Math.floor(beat * 4);
    u.uInvert.value = err ? (q % 4 === 3 ? 0 : 1) : 0;
    u.uError.value = SP.util.damp(u.uError.value, err, 6, dt);
    const half = Math.floor(beat * 2);
    if (err && half !== v.half) post.glitch(0.4);
    v.half = half;
    // 셧다운: 음악과 함께 화면이 꺼졌다가, 다음 박에 '재부팅'
    const sh = tv.shut || 0;
    if (v.shut > 0.5 && sh === 0) { post.glitch(1.6); post.flash(0.35, '#ffffff'); if (SP.store.settings.shake) v.shake = 0.8; }
    v.shut = sh;
    u.uShut.value = sh;
    u.uMirror.value = mir;
    u.uBlack.value = SP.util.damp(u.uBlack.value, blk, 6, dt);
    const ph = tv.beat != null ? tv.beat - Math.floor(tv.beat) : 0;
    u.uBeat.value = Math.exp(-ph * 4.5);
  }

  const laneX = (l) => (l - 1.5) * SP.config.LANE_W;
  function hit(lane, j) {
    const C = SP.config;
    const col = lane < 0 ? C.NOVA_COLOR : j.id === 'stellar' ? '#ffffff' : j.color;
    const x = lane < 0 ? 0 : laneX(lane);
    const big = j.id === 'stellar' || j.id === 'perfect';
    if (lane < 0) {
      for (let l = 0; l < 4; l++) parts.burst(laneX(l), 0.2, 0, C.NOVA_COLOR, 10, 1);
      parts.ring(0, 0, C.NOVA_COLOR, 2.2);
      parts.beam(-1, 0, C.NOVA_COLOR, 5.5);
      track.flashLane(-1);
      post.flash(0.06, C.NOVA_COLOR);
    } else {
      parts.burst(x, 0.2, 0, big ? C.LANE_COLORS[lane] : col, big ? 16 : 8, big ? 1 : 0.6);
      if (big) parts.burst(x, 0.2, 0, '#ffffff', 5, 0.8);
      parts.ring(x, 0, col, big ? 1 : 0.75);
      parts.beam(lane, x, col, C.LANE_W * 0.9);
      track.flashLane(lane);
    }
  }
  function holdSpark(lane) {
    parts.burst(laneX(lane), 0.15, 0, SP.config.LANE_COLORS[lane], 1, 0.5);
  }
  function miss() { post.glitch(0.35); }
  function mine(lane) {
    parts.burst(laneX(lane), 0.4, 0, SP.config.MINE_COLOR, 40, 1.6);
    parts.ring(laneX(lane), 0, SP.config.MINE_COLOR, 2.4);
    post.glitch(1);
    post.flash(0.35, '#ff2050');
    if (SP.store.settings.shake) v.shake = 1;
  }
  function fail() { post.glitch(1.5); post.flash(0.5, '#ff2050'); v.shake = 1.4; }
  function reset() { notes.reset(); v.spin = 0; v.flip = 0; SP.U.uWave.value = 0; }

  return {
    init, resize, frame, setPalette, setSky, setLaneColors, hit, holdSpark, miss, mine, fail, reset,
    get notes() { return notes; }, get post() { return post; }, get camera() { return camera; },
  };
})();
