/* Columnas del tablero: el equipo arma las suyas. Las cambia quien administra y valen para todos.
   Se trabaja sobre una copia y se guarda todo junto, así un solo Deshacer deja el tablero como estaba.
   Cada columna "cuenta como" uno de los cinco estados: de ahí salen los atrasos, los números y los avisos */
ICON.rise = '<path d="M12 19V5M6 11l6-6 6 6"/>'; ICON.fall = '<path d="M12 5v14M6 13l6 6 6-6"/>';
function openCols() {
  if (barred() || !boss()) return; const MAX = 12, base = k => ST.find(s => s.id === k).name; let l = cols().map(c => ({ src: c.id, name: c.name, k: c.k }));
  const count = c => c.src ? S.tasks.filter(t => colOf(t).id === c.src).length : 0, same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const say = n => L(n === 1 ? '1 tarea' : `${n} tareas`, n === 1 ? '1 task' : `${n} tasks`);
  openDlg('cols', `<form id="cf">${head(L('Columnas del tablero', 'Board columns'))}<p class="lead">${L('Ponelas como trabaja tu equipo. Los cambios los ve todo el equipo.', 'Set them up the way your team works. Everyone on the team sees the changes.')}</p><ol class="cls" id="cl"></ol><button type="button" class="lk cla" id="cad">${ic('plus')}${L('Agregar una columna', 'Add a column')}</button><p class="hint" id="cgone" aria-live="polite"></p><p class="err" id="cerr" role="alert"></p><footer><button class="btn go">${L('Guardar', 'Save')}</button><button type="button" class="btn" id="cdef">${L('Volver a las cinco de siempre', 'Back to the usual five')}</button></footer></form>`);
  const box = $('#cl'), plainSet = () => l.length === ST.length && l.every((c, i) => c.k === ST[i].id && same(c.name, ST[i].name));
  /* A dónde van las tareas de una columna que se saca: a la que cuente como lo mismo, o a la anterior que haya */
  const rows = () => l.map((c, i) => ({ ...c, id: ST.some(s => s.id === c.src) ? c.k === c.src ? c.src : '' : c.src })), heir = k => colIn(k, '', l.map((c, i) => ({ id: c.src === c.k ? c.k : 'x' + i, k: c.k, c }))).c;
  const gone = () => cols().filter(o => !l.some(c => c.src === o.id)).map(o => ({ o, n: count({ src: o.id }) })).filter(x => x.n);
  function paint(at, q) {
    box.innerHTML = l.map((c, i) => `<li data-i="${i}"><span class="cgl">${glyph(c.k)}</span><input class="cn" maxlength="30" autocomplete="off" value="${esc(c.name)}" aria-label="${L(`Nombre de la columna ${i + 1}`, `Name of column ${i + 1}`)}"><label class="cas"><span>${L('Cuenta como', 'Counts as')}</span><select class="rol" aria-label="${L('Cuenta como', 'Counts as')}">${ST.map(s => `<option value="${s.id}"${s.id === c.k ? ' selected' : ''}>${s.name}</option>`).join('')}</select></label><span class="cmv"><button type="button" class="btn sq" data-mv="-1"${i ? '' : ' disabled'} aria-label="${L('Mover antes', 'Move earlier')}">${ic('rise')}</button><button type="button" class="btn sq" data-mv="1"${i < l.length - 1 ? '' : ' disabled'} aria-label="${L('Mover después', 'Move later')}">${ic('fall')}</button><button type="button" class="btn sq" data-rm aria-label="${L('Sacar la columna', 'Remove the column')}">${ic('bin')}</button></span></li>`).join('');
    $('#cad').hidden = l.length >= MAX; $('#cdef').hidden = plainSet(); $('#cerr').textContent = '';
    $('#cgone').textContent = l.length ? gone().map(({ o, n }) => L(`«${o.name}»: ${n === 1 ? 'su tarea pasa' : `sus ${n} tareas pasan`} a «${heir(o.k).name || base(heir(o.k).k)}».`, `“${o.name}”: ${n === 1 ? 'its task moves' : `its ${n} tasks move`} to “${heir(o.k).name || base(heir(o.k).k)}”.`)).join(' ') : '';
    if (at != null) { const r = box.children[at], e = r && (q && $(q, r) && !$(q, r).disabled ? $(q, r) : $('.cn', r)); e?.focus({ preventScroll: true }); r?.scrollIntoView({ block: 'nearest' }); }
  }
  const at = e => +e.target.closest('li').dataset.i;
  box.oninput = e => { if (e.target.classList.contains('cn')) { l[at(e)].name = e.target.value; $('#cdef').hidden = plainSet(); $('#cerr').textContent = ''; } };
  box.onchange = e => { if (e.target.tagName === 'SELECT') { const i = at(e); l[i].k = e.target.value; paint(i, 'select'); } };
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = at(e); if ('rm' in b.dataset) { if (l.length < 3) return fail(L('Tienen que quedar al menos dos.', 'At least two must stay.')); l.splice(i, 1); return paint(Math.min(i, l.length - 1), '[data-rm]'); } const d = +b.dataset.mv; l.splice(i + d, 0, ...l.splice(i, 1)); paint(i + d, `[data-mv="${d}"]`); };
  /* La nueva entra antes de la última, que casi siempre es la de lo terminado */
  $('#cad').onclick = () => { const i = l.at(-1)?.k === 'done' ? l.length - 1 : l.length; l.splice(i, 0, { src: '', name: '', k: 'doing' }); paint(i); };
  $('#cdef').onclick = () => { const o = cols(); l = ST.map(s => ({ src: o.some(c => c.id === s.id) ? s.id : '', name: s.name, k: s.id })); paint(); };
  const fail = (m, i) => { $('#cerr').textContent = m; if (i != null) $('.cn', box.children[i])?.focus(); };
  $('#cf').onsubmit = e => {
    e.preventDefault(); l.forEach(c => { c.name = c.name.replace(/\s+/g, ' ').trim(); }); const no = l.findIndex(c => !c.name), dup = l.findIndex((c, i) => l.some((d, j) => j < i && same(c.name, d.name)));
    if (no >= 0) return fail(L('A esta le falta el nombre.', 'This one needs a name.'), no); if (dup >= 0) return fail(L('Hay dos con el mismo nombre.', 'Two of them have the same name.'), dup);
    for (const k of ['todo', 'done']) if (!l.some(c => c.k === k)) return fail(L(`Tiene que haber una que cuente como «${base(k)}».`, `One of them has to count as “${base(k)}”.`));
    /* Una de las de siempre que pasa a contar como otra cosa deja de ser esa: recibe un nombre propio */
    const old = cols(), now = plainSet() ? [] : rows().map((c, i) => { const id = c.id || (!l.some(x => x.src === c.k && x.k === c.k) && !l.slice(0, i).some(x => x.k === c.k) ? c.k : H.id()); return { id, name: id === c.k && same(c.name, base(c.k)) ? '' : c.name, k: c.k, o: i }; });
    const moved = S.tasks.map(t => [t, colOf(t, old)]);
    closeDlg(); commit(s => {
      s.cols = now; const C = cols();
      moved.forEach(([t, o]) => { const i = l.findIndex(c => c.src === o.id), to = i >= 0 ? C[i] : colIn(o.k, '', C); if (t.st !== to.k) { t.d = to.k === 'done' ? t.d ?? D.today() : null; t.st = to.k; } if (to.id === to.k) delete t.col; else t.col = to.id; });
      return [entry('cols')];
    }, { say: L('Columnas guardadas.', 'Columns saved.') });
  };
  paint();
}
ACT0.cols = openCols;
