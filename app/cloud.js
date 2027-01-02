/* Cuentas y equipos (Supabase). Para usar Hermes hace falta una cuenta: así todo queda guardado y se sigue desde cualquier lado.
   Cada proyecto, tarea, persona o movimiento es una fila de "items": se manda solo lo que cambió y los demás lo reciben al instante.
   La dirección y la clave pública están en shared/store.js.
   Ahí también se prende "Seguir con Google" (está explicado en README.md). */
const CLOUD = { ...H.api, lib: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js', sri: 'sha384-8iyj9fdzaHyaEbnrpV+/XO7DfQDpyCLUCXjvf8ZUSCdo2V6Tl2aFEkgp+PKsaN+p' };
const ls = { mem: null, get: k => { if (ls.mem) return ls.mem.get(k) ?? null; try { return localStorage.getItem(k); } catch { return null; } }, put: (k, v) => { if (ls.mem) return void ls.mem.set(k, v == null ? null : String(v)); try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { } } };
const KINDS = ['people', 'projects', 'tasks', 'events', 'tpl', 'time', 'cols', 'log'];
const Cloud = (() => {
  let sb = null, user = null, team = null, ch = null, dm = null, lv = null, tk = null, adios = '', raw = new Map(), base = new Map(), dirty = new Set(), queue = [], loading = false, busy = false, wait = 1500, timer = 0, paint = 0, here = [], off = false, out = false;
  const row = k => { const i = k.indexOf(':'); return [k.slice(0, i), k.slice(i + 1)]; }, pk = () => 'hermes:p:' + team.id;
  const index = s => { const m = new Map(); KINDS.forEach(k => s[k].forEach(d => m.set(k + ':' + d.id, JSON.stringify(d)))); return m; };
  const mark = (k, on) => { if (team.demo) return; on ? dirty.add(k) : dirty.delete(k); let p = {}; try { p = JSON.parse(ls.get(pk())) || {}; } catch { } on ? p[k] = 1 : delete p[k]; ls.put(pk(), JSON.stringify(p)); };   // lo que falta mandar sobrevive a cerrar la ventana

  /* La librería se baja recién cuando hace falta */
  const lib = () => window.supabase ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = CLOUD.lib; s.integrity = CLOUD.sri; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => { s.remove(); no(Object.assign(new Error('net'), { code: 'net' })); }; document.head.append(s); });
  async function client() {
    if (!sb) { await lib(); sb ||= window.supabase.createClient(CLOUD.url, CLOUD.key); sb.auth.onAuthStateChange((e, s) => { user = s?.user || null; if (e !== 'SIGNED_OUT') return; const by = out; out = false; setTimeout(() => team && dirty.size && !by ? again() : team ? leave() : gated() && openAccount(adios)); }); }
    user = (await sb.auth.getSession()).data.session?.user || null; return sb;
  }
  const ok = async q => { const { data, error } = await q; if (error) throw error; return data; };
  const teams = async () => { await client(); return user ? ok(sb.rpc('my_teams')) : []; };

  /* ---- Armar el estado con lo del servidor más lo propio que todavía no salió ---- */
  const build = () => { const o = { people: [], projects: [], tasks: [], events: [], tpl: [], time: [], cols: [], log: [], me: team.me, cur: S.cur }; raw.forEach((d, k) => o[row(k)[0]]?.push(d)); o.tpl.sort((a, b) => String(a.name).localeCompare(b.name)); o.time.sort((a, b) => b.day - a.day || (a.id < b.id ? -1 : 1)); o.log.sort((a, b) => b.at - a.at); o.people.sort((a, b) => String(a.name).localeCompare(b.name)); o.projects.sort((a, b) => a.c - b.c); o.events.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)); o.tasks.sort((a, b) => a.c - b.c || (a.s ?? 1e9) - (b.s ?? 1e9) || (a.e ?? 1e9) - (b.e ?? 1e9) || (a.id < b.id ? -1 : 1)); S = H.clean(o); base = index(S); H.save(S); if (ui.who && !person(ui.who)) ui.who = null; if (S.cur !== 'all' && !project(S.cur)) S.cur = 'all'; };
  /* Redibuja sin pisar lo que se está escribiendo en una ventana abierta */
  const fresh = o => {
    build(); draw(o); if (!dlg.open) return; const i = dlg.dataset.id, a = document.activeElement;
    if (dlgKind === 'task') { if (!task(i)) { closeDlg(); toast(L('Alguien borró esa tarea.', 'Someone deleted that task.')); } else if (!(dlg.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) openTask(i); } else if (dlgKind === 'meet') meet(i) ? openMeet(i, { at: +dlg.dataset.at }) : closeDlg(); else if (dlgKind === 'team' && !dlg.contains(a?.closest('input,textarea'))) openTeam();
  }, repaint = () => { clearTimeout(paint); paint = setTimeout(() => dragging ? repaint() : fresh({ flip: true }), 50); };
  function take(m) {
    if (/^(messages|reads|notes)$/.test(m.table)) { if (m.record?.team === team?.id) (m.table === 'notes' ? Notes : Chat).take(m); return; }   // el chat y las notas llevan su propia cuenta
    if (loading || dragging) { queue.push(m); if (!loading) setTimeout(drain, 300); return; } const r = m.record || m.old_record; if (!r || r.team !== team?.id) return;
    if (m.table === 'subs') return Plan.refresh(); if (m.table === 'members') { if (m.operation === 'DELETE' && r.user_id === user?.id) return leave(L('Ya no sos parte de ese equipo.', 'You are no longer part of that team.')); return roster(); }
    const k = r.kind + ':' + r.id; if (dirty.has(k)) return;
    if (m.operation === 'DELETE') { if (!raw.delete(k)) return; } else { const isNew = !raw.has(k); if (JSON.stringify(raw.get(k)) === JSON.stringify(r.d)) return; raw.set(k, r.d); if (r.kind === 'log' && isNew && r.d.who !== team.me) { const g = H.clean({ people: [], projects: [], tasks: [], log: [r.d] }).log[0]; setTimeout(() => announce(g), 90); } }
    repaint();
  }
  const drain = () => { const q = queue; queue = []; q.forEach(take); };
  async function pull() {
    if (loading) return; loading = true; const t = team.id;
    try {
      const all = []; for (let i = 0; ; i += 1000) { const p = await ok(sb.from('items').select('kind,id,d').eq('team', t).neq('kind', 'log').order('kind').order('id').range(i, i + 999)); all.push(...p); if (p.length < 1000) break; }
      all.push(...await ok(sb.from('items').select('kind,id,d').eq('team', t).eq('kind', 'log').order('at', { ascending: false }).limit(400))); if (team?.id !== t) return;
      const mine = index(S), next = new Map(all.map(r => [r.kind + ':' + r.id, r.d])); dirty.forEach(k => mine.has(k) ? next.set(k, JSON.parse(mine.get(k))) : next.delete(k)); raw = next; fresh(); net(false); landed(true);
    } catch (e) { fail(e); } finally { loading = false; drain(); flush(); }
  }
  async function roster() { try { const l = await teams(), t = l.find(x => x.id === team?.id); if (!t) return; const was = team.role; set(t); if (team.role !== was) { Chat.use(); Notes.use(); live(); go(ui.view === 'chat' && guest() ? 'mine' : ui.view, true); toast(guest() ? L('Ahora estás en este equipo solo para mirar.', 'You now have view-only access to this team.') : boss() ? L('Ahora administrás este equipo.', 'You are now an admin of this team.') : L('Ahora podés trabajar en todo lo de este equipo.', 'You can now work on everything in this team.')); } if (dlg.open && dlgKind === 'team' && !dlg.contains(document.activeElement?.closest('input'))) openTeam(); } catch { } }
  const set = t => { const m = t.members.find(x => x.user_id === user.id); team = { ...t, me: m.person, owner: m.owner, role: m.role }; ls.put('hermes:team', JSON.stringify(team)); };

  /* ---- Mandar lo que cambió. Devuelve la diferencia, para poder deshacer solo lo propio ---- */
  function push(logGone) {
    const now = index(S), diff = []; now.forEach((v, k) => { if (base.get(k) !== v) { diff.push([k, base.get(k) ?? null, v]); raw.set(k, JSON.parse(v)); mark(k, true); } });
    base.forEach((v, k) => { if (!now.has(k) && (logGone || !k.startsWith('log:'))) { diff.push([k, v, null]); raw.delete(k); mark(k, true); } }); base = now; if (team.demo) Demo.bin(diff); flush(); return diff;
  }
  function revert(diff) {
    const now = index(S); let skipped = 0; diff.forEach(([k, a, b]) => { if ((now.get(k) ?? null) !== b && !k.startsWith('log:')) return skipped++; const [kind, id] = row(k), l = S[kind], i = l.findIndex(x => x.id === id); a == null ? i >= 0 && l.splice(i, 1) : i >= 0 ? l[i] = JSON.parse(a) : l.push(JSON.parse(a)); });
    S.cols.sort((x, y) => x.o - y.o); if (S.cur !== 'all' && !project(S.cur)) S.cur = 'all'; H.save(S); push(true); return skipped;
  }
  async function flush() {
    clearTimeout(timer); if (busy || loading || !team || !sb || !user || !dirty.size) return; busy = true; const t = team.id, sent = [...dirty].slice(0, 400).map(k => [k, base.get(k) ?? null]);
    try {
      for (const kind of KINDS) { const up = sent.filter(([k, v]) => v && row(k)[0] === kind).map(([k, v]) => ({ team: t, kind, id: row(k)[1], d: JSON.parse(v) })); if (up.length) await ok(sb.from('items').upsert(up, { onConflict: 'team,kind,id', ignoreDuplicates: kind === 'log' })); }
      for (const kind of KINDS) { const del = sent.filter(([k, v]) => !v && row(k)[0] === kind).map(([k]) => row(k)[1]); for (let i = 0; i < del.length; i += 100) await ok(sb.from('items').delete().eq('team', t).eq('kind', kind).in('id', del.slice(i, i + 100))); }
      if (team?.id === t) sent.forEach(([k, v]) => { if ((base.get(k) ?? null) === v) mark(k, false); }); wait = 1500; net(false);
    } catch (e) {
      if (team?.id === t) { if (/^(22|23|42)/.test(e.code || '')) { sent.forEach(([k]) => mark(k, false)); toast(L('Ese cambio no se pudo guardar. Dejamos lo que tiene el equipo.', 'That change could not be saved. We kept what the team has.')); undoStack = []; setTimeout(pull); if (e.code === '42501') Plan.refresh(); } else { fail(e); timer = setTimeout(flush, wait); wait = Math.min(wait * 2, 30000); } }
    } finally { busy = false; } if (dirty.size && !off) flush();
  }
  const net = v => { off = v; $('#net').hidden = !v; }, fail = () => net(true);
  addEventListener('online', () => { if (team && sb) { wait = 1500; pull(); } }); addEventListener('offline', () => team && !team.demo && net(true));

  /* ---- Canal en vivo del equipo: cambios y quién está ---- */
  const hush = () => { [ch, dm, lv, tk].forEach(c => c && sb?.removeChannel(c)); ch = dm = lv = tk = null; };
  async function live() {
    hush(); const t = team.id, u = user.id; await sb.realtime.setAuth(); if (team?.id !== t) return; const c = ch = sb.channel('team:' + t, { config: { private: true, presence: { key: TAB } } });
    ['INSERT', 'UPDATE', 'DELETE'].forEach(e => c.on('broadcast', { event: e }, m => ch === c && take(m.payload)));
    const talk = x => ['CHAT', 'NOTE'].forEach(e => x.on('broadcast', { event: e }, m => ch === c && take(m.payload))); talk(c);
    c.on('presence', { event: 'sync' }, () => { if (ch !== c) return; const n = here.join(); here = Object.values(c.presenceState()).flat().map(p => p.person).sort(); if (here.join() === n) return; if (gated()) return; shell(); if (/^(act|people|chat)$/.test(ui.view)) draw(); });
    c.subscribe(s => { if (ch !== c) return; if (s === 'SUBSCRIBED') { c.track({ person: team.me }); pull(); Chat.sync(); Notes.sync(); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') net(true); });
    /* Lo de a dos llega por un canal propio, y el "está escribiendo" va de ventana a ventana, sin guardarse */
    dm = sb.channel('user:' + u, { config: { private: true } }); talk(dm); dm.subscribe();
    /* Cuando en el equipo hay alguien que solo mira, el chat y las horas salen por acá: esa persona no puede entrar a este canal */
    if (!guest()) { tk = sb.channel('chat:' + t, { config: { private: true } }); talk(tk); ['INSERT', 'UPDATE', 'DELETE'].forEach(e => tk.on('broadcast', { event: e }, m => ch === c && take(m.payload))); tk.subscribe(); }
    lv = sb.channel('live:' + t, { config: { private: true, broadcast: { self: false } } }); lv.on('broadcast', { event: 'live' }, m => { if (ch === c) hint(m.payload); }); lv.subscribe();
  }
  const hint = p => { p?.k === 't' ? Chat.live(p) : Notes.live(p); }, cast = p => { if (!guest() && lv?.state === 'joined') lv.send({ type: 'broadcast', event: 'live', payload: p }); };
  /* Entrar a un equipo: primero lo último que se vio acá, después lo del servidor */
  function enter(t) {
    if (t.members && user) set(t); else team = t; H.use('hermes:t:' + team.id); S = H.read() || { ...H.blank(), people: [{ id: team.me, name: '…' }] }; S.me = team.me; undoStack = []; ui.who = null; here = []; queue = []; $('#toasts').innerHTML = ''; base = index(S); raw = new Map([...base].map(([k, v]) => [k, JSON.parse(v)])); try { dirty = new Set(Object.keys(JSON.parse(ls.get(pk())) || {})); } catch { dirty = new Set(); }
    Chat.use(); Notes.use(); Plan.use(team.id); gate(false); if (sb && user) { draw({ fresh: true }); live(); Push.start(); if (!Plan.apply()) Plan.refresh(); } else if (Plan.never()) { gate(true); wip(L('Entrando', 'Signing in')); }
  }
  /* drop: suelta el equipo de este navegador, para pasar a otro · leave: además vuelve a la entrada */
  function drop() {
    if (!team) return; hush(); ls.put('hermes:t:' + team.id, null); ls.put(pk(), null); ls.put('hermes:team', null); ls.put('hermes:bill:' + team.id, null); Plan.use(''); team = null; Chat.use(); Notes.use(); here = []; dirty = new Set(); H.use(); S = local(); undoStack = []; ui.who = null; net(false); $('#toasts').innerHTML = ''; if (dlg.open) closeDlg();
  }
  const leave = say => { drop(); gate(true); openAccount(say); }, again = () => { net(false); gate(true); openLogin(false, L('Volvé a entrar para ver a tu equipo.', 'Sign in again to see your team.')); };   // se venció la sesión: lo que faltaba mandar no se pierde
  /* Al abrir: si había un equipo elegido, se muestra enseguida y se conecta */
  function boot() { let t = null; try { t = JSON.parse(ls.get('hermes:team')); } catch { } if (t?.id && t.me) { enter(t); return true; } }
  async function start() {
    try { await client(); if (!team) return; if (!user) return again(); const t = (await teams()).find(x => x.id === team.id); if (!t) return leave(L('Ya no sos parte de ese equipo.', 'You are no longer part of that team.')); set(t); S.me = team.me; await Plan.load(); if (team?.id !== t.id) return; live(); Push.start(); Plan.refresh(); } catch (e) { fail(e); setTimeout(start, 8000); }
  }
  const signOut = async () => { await Push.off(); out = true; await sb.auth.signOut({ scope: 'local' }); };
  /* La cuenta ya no existe: acá tampoco queda nada, salvo el idioma */
  const gone = async () => { adios = L('Tu cuenta se borró, con todo lo tuyo.', 'Your account was deleted, with everything of yours.'); drop(); try { Object.keys(localStorage).filter(k => /^hermes:/.test(k) && k !== 'hermes:lang').forEach(k => localStorage.removeItem(k)); } catch { } S = H.blank(); gate(true); await signOut(); setTimeout(() => { adios = ''; }, 2000); };
  /* La prueba sin cuenta: el mismo camino, con un equipo de mentira que no sale de esta ventana */
  const demo = (t, s) => { ls.mem = new Map(); team = { ...t, demo: true }; H.use('demo'); S = H.clean(s); S.me = team.me; base = index(S); raw = new Map([...base].map(([k, v]) => [k, JSON.parse(v)])); dirty = new Set(); Chat.use(); Notes.use(); gate(false); }, seat = l => { here = l; shell(); };
  return { boot, start, demo, seat, hint, cast, hear: take, client, teams, enter, drop, leave, signOut, gone, push, revert, roster, ok, get sb() { return sb; }, get user() { return user; }, get team() { return team; }, get here() { return here; }, get pending() { return dirty.size; } };
})();

/* ---- Pantallas: entrar, crear equipo, sumarse ---- */
const invited = () => ls.get('hermes:inv'), inviteUrl = look => location.origin + location.pathname + '#sumarme=' + Cloud.team[look ? 'look' : 'invite'];
const oops = e => ({
  invalid_credentials: L('El mail o la contraseña no coinciden.', 'The email or password does not match.'), user_already_exists: L('Ese mail ya tiene cuenta. Tocá "Ya tengo cuenta".', 'That email already has an account. Tap "I have an account".'), email_exists: L('Ese mail ya tiene cuenta. Tocá "Ya tengo cuenta".', 'That email already has an account. Tap "I have an account".'),
  email_not_confirmed: L('Falta confirmar tu mail: abrí el enlace que te mandamos.', 'Your email is not confirmed yet: open the link we sent you.'), email_address_not_authorized: L('Todavía no podemos mandar mails a esa dirección. Avisale a quien administra Hermes.', 'We cannot send email to that address yet. Tell whoever runs Hermes.'), over_email_send_rate_limit: L('Se mandaron muchos mails seguidos. Probá en una hora.', 'Too many emails were sent. Try again in an hour.'),
  weak_password: L('Elegí una contraseña más larga o menos común.', 'Choose a longer or less common password.'), email_address_invalid: L('Revisá el mail: no parece válido.', 'Check the email: it does not look valid.'), validation_failed: L('Revisá el mail: no parece válido.', 'Check the email: it does not look valid.'), same_password: L('Esa ya es tu contraseña.', 'That is already your password.'),
  many: L('El plan individual es para una sola cuenta, y en este equipo hay más.', 'The individual plan is for one account, and this team has more.'), already: L('Este equipo ya tiene una suscripción. Recargá la página.', 'This team already has a subscription. Reload the page.'), not_owner: L('Solo lo puede hacer quien es titular del equipo.', 'Only the team owner can do that.'), canceling: L('Primero tocá "Seguir con la suscripción".', 'First tap "Keep my subscription".'), no_plan: L('Este equipo no tiene una suscripción activa.', 'This team has no active subscription.'), server: L('El sistema de pagos no respondió. Probá de nuevo en un rato.', 'The payment system did not respond. Try again in a while.')
}[e?.code] || ({ not_admin: L('Eso lo hace alguien que administre el equipo.', 'Only a team admin can do that.'), not_owner: L('Solo lo puede hacer quien es titular del equipo.', 'Only the team owner can do that.'), is_owner: L('Es titular del equipo: eso no se cambia desde acá.', 'They own the team, so that cannot be changed here.'), no_member: L('Esa persona ya no está en el equipo.', 'That person is no longer on the team.'), cancel_first: L('Primero cancelá la suscripción.', 'Cancel the subscription first.'), has_teams: L('Tenés un equipo con más gente. Primero pasalo a otra persona o borralo.', 'You own a team with other people in it. Hand it over or delete it first.'), no_project: L('Ese proyecto todavía se está guardando. Probá en unos segundos.', 'That project is still being saved. Try again in a few seconds.'), no_access: L('No tenés permiso para eso.', 'You do not have permission to do that.'), ask_again: L('Escribí tu contraseña de nuevo.', 'Enter your password again.') })[e?.message] || (/bad_invite/.test(e?.message) ? L('Ese enlace ya no sirve. Pedí uno nuevo.', 'That link no longer works. Ask for a new one.') : /taken|duplicate/.test(e?.message) ? L('Esa persona ya entró con otra cuenta. Elegí otra o escribí tu nombre.', 'That person already joined with another account. Choose another or write your name.') : /plan_solo/.test(e?.message) ? L('Ese equipo tiene el plan individual, que es para una sola cuenta. Pedile a su titular que pase al plan Equipo.', 'That team is on the individual plan, which is for one account. Ask its owner to switch to the Team plan.') : /plan_closed/.test(e?.message) ? L('La suscripción de ese equipo terminó. Avisale a su titular.', 'That team’s subscription has ended. Tell its owner.') : /too_many/.test(e?.message) ? L('Llegaste al máximo permitido.', 'You reached the limit.') : L('No pudimos conectarnos. Revisá internet y probá de nuevo.', 'We could not connect. Check your internet and try again.')));
/* Un formulario que espera al servidor: bloquea el botón y muestra el error en palabras */
const send = (q, fn) => { $(q).onsubmit = async e => { e.preventDefault(); const b = $('button.go', e.target), er = $('.err', e.target); er.textContent = ''; b.disabled = true; try { const m = await fn(); if (m) er.textContent = m; } catch (x) { er.textContent = oops(x); } if (b.isConnected) b.disabled = false; }; };
/* Entrar con Google: se va a la página de Google y se vuelve con la sesión hecha. Quien entra así no tiene contraseña acá.
   Para prenderlo: los datos de Google van en Supabase (README, "Entrar con Google") y después google: true en shared/store.js */
const withGoogle = async o => { const sb = await Cloud.client(); await Cloud.ok(sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: new URL('index.html', location.href).href, queryParams: { prompt: 'select_account' }, ...o } })); return ''; };
const onlyGoogle = () => { const l = Cloud.user?.app_metadata?.providers || []; return l.includes('google') && !l.includes('email'); }, myName = () => String(Cloud.user?.user_metadata?.full_name || Cloud.user?.user_metadata?.name || '').slice(0, 60);
const G = '<svg class="gg" viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.640 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.140 4.140 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"/><path fill="#34A853" d="M9 18c2.430 0 4.467-.806 5.956-2.180l-2.908-2.259c-.806.540-1.837.860-3.048.860-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.964 10.710A5.410 5.410 0 0 1 3.682 9c0-.593.102-1.170.282-1.710V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"/><path fill="#EA4335" d="M9 3.580c1.321 0 2.508.454 3.440 1.345l2.582-2.580C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.290C4.672 5.163 6.656 3.580 9 3.580z"/></svg>';
const wip = t => openDlg('acc', `${head(t)}<p class="nil">${L('Un momento…', 'One moment…')}</p>`), retry = (e, fn, t = L('No pudimos entrar', 'We could not get in')) => { $('#dlg-in').innerHTML = `${head(t)}<p class="lead">${oops(e)}</p><footer><button type="button" class="btn go" id="again">${L('Probar de nuevo', 'Try again')}</button></footer>`; $('#again').onclick = fn; };
/* Lo que se había cargado en este navegador antes de tener cuenta. Se ofrece subirlo una vez y no se borra */
const local = () => { const s = H.read(); return s && !s.sample && !ls.get('hermes:up') ? s : H.blank(); };

