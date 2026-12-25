// 곡 커버 그림을 코드로 그려요 (곡마다 다른 별·고리·격자)
SP.drawJacket = (canvas, song, locked) => {
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const r = SP.util.rng(song.id + ':jacket');
  const [a, b, c] = song.colors;
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, c); bg.addColorStop(1, '#02030a');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // 성운
  for (let i = 0; i < 9; i++) {
    const x = r() * W, y = r() * H, rad = 60 + r() * 140;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, (i % 2 ? a : b) + '55'); gr.addColorStop(1, 'transparent');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  // 별
  for (let i = 0; i < 160; i++) {
    g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.8})`;
    const s = r() < 0.08 ? 2 : 1;
    g.fillRect(r() * W, r() * H, s, s);
  }
  // 원근 격자
  g.strokeStyle = b + '88'; g.lineWidth = 1;
  const hy = H * 0.66;
  for (let i = -10; i <= 10; i++) { g.beginPath(); g.moveTo(W / 2 + i * 8, hy); g.lineTo(W / 2 + i * 70, H); g.stroke(); }
  for (let i = 0; i < 8; i++) { const y = hy + Math.pow(i / 8, 2) * (H - hy); g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  // 중심 별
  const cx = W * (0.35 + r() * 0.3), cy = H * 0.38;
  const glow = g.createRadialGradient(cx, cy, 0, cx, cy, 120);
  glow.addColorStop(0, '#ffffff'); glow.addColorStop(0.12, a); glow.addColorStop(0.4, a + '44'); glow.addColorStop(1, 'transparent');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  g.save(); g.translate(cx, cy);
  for (let i = 0; i < 3; i++) {
    g.rotate(r() * Math.PI);
    g.strokeStyle = (i % 2 ? a : b) + 'cc'; g.lineWidth = 1.5;
    g.setLineDash([4 + r() * 10, 3 + r() * 6]);
    g.beginPath(); g.ellipse(0, 0, 50 + i * 28, 14 + i * 8, 0, 0, Math.PI * 2); g.stroke();
  }
  g.setLineDash([]);
  // 십자 빛
  g.strokeStyle = '#ffffffaa'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(-90, 0); g.lineTo(90, 0); g.moveTo(0, -70); g.lineTo(0, 70); g.stroke();
  g.restore();
  // 디지털 글자
  g.font = '900 30px Orbitron, sans-serif';
  g.fillStyle = '#ffffff';
  g.shadowColor = a; g.shadowBlur = 18;
  g.fillText(song.title.toUpperCase(), 18, H - 46);
  g.shadowBlur = 0;
  g.font = '700 13px Rajdhani, sans-serif';
  g.fillStyle = a;
  g.fillText(song.artist + '  ·  ' + song.bpm + ' BPM', 20, H - 22);
  // 주사선
  g.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  if (locked) {
    g.fillStyle = 'rgba(2,3,10,0.78)'; g.fillRect(0, 0, W, H);
    g.font = '900 64px Orbitron, sans-serif'; g.fillStyle = '#ffffff55'; g.textAlign = 'center';
    g.fillText('LOCKED', W / 2, H / 2 + 20); g.textAlign = 'left';
  }
};
