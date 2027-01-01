/* Mi día: lo mío, por urgencia, y lo que hicieron los demás que me toca. Es la primera pantalla al entrar */

/* ---- Anotar rápido: la fecha al final, #etiqueta, @persona y ! se entienden solos ---- */
const DOW = [/lunes|monday/, /martes|tuesday/, /mi[eé]rcoles|wednesday/, /jueves|thursday/, /viernes|friday/, /s[aá]bado|saturday/, /domingo|sunday/], MON = ['ene(?:ro)?|jan(?:uary)?', 'feb(?:rero|ruary)?', 'mar(?:zo|ch)?', 'abr(?:il)?|apr(?:il)?', 'mayo?', 'jun(?:io|e)?', 'jul(?:io|y)?', 'ago(?:sto)?|aug(?:ust)?', 'sep(?:t|tiembre|tember)?|set(?:iembre)?', 'oct(?:ubre|ober)?', 'nov(?:iembre|ember)?', 'dic(?:iembre)?|dec(?:ember)?'];
function words(txt) {
  const T = D.today(), o = { tags: [], who: undefined, hot: false, e: null }; let s = ' ' + txt.trim() + ' ';
  S.people.slice().sort((a, b) => b.name.length - a.name.length).forEach(p => { const names = [p.name, p.name.split(' ')[0]]; names.forEach(n => { const i = s.toLowerCase().indexOf(' @' + n.toLowerCase() + ' '); if (i >= 0 && o.who === undefined) { o.who = p.id; /* "Reunión con @Bruno": ahí el nombre es parte de la frase y se queda */ s = s.slice(0, i) + (/ (con|a|para|de|y|with|to|for|and)$/i.test(s.slice(0, i)) ? ' ' + n : '') + s.slice(i + n.length + 2); } }); });
  s = s.replace(/ #([^\s#]+)(?= )/g, (m, t) => { t = H.tag(t); if (t) o.tags.push(t); return ''; }).replace(/ !+(?= )/g, () => { o.hot = true; return ''; });
  /* "mañana a las 15": la hora se queda en el nombre, y la fecha se entiende igual */
  const hour = s.match(/ (?:(?:a las?|at) \d{1,2}(?:[:.]\d\d)?(?: ?(?:hs?|[ap]m))?|\d{1,2}(?:[:.]\d\d)? ?(?:hs|[ap]m)) *$/i)?.[0] || ''; if (hour) s = s.slice(0, -hour.length) + ' ';
  const end = (re, f) => { if (o.e != null) return; const m = s.match(new RegExp(`(?:^| )(?:${re}) *$`, 'i')); if (!m) return; const v = f(m); if (v != null) { o.e = v; s = s.slice(0, m.index) + ' '; } };
  end('(?:para |for )?(hoy|today)', () => T); end('pasado ma[nñ]ana|(?:the )?day after tomorrow', () => T + 2); if (!/ la ma[nñ]ana *$/i.test(s)) end('(?:para |for )?(ma[nñ]ana|tomorrow)', () => T + 1);
  DOW.forEach((r, i) => end(`(?:para |by )?(?:(?:el |este |on |this )?(?:pr[oó]ximo |next )?)(?:${r.source})(?: que viene)?`, () => T + ((i - D.dow(T) + 6) % 7) + 1));
  end('(?:en|in) (\\d{1,3}|una?|a) (d[ií]as?|days?|semanas?|weeks?|mes(?:es)?|months?)', m => { const n = +m[1] || 1; return /^m/i.test(m[2]) ? D.addMonth(T, n) : T + n * (/^[sw]/i.test(m[2]) ? 7 : 1); });
  end('(?:para )?la (?:pr[oó]xima semana|semana que viene)|next week', () => T + 7 - D.dow(T)); end('(?:para )?(?:el |este )?fin de semana|(?:on )?(?:the |this )?weekend', () => T + Math.max(0, 5 - D.dow(T))); end('(?:a |para )?fin de mes|(?:by )?(?:the )?end of (?:the )?month', () => month1(T, 1) - 1);
  const on = (d, m) => { if (m < 0 || m > 11 || d < 1 || d > 31) return null; let y = yr(T), v = Math.floor(Date.UTC(y, m, d) / 864e5); if (new Date(v * 864e5).getUTCDate() !== d) return null; return v < T ? Math.floor(Date.UTC(y + 1, m, d) / 864e5) : v; };
  end('(?:para )?(?:el )?(\\d{1,2})/(\\d{1,2})', m => H.lang === 'es' ? on(+m[1], m[2] - 1) : on(+m[2], m[1] - 1));
  MON.forEach((r, i) => { end(`(?:para )?(?:el )?(\\d{1,2}) (?:de )?(?:${r})`, m => on(+m[1], i)); end(`(?:by |on )?(?:${r}) (\\d{1,2})`, m => on(+m[1], i)); });
  end('(?:para )?el (\\d{1,2})|(?:by |on )?the (\\d{1,2})(?:st|nd|rd|th)', m => { const d = +(m[1] || m[2]); for (let k = 0; k < 3; k++) { const a = month1(T, k), v = a + d - 1; if (v >= T && d && D.num(v) === d) return v; } return null; });
  o.title = (s + hour).replace(/\s+/g, ' ').trim(); if (!o.title) return { title: txt.trim(), tags: [], hot: false, e: null }; o.tags = [...new Set(o.tags)]; return o;
}
const spanTo = e => ({ s: e == null ? null : Math.min(e, Math.max(D.today(), e - 1)), e });
/* Lo que se entendió, dicho en palabras */
const gist = o => [o.e != null && (o.e === D.today() ? L('vence hoy', 'due today') : o.e === D.today() + 1 ? L('vence mañana', 'due tomorrow') : L(`vence el ${D.long(o.e)}`, `due ${D.long(o.e)}`)), o.who && L(`la hace ${person(o.who).name}`, `for ${person(o.who).name}`), o.hot && L('urgente', 'urgent'), ...o.tags.map(t => '#' + t)].filter(Boolean).join(', ');
const quickTask = (txt, x = {}) => { const o = words(txt), t = mk(o.title, { ...x, ...(o.who ? { who: o.who } : {}), ...(o.e != null ? spanTo(o.e) : {}), hot: o.hot, tags: ui.tag && !o.tags.includes(ui.tag) ? [ui.tag, ...o.tags] : o.tags }), g = gist(o); return { t, say: g ? L(`Agregada: ${g}.`, `Added: ${g}.`) : '' }; };

/* ---- Novedades: lo que hizo otra persona y me toca ---- */
const called = (g, p = person(S.me)) => !!p && String(g.b).toLowerCase().includes('@' + p.name.toLowerCase());
const forMe = g => g.who !== S.me && (g.k === 'msg' || (g.k === 'com' && called(g)) || (g.k === 'meet' && S.events.find(x => x.id === g.id2)?.who.includes(S.me)) || (/^(st|date|who|com)$/.test(g.k) && task(g.id2)?.who === S.me));
const seenKey = () => 'hermes:seen:' + (Cloud.team?.id || ''), seenAt = () => { const v = +ls.get(seenKey()); if (v) return v; ls.put(seenKey(), Date.now()); return Date.now(); };
const unread = () => { const a = seenAt(); return S.log.filter(g => g.at > a && forMe(g)).length; };
/* Lo ajeno que me toca se avisa. Con la ventana tapada y permiso dado, también por el sistema */
function announce(g) {
  if (!forMe(g)) return; const txt = `${person(g.who)?.name || ''}: ${new DOMParser().parseFromString(line(g).replace('<q>', ': <q>'), 'text/html').body.textContent}`; if (ui.view !== 'act') toast(txt);
  if (document.hidden && ls.get('hermes:notif') === '1' && window.Notification?.permission === 'granted') try { const n = new Notification('Hermes', { body: txt, tag: g.id }); n.onclick = () => { focus(); n.close(); if (task(g.id2)) openTask(g.id2); }; } catch { }
}

const tk = t => { const w = t.st === 'todo' && t.dep.map(task).find(d => d && d.st !== 'done'), sub = [S.cur === 'all' ? esc(project(t.p)?.name) : '', w ? `${L('Espera a', 'Waiting for')}: ${esc(w.title)}` : '', ...t.tags.map(g => '#' + esc(g))].filter(Boolean).join(' · '); return `<li class="tk${late(t) ? ' is-late' : ''}" data-flip="${esc(t.id)}"><button type="button" class="tick" data-tick="${esc(t.id)}" aria-label="${L('Marcar como hecha', 'Mark as done')}: ${esc(t.title)}">${glyph(t.st)}</button><button type="button" class="tko" data-open="${esc(t.id)}" data-focus="m-${esc(t.id)}"><b>${esc(t.title)}</b>${sub ? `<small>${sub}</small>` : ''}</button>${t.rep ? `<span class="rp" title="${REP[t.rep][0]}">${ic('rep')}</span>` : ''}${t.hot ? `<span class="hot">${L('Urgente', 'Urgent')}</span>` : ''}<span class="due">${when(t)}</span></li>`; };

VIEWS.mine = {
  mark: 0, rest: false,
  html() {
    if (empty()) return empty(); const T = D.today(), l = shown({ me: 1 }).filter(t => t.st !== 'done' && t.st !== 'idea').sort((a, b) => (a.e ?? 1e9) - (b.e ?? 1e9) || b.hot - a.hot), used = new Set(), take = f => l.filter(t => !used.has(t) && f(t) && used.add(t));
    const G = [[L('Atrasadas', 'Late'), take(late), 'late'], [L('Para hoy', 'Due today'), take(t => t.e === T)], [L('Para ir haciendo', 'To work on'), take(t => t.st !== 'todo' || (t.s != null && t.s <= T))], [L('En los próximos siete días', 'In the next seven days'), take(t => t.e != null && t.e <= T + 7)]], more = l.filter(t => !used.has(t)), did = S.tasks.filter(t => t.who === S.me && t.st === 'done' && t.d === T).length;
    const free = l.length ? [] : shown({ all: 1 }).filter(t => !t.who && t.st !== 'done' && t.st !== 'idea').slice(0, 4), sec = (n, q, c = '') => q.length ? `<section class="${c}"><h2>${n}<span>${q.length}</span></h2><ul>${q.map(tk).join('')}</ul></section>` : '';
    const news = S.log.filter(forMe).slice(0, 14), first = this.first(), F = filt().length, rest0 = S.cur === 'all' || l.length ? 0 : S.tasks.filter(t => t.who === S.me && t.p !== S.cur && !/done|idea/.test(t.st) && !project(t.p)?.arc).length;
    return headBar(`<span class="mon">${D.long(T)}</span>`, '', false) + `<div class="mine"><div class="mday"><form class="qk" id="qk"><button aria-label="${L('Agregar', 'Add')}">${ic('plus')}</button><input id="qkt" maxlength="200" data-focus="qk" autocomplete="off" placeholder="${L('Anotar algo para mí', 'Add something for me')}" aria-label="${L('Anotar algo para mí', 'Add something for me')}" aria-describedby="qkh">${S.cur === 'all' && openPj().length > 1 ? pick('qkp', L('Proyecto', 'Project'), `<span>${esc(project(this.into())?.name)}</span>${ic('open')}`, openPj().map(p => `<option value="${esc(p.id)}"${p.id === this.into() ? ' selected' : ''}>${esc(p.name)}</option>`).join(''), 'qp') : ''}<p id="qkh" aria-live="polite">${this.hint()}</p></form>
      ${myMeets()}${G.map(g => sec(...g)).join('')}
      ${l.length ? '' : `<div class="calm"><h2>${F ? L('No tenés nada con ese filtro.', 'Nothing of yours matches that filter.') : rest0 ? L(`No tenés nada pendiente en ${esc(project(S.cur)?.name)}.`, `You have nothing pending in ${esc(project(S.cur)?.name)}.`) : did ? L('Terminaste todo lo tuyo.', 'You finished everything of yours.') : L('No tenés nada pendiente.', 'You have nothing pending.')}</h2><p>${F ? L('Sacalo arriba para ver todo lo tuyo.', 'Remove it above to see everything of yours.') : rest0 ? L(`En los otros proyectos te ${rest0 === 1 ? 'queda 1 tarea' : `quedan ${rest0} tareas`}.`, `You have ${rest0 === 1 ? '1 task' : `${rest0} tasks`} left in your other projects.`) : free.length ? L('Estas todavía no son de nadie. Tomá la que quieras.', 'Nobody has these yet. Take any you like.') : L('Lo que te asignen o anotes acá arriba va a aparecer en esta pantalla.', 'Whatever you are assigned or add above will show up here.')}</p>${rest0 && !F ? `<button type="button" class="btn" data-proj="all">${L('Ver todos los proyectos', 'See all projects')}</button>` : ''}</div>`}
      ${free.length ? `<section><ul>${free.map(t => `<li class="tk"><span class="tick">${glyph(t.st)}</span><button type="button" class="tko" data-open="${esc(t.id)}"><b>${esc(t.title)}</b><small>${esc(project(t.p)?.name)}</small></button><button type="button" class="btn sm" data-mineit="${esc(t.id)}">${L('La hago yo', 'I will do it')}</button></li>`).join('')}</ul></section>` : ''}
      ${more.length ? this.rest ? sec(L('Más adelante', 'Later on'), more) : `<button type="button" class="lk" data-rest>${L(`Ver ${more.length} más adelante`, `See ${more.length} later on`)}</button>` : ''}
      ${did && l.length ? `<p class="nil did">${L(did === 1 ? 'Hoy terminaste 1 tarea.' : `Hoy terminaste ${did} tareas.`, did === 1 ? 'You finished 1 task today.' : `You finished ${did} tasks today.`)}</p>` : ''}</div>
    <aside class="news">${first}<h2>${L('Novedades', 'Updates')}</h2>${news.length ? `<ol>${news.map(g => `<li class="${g.at > this.mark ? 'new' : ''}">${av(g.who) || '<span class="av none">?</span>'}<p><b>${esc(person(g.who)?.name || L('Alguien', 'Someone'))}</b> ${line(g)}<time data-at="${g.at}">${since(g.at)}</time></p></li>`).join('')}</ol>` : `<p class="nil">${L('Cuando alguien cambie o comente algo tuyo, te enterás acá.', 'When someone changes or comments on something of yours, you will hear about it here.')}</p>`}</aside></div>`;
  },
  /* A qué proyecto va: el último que se eligió acá */
  into() { const l = openPj(), k = ls.get('hermes:into'); return S.cur !== 'all' ? S.cur : (l.find(p => p.id === k) || l[0])?.id; },
  hint: () => L('Podés escribir la fecha al final: «Llamar a Juan mañana»', 'You can end with a date: “Call John tomorrow”'),
  /* Primeros pasos: se tildan solos y desaparecen al completarlos */
  first() {
    if (ls.get('hermes:hi:' + Cloud.team?.id)) return ''; const demo = Cloud.team?.demo, l = demo ? Demo.steps() : [[L('Crear un proyecto', 'Create a project'), S.projects.length, 'newproj'], [L('Ponerle fecha a una tarea', 'Give a task a date'), S.tasks.some(t => t.e != null), 'newtask'], [L('Terminar una tarea', 'Finish a task'), S.tasks.some(t => t.st === 'done'), 'toboard'], [L('Invitar a alguien', 'Invite someone'), (Cloud.team?.members?.length || 1) > 1, 'team']]; if (l.every(x => x[1])) return '';
    return `<section class="hi"><h2>${demo ? L('Para probar', 'Things to try') : L('Para arrancar', 'To get started')}<button type="button" data-act="nohi">${L('Ocultar', 'Hide')}</button></h2><ul>${l.map(([n, ok, a]) => `<li>${ok ? `<span class="ok">${glyph('done')}${n}</span>` : `<button type="button" data-act="${a}">${glyph('todo')}${n}${ic('right')}</button>`}</li>`).join('')}</ul></section>`;
  },
  after(v, o) {
    if (o.fresh || !this.mark) this.mark = seenAt(); clearTimeout(this.tm); this.tm = setTimeout(() => { if (ui.view === 'mine' && !document.hidden && !gated() && unread()) { ls.put(seenKey(), Date.now()); shell(); } }, 2500);
    if ($('#qkp')) $('#qkp').onchange = e => { ls.put('hermes:into', e.target.value); draw(); $('#qkt').focus(); };
    const i = $('#qkt'); if (!i) return; if (this.draft) i.value = this.draft; const show = () => { this.draft = i.value; const g = i.value.trim() && gist(words(i.value)); $('#qkh').textContent = g ? g[0].toUpperCase() + g.slice(1) : this.hint(); $('#qkh').classList.toggle('on', !!g); }; i.oninput = show; show();
    $('#qk').onsubmit = e => { e.preventDefault(); const x = i.value.trim(); if (!x) return i.focus(); if (!openPj().length) return openProject(); this.draft = i.value = ''; const { t, say } = quickTask(x, { who: S.me, p: this.into() }); commit(s => { s.tasks.push(t); return [entry('add', t)]; }, { say: say || L('Agregada a tu lista.', 'Added to your list.') }); $('#qkt').focus(); };
  }
};
/* Como "ago", pero con el día cuando no fue hoy */
const since = at => { const d = D.of(new Date(at)), T = D.today(); return d === T ? ago(at) : d === T - 1 ? L('ayer', 'yesterday') : D.short(d); };
