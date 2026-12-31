/* Actividad: cada cambio aparece solo, también en las otras ventanas abiertas */
const told = (g, inside) => {
  const t = inside ? L('la tarea', 'the task') : `<button type="button" data-open="${esc(g.id2)}"${task(g.id2) ? '' : ' disabled'}>${esc(g.t)}</button>`, b = v => `<b>${esc(v)}</b>`, st = v => `<b class="stn">${glyph(v)}${esc(stName(v))}</b>`;
  switch (g.k) {
    case 'add': return L(`sumó ${t}`, `added ${t}`);
    case 'st': return g.b === 'done' ? L(`terminó ${t}`, `finished ${t}`) : L(`pasó ${t} a ${st(g.b)}`, `moved ${t} to ${st(g.b)}`);
    case 'date': return g.b == null || g.b === '' ? L(`dejó sin fecha ${t}`, `removed the date from ${t}`) : L(`movió ${t} al ${b(D.short(g.b).replace(' ', '\u00a0'))}`, `moved ${t} to ${b(D.short(g.b).replace(' ', '\u00a0'))}`) + (g.a ? L(` y se ${g.a === 1 ? 'corrió 1 paso' : `corrieron ${+g.a} pasos`} más`, ` and ${+g.a} more ${g.a === 1 ? 'step' : 'steps'} followed`) : '');
    case 'who': return g.b ? L(`le pasó ${t} a ${b(g.b)}`, `assigned ${t} to ${b(g.b)}`) : L(`dejó ${t} sin responsable`, `unassigned ${t}`);
    case 'com': return L(`comentó en ${t}`, `commented on ${t}`) + `<q>${rich(g.b)}</q>`;
    case 'msg': return L('avisó', 'posted') + `<q>${rich(g.b)}</q>`;
    case 'del': return L(`borró ${b(g.t)}`, `deleted ${b(g.t)}`);
    case 'proj': return L(`creó el proyecto ${b(g.t)}`, `created the project ${b(g.t)}`) + (g.b ? L(` con ${+g.b} pasos`, ` with ${+g.b} steps`) : '');
    default: return L(`cambió ${t}`, `edited ${t}`);
  }
};
const line = g => told(g);
const ago = at => { const s = (Date.now() - at) / 1000, n = new Date(at), hm = n.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }); return s < 45 ? L('recién', 'just now') : s < 3600 ? L(`hace ${Math.max(1, Math.round(s / 60))} min`, `${Math.max(1, Math.round(s / 60))} min ago`) : hm; };
VIEWS.act = {
  last: 0,
  html() {
    const T = D.today(), l = S.log.filter(g => (S.cur === 'all' || !g.p || g.p === S.cur) && (!ui.who || g.who === ui.who) && (!ui.q || (g.t + ' ' + g.b).toLowerCase().includes(ui.q.toLowerCase()))).slice(0, 150); let day = null, h = '';
    l.forEach(g => { const d = D.of(new Date(g.at)); if (d !== day) { h += (day == null ? '' : '</ol>') + `<h2>${d === T ? L('Hoy', 'Today') : d === T - 1 ? L('Ayer', 'Yesterday') : D.long(d)}</h2><ol>`; day = d; } h += `<li class="${this.last && g.at > this.last ? 'in' : ''}">${av(g.who) || '<span class="av none">?</span>'}<div><p><b>${esc(person(g.who)?.name || L('Alguien', 'Someone'))}</b> ${line(g)}</p></div><time data-at="${g.at}">${ago(g.at)}</time></li>`; }); this.last = Date.now();
    return headBar(L('Qué está pasando', 'What is happening')) + `<div class="act"><div class="feed"><form id="say" class="say">${av(S.me)}<input id="saytxt" maxlength="400" data-focus="say" placeholder="${L('Dejar un aviso para el equipo', 'Post an update for the team')}" aria-label="${L('Aviso para el equipo', 'Update for the team')}"><button class="btn sq" aria-label="${L('Publicar aviso', 'Post update')}">${ic('send')}</button></form>${h ? h + '</ol>' : `<p class="nil">${L('Todavía no pasó nada. Cada cambio va a aparecer acá.', 'Nothing yet. Every change will show up here.')}</p>`}</div>
    <aside><h2>${L('Con Hermes abierto', 'Has Hermes open')}</h2><ul class="on">${online().map(i => `<li>${av(i)}<span>${esc(person(i).name)}${i === S.me ? ` <small>${L('vos', 'you')}</small>` : ''}</span></li>`).join('')}</ul><p>${L('Cada cambio le llega al instante a todo el equipo.', 'Every change reaches the whole team right away.')}</p><button class="btn" data-act="team">${L('Invitar', 'Invite')}</button></aside></div>`;
  }
};
/* Solo se refrescan las de hoy: "hace 5 min" pasa a "hace 6 min". Las de otros días ya dicen su fecha */
setInterval(() => $$('time[data-at]').forEach(t => { if (D.of(new Date(+t.dataset.at)) === D.today()) t.textContent = ago(+t.dataset.at); }), 20000);

/* Quién está: lo dice el canal en vivo del equipo */
const TAB = H.id(), online = () => [...new Set([S.me, ...Cloud.here])].filter(person);
