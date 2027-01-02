/* Lo que se ve cuando algo falla, y la lista para quien está a cargo de Hermes */
{ let once = false; Faults.context(() => gated() ? 'entrada' : ui.view + (dlg.open ? '/' + dlgKind : '') + (Cloud.team?.demo ? ' prueba' : ''));
  /* Una sola vez por visita, para no asustar. Lo que no salió todavía queda guardado, así que recargar no pierde nada */
  Faults.onTell(() => { if (once || gated()) return; once = true; setTimeout(() => { const b = document.createElement('div'); b.className = 'toast'; b.innerHTML = `<span>${L('Algo no salió bien. Si ves algo raro, recargá.', 'Something went wrong. If anything looks off, reload.')}</span><button type="button">${L('Recargar', 'Reload')}</button>`; $('button', b).onclick = () => location.reload(); const box = $('#toasts'); if (dlg.open) dlg.append(box); box.append(b); setTimeout(() => b.remove(), 9000); }, 60); }); }
const Ops = (() => {
  let l = null, who = null;   // null: no es quien está a cargo, o todavía no se sabe
  /* Se pregunta una vez por cuenta: a casi nadie le corresponde */
  const load = async o => { const u = Cloud.user?.id; if (!u || Cloud.team?.demo) return null; if (o === undefined && who === u) return l; l = await Api.rpc('faults', { o: o ?? null }); who = u; return l; };
  const row = () => { const n = l.filter(x => !x.ok).length; return `<button type="button" data-act="faults">${ic('help')}<span><b>${L('Errores de Hermes', 'Hermes errors')}</b><small>${n ? L(n === 1 ? '1 sin revisar' : `${n} sin revisar`, `${n} to review`) : L('Ninguno sin revisar', 'None to review')}</small></span></button>`; };
  const open = async () => {
    openDlg('faults', `${head(L('Errores de Hermes', 'Hermes errors'))}<p class="nil">${L('Buscando…', 'Loading…')}</p>`); try { if (!await load({})) return closeDlg(); } catch (e) { $('.nil', dlg).textContent = oops(e); return; } if (dlgKind === 'faults') paint();
  };
  const paint = () => {
    const a = l.filter(x => !x.ok), z = l.filter(x => x.ok), li = x => `<li><div><b>${esc(x.m)}</b><code>${esc(x.at || '')}</code><small>${esc([L(x.n === 1 ? '1 vez' : `${x.n} veces`, x.n === 1 ? 'once' : `${x.n} times`), since(Date.parse(x.last)), x.page, x.nav, x.w ? x.w + ' px' : '', x.lang].filter(Boolean).join(' · '))}</small></div>${x.ok ? '' : `<button type="button" class="btn sm" data-fx="${esc(x.id)}">${L('Ya está', 'Fixed')}</button>`}</li>`;
    openDlg('faults', `${head(L('Errores de Hermes', 'Hermes errors'))}<p class="lead">${L('Lo que le falló a alguien mientras usaba Hermes. No dice a quién ni qué había escrito.', 'What failed for someone while using Hermes. It does not say who, or what they had written.')}</p>${a.length ? `<ul class="flt1">${a.map(li).join('')}</ul>` : `<p class="nil">${L('No hay ninguno sin revisar.', 'Nothing to review.')}</p>`}${z.length ? `<details class="old1"><summary>${L(`Revisados (${z.length})`, `Reviewed (${z.length})`)}</summary><ul class="flt1">${z.map(li).join('')}</ul></details>` : ''}`);
    $$('[data-fx]', dlg).forEach(b => { b.onclick = async () => { b.disabled = true; try { await load({ ok: b.dataset.fx }); paint(); } catch (e) { b.disabled = false; toast(oops(e)); } }; });
  };
  return { load, row, open };
})();
ACT0.faults = Ops.open;
