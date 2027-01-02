/* Primeros pasos: qué hacer recién llegado, de a una cosa. Se tildan solos con lo que pasa en el equipo.
   En hermes:hi:<equipo> queda 0 si alguna vez se vieron sin terminar y 1 si ya no hay que mostrarlos */
const Start = (() => {
  const key = () => 'hermes:hi:' + (Cloud.team?.id || ''), mine = f => S.tasks.some(t => does(t, S.me) && f(t));
  const bell = () => Push.can() || Push.offer() ? [{ n: L('Prendé los avisos', 'Turn on notifications'), y: L('Te enterás cuando te escriben, te pasan una tarea o algo vence, aunque Hermes esté cerrado.', 'You hear about messages, new tasks and due dates, even when Hermes is closed.'), b: L('Ir a Ajustes', 'Go to Settings'), ok: Push.on(), a: 'settings' }] : [];
  const list = () => {
    if (Cloud.team?.demo) return Demo.steps();
    /* Quien llega a un equipo que ya está andando no tiene que armar nada: tiene que encontrar lo suyo */
    if (!boss()) return [
      { n: L('Anotate una tarea', 'Get your first task'), y: L('Escribila en el renglón de arriba, o tomá una del tablero.', 'Write it in the line above, or take one from the board.'), b: L('Ver el tablero', 'See the board'), ok: mine(() => true), a: 'toboard' },
      { n: L('Terminá una', 'Finish one'), y: L('Tocá el círculo que tiene al lado. Si fue sin querer, tocalo otra vez.', 'Tap the circle next to it. If that was a mistake, tap it again.'), ok: mine(t => t.st === 'done') },
      { n: L('Contá en qué andás', 'Say what you are up to'), y: L('El equipo ve tu estado y los días que no vas a estar.', 'The team sees your status and the days you will be away.'), b: L('Poner mi estado', 'Set my status'), ok: !!sayOf(person(S.me)), a: 'away' }, ...bell()];
    return [
      { n: L('Creá un proyecto', 'Create a project'), y: L('Poné qué hay que entregar y para cuándo. Hermes te arma los pasos.', 'Say what has to be delivered and by when. Hermes lays out the steps.'), b: L('Crear un proyecto', 'Create a project'), ok: S.projects.length, a: 'newproj', or: ['bring', L('Traer mis tareas de Trello o Excel', 'Bring my tasks from Trello or Excel')] },
      { n: L('Ponele fecha a una tarea', 'Give a task a date'), y: L('Aparece sola en el calendario y en el Gantt.', 'It shows up on the calendar and the Gantt chart by itself.'), b: L('Agregar una tarea', 'Add a task'), ok: S.tasks.some(t => t.e != null), a: 'newtask' },
      { n: L('Terminá una tarea', 'Finish a task'), y: L('Tocá el círculo que tiene al lado. Si fue sin querer, tocalo otra vez.', 'Tap the circle next to it. If that was a mistake, tap it again.'), b: L('Ver el tablero', 'See the board'), ok: S.tasks.some(t => t.st === 'done'), a: 'toboard' },
      { n: L('Invitá a tu equipo', 'Invite your team'), y: L('Les mandás un enlace y entran con su cuenta.', 'Send them a link and they join with their own account.'), b: L('Invitar', 'Invite'), ok: (Cloud.team?.members?.length || 1) > 1, a: 'team' }, ...bell()];
  };
  const html = () => {
    if (!Cloud.team || guest() || ls.get(key()) === '1') return ''; const demo = Cloud.team.demo, l = list(), k = l.filter(x => x.ok).length, at = l.findIndex(x => !x.ok);
    if (at < 0) { if (ls.get(key()) !== '0') return ''; return `<section class="hi"><h2>${demo ? L('Ya probaste lo principal', 'You have tried the main things') : L('Ya sabés lo básico', 'You know the basics')}</h2><p>${L('Lo demás está en la guía, para cuando lo necesites.', 'The rest is in the guide, for when you need it.')}</p><div><button type="button" class="btn sm" data-act="guide">${L('Ver la guía', 'See the guide')}</button><button type="button" class="btn sm" data-act="nohi">${L('Listo', 'Done')}</button></div></section>`; }
    if (ls.get(key()) == null) ls.put(key(), '0');
    return `<section class="hi" aria-label="${L('Primeros pasos', 'First steps')}"><h2>${demo ? L('Para probar', 'Things to try') : L('Primeros pasos', 'First steps')}<small>${L(`${k} de ${l.length}`, `${k} of ${l.length}`)}</small><button type="button" data-act="nohi">${L('Ocultar', 'Hide')}</button></h2><div class="hib" aria-hidden="true">${l.map(x => `<i${x.ok ? ' class="on"' : ''}></i>`).join('')}</div><ol>${l.map((x, i) => x.ok ? `<li class="ok"><span class="hin">${glyph('done')}</span><b>${x.n}</b><span class="vh">, ${L('hecho', 'done')}</span></li>` : i === at ? `<li class="now" aria-current="step"><span class="hin">${i + 1}</span><div><b>${x.n}</b><p>${x.y}</p>${x.b ? `<button type="button" class="btn go sm" data-act="${x.a}">${x.b}</button>` : ''}${x.or ? `<button type="button" class="lk" data-act="${x.or[0]}">${x.or[1]}</button>` : ''}</div></li>` : `<li><span class="hin">${i + 1}</span>${x.a ? `<button type="button" data-act="${x.a}">${x.n}</button>` : `<b>${x.n}</b>`}</li>`).join('')}</ol></section>`;
  };
  return { html, hide: () => { ls.put(key(), '1'); draw(); } };
})();
