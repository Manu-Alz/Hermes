/* Precios de Hermes, para la página y la app. En dólares por mes, con impuestos incluidos.
   Tienen que ser los mismos que en Polar y en supabase/functions/plan. A quien ya está suscripto la app le muestra lo que paga de verdad.
   on: si la página muestra los precios. Se pasa a true cuando el cobro ya funciona. En la computadora se ven siempre, para probar.
   La app no usa "on": le pregunta al servidor. */
window.PLANS = {
  on: false || /^(localhost|127\.0\.0\.1)$/.test(location.hostname), days: 7, warn: 3,
  solo: { name: L('Individual', 'Individual'), price: 8 }, team: { name: L('Equipo', 'Team'), price: 29 },
  money: n => 'US$ ' + (Number.isInteger(n) ? n : n.toFixed(2).replace('.', L(',', '.')))
};
