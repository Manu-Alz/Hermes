/* Tablero: una columna por estado. Se arrastra, o se cambia desde la tarea */
VIEWS.board = {
  quick() { const T = D.today(), end = T + 6 - D.dow(T); return { all: [L('Todo', 'Everything'), () => true], late: [L('Atrasadas', 'Late'), late], week: [L('Esta semana', 'This week'), t => t.st !== 'done' && t.e != null && t.e >= T && t.e <= end], hot: [L('Urgentes', 'Urgent'), t => t.hot && t.st !== 'done'] }; },
  html() {
    if (empty()) return empty(); const Q = this.quick(), base = shown(), list = base.filter(Q[ui.quick][1]);
    const any = filt().length || ui.quick !== 'all'; return headBar(L('Tablero', 'Board'), `<div class="quick" role="group" aria-label="${L('Mostrar', 'Show')}">${Object.entries(Q).map(([k, [n, f]]) => { const c = base.filter(f).length; return `<button type="button" class="chip${k === 'late' && c ? ' late' : ''}" data-quick="${k}" aria-pressed="${ui.quick === k}">${n}${k === 'all' ? '' : ` <b>${c}</b>`}</button>`; }).join('')}</div><div class="seg md" role="group" aria-label="${L('Cómo verlo', 'Layout')}">${[['cols', 'board', L('Columnas', 'Columns')], ['list', 'list', L('Lista', 'List')]].map(([k, i, n]) => `<button type="button" data-mode="${k}" aria-pressed="${ui.mode === k}" aria-label="${n}" title="${n}">${ic(i)}</button>`).join('')}</div>`) + (ui.mode === 'list' ? LIST.html(list) : `<div class="cst" role="group" aria-label="${L('Ir a una etapa', 'Go to a stage')}">${ST.map(s => `<button type="button" data-stage="${s.id}" aria-label="${s.name}">${glyph(s.id)}<span>${s.name}</span><b>${list.filter(t => t.st === s.id).length}</b></button>`).join('')}</div><div class="board" data-keep="board">${ST.map(s => { let l = list.filter(t => t.st === s.id); if (s.id === 'done') l = l.slice().sort((a, b) => (b.d || 0) - (a.d || 0)); return `<section class="col" data-col="${s.id}" aria-label="${s.name}"><h2>${glyph(s.id)}${s.name}<span>${l.length}</span></h2><div class="cards" data-keep="c-${s.id}">${l.map(t => this.card(t)).join('')}${l.length ? '' : `<p class="nil">${any ? L('Nada con ese filtro.', 'Nothing matches that filter.') : { idea: L('Lo que se les ocurra, sin fecha todavía.', 'Anything that comes up, no date needed yet.'), todo: L('No queda nada por empezar.', 'Nothing left to start.'), doing: L('Nadie está con nada ahora.', 'Nobody is on anything right now.'), review: L('Nada esperando revisión.', 'Nothing waiting for review.'), done: L('Acá se junta lo terminado.', 'Finished work gathers here.') }[s.id]}</p>`}</div>
      <form class="add" data-add="${s.id}"><input maxlength="200" data-focus="add-${s.id}" placeholder="${s.id === 'idea' ? L('Anotar una idea', 'Jot down an idea') : L('Agregar tarea', 'Add a task')}" aria-label="${L('Agregar en', 'Add to')} ${s.name}"><button aria-label="${L('Agregar', 'Add')}">${ic('plus')}</button></form></section>`; }).join('')}</div>`);
  },
  card(t) {
    const w = when(t), c = t.check, n = c.filter(x => x.d).length, wait = t.st === 'todo' && t.dep.map(task).find(d => d && d.st !== 'done');
    const kick = S.cur === 'all' ? project(t.p)?.name : '', hot = t.hot && t.st !== 'done';
    return `<article class="card${late(t) ? ' is-late' : ''}" data-task="${esc(t.id)}" data-flip="${esc(t.id)}">${kick ? `<p class="pj">${esc(kick)}</p>` : ''}<button type="button" class="tick" data-tick="${esc(t.id)}" aria-label="${t.st === 'done' ? L('Volver a abrir', 'Reopen') : L('Marcar como hecha', 'Mark as done')}: ${esc(t.title)}">${glyph(t.st)}</button>
    <button type="button" class="ttl" data-open="${esc(t.id)}" data-focus="t-${esc(t.id)}">${esc(t.title)}</button>
    ${t.tags.length ? `<p class="tgs">${t.tags.map(g => `<span class="tg">${esc(g)}</span>`).join('')}</p>` : ''}
    ${wait ? `<p class="wait">${L('Espera a', 'Waiting for')}: ${esc(wait.title)}</p>` : ''}
    ${c.length && t.st !== 'done' ? `<div class="prog" role="img" aria-label="${n} ${L('de', 'of')} ${c.length} ${L('pasos', 'steps')}" title="${n} ${L('de', 'of')} ${c.length} ${L('pasos', 'steps')}">${c.map((x, k) => `<i${k < n ? ' class="on"' : ''}></i>`).join('')}</div>` : ''}
    <footer>${hot ? `<span class="hot">${L('Urgente', 'Urgent')}</span>` : ''}${w ? `<span class="due">${w}</span>` : ''}${t.rep ? `<span class="rp" title="${REP[t.rep][0]}">${ic('rep')}</span>` : ''}${t.files ? `<span class="rp cn" title="${L('Archivos', 'Files')}">${ic('clip')}${t.files.length}</span>` : ''}${t.who ? av(t.who) : ''}</footer></article>`;
  },
  /* En el celular se arranca en Por hacer: es lo que se viene a mirar */
  after(v, o) { const b = $('.board', v); if (!b) return; if (o.fresh && innerWidth <= 760) this.stage('todo', true); b.onscroll = () => this.at(); requestAnimationFrame(() => this.at()); },
  /* En el celular se ve una etapa por vez: la fila de arriba dice cuál es y salta a las otras */
  stage(id, now) { const b = $('.board'), c = $(`[data-col=${id}]`, b); b?.scrollTo({ left: c.offsetLeft - b.offsetLeft, behavior: now || still.matches ? 'auto' : 'smooth' }); },
  at() { const b = $('.board'); if (!b) return; const l = $$('.col', b), x = b.scrollLeft, k = x + b.clientWidth >= b.scrollWidth - 4 ? l.length - 1 : l.reduce((m, c, i) => Math.abs(c.offsetLeft - b.offsetLeft - x) < Math.abs(l[m].offsetLeft - b.offsetLeft - x) ? i : m, 0); $$('.cst button').forEach((e, i) => i === k ? e.setAttribute('aria-current', 'true') : e.removeAttribute('aria-current')); },
  down(e) {
    const el = e.target.closest('.card'); if (!el || e.target.closest('.tick')) return; const id = el.dataset.task; let g, r, slot, col, before, raf = 0, px = 0;
    const box = $('.board');
    drag(e, {
      start: () => { r = el.getBoundingClientRect(); g = el.cloneNode(true); g.removeAttribute('data-task'); g.classList.add('ghost'); Object.assign(g.style, { width: r.width + 'px', left: r.left + 'px', top: r.top + 'px' }); document.body.append(g); slot = document.createElement('div'); slot.className = 'slot'; slot.style.height = r.height + 'px'; el.before(slot); el.style.display = 'none'; box.style.scrollSnapType = 'none'; const f = () => { raf = requestAnimationFrame(f); const b = box.getBoundingClientRect(), k = 56; if (px && px < b.left + k) box.scrollLeft -= 9; else if (px > b.right - k) box.scrollLeft += 9; }; f(); },
      move: (v, dx, dy) => {
        px = v.clientX; g.style.transform = `translate(${dx}px,${dy}px) rotate(1.2deg)`; const c = document.elementsFromPoint(v.clientX, v.clientY).find(x => x.classList?.contains('col')); $$('.col.over').forEach(x => x !== c && x.classList.remove('over')); if (!c) return; c.classList.add('over'); col = c.dataset.col;
        const next = $$('.card', c).find(k => k !== el && k.style.display !== 'none' && v.clientY < k.getBoundingClientRect().top + k.offsetHeight / 2); before = next?.dataset.task; const w = $('.cards', c); $('.nil', w)?.remove(); next ? next.before(slot) : w.append(slot);
      },
      end: (v, ok) => {
        cancelAnimationFrame(raf); const t = task(id); g.remove(); slot.remove(); el.style.display = ''; box.style.scrollSnapType = ''; if (!ok || !col) return draw();
        const was = t.st; if (!commit(s => { const i = s.tasks.indexOf(t); s.tasks.splice(i, 1); const j = before ? s.tasks.findIndex(x => x.id === before) : -1; j < 0 ? s.tasks.push(t) : s.tasks.splice(j, 0, t); return setState(t, col); }, { say: '' })) draw(); else if (was !== col) toast(col === 'done' ? sayDone() : L(`Pasó a ${stName(col)}.`, `Moved to ${stName(col)}.`), true);
      }
    });
  }
};
