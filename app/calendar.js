/* Calendario: el día en que vence cada cosa. Se arrastra a otro día */
VIEWS.cal = {
  first() { const n = new Date(); return D.of(new Date(n.getFullYear(), n.getMonth() + ui.month, 1)); },
  html() {
    if (!S.projects.length) return empty(); const f = this.first(), T = D.today(), m = new Date(f * 864e5).getUTCMonth(), a = f - D.dow(f); let last = f + 27; while (new Date((last + 1) * 864e5).getUTCMonth() === m) last++; const z = last + 6 - D.dow(last), by = {}; shown().forEach(t => { if (t.e != null) (by[t.e] ??= []).push(t); });
    const flags = {}; S.projects.forEach(p => { if (p.due != null && (S.cur === 'all' || S.cur === p.id)) (flags[p.due] ??= []).push(p); });
    let c = ''; for (let i = a; i <= z; i++) { const l = by[i] || [], g = flags[i] || [], max = 3 - Math.min(1, g.length);
      c += `<div class="day${l.length + g.length < 3 ? ' few' : ''}${i < f || i > last ? ' out' : ''}${D.off(i) ? ' off' : ''}${i === T ? ' now' : ''}${i === ui.day ? ' sel' : ''}" data-day="${i}"><button type="button" class="n" data-pick="${i}" data-focus="d-${i}" aria-label="${D.long(i)}, ${l.length} ${L('tareas', 'tasks')}"${i === ui.day ? ' aria-pressed="true"' : ''}>${D.num(i)}</button>${g.slice(0, 1).map(p => `<span class="flag" title="${esc(p.name)}">${ic('flag')}<b>${esc(p.name)}</b></span>`).join('')}${l.slice(0, l.length > max ? max - 1 : max).map(t => `<button type="button" class="ev s-${t.st}${late(t) ? ' is-late' : ''}${t.st === 'done' ? ' ok' : ''}" data-task="${esc(t.id)}" data-open="${esc(t.id)}" data-flip="${esc(t.id)}" title="${esc(t.title)}">${glyph(t.st)}<b>${esc(t.title)}</b></button>`).join('')}${l.length > max ? `<button type="button" class="more" data-pick="${i}">+${l.length - max + 1}<b> ${L('más', 'more')}</b></button>` : ''}</div>`; }
    const sel = by[ui.day] || [], fl = flags[ui.day] || [];
    return headBar(`<span class="mon">${D.month(f)}</span>`, `<div class="nav"><button class="btn sq" data-mon="-1" aria-label="${L('Mes anterior', 'Previous month')}">${ic('left')}</button><button class="btn" data-mon="0">${L('Hoy', 'Today')}</button><button class="btn sq" data-mon="1" aria-label="${L('Mes siguiente', 'Next month')}">${ic('right')}</button></div>`) +
    `<div class="cal"><div class="grid"><div class="dows" aria-hidden="true">${[0, 1, 2, 3, 4, 5, 6].map(i => `<span>${D.wd(a + i)}</span>`).join('')}</div><div class="days">${c}</div></div>
    <aside class="dayl"><h2>${D.long(ui.day)}</h2>${fl.map(p => `<p class="flag big">${ic('flag')}${L('Se entrega', 'Due')}: ${esc(p.name)}</p>`).join('')}${sel.length ? `<ul>${sel.map(t => `<li>${rowTask(t)}</li>`).join('')}</ul>` : fl.length ? '' : `<p class="nil">${L('No vence nada este día.', 'Nothing is due this day.')}</p>`}<button class="btn" data-newon="${ui.day}">${ic('plus')}${L('Agregar en este día', 'Add on this day')}</button></aside></div>`;
  },
  down(e) {
    const el = e.target.closest('.ev'); if (!el) return; const t = task(el.dataset.task); let g, to = null;
    drag(e, {
      start: () => { const r = el.getBoundingClientRect(); g = el.cloneNode(true); g.classList.add('ghost'); Object.assign(g.style, { width: Math.max(150, r.width) + 'px', left: r.left + 'px', top: r.top + 'px' }); document.body.append(g); el.style.opacity = .25; },
      move: (v, dx, dy) => { g.style.transform = `translate(${dx}px,${dy}px)`; const c = document.elementsFromPoint(v.clientX, v.clientY).find(x => x.dataset?.day); $$('.day.over').forEach(x => x !== c && x.classList.remove('over')); to = c ? +c.dataset.day : null; c?.classList.add('over'); },
      end: (v, ok) => { g.remove(); if (!ok || to == null || to === t.e) return draw(); let n = 0; const k = to - t.e; commit(() => { const r = setDates(t, t.s + k, to); n = r.n; ui.day = to; return r.logs; }); toast(sayDates(t, n), true); }
    });
  }
};
const rowTask = t => `<button type="button" class="row${late(t) ? ' is-late' : ''}" data-open="${esc(t.id)}">${glyph(t.st)}<span><b>${esc(t.title)}</b><small>${stName(t.st)}${S.cur === 'all' ? ' · ' + esc(project(t.p)?.name) : ''}</small></span>${t.who ? av(t.who) : ''}</button>`;
