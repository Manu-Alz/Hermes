/* La suscripción del equipo: elegir plan, empezar la semana gratis, cancelar y lo que se ve cuando termina.
   La tarjeta se pone en el formulario de Polar, que se abre encima de la app: acá nunca pasa ningún dato de pago. Quién puede guardar cambios lo decide el servidor
   (supabase/02_suscripcion.sql); esto es solo lo que se muestra. */
const Plan = (() => {
  let b = null, id = '', mute = 0, paying = false;
  const key = t => 'hermes:bill:' + t, day = s => s ? D.of(new Date(s)) : null;
  /* Lo último que contestó el servidor, para no esperar al abrir */
  const use = t => { if (id === t) return; id = t; try { b = JSON.parse(ls.get(key(t))); } catch { b = null; } };
  async function load(t = Cloud.team?.id) {
    if (!t || !Cloud.sb || !Cloud.user) return b; use(t);
    try { const r = await Cloud.ok(Cloud.sb.rpc('billing', { t })); if (id !== t) return b; b = r; ls.put(key(t), r ? JSON.stringify(r) : null); } catch { }
    return b;
  }
  const ask = async x => { const { data, error } = await Cloud.sb.functions.invoke('plan', { body: { team: Cloud.team.id, lang: H.lang, ...x } }); if (error) { const c = await error.context?.json?.().catch(() => null); throw Object.assign(new Error('plan'), { code: c?.error || 'net' }); } return data; };

  const on = () => !!b?.on && !b.gift, locked = () => on() && !b.open, never = () => on() && !b.open && !b.status, own = () => !!Cloud.team?.owner, solo = () => on() && b.plan === 'solo';
  const end = () => day(b.status === 'trialing' ? b.trial_end || b.ends : b.ends), left = () => Math.max(0, end() - D.today()), cost = () => PLANS.money(b.price / 100), name = k => PLANS[k].name, each = k => `${PLANS.money(PLANS[k].price)} ${L('por mes', 'a month')}`;
  const until = () => D.long(end()), grace = () => D.long(day(b.past_due) + 14);

  /* ---- Se llama cuando cambia algo del plan: pide elegir uno, o vuelve a mostrar la app ---- */
  function apply() {
    if (!Cloud.team || paying) return false;   // con el pago abierto no se toca nada de atrás
    if (never()) { if (!(gated() && dlg.open && $('#plf'))) { gate(true); choose(); } return true; }
    if (gated()) { if (dlg.open) closeDlg(); gate(false); draw({ fresh: true }); } else { draw(); if (dlg.open && dlgKind === 'sub') open(); } return false;
  }
  const refresh = async () => { await load(); if (on() && b.status && end() < D.today() && own() && !/canceled/.test(b.status)) { try { await ask({ do: 'mirar' }); await load(); } catch { } } return apply(); };

  /* ---- Elegir plan ---- */
  const cards = k => `<fieldset class="pickp"><legend class="vh">${L('Elegí un plan', 'Choose a plan')}</legend>${[['solo', L('Una cuenta, para lo tuyo.', 'One account, for your own work.')], ['team', L('Un solo precio para toda tu gente.', 'One price for all your people.')]].map(([p, s]) => { const no = p === 'solo' && b.members > 1; return `<label><input type="radio" name="pl" value="${p}"${p === k ? ' checked autofocus' : ''}${no ? ' disabled' : ''}><span><b>${name(p)}</b><small>${no ? L(`Ya son ${b.members} en el equipo.`, `There are already ${b.members} of you.`) : s}</small></span><em>${PLANS.money(PLANS[p].price)}<small>${L('por mes', 'a month')}</small></em></label>`; }).join('')}</fieldset>`;
  function choose(why) {
    if (!own()) return openDlg('acc', `${head(esc(Cloud.team.name))}<p class="lead">${L('Este equipo todavía no tiene una suscripción. La activa su titular.', 'This team has no subscription yet. Whoever created it can start one.')}</p><footer><button type="button" class="btn go" data-act="account">${L('Mis equipos', 'My teams')}</button></footer>${signedAs()}`), wireOut();
    const last = D.today() + PLANS.days, used = b.used, pre = b.members > 1 ? 'team' : ls.get('hermes:plan') === 'team' ? 'team' : 'solo';
    openDlg('acc', `<form id="plf">${head(used ? L('Volvé a activar Hermes', 'Turn Hermes back on') : L('Empezá tu semana gratis', 'Start your free week'))}<p class="lead">${why ? esc(why) + ' ' : ''}${used ? L('Lo que cargaste sigue guardado. Elegí cómo seguir.', 'What you added is still saved. Choose how to continue.') : L('Tenés todas las funciones desde ahora. Elegí cómo la vas a usar.', 'You get every feature right away. Choose how you will use it.')}</p>${cards(pre)}<p class="terms" id="plt"></p><p class="err" role="alert"></p><footer><button class="btn go">${L('Continuar con la tarjeta', 'Continue to payment')}</button></footer>${legal('Al continuar aceptás los {t}. Tenés 10 días para arrepentirte.', 'By continuing you accept the {t}. You have 10 days to change your mind.')}</form>${gated() ? `<p class="alt"><button type="button" class="lk" data-act="account">${L('Mis equipos', 'My teams')}</button></p>${signedAs()}` : ''}`);
    const say = () => { const p = PLANS.money(PLANS[$('[name=pl]:checked', dlg).value].price); $('#plt').innerHTML = used ? L(`Hoy se cobran ${p}, y después lo mismo cada mes. Podés cancelar cuando quieras.`, `You are charged ${p} today, and then the same every month. You can cancel whenever you want.`) : L(`Hoy no pagás nada. El <b>${D.long(last)}</b> se cobran ${p}, y después lo mismo cada mes. Si cancelás antes de ese día, no pagás.`, `You pay nothing today. On <b>${D.long(last)}</b> you are charged ${p}, and then the same every month. If you cancel before that day, you pay nothing.`); };
    $$('[name=pl]', dlg).forEach(r => { r.onchange = say; }); say(); if (gated()) wireOut();
    send('#plf', async () => { const plan = $('[name=pl]:checked', dlg).value; ls.put('hermes:plan', plan); const { url, id: pago } = await ask({ do: 'empezar', plan }); if (!/^https:\/\/([\w-]+\.)*polar\.sh\//.test(url)) throw Object.assign(new Error('plan'), { code: 'server' }); await pay(url, pago); });
  }
  /* El pago se abre encima de la app. Si no llega a cargar, se sigue en la página de Polar, que después vuelve sola */
  const LIB = { src: 'https://cdn.jsdelivr.net/npm/@polar-sh/checkout@0.6.2/dist/embed.global.js', sri: 'sha384-e96p3bMSNUJbavzl83jvbh/LCSQfSkbXCpnzovVeJvZR7Cs9PJEEIlJnmC3khotO' };
  const lib = () => window.Polar?.EmbedCheckout ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); Object.assign(s, { src: LIB.src, integrity: LIB.sri, crossOrigin: 'anonymous', onload: ok, onerror: no }); document.head.append(s); });
  async function pay(url, pago) {
    const leave = () => { location.href = url; }; try { await lib(); } catch { return leave(); }
    if (dlg.open) closeDlg(); paying = true; const back0 = [...document.body.children].filter(e => !e.inert); back0.forEach(e => { e.inert = true; });
    const end = () => { paying = false; back0.forEach(e => { e.inert = false; }); }, late = setTimeout(leave, 15000), c = await Polar.EmbedCheckout.create(url, { theme: 'dark' }); clearTimeout(late);
    const f = $('iframe[src*="polar.sh"]'); if (f) { f.title = L('Pago de tu suscripción', 'Payment for your subscription'); f.focus(); } let sent = false;
    c.addEventListener('confirmed', () => { sent = true; });   // mientras se procesa, no se puede cerrar
    c.addEventListener('success', e => { e.preventDefault(); c.close(); end(); back(pago); });
    c.addEventListener('close', () => { if (sent) return; end(); if (locked()) choose(); else apply(); });
  }
  /* Al terminar el pago, o al volver de la página de Polar. Se pregunta hasta que Polar confirme */
  async function back(pago) {
    gate(true); wip(L('Confirmando tu suscripción', 'Confirming your subscription'));
    try {
      await Cloud.client(); if (!Cloud.user) return openLogin(false); const t = (await Cloud.teams()).find(x => x.id === Cloud.team?.id); if (!t) return openAccount();
      let ok = false; for (let i = 0; i < 12 && !ok; i++) { if (i) await new Promise(r => setTimeout(r, 2000)); ok = (await ask({ do: 'confirmar', pago })).ok; } await load(t.id);
      if (locked()) { gate(true); return choose(L('El pago no se llegó a completar.', 'The payment was not completed.')); }
      if (dlg.open) closeDlg(); Cloud.enter(t); ls.put('hermes:plan', null); toast(b.status === 'trialing' ? L(`Listo. Tu semana gratis va hasta el ${until()}.`, `Done. Your free week runs until ${until()}.`) : L('Listo, tu suscripción está activa.', 'Done, your subscription is active.')); if (!S.projects.length) openProject();
    } catch (e) { retry(e, () => back(pago)); }
  }

  /* ---- La ventana Suscripción ---- */
  function open() {
    if (!on()) return; if (locked()) return own() ? choose() : openDlg('sub', `${head(L('Suscripción', 'Subscription'))}<p class="lead">${L('La suscripción del equipo terminó. Podés ver y bajar todo. Para volver a hacer cambios, la tiene que activar quien es titular del equipo.', 'The team subscription has ended. You can see and download everything. To make changes again, whoever created the team has to turn it back on.')}</p>`);
    const st = b.cancel ? L(`Termina el ${until()}. No se te cobra nada más.`, `Ends on ${until()}. You will not be charged again.`) : b.status === 'trialing' ? L(`Semana gratis hasta el ${until()}. Ese día se cobran ${cost()}, y después todos los meses.`, `Free week until ${until()}. That day you are charged ${cost()}, and then every month.`) : b.status === 'past_due' ? L(`No pudimos hacer el último cobro. Revisá la tarjeta antes del ${grace()} para no perder el acceso.`, `The last payment did not go through. Check your card before ${grace()} to keep your access.`) : L(`Se renueva el ${until()}.`, `Renews on ${until()}.`);
    const other = b.plan === 'solo' ? 'team' : 'solo', no = other === 'solo' && b.members > 1, row = (n, s, c) => `<div class="sr"><div><b>${n}</b><p>${s}</p></div>${c}</div>`;
    openDlg('sub', `${head(L('Suscripción', 'Subscription'))}<div class="due0${b.status === 'past_due' ? ' bad' : ''}"><p><b>${name(b.plan)}</b><span>${cost()} ${L('por mes', 'a month')}</span></p><p>${st}</p></div>${own() ? `${b.cancel ? '' : row(L(`Pasar a ${name(other)}`, `Switch to ${name(other)}`), no ? L(`Es para una sola cuenta y en el equipo ya son ${b.members}.`, `It is for one account, and there are ${b.members} of you.`) : each(other), no ? '' : `<button type="button" class="btn" id="plc">${L('Cambiar', 'Switch')}</button>`)}${row(L('Tarjeta y facturas', 'Card and invoices'), L('En la página segura de Polar.', 'On Polar’s secure page.'), `<button type="button" class="btn" id="plp">${L('Abrir', 'Open')}</button>`)}<p class="err" role="alert"></p><footer>${b.cancel ? `<button type="button" class="btn go" id="plk">${L('Seguir con la suscripción', 'Keep my subscription')}</button>` : `<button type="button" class="btn bad" id="plx">${L('Cancelar la suscripción', 'Cancel the subscription')}</button>`}</footer>` : `<p class="hint">${L('La maneja quien es titular del equipo.', 'Managed by the team owner.')}</p>`}`);
    if (!own()) return;
    const run = (q, fn) => { const x = $(q); if (x) x.onclick = async () => { const er = $('.err', dlg); er.textContent = ''; x.disabled = true; try { await fn(); } catch (e) { if (er.isConnected) er.textContent = oops(e); } if (x.isConnected) x.disabled = false; }; };
    const act = async (x, say) => { await ask(x); await load(); draw(); if (dlg.open && dlgKind === 'sub') open(); toast(say); };
    run('#plc', async () => { if (!await sure(L(`¿Pasar a ${name(other)}?`, `Switch to ${name(other)}?`), L(`Cuesta ${each(other)}. `, `It costs ${each(other)}. `) + (b.status === 'trialing' ? L('Tu semana gratis sigue igual.', 'Your free week stays the same.') : L('La diferencia de este mes se ajusta en el próximo cobro.', 'This month’s difference is settled in the next payment.')), L('Cambiar de plan', 'Switch plan'))) return; await act({ do: 'cambiar', plan: other }, L(`Listo, ahora tenés el plan ${name(other)}.`, `Done, you are now on the ${name(other)} plan.`)); });
    run('#plx', async () => { if (!await sure(L('¿Cancelar la suscripción?', 'Cancel the subscription?'), L(`Podés seguir usando Hermes hasta el ${until()} y no se te cobra nada más. Después vas a poder ver y bajar lo tuyo, pero no hacer cambios.`, `You can keep using Hermes until ${until()} and you will not be charged again. After that you can see and download your work, but not make changes.`), L('Cancelar la suscripción', 'Cancel the subscription'))) return; await act({ do: 'cancelar' }, L('Suscripción cancelada.', 'Subscription cancelled.')); });
    run('#plk', () => act({ do: 'seguir' }, L('Listo, tu suscripción sigue.', 'Done, your subscription continues.'))); run('#plp', async () => { const { url } = await ask({ do: 'portal' }); if (/^https:\/\/([\w-]+\.)*polar\.sh\//.test(url)) location.href = url; });
  }

  /* ---- Avisos en la app: solo cuando hay algo para decidir ---- */
  function note() {
    const e = $('#subn'); let t = '', a = ''; if (on() && !never() && !gated()) {
      if (locked()) { t = own() ? L('Tu suscripción terminó. Podés ver y bajar todo, pero no hacer cambios.', 'Your subscription has ended. You can see and download everything, but not make changes.') : L('La suscripción del equipo terminó. Podés ver y bajar todo, pero no hacer cambios.', 'The team subscription has ended. You can see and download everything, but not make changes.'); a = own() ? L('Volver a activar', 'Turn it back on') : ''; }
      else if (own()) { if (b.status === 'past_due') { t = L(`No pudimos hacer el último cobro. Revisá la tarjeta antes del ${grace()}.`, `The last payment did not go through. Check your card before ${grace()}.`); a = L('Revisar', 'Check'); } else if (b.cancel && left() <= PLANS.warn) { t = L(`Tu suscripción termina el ${until()}.`, `Your subscription ends on ${until()}.`); a = L('Seguir usando Hermes', 'Keep using Hermes'); } else if (b.status === 'trialing' && left() <= PLANS.warn) { t = L(`Tu semana gratis termina el ${until()}. Ese día se cobran ${cost()}.`, `Your free week ends on ${until()}. That day you are charged ${cost()}.`); a = L('Ver', 'View'); } }
    }
    e.hidden = !t; e.innerHTML = t ? `<p>${esc(t)}</p>${a ? `<button type="button" class="btn" data-act="plan">${a}</button>` : ''}` : '';
  }
  /* En la barra de la izquierda, mientras dura la prueba */
  const side = () => on() && b.status === 'trialing' && !b.cancel && own() && left() > PLANS.warn ? `<button type="button" class="hlp" data-act="plan">${ic('card')}<span>${L(`Semana gratis: ${days(left())}`, `Free week: ${days(left())}`)}</span></button>` : '';
  /* Alguien quiso cambiar algo con la suscripción terminada: no se guarda, y se explica por qué */
  const stop = () => { mute = Date.now(); setTimeout(() => { draw({ flip: true }); open(); }); };
  return { use, load, apply, refresh, open, back, note, side, stop, locked, on, solo, own, never, muted: () => Date.now() - mute < 400, alive: () => on() && !locked() && !b.cancel, cancel: async () => { await ask({ do: 'cancelar' }); await load(); }, get state() { return b; }, set state(v) { b = v; } };
})();
