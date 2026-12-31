/* Datos de Hermes. Sin cuenta viven en este navegador (localStorage) y las otras ventanas abiertas se enteran al instante.
   Con equipo, app/cloud.js los comparte y acá queda la última copia.
   Las fechas son días enteros desde 1970: sumar un día es sumar 1. */
(() => {
const HOME = 'hermes:v1', LK = 'hermes:lang';
const get = k => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const lang = get(LK) || (/^es/i.test(navigator.language || '') ? 'es' : 'en');
document.documentElement.lang = lang;
window.L = (es, en) => lang === 'es' ? es : en;
const setLang = l => { put(LK, l); location.reload(); };
/* El HTML está en español; data-en trae el inglés, y data-en-<atributo> el de cada atributo */
const translate = (root = document) => { if (lang === 'es') return; root.querySelectorAll('[data-en]').forEach(e => { e.innerHTML = e.dataset.en; }); ['placeholder', 'aria-label', 'content'].forEach(a => root.querySelectorAll(`[data-en-${a}]`).forEach(e => e.setAttribute(a, e.getAttribute('data-en-' + a)))); };

/* ---- Fechas ---- */
const loc = lang === 'es' ? 'es-UY' : 'en-US', F = {};
const fmt = (n, o) => (F[JSON.stringify(o)] ??= new Intl.DateTimeFormat(loc, { timeZone: 'UTC', ...o })).format(new Date(n * 864e5));
const D = {
  of: d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5), today: () => D.of(new Date()),
  iso: n => new Date(n * 864e5).toISOString().slice(0, 10), parse: s => /^\d{4}-\d\d-\d\d$/.test(s) ? Math.round(Date.parse(s + 'T00:00Z') / 864e5) : null,
  dow: n => (n + 3) % 7,                                         // 0 = lunes
  off: n => D.dow(n) > 4,                                        // fin de semana
  short: n => fmt(n, { day: 'numeric', month: 'short' }).replace('.', ''), long: n => fmt(n, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', ''),
  month: n => fmt(n, { month: 'long', year: 'numeric' }).replace(' de ', ' '), wd: n => fmt(n, { weekday: 'short' }).replace('.', ''), num: n => new Date(n * 864e5).getUTCDate(),
  work: (a, b) => { let c = 0; for (let i = a; i <= b; i++) if (!D.off(i)) c++; return c; },
  next: n => { while (D.off(n)) n++; return n; },
  add: (n, k) => { n = D.next(n); while (k > 0) { n++; if (!D.off(n)) k--; } return n; }
};

/* ---- Estados: lo que se plantea, lo que falta, lo que avanza y lo hecho ---- */
const ST = [['idea', L('Ideas', 'Ideas')], ['todo', L('Por hacer', 'To do')], ['doing', L('En curso', 'In progress')], ['review', L('En revisión', 'In review')], ['done', L('Hecho', 'Done')]].map(([id, name]) => ({ id, name }));
const stName = id => ST.find(s => s.id === id)?.name || id;
/* El círculo se llena a medida que avanza: se entiende también sin color */
const glyph = s => { const c = { idea: 'var(--todo)', todo: 'var(--todo)', doing: 'var(--doing)', review: 'var(--review)', done: 'var(--done)' }[s]; const r = s === 'done' ? `<circle cx="8" cy="8" r="7" fill="${c}"/><path d="m4.9 8.2 2.1 2.1 4.1-4.4" fill="none" stroke="#090808" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` : `<circle cx="8" cy="8" r="6.2" fill="none" stroke="${c}" stroke-width="1.6"${s === 'idea' ? ' stroke-dasharray="2.2 2.67"' : ''}/>` + (s === 'doing' ? `<path d="M8 4.2a3.8 3.8 0 0 1 0 7.6z" fill="${c}"/>` : s === 'review' ? `<path d="M8 8V4.2A3.8 3.8 0 1 1 4.2 8z" fill="${c}"/>` : ''); return `<svg class="st" viewBox="0 0 16 16" aria-hidden="true">${r}</svg>`; };
const id = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ini = n => { const w = String(n || '?').trim().split(/\s+/); return ((w[0]?.[0] || '?') + (w[1]?.[0] || w[0]?.[1] || '')).toUpperCase(); };

/* ---- Si un paso se corre, los que dependen de él se corren también. Cuenta días hábiles. Devuelve los que movió ---- */
function cascade(tasks, from) {
  const moved = new Set(), seen = [from]; let guard = 0;
  while (seen.length && guard++ < 2000) {
    const at = seen.shift(), t = tasks.find(x => x.id === at); if (!t || t.e == null) continue;
    for (const d of tasks) if (d.dep?.includes(t.id) && d.s != null && d.st !== 'done' && d.s <= t.e) {
      const len = Math.max(1, D.work(d.s, d.e)); d.s = D.next(t.e + 1); d.e = D.add(d.s, len - 1); moved.add(d.id); seen.push(d.id);
    }
  }
  moved.delete(from); return moved;
}
const reaches = (tasks, a, b, seen = new Set()) => { if (a === b) return true; if (seen.has(a)) return false; seen.add(a); return (tasks.find(t => t.id === a)?.dep || []).some(d => reaches(tasks, d, b, seen)); };   // ¿a depende de b?

/* ---- De una entrega y una fecha a los pasos para llegar ---- */
const STEPS = [[L('Definir qué se entrega', 'Agree on what gets delivered'), 1], [L('Juntar lo que hace falta', 'Gather what you need'), 1.5], [L('Hacer la primera versión', 'Make the first version'), 4], [L('Revisarla con quien decide', 'Review it with whoever decides'), 1], [L('Hacer las correcciones', 'Make the changes'), 2], [L('Entregar', 'Deliver'), .6]];
function plan(due, from = D.today()) {
  let days = []; for (let i = from; i <= due; i++) if (!D.off(i)) days.push(i);
  if (days.length < STEPS.length) { days = []; for (let i = from; i <= Math.max(from, due); i++) days.push(i); }
  const sum = STEPS.reduce((a, s) => a + s[1], 0), n = days.length; let acc = 0, prev = -1;
  return STEPS.map(([title, w], i) => {
    acc += w; const last = i === STEPS.length - 1, left = STEPS.length - 1 - i;
    let a = Math.min(prev + 1, n - 1), b = last ? n - 1 : Math.max(a, Math.min(n - 1 - left, Math.round(acc / sum * n) - 1)); if (n < STEPS.length) a = b = Math.min(n - 1, Math.floor(i * n / STEPS.length));
    prev = b; return { title, s: days[a], e: days[b] };
  });
}

/* ---- Estado ---- */
const blank = () => { const me = { id: 'me', name: L('Yo', 'Me') }; return { v: 1, me: me.id, cur: 'all', sample: false, people: [me], projects: [], tasks: [], log: [] }; };
function sample() {
  const t0 = D.today(), now = Date.now(), H = 36e5, s = blank(); s.sample = true;
  s.people = [['ana', 'Ana'], ['bru', 'Bruno'], ['car', 'Carla'], ['die', 'Diego']].map(([id, name]) => ({ id, name })); s.me = 'ana';
  s.projects = [{ id: 'app', name: L('Lanzamiento de la app', 'App launch'), due: D.next(t0 + 17), c: t0 - 40 }, { id: 'web', name: L('Web nueva', 'New website'), due: D.next(t0 + 34), c: t0 - 20 }];
  const T = (id, p, es, en, st, who, a, b, dep = [], x = {}) => s.tasks.push({ id, p, title: L(es, en), st, who, s: a == null ? null : D.next(t0 + a), e: b == null ? null : Math.max(D.next(t0 + a), D.next(t0 + b)), dep, hot: false, note: '', check: [], c: t0 - 38 + s.tasks.length, d: st === 'done' ? D.next(t0 + b) + (x.lateBy || 0) : null, ...x });
  const ck = (...a) => a.map(([es, en, d]) => ({ t: L(es, en), d }));
  T('a1', 'app', 'Definir el mensaje principal', 'Settle the main message', 'done', 'ana', -39, -34); T('a2', 'app', 'Entrevistar a cinco clientes', 'Interview five customers', 'done', 'car', -33, -29, ['a1'], { lateBy: 2 });
  T('a3', 'app', 'Elegir qué mostrar primero', 'Choose what to show first', 'done', 'ana', -26, -23, ['a2']); T('a4', 'app', 'Dibujar las pantallas', 'Draw the screens', 'done', 'bru', -21, -14, ['a3']);
  T('a5', 'app', 'Escribir los textos de la tienda', 'Write the store listing', 'done', 'car', -20, -15); T('a6', 'app', 'Preparar la cuenta de la tienda', 'Set up the store account', 'done', 'die', -18, -9);
  T('a7', 'app', 'Armar la versión de prueba', 'Build the test version', 'done', 'die', -13, -2, ['a4'], { lateBy: 1 }); T('a8', 'app', 'Probar con diez personas', 'Test with ten people', 'review', 'car', -1, 0, ['a7'], { hot: true, check: ck(['Invitar a los diez', 'Invite all ten', true], ['Juntar los comentarios', 'Collect the feedback', true], ['Ordenar por importancia', 'Sort by importance', false]) });
  T('a9', 'app', 'Grabar el video de la app', 'Record the app video', 'doing', 'bru', -3, 3, ['a4'], { check: ck(['Guion', 'Script', true], ['Grabación de pantalla', 'Screen recording', false], ['Música', 'Music', false]) });
  T('a10', 'app', 'Pedir permiso para usar los testimonios', 'Get permission to use the quotes', 'todo', 'car', -6, -2, [], { hot: true });
  T('a11', 'app', 'Corregir lo que salió en la prueba', 'Fix what testing found', 'todo', 'die', 1, 7, ['a8']); T('a12', 'app', 'Armar la lista de prensa', 'Build the press list', 'todo', 'ana', 4, 9);
  T('a13', 'app', 'Enviar la app a revisión', 'Submit the app for review', 'todo', 'die', 8, 11, ['a11'], { hot: true }); T('a14', 'app', 'Publicar y avisar a todos', 'Publish and tell everyone', 'todo', 'ana', 14, 17, ['a13', 'a9']);
  T('a15', 'app', 'Hacer un sorteo con los primeros usuarios', 'Run a draw for the first users', 'idea', null, null, null); T('a16', 'app', 'Traducir la app al portugués', 'Translate the app to Portuguese', 'idea', 'car', null, null);
  T('w1', 'web', 'Revisar qué páginas se usan', 'Check which pages get used', 'done', 'car', -19, -14, []); T('w2', 'web', 'Hacer el mapa del sitio', 'Map out the site', 'done', 'ana', -13, -9, ['w1'], { lateBy: 1 });
  T('w3', 'web', 'Diseñar la portada', 'Design the home page', 'doing', 'bru', -6, 4, ['w2'], { note: L('La referencia que gustó es la segunda: menos texto y la foto grande.', 'They liked the second reference: less text and the large photo.') }); T('w4', 'web', 'Escribir la página de precios', 'Write the pricing page', 'doing', 'car', -1, 5, ['w2']);
  T('w5', 'web', 'Programar la portada', 'Build the home page', 'todo', 'die', 6, 14, ['w3']); T('w6', 'web', 'Sacar las fotos del equipo', 'Take the team photos', 'todo', 'bru', 7, 9);
  T('w7', 'web', 'Revisar todo en el celular', 'Check everything on a phone', 'todo', 'ana', 15, 20, ['w5']); T('w8', 'web', 'Pasar el dominio', 'Move the domain', 'todo', 'die', 28, 32, ['w7']); T('w9', 'web', 'Sumar un blog', 'Add a blog', 'idea', null, null, null);
  const G = (h, who, k, t, x = {}) => { const q = s.tasks.find(y => y.id === t); s.log.push({ id: id(), at: now - h * H, who, k, id2: t, t: q?.title, p: q?.p, ...x }); };
  G(.2, 'car', 'st', 'a8', { a: 'doing', b: 'review' }); G(.9, 'bru', 'com', 'a9', { b: L('Ya está el guion. Mañana grabo la pantalla.', 'The script is ready. I record the screen tomorrow.') }); G(2.5, 'die', 'date', 'a11', { b: D.next(t0 + 7) }); G(5, 'ana', 'who', 'w3', { b: 'Bruno' });
  G(25, 'die', 'st', 'a7', { a: 'review', b: 'done' }); G(27, 'car', 'st', 'w4', { a: 'todo', b: 'doing' }); G(30, 'ana', 'add', 'w9'); G(52, 'ana', 'add', 'a12'); G(54, 'bru', 'st', 'w3', { a: 'todo', b: 'doing' }); G(76, 'ana', 'st', 'w2', { a: 'review', b: 'done' });
  return s;
}
/* Lo que entra por un archivo se revisa campo por campo */
function clean(o) {
  if (!o || !Array.isArray(o.tasks) || !Array.isArray(o.projects) || !Array.isArray(o.people)) return null;
  const S = (v, n = 200) => String(v ?? '').slice(0, n), N = v => Number.isFinite(v) ? Math.round(v) : null, b = blank();
  b.people = o.people.map(p => ({ id: S(p.id, 40), name: S(p.name, 60) || '?' })); if (!b.people.length) b.people = blank().people;
  b.projects = o.projects.map(p => ({ id: S(p.id, 40), name: S(p.name, 120) || '?', due: N(p.due), c: N(p.c) ?? D.today() })); const pj = new Set(b.projects.map(p => p.id)), pe = new Set(b.people.map(p => p.id));
  b.tasks = o.tasks.filter(t => t && pj.has(S(t.p, 40))).map(t => { let s = N(t.s), e = N(t.e); if (s == null || e == null) s = e = s ?? e; if (e < s) e = s; const st = ST.some(x => x.id === t.st) ? t.st : 'todo'; return { id: S(t.id, 40), p: S(t.p, 40), title: S(t.title) || '?', st, who: pe.has(t.who) ? t.who : null, s, e, dep: (Array.isArray(t.dep) ? t.dep : []).map(x => S(x, 40)), hot: !!t.hot, note: S(t.note, 4000), check: (Array.isArray(t.check) ? t.check : []).map(c => ({ t: S(c?.t), d: !!c?.d })), c: N(t.c) ?? D.today(), d: st === 'done' ? N(t.d) ?? D.today() : null }; });
  b.log = (Array.isArray(o.log) ? o.log : []).slice(0, 400).map(g => ({ id: S(g.id, 40), at: Number(g.at) || Date.now(), who: S(g.who, 40), k: S(g.k, 10), id2: S(g.id2, 40), t: S(g.t), p: S(g.p, 40), a: typeof g.a === 'number' ? g.a : S(g.a, 400), b: typeof g.b === 'number' ? g.b : S(g.b, 1000) }));
  b.me = pe.has(o.me) ? o.me : b.people[0].id; b.cur = pj.has(o.cur) ? o.cur : 'all'; b.sample = !!o.sample; return b;
}
let KEY = HOME; const use = k => { KEY = k || HOME; };             // con equipo, cada uno guarda su última copia aparte
const read = () => { try { return clean(JSON.parse(get(KEY))); } catch { return null; } };
const save = s => put(KEY, JSON.stringify(s));

window.H = { use, get KEY() { return KEY; }, lang, setLang, translate, D, ST, stName, glyph, id, esc, ini, cascade, reaches, plan, blank, sample, clean, read, save };
})();
