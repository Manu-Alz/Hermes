/* Estado en memoria, cambios con deshacer, arrastre con mouse y dedo */
const { D, ST, glyph, esc, ini, cascade, reaches, crew } = H, $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const ICON = { card: '<path d="M3.500 6.500h17v11h-17zM3.500 10.500h17M7 14.500h3"/>', mine: '<circle cx="12" cy="12" r="3.800"/><path d="M12 3.500v2M12 18.500v2M3.500 12h2M18.500 12h2M6 6l1.400 1.400M16.600 16.600 18 18M18 6l-1.400 1.400M7.400 16.600 6 18"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="2.600"/>', list: '<path d="M9 6.500h11M9 12h11M9 17.500h11M4.500 6.500h.01M4.500 12h.01M4.500 17.500h.01"/>', tag: '<path d="M4 12.500V5a1 1 0 0 1 1-1h7.500l7.500 7.500a1 1 0 0 1 0 1.400l-6.600 6.600a1 1 0 0 1-1.400 0zM8.500 8.500h.01"/>', rep: '<path d="M4.500 11V9.500a3 3 0 0 1 3-3H19M16 3.500l3 3-3 3M19.500 13v1.500a3 3 0 0 1-3 3H5M8 20.500l-3-3 3-3"/>', copy: '<path d="M9 9h10.500v10.500H9zM15 9V4.500H4.500V15H9"/>', link: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>', box: '<path d="M4 5h16v4H4zM5.500 9v10h13V9M10 13h4"/>', gear: '<path d="M4 7.500h9M17 7.500h3M4 16.500h3M11 16.500h9"/><circle cx="15" cy="7.500" r="2"/><circle cx="9" cy="16.500" r="2"/>', bell: '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4"/>', find: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4 4"/>', board: '<path d="M4 5h4.5v14H4zM10 5h4.5v9H10zM16 5h4v6h-4z"/>', cal: '<path d="M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8"/>', gantt: '<path d="M4 6h9M8 12h9M12 18h8"/>', stats: '<path d="M5 20v-7M12 20V5M19 20v-11"/>', act: '<path d="M3 12h4l3-7 4 14 3-7h4"/>', left: '<path d="m14.5 6-6 6 6 6"/>', right: '<path d="m9.5 6 6 6-6 6"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>', flag: '<path d="M6 21V4h11l-2.5 4L17 12H6"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', bin: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', send: '<path d="M5 12h14M12.5 5.5 19 12l-6.5 6.5"/>', bang: '<path d="M12 5v9M12 18.5v.01" stroke-width="2.4"/>', people: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 19.5c.6-3.4 3.200-5 6.500-5s5.900 1.600 6.500 5M16 5.300a3.500 3.500 0 0 1 0 6.400M18 14.900c2 .6 3.200 2.200 3.500 4.600"/>', pen: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>', help: '<circle cx="12" cy="12" r="8.500"/><path d="M9.700 9.700a2.400 2.400 0 1 1 3.500 2.100c-.8.45-1.200.9-1.200 1.800M12 16.400v.01"/>', undo: '<path d="M8.500 5 4 9.500 8.500 14M4.500 9.500H14a5.500 5.500 0 0 1 0 11h-3"/>', swap: '<path d="M4 8.500h15M15.500 5 19 8.500 15.500 12M20 15.500H5M8.500 12 5 15.500 8.500 19"/>', down: '<path d="M12 4v11M7.500 10.500 12 15l4.500-4.500M5 20h14"/>', up: '<path d="M12 15V4M7.500 8.500 12 4l4.500 4.500M5 20h14"/>', globe: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>' };
const ic = (n, c = 'ic') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
let S = H.blank(), undoStack = [];
const ui = { view: 'mine', q: '', who: null, quick: 'all', month: 0, day: D.today(), zoom: 'w', tag: '', mode: 'cols', sort: { k: 'e', d: 1 }, sel: new Set(), old: false };
const VIEWS = {}, ACT0 = {};   // cada pantalla suma acá sus acciones
const person = i => S.people.find(p => p.id === i), project = i => S.projects.find(p => p.id === i), task = i => S.tasks.find(t => t.id === i);
const openPj = () => S.projects.filter(p => !p.arc), allTags = () => [...new Set(S.tasks.flatMap(t => t.tags))].sort((a, b) => a.localeCompare(b));
const av = (i, t) => { const p = person(i); return p ? `<span class="av${i === S.me ? ' me' : ''}" title="${esc(p.name)}">${esc(ini(p.name))}</span>` : t ? '' : `<span class="av none" title="${L('Sin responsable', 'No one yet')}">?</span>`; };
/* Quiénes hacen una tarea: pueden ser varias personas */
const hands = t => t.also ? [t.who, ...t.also] : t.who ? [t.who] : [], does = (t, i) => t.who === i || !!t.also?.includes(i), setHands = (t, l) => { delete t.also; Object.assign(t, crew(l)); };
const namesOf = l => { const n = l.map(i => person(i)?.name).filter(Boolean); return n.length < 2 ? n[0] || '' : n.slice(0, -1).join(', ') + L(/^h?i(?!e)/i.test(n.at(-1)) ? ' e ' : ' y ', ' and ') + n.at(-1); };
/* Las caras, encimadas si son varias */
const pile = (l, n = 3) => l.length < 2 ? av(l[0]) : `<span class="fcs" title="${esc(namesOf(l))}">${l.slice(0, l.length > n ? n - 1 : n).map(i => av(i)).join('')}${l.length > n ? `<span class="av">+${l.length - n + 1}</span>` : ''}</span>`;
/* ---- Columnas del tablero: las cinco de siempre, o las que armó el equipo (app/cols.js). Cada una cuenta como un estado (k), y de ahí salen los atrasos, los números y los avisos ---- */
const COLS0 = ST.map(s => ({ ...s, k: s.id })), cols = () => S.cols.length ? S.cols.map(c => c.name ? c : { ...c, name: ST.find(s => s.id === c.k).name }) : COLS0;
const colIn = (k, i, l = cols()) => l.find(c => c.id === i && c.k === k) || l.find(c => c.id === k) || l.find(c => c.k === k) || k === 'review' && l.find(c => c.k === 'doing') || l.find(c => c.k === 'todo') || l[0], colOf = (t, l) => colIn(t.st, t.col, l);
/* El nombre de un estado o de una columna. En los movimientos puede venir ya el nombre: queda tal cual */
const stName = v => { const l = cols(), q = l.filter(c => c.k === v); return (l.find(c => c.id === v) || q.length === 1 && q[0] || ST.find(s => s.id === v))?.name ?? v; }, stKind = v => ST.some(s => s.id === v) ? v : cols().find(c => c.id === v || c.name === v)?.k || 'todo';
const stKey = c => c.id === c.k && c.name === ST.find(s => s.id === c.k).name ? c.k : c.name;
const late = t => t.st !== 'done' && t.st !== 'idea' && t.e != null && t.e < D.today();
const days = n => L(n === 1 ? '1 día' : n + ' días', n === 1 ? '1 day' : n + ' days');
/* Una fecha dicha como la diría una persona */
function when(t) { if (t.e == null) return ''; const k = t.e - D.today(); if (t.st === 'done') return D.short(t.d ?? t.e); if (k < 0) return L(`${days(-k)} tarde`, `${days(-k)} late`); return k === 0 ? L('Vence hoy', 'Due today') : k === 1 ? L('Vence mañana', 'Due tomorrow') : D.short(t.e); }
/* Lo que se ve: proyecto, persona y búsqueda valen para todas las vistas */
const plain0 = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();   // sin tildes ni mayúsculas, para comparar
const shown = (o = {}) => { const q = plain0(ui.q.trim()); const w = o.me ? S.me : ui.who, arc = new Set(S.projects.filter(p => p.arc).map(p => p.id)); return S.tasks.filter(t => (S.cur === 'all' ? !arc.has(t.p) : t.p === S.cur) && (!w || does(t, w)) && (!ui.tag || t.tags.includes(ui.tag)) && (!q || q.split(/\s+/).every(k => plain0([t.title, t.note, project(t.p)?.name, namesOf(hands(t)), ...t.tags, ...(t.files || []).map(f => f.n)].join(' ')).includes(k)))); };

/* ---- Cambios: se guarda una foto antes, así todo se puede deshacer ---- */
const snap = () => JSON.stringify(S);
const entry = (k, t, x = {}) => ({ id: H.id(), at: Date.now(), who: S.me, k, id2: t?.id || '', t: t?.title || '', p: t?.p || '', ...x });
/* Quién puede qué. Quien solo mira no cambia nada, salvo lo suyo (o.own): el nombre y el estado. Un proyecto lo borra quien lo creó o alguien que administra */
const guest = () => Cloud.team?.role === 'guest', boss = () => Cloud.team?.role === 'admin', canDrop = p => boss() || !!p?.by && p.by === S.me; let barAt = 0;
function barred(own) {
  if (Plan.locked()) { Plan.stop(); return true; }   // la suscripción terminó: se puede mirar, no cambiar
  if (own || !guest()) return false; barAt = Date.now(); setTimeout(() => { draw({ flip: true }); toast(L('Estás en este equipo para mirar. Si necesitás hacer cambios, pedíselo a quien administra.', 'You have view-only access to this team. To make changes, ask an admin.')); }); return true;
}
function commit(fn, o = {}) {
  if (barred(o.own)) return false;
  const before = snap(), logs = fn(S) || []; if (snap() === before && !logs.length) return false;
  S.log.unshift(...logs); S.log.length = Math.min(S.log.length, 400); undoStack.push(Cloud.push(o.gone)); if (undoStack.length > 40) undoStack.shift();
  if (!H.save(S)) toast(L('No se pudo guardar: el navegador no deja usar su memoria.', 'Could not save: the browser is blocking its storage.'));
  draw({ flip: true }); if (o.say) toast(o.say, true); return true;
}
function undo() { if (barred()) return; $('#toasts').innerHTML = ''; const p = undoStack.pop(); if (!p) return toast(L('No hay nada para deshacer.', 'Nothing to undo.')); const n = Cloud.revert(p); if ($('#dlg').open) closeDlg(); draw({ flip: true }); toast(n ? L('Deshecho, menos lo que otra persona ya cambió.', 'Undone, except what someone else already changed.') : L('Listo, quedó como estaba.', 'Done, back to how it was.')); }
function toast(msg, canUndo) {
  if (canUndo && (Plan.muted() || Date.now() - barAt < 400)) return;
  const b = document.createElement('div'); b.className = 'toast'; b.innerHTML = `<span>${esc(msg)}</span>${canUndo ? `<button type="button">${L('Deshacer', 'Undo')}</button>` : ''}`; const box = $('#toasts'); if ($('#dlg').open) $('#dlg').append(box); if (canUndo) box.innerHTML = ''; while (box.children.length > 1) box.firstChild.remove(); box.append(b);
  const bye = () => { b.classList.add('bye'); setTimeout(() => b.remove(), 250); }; if (canUndo) $('button', b).onclick = () => { b.remove(); undo(); }; setTimeout(bye, canUndo ? 7000 : 4000);
}
/* Cambiar el estado de una tarea, con su fecha de cierre */
let nextUp = null; const madeBy = new Map();   // la que se creó al terminar una que se repite, y de cuál salió
function setState(t, to) { nextUp = null; const l = cols(), was = colOf(t, l), c = l.find(x => x.id === to) || colIn(to, '', l), a = t.st, st = c.k; if (was === c) return []; t.st = st; if (c.id === st) delete t.col; else t.col = c.id; if (a !== st) t.d = st === 'done' ? D.today() : null; if (a !== st && st === 'done' && t.rep) again(t);
  /* Si se tildó sin querer y se vuelve a abrir, la próxima que había aparecido sobra */
  const n = a === 'done' && st !== 'done' && task(madeBy.get(t.id)); if (n && n.st === 'todo') { t.rep = n.rep; S.tasks = S.tasks.filter(x => x !== n); madeBy.delete(t.id); } return [entry('st', t, { a: stKey(was), b: st === 'done' && a !== 'done' ? 'done' : stKey(c) })]; }
/* Las que se repiten: al terminar una, aparece la próxima. Si venía atrasada, salta hasta la primera fecha que todavía no pasó */
const REP = { d: [L('Cada día hábil', 'Every workday'), n => D.next(n + 1)], w: [L('Cada semana', 'Every week'), n => n + 7], '2w': [L('Cada 2 semanas', 'Every 2 weeks'), n => n + 14], m: [L('Cada mes', 'Every month'), (n, k) => D.addMonth(n, k)] };
const withFiles = t => t.files ? { files: t.files.map(f => ({ ...f })) } : {};   // una copia apunta a los mismos archivos: no se suben de nuevo
function again(t) {
  const e0 = t.e ?? D.today(), len = t.s == null ? 0 : t.e - t.s; let e = e0, k = 0; do { k++; e = t.rep === 'm' ? D.addMonth(e0, k) : REP[t.rep][1](e); } while (e <= D.today() && k < 800);
  nextUp = { id: H.id(), p: t.p, title: t.title, st: 'todo', ...crew(hands(t)), s: e - len, e, dep: [], hot: t.hot, note: t.note, check: t.check.map(c => ({ t: c.t, d: false })), tags: [...t.tags], rep: t.rep, c: D.today(), d: null, ...withFiles(t) }; t.rep = ''; madeBy.set(t.id, nextUp.id); S.tasks.push(nextUp);
}
const sayBack = t => L(`Volvió a ${colOf(t).name}.`, `Back to ${colOf(t).name}.`);
const sayDone = () => L('Hecha.', 'Done.') + (nextUp ? ' ' + L(`La próxima vence el ${D.long(nextUp.e)}.`, `The next one is due on ${D.long(nextUp.e)}.`) : '');
/* Cambiar quién la hace. El movimiento guarda a quiénes se sumó (a), para avisarles solo a ellos */
function setWho(t, l) { const was = hands(t); setHands(t, l); const now = hands(t), add = now.filter(i => !was.includes(i)); return add.length || now.length !== was.length ? [entry('who', t, { a: add.join(',') || '-', b: namesOf(add.length ? add : now) })] : []; }
/* Mover fechas y correr lo que depende */
function setDates(t, s, e) { if (t.s === s && t.e === e) return { logs: [], n: 0 }; t.s = s; t.e = e; const n = e == null ? 0 : cascade(S.tasks, t.id).size; return { logs: [entry('date', t, { b: e, a: n })], n }; }
const sayDates = (t, n) => (t.e == null ? L('Quedó sin fecha.', 'It has no date now.') : L(`Ahora termina el ${D.long(t.e)}.`, `Now ends on ${D.long(t.e)}.`)) + (n ? ' ' + L(n === 1 ? 'Se corrió 1 paso que dependía.' : `Se corrieron ${n} pasos que dependían.`, n === 1 ? 'Moved 1 step that depended on it.' : `Moved ${n} steps that depended on it.`) : '');

/* ---- Dibujar. Las tarjetas viajan desde donde estaban ---- */
const still = matchMedia('(prefers-reduced-motion: reduce)');
function draw(o = {}) {
  const v = $('#view'), old = new Map(); if (o.flip && !still.matches) $$('[data-flip]', v).forEach(e => old.set(e.dataset.flip, e.getBoundingClientRect()));
  const keep = $$('[data-keep]').map(e => [e.dataset.keep, e.scrollLeft, e.scrollTop]), foc = document.activeElement?.dataset?.focus, half = o.fresh ? [] : $$('input[data-focus]', v).filter(e => e.value && e.type !== 'checkbox').map(e => [e.dataset.focus, e.value, e.selectionStart]);   // lo escrito a medias no se pierde si justo llega un cambio de otra persona
  shell(); if (!o.fresh && VIEWS[ui.view].keep?.()) return;   // el chat y las notas se actualizan solos: ahí se está escribiendo
  v.className = 'v-' + ui.view; v.innerHTML = VIEWS[ui.view].html(); VIEWS[ui.view].after?.(v, o);
  if (!o.fresh) keep.forEach(([k, x, y]) => { const e = $(`[data-keep="${k}"]`); if (e) { e.scrollLeft = x; e.scrollTop = y; } });
  half.forEach(([k, x]) => { const e = $(`[data-focus="${CSS.escape(k)}"]`, v); if (e) e.value = x; });
  if (foc && !$('#dlg').open) $(`[data-focus="${CSS.escape(foc)}"]`, v)?.focus({ preventScroll: true }); const c = half.find(h => h[0] === foc); if (c && document.activeElement?.dataset?.focus === foc) document.activeElement.setSelectionRange(c[2], c[2]);
  if (o.swap && !still.matches) $$(':scope>*', v).forEach(e => e.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.16,1,.3,1)' }));
  if (old.size) $$('[data-flip]', v).forEach(e => { const a = old.get(e.dataset.flip), b = e.getBoundingClientRect(); if (!a) return e.animate([{ opacity: 0, transform: 'translateY(6px)' }, {}], { duration: 260, easing: 'ease-out' }); const x = a.left - b.left, y = a.top - b.top; if (Math.abs(x) + Math.abs(y) > 2) e.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' }); });
}
const TABS = [['mine', L('Mi día', 'My day')], ['chat', 'Chat'], ['notes', L('Notas', 'Notes')], ['board', L('Tablero', 'Board')], ['cal', L('Calendario', 'Calendar')], ['gantt', 'Gantt'], ['people', L('Equipo', 'Team')], ['stats', L('Estadísticas', 'Stats')], ['act', L('Actividad', 'Activity')]], tabs = () => TABS.filter(t => t[0] !== 'chat' || !guest());
function go(v, back) { if (!VIEWS[v] || v === 'chat' && guest()) v = 'mine'; const move = v !== ui.view; if (move) { ui.sel.clear(); VIEWS[ui.view].leave?.(); document.body.classList.remove('deep'); if (!back) base0(); } $('#view').scrollTop = 0; ui.view = v; trail(move && !back); draw({ fresh: true, swap: true }); scrollTo(0, 0); }
/* ---- El botón Atrás: vuelve a la pantalla anterior, y antes cierra lo que esté abierto encima. Nunca saca de la app de golpe ----
   Cada pantalla es un paso del historial: { v: cuál, n: cuántos pasos se dieron }. En el primero se agrega uno antes de abrir algo encima */
const trail = on => { const n = (history.state?.n || 0) + (on ? 1 : 0); history[on ? 'pushState' : 'replaceState']({ v: ui.view, n }, '', '#' + ui.view); }, base0 = () => { if (!history.state?.v && VIEWS[location.hash.slice(1)]) trail(); }, stay = () => { if (gated()) return; base0(); if (history.state?.v && !history.state.n) trail(true); };
const unpile = () => { const s = $('.k-sure'); if (s) { s.close(''); return true; } if (!pop.hidden) { menu(false); return true; } if (dlg.open) { closeDlg(); return true; } const b = innerWidth <= 760 && document.body.classList.contains('deep') && $('[data-back],[data-nclose]'); if (b) b.click(); return !!b; };
addEventListener('popstate', e => { const s = e.state, v = s?.v || location.hash.slice(1); if (gated() || !VIEWS[v]) return; if (unpile()) { trail(v !== ui.view); return; } if (v !== ui.view) go(v, true); else if (s && !s.n) history.back(); });

/* Fila de personas para filtrar, común a las vistas */
const peopleBar = () => S.people.length < 2 ? '' : `<div class="ppl" role="group" aria-label="${L('Filtrar por persona', 'Filter by person')}">${S.people.map(p => `<button type="button" data-who="${esc(p.id)}" aria-pressed="${ui.who === p.id}" aria-label="${esc(p.name)}">${av(p.id)}</button>`).join('')}</div>`;
/* El filtro de etiquetas aparece recién cuando alguien usó una */
const tagBar = () => { const l = allTags(); return l.length ? `<label class="pk tagf${ui.tag ? ' on' : ''}">${ic('tag')}<span>${esc(ui.tag || L('Etiqueta', 'Tag'))}</span><select id="tagf" aria-label="${L('Filtrar por etiqueta', 'Filter by tag')}"><option value="">${L('Todas las etiquetas', 'All tags')}</option>${l.map(t => `<option${t === ui.tag ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>` : ''; };
/* Qué filtros cuentan en cada pantalla: w persona, t etiqueta, q palabras. Cuando hay uno puesto se dice, y se saca ahí mismo */
const FLT = { mine: 'tq', board: 'wtq', cal: 'wtq', gantt: 'wtq', stats: 'wtq', act: 'wq' }, filt = () => { const k = FLT[ui.view] || ''; return [k.includes('w') && person(ui.who) && ['w', person(ui.who).name, av(ui.who)], k.includes('t') && ui.tag && ['t', ui.tag, ic('tag')], k.includes('q') && ui.q.trim() && ['q', ui.q.trim(), ic('find')]].filter(Boolean); };
const unfilter = (k = '') => { if (!k || k === 'w') ui.who = null; if (!k || k === 't') ui.tag = ''; if (!k || k === 'q') ui.q = ''; if (!k) ui.quick = 'all'; };
const fltBar = () => { const l = filt(); return l.length ? `<div class="flt" role="group" aria-label="${L('Filtros puestos', 'Active filters')}"><span>${L('Solo se ve', 'Showing only')}</span>${l.map(([k, n, i]) => `<button type="button" data-unf="${k}" aria-label="${L('Quitar el filtro', 'Remove filter')}: ${esc(n)}">${i}<b>${esc(n)}</b>${ic('x')}</button>`).join('')}</div>` : ''; };
const headBar = (h, right = '', ppl = true) => `<div class="bar"><h1>${h}</h1><div class="bar-r">${right}${FLT[ui.view]?.includes('t') ? tagBar() : ''}${ppl ? peopleBar() : ''}</div></div>${fltBar()}`;
/* Enlaces que se pueden tocar y menciones a la vista, en lo que escribe la gente */
const rich = s => { let h = esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 46)}</a>`); S.people.forEach(p => { if (p.name.length > 1) h = h.split('@' + esc(p.name)).join(`<b class="at">@${esc(p.name)}</b>`); }); return h; };
const empty = () => openPj().length || project(S.cur) ? '' : guest() ? `<div class="empty"><h2>${L('Todavía no hay proyectos', 'No projects yet')}</h2><p>${L('Cuando el equipo cree uno, lo vas a ver acá.', 'When the team creates one, you will see it here.')}</p></div>` : `<div class="empty"><h2>${L('¿Qué tenés que entregar?', 'What do you need to deliver?')}</h2><p>${L('Poné un nombre y una fecha. Hermes te arma los pasos para llegar.', 'Give it a name and a date. Hermes lays out the steps to get there.')}</p><div><button class="btn go" data-act="newproj">${L('Crear un proyecto', 'Create a project')}</button><button class="btn" data-act="guide">${L('Ver cómo se usa', 'See how it works')}</button></div><p><button type="button" class="lk" data-act="bring">${L('Ya tengo mis tareas en Trello o Excel', 'I already have my tasks in Trello or Excel')}</button></p></div>`;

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
