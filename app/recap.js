/* El resumen de la semana: se arma solo con lo que pasó, se retoca acá mismo y se manda. No guarda nada: sale siempre de las tareas */
function openRecap() {
  const T = D.today(), o = { w: 0, p: project(S.cur) ? S.cur : 'all', done: 1, now: 1, next: 1, late: 1, who: 0 }; try { const s = JSON.parse(ls.get('hermes:recap')); ['done', 'now', 'next', 'late', 'who'].forEach(k => { if (k in s) o[k] = +!!s[k]; }); } catch { }
  const pjs = () => openPj().filter(p => o.p === 'all' || p.id === o.p).concat(project(o.p)?.arc ? project(o.p) : []), cap = s => s[0].toUpperCase() + s.slice(1);
  function text() {
    const a = T - D.dow(T) - 7 * o.w, z = a + 6, by = (x, y) => (x.e ?? 1e9) - (y.e ?? 1e9), to = t => t.e == null ? '' : t.e === T ? L(', para hoy', ', due today') : L(`, para el ${D.short(t.e)}`, `, due ${D.short(t.e)}`), nm = t => o.who && person(t.who) ? ` (${person(t.who).name})` : '';
    const parts = pjs().map(p => {
      const l = S.tasks.filter(t => t.p === p.id && t.st !== 'idea'), open = l.filter(t => t.st !== 'done').sort(by), sec = (on, n, q, f) => on && q.length ? `${n}\n${q.map(t => `• ${t.title}${f(t)}${nm(t)}`).join('\n')}` : '', lt = t => o.late && late(t);
      const b = [sec(o.done, L('Terminado', 'Finished'), l.filter(t => t.st === 'done' && t.d >= a && t.d <= z).sort((x, y) => x.d - y.d), () => ''), sec(o.now, L('En marcha', 'In progress'), open.filter(t => (t.st === 'doing' || t.st === 'review') && !lt(t)), t => late(t) ? '' : to(t)),
        sec(o.next, L('Lo que viene', 'Coming up'), open.filter(t => t.st === 'todo' && t.e >= T && t.e <= z + 7), to), sec(o.late, L('Atrasado', 'Late'), open.filter(late), t => L(`, era para el ${D.short(t.e)}`, `, was due ${D.short(t.e)}`))].filter(Boolean);
      const d = l.filter(t => t.st === 'done').length, foot = p.due != null && d < l.length ? L(`Entrega: ${D.long(p.due)}. ${d === 1 ? 'Va 1 tarea hecha' : `Van ${d} tareas hechas`} de ${l.length}.`, `Due: ${D.long(p.due)}. ${d} of ${l.length} tasks done.`) : ''; return b.length ? [p.name.toUpperCase(), ...b, foot].filter(Boolean).join('\n\n') : '';
    }).filter(Boolean);
    return parts.length ? [L(`Semana del ${D.short(a)} al ${D.short(z)}`, `Week of ${D.short(a)} to ${D.short(z)}`), ...parts].join('\n\n').slice(0, 4000) : '';
  }
  const chips = [['done', L('Terminado', 'Finished')], ['now', L('En marcha', 'In progress')], ['next', L('Lo que viene', 'Coming up')], ['late', L('Atrasado', 'Late')], ['who', L('Quién lo hace', 'Who does it')]], share = !!navigator.share && matchMedia('(pointer:coarse)').matches, pl = openPj().concat(project(o.p)?.arc ? project(o.p) : []);
  openDlg('recap', `${head(L('Resumen de la semana', 'Weekly summary'))}<p class="rcs">${L('Se armó solo con lo que pasó en Hermes. Cambiale lo que quieras y mandalo.', 'Put together from what happened in Hermes. Change anything you like and send it.')}</p>
  <div class="two">${field(L('Proyecto', 'Project'), `<select id="rcp"><option value="all">${L('Todos los proyectos', 'All projects')}</option>${pl.map(p => `<option value="${esc(p.id)}"${p.id === o.p ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`)}${field(L('Semana', 'Week'), `<select id="rcw"><option value="0">${L('Esta', 'This')}</option><option value="1">${L('La anterior', 'Last')}</option></select>`)}</div>
  <div class="rcc" role="group" aria-label="${L('Qué incluir', 'What to include')}">${chips.map(([k, n]) => `<button type="button" data-rc="${k}" aria-pressed="${!!o[k]}">${ic('check')}${n}</button>`).join('')}</div>
  <textarea id="rct" maxlength="4000" spellcheck="false" aria-label="${L('Texto del resumen', 'Summary text')}"></textarea>
  <footer><button type="button" class="btn go" id="rcy">${ic('copy')}${L('Copiar', 'Copy')}</button>${share ? `<button type="button" class="btn" id="rch">${ic('up')}${L('Compartir', 'Share')}</button>` : ''}${guest() ? '' : `<button type="button" class="btn" id="rcm">${ic('send')}<span>${L('Mandar al chat', 'Send to chat')}</span></button>`}</footer>`);
  const t = $('#rct'); let made = '';
  const fill = () => { made = text(); t.value = made; t.placeholder = L('Con lo que elegiste no hay nada para contar. Probá con la semana anterior o sumá algo arriba.', 'There is nothing to tell with what you chose. Try last week or add something above.'); t.scrollTop = 0; made = t.value; ready(); }, ready = () => $$('#rcy,#rch,#rcm', dlg).forEach(b => { b.disabled = !t.value.trim(); });
  /* Si ya lo retocaron, cambiar una opción lo arma de nuevo: se pregunta antes */
  const turn = async (fn, back) => { if (t.value !== made && !await sure(L('¿Lo armo de nuevo?', 'Put it together again?'), L('Se pierde lo que cambiaste a mano.', 'What you changed by hand will be lost.'), L('Armar de nuevo', 'Start again'))) return back?.(); fn(); fill(); };
  t.oninput = ready; $('#rcp').onchange = e => turn(() => { o.p = e.target.value; }, () => { e.target.value = o.p; }); $('#rcw').onchange = e => turn(() => { o.w = +e.target.value; }, () => { e.target.value = o.w; });
  $$('[data-rc]', dlg).forEach(b => { b.onclick = () => turn(() => { const k = b.dataset.rc; o[k] = +!o[k]; b.setAttribute('aria-pressed', !!o[k]); ls.put('hermes:recap', JSON.stringify({ done: o.done, now: o.now, next: o.next, late: o.late, who: o.who })); }); });
  $('#rcy').onclick = async () => { try { await navigator.clipboard.writeText(t.value); toast(L('Resumen copiado. Pegalo donde quieras.', 'Summary copied. Paste it anywhere.')); } catch { t.focus(); t.select(); toast(L('Copialo desde acá: ya está marcado.', 'Copy it from here: it is already selected.')); } };
  if ($('#rch')) $('#rch').onclick = () => navigator.share({ text: t.value }).catch(() => { });
  if ($('#rcm')) $('#rcm').onclick = () => { const r = project(o.p) && !project(o.p).arc ? 'p:' + o.p : 'all', v = t.value.trim(); closeDlg(); if (Chat.put(r, v)) toast(L(`Mandado a ${Chat.title(r)}.`, `Sent to ${Chat.title(r)}.`)); };
  fill();
}