/* ---- La entrada: sin cuenta no se ve la app. El rayo cae sobre el panel ---- */
const gated = () => document.body.classList.contains('gated'); let glow = null;
function gate(on) {
  if (on === gated()) return; if (dlg.open) closeDlg(); document.body.classList.toggle('gated', on); $('#gate').hidden = !on; $('.app').inert = on; if (!on) return;
  const cv = $('#gc'); let t0 = 0, y = 0, last = 0; const paint = n => { t0 ||= n; const r = dlg.getBoundingClientRect(), to = dlg.open ? r.top : innerHeight * .3, k = still.matches ? 1 : Math.min(1, (n - t0) / 1700); y = y && !still.matches ? y + (to - y) * (1 - Math.exp(-(n - last) / 160)) : to; last = n; glow.draw(innerWidth / 2, y, 1 - (1 - k) ** 2.2, still.matches ? 4 : n / 1000, .5); };
  /* Preparar el rayo tarda: primero se ve el formulario */
  requestAnimationFrame(() => setTimeout(() => { if (!gated()) return; glow ||= Beam(cv); glow.size(); if (still.matches) { requestAnimationFrame(() => paint(9e3)); return; } requestAnimationFrame(function loop(n) { if (!gated()) return; requestAnimationFrame(loop); if (!document.hidden) paint(n); }); }));
}
addEventListener('resize', () => { if (gated() && glow) { glow.size(); if (still.matches) glow.draw(innerWidth / 2, dlg.getBoundingClientRect().top, 1, 4, .5); } });

