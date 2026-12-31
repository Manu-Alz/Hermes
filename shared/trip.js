/* Recorrido con el scroll: el hero y la escena siguiente comparten una pantalla fija. p va de 0 a 1.
   span: largo en pantallas · there: cuándo aparece la escena · to: el enlace que lleva hasta ella */
window.Trip = ({ span = 1.9, there = .02, to = '#equipo' } = {}) => {
  const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches, stage = document.getElementById('stage'), S = { p: 0, tick() {} }; if (still) return S;
  root.classList.add('trip'); stage.style.height = span * 100 + 'svh'; const end = () => stage.offsetHeight - innerHeight;
  document.addEventListener('click', e => { if (e.target.closest(`a[href="${to}"]`)) { e.preventDefault(); scrollTo({ top: end(), behavior: 'smooth' }); } });
  S.tick = dt => { const go = Math.max(0, Math.min(1, scrollY / Math.max(1, end()))); S.p += (go - S.p) * (1 - Math.exp(-dt * 9)); if (Math.abs(go - S.p) < .0003) S.p = go; root.classList.toggle('there', S.p >= there); };
  return S;
};
