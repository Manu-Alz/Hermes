/* Arranque, menú y todos los toques de la pantalla */
H.translate();
/* El logo como medidor: las plumas se llenan de luz con el avance */
const wing = p => `<svg class="wing" viewBox="0 0 410 270" role="img" aria-label="${Math.round(p * 100)}% ${L('hecho', 'done')}"><defs><linearGradient id="wg" x1="0" x2="1"><stop stop-color="#8f2508"/><stop offset=".5" stop-color="#ff6a2e"/><stop offset="1" stop-color="#ffe3d3"/></linearGradient><clipPath id="wc"><path d="${LOGO.mark}"/></clipPath></defs><path d="${LOGO.mark}" fill="#272422"/><g clip-path="url(#wc)"><path d="M-172 270L0 0H${p * 582 - 172}L${p * 582 - 344} 270Z" transform="translate(172)" fill="url(#wg)"/></g></svg><p class="pct"><b>${Math.round(p * 100)}%</b> ${L('hecho', 'done')}</p>`;
function shell() {
  $('#tabs').innerHTML = TABS.map(([k, n], i) => `<a href="#${k}" data-tab="${k}"${ui.view === k ? ' aria-current="page"' : ''} title="${i + 1}">${ic(k)}<span>${n}</span></a>`).join('');
  $('#proj').innerHTML = `<option value="all">${L('Todos los proyectos', 'All projects')}</option>${S.projects.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}<option value="+">${L('+ Nuevo proyecto', '+ New project')}</option>`; $('#proj').value = S.cur; $('#pedit').hidden = S.cur === 'all';
  const p = project(S.cur), o = online().filter(i => i !== S.me);
  const real = S.tasks.filter(t => t.st !== 'idea' && (S.cur === 'all' || t.p === S.cur)), pct = real.length ? real.filter(t => t.st === 'done').length / real.length : 0;
  $('#here').innerHTML = `${real.length ? wing(pct) : ''}${p?.due != null ? `<div class="left"><b>${Math.abs(p.due - D.today())}</b><span>${p.due >= D.today() ? L(p.due - D.today() === 1 ? 'día para entregar' : 'días para entregar', p.due - D.today() === 1 ? 'day to go' : 'days to go') : L('días de atraso', 'days overdue')}</span></div>` : ''}${o.length ? `<p class="onl">${o.map(i => av(i)).join('')}<span>${L('también acá', 'here too')}</span></p>` : ''}<button type="button" data-act="team">${av(S.me)}<span>${esc(person(S.me)?.name)}</span></button>`;
}
const file = (name, type, txt) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
const ACT = {
  team: openTeam, account: () => openAccount(), pedit: () => openProject(S.cur), newproj: () => openProject(), undo, today: () => VIEWS.gantt.today(), seelate: () => { ui.quick = 'late'; go('board'); }, window: () => open(location.pathname + '#act', '_blank'),
  save: () => file(`hermes-${D.iso(D.today())}.json`, 'application/json', JSON.stringify(S, null, 1)),
  /* El ' adelante evita que Excel tome un título como fórmula */
  csv: () => { const q = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; }; file(`hermes-${D.iso(D.today())}.csv`, 'text/csv', '\ufeff' + [[L('Proyecto', 'Project'), L('Tarea', 'Task'), L('Estado', 'Status'), L('Responsable', 'Person'), L('Empieza', 'Starts'), L('Vence', 'Due'), L('Terminada', 'Finished')], ...S.tasks.map(t => [project(t.p)?.name, t.title, stName(t.st), person(t.who)?.name, t.s == null ? '' : D.iso(t.s), t.e == null ? '' : D.iso(t.e), t.d == null ? '' : D.iso(t.d)])].map(r => r.map(q).join(',')).join('\r\n')); },
  /* Suma lo que está en la copia y falta acá. No pisa nada de lo que tiene el equipo */
  load: () => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => {
    let n = null; try { n = H.clean(JSON.parse(await i.files[0].text())); } catch { } if (!n) return toast(L('Ese archivo no es una copia de Hermes.', 'That file is not a Hermes backup.')); const ps = n.projects.filter(p => !project(p.id)), ts = n.tasks.filter(t => !task(t.id) && (project(t.p) || ps.some(p => p.id === t.p))); if (!ps.length && !ts.length) return toast(L('Todo lo de esa copia ya está acá.', 'Everything in that backup is already here.'));
    commit(s => { const who = {}, me = p => p.id === n.me && p.id === 'me'; n.people.filter(p => ts.some(t => t.who === p.id)).forEach(p => { const q = me(p) ? person(s.me) : s.people.find(x => x.id === p.id || x.name.toLowerCase() === p.name.toLowerCase()); if (!q) s.people.push(p); who[p.id] = (q || p).id; }); ts.forEach(t => { t.who = who[t.who] ?? null; }); s.projects.push(...ps); s.tasks.push(...ts); return []; }, { say: L(`Copia cargada: ${ts.length} tareas.`, `Backup loaded: ${ts.length} tasks.`) }); }; i.click(); },
  lang: () => H.setLang(H.lang === 'es' ? 'en' : 'es')
};
const MENU = () => [['newproj', L('Nuevo proyecto', 'New project')], ['pedit', L('Editar este proyecto', 'Edit this project')], ['team', L('Equipo', 'Team')], ['account', L('Mis equipos', 'My teams')], ['undo', L('Deshacer lo último', 'Undo last change')], ['csv', L('Bajar para Excel', 'Download for Excel')], ['save', L('Guardar una copia', 'Save a backup')], ['load', L('Cargar una copia', 'Load a backup')], ['lang', H.lang === 'es' ? 'English' : 'Español']];
const pop = $('#pop'), menu = on => { pop.hidden = !on; $('#menu').setAttribute('aria-expanded', on); if (on) { pop.innerHTML = MENU().filter(m => m[0] !== 'pedit' || S.cur !== 'all').map(([k, n]) => `<button type="button" role="menuitem" data-act="${k}">${n}</button>`).join(''); const r = $('#menu').getBoundingClientRect(); pop.style.top = r.bottom + 6 + 'px'; pop.style.right = Math.max(8, innerWidth - r.right) + 'px'; pop.firstChild.focus(); } };

