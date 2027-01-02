/* Hermes como una app del teléfono o la computadora, con avisos aunque esté cerrada.
   Cada dispositivo se anota en la base (supabase/06_avisos.sql), que decide a quién avisarle; sw.js es lo que queda despierto y muestra el aviso. */
ICON.phone = '<path d="M7.500 3.500h9v17h-9zM11 17.500h2"/>';
const Push = (() => {
  const can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, ios = /iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1, app = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
  let sub = null, ask = null, way = null; const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), on = () => ls.get('hermes:notif') === '1' && window.Notification?.permission === 'granted';
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; }); addEventListener('appinstalled', () => { ask = null; if (dlg.open && dlgKind === 'set') openSettings(); });

  /* Anotar este dispositivo. Se repite al abrir, por si cambió la persona, el idioma o la hora local */
  async function put() {
    const reg = await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; const k = await Api.rpc('push_key'); if (!k) throw new Error('no_key'); let s = await reg.pushManager.getSubscription();
    if (s && s.options.applicationServerKey && b64(s.options.applicationServerKey) !== k) { await s.unsubscribe(); s = null; } s ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw(k) });
    const j = s.toJSON(); await Api.rpc('push_on', { e: j.endpoint, p: j.keys.p256dh, a: j.keys.auth, l: H.lang, z: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' }); sub = s;
  }
  const start = () => { if (can && on() && Cloud.user && !Cloud.team?.demo) put().catch(() => { }); };
  /* Devuelve '' si quedaron prendidos, o por qué no */
  async function turnOn() {
    if (!('Notification' in window)) return L('Este navegador no puede mostrar avisos.', 'This browser cannot show notifications.'); if (await Notification.requestPermission() !== 'granted') return L('El navegador tiene bloqueados los avisos para esta página. Se cambia en los permisos del sitio, al lado de la dirección.', 'Your browser is blocking notifications for this page. You can change it in the site permissions, next to the address.');
    ls.put('hermes:notif', '1'); if (!can) return ''; try { await put(); return ''; } catch (e) { ls.put('hermes:notif', null); return oops(e); }
  }
  async function off() { ls.put('hermes:notif', null); if (!can) return; try { const s = sub || await (await navigator.serviceWorker.getRegistration('./'))?.pushManager.getSubscription(); sub = null; if (!s) return; await Promise.race([Cloud.sb && Cloud.user ? Api.rpc('push_off', { e: s.endpoint }).catch(() => { }) : 0, new Promise(r => setTimeout(r, 3000))]); await s.unsubscribe(); } catch { } }
  /* Con la ventana tapada y sin avisos del servidor (un navegador que no los tiene), avisa esta misma ventana */
  const ping = (title, body, tag, fn) => { if (!document.hidden || !on() || sub) return; try { const n = new Notification(title, { body, tag }); n.onclick = () => { focus(); n.close(); fn(); }; } catch { } };

  /* ---- Instalarla ---- */
  const offer = () => !app() && (!!ask || ios);
  async function install() {
    if (ask) { const a = ask; ask = null; a.prompt(); await a.userChoice.catch(() => { }); if (dlg.open && dlgKind === 'set') openSettings(); return; }
    openDlg('inst', `${head(L('Hermes en tu iPhone', 'Hermes on your iPhone'))}<p class="lead">${L('Queda con su ícono, se abre a pantalla completa y te puede avisar aunque esté cerrado.', 'It gets its own icon, opens full screen and can notify you even when closed.')}</p><ol class="hows"><li>${L('Tocá el botón <b>Compartir</b> del navegador: el cuadrado con una flecha hacia arriba.', 'Tap the browser’s <b>Share</b> button: the square with an arrow pointing up.')}</li><li>${L('Elegí <b>Agregar a inicio</b>.', 'Choose <b>Add to Home Screen</b>.')}</li><li>${L('Abrí Hermes desde el ícono nuevo e iniciá sesión una vez más.', 'Open Hermes from the new icon and sign in once more.')}</li><li>${L('Entrá a <b>Ajustes</b> y prendé los avisos.', 'Go to <b>Settings</b> and turn on notifications.')}</li></ol><footer><button type="button" class="btn go" data-close>${L('Entendido', 'Got it')}</button></footer>`);
  }

  /* ---- Tocar un aviso: lleva a la tarea, la charla o la reunión, aunque sea de otro equipo ---- */
  function to(go1) { let p; try { p = String(go1).split('/').map(decodeURIComponent); } catch { return; } if (p.length !== 3 || !/^[0-9a-f-]{36}$/.test(p[0]) || !/^(tarea|charla|reunion|dia|errores)$/.test(p[1])) return; way = { t: p[0], k: p[1], i: p[2] }; if (Cloud.team?.demo) { location.hash = 'ir=' + go1; return location.reload(); } follow(); }
  /* "sure": ya llegó lo del servidor. Antes de eso, si algo no está se espera */
  async function follow(sure1) {
    if (!way || gated() || !Cloud.team) return; const w = way;
    if (w.t !== Cloud.team.id) { if (!Cloud.user) return; way = null; try { const t = (await Cloud.teams()).find(x => x.id === w.t); if (!t) return toast(L('Ya no sos parte de ese equipo.', 'You are no longer part of that team.')); if (Cloud.pending && !await lose()) return; Cloud.drop(); await Plan.load(t.id); way = w; Cloud.enter(t); } catch (e) { return toast(oops(e)); } return follow(); }
    const at = (i, open, gone) => { if (!i && !sure1) return; way = null; if (dlg.open) closeDlg(); i ? open() : toast(gone); };
    if (w.k === 'errores') { way = null; if (dlg.open) closeDlg(); return Ops.open(); } if (w.k === 'tarea') at(task(w.i), () => openTask(w.i), L('Esa tarea ya no está.', 'That task is gone.')); else if (w.k === 'reunion') at(meet(w.i), () => openMeet(w.i, { at: nextOf(meet(w.i)) }), L('Esa reunión ya no está.', 'That meeting is gone.')); else { way = null; if (dlg.open) closeDlg(); w.k === 'charla' && !guest() && (w.i === 'all' || w.i[0] === 'd' && personOf(w.i.split(':').slice(1).find(u => u !== uidOf(S.me))) || w.i[0] === 'p' && (project(w.i.slice(2)) || !sure1)) ? Chat.go(w.i) : go('mine'); }
  }
  /* De una que se repite, la próxima */
  const nextOf = x => { const T = D.today(); return meets(T, T + 15, y => y.id === x.id).find(m => until(m) > Date.now())?.at || x.at; };
  navigator.serviceWorker?.addEventListener('message', e => { if (e.data?.go) to(e.data.go); });
  return { can: () => can || 'Notification' in window, ios, app, on, start, turnOn, off, ping, offer, install, to, follow };
})();
ACT0.install = Push.install;
