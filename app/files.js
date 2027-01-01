/* Los archivos del chat y de las tareas: elegirlos, subirlos, verlos y encontrarlos después.
   Van a un lugar privado de Supabase Storage (supabase/04_archivos.sql y 07) y se piden con un enlace que vence en una hora.
   De cada foto se sube también una vista previa liviana, con el mismo nombre y .t al final: es la que se ve en la charla. */
Object.assign(ICON, { clip: '<path d="m19.500 11.500-7.600 7.600a4.700 4.700 0 0 1-6.700-6.700l8-8a3.200 3.200 0 0 1 4.500 4.500l-7.900 7.900a1.600 1.600 0 0 1-2.300-2.300l7.200-7.200"/>', files: '<path d="M4 18.500V6h5.500l2 2.500H20v10z"/>', down: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>', play: '<path d="M8.500 5.500v13l10-6.500z"/>', talk: '<path d="M4.500 5.500h15v10.500H11l-4.500 3.500V16h-2z"/>' });
Object.assign(Api, {
  /* Se sube a mano, y no con la librería, para poder mostrar cuánto falta y cancelar */
  up(path, blob, tick) {
    let x, off = false; const done = (async () => {
      const { data } = await Cloud.sb.auth.getSession(); if (off) throw { stop: true };
      await new Promise((ok, no) => {
        x = new XMLHttpRequest(); x.open('POST', `${CLOUD.url}/storage/v1/object/chat/${path}`); x.setRequestHeader('apikey', CLOUD.key); x.setRequestHeader('authorization', 'Bearer ' + (data.session?.access_token || CLOUD.key)); x.upload.onprogress = e => e.lengthComputable && tick?.(e.loaded / e.total);
        x.onload = () => { let r = {}; try { r = JSON.parse(x.responseText); } catch { } const c = +r.statusCode || x.status; x.status < 300 || c === 409 ? ok() : no({ up: c === 413 ? 'big' : c === 403 || c === 401 ? 'no' : 'net' }); };   // 409: ya había llegado y se cortó la respuesta
        x.onerror = x.ontimeout = () => no({ up: 'net' }); x.onabort = () => no({ stop: true }); const f = new FormData(); f.append('cacheControl', '86400'); f.append('', blob); x.send(f);
      });
    })(); return { done, stop() { off = true; x?.abort(); } };
  },
  sign: async l => { const r = await Cloud.ok(Cloud.sb.storage.from('chat').createSignedUrls(l, 3600)), o = {}; r.forEach(x => { if (x.signedUrl) o[x.path] = x.signedUrl; }); return o; },
  link: async (p, name) => (await Cloud.ok(Cloud.sb.storage.from('chat').createSignedUrl(p, 300, name ? { download: name } : {}))).signedUrl,
  rm: l => Cloud.ok(Cloud.sb.storage.from('chat').remove(l)), space: () => Api.rpc('chat_space', { t: Api.t() }), tidy: () => Cloud.sb.functions.invoke('archivos'),
  files: (room, before) => { let q = Api.q().eq('room', room).not('x->files', 'is', null); if (before) q = q.lt('at', before); return Cloud.ok(q.order('at', { ascending: false }).limit(60)); }
});

const Files = (() => {
  const MB = 1048576, MAX = 25 * MB, TOP = 10, ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, urls = new Map(), mine = new Map(), pool = new Map(); let trays = {}, live = new Set();
  const ext = n => (/\.([a-z0-9]{1,5})$/i.exec(n)?.[1] || '').toUpperCase(), size = s => s < MB ? Math.max(1, Math.round(s / 1024)) + ' KB' : (s / MB).toLocaleString(H.lang === 'es' ? 'es-UY' : 'en-US', { maximumFractionDigits: s < 100 * MB ? 1 : 0 }) + ' MB';
  const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', webp: 'image/webp', gif: 'image/gif', pdf: 'application/pdf', mp4: 'video/mp4', mov: 'video/quicktime', mp3: 'audio/mpeg', m4a: 'audio/mp4' }, typeOf = f => f.type || TYPES[ext(f.name).toLowerCase()] || 'application/octet-stream';
  /* Lo que llega del servidor se revisa antes de usarlo */
  const fix = x => { if (!x?.files) return x || {}; const l = (Array.isArray(x.files) ? x.files : []).filter(f => ID.test(f?.id)).slice(0, TOP).map(f => ({ id: f.id, n: String(f.n || L('Archivo', 'File')).slice(0, 120), s: Math.max(0, +f.s || 0), t: String(f.t || '').slice(0, 100), ...(f.w > 0 && f.h > 0 ? { w: Math.round(+f.w), h: Math.round(+f.h) } : {}) })); const { files, ...r } = x; return l.length ? { ...r, files: l } : r; };
  const kind = f => f.w ? 'pic' : /^video\/(mp4|webm|quicktime)/.test(f.t) ? 'vid' : /^audio\//.test(f.t) ? 'aud' : f.t === 'application/pdf' ? 'pdf' : 'doc', path = (room, f) => `${Api.t()}/${room}/${f.id}`;
  /* En un renglón: para la lista de charlas, las respuestas y los avisos */
  const say = l => { const n = l.length, p = l.filter(f => kind(f) === 'pic').length; return n === 1 ? p ? L('Foto', 'Photo') : l[0].n : p === n ? L(`${n} fotos`, `${n} photos`) : L(`${n} archivos`, `${n} files`); };

  /* ---- Mostrar ---- */
  const card = (f, up) => { const k = kind(f); return `<button type="button" class="fc" data-f="${f.id}"${up ? ' disabled' : ''}><i>${k === 'vid' || k === 'aud' ? ic('play') : esc(ext(f.n).slice(0, 4)) || ic('files')}</i><span><b>${esc(f.n)}</b><small>${size(f.s)}</small></span>${k === 'doc' ? ic('down') : ''}${up ? bar(f) : ''}</button>`; }, bar = f => `<em class="upb" data-up="${f.id}" style="--v:${live0(f.id)}"></em>`, live0 = i => [...live].find(x => x.id === i)?.p || 0;
  const pic = (room, f, x = '') => `<button type="button" class="ph" data-f="${f.id}" aria-label="${L('Ver foto', 'View photo')}: ${esc(f.n)}" ${x}><img data-p="${esc(path(room, f) + '.t')}" data-i="${f.id}" alt="" draggable="false"></button>`;
  function html(m) {
    const l = m.x.files || [], p = l.filter(f => kind(f) === 'pic'), r = l.filter(f => kind(f) !== 'pic'), up = !!m.st; if (!l.length) return '';
    const solo = f => { const k = Math.min(1, 360 / f.w, 300 / f.h); return `style="width:${Math.max(96, Math.round(f.w * k))}px;aspect-ratio:${Math.min(3, Math.max(.5, f.w / f.h)).toFixed(3)}"`; };
    return `<div class="fl0s${up ? ' up' : ''}">${p.length === 1 ? pic(m.room, p[0], solo(p[0])).replace('</button>', up ? bar(p[0]) + '</button>' : '</button>') : p.length ? `<div class="gal${p.length === 2 || p.length === 4 ? ' two' : ''}" style="--r:${Math.min(1.8, Math.max(.75, p.reduce((a, x) => a + x.w / x.h, 0) / p.length)).toFixed(3)}">${p.map(f => pic(m.room, f).replace('</button>', up ? bar(f) + '</button>' : '</button>')).join('')}</div>` : ''}${r.map(f => card(f, up)).join('')}</div>`;
  }
  /* Poner las imágenes. La que ya se bajó se vuelve a usar tal cual, así la charla no parpadea al redibujarse */
  async function fill(root) {
    const need = []; $$('img[data-p]', root).forEach(e => {
      const p = e.dataset.p, old = pool.get(p); if (old && !old.isConnected && old.complete && old.naturalWidth) return e.replaceWith(old); pool.set(p, e);
      e.onload = () => e.classList.add('ok'); e.onerror = () => { const again = !e.dataset.r && !mine.has(e.dataset.i); e.dataset.r = 1; urls.delete(p); if (again) fill(e.parentElement); else e.parentElement.classList.add('gone'); };
      const u = mine.get(e.dataset.i) || fresh(p); u ? e.src = u : need.push(e);
    });
    if (!need.length) return; try { await sign(need.map(e => e.dataset.p)); } catch { return; } need.forEach(e => { const u = fresh(e.dataset.p); u ? e.src = u : e.parentElement?.classList.add('gone'); });
  }
  const fresh = p => { const x = urls.get(p); return x && x.end > Date.now() ? x.u : ''; }, sign = async l => { const r = await Api.sign([...new Set(l)]); Object.entries(r).forEach(([p, u]) => urls.set(p, { u, end: Date.now() + 33e5 })); }, urlOf = async p => { if (!fresh(p)) await sign([p]); const u = fresh(p); if (!u) throw { gone: true }; return u; };
  const sorry = e => toast(e?.gone || /not.found|does not exist/i.test(e?.message) ? L('Ese archivo ya no está.', 'That file is gone.') : oops(e));

  /* ---- Elegir y subir. Empieza a subir apenas se elige, así al mandar ya está ---- */
  const tray = r => trays[r] || [], TK = /^t:/, tid = k => k.slice(2);   // las bandejas de una tarea se llaman t:<tarea>, y sus archivos van todos al lugar "t"
  function add(list, room) {
    if (Plan.locked()) return Plan.stop(); const l = [...list], t = trays[room] ??= [], own = TK.test(room) && task(tid(room)); if (!l.length || TK.test(room) && !own) return; let no = '';
    for (const file of l) {
      if (own && t.length + (own.files?.length || 0) >= H.FMAX) { no = L(`Van hasta ${H.FMAX} archivos por tarea.`, `Up to ${H.FMAX} files per task.`); break; } if (!own && t.length >= TOP) { no = L(`Van hasta ${TOP} archivos por mensaje.`, `Up to ${TOP} files per message.`); break; } if (file.size > MAX) { no = L(`${file.name} pesa ${size(file.size)}. El máximo es 25 MB.`, `${file.name} is ${size(file.size)}. The limit is 25 MB.`); continue; } if (!file.size) { no = L(`${file.name} está vacío.`, `${file.name} is empty.`); continue; }
      const it = { id: uuid(), file, n: file.name.normalize('NFC').slice(-120), s: file.size, t: typeOf(file), room: own ? 't' : room, ...(own ? { task: own.id } : {}), team: Api.t(), p: 0 }; t.push(it); begin(it);
    }
    if (no) toast(no); paint(); clean();
  }
  /* Medidas y vista previa. Si el navegador no sabe abrir esa imagen, va como un archivo más */
  async function look(it) {
    if (!/^image\//.test(it.t) || /svg/.test(it.t)) return; try {
      const b = await createImageBitmap(it.file), k = Math.min(1, 960 / Math.max(b.width, b.height)), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); g.drawImage(b, 0, 0, c.width, c.height);
      const out = (t, q) => new Promise(r => c.toBlob(r, t, q)); let o = await out('image/webp', .82); if (o?.type !== 'image/webp') { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#1b1b1a'; g.fillRect(0, 0, c.width, c.height); o = await out('image/jpeg', .84); }
      if (!o) return; it.w = b.width; it.h = b.height; b.close?.(); it.pre = o; mine.set(it.id, URL.createObjectURL(o));
    } catch { }
  }
  function begin(it) {
    it.bad = ''; it.ok = false; live.add(it); it.done = (async () => {
      if (!it.seen) { await look(it); it.seen = true; paint(); } const p = `${it.team}/${it.room}/${it.id}`, go = async (q, b, f) => { if (it.off) throw { stop: true }; it.job = Api.up(q, b, f); await it.job.done; };
      if (it.pre) await go(p + '.t', it.pre); await go(p, it.file.type === it.t ? it.file : new Blob([it.file], { type: it.t }), v => { it.p = v; tick(it); }); it.p = 1; it.ok = true; tick(it); if (it.task) pinned(it);
    })().catch(async e => { if (!e?.stop) { it.bad = await why(e); it.p = 0; } throw e; }).finally(() => { live.delete(it); paint(); }); it.done.catch(() => { });
  }
  /* Terminó de subir lo de una tarea: recién ahora queda anotado en ella. Los que se suben juntos cuentan como un solo movimiento */
  function pinned(it) {
    const k = 't:' + it.task; trays[k] = tray(k).filter(x => x !== it); if (!trays[k].length) delete trays[k]; if (Cloud.team?.id !== it.team || !task(it.task) || it.off) return discard([it]);
    commit(s => { const t = task(it.task); t.files = [...(t.files || []), { ...meta(it), by: S.me, at: Date.now() }]; const g = s.log[0]; return g?.k === 'file' && g.id2 === t.id && g.who === S.me && Date.now() - g.at < 12e4 ? [] : [entry('file', t, { b: it.n })]; });
  }
  const tick = it => $$(`[data-up="${it.id}"]`).forEach(e => { e.style.setProperty('--v', it.p); e.classList.toggle('end', it.ok); });
  async function why(e) {
    if (e?.up === 'big') return L('Pesa más de 25 MB.', 'It is over 25 MB.'); if (e?.up === 'no') { try { const s = await Api.space(); if (s && s.used >= s.max) return L(`El equipo ya usó sus ${size(s.max)}. Borrá mensajes con archivos para hacer lugar.`, `The team has used its ${size(s.max)}. Delete messages with files to make room.`); } catch { } Plan.refresh(); return L('No se pudo guardar el archivo.', 'The file could not be saved.'); }
    return L('Se cortó la conexión.', 'The connection dropped.');
  }
  /* Para el chat: lo elegido sale de la bandeja y viaja con el mensaje */
  const take = r => { const l = tray(r); delete trays[r]; paint(); return l; }, meta = it => ({ id: it.id, n: it.n, s: it.s, t: it.t, ...(it.w ? { w: it.w, h: it.h } : {}) });
  const finish = async it => { if (it.ok) return; if (!live.has(it)) begin(it); try { await it.done; } catch (e) { throw e?.stop ? e : { up: 1, say: it.bad }; } };
  const discard = l => l.forEach(it => { it.off = true; it.job?.stop(); const p = `${it.team}/${it.room}/${it.id}`; if (it.job) Promise.resolve(Api.rm(it.pre ? [p, p + '.t'] : [p])).catch(() => { }); });
  const erase = m => { const l = (m.x.files || []).flatMap(f => { const p = path(m.room, f); return f.w ? [p, p + '.t'] : [p]; }); return l.length ? Api.rm(l) : null; };
  /* La limpieza de lo que quedó suelto: una vez por día y sin apuro */
  function clean() { if (+ls.get('hermes:tidy') > Date.now() - 864e5) return; ls.put('hermes:tidy', Date.now()); setTimeout(() => Promise.resolve(Api.tidy()).catch(() => { }), 8000); }

  function paint() {
    pins();
    const e = $('.trs'); if (!e) return; const l = tray(Chat.cur), g = $('.log'), end = g && g.scrollHeight - g.scrollTop - g.clientHeight < 80; e.hidden = !l.length; $('.cmp').classList.toggle('has', !!l.length || !!$('#ct')?.value.trim());
    e.innerHTML = l.map((it, i) => `<li class="${mine.has(it.id) ? 'im' : ''}${it.bad ? ' bad' : ''}">${mine.has(it.id) ? `<img src="${mine.get(it.id)}" alt="${esc(it.n)}">` : `<i>${esc(ext(it.n).slice(0, 4)) || ic('files')}</i><span><b>${esc(it.n)}</b><small>${size(it.s)}</small></span>`}${it.bad ? `<button type="button" class="rt" data-tr="${i}" title="${esc(it.bad)}">${ic('rep')}<span>${L('Reintentar', 'Try again')}</span></button>` : `<em class="upb${it.ok ? ' end' : ''}" data-up="${it.id}" style="--v:${it.p}"></em>`}<button type="button" class="qx" data-tx="${i}" aria-label="${L('Quitar', 'Remove')} ${esc(it.n)}">${ic('x')}</button></li>`).join('');
    const w = $('.tw'), say = [...new Set(l.map(it => it.bad).filter(Boolean))].join(' '); if (w && w.textContent !== say) { w.textContent = say; w.hidden = !say; } if (end) g.scrollTop = g.scrollHeight;
  }
  /* ---- En la ficha de una tarea ---- */
  const inTask = () => dlg.open && dlgKind === 'task' && $('#tfl') ? dlg.dataset.id : '', mOf = f => ({ room: 't', who: f.by, at: f.at });
  function pins() {
    const i = inTask(), t = i && task(i), e = $('#tfl'); if (!t) return; const l = t.files || [], up = tray('t:' + i), v = l.filter(f => kind(f) === 'pic'), d = l.filter(f => kind(f) !== 'pic'), no = guest(), x = f => no ? '' : `<button type="button" class="qx" data-fx="${f.id}" aria-label="${L('Quitar', 'Remove')} ${esc(f.n)}">${ic('x')}</button>`; e.closest('.sec').hidden = no && !l.length;
    e.innerHTML = `${l.length || up.length ? `<h3>${L('Archivos', 'Files')}<span>${l.length || ''}</span></h3>` : ''}${v.length ? `<div class="gal">${v.map(f => `<div>${pic('t', f)}${x(f)}</div>`).join('')}</div>` : ''}${d.length || up.length ? `<ul>${d.map(f => `<li>${card(f)}${x(f)}</li>`).join('')}${up.map((f, k) => `<li class="ups${f.bad ? ' bad' : ''}">${mine.has(f.id) ? `<img src="${mine.get(f.id)}" alt="">` : `<i>${esc(ext(f.n).slice(0, 4)) || ic('files')}</i>`}<span><b>${esc(f.n)}</b><small>${f.bad ? `${esc(f.bad)} <button type="button" data-fr="${k}">${L('Reintentar', 'Try again')}</button>` : L('Subiendo', 'Uploading')}</small></span>${f.bad ? '' : `<em class="upb" data-up="${f.id}" style="--v:${f.p}"></em>`}<button type="button" class="qx" data-fc="${k}" aria-label="${L('Cancelar', 'Cancel')} ${esc(f.n)}">${ic('x')}</button></li>`).join('')}</ul>` : ''}${no || l.length + up.length >= H.FMAX ? '' : `<button type="button" class="ln" id="tfa"><span>${l.length ? L('Adjuntar otro archivo', 'Attach another file') : L('Adjuntar fotos o archivos', 'Attach photos or files')}</span>${ic('plus')}</button>`}`; fill(e);
    e.onclick = ev => {
      const b = q => ev.target.closest(q); let y; if (b('#tfa')) { into = 't:' + i; return inp.click(); }
      if (y = b('[data-fx]')) { commit(() => { const q = task(i); q.files = q.files.filter(f => f.id !== y.dataset.fx); if (!q.files.length) delete q.files; return []; }); pins(); return toast(L('Archivo quitado.', 'File removed.'), true); }   // el archivo en sí lo borra la limpieza, un día después: así se puede deshacer
      if (y = b('[data-fc]')) { const [it] = tray('t:' + i).splice(+y.dataset.fc, 1); discard([it]); return pins(); } if (y = b('[data-fr]')) { begin(tray('t:' + i)[+y.dataset.fr]); return pins(); }
      if (y = b('[data-f]')) { const q = task(i).files || [], f = q.find(z => z.id === y.dataset.f); if (f) open(f, mOf(f), q.filter(z => kind(z) === kind(f)).map(z => ({ f: z, m: mOf(z) })), () => task(i) && !gated() && openTask(i)); }
    };
  }
  const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.hidden = true; inp.id = 'fin'; inp.setAttribute('aria-label', L('Elegir archivos', 'Choose files')); let into = ''; document.body.append(inp);
  inp.onchange = () => { add(inp.files, into); inp.value = ''; if (!touch.matches && !TK.test(into)) $('#ct')?.focus(); };
  const choose = () => { if (Plan.locked()) return Plan.stop(); into = Chat.cur; inp.click(); };
  /* Pegar una captura. Si lo copiado también trae texto (una planilla, por ejemplo), gana el texto */
  function paste(e, key = Chat.cur) { const l = [...e.clipboardData?.files || []]; if (!l.length || e.clipboardData.getData('text/plain')) return; e.preventDefault(); const d = new Date(), h = `${d.getHours()}.${String(d.getMinutes()).padStart(2, '0')}`; add(l.map(f => /^image\.\w+$/.test(f.name) ? new File([f], `${L('Captura', 'Screenshot')} ${h}.${f.name.split('.').pop()}`, { type: f.type }) : f), key); }
  dlg.addEventListener('paste', e => { const i = !guest() && inTask(); if (i) paste(e, 't:' + i); });
  /* Soltar archivos arriba de la charla o de la ficha de una tarea */
  let over = 0; const has = e => [...e.dataTransfer?.types || []].includes('Files'), spot = e => gated() || guest() ? '' : inTask() && dlg.contains(e.target) ? 't:' + inTask() : !dlg.open && $('.cmp') && e.target.closest?.('.talk') ? Chat.cur : '', veil = on => { $('.talk')?.classList.toggle('drop', !!on && !TK.test(on)); dlg.classList.toggle('drop', !!on && TK.test(on)); };
  addEventListener('dragover', e => { if (!has(e)) return; e.preventDefault(); const s = spot(e); e.dataTransfer.dropEffect = s ? 'copy' : 'none'; veil(s); clearTimeout(over); over = setTimeout(veil, 180); });
  addEventListener('drop', e => { if (!has(e)) return; e.preventDefault(); veil(); const to = spot(e); if (!to) return; const it = [...e.dataTransfer.items || []], l = [...e.dataTransfer.files].filter((f, i) => !it[i]?.webkitGetAsEntry?.()?.isDirectory); l.length ? add(l, to) : toast(L('Las carpetas no se pueden mandar. Soltá los archivos de adentro.', 'Folders cannot be sent. Drop the files inside.')); });
  addEventListener('beforeunload', e => { if (live.size || Object.values(trays).some(l => l.length)) e.preventDefault(); });

  /* ---- Abrir ---- */
  /* back: a dónde se vuelve al cerrar el visor */
  async function open(f, m, list, back) {
    const k = kind(f); if (/^(pic|vid|aud)$/.test(k)) return view(list?.length ? list : [{ f, m }], Math.max(0, list?.findIndex(x => x.f.id === f.id) ?? 0), null, back); if (k !== 'pdf') return save(f, m);
    const w = window.open('', '_blank'); try { const u = await Api.link(path(m.room, f)); w ? w.location.href = u : location.assign(u); } catch (e) { w?.close(); sorry(e); }   // la ventana se abre antes de pedir el enlace: si no, el navegador la bloquea
  }
  async function save(f, m) { try { const a = document.createElement('a'); a.href = await Api.link(path(m.room, f), f.n); a.download = f.n; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove(); } catch (e) { sorry(e); } }
  function view(list, i, jump, back) {
    let n = 0; openDlg('view', '<div class="vw"></div>'); if (back) dlg.addEventListener('close', () => setTimeout(() => dlg.open || back()), { once: true }); const box = $('.vw');
    const show = async d => {
      i = (i + d + list.length) % list.length; const { f, m } = list[i], k = kind(f), t = ++n, p = path(m.room, f), many = list.length > 1;
      box.innerHTML = `<header>${av(m.who) || '<span class="av none">?</span>'}<p><b>${esc(f.n)}</b><small>${esc([person(m.who)?.name || L('Alguien que ya no está', 'Someone who left'), since(m.at), size(f.s)].join(' · '))}</small></p>${jump ? `<button type="button" class="btn sq" data-vj aria-label="${L('Ver en la charla', 'Show in the chat')}" title="${L('Ver en la charla', 'Show in the chat')}">${ic('talk')}</button>` : ''}<button type="button" class="btn sq" data-vd aria-label="${L('Descargar', 'Download')}" title="${L('Descargar', 'Download')}">${ic('down')}</button><button type="button" class="btn sq" data-close aria-label="${L('Cerrar', 'Close')}">${ic('x')}</button></header><div class="stg">${k === 'pic' ? `<img class="lo" alt="${esc(f.n)}">` : ''}</div>${many ? `<button type="button" class="btn sq vb" data-v="-1" aria-label="${L('Anterior', 'Previous')}">${ic('left')}</button><button type="button" class="btn sq vb fw" data-v="1" aria-label="${L('Siguiente', 'Next')}">${ic('left')}</button><small class="ct0">${i + 1} / ${list.length}</small>` : ''}`;
      const stg = $('.stg', box), lo = $('.lo', box); if (lo) { lo.style.aspectRatio = f.w / f.h; lo.style.setProperty('--w', f.w + 'px'); lo.src = mine.get(f.id) || fresh(p + '.t') || ''; if (!lo.getAttribute('src')) lo.removeAttribute('src'); }
      try {
        const u = await urlOf(p); if (t !== n || !box.isConnected) return; if (k === 'pic') { const hi = new Image(); hi.src = u; try { await hi.decode(); } catch { if (!lo.getAttribute('src')) lo.src = await urlOf(p + '.t'); return; } if (t === n) lo.src = u; }
        else { const e = document.createElement(k === 'vid' ? 'video' : 'audio'); e.controls = true; e.playsInline = true; e.src = u; e.onerror = () => { stg.innerHTML = `<p>${L('Este navegador no lo puede reproducir. Descargalo para abrirlo.', 'This browser cannot play it. Download it to open it.')}</p>`; }; stg.append(e); e.play().catch(() => { }); }
      } catch (e) { if (t === n) { if (!lo?.getAttribute('src')) stg.innerHTML = `<p>${L('No se pudo abrir.', 'It could not be opened.')}</p>`; sorry(e); } }
    };
    box.onclick = e => { const v = e.target.closest('[data-v]'); if (v) return show(+v.dataset.v), $(`[data-v="${v.dataset.v}"]`, box)?.focus(); if (e.target.closest('[data-vd]')) return save(list[i].f, list[i].m); if (e.target.closest('[data-vj]')) { const { m } = list[i]; closeDlg(); return jump(m); } if (e.target.classList.contains('stg')) closeDlg(); };
    dlg.onkeydown = e => { if (dlgKind !== 'view') return; if (list.length > 1 && /^Arrow(Left|Right)$/.test(e.key) && e.target.tagName !== 'VIDEO') { e.preventDefault(); show(e.key === 'ArrowLeft' ? -1 : 1); } };
    let x0 = null; box.ontouchstart = e => { x0 = e.touches.length === 1 && !(visualViewport?.scale > 1.05) ? e.touches[0].clientX : null; }; box.ontouchend = e => { if (x0 == null || list.length < 2) return; const d = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(d) > 56) show(d > 0 ? -1 : 1); }; show(0);
  }
  /* Todo lo que se mandó en una charla */
  async function shelf(room, name, jump) {
    let all = [], end = false, sp = null; openDlg('files', `${head(L('Archivos', 'Files'))}<p class="lead">${esc(name)}</p><div id="fsh"><p class="nil">${L('Cargando', 'Loading')}</p></div>`); const e = $('#fsh');
    const flat = () => all.flatMap(m => (m.x.files || []).map(f => ({ f, m }))), more = async () => { const l = (await Api.files(room, all.at(-1)?.iso)).map(Chat.norm); all.push(...l); end = l.length < 60; };
    const show = () => {
      const l = flat(), v = l.filter(x => kind(x.f) === 'pic'), d = l.filter(x => kind(x.f) !== 'pic');
      e.innerHTML = l.length ? `${v.length ? `<h3>${L('Fotos', 'Photos')}</h3><div class="gal">${v.map(x => pic(room, x.f)).join('')}</div>` : ''}${d.length ? `<h3>${L('Documentos y otros', 'Documents and more')}</h3><ul>${d.map(x => `<li>${card(x.f).replace(/<small>.*?<\/small>/, `<small>${esc([person(x.m.who)?.name, since(x.m.at), size(x.f.s)].filter(Boolean).join(' · '))}</small>`)}<button type="button" class="btn sq" data-fj="${x.m.id}" aria-label="${L('Ver en la charla', 'Show in the chat')}" title="${L('Ver en la charla', 'Show in the chat')}">${ic('talk')}</button></li>`).join('')}</ul>` : ''}${end ? '' : `<button type="button" class="btn" id="fmo">${L('Ver más', 'Show more')}</button>`}` : `<p class="nil">${L('Lo que se mande en esta charla queda acá. Para adjuntar algo, tocá el clip al lado del mensaje.', 'Whatever is sent in this chat is kept here. To attach something, tap the clip next to the message.')}</p>`;
      if (sp) e.insertAdjacentHTML('beforeend', `<div class="spc"><i style="--v:${Math.min(1, sp.used / sp.max)}"></i><small>${sp.used ? L(`El equipo usa ${size(sp.used)} de ${size(sp.max)}`, `The team uses ${size(sp.used)} of ${size(sp.max)}`) : L(`El equipo tiene ${size(sp.max)} para archivos`, `The team has ${size(sp.max)} for files`)}</small></div>`); fill(e);
    };
    e.onclick = async v => { const b = v.target.closest('[data-f]'), j = v.target.closest('[data-fj]'); if (j) { const m = all.find(x => x.id === j.dataset.fj); closeDlg(); return jump(m); } if (b) { const l = flat(), x = l.find(y => y.f.id === b.dataset.f), q = l.filter(y => kind(y.f) === kind(x.f)); if (/^(pic|vid|aud)$/.test(kind(x.f))) return view(q, q.indexOf(x), jump); return open(x.f, x.m); } if (v.target.id === 'fmo') { v.target.disabled = true; try { await more(); } catch (x) { toast(oops(x)); } show(); } };
    try { await more(); } catch (x) { if (e.isConnected) e.innerHTML = `<p class="nil">${esc(oops(x))}</p>`; return; } if (e.isConnected) show(); try { sp = await Api.space(); if (e.isConnected) show(); } catch { }
  }
  function click(b) { let x; const l = tray(Chat.cur); if (x = b('[data-tx]')) { const [it] = l.splice(+x.dataset.tx, 1); discard([it]); paint(); return true; } if (x = b('[data-tr]')) { begin(l[+x.dataset.tr]); paint(); return true; } return false; }
  function use() { Object.values(trays).forEach(discard); trays = {}; urls.clear(); pool.clear(); mine.forEach(u => URL.revokeObjectURL(u)); mine.clear(); }
  return { fix, say, html, fill, pins, add, take, meta, finish, discard, erase, paint, choose, paste, open, shelf, click, use, media: l => l.flatMap(m => m.st ? [] : (m.x.files || []).filter(f => kind(f) === 'pic').map(f => ({ f, m }))), kind, names: m => (m.x.files || []).map(f => f.n).join(', '), any: r => tray(r).length > 0 };
})();
ACT0.clip = Files.choose; document.documentElement.style.setProperty('--dt', JSON.stringify(L('Soltá los archivos acá', 'Drop the files here')));
