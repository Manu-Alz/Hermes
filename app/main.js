/* Arranque, menú y todos los toques de la pantalla */
H.translate();
/* El logo como medidor: al lado de cada proyecto, las plumas se llenan de luz con el avance */
const wing = (p, k) => `<svg class="wing" viewBox="0 0 410 270" aria-hidden="true"><clipPath id="wc${k}"><path d="${LOGO.mark}"/></clipPath><path d="${LOGO.mark}" fill="#3a3a39"/><path clip-path="url(#wc${k})" d="M0 270L172 0H${172 + p * 238}L${p * 238} 270Z" fill="var(--${p === 1 ? 'done' : 'doing'})"/></svg>`;
const toGo = d => { const k = d - D.today(); return k < 0 ? L(`${days(-k)} de atraso`, `${days(-k)} overdue`) : k === 0 ? L('se entrega hoy', 'due today') : L(`${k === 1 ? 'falta' : 'faltan'} ${days(k)}`, `${days(k)} to go`); };
function shell() {
  if (ui.tag && !allTags().includes(ui.tag)) ui.tag = ''; const nw = gated() ? 0 : unread(), extra = /^(stats|act)$/.test(ui.view);
  document.title = `${nw ? `(${nw}) ` : ''}${TABS.find(t => t[0] === ui.view)?.[1] || ''} · Hermes`;
  $('#tabs').innerHTML = TABS.map(([k, n], i) => `<a href="#${k}" data-tab="${k}"${ui.view === k ? ' aria-current="page"' : ''} title="${i + 1}">${ic(k)}<span>${n}</span>${k === 'mine' && nw ? `<i class="nw" aria-label="${nw} ${L('sin ver', 'unseen')}">${nw > 99 ? '99+' : nw}</i>` : ''}</a>`).join('') + `<button type="button" class="mv" data-act="views" aria-haspopup="menu"${extra ? ' aria-current="page"' : ''}>${ic(extra ? ui.view : 'more')}<span>${extra ? { stats: L('Números', 'Stats'), act: L('Actividad', 'Activity') }[ui.view] : L('Más', 'More')}</span></button>`;
  $('#proj').innerHTML = `<option value="all">${L('Todos los proyectos', 'All projects')}</option>${S.projects.filter(p => !p.arc || p.id === S.cur).map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}<option value="+">${L('+ Nuevo proyecto', '+ New project')}</option>`; $('#proj').value = S.cur; $('#pedit').hidden = S.cur === 'all';
  const p = project(S.cur), o = online().filter(i => i !== S.me), n = i => { const l = S.tasks.filter(t => t.st !== 'idea' && (i === 'all' ? !project(t.p)?.arc : t.p === i)), d = l.filter(t => t.st === 'done').length; return { all: l.length, done: d, pct: l.length ? d / l.length : 0 }; }, now = n(S.cur);
  const item = (i, name, due, k) => { const c = n(i); return `<button type="button" data-proj="${esc(i)}" aria-pressed="${S.cur === i}" title="${esc(name)}: ${Math.round(c.pct * 100)}% ${L('hecho', 'done')}${due == null ? '' : ', ' + toGo(due)}">${wing(c.pct, k)}<span>${esc(name)}</span></button>`; };
  $('#projs').innerHTML = `<h2>${L('Proyectos', 'Projects')}<button type="button" data-act="newproj" aria-label="${L('Nuevo proyecto', 'New project')}">${ic('plus')}</button></h2><div data-keep="projs">${openPj().length > 1 ? item('all', L('Todos', 'All'), null, 0) : ''}${openPj().map((q, k) => item(q.id, q.name, q.due, k + 1)).join('')}</div>${S.projects.some(q => q.arc) ? `<button type="button" class="arl" data-act="archived">${ic('box')}<span>${L('Archivados', 'Archived')}</span></button>` : ''}`;
  $('#crumb').innerHTML = `<b>${esc(p ? p.name : L('Todos los proyectos', 'All projects'))}</b>${p?.arc ? `<span class="arcd">${L('Archivado', 'Archived')}</span>` : ''}${now.all ? `<span>${now.done} ${L('de', 'of')} ${now.all} ${L('hechas', 'done')}${p?.due != null ? `<i>${L('Entrega', 'Due')} ${D.short(p.due)}, ${toGo(p.due)}</i>` : ''}</span>` : ''}`;
  $('#here').innerHTML = `${o.length ? `<p class="onl">${o.slice(0, 4).map(i => av(i)).join('')}<span>${L('también acá', 'here too')}</span></p>` : ''}${Plan.side()}<button type="button" class="hlp" data-act="guide">${ic('help')}<span>${L('Cómo se usa', 'How it works')}</span></button><button type="button" data-act="team">${av(S.me)}<span>${esc(person(S.me)?.name)}</span>${ic('people')}</button>`; Plan.note();
}
const file = (name, type, txt) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
const ACT = {
  newtask: () => newTask(), find: () => openFind(), settings: () => openSettings(), archived: () => openArchive(), ics: () => icsOut(), toboard: () => go('board'), nohi: () => { ls.put('hermes:hi:' + Cloud.team?.id, '1'); draw(); },
  views: () => menu(true, [[['vstats', L('Estadísticas', 'Stats'), 'stats'], ['vact', L('Actividad', 'Activity'), 'act']]], $('#tabs .mv')), vstats: () => go('stats'), vact: () => go('act'),
  plan: () => Plan.open(), team: openTeam, guide: openGuide, account: () => openAccount(), pedit: () => openProject(S.cur), newproj: () => openProject(), undo, today: () => VIEWS.gantt.today(), seelate: () => { ui.quick = 'late'; go('board'); }, window: () => open(location.pathname + '#act', '_blank'),
  save: () => file(`hermes-${D.iso(D.today())}.json`, 'application/json', JSON.stringify(S, null, 1)),
  /* El ' adelante evita que Excel tome un título como fórmula */
  csv: () => { const q = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; }; file(`hermes-${D.iso(D.today())}.csv`, 'text/csv', '\ufeff' + [[L('Proyecto', 'Project'), L('Tarea', 'Task'), L('Estado', 'Status'), L('Responsable', 'Person'), L('Empieza', 'Starts'), L('Vence', 'Due'), L('Terminada', 'Finished'), L('Etiquetas', 'Tags')], ...S.tasks.map(t => [project(t.p)?.name, t.title, stName(t.st), person(t.who)?.name, t.s == null ? '' : D.iso(t.s), t.e == null ? '' : D.iso(t.e), t.d == null ? '' : D.iso(t.d), t.tags.join(', ')])].map(r => r.map(q).join(',')).join('\r\n')); },
  /* Suma lo que está en la copia y falta acá. No pisa nada de lo que tiene el equipo */
  load: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => {
    let n = null; try { n = H.clean(JSON.parse(await i.files[0].text())); } catch { } if (!n) return toast(L('Ese archivo no es una copia de Hermes.', 'That file is not a Hermes backup.')); const ps = n.projects.filter(p => !project(p.id)), ts = n.tasks.filter(t => !task(t.id) && (project(t.p) || ps.some(p => p.id === t.p))); if (!ps.length && !ts.length) return toast(L('Todo lo de esa copia ya está acá.', 'Everything in that backup is already here.'));
    commit(s => { const who = {}, me = p => p.id === n.me && p.id === 'me'; n.people.filter(p => ts.some(t => t.who === p.id)).forEach(p => { const q = me(p) ? person(s.me) : s.people.find(x => x.id === p.id || x.name.toLowerCase() === p.name.toLowerCase()); if (!q) s.people.push(p); who[p.id] = (q || p).id; }); ts.forEach(t => { t.who = who[t.who] ?? null; }); s.projects.push(...ps); s.tasks.push(...ts); return []; }, { say: L(`Copia cargada: ${ts.length} tareas.`, `Backup loaded: ${ts.length} tasks.`) }); }; i.click(); },
  lang: () => H.setLang(H.lang === 'es' ? 'en' : 'es')
};
const MENU = () => [[['find', L('Buscar en todo', 'Search everything'), 'find'], ['newproj', L('Nuevo proyecto', 'New project'), 'plus'], ['pedit', L('Editar este proyecto', 'Edit this project'), 'pen'], ['undo', L('Deshacer lo último', 'Undo last change'), 'undo']], [['team', L('Equipo', 'Team'), 'people'], ['account', L('Mis equipos', 'My teams'), 'swap'], ['archived', L('Proyectos archivados', 'Archived projects'), 'box'], ...(Plan.on() ? [['plan', L('Suscripción', 'Subscription'), 'card']] : [])], [['ics', L('Bajar para mi calendario', 'Download for my calendar'), 'cal'], ['csv', L('Bajar para Excel', 'Download for Excel'), 'down'], ['save', L('Guardar una copia', 'Save a backup'), 'down'], ['load', L('Cargar una copia', 'Load a backup'), 'up']], [['guide', L('Cómo se usa', 'How it works'), 'help'], ['settings', L('Ajustes', 'Settings'), 'gear']]];
const pop = $('#pop'), menu = (on, groups = MENU(), by = $('#menu')) => { pop.hidden = !on; $('#menu').setAttribute('aria-expanded', on && by.id === 'menu'); if (on) { pop.innerHTML = groups.map(g => `<div role="group">${g.filter(m => m[0] !== 'pedit' || S.cur !== 'all').map(([k, n, i]) => `<button type="button" role="menuitem" data-act="${k}">${ic(i)}${n}</button>`).join('')}</div>`).join(''); const r = by.getBoundingClientRect(), up = r.top > innerHeight / 2; pop.style.top = up ? 'auto' : r.bottom + 6 + 'px'; pop.style.bottom = up ? innerHeight - r.top + 6 + 'px' : 'auto'; pop.style.right = Math.max(8, innerWidth - r.right) + 'px'; $('button', pop).focus(); } };

