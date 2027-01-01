/* Papelera: las tareas, los proyectos, las reuniones y las notas borradas siguen acá 30 días.
   La base guarda sola lo que se borra (supabase/05_permisos_papelera_cuenta.sql). Recuperar es volver a agregarlo: se puede deshacer como cualquier cambio. */
Object.assign(Api, {
  trash: async () => { const all = []; for (let i = 0; i < 5000; i += 1000) { const p = await Cloud.ok(Cloud.sb.from('trash').select('kind,id,d,who,at').eq('team', Api.t()).order('at', { ascending: false }).order('id').range(i, i + 999)); all.push(...p); if (p.length < 1000) break; } return all; },
  emptyTrash: () => Api.rpc('empty_trash', { t: Api.t() })
});
const Bin = (() => {
  const KIND = { projects: [L('Proyecto', 'Project'), 'flag'], tasks: [L('Tarea', 'Task'), 'board'], events: [L('Reunión', 'Meeting'), 'meet'], notes: [L('Nota', 'Note'), 'notes'] }; let l = [], q = '';
  /* Un proyecto se borra con sus tareas, y vuelve con ellas: van en un solo renglón */
  const bunch = (rows, notes) => {
    const r = rows.filter(x => x.d && x.id && !(x.kind === 'events' ? meet(x.id) : x.kind === 'tasks' ? task(x.id) : project(x.id))).map(x => ({ ...x, at: Date.parse(x.at), n: x.d.title || x.d.name || '?', kids: [] })), pj = new Map(r.filter(x => x.kind === 'projects').map(x => [x.id, x])), inn = new Set();
    r.forEach(x => { const p = x.kind === 'tasks' && pj.get(x.d.p); if (p && x.at >= p.at) { p.kids.push(x); inn.add(x); } });
    return [...r.filter(x => !inn.has(x)), ...notes.map(n => ({ kind: 'notes', id: n.id, n: Notes.name(n.id), d: n, who: n.who, at: Date.parse(n.gone), kids: [] }))].sort((a, b) => b.at - a.at);
  };
  const row = (x, i) => `<li><i class="bk0i">${ic(KIND[x.kind][1])}</i><div class="nm"><b>${esc(x.n)}</b><small>${[x.kids.length ? L(`Proyecto con ${x.kids.length === 1 ? '1 tarea' : x.kids.length + ' tareas'}`, `Project with ${x.kids.length === 1 ? '1 task' : x.kids.length + ' tasks'}`) : x.kind === 'tasks' && project(x.d.p) ? esc(project(x.d.p).name) : KIND[x.kind][0], x.kind !== 'notes' && person(x.who) ? L(`${x.kind === 'projects' ? 'lo' : 'la'} borró ${esc(person(x.who).name)}`, `deleted by ${esc(person(x.who).name)}`) : '', since(x.at)].filter(Boolean).join(' · ')}</small></div><button type="button" class="btn" data-bin="${i}">${L('Recuperar', 'Restore')}</button></li>`;
  function paint() {
    const e = $('#binl'); if (!e) return; const w = plain0(q).split(/\s+/).filter(Boolean), s = l.map((x, i) => [x, i]).filter(([x]) => w.every(k => plain0([x.n, ...x.kids.map(c => c.n)].join(' ')).includes(k)));
    e.innerHTML = s.length ? `<ul class="teams arc">${s.slice(0, 200).map(([x, i]) => row(x, i)).join('')}</ul>${s.length > 200 ? `<p class="hint">${L('Se ven las últimas 200. Escribí arriba para encontrar otra.', 'Showing the last 200. Type above to find others.')}</p>` : ''}` : `<p class="nil">${l.length ? L('No hay nada borrado con ese nombre.', 'Nothing deleted matches that.') : L('No hay nada borrado.', 'Nothing deleted.')}</p>`;
    $$('[data-bin]', e).forEach(b => { b.onclick = () => back(l[+b.dataset.bin], b); }); $('#binx') && ($('#binx').hidden = !l.length); $('#binq') && ($('#binq').hidden = l.length < 10 && !q);
  }
  async function open() {
    q = ''; openDlg('arc', `${head(L('Papelera', 'Trash'))}<p class="lead">${L('Lo borrado queda acá 30 días. Después se va del todo.', 'Deleted items stay here for 30 days. Then they are gone for good.')}</p><input id="binq" class="binq" type="text" autocomplete="off" placeholder="${L('Buscar en la papelera', 'Search the trash')}" aria-label="${L('Buscar en la papelera', 'Search the trash')}" hidden><div id="binl"><p class="nil">${L('Un momento…', 'One moment…')}</p></div>${boss() ? `<footer id="binx" hidden><button type="button" class="btn bad">${ic('bin')}${L('Vaciar la papelera', 'Empty the trash')}</button></footer>` : ''}`);
    $('#binq').oninput = e => { q = e.target.value; paint(); }; if ($('#binx')) $('#binx button').onclick = empty1;
    try { const r = await Api.trash(); l = bunch(r, Notes.gone()); paint(); } catch (e) { if ($('#binl')) $('#binl').innerHTML = `<p class="nil">${oops(e)}</p>`; }
  }
  async function back(x, b) {
    if (barred()) return; if (x.kind === 'notes') { b.disabled = true; if (await Notes.restore(x.id)) done(x, L('Nota recuperada.', 'Note restored.')); else if (b.isConnected) b.disabled = false; return; }
    /* La tarea vuelve a su proyecto. Si también se borró, vuelve el proyecto. Si no quedó rastro, va al que esté abierto */
    const pj = x.kind === 'projects' ? x : x.kind === 'tasks' && !project(x.d.p) ? l.find(y => y.kind === 'projects' && y.id === x.d.p) : null, to = x.kind === 'tasks' && !pj && !project(x.d.p) ? VIEWS.mine.into() : x.d.p;
    if (x.kind === 'tasks' && !pj && !project(to)) return toast(L('Su proyecto ya no está. Creá uno y probá de nuevo.', 'Its project is gone. Create one and try again.'));
    const rows = x.kind === 'projects' ? x.kids : x.kind === 'tasks' ? [x] : [], c = H.clean({ me: S.me, people: S.people, projects: [...S.projects, ...(pj ? [pj.d] : [])], tasks: rows.map(r => ({ ...r.d, p: pj ? pj.id : to })), events: x.kind === 'events' ? [x.d] : [], log: [] }), ok = new Set([...S.tasks, ...c.tasks].map(t => t.id)); c.tasks.forEach(t => { t.dep = t.dep.filter(d => ok.has(d)); });
    const say = x.kind === 'projects' ? L('El proyecto volvió, con sus tareas.', 'The project is back, with its tasks.') : x.kind === 'events' ? L('La reunión volvió al calendario.', 'The meeting is back on the calendar.') : L(`La tarea volvió a ${project(to)?.name || pj?.n}.`, `The task is back in ${project(to)?.name || pj?.n}.`);
    if (commit(s => { if (pj) s.projects.push(c.projects.find(p => p.id === pj.id)); s.tasks.push(...c.tasks); s.events.push(...c.events); return [entry('back', { id: x.kind === 'tasks' ? x.id : '', title: x.n, p: x.kind === 'projects' ? x.id : to || '' })]; })) { if (pj && pj !== x) { l = l.filter(y => y !== pj); pj.kids.forEach(k => l.push(k)); } done(x, say, true); }
  }
  const done = (x, say, un) => { l = l.filter(y => y !== x); paint(); toast(say, un); };
  async function empty1() { if (!await sure(L('¿Vaciar la papelera?', 'Empty the trash?'), L('Se borra del todo lo que hay adentro, también las notas. No se puede deshacer.', 'Everything inside is deleted for good, notes included. This cannot be undone.'), L('Vaciar', 'Empty'))) return; try { await Api.emptyTrash(); l = []; paint(); toast(L('La papelera quedó vacía.', 'The trash is empty.')); Notes.sync(); } catch (e) { toast(oops(e)); } }
  return { open };
})();
ACT0.trash = Bin.open;
