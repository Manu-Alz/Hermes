/* El mismo rayo de la entrada de la app, que acá cae sobre el cartel. Con las animaciones apagadas queda quieto */
{
  const cv = document.getElementById('gc'), box = document.getElementById('nfc'), still = matchMedia('(prefers-reduced-motion: reduce)'), glow = Beam(cv); let t0 = 0, drawn = 0;
  const paint = n => { t0 ||= n; const k = still.matches ? 1 : Math.min(1, (n - t0) / 1700); glow.draw(innerWidth / 2, box.getBoundingClientRect().top, 1 - (1 - k) ** 2.2, still.matches ? 4 : n / 1000); };
  glow.size(); addEventListener('resize', () => { glow.size(); if (still.matches) paint(9e3); });
  if (still.matches) requestAnimationFrame(() => paint(9e3)); else requestAnimationFrame(function loop(n) { requestAnimationFrame(loop); if (!document.hidden) paint(n); });
}
