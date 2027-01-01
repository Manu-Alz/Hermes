/* La guía de uso. El texto está una sola vez, en guia.html: la app lo pide y lo muestra en su ventana */
window.Guide = {
  dress(root) { H.translate(root); if (typeof Plan === 'undefined' ? window.PLANS?.on : Plan.on()) root.querySelectorAll('[data-cost]').forEach(e => { e.hidden = false; }); if (H.api.google) root.querySelectorAll('[data-google]').forEach(e => { e.hidden = false; }); root.querySelectorAll('[data-g]').forEach(e => { e.innerHTML = H.glyph(e.dataset.g); }); return root; },
  async load(url) { const r = await fetch(url); if (!r.ok) throw Error(r.status); return this.dress(document.adoptNode(new DOMParser().parseFromString(await r.text(), 'text/html').getElementById('guia'))); }
};
if (document.body.classList.contains('gp')) {
  const $ = q => document.querySelector(q), es = H.lang === 'es', lg = $('#lang'); Guide.dress(document); if (!es) document.title = document.body.dataset.title || 'How to use Hermes';
  document.querySelectorAll('[data-mail]').forEach(e => { e.textContent = CONTACT.mail || L('(falta el mail)', '(email missing)'); if (CONTACT.mail) e.href = 'mailto:' + CONTACT.mail; });
  const rg = $('[data-regret]'); if (rg && CONTACT.mail) rg.href = 'mailto:' + CONTACT.mail + '?subject=' + encodeURIComponent(L('Me arrepentí de mi suscripción a Hermes', 'I changed my mind about my Hermes subscription')) + '&body=' + encodeURIComponent(L('Quiero dejar sin efecto mi suscripción a Hermes y que me devuelvan lo que pagué.', 'I want to withdraw from my Hermes subscription and be refunded what I paid.'));
  lg.textContent = es ? 'EN' : 'ES'; lg.setAttribute('aria-label', es ? 'View in English' : 'Ver en español'); lg.onclick = () => H.setLang(es ? 'en' : 'es');
  try { if (localStorage.getItem('hermes:team')) { $('#enter').textContent = L('Abrir Hermes', 'Open Hermes'); $('#enter').href = 'app/'; } } catch { }
  /* El índice marca el tema que se está leyendo */
  const links = [...document.querySelectorAll('.guide nav a')], secs = links.map(a => $(a.hash)), mark = () => { let k = 0; secs.forEach((s, i) => { if (s.offsetParent && s.getBoundingClientRect().top < innerHeight * .4) k = i; }); links.forEach((a, i) => i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); };
  addEventListener('scroll', mark, { passive: true }); mark();
}
