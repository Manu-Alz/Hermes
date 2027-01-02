/* Actividad: cada cambio aparece solo, también en las otras ventanas abiertas */
const told = (g, inside) => {
  const t = inside ? L('la tarea', 'the task') : `<button type="button" data-open="${esc(g.id2)}"${task(g.id2) ? '' : ' disabled'}>${esc(g.t)}</button>`, b = v => `<b>${esc(v)}</b>`, st = v => `<b class="stn">${glyph(stKind(v))}${esc(stName(v))}</b>`;
  switch (g.k) {
    case 'add': return L(`sumó ${t}`, `added ${t}`);
    case 'st': return g.b === 'done' ? L(`terminó ${t}`, `finished ${t}`) : L(`pasó ${t} a ${st(g.b)}`, `moved ${t} to ${st(g.b)}`);
    case 'date': return g.b == null || g.b === '' ? L(`dejó sin fecha ${t}`, `removed the date from ${t}`) : L(`movió ${t} al ${b(D.short(g.b).replace(' ', '\u00a0'))}`, `moved ${t} to ${b(D.short(g.b).replace(' ', '\u00a0'))}`) + (g.a ? L(` y se ${g.a === 1 ? 'corrió 1 paso' : `corrieron ${+g.a} pasos`} más`, ` and ${+g.a} more ${g.a === 1 ? 'step' : 'steps'} followed`) : '');
    case 'who': return g.b && g.a === '-' ? L(`dejó ${t} a cargo de ${b(g.b)}`, `left ${t} with ${b(g.b)}`) : g.b ? L(`le pasó ${t} a ${b(g.b)}`, `assigned ${t} to ${b(g.b)}`) : L(`dejó ${t} sin responsable`, `unassigned ${t}`);
    case 'com': return L(`comentó en ${t}`, `commented on ${t}`) + `<q>${rich(g.b)}</q>`;
    case 'file': return L(`adjuntó ${b(g.b)} a ${t}`, `attached ${b(g.b)} to ${t}`);
    case 'msg': return L('avisó', 'posted') + `<q>${rich(g.b)}</q>`;
    case 'meet': return L(`armó la reunión ${b(g.t)}`, `set up the meeting ${b(g.t)}`) + (g.a ? L(` para el ${b(D.short(D.of(new Date(g.a))) + ', ' + clock(g.a))}`, ` for ${b(D.short(D.of(new Date(g.a))) + ', ' + clock(g.a))}`) : '');
    case 'del': return L(`borró ${b(g.t)}`, `deleted ${b(g.t)}`);
    case 'back': return L(`recuperó ${g.id2 ? t : b(g.t)} de la papelera`, `restored ${g.id2 ? t : b(g.t)} from the trash`);
    case 'proj': return L(`creó el proyecto ${b(g.t)}`, `created the project ${b(g.t)}`) + (g.b ? L(` con ${+g.b} pasos`, ` with ${+g.b} steps`) : '');
    case 'imp': return L(`trajo ${+g.b === 1 ? '1 tarea' : `${+g.b} tareas`} a ${b(g.t)}`, `brought ${+g.b === 1 ? '1 task' : `${+g.b} tasks`} into ${b(g.t)}`);
    case 'cols': return L('cambió las columnas del tablero', 'changed the board columns');
    default: return L(`cambió ${t}`, `edited ${t}`);
  }
};
const line = g => told(g);
const ago = at => { const s = (Date.now() - at) / 1000, n = new Date(at), hm = n.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }); return s < 45 ? L('recién', 'just now') : s < 3600 ? L(`hace ${Math.max(1, Math.round(s / 60))} min`, `${Math.max(1, Math.round(s / 60))} min ago`) : hm; };
VIEWS.act = {
  last: 0,
  html() {
    const T = D.today(), l = S.log.filter(g => (S.cur === 'all' || !g.p || g.p === S.cur) && (!ui.who || g.who === ui.who) && (!ui.q || plain0(g.t + ' ' + g.b).includes(plain0(ui.q.trim())))).slice(0, 150); let day = null, h = '';
    l.forEach(g => { const d = D.of(new Date(g.at)); if (d !== day) { h += (day == null ? '' : '</ol>') + `<h2>${d === T ? L('Hoy', 'Today') : d === T - 1 ? L('Ayer', 'Yesterday') : D.long(d)}</h2><ol>`; day = d; } h += `<li class="${this.last && g.at > this.last ? 'in' : ''}">${av(g.who) || '<span class="av none">?</span>'}<div><p><b>${esc(person(g.who)?.name || L('Alguien', 'Someone'))}</b> ${line(g)}</p></div><time data-at="${g.at}">${ago(g.at)}</time></li>`; }); this.last = Date.now();
    return headBar(L('Actividad', 'Activity')) + `<div class="act"><div class="feed">${h ? h + '</ol>' : `<p class="nil">${filt().length ? L('No hay movimientos con ese filtro.', 'No activity matches that filter.') : L('Todavía no pasó nada. Cada cambio va a aparecer acá.', 'Nothing yet. Every change will show up here.')}</p>`}</div>
    <aside><h2>${L('Con Hermes abierto', 'Has Hermes open')}</h2><ul class="on">${online().map(i => `<li>${av(i)}<span>${esc(person(i).name)}${i === S.me ? ` <small>${L('vos', 'you')}</small>` : ''}</span></li>`).join('')}</ul><p>${L('Cada cambio le llega al instante a todo el equipo.', 'Every change reaches the whole team right away.')}</p>${guest() ? '' : `<button class="btn" data-act="team">${L('Invitar', 'Invite')}</button>`}</aside></div>`;
  }
};
/* Solo se refrescan las de hoy: "hace 5 min" pasa a "hace 6 min". Las de otros días ya dicen su fecha */
setInterval(() => $$('time[data-at]').forEach(t => { if (D.of(new Date(+t.dataset.at)) === D.today()) t.textContent = ago(+t.dataset.at); }), 20000);

/* Quién está: lo dice el canal en vivo del equipo */
const TAB = H.id(), online = () => [...new Set([S.me, ...Cloud.here])].filter(person);