document.addEventListener('click', e => {
  const b = q => e.target.closest(q); let x; if (!b('#pop') && !b('#menu')) menu(false);
  if (x = b('[data-act]')) { menu(false); return ACT[x.dataset.act]?.(); } if (b('#menu')) return menu(pop.hidden); if (b('#new')) return newTask(); if (b('#pedit')) return openProject(S.cur); if (b('[data-close]')) return closeDlg();
  if (x = b('[data-proj]')) { S.cur = x.dataset.proj; H.save(S); draw({ fresh: true, swap: true }); return $(`[data-proj="${CSS.escape(S.cur)}"]`)?.focus({ preventScroll: true }); }
  if (x = b('[data-tab]')) { e.preventDefault(); return go(x.dataset.tab); }
  if (x = b('[data-tick]')) { const t = task(x.dataset.tick), to = t.st === 'done' ? 'todo' : 'done'; commit(() => setState(t, to)); return toast(to === 'done' ? sayDone() : L('Volvió a Por hacer.', 'Back to To do.'), true); }
  if (x = b('[data-mode]')) { ui.mode = x.dataset.mode; ls.put('hermes:mode', ui.mode); ui.sel.clear(); return draw({ fresh: true, swap: true }); } if (x = b('[data-sort]')) { const k = x.dataset.sort; ui.sort = { k, d: ui.sort.k === k ? -ui.sort.d : 1 }; return draw({ flip: true }); }
  if (b('[data-old]')) { ui.old = !ui.old; return draw(); } if (b('[data-rest]')) { VIEWS.mine.rest = true; return draw(); } if (b('[data-bx]')) { ui.sel.clear(); return draw(); } if (b('[data-bdel]')) return LIST.del();
  if (x = b('[data-mineit]')) { const t = task(x.dataset.mineit); return commit(() => { t.who = S.me; return [entry('who', t, { b: person(S.me).name })]; }, { say: L('Ahora es tuya.', 'It is yours now.') }); }
  if (x = b('[data-open]')) return openTask(x.dataset.open); if (x = b('[data-bar]')) return openTask(x.dataset.bar);
  if (x = b('[data-who]')) { ui.who = ui.who === x.dataset.who ? null : x.dataset.who; return draw({ flip: true }); } if (x = b('[data-load]')) { ui.who = x.dataset.load; ui.quick = 'all'; return go('board'); }
  if (x = b('[data-quick]')) { ui.quick = x.dataset.quick; return draw({ flip: true }); } if (x = b('[data-zoom]')) { ui.zoom = x.dataset.zoom; return draw({ fresh: true }); }
  if (x = b('[data-mon]')) { const k = +x.dataset.mon; ui.month = k ? ui.month + k : 0; if (!k) ui.day = D.today(); return draw(); } if (x = b('[data-newon]')) return newTask({ e: +x.dataset.newon });
  if (x = b('[data-pick]') || b('[data-day]')) { ui.day = +(x.dataset.pick || x.dataset.day); return draw(); }
  if (x = b('.card')) return openTask(x.dataset.task);
});
document.addEventListener('submit', e => {
  const a = e.target.dataset.add; if (a) { e.preventDefault(); const i = $('input', e.target), v = i.value.trim(); if (!v) return; const { t, say } = quickTask(v, { st: a, who: a === 'idea' ? null : S.me, d: a === 'done' ? D.today() : null }); ui.quick = 'all'; commit(s => { s.tasks.push(t); return [entry('add', t)]; }, { say }); const c = $(`[data-col="${a}"] .cards`); if (c) c.scrollTop = 1e6; }
  if (e.target.id === 'say') { e.preventDefault(); const v = $('#saytxt').value.trim(); if (v) commit(() => [entry('msg', null, { p: S.cur === 'all' ? '' : S.cur, b: v })]); }
});
document.addEventListener('change', e => {
  const x = e.target; if (x.id === 'tagf') { ui.tag = x.value; return draw({ flip: true }); } if (/^b(st|who|dt|tg)$/.test(x.id)) return LIST.change(x.id, x.value);
  if (x.dataset.sel) { x.checked ? ui.sel.add(x.dataset.sel) : ui.sel.delete(x.dataset.sel); return draw(); } if ('selall' in x.dataset) { x.checked ? LIST.ids.forEach(i => ui.sel.add(i)) : ui.sel.clear(); return draw(); }
});
document.addEventListener('pointerdown', e => { if (e.target.closest('dialog')) return; VIEWS[ui.view].down?.(e); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!pop.hidden) { menu(false); $('#menu').focus(); } else if (ui.sel.size && !dlg.open) { ui.sel.clear(); draw(); } return; } if (!pop.hidden && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); const l = $$('button', pop), i = l.indexOf(document.activeElement); return l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !gated()) { e.preventDefault(); return dlgKind === 'find' ? closeDlg() : openFind(); }
  if (dlg.open || gated()) return; const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName); if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); return undo(); } VIEWS.gantt.key(e); if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'n') { e.preventDefault(); newTask(); } else if (e.key === '/') { e.preventDefault(); $('#q').focus(); } else if (e.key === '?') openGuide(); else if (/^[1-6]$/.test(e.key)) go(TABS[e.key - 1][0]);
});
$('#q').oninput = e => { ui.q = e.target.value; draw(); };
$('#proj').onchange = e => { const v = e.target.value; if (v === '+') { e.target.value = S.cur; return openProject(); } S.cur = v; H.save(S); draw({ fresh: true }); };
const inviteIn = () => { const m = /^#sumarme=([0-9a-f]{32})$/.exec(location.hash); if (m) { ls.put('hermes:inv', m[1]); history.replaceState(null, '', '#mine'); } return !!m; };
/* Un enlace a una tarea: se abre cuando ya están los datos. Si no está, se avisa después de preguntarle al servidor */
let goTask = ''; const taskIn = () => { const m = /^#tarea=([\w-]{1,40})$/.exec(location.hash); if (m) { goTask = m[1]; history.replaceState(null, '', '#mine'); } return !!m; }, landed = sure => { if (!goTask || gated()) return; if (task(goTask)) openTask(goTask); else if (!sure) return; else toast(L('Esa tarea ya no está, o es de otro equipo.', 'That task is gone, or it belongs to another team.')); goTask = ''; };
addEventListener('hashchange', () => taskIn() ? landed(true) : inviteIn() ? openAccount() : !gated() && go(location.hash.slice(1))); let rz, rw = innerWidth; addEventListener('resize', () => { if (innerWidth === rw) return; rw = innerWidth; clearTimeout(rz); rz = setTimeout(() => gated() || draw(), 120); });
document.fonts?.ready.then(() => !gated() && ui.view === 'gantt' && VIEWS.gantt.links());
let today0 = D.today(); setInterval(() => { if (D.today() !== today0) { today0 = D.today(); if (!gated()) draw(); } }, 60000);

/* Al abrir: si acá ya hay un equipo, se muestra y se conecta. Si no, la entrada. Se puede llegar para un proyecto nuevo, con una invitación o desde un enlace del mail */
ui.mode = ls.get('hermes:mode') === 'list' ? 'list' : 'cols'; taskIn();
const at = location.hash.slice(1), fromInvite = inviteIn(), fromMail = /access_token|error_description/.test(at); want = at === 'nuevo'; ui.view = VIEWS[at] ? at : 'mine'; const plain = () => history.replaceState(null, '', '#mine');
const pago = /^[0-9a-f-]{36}$/i.exec(new URLSearchParams(location.search).get('pago'))?.[0]; if (location.search) history.replaceState(null, '', location.pathname + (pago ? '#mine' : location.hash));   // al volver de pagar, la dirección queda limpia
if (Cloud.boot()) { if (/^(nuevo|entrar)$/.test(at)) plain(); draw({ fresh: true }); landed(); } else { S = local(); gate(true); }
if (pago && Cloud.team) Plan.back(pago); else if (fromMail) {
  if (Cloud.team || gated()) wip(L('Entrando', 'Signing in')); const bad = /error_description/.test(at), old = L('Ese enlace ya venció. Entrá o pedí otro.', 'That link has expired. Sign in or ask for another one.');
  Cloud.client().then(() => { plain(); if (bad || !Cloud.user) return openLogin(false, old); /type=recovery/.test(at) ? openPass() : openAccount(); if (Cloud.team) Cloud.start(); }).catch(e => retry(e, () => location.reload()));
} else { if (Cloud.team) { Cloud.start(); if (!fromInvite) inside(); } if (fromInvite || !Cloud.team) openAccount('', want); }
