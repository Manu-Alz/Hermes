/* Precios de Hermes, para la página y la app. En dólares por mes, con impuestos incluidos.
   Tienen que ser los mismos que en Polar y en supabase/functions/plan. A quien ya está suscripto la app le muestra lo que paga de verdad.
   Los precios se ven siempre. on: si ya se cobra. En false, la página dice que hoy es gratis; en true, cuenta la semana de prueba con tarjeta.
   Para ver cómo queda prendido sin publicarlo: http://localhost:…/?cobro
   La app no usa "on": le pregunta al servidor. */
window.PLANS = {
  on: false || /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && /[?&]cobro/.test(location.search), days: 7, warn: 3,
  solo: { name: L('Individual', 'Individual'), price: 8 }, team: { name: L('Equipo', 'Team'), price: 29 },
  money: n => 'US$\u00a0' + (Number.isInteger(n) ? n : n.toFixed(2).replace('.', L(',', '.')))
};
/* El mail que se muestra en términos y privacidad. Mientras esté vacío, los enlaces a esas páginas no aparecen en la página publicada */
window.CONTACT = { mail: '' };
window.LEGAL = !!CONTACT.mail || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
/* Los dos enlaces, para la app */
window.legal = (es, en) => LEGAL ? `<p class="hint law">${L(es, en).replace('{t}', `<a href="../terminos" target="_blank" rel="noopener">${L('términos', 'terms')}</a>`).replace('{p}', `<a href="../privacidad" target="_blank" rel="noopener">${L('privacidad', 'privacy policy')}</a>`)}</p>` : '';