document.addEventListener('click', e => {
  const b = q => e.target.closest(q); let x; if (!b('#pop') && !b('#menu')) menu(false);
  if (x = b('[data-act]')) { menu(false); return ACT[x.dataset.act]?.(); } if (b('#menu')) return menu(pop.hidden); if (b('#new')) return newTask(); if (b('#pedit')) return openProject(S.cur); if (b('[data-close]')) return closeDlg();
  if (x = b('[data-tab]')) { e.preventDefault(); return go(x.dataset.tab); }
  if (x = b('[data-tick]')) { const t = task(x.dataset.tick), to = t.st === 'done' ? 'todo' : 'done'; return commit(() => setState(t, to), { say: to === 'done' ? L('Hecha.', 'Done.') : L('Volvió a Por hacer.', 'Back to To do.') }); }
  if (x = b('[data-open]')) return openTask(x.dataset.open); if (x = b('[data-bar]')) return openTask(x.dataset.bar);
  if (x = b('[data-who]')) { ui.who = ui.who === x.dataset.who ? null : x.dataset.who; return draw({ flip: true }); } if (x = b('[data-load]')) { ui.who = x.dataset.load; ui.quick = 'all'; return go('board'); }
  if (x = b('[data-quick]')) { ui.quick = x.dataset.quick; return draw({ flip: true }); } if (x = b('[data-zoom]')) { ui.zoom = x.dataset.zoom; return draw({ fresh: true }); }
  if (x = b('[data-mon]')) { const k = +x.dataset.mon; ui.month = k ? ui.month + k : 0; if (!k) ui.day = D.today(); return draw(); } if (x = b('[data-newon]')) return newTask({ e: +x.dataset.newon });
  if (x = b('[data-pick]') || b('[data-day]')) { ui.day = +(x.dataset.pick || x.dataset.day); return draw(); }
  if (x = b('.card')) return openTask(x.dataset.task);
});
document.addEventListener('submit', e => {
  const a = e.target.dataset.add; if (a) { e.preventDefault(); const i = $('input', e.target), v = i.value.trim(); if (!v) return; const t = mk(v, { st: a, who: a === 'idea' ? null : S.me, d: a === 'done' ? D.today() : null }); ui.quick = 'all'; commit(s => { s.tasks.push(t); return [entry('add', t)]; }); const c = $(`[data-col="${a}"] .cards`); if (c) c.scrollTop = 1e6; }
  if (e.target.id === 'say') { e.preventDefault(); const v = $('#saytxt').value.trim(); if (v) commit(() => [entry('msg', null, { p: S.cur === 'all' ? '' : S.cur, b: v })]); }
});
document.addEventListener('pointerdown', e => { if (e.target.closest('dialog')) return; VIEWS[ui.view].down?.(e); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!pop.hidden) { menu(false); $('#menu').focus(); } return; } if (!pop.hidden && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); const l = [...pop.children], i = l.indexOf(document.activeElement); return l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); }
  if (dlg.open || gated()) return; const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName); if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); return undo(); } VIEWS.gantt.key(e); if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'n') { e.preventDefault(); newTask(); } else if (e.key === '/') { e.preventDefault(); $('#q').focus(); } else if (/^[1-5]$/.test(e.key)) go(TABS[e.key - 1][0]);
});
$('#q').oninput = e => { ui.q = e.target.value; draw(); };
$('#proj').onchange = e => { const v = e.target.value; if (v === '+') { e.target.value = S.cur; return openProject(); } S.cur = v; H.save(S); draw({ fresh: true }); };
const inviteIn = () => { const m = /^#sumarme=([0-9a-f]{32})$/.exec(location.hash); if (m) { ls.put('hermes:inv', m[1]); history.replaceState(null, '', '#board'); } return !!m; };
addEventListener('hashchange', () => inviteIn() ? openAccount() : !gated() && go(location.hash.slice(1))); let rz, rw = innerWidth; addEventListener('resize', () => { if (innerWidth === rw) return; rw = innerWidth; clearTimeout(rz); rz = setTimeout(() => gated() || draw(), 120); });
document.fonts?.ready.then(() => !gated() && ui.view === 'gantt' && VIEWS.gantt.links());
let today0 = D.today(); setInterval(() => { if (D.today() !== today0) { today0 = D.today(); if (!gated()) draw(); } }, 60000);

/* Al abrir: si acá ya hay un equipo, se muestra y se conecta. Si no, la entrada. Se puede llegar para un proyecto nuevo, con una invitación o desde un enlace del mail */
const at = location.hash.slice(1), fromInvite = inviteIn(), fromMail = /access_token|error_description/.test(at); want = at === 'nuevo'; ui.view = VIEWS[at] ? at : 'board'; const plain = () => history.replaceState(null, '', '#board');
if (Cloud.boot()) { if (/^(nuevo|entrar)$/.test(at)) plain(); draw({ fresh: true }); } else { S = local(); gate(true); }
if (fromMail) {
  if (Cloud.team || gated()) wip(L('Entrando', 'Signing in')); const bad = /error_description/.test(at), old = L('Ese enlace ya venció. Entrá o pedí otro.', 'That link has expired. Sign in or ask for another one.');
  Cloud.client().then(() => { plain(); if (bad || !Cloud.user) return openLogin(false, old); /type=recovery/.test(at) ? openPass() : openAccount(); if (Cloud.team) Cloud.start(); }).catch(e => retry(e, () => location.reload()));
} else { if (Cloud.team) { Cloud.start(); if (!fromInvite) inside(); } if (fromInvite || !Cloud.team) openAccount('', want); }
