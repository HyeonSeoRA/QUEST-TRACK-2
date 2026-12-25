// 화면 전환 도우미
SP.ui = (() => {
  const { $ } = SP.util;
  const names = ['title', 'story', 'select', 'settings', 'calib', 'play', 'pause', 'result', 'profile'];
  const el = (n) => $('#scr-' + n);
  let current = 'title';
  function show(name, overlay) {
    if (!overlay) {
      for (const n of names) if (n !== name) el(n).classList.add('hidden');
      current = name;
    }
    const e = el(name);
    e.classList.remove('hidden');
    e.classList.remove('enter'); void e.offsetWidth; e.classList.add('enter');
  }
  function hide(name) { el(name).classList.add('hidden'); }
  const isOpen = (name) => !el(name).classList.contains('hidden');
  let isLoading = false;
  function loading(on, text) {
    isLoading = on;
    $('#loading').classList.toggle('hidden', !on);
    if (text) $('#loadingText').textContent = text;
  }
  return { show, hide, isOpen, loading, get current() { return current; }, get isLoading() { return isLoading; } };
})();
