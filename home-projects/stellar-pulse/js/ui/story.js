// 이야기 연출: 말풍선 없이, 우주 배경 위에 글자가 디지털 신호처럼 한 글자씩 맞춰지며 나타나요.
SP.story = (() => {
  const { $ } = SP.util;
  const GLYPH = '01<>/\#*+=$%&ABCDEF▌▖▘';
  let seq = null, idx = 0, done = null;
  let typing = false, shown = 0, text = '', typeTimer = 0, autoTimer = 0;
  const st = { active: false, warp: 1, stretch: 1 };

  function els() {
    return { root: $('#scr-story'), line: $('#storyLine'), big: $('#storyBig'), sub: $('#storySub'), dots: $('#storyDots') };
  }

  // key: 'prologue' | 'ch2' | 'ch3' | 'epilogue' 또는 여러 개를 이은 배열
  function play(keys, onDone) {
    keys = Array.isArray(keys) ? keys : [keys];
    seq = [];
    keys.forEach((k) => (SP.STORY[k] || []).forEach((x) => seq.push(x)));
    idx = -1;
    done = onDone;
    st.active = true;
    SP.audio.stopPreview();
    SP.ui.show('story');
    const e = els();
    e.dots.innerHTML = seq.filter((x) => !x.scene).map(() => '<i></i>').join('');
    next();
  }

  function next() {
    clearTimeout(autoTimer); clearInterval(typeTimer);
    idx++;
    while (seq && idx < seq.length && seq[idx].scene) { scene(seq[idx].scene); idx++; }
    if (!seq || idx >= seq.length) return finish();
    const item = seq[idx];
    const e = els();
    // 몇 번째 문장인지 점으로 표시
    const n = seq.slice(0, idx + 1).filter((x) => !x.scene).length;
    Array.from(e.dots.children).forEach((d, i) => d.classList.toggle('on', i < n));
    e.line.className = 'story-line'; e.big.className = 'story-big'; e.sub.className = 'story-sub';
    e.line.textContent = ''; e.big.textContent = ''; e.sub.textContent = '';
    void e.line.offsetWidth;
    const target = item.big ? e.big : e.line;
    target.classList.add('show');
    if (item.big) { e.sub.textContent = item.sub || ''; e.sub.classList.add('show'); SP.audio.sfx('confirm'); SP.world.post.flash(0.12, '#ffffff'); }
    type(target, item.t);
  }

  // 한 글자씩: 아직 안 맞춰진 글자 몇 개는 무작위 기호로 깜빡여요
  function type(target, t) {
    text = t; shown = 0; typing = true;
    const speed = 32;
    typeTimer = setInterval(() => {
      shown++;
      render(target);
      if (shown % 3 === 0) SP.audio.sfx('blip', shown % 2 === 0);
      if (shown >= text.length) { clearInterval(typeTimer); typing = false; render(target); waitAuto(); }
    }, speed);
  }
  function render(target) {
    let s = text.slice(0, shown);
    if (typing) {
      for (let i = 0; i < 3 && shown + i < text.length; i++) {
        const c = text[shown + i];
        s += c === ' ' ? ' ' : GLYPH[Math.floor(Math.random() * GLYPH.length)];
      }
    }
    target.textContent = s;
  }
  function waitAuto() {
    clearTimeout(autoTimer);
    autoTimer = setTimeout(() => { fadeOut(); }, 1600 + text.length * 55);
  }
  function fadeOut() {
    const e = els();
    e.line.classList.add('out'); e.big.classList.add('out'); e.sub.classList.add('out');
    clearTimeout(autoTimer);
    autoTimer = setTimeout(next, 450);
  }
  function scene(n) {
    const ch = SP.CHAPTERS[n];
    if (ch) {
      SP.world.setPalette(ch.colors);
      SP.world.setSky(['', 'sun', 'galaxy', 'blackhole'][n]);
      document.documentElement.style.setProperty('--accent', ch.colors[0]);
      document.documentElement.style.setProperty('--accent2', ch.colors[1]);
    }
    st.warp = 9; st.stretch = 7;
  }
  function finish() {
    clearTimeout(autoTimer); clearInterval(typeTimer);
    st.active = false;
    seq = null;
    const f = done; done = null;
    if (f) f();
  }

  function onKey(type, code) {
    if (!st.active) return false;
    if (type !== 'down') return true;
    if (code === 'Escape') { finish(); return true; }
    if (code === 'Enter' || code === 'Space' || code === 'ArrowRight') {
      if (typing) { clearInterval(typeTimer); typing = false; shown = text.length; render(seq[idx].big ? els().big : els().line); waitAuto(); }
      else fadeOut();
    }
    return true;
  }
  // 워프 효과가 천천히 원래대로
  function update(dt) {
    st.warp = Math.max(1, st.warp - dt * 5);
    st.stretch = Math.max(1, st.stretch - dt * 4);
  }
  document.addEventListener('DOMContentLoaded', () => {
    $('#scr-story').addEventListener('click', () => onKey('down', 'Enter'));
  });
  return { play, onKey, update, get active() { return st.active; }, get warp() { return st.warp; }, get stretch() { return st.stretch; } };
})();
