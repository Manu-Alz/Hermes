/* La página debajo de la portada: las cinco vistas y el ejemplo de atraso */
(() => {
const { D, glyph, stName, esc } = H, $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)], T = D.today(); H.translate(); if (H.lang === 'en') document.title = 'Hermes: tasks, dates and progress in one place';
const lg = $('#lang'); lg.textContent = H.lang === 'es' ? 'EN' : 'ES'; lg.setAttribute('aria-label', H.lang === 'es' ? 'View in English' : 'Ver en español'); lg.onclick = () => H.setLang(H.lang === 'es' ? 'en' : 'es');
/* Precios: se ven cuando el cobro está andando. Las fechas son las de alguien que empieza hoy */
if (PLANS.on) {
  $$('[data-cost]').forEach(e => { e.hidden = false; }); $$('[data-price]').forEach(e => { e.textContent = PLANS.money(PLANS[e.dataset.price].price); }); $$('[data-plan]').forEach(a => { a.onclick = () => { try { localStorage.setItem('hermes:plan', a.dataset.plan); } catch { } }; });
  const end = T + PLANS.days; $('#days').innerHTML = [[L('Hoy', 'Today'), L('Ponés la tarjeta y empezás. No se cobra nada.', 'You add your card and start. Nothing is charged.')], [D.long(end - PLANS.warn), L('Te avisamos por mail que la semana está por terminar.', 'We email you that the week is about to end.')], [D.long(end), L('Se cobra el primer mes. Si cancelaste antes, no pagás.', 'The first month is charged. If you cancelled before, you pay nothing.')]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
}

if (LEGAL) $$('[data-legal]').forEach(e => { e.hidden = false; });

/* Si el enlace del mail cae acá, se sigue en la app */
if (/access_token=|error_description=/.test(location.hash)) location.replace('app/' + location.hash);
/* Si ya hay un equipo abierto en este navegador, el botón va directo a la app */
try { if (localStorage.getItem('hermes:team')) { const b = $('#enter'); b.textContent = L('Abrir Hermes', 'Open Hermes'); b.href = 'app/'; } } catch { }
$('#yr').textContent = new Date().getFullYear();
const past = () => document.documentElement.classList.toggle('past', scrollY > (document.documentElement.classList.contains('trip') ? $('#stage').offsetHeight - innerHeight : 0) + 40); addEventListener('scroll', past, { passive: true }); past();

/* ---- Cinco vistas ---- */
const Q = [
  ['board', L('Tablero', 'Board'), L('¿Qué falta?', 'What is left?'), L('Por hacer, en curso, en revisión o hecho. Arrastrás la tarea cuando avanza.', 'To do, in progress, in review or done. Drag the task when it moves.')],
  ['cal', L('Calendario', 'Calendar'), L('¿Cuándo vence?', 'When is it due?'), L('Cada tarea en su día. Si la fecha cambia, la arrastrás a otro.', 'Every task on its day. If the date changes, drag it to another one.')],
  ['gantt', 'Gantt', L('¿Qué va primero?', 'What comes first?'), L('Cuánto dura cada paso y cuál espera a cuál, hasta el día de la entrega.', 'How long each step takes and which one waits for which, up to delivery day.')],
  ['stats', L('Estadísticas', 'Stats'), L('¿Vamos bien?', 'Are we on track?'), L('La respuesta en una frase. Abajo, cuánto falta por día y qué tiene cada uno.', 'The answer in one sentence. Below, what is left each day and what each person has.')],
  ['act', L('Actividad', 'Activity'), L('¿Qué pasó hoy?', 'What happened today?'), L('Cada cambio aparece al momento: quién lo hizo, en qué tarea y a qué hora.', 'Every change shows up right away: who made it, on which task and at what time.')]];
const ICO = { board: '<path d="M4 5h4.5v14H4zM10 5h4.5v9H10zM16 5h4v6h-4z"/>', cal: '<path d="M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8"/>', gantt: '<path d="M4 6h9M8 12h9M12 18h8"/>', stats: '<path d="M5 20v-7M12 20V5M19 20v-11"/>', act: '<path d="M3 12h4l3-7 4 14 3-7h4"/>' };
/* El proyecto de muestra. w: quién · a y b: primer y último día, contando desde el lunes pasado · dep: a cuáles espera. Las primeras ocho son las que se ven en el celular */
const P = ['Ana', 'Bruno', 'Carla'], M = (es, en, st, w, a, b, ve, vn, t, dep = []) => ({ title: L(es, en), st, w, a, b, v: L(ve, vn), t, dep });
const TS = [M('Definir el mensaje', 'Settle the message', 'done', 0, 0, 2, 'terminó', 'finished', '10:15'), M('Juntar las capturas', 'Gather screenshots', 'done', 1, 2, 4, 'terminó', 'finished', '10:52'), M('Escribir la página', 'Write the page', 'review', 2, 7, 11, 'mandó a revisión', 'sent to review', '14:20', [0]), M('Diseñar la página', 'Design the page', 'doing', 0, 7, 14, 'empezó', 'started', '11:30', [10]), M('Grabar la demo', 'Record the demo', 'doing', 1, 7, 16, 'comentó en', 'commented on', '13:05', [1]), M('Revisar con el cliente', 'Review with the client', 'todo', 2, 17, 18, 'le puso fecha a', 'set a date for', '14:41', [3]), M('Hacer correcciones', 'Make the changes', 'todo', 0, 21, 22, 'sumó', 'added', '15:02', [5]), M('Preparar los mails', 'Prepare the emails', 'todo', 1, 17, 23, 'corrió', 'moved', '15:10'), M('Revisar los legales', 'Check the legal text', 'review', 0, 4, 11, 'mandó a revisión', 'sent to review', '12:40'), M('Armar el formulario', 'Build the form', 'doing', 2, 4, 15, 'empezó', 'started', '12:10'), M('Elegir las fotos', 'Pick the photos', 'done', 2, 1, 4, 'terminó', 'finished', '09:48'), M('Conectar el dominio', 'Connect the domain', 'todo', 2, 23, 24, 'sumó', 'added', '15:24', [6])];
const A0 = T - D.dow(T) - 7, NOW = 7 + Math.min(4, D.dow(T)), DUE = 25, ROWS = [0, 10, 1, 9, 8, 2, 3, 4, 5, 7, 6, 11], TIMES = TS.map((_, i) => i).sort((x, y) => TS[x].t < TS[y].t ? 1 : -1), stage = $('#vs'), few = m => m ? 8 : TS.length;
$('#mts').innerHTML = TS.map((t, i) => `<div class="mt" style="--n:${i};--pr:${t.st === 'done' ? 100 : t.st === 'todo' ? 0 : Math.min(100, (NOW + .5 - t.a) / (t.b - t.a + 1) * 100)}%">${glyph(t.st)}<small>${P[t.w]} ${t.v}</small><span class="tt">${t.title}</span><span class="av">${H.ini(P[t.w])}</span><em class="du">${D.short(A0 + t.b)}</em><em class="sn">${stName(t.st)}</em><time>${t.t}</time><i class="sh"></i></div>`).join('');
$('#lays').innerHTML = Q.map(q => `<div class="lay" data-l="${q[0]}"></div>`).join(''); const els = $$('.mt');
$('#says').innerHTML = Q.map(q => `<div class="say"><h3>${q[2]}</h3><p>${q[3]}</p></div>`).join('');
$('#vtabs').innerHTML = '<i class="pill"></i>' + Q.map((q, i) => `<button type="button" data-i="${i}" aria-label="${q[1]}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICO[q[0]]}</svg><span>${q[1]}</span></button>`).join('');
$('#fdue').textContent = L('Entrega ', 'Due ') + D.short(A0 + DUE); $('#fppl').innerHTML = P.map(p => `<span class="av">${H.ini(p)}</span>`).join('');
const px = (x, y, w, h) => `left:${x}px;top:${y}px;${w == null ? '' : `width:${w}px;`}${h == null ? '' : `height:${h}px;`}`, cap = s => s[0].toUpperCase() + s.slice(1), line = (x, y, w, h, c = '') => `<i class="hl ${c}" style="${px(x, y, w, h)}"></i>`;
/* Cada vista dice dónde va cada tarea [x, y, ancho, alto, clase, variables] y qué se dibuja atrás. Sin lugar, no se ve */
const LAY = {
  board(W, H0, m) {
    const st = ['todo', 'doing', 'review', 'done'], cw = W / (m ? 2 : 4), ch = m ? H0 / 2 : H0, hd = m ? 38 : 48, g = m ? 8 : 12, h = m ? Math.min(54, (ch - hd - 4) / 3 - 6) : Math.min(88, (ch - hd - 52) / 4 - 8), at = i => m ? [i % 2 * cw, (i >> 1) * ch] : [i * cw, 0], n = {}, spot = TS.map((t, k) => { if (k >= few(m)) return null; const [x, y] = at(st.indexOf(t.st)), c = n[t.st] = (n[t.st] ?? -1) + 1; return [x + g, y + hd + c * (h + (m ? 6 : 8)), cw - g * 2, h]; });
    return { bg: st.map((s, i) => { const [x, y] = at(i), c = (n[s] ?? -1) + 1; return `<span class="t" style="${px(x + g, y, cw - g * 2, hd)}">${glyph(s)}${stName(s)}<small>${c}</small></span>${m ? '' : `<span class="t add" style="${px(x + g, hd + c * (h + 8), cw - g * 2, 32)}">+ ${L('Agregar tarea', 'Add task')}</span>`}`; }).join('') + (m ? line(cw, 0, 1, H0) + line(0, ch, W, 1) : [1, 2, 3].map(i => line(i * cw, 0, 1, H0)).join('')), at: spot };
  },
  cal(W, H0, m) {
    const t = m ? 34 : 40, w = W / 7, h = (H0 - t) / 4, big = h >= 112, two = !m && h >= 92, k = big ? 38 : two ? 30 : 24, dy = big ? 34 : 30, gp = big ? 4 : 3, n = {}; let b = '';
    for (let i = 0; i < 28; i++) { const x = i % 7 * w, y = t + (i / 7 | 0) * h; if (i % 7 > 4) b += `<i class="we" style="${px(x, y, w, h)}"></i>`; if (i === DUE) b += `<i class="goal" style="${px(x, y, w, h)}"></i><span class="t end" style="${m ? px(x, y + 32, w, 20) : px(x + 12, y + 34, w, 20)}">${L('Entrega', 'Due')}</span>`; b += `<span class="t d${i === NOW ? ' now' : i < NOW ? ' old' : ''}${m || i === NOW ? '' : ' lt'}" style="${m ? px(x + w / 2 - 12, y + 6, 24, 22) : i === NOW ? px(x + 6, y + 7, 24, 22) : px(x + 12, y + 7, 24, 22)}">${D.num(A0 + i)}</span>`; }
    for (let i = 0; i < 7; i++) b += `<span class="t q${m ? ' mid' : ''}" style="${px(i * w + (m ? 0 : 12), 0, w, t)}">${cap(D.wd(A0 + i))}</span>` + (i ? line(i * w, t, 1, H0) : ''); for (let i = 0; i < 4; i++) b += line(0, t + i * h, W, 1);
    return { bg: b, at: TS.map((q, j) => { if (j >= few(m)) return null; const x = q.b % 7 * w, y = t + (q.b / 7 | 0) * h, c = n[q.b] = (n[q.b] ?? -1) + 1; return m ? [x + w / 2 - 12, y + 32 + c * 26, 24, 24] : [x + 6, y + dy + c * (k + gp), w - 11, k, two ? big ? 'two' : 'two tight' : '']; }) };
  },
  gantt(W, H0, m) {
    const l = m ? 12 : 208, d = (W - l - (m ? 12 : 20)) / 27, t = m ? 40 : 52, row = ROWS.filter(i => i < few(m)), r = (H0 - t - 8) / row.length, h = m ? Math.min(24, r - 14) : Math.min(20, r - 12), X = n => l + n * d, Y = i => t + 4 + (row.indexOf(i) + .5) * r; let b = '';
    for (let i = 0; i < 4; i++) b += `<i class="we" style="${px(X(i * 7 + 5), t, Math.min(d * 2, W - X(i * 7 + 5)), H0 - t)}"></i>`;
    if (m) [0, 7, 14].forEach(i => { b += `<span class="t q" style="${px(X(i), 0, 60, t)}">${D.short(A0 + i)}</span>`; }); else for (let i = 0; i < 27; i++) if (d > 19 || i === NOW || i === DUE || i % 7 === 0 && Math.abs(i - NOW) > 1) b += `<span class="t d g${i === NOW ? ' now' : i === DUE ? ' due' : D.off(A0 + i) || i < NOW ? ' old' : ''}" style="${px(X(i + .5) - 11, 15, 22, 22)}">${D.num(A0 + i)}</span>`;
    b += line(0, t - 1, W, 1) + row.slice(1).map((_, i) => line(0, t + 4 + (i + 1) * r, W, 1, 'f')).join('') + (m ? '' : line(l - 12, 0, 1, H0));
    if (!m) b += `<svg class="dep" width="${W}" height="${H0}">${TS.flatMap((q, i) => q.dep.map(j => { const x = X(TS[j].b + 1), y = Y(j), u = X(q.a), v = Y(i), k = Math.min(x + 7, u - 5); return `<path d="M${x} ${y}H${k - 4}q4 0 4 ${v > y ? 4 : -4}V${v + (v > y ? -4 : 4)}q0 ${v > y ? 4 : -4} 4 ${v > y ? 4 : -4}H${u - 1}"/><path d="M${u - 4.5} ${v - 3}l3.5 3-3.5 3"/>`; })).join('')}</svg>`;
    b += `<i class="tl" style="${px(X(NOW + .5), t, 1, H0 - t)}"></i><i class="fl" style="${px(X(DUE + 1) - 1, t, 2, H0 - t)}"></i>` + (m ? `<span class="t end" style="right:${W - X(DUE + 1)}px;top:0;height:${t}px">${L('Entrega', 'Due')}</span>` : `<span class="t q" style="${px(20, 0, 150, t)}">${L('Tarea', 'Task')}</span>`);
    return { bg: b, at: TS.map((q, i) => i >= few(m) ? null : [X(q.a), Y(i) - h / 2, (q.b - q.a + 1) * d, h, m && q.b > 16 ? 'lf' : '', `--lx:${20 - X(q.a)}px`]) };
  },
  /* La frase, lo que falta día a día y, abajo, las tareas de cada uno como tramos de una barra */
  stats(W, H0, m) {
    const p = m ? 16 : 28, all = TS.slice(0, few(m)), N = all.length, k = all.filter(t => t.st !== 'done').length, r = m ? 34 : 40, foot = m ? 42 : 54, y1 = H0 - r * 3 - foot - (m ? 40 : 52), y0 = m ? 94 : 100, x0 = p + 22, w = W - x0 - p, X = n => x0 + n / DUE * w, Y = n => y1 - n / N * (y1 - y0), rem = n => N - all.filter(t => (n <= NOW ? t.st === 'done' : true) && t.b <= n).length, pts = (a, b) => { let o = []; for (let i = a; i <= b; i++) o.push(`${X(i).toFixed(1)} ${Y(rem(i)).toFixed(1)}`); return o.join('L'); }, nm = m ? 62 : 118, bw = W - p * 2 - nm - (m ? 0 : 150), sg = bw / 5, c = {};
    const y = i => H0 - foot - (3 - i) * r, mine = i => all.filter(t => t.w === i), so = ['done', 'review', 'doing', 'todo'], ord = P.map((_, i) => mine(i).sort((a, b) => so.indexOf(a.st) - so.indexOf(b.st)));
    return {
      bg: `<p class="big" style="${px(p, m ? 14 : 24, W - p * 2)}">${L('Vienen al día.', 'You are on schedule.')} <span>${L(`Faltan ${k} tareas y quedan ${DUE - NOW} días.`, `${k} tasks and ${DUE - NOW} days left.`)}</span></p><svg class="plot" width="${W}" height="${H0}"><defs><linearGradient id="ar" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ff5c22" stop-opacity=".11"/><stop offset="1" stop-color="#ff5c22" stop-opacity="0"/></linearGradient></defs>${[0, 4, 8, 12].filter(v => v <= N).map(v => `<path class="gr" d="M${x0} ${Y(v)}H${W - p}"/><text x="${p}" y="${Y(v) + 4}">${v}</text>`).join('')}${[0, 7, 14, 21].map(v => `<text x="${X(v)}" y="${y1 + 20}">${D.short(A0 + v)}</text>`).join('')}<path d="M${X(0)} ${y1}L${pts(0, NOW)}L${X(NOW)} ${y1}Z" fill="url(#ar)"/><path class="pl" d="M${pts(NOW, DUE)}"/><path class="re" d="M${pts(0, NOW)}"/><circle cx="${X(NOW)}" cy="${Y(k)}" r="7" fill="#0f0f0e"/><circle cx="${X(NOW)}" cy="${Y(k)}" r="4" fill="#fff"/><text class="on" x="${X(NOW) + 14}" y="${Y(k) - 8}">${L(`Hoy faltan ${k}`, `${k} left today`)}</text><circle cx="${X(DUE)}" cy="${y1}" r="3.5" fill="#0f0f0e" stroke="#c9c8c6" stroke-width="1.5"/><text class="on" text-anchor="end" x="${X(DUE)}" y="${y1 - 22}">${L('Entrega', 'Due')}</text></svg>` + `<span class="t key" style="${px(p, H0 - (m ? 34 : 44), m ? W - p * 2 : null, 20)}">${so.map(s => `<span><i class="${s}"></i>${stName(s)}</span>`).join('')}</span>` + line(p, y(0) - (m ? 6 : 10), W - p * 2, 1) + P.map((q, i) => `<span class="t who" style="${px(p, y(i), nm, r)}">${q}</span>${m ? '' : `<span class="t num" style="${px(W - p - 140, y(i), 140, r)}">${L(`${ord[i].filter(t => t.st === 'done').length} de ${ord[i].length} hechas`, `${ord[i].filter(t => t.st === 'done').length} of ${ord[i].length} done`)}</span>`}`).join(''),
      at: TS.map((t, i) => i >= N ? null : [p + nm + ord[t.w].indexOf(t) * sg, y(t.w) + r / 2 - 5, sg - 3, 10])
    };
  },
  act(W, H0, m) { const p = m ? 14 : 24, t = m ? 36 : 44, n = Math.min(m ? 8 : 12, Math.floor((H0 - t - 4) / (m ? 50 : 48))), r = (H0 - t - 4) / n, o = TIMES.filter(i => i < few(m)); return { bg: `<i class="fresh" style="${px(0, t, W, r)}"></i><span class="t" style="${px(p, 0, 90, t)}">${L('Hoy', 'Today')}</span>${line(p + 13, t + r / 2, 1, (n - 1) * r)}${line(0, t - 1, W, 1)}`, at: TS.map((_, i) => { const k = o.indexOf(i); return k < 0 || k >= n ? null : [p, t + k * r, W - p * 2, r]; }) }; }
};
let cur = -1; const show = (i, force) => {
  if (i === cur && !force) return; const first = cur < 0 || force; cur = i; const v = Q[i][0], W = stage.clientWidth, H0 = stage.clientHeight, m = W < 560; if (!W) return; const l = LAY[v](W, H0, m); stage.dataset.v = v; if (first) els.forEach(e => { e.style.transition = 'none'; });
  $$('.lay').forEach(e => { const on = e.dataset.l === v; e.classList.toggle('on', on); if (on) e.innerHTML = l.bg; });
  els.forEach((e, n) => { if (!l.at[n]) { e.className = 'mt off'; return; } const [x, y, w, h, c, s] = l.at[n]; e.className = `mt s-${TS[n].st} ${c || ''}`; void e.offsetWidth; if (!first) e.classList.add('sw'); e.style.setProperty('--lx', s ? s.slice(5) : '0px'); e.style.transform = `translate(${x}px,${y}px)`; e.style.width = w + 'px'; e.style.height = h + 'px'; }); if (first) { void stage.offsetWidth; els.forEach(e => { e.style.transition = ''; }); }
  $$('.say').forEach((e, n) => { e.classList.toggle('on', n === i); e.classList.toggle('up', n < i); }); const b = $$('#vtabs button'); b.forEach((e, n) => e.setAttribute('aria-pressed', n === i)); const q = $('#vtabs .pill'); q.style.transform = `translateX(${b[i].offsetLeft}px)`; q.style.width = b[i].offsetWidth + 'px';
};
/* La portada decide qué vista toca según el scroll. Sin movimiento, se cambia tocando */
window.Vistas = { n: 5, show, els, pick: show, spots: () => LAY.board(stage.clientWidth, stage.clientHeight, stage.clientWidth < 560).at,
  /* dónde cae el rayo en cada vista, de 0 a 1: lo que está en curso, hoy, hoy, hoy, lo último que pasó */
  hit: i => { const W = stage.clientWidth || 1; return [.375, Math.max(.22, (NOW % 7 + .5) / 7), (208 + (NOW + .5) * (W - 228) / 27) / W, (50 + NOW / DUE * (W - 78)) / W, .5][i]; } };
show(0, true); new ResizeObserver(() => show(cur, true)).observe(stage); document.fonts.ready.then(() => show(cur, true)); $$('#vtabs button').forEach(b => { b.onclick = e => { Vistas.pick(+b.dataset.i); if (e.detail) b.blur(); }; });

/* ---- Un atraso, con la misma cuenta que usa la app. Se arrastra el final de la primera barra ---- */
const B0 = T + 7 - D.dow(T), S0 = [['t', L('Textos', 'Copy'), 0, 3], ['f', L('Fotos', 'Photos'), 1, 8], ['d', L('Diseño', 'Design'), 4, 9, 't'], ['p', L('Programación', 'Build'), 10, 16, 'd'], ['r', L('Revisión', 'Review'), 17, 18, 'p'], ['e', L('Entrega', 'Delivery'), 21, 21, 'r']].map(([id, n, a, b, d]) => ({ id, n, s: D.next(B0 + a), e: D.next(B0 + b), dep: d ? [d] : [], st: 'todo' })), N = 33, MAX = 8;
$('#slip').style.setProperty('--N', N); $('#wk').innerHTML = [0, 7, 14, 21, 28].map(i => `<span style="--a:${i}">${D.short(B0 + i)}</span><i style="--a:${i + 5}"></i>`).join('');
$('#mini').innerHTML = S0.map((t, i) => `<div class="mr"><span>${t.n}</span><div class="ml"><i class="gh" style="--a:${t.s - B0};--w:${t.e - t.s + 1}"></i><i class="b" data-m="${t.id}"></i>${i ? '' : `<b class="tag" id="tag"></b><input type="range" id="k" min="0" max="${MAX}" step="1" value="0" style="--a:${t.e - B0 + 1};--w:${MAX}" aria-label="${L('Atraso de los textos', 'Copy delay')}">`}</div></div>`).join('');
let was0 = 0, end0 = 0; const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches, k = $('#k'), slip = () => {
  const S0e = S0[0].e; let n = +k.value; while (D.off(S0e + n)) n += n < was0 ? -1 : 1; was0 = n; k.value = n;   // no se queda en un fin de semana
  const c = JSON.parse(JSON.stringify(S0)), t = c[0]; t.e += n; const late = D.work(S0e + 1, t.e), mv = H.cascade(c, 't'), end = c.at(-1).e, was = S0.at(-1).e, dd = v => L(v === 1 ? '1 día' : v + ' días', v === 1 ? '1 day' : v + ' days');
  c.forEach((q, i) => { const b = $(`[data-m="${q.id}"]`), z = D.work(q.s, q.e); b.style.setProperty('--a', q.s - B0); b.style.setProperty('--w', q.e - q.s + 1); b.className = 'b' + (i === 0 ? ' src' : q.id === 'e' ? ' end' : mv.has(q.id) ? ' mv' : ''); b.textContent = q.id === 'e' || z < 3 && innerWidth < 1200 ? '' : z + ' d'; if (!i) b.style.setProperty('--ok', (S0e - S0[0].s + 1) / (q.e - q.s + 1) * 100 + '%'); });
  $('#slip').style.setProperty('--a', end - B0); $('#tag').style.setProperty('--a', t.e - B0 + 1); $('#tag').textContent = n ? '+' + dd(late) : L('Arrastrá', 'Drag'); k.setAttribute('aria-valuetext', n ? L(`${dd(late)} de atraso`, `${dd(late)} late`) : L('A tiempo', 'On time'));
  const gap = D.work(was + 1, end), row = (a, b, h) => `<div><dt>${a}</dt><dd${h ? ' class="hot"' : ''}>${b}</dd></div>`;
  $('#res').innerHTML = `<p>${L('La entrega cae el', 'Delivery lands on')}</p><strong><span>${D.short(end)}</span></strong><dl>${row(L('Los textos', 'The copy'), n ? '+' + dd(late) : L('A tiempo', 'On time'), n)}${row(L('Pasos que se corrieron', 'Steps that moved'), mv.size)}${row(L('La entrega', 'Delivery'), gap ? '+' + dd(gap) : L('En fecha', 'On time'), gap)}</dl>`;
  if (end0 && end !== end0 && !quiet) $('#res strong span').animate([{ transform: `translateY(${end > end0 ? 90 : -90}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 620, easing: 'cubic-bezier(.16,1,.3,1)' }); end0 = end;   // la fecha entra desde el lado hacia el que se corrió
};
/* El mismo rayo de la portada, sobre el día de la entrega. Solo gasta batería mientras se ve */
{ const cv = $('#ray'), b = Beam(cv), box = $('#slip'); let on = false, t0 = 0;
  const paint = n => { const c = cv.getBoundingClientRect(), s = box.getBoundingClientRect(), f = $('.fall').getBoundingClientRect(), x = f.left + f.width / 2; b.draw(x - c.left, s.top - c.top, quiet ? 1 : 1 - (1 - Math.min(1, (n - t0) / 1500)) ** 2.2, n / 1000); box.style.setProperty('--bx', x - s.left + 'px'); }, run = n => { if (!on) return; if (!document.hidden) paint(n); requestAnimationFrame(run); };
  b.size(); new ResizeObserver(() => { b.size(); paint(performance.now()); }).observe(cv); if (quiet) { k.addEventListener('input', () => setTimeout(() => paint(9e3), 40)); setTimeout(() => paint(9e3), 60); } else new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) { t0 ||= performance.now() + 200; requestAnimationFrame(run); } }, { threshold: .15 }).observe(box); }
/* Al llegar, se atrasa solo una vez para que se entienda. Si alguien lo toca antes, no */
let own = false; ['pointerdown', 'keydown'].forEach(e => k.addEventListener(e, () => { own = true; })); k.oninput = slip; slip(); const demo = () => { if (!own) { k.value = 5; slip(); } };
if (quiet) demo(); else new IntersectionObserver(([x], o) => { if (x.isIntersecting) { o.disconnect(); setTimeout(demo, 700); } }, { threshold: .7 }).observe($('#mini'));

/* ---- Preguntas: se abre una por vez. La altura se anima y, si se toca a mitad de camino, sigue desde donde está ---- */
const qs = $$('.qa details'), curve = 'cubic-bezier(.22,1,.36,1)'; qs.forEach(d => {
  const [s, p] = d.children, box = document.createElement('div'); box.className = 'an'; p.replaceWith(box); box.append(p); s.innerHTML = `<span>${s.innerHTML}</span><i aria-hidden="true"></i>`; d.classList.toggle('o', d.open);
  s.onclick = e => { e.preventDefault(); const on = !d.classList.contains('o'); if (on) qs.forEach(q => q !== d && q.classList.contains('o') && fold(q, false)); fold(d, on); };
});
function fold(d, on) {
  const box = d.lastElementChild, p = box.firstElementChild, h = d.open ? box.getBoundingClientRect().height : 0; d.classList.toggle('o', on); d.an?.cancel(); d.tx?.cancel(); if (quiet) { d.open = on; return; }
  d.open = true; d.an = box.animate({ height: [h + 'px', on ? p.offsetHeight + 'px' : '0px'] }, { duration: on ? 620 : 460, easing: curve }); d.an.onfinish = () => { d.open = on; d.tx.cancel(); };
  d.tx = p.animate(on ? { opacity: [0, 1], transform: ['translateY(-14px)', 'none'], filter: ['blur(5px)', 'blur(0)'] } : { opacity: [1, 0] }, { duration: on ? 540 : 260, easing: curve, delay: on ? 70 : 0, fill: 'both' });
}
/* ---- Al llegar a cada parte ---- */
if (!quiet) {
  $$('.ttl').forEach(t => { t.innerHTML = t.textContent.trim().split(/\s+/).map((w, i) => `<span class="w"><i style="--i:${i}">${esc(w)}</i></span>`).join(' '); });
  [$('.reel .under'), $('.delay .under')].forEach(e => { e.classList.add('rv'); e.style.setProperty('--i', 5); }); $('#reel').classList.add('rv'); $$('.cost .under,.pay>*').forEach((e, i) => { e.classList.add('rv'); e.style.setProperty('--i', i ? i - 1 : 5); }); [...$$('.mr'), ...qs].forEach((e, i) => { e.classList.add('rv'); e.style.setProperty('--i', e.matches('details') ? qs.indexOf(e) + 1 : i); });
  const io = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { io.unobserve(x.target); x.target.classList.add('seen'); } }), { threshold: .15, rootMargin: '0px 0px -8% 0px' }); [$('.reel .ttl'), $('.reel .under'), $('#reel'), $('.delay .ttl'), $('.delay .under'), $('#mini'), $('.cost .ttl'), $('.cost .under'), $('.pay'), $('.faq .ttl'), $('.qa')].forEach(e => io.observe(e));
}
/* En qué parte de la página estamos: lo marca el menú */
{ const links = $$('.head nav a[href^="#"]').map(a => [a, $(a.getAttribute('href'))]), mark = () => { const y = innerHeight * .45, trip = document.documentElement.classList.contains('trip'); links.forEach(([a, e]) => { const r = e.getBoundingClientRect(), on = r.top < y && r.bottom > y && (e.id !== 'vistas' || !trip || scrollY > innerHeight * .7); a.classList.toggle('at', on); on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }); }; addEventListener('scroll', mark, { passive: true }); mark(); }
})();
