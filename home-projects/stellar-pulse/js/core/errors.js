// 오류가 나면 화면에 보여 주는 창 (복사해서 알려 줄 수 있게)
(function () {
  function show(msg) {
    const box = document.getElementById('err');
    const ta = document.getElementById('errText');
    if (!box || !ta) return;
    ta.value += msg + '\n\n';
    box.hidden = false;
  }
  window.addEventListener('error', (e) => {
    show('[오류] ' + (e.message || e) + '\n' + (e.filename || '') + ':' + (e.lineno || '') + '\n' + (e.error && e.error.stack ? e.error.stack : ''));
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason;
    show('[Promise 오류] ' + (r && r.stack ? r.stack : r));
  });
  document.addEventListener('DOMContentLoaded', () => {
    const c = document.getElementById('errClose');
    if (c) c.onclick = () => { document.getElementById('err').hidden = true; };
    if (typeof THREE === 'undefined') show('Three.js 를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
  });
})();
