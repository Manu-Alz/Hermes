/* El pie: el rayo cae en el horizonte y se refleja en el agua. Primo del lanzamiento de Aeronym, con la luz de Hermes */
(() => {
const cv = document.getElementById('g'), foot = document.getElementById('foot'), still = matchMedia('(prefers-reduced-motion: reduce)').matches, beam = Beam(cv, 1); let on = false, t0 = 0, px = 0, sx = 0;
const draw = n => { const w = cv.clientWidth, h = cv.clientHeight, k = still ? 1 : Math.min(1, (n - t0) / 2300); sx += (px - sx) * .04; beam.draw(w < 860 ? w * .86 : w * (.56 + sx * .02), h * (w < 860 ? .76 : .70), 1 - (1 - k) ** 2.2, n / 1000); }, size = () => { beam.size(); if (still) draw(9e3); };
addEventListener('scroll', () => document.documentElement.classList.toggle('end', foot.getBoundingClientRect().top < innerHeight * .3), { passive: true });   // el menú se retira: el pie ya tiene el logo y los enlaces
new ResizeObserver(size).observe(foot); if (still) return; addEventListener('pointermove', e => { px = e.clientX / innerWidth * 2 - 1; }, { passive: true });
new IntersectionObserver(([x]) => { const was = on; on = x.isIntersecting; if (!on) t0 = 0; else if (!was) requestAnimationFrame(function loop(n) { if (!on) return; requestAnimationFrame(loop); if (!document.hidden) { t0 ||= n; draw(n); } }); }, { rootMargin: '0px 0px -25% 0px' }).observe(foot);
})();
