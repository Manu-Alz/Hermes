/* El video: arranca solo y sin sonido al llegar a él, y un toque le pone el volumen. Con el ahorro de datos o con menos movimiento, espera a que lo pidan.
   Los textos que se ven están en inglés, así que en español lleva subtítulos propios */
(() => {
const box = document.querySelector('#reel'), $ = q => box.querySelector(q), v = $('video'), bar = $('input'), sub = $('.sbt'), es = H.lang === 'es', B = k => $(`[data-k=${k}]`), cls = (k, on) => box.classList.toggle(k, on), fs = () => document.fullscreenElement === box;
let tt = null, subs = es, idle = 0, drag = false, resume = false, auto = !matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData;
const wake = () => { cls('idle', false); clearTimeout(idle); idle = setTimeout(() => cls('idle', !v.paused && !drag && !box.querySelector(':focus-visible')), 2400); };
const clock = s => '0:' + String(Math.floor(s)).padStart(2, '0'), long = () => v.duration || 34;
const show = () => { const t = drag ? +bar.value : v.currentTime; if (!drag) bar.value = t; bar.style.setProperty('--p', t / long() * 100 + '%'); bar.setAttribute('aria-valuetext', L(`${Math.floor(t)} de ${Math.round(long())} segundos`, `${Math.floor(t)} of ${Math.round(long())} seconds`)); $('.rt').textContent = clock(t); };
const run = () => { if (v.paused) return; show(); requestAnimationFrame(run); }, names = () => { const set = (k, n) => { B(k).setAttribute('aria-label', n); B(k).title = n; }; set('play', v.paused ? L('Reproducir', 'Play') : L('Pausar', 'Pause')); set('snd', v.muted ? L('Activar el sonido', 'Unmute') : L('Silenciar', 'Mute')); set('full', fs() ? L('Salir de pantalla completa', 'Exit full screen') : L('Pantalla completa', 'Full screen')); set('cc', subs ? L('Sacar los subtítulos', 'Hide subtitles') : L('Poner los subtítulos', 'Show subtitles')); };
const line = () => { const c = subs && tt?.activeCues?.[0]; sub.textContent = c ? c.text : ''; };
function load() {
  if (v.src) return; v.src = matchMedia('(max-width:860px)').matches || navigator.connection?.saveData ? 'video/hermes-720.mp4' : 'video/hermes-1080.mp4'; if (!es) return;
  const t = document.createElement('track'); t.kind = 'subtitles'; t.srclang = 'es'; t.label = 'Español'; t.src = 'video/hermes.es.vtt'; v.append(t); tt = t.track; tt.mode = 'hidden'; tt.oncuechange = line;
}
const play = async () => { load(); cls('on', true); cls('end', false); $('.rerr').hidden = true; try { await v.play(); } catch (e) { if (e.name !== 'AbortError') fail(); } }, flip = () => v.paused ? play() : v.pause();
/* Solo y en silencio. Si el navegador no lo deja (por ejemplo, con la batería baja), queda la tapa con su botón */
const alone = async () => { auto = false; load(); v.muted = true; cls('amb', true); try { await v.play(); cls('on', true); } catch { if (!v.paused) return; cls('amb', false); v.muted = false; } }, sound = () => { v.muted = false; cls('amb', false); wake(); if (v.paused) play(); };
const fail = () => { const mute = box.classList.contains('amb'); v.muted = false; v.pause(); v.removeAttribute('src'); v.querySelector('track')?.remove(); v.load(); ['on', 'play', 'wait', 'idle', 'amb'].forEach(k => cls(k, false)); $('.rerr').hidden = mute; };
const seek = t => { v.currentTime = Math.max(0, Math.min(long() - .05, t)); cls('end', false); show(); wake(); };
const full = () => { if (fs()) return document.exitFullscreen(); if (box.requestFullscreen) return box.requestFullscreen().catch(() => { }); v.webkitEnterFullscreen?.(); };

v.onplay = () => { cls('play', true); cls('end', false); names(); wake(); run(); }; v.onpause = () => { cls('play', false); cls('idle', false); names(); show(); }; v.onwaiting = () => cls('wait', true); v.onplaying = v.oncanplay = () => cls('wait', false);
v.onerror = () => { if (v.getAttribute('src')) fail(); }; v.onended = () => { cls('end', true); sub.textContent = ''; show(); if (box.contains(document.activeElement)) $('.rend a').focus({ preventScroll: true }); }; v.onvolumechange = () => { cls('mute', v.muted); if (!v.muted) cls('amb', false); names(); };
/* Tocar el video: primero le pone el sonido. Después, con el mouse pausa; con el dedo primero muestra los controles */
v.onclick = e => { if (box.classList.contains('amb') || !box.classList.contains('on')) return sound(); if (e.pointerType !== 'mouse' && box.classList.contains('idle')) return wake(); flip(); };
$('.rgo').onclick = () => { sound(); B('play').focus({ preventScroll: true }); }; B('play').onclick = flip; B('snd').onclick = () => { v.muted = !v.muted; }; B('full').onclick = full; B('again').onclick = () => { seek(0); box.classList.contains('amb') ? sound() : play(); }; $('.rsn').onclick = () => { sound(); B('snd').focus({ preventScroll: true }); }; B('cc').hidden = !es; B('cc').onclick = () => { subs = !subs; cls('nocc', !subs); names(); line(); };
bar.oninput = () => { drag = true; show(); v.currentTime = +bar.value; cls('end', false); wake(); }; bar.onchange = () => { drag = false; show(); };
box.onpointermove = wake; box.addEventListener('focusin', wake); document.addEventListener('fullscreenchange', () => { cls('full', fs()); names(); });
v.addEventListener('webkitbeginfullscreen', () => { if (tt && subs) tt.mode = 'showing'; }); v.addEventListener('webkitendfullscreen', () => { if (tt) tt.mode = 'hidden'; });
box.onkeydown = e => { if (e.ctrlKey || e.metaKey || e.altKey || !box.classList.contains('on')) return; const k = e.key.toLowerCase(), go = { arrowleft: () => seek(v.currentTime - 3), arrowright: () => seek(v.currentTime + 3), k: flip, f: full, m: () => { v.muted = !v.muted; }, ' ': e.target === bar ? flip : null }[k]; if (go) { e.preventDefault(); go(); } };
/* Se empieza a bajar un poco antes de llegar, arranca con la mitad a la vista y se pausa si la persona sigue de largo. Si vuelve, sigue */
if (auto) new IntersectionObserver(([x], o) => { if (!x.isIntersecting) return; o.disconnect(); load(); v.preload = 'auto'; }, { rootMargin: '60% 0px' }).observe(box);
new IntersectionObserver(l => { const r = l.at(-1).intersectionRatio; if (r < .25) { if (!v.paused) { resume = true; v.pause(); } } else if (r >= .5) { if (resume) { resume = false; play(); } else if (auto && !box.classList.contains('on')) alone(); } }, { threshold: [0, .25, .5, .75] }).observe(box);
names(); show();
})();
