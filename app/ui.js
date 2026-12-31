/* Estado en memoria, cambios con deshacer, arrastre con mouse y dedo */
const { D, ST, stName, glyph, esc, ini, cascade, reaches } = H, $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const ICON = { board: '<path d="M4 5h4.5v14H4zM10 5h4.5v9H10zM16 5h4v6h-4z"/>', cal: '<path d="M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8"/>', gantt: '<path d="M4 6h9M8 12h9M12 18h8"/>', stats: '<path d="M5 20v-7M12 20V5M19 20v-11"/>', act: '<path d="M3 12h4l3-7 4 14 3-7h4"/>', left: '<path d="m14.5 6-6 6 6 6"/>', right: '<path d="m9.5 6 6 6-6 6"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>', flag: '<path d="M6 21V4h11l-2.5 4L17 12H6"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', bin: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', send: '<path d="M5 12h14M12.5 5.5 19 12l-6.5 6.5"/>', bang: '<path d="M12 5v9M12 18.5v.01" stroke-width="2.4"/>', people: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 19.5c.6-3.4 3.200-5 6.500-5s5.900 1.600 6.500 5M16 5.300a3.500 3.500 0 0 1 0 6.400M18 14.900c2 .6 3.200 2.200 3.500 4.600"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>', help: '<circle cx="12" cy="12" r="8.500"/><path d="M9.700 9.700a2.400 2.400 0 1 1 3.500 2.100c-.8.45-1.200.9-1.200 1.800M12 16.400v.01"/>', undo: '<path d="M8.500 5 4 9.500 8.500 14M4.500 9.500H14a5.500 5.500 0 0 1 0 11h-3"/>', swap: '<path d="M4 8.500h15M15.500 5 19 8.500 15.500 12M20 15.500H5M8.500 12 5 15.500 8.500 19"/>', down: '<path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M5 20h14"/>', up: '<path d="M12 15V4M7.500 8.500 12 4l4.500 4.500M5 20h14"/>', globe: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>' };
const ic = (n, c = 'ic') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
let S = H.blank(), undoStack = [];
const ui = { view: 'board', q: '', who: null, quick: 'all', month: 0, day: D.today(), zoom: 'w' };
const VIEWS = {};
const person = i => S.people.find(p => p.id === i), project = i => S.projects.find(p => p.id === i), task = i => S.tasks.find(t => t.id === i);
const av = (i, t) => { const p = person(i); return p ? `<span class="av${i === S.me ? ' me' : ''}" title="${esc(p.name)}">${esc(ini(p.name))}</span>` : t ? '' : `<span class="av none" title="${L('Sin responsable', 'No one yet')}">?</span>`; };
const late = t => t.st !== 'done' && t.st !== 'idea' && t.e != null && t.e < D.today();
const days = n => L(n === 1 ? '1 día' : n + ' días', n === 1 ? '1 day' : n + ' days');
/* Una fecha dicha como la diría una persona */
function when(t) { if (t.e == null) return ''; const k = t.e - D.today(); if (t.st === 'done') return D.short(t.d ?? t.e); if (k < 0) return L(`${days(-k)} tarde`, `${days(-k)} late`); return k === 0 ? L('Vence hoy', 'Due today') : k === 1 ? L('Vence mañana', 'Due tomorrow') : D.short(t.e); }
/* Lo que se ve: proyecto, persona y búsqueda valen para todas las vistas */
const shown = (o = {}) => { const q = ui.q.trim().toLowerCase(); return S.tasks.filter(t => (S.cur === 'all' || t.p === S.cur) && (!ui.who || t.who === ui.who) && (!q || o.all || (t.title + ' ' + t.note).toLowerCase().includes(q))); };

/* ---- Cambios: se guarda una foto antes, así todo se puede deshacer ---- */
const snap = () => JSON.stringify(S);
const entry = (k, t, x = {}) => ({ id: H.id(), at: Date.now(), who: S.me, k, id2: t?.id || '', t: t?.title || '', p: t?.p || '', ...x });
function commit(fn, o = {}) {
  const before = snap(), logs = fn(S) || []; if (snap() === before && !logs.length) return false;
  S.log.unshift(...logs); S.log.length = Math.min(S.log.length, 400); undoStack.push(Cloud.push()); if (undoStack.length > 40) undoStack.shift();
  if (!H.save(S)) toast(L('No se pudo guardar: el navegador no deja usar su memoria.', 'Could not save: the browser is blocking its storage.'));
  draw({ flip: true }); if (o.say) toast(o.say, true); return true;
}
function undo() { $('#toasts').innerHTML = ''; const p = undoStack.pop(); if (!p) return toast(L('No hay nada para deshacer.', 'Nothing to undo.')); const n = Cloud.revert(p); if ($('#dlg').open) closeDlg(); draw({ flip: true }); toast(n ? L('Deshecho, menos lo que otra persona ya cambió.', 'Undone, except what someone else already changed.') : L('Listo, quedó como estaba.', 'Done, back to how it was.')); }
function toast(msg, canUndo) {
  const b = document.createElement('div'); b.className = 'toast'; b.innerHTML = `<span>${esc(msg)}</span>${canUndo ? `<button type="button">${L('Deshacer', 'Undo')}</button>` : ''}`; const box = $('#toasts'); if ($('#dlg').open) $('#dlg').append(box); if (canUndo) box.innerHTML = ''; while (box.children.length > 1) box.firstChild.remove(); box.append(b);
  const bye = () => { b.classList.add('bye'); setTimeout(() => b.remove(), 250); }; if (canUndo) $('button', b).onclick = () => { b.remove(); undo(); }; setTimeout(bye, canUndo ? 7000 : 4000);
}
/* Cambiar el estado de una tarea, con su fecha de cierre */
function setState(t, st) { if (t.st === st) return []; const a = t.st; t.st = st; t.d = st === 'done' ? D.today() : null; return [entry('st', t, { a, b: st })]; }
/* Mover fechas y correr lo que depende */
function setDates(t, s, e) { if (t.s === s && t.e === e) return { logs: [], n: 0 }; t.s = s; t.e = e; const n = e == null ? 0 : cascade(S.tasks, t.id).size; return { logs: [entry('date', t, { b: e, a: n })], n }; }
const sayDates = (t, n) => (t.e == null ? L('Quedó sin fecha.', 'It has no date now.') : L(`Ahora termina el ${D.long(t.e)}.`, `Now ends on ${D.long(t.e)}.`)) + (n ? ' ' + L(n === 1 ? 'Se corrió 1 paso que dependía.' : `Se corrieron ${n} pasos que dependían.`, n === 1 ? 'Moved 1 step that depended on it.' : `Moved ${n} steps that depended on it.`) : '');

/* ---- Dibujar. Las tarjetas viajan desde donde estaban ---- */
const still = matchMedia('(prefers-reduced-motion: reduce)');
function draw(o = {}) {
  const v = $('#view'), old = new Map(); if (o.flip && !still.matches) $$('[data-flip]', v).forEach(e => old.set(e.dataset.flip, e.getBoundingClientRect()));
  const keep = $$('[data-keep]').map(e => [e.dataset.keep, e.scrollLeft, e.scrollTop]), foc = document.activeElement?.dataset?.focus;
  shell(); v.className = 'v-' + ui.view; v.innerHTML = VIEWS[ui.view].html(); VIEWS[ui.view].after?.(v, o);
  if (!o.fresh) keep.forEach(([k, x, y]) => { const e = $(`[data-keep="${k}"]`); if (e) { e.scrollLeft = x; e.scrollTop = y; } });
  if (foc && !$('#dlg').open) $(`[data-focus="${CSS.escape(foc)}"]`, v)?.focus({ preventScroll: true });
  if (o.swap && !still.matches) $$(':scope>*', v).forEach(e => e.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.16,1,.3,1)' }));
  if (old.size) $$('[data-flip]', v).forEach(e => { const a = old.get(e.dataset.flip), b = e.getBoundingClientRect(); if (!a) return e.animate([{ opacity: 0, transform: 'translateY(6px)' }, {}], { duration: 260, easing: 'ease-out' }); const x = a.left - b.left, y = a.top - b.top; if (Math.abs(x) + Math.abs(y) > 2) e.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' }); });
}
const TABS = [['board', L('Tablero', 'Board')], ['cal', L('Calendario', 'Calendar')], ['gantt', 'Gantt'], ['stats', L('Estadísticas', 'Stats')], ['act', L('Actividad', 'Activity')]];
function go(v) { if (!VIEWS[v]) v = 'board'; $('#view').scrollTop = 0; ui.view = v; history.replaceState(null, '', '#' + v); draw({ fresh: true, swap: true }); scrollTo(0, 0); }
/* Fila de personas para filtrar, común a las vistas */
const peopleBar = () => S.people.length < 2 ? '' : `<div class="ppl" role="group" aria-label="${L('Filtrar por persona', 'Filter by person')}">${S.people.map(p => `<button type="button" data-who="${esc(p.id)}" aria-pressed="${ui.who === p.id}" aria-label="${esc(p.name)}">${av(p.id)}</button>`).join('')}${ui.who ? `<span>${esc(person(ui.who)?.name)}</span>` : ''}</div>`;
const headBar = (h, right = '') => `<div class="bar"><h1>${h}</h1><div class="bar-r">${right}${peopleBar()}</div></div>`;
const empty = () => S.projects.length ? '' : `<div class="empty"><h2>${L('¿Qué tenés que entregar?', 'What do you need to deliver?')}</h2><p>${L('Poné un nombre y una fecha. Hermes te arma los pasos para llegar.', 'Give it a name and a date. Hermes lays out the steps to get there.')}</p><div><button class="btn go" data-act="newproj">${L('Crear un proyecto', 'Create a project')}</button><button class="btn" data-act="guide">${L('Ver cómo se usa', 'See how it works')}</button></div></div>`;

/* ---- Arrastre: con mouse arranca al mover; con el dedo, al mantener apretado (así se puede deslizar la página) ---- */
let dragging = false, justDragged = 0;
document.addEventListener('touchmove', e => { if (dragging) e.preventDefault(); }, { passive: false });
document.addEventListener('click', e => { if (Date.now() - justDragged < 80) { e.preventDefault(); e.stopPropagation(); } }, true);
function drag(e, h) {
  if (e.button || dragging) return; const x0 = e.clientX, y0 = e.clientY, touch = e.pointerType !== 'mouse'; let on = false, tm = 0, last = e;
  const begin = () => { on = dragging = true; document.body.classList.add('dragging'); getSelection()?.removeAllRanges(); if (touch) navigator.vibrate?.(12); h.start?.(last); };
  const move = v => { if (v.pointerId !== e.pointerId) return; last = v; if (!on) { const m = Math.hypot(v.clientX - x0, v.clientY - y0); if (touch) { if (m > 9) off(); return; } if (m < 4) return; begin(); } h.move(v, v.clientX - x0, v.clientY - y0); };
  const off = () => { clearTimeout(tm); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); removeEventListener('keydown', key, true); document.body.classList.remove('dragging'); dragging = false; };
  const up = v => { if (v.pointerId !== e.pointerId) return; const was = on; off(); if (was) { justDragged = Date.now(); h.end(v, true); } }, cancel = () => { const was = on; off(); if (was) h.end(last, false); }, key = k => { if (k.key === 'Escape' && on) { k.stopPropagation(); justDragged = Date.now(); cancel(); } };
  addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel); addEventListener('keydown', key, true); if (touch) tm = setTimeout(begin, 260);
}
document.addEventListener('contextmenu', e => { if (dragging || (e.pointerType === 'touch' && e.target.closest('[data-task],[data-bar]'))) e.preventDefault(); });

/* ---- Globito con el dato, para gráficos ---- */
const tip = (html, x, y) => { const t = $('#tip'); if (!html) { t.hidden = true; return; } t.innerHTML = html; t.hidden = false; const r = t.getBoundingClientRect(); t.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2)) + 'px'; t.style.top = (y - r.height - 14 < 8 ? y + 18 : y - r.height - 14) + 'px'; };
