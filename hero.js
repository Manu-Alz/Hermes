/* La portada: un rayo cae sobre el panel. Es la línea de tiempo de "ideas", con el tablero de Hermes en lugar del video.
   La cabeza recorre la semana: las tareas de cada uno se encienden y el tablero las mueve de columna.
   Al bajar, ese mismo panel sube y sus tarjetas pasan a ser las de las cinco vistas. El rayo lo sigue. */
(() => {
const $ = i => document.getElementById(i), root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(r => setTimeout(r, ms));

const beamX = W => W < 860 ? W - (W < 360 ? 20 : 28) : W * .735;

/* ---- La semana: quién hace qué, desde y hasta cuándo (8 = viernes al final) y qué tarea es en las cinco vistas ---- */
const WEEK = [['Ana', [[0, 2.3, L('Mensaje', 'Message'), 0], [2.3, 4.5, L('Textos', 'Copy'), 2], [4.5, 6.4, L('Revisión', 'Review'), 5], [6.4, 8, L('Publicar', 'Publish')]]], ['Bruno', [[1.2, 5, L('Página web', 'Web page'), 3], [5, 8, L('Correcciones', 'Changes'), 6]]], ['Carla', [[2.3, 4.2, L('Fotos', 'Photos'), 1], [4.2, 6.1, 'Video', 4], [6.1, 8, L('Mails', 'Emails'), 7]]]], END = 8;
$('tick').innerHTML = [0, 1, 2, 3, 4].map(i => `<span>${H.D.wd(4 + i)}</span>`).join('');
$('tracks').innerHTML = WEEK.map(([n, l]) => `<div class="trk"><b><span class="av">${H.ini(n)}</span>${n}</b>${l.map(([a, b, t]) => `<i class="clip" data-a="${a}" data-b="${b}" data-t="${t}" style="left:${a / END * 100}%;width:calc(${(b - a) / END * 100}% - 3px)">${t}</i>`).join('')}</div>`).join('');
const TK = WEEK.flatMap(([n, l]) => l.map(([a, b, t, to]) => ({ n, a, b, t, to }))).sort((x, y) => x.a - y.a || x.b - y.b), clips = [...document.querySelectorAll('.clip')], scrub = $('scrub'), COL = ['todo', 'doing', 'review', 'done'];
$('film').innerHTML = COL.map((c, i) => `<div class="fc" style="--c:${i}"><b>${H.glyph(c)}${H.stName(c)}</b><span></span></div>`).join('') + TK.map(t => `<div class="fk"><em>${H.glyph('todo')}<span>${t.t}</span><small class="av">${H.ini(t.n)}</small></em></div>`).join('');
const cards = [...document.querySelectorAll('.fk')], heads = [...document.querySelectorAll('.fc>span')], ticks = [...$('tick').children], was = []; let key = '';
$('hppl').innerHTML = WEEK.map(([n]) => `<span class="av">${H.ini(n)}</span>`).join('');
const board = (T, small) => {
  const st = TK.map(t => T < t.a ? 0 : T >= t.b - .02 ? 3 : T >= t.b - .55 && !small ? 2 : 1), k = st.join('') + small; if (k === key) return; key = k; const n = [0, 0, 0, 0], ord = TK.map((t, i) => i).sort((x, y) => st[x] === 3 && st[y] === 3 ? TK[y].b - TK[x].b : x - y);
  ord.forEach(i => { const s = st[i], c = small && s === 3 ? 2 : s; cards[i].style.setProperty('--x', c); cards[i].style.setProperty('--y', n[s]++); cards[i].className = 'fk s' + s; if (was[i] !== s) { was[i] = s; cards[i].querySelector('.st').outerHTML = H.glyph(COL[s]); } }); $('hdone').textContent = L(`${n[3]} de ${TK.length} hechas`, `${n[3]} of ${TK.length} done`); heads.forEach((h, i) => { h.textContent = n[i] || ''; });
};

const cv = $('c'), beam = Beam(cv), win = $('win'), stage = $('stage'), pin = stage.firstElementChild, copy = document.querySelector('.copy'), inner = [document.querySelector('.view'), $('time')], hbar = $('hbar'), side = document.querySelector('.side'), vs = $('vs'), lays = $('lays'), frame = $('frame'), fbar = $('fbar'), V = window.Vistas;
/* LEAD: pantallas de scroll que dura el paso de la portada a las vistas · SPAN: las que duran las cinco vistas */
const LEAD = 1, SPAN = 3.2, cl = v => Math.max(0, Math.min(1, v)), ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, mix = (a, b, t) => a + (b - a) * t;
let born = 0, T = still ? 5.6 : 0, drag = false, px = 0, sx = 0, last = 0, W, HH, pos = 0, g = 0, bx = 0, R0, R1, R2, from = null, spots, view = 0, flow = false;
scrub.addEventListener('input', () => { T = +scrub.value; if (still) ui(); }); scrub.addEventListener('pointerdown', () => drag = true); ['pointerup', 'pointercancel'].forEach(e => addEventListener(e, () => { if (drag) scrub.blur(); drag = false; })); addEventListener('pointermove', e => { px = e.clientX / innerWidth * 2 - 1; }, { passive: true });
const ui = () => { board(T, W < 860); const w = scrub.clientWidth / END, x = T * w; $('head').style.transform = `translateX(${x}px)`; clips.forEach(c => { const a = +c.dataset.a, b = +c.dataset.b; c.className = 'clip' + (T >= b ? ' ok' : T >= a ? ' on' : ''); c.style.setProperty('--q', Math.max(0, x - a * w) + 'px'); });   // el relleno se mide desde la misma línea: terminan en el mismo punto
  if (!drag) scrub.value = T; const u = Math.min(4.999, T / END * 5), d = u | 0, m = Math.round((u - d) * 18) * 30, at = `${ticks[d].textContent} ${9 + m / 60 | 0}:${m % 60 ? '30' : '00'}`, tag = $('when');   // un día va de 9 a 18
  if (tag.textContent !== at) tag.textContent = at; const half = tag.offsetWidth / 2, sh = Math.max(half - 8 - x, Math.min(0, w * END + 8 - half - x)); tag.style.transform = `translateX(calc(-50% + ${sh}px))`; ticks.forEach((e, i) => { const a = i / 5 * w * END - x - sh; e.style.opacity = a < half + 6 && a > -half - 36 ? 0 : 1; e.classList.toggle('now', i === d); });
  scrub.setAttribute('aria-valuetext', H.D.long(4 + d).split(' ')[0]); };
const rect = e => { const a = e.getBoundingClientRect(), b = pin.getBoundingClientRect(); return [a.left - b.left, a.top - b.top, a.width, a.height]; }, loose = () => { win.style.cssText = ''; };
const size = () => { W = cv.clientWidth; HH = cv.clientHeight; beam.size(); loose(); R0 = [win.offsetLeft, win.offsetTop, win.offsetWidth, win.offsetHeight]; R1 = rect(frame); R2 = rect(vs); spots = V.spots(); from = null; bx = 0; if (still) draw(9e3); };
/* Dónde está cada tarjeta de la portada, para que salga de ahí. Se lleva su texto corto: el nombre completo aparece recién cuando la tarjeta ya tiene lugar */
const grab = () => { ui(); from = []; TK.forEach((t, i) => { if (t.to == null) return; const em = cards[i].firstChild, sh = V.els[t.to].querySelector('.sh'), s = getComputedStyle(em); from[t.to] = rect(em); sh.innerHTML = em.querySelector('.st').outerHTML + `<b>${t.t}</b>`; sh.style.cssText = `--i:${em.querySelector('.st').clientWidth || 12}px;gap:${s.columnGap};padding-left:${s.paddingLeft};font-size:${s.fontSize};letter-spacing:${s.letterSpacing}`; }); };
const morph = () => {
  if (g > 0 && (!from || g < .1)) { loose(); grab(); }
  const e = ease(cl((g - .1) / .76)), on = g > 0 && g < 1; root.classList.toggle('there', g > 0); root.classList.toggle('views-on', g > .7);
  if (g > .1) { const r = R0.map((v, i) => mix(v, R1[i], e)), q = 16 * e; win.style.cssText = `position:absolute;margin:0;transition:none;transform:none;left:${r[0]}px;top:${r[1]}px;width:${r[2]}px;height:${r[3]}px;border-radius:16px 16px ${q}px ${q}px`; } else loose();
  inner.forEach(n => { n.style.opacity = g ? 1 - cl(g / .2) : ''; n.style.visibility = g >= .2 ? 'hidden' : ''; }); const hb = W > 1060 ? cl((g - .74) / .22) : cl(g / .2); hbar.style.opacity = g ? 1 - hb : ''; hbar.style.visibility = hb >= 1 ? 'hidden' : ''; copy.style.cssText = g ? `opacity:${1 - cl(g / .38)};transform:translateY(${-g * 120}px);${g > .38 ? 'visibility:hidden' : ''}` : '';
  side.style.cssText = `opacity:${cl((g - .7) / .24)};transform:translateX(${(1 - ease(cl((g - .66) / .34))) * -28}px)`; lays.style.opacity = fbar.style.opacity = cl((g - .74) / .22);
  if (on) { flow = true; vs.classList.add('flow'); vs.style.setProperty('--f', cl((g - .74) / .16)); V.els.forEach((c, n) => { const b = spots[n]; if (!b) return; const a = from[n] || [b[0] + R2[0], b[1] + R2[1] + 60, b[2], b[3]], k = ease(cl((g - .1 - Math.min(n, 8) * .012) / .72)); c.style.opacity = from[n] ? cl(g / .12) : cl((g - .55) / .3); c.style.transform = `translate(${mix(a[0] - R2[0], b[0], k)}px,${mix(a[1] - R2[1], b[1], k)}px)`; c.style.width = mix(a[2], b[2], k) + 'px'; c.style.height = mix(a[3], b[3], k) + 'px'; c.style.setProperty('--sh', from[n] ? 1 - cl((k - .44) / .18) : 0); c.style.setProperty('--tt', from[n] ? cl((k - .62) / .2) : 1); c.style.setProperty('--z', from[n] ? Math.round(Math.abs(a[0] - R2[0] - b[0])) : 0); c.style.setProperty('--tw', b[2] - (W < 860 ? 20 : 24) + 'px'); }); }
  else if (flow) { flow = false; vs.classList.remove('flow'); V.els.forEach(c => { c.style.opacity = ''; }); V.show(view, true); }
  return mix(R0[1], R1[1], e);
};
function draw(now) {
  const dt = Math.min(.6, (now - last) / 1000); last = now; if (!still && scrollY > stage.offsetHeight) return;            // fuera de la vista no gasta batería
  sx += (px - sx) * (1 - Math.exp(-dt * 2.4)); const k = still ? 1 : born ? Math.min(1, (now - born) / 1900) : 0; let y = R0[1], want = beamX(W) + (W < 860 ? 0 : sx * W * .035);
  if (!still) {
    pos += (scrollY - pos) * (1 - Math.exp(-dt * 9)); if (Math.abs(scrollY - pos) < .5) pos = scrollY; g = cl(pos / (LEAD * HH)); const v = cl((pos - LEAD * HH) / (SPAN * HH)), n = Math.min(V.n - 1, v * V.n | 0);
    if (g < 1) { if (view) V.show(view = 0, true); } else if (n !== view) V.show(view = n);
    y = morph(); want = mix(want, W < 860 ? beamX(W) : R1[0] + V.hit(view) * R1[2], ease(cl((g - .1) / .76)));
  }
  bx = bx && !still ? bx + (want - bx) * (1 - Math.exp(-dt * 6)) : want; const l = parseFloat(win.style.left) || R0[0], w = parseFloat(win.style.width) || R0[2];
  beam.draw(bx, y, 1 - (1 - k) ** 2.2, now / 1000); win.style.setProperty('--bx', (bx - l) / w * 100 + '%'); if (!g) { if (!drag && !still && born) T = (T + dt * .8) % (END + .9); const t = T; T = Math.min(T, END); ui(); T = t; }
}
if (!still) {
  root.classList.add('trip'); stage.style.height = (1 + LEAD + SPAN) * 100 + 'svh'; V.pick = i => scrollTo({ top: HH * (LEAD + SPAN * (i + .5) / V.n) });
  const go = () => scrollTo({ top: HH * (LEAD + .05) }); document.addEventListener('click', e => { if (e.target.closest('a[href="#vistas"]')) { e.preventDefault(); history.replaceState(null, '', '#vistas'); go(); } }); if (location.hash === '#vistas') addEventListener('load', go);
}
size(); new ResizeObserver(size).observe(cv); document.fonts.ready.then(size); if (!still) requestAnimationFrame(function loop(n) { requestAnimationFrame(loop); if (!document.hidden) draw(n); });

/* ---- Carga: el logo se arma pluma por pluma y vuela a su lugar. Una vez por visita ---- */
(async () => {
  const show = () => { born = performance.now(); if (!still) T = 0; size(); }; let seen = false; try { seen = sessionStorage.getItem('hermes:hola'); sessionStorage.setItem('hermes:hola', 1); } catch { }
  if (still || seen) { await Promise.race([document.fonts.ready, wait(1500)]); root.classList.add('ready', 'logo-in'); return show(); }
  const el = document.createElement('div'); el.className = 'loader'; el.setAttribute('role', 'status'); el.setAttribute('aria-label', L('Cargando', 'Loading')); const M = LOGO.mark.split(/(?<=Z)/);
  el.innerHTML = `<div class="loader-bg"></div><div class="loader-in"><svg class="loader-logo" viewBox="0 0 1736 272" aria-hidden="true"><path class="ghost" d="${LOGO.mark}"/>${M.map(d => `<path class="fea" d="${d}"/>`).join('')}<svg x="460" y="0" width="1276" height="272" viewBox="460 0 1276 272" overflow="hidden">${LOGO.letters.map(([x, d]) => `<g transform="translate(${x})"><path class="ltr" fill-rule="evenodd" d="${d}"/></g>`).join('')}</svg></svg></div><i class="loader-bar"></i>`; document.body.append(el);
  const q = s => el.querySelector(s), all = s => [...el.querySelectorAll(s)], logo = q('.loader-logo'), bar = q('.loader-bar'), io = 'cubic-bezier(.65,0,.2,1)', out = 'cubic-bezier(.16,1,.3,1)', go = (n, k, d, e = out, delay = 0) => n.animate(k, { duration: d, easing: e, delay, fill: 'both' });
  go(logo, [{ transform: 'translateX(38%)' }, { transform: 'translateX(38%)' }], 1); all('.ltr').forEach(l => go(l, [{ transform: 'translateY(272px)' }, { transform: 'translateY(272px)' }], 1)); all('.fea').reverse().forEach((p, i) => go(p, [{ transform: 'translateX(-90px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 720, out, 100 + i * 170)); go(bar, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(.72)' }], 1000, 'cubic-bezier(.3,.6,.3,1)');
  await Promise.all([Promise.race([document.fonts.ready, wait(5000)]), wait(950)]); go(bar, [{ transform: 'scaleX(1)' }], 380); go(logo, [{ transform: 'translateX(38%)' }, { transform: 'none' }], 900, io); all('.ltr').forEach((l, i) => go(l, [{ transform: 'translateY(272px)' }, { transform: 'none' }], 780, out, 240 + i * 42)); await wait(1280);
  const t = document.querySelector('.head .logo svg').getBoundingClientRect(), a = logo.getBoundingClientRect(), box = q('.loader-in'), b = box.getBoundingClientRect(), s = t.width / a.width; box.style.transformOrigin = '0 0'; go(bar, [{ opacity: 1 }, { opacity: 0 }], 240, 'linear'); go(box, [{ transform: 'none' }, { transform: `translate(${t.left - b.left}px,${t.top - b.top}px) scale(${s})` }], 1000, 'cubic-bezier(.76,0,.18,1)'); go(q('.loader-bg'), [{ opacity: 1 }, { opacity: 0 }], 900, 'ease', 260); el.style.pointerEvents = 'none';
  await wait(420); show(); root.classList.add('ready'); await wait(640); root.classList.add('logo-in'); el.remove();
})();
})();