/* Lo que se quería hacer al llegar: después de entrar se abre el proyecto nuevo */
let want = false; const inside = () => { if (want && !gated()) { want = false; openProject(); } if (/^#(nuevo|entrar)$/.test(location.hash)) history.replaceState(null, '', '#mine'); }, signedAs = () => `<p class="who"><span>${esc(Cloud.user.email)}</span><button type="button" class="lk" id="tout">${L('Salir', 'Sign out')}</button></p>`, wireOut = () => { $('#tout').onclick = async () => { if (!Cloud.pending || await lose()) Cloud.signOut(); }; };
async function openAccount(why, isNew) {
  if (!Cloud.sb && !ls.get('sb-' + CLOUD.url.slice(8).split('.')[0] + '-auth-token') && !/access_token/.test(location.hash)) { Cloud.client().catch(() => { }); return openLogin(isNew || !!invited(), why); }   // nunca entró acá: el formulario aparece sin esperar
  wip(L('Entrando', 'Signing in')); let l; try { await Cloud.client(); if (!Cloud.user) return openLogin(isNew, why); if (invited()) return openJoin(); l = await Cloud.teams(); } catch (e) { return retry(e, () => openAccount(why, isNew)); }
  if (!l.length) return openNewTeam(why); if (!Cloud.team && l.length === 1) { await Plan.load(l[0].id); Cloud.enter(l[0]); if (why) toast(why); return inside(); }
  openDlg('acc', `${head(L('Tus equipos', 'Your teams'))}${why ? `<p class="lead">${esc(why)}</p>` : ''}<ul class="teams">${l.map(t => `<li><button type="button" class="btn" data-t="${esc(t.id)}"><b>${esc(t.name)}</b><small>${Cloud.team?.id === t.id ? L('Abierto ahora', 'Open now') : L(t.members.length === 1 ? '1 persona' : t.members.length + ' personas', t.members.length === 1 ? '1 person' : t.members.length + ' people')}</small></button></li>`).join('')}</ul><footer><button type="button" class="btn" id="tnew">${L('Crear otro equipo', 'Create another team')}</button></footer>${signedAs()}`);
  $$('[data-t]', dlg).forEach(b => { b.onclick = async () => { const t = l.find(x => x.id === b.dataset.t); if (t.id === Cloud.team?.id) return gated() ? Plan.apply() : closeDlg(); if (Cloud.pending && !await lose()) return; b.disabled = true; await Plan.load(t.id); closeDlg(); Cloud.drop(); await Plan.load(t.id); Cloud.enter(t); inside(); }; }); $('#tnew').onclick = () => openNewTeam(); wireOut();
}
const lose = () => sure(L('¿Seguir sin mandar tus cambios?', 'Continue without sending your changes?'), L('Hay cambios que todavía no le llegaron al equipo. Si seguís, se pierden.', 'Some changes have not reached the team yet. If you continue, they are lost.'), L('Seguir igual', 'Continue anyway'));
function openLogin(isNew, why) {
  const lead = why || (invited() ? L('Te invitaron a un equipo. Entrá con tu cuenta o creá una.', 'You were invited to a team. Sign in or create an account.') : isNew ? L('Todo queda guardado y lo seguís desde cualquier computadora o celular.', 'Everything is saved, and you can pick it up on any computer or phone.') : '');
  openDlg('acc', `<form id="lf">${head(isNew ? L('Creá tu cuenta', 'Create your account') : L('Iniciá sesión', 'Sign in'))}${lead ? `<p class="lead">${esc(lead)}</p>` : ''}${CLOUD.google ? `<button type="button" class="btn gbt" id="lg">${G}${L('Seguir con Google', 'Continue with Google')}</button><p class="gor"><span>${L('o con tu mail', 'or with your email')}</span></p>` : ''}${field(L('Mail', 'Email'), '<input id="lm" type="email" autocomplete="email" required maxlength="200">')}${field(L('Contraseña', 'Password'), `<input id="lp" type="password" autocomplete="${isNew ? 'new-password' : 'current-password'}" required minlength="8"${isNew ? ' aria-describedby="lh"' : ''}>`)}${isNew ? `<p class="hint" id="lh">${L('8 letras o números, como mínimo.', 'At least 8 letters or numbers.')}</p>` : ''}<p class="err" role="alert"></p><footer><button class="btn go">${isNew ? L('Crear mi cuenta', 'Create my account') : L('Iniciar sesión', 'Sign in')}</button></footer>${isNew ? legal('Al crear tu cuenta aceptás los {t} y la {p}.', 'By creating your account you accept the {t} and the {p}.') : ''}<p class="alt">${isNew ? '' : `<button type="button" class="lk" id="lr">${L('Olvidé mi contraseña', 'I forgot my password')}</button>`}<button type="button" class="lk" id="lx">${isNew ? L('Ya tengo cuenta', 'I have an account') : L('Crear una cuenta', 'Create an account')}</button></p></form>`);
  $('#lm').focus({ preventScroll: true }); $('#lx').onclick = () => { const m = $('#lm').value; openLogin(!isNew); $('#lm').value = m; }; const back = { emailRedirectTo: new URL('index.html', location.href).href };   // la dirección autorizada en Supabase, completa. Al llegar se acorta sola
  send('#lf', async () => { const email = $('#lm').value.trim(), password = $('#lp').value, sb = await Cloud.client(); if (!isNew) { await Cloud.ok(sb.auth.signInWithPassword({ email, password })); return after(); } const r = await Cloud.ok(sb.auth.signUp({ email, password, options: back })); if (r.session) return after(); if (r.user && !r.user.identities?.length) return oops({ code: 'user_already_exists' }); mail(email); });
  if ($('#lg')) $('#lg').onclick = async e => { const b = e.currentTarget; b.disabled = true; try { await withGoogle(); } catch (x) { b.disabled = false; $('.err', dlg).textContent = oops(x); } };
  if ($('#lr')) $('#lr').onclick = async () => { const m = $('#lm').value.trim(), er = $('.err', dlg); if (!m) { er.textContent = L('Escribí tu mail y tocá de nuevo.', 'Write your email and tap again.'); return $('#lm').focus(); } try { const sb = await Cloud.client(); await Cloud.ok(sb.auth.resetPasswordForEmail(m, { redirectTo: back.emailRedirectTo })); mail(m, true); } catch (e) { er.textContent = oops(e); } };
}
const after = async () => { await Cloud.client(); if (Cloud.team && !invited()) { wip(L('Entrando', 'Signing in')); Cloud.start(); } else openAccount(); };
const mail = (m, pass) => { openDlg('acc', `${head(L('Mirá tu mail', 'Check your email'))}<p class="lead">${L(`Le mandamos un enlace a <b>${esc(m)}</b>. ${pass ? 'Abrilo para elegir una contraseña nueva.' : 'Abrilo para confirmar tu cuenta y seguir.'}`, `We sent a link to <b>${esc(m)}</b>. ${pass ? 'Open it to choose a new password.' : 'Open it to confirm your account and continue.'}`)}</p><footer><button type="button" class="btn" id="mk">${L('Ya lo abrí, entrar', 'I opened it, sign in')}</button></footer>`); $('#mk').onclick = () => { openLogin(false); $('#lm').value = m; $('#lp').focus(); }; };
function openPass() { openDlg('acc', `<form id="wf">${head(L('Contraseña nueva', 'New password'))}${field(L('Contraseña', 'Password'), '<input id="wp" type="password" autocomplete="new-password" required minlength="8">')}<p class="err" role="alert"></p><footer><button class="btn go">${L('Guardar', 'Save')}</button></footer></form>`); send('#wf', async () => { await Cloud.ok(Cloud.sb.auth.updateUser({ password: $('#wp').value })); after(); }); }
function openNewTeam(why) {
  const more = Cloud.team, s = more ? null : local(), has = s && s.projects.length, my = s?.people.find(p => p.id === s.me)?.name, lead = why || (more ? Plan.on() ? L('Cada equipo tiene su propia suscripción.', 'Each team has its own subscription.') : '' : L('Es el espacio donde van a estar tus proyectos. Después podés invitar gente.', 'This is where your projects live. You can invite people later.'));
  openDlg('acc', `<form id="gf">${head(more ? L('Crear otro equipo', 'Create another team') : L('Ponele nombre a tu equipo', 'Name your team'))}${lead ? `<p class="lead">${esc(lead)}</p>` : ''}${field(L('Equipo o empresa', 'Team or company'), '<input id="gn" maxlength="80" required autocomplete="organization">')}${field(L('Tu nombre', 'Your name'), `<input id="gm" maxlength="60" required autocomplete="name" value="${esc(!my || my === L('Yo', 'Me') ? person(S.me)?.name && more ? person(S.me).name : myName() : my)}">`)}${has ? `<label class="sw"><input type="checkbox" id="gs" checked><i></i>${L('Traer lo que ya tenía en este navegador', 'Bring what I already had in this browser')}</label>` : ''}<p class="err" role="alert"></p><footer><button class="btn go">${more ? L('Crear equipo', 'Create team') : L('Empezar', 'Start')}</button></footer></form>${more ? '' : signedAs()}`);
  if (!more) wireOut(); $('#gn').focus({ preventScroll: true }); send('#gf', async () => {
    const name = $('#gn').value.trim(), who = $('#gm').value.trim(); if (!name || !who) return L('Completá los dos nombres.', 'Fill in both names.'); let me = H.id(), seed = []; if (more && Cloud.pending && !await lose()) return;
    /* "me" es igual en todos los navegadores: al subir se cambia por uno propio */
    const bring = has && $('#gs').checked; if (bring) { const c = H.clean(JSON.parse(JSON.stringify(s))), old = c.me; if (old !== 'me') me = old; c.people.forEach(p => { if (p.id === old) { p.id = me; p.name = who; } }); c.tasks.forEach(t => setHands(t, hands(t).map(w => w === old ? me : w))); c.log.forEach(g => { if (g.who === old) g.who = me; }); seed = KINDS.flatMap(k => c[k].map(d => ({ kind: k, id: d.id, d }))); }
    const id = await Cloud.ok(Cloud.sb.rpc('create_team', { team_name: name, person_id: me, person_name: who, seed })); if (bring) ls.put('hermes:up', '1'); const t = (await Cloud.teams()).find(x => x.id === id); closeDlg(); Cloud.drop(); await Plan.load(id); Cloud.enter(t); if (Plan.never()) return; if (more) { openTeam(); toast(L('Equipo creado. Mandales el enlace para que entren.', 'Team created. Send them the link so they can join.')); } else { want = !bring; inside(); }
  });
}
async function openJoin() {
  wip(L('Sumarte al equipo', 'Join the team')); let i; try { i = await Cloud.ok(Cloud.sb.rpc('invite_info', { token: invited() })); } catch (e) { return retry(e, openJoin); }
  const into = async id => { ls.put('hermes:inv', null); const t = (await Cloud.teams()).find(x => x.id === id); if (Cloud.team && Cloud.team.id !== id && Cloud.pending && !await lose()) return closeDlg(); closeDlg(); Cloud.drop(); await Plan.load(id); Cloud.enter(t); toast(L(`Estás en ${t.name}.`, `You are in ${t.name}.`)); };
  if (!i) { ls.put('hermes:inv', null); return Cloud.team ? ($('#dlg-in .nil').textContent = oops({ message: 'bad_invite' })) : openAccount(oops({ message: 'bad_invite' })); } if (i.mine) return into(i.team);
  openDlg('acc', `<form id="jf">${head(L(`Sumate a ${esc(i.name)}`, `Join ${esc(i.name)}`))}${i.look ? `<p class="lead">${L('Te invitaron a mirar: vas a ver los proyectos, las tareas y las notas.', 'You were invited to view: you will see the projects, tasks and notes.')}</p>` : ''}${i.people.length ? `<fieldset class="pickme"><legend>${L('¿Quién sos?', 'Who are you?')}</legend>${i.people.map(p => `<label><input type="radio" name="jp" value="${esc(p.id)}"><span>${esc(p.name)}</span></label>`).join('')}<label><input type="radio" name="jp" value="" checked><span>${L('No estoy en la lista', 'I am not on the list')}</span></label></fieldset>` : ''}<div id="jnw">${field(L('Tu nombre', 'Your name'), `<input id="jn" maxlength="60" autocomplete="name" value="${esc(myName())}">`)}</div><p class="err" role="alert"></p><footer><button class="btn go">${L('Entrar al equipo', 'Join the team')}</button></footer></form>`);
  $$('[name=jp]', dlg).forEach(r => { r.onchange = () => { $('#jnw').hidden = !!$('[name=jp]:checked', dlg).value; }; });
  send('#jf', async () => { const p = $('[name=jp]:checked', dlg)?.value, n = p ? i.people.find(x => x.id === p).name : $('#jn').value.trim(); if (!n) return L('Escribí tu nombre.', 'Write your name.'); await into(await Cloud.ok(Cloud.sb.rpc('join_team', { token: invited(), person_id: p || H.id(), person_name: n }))); });
}
