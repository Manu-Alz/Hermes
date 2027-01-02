/* Datos de Hermes. Sin cuenta viven en este navegador (localStorage) y las otras ventanas abiertas se enteran al instante.
   Con equipo, app/cloud.js los comparte y acá queda la última copia.
   Las fechas son días enteros desde 1970: sumar un día es sumar 1. */
(() => {
/* La dirección se ve corta, sin index.html ni .html, aunque se entre por un enlace viejo. Lo que viene después del # se conserva */
if (/^http/.test(location.protocol) && /\.html$/.test(location.pathname)) history.replaceState(history.state, '', location.pathname.replace(/(index)?\.html$/, '') + location.search + location.hash);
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
  /* La misma fecha, meses después. El 31 cae el último día si el mes es más corto */
  addMonth: (n, k = 1) => { const d = new Date(n * 864e5), y = d.getUTCFullYear(), m = d.getUTCMonth() + k; return Math.floor(Date.UTC(y, m, Math.min(d.getUTCDate(), new Date(Date.UTC(y, m + 1, 0)).getUTCDate())) / 864e5); },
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
/* Plantillas: los pasos de cada tipo de proyecto. El número es cuánto pesa cada uno en el tiempo total */
const TPL = {
  gen: [L('Entrega de cualquier tipo', 'Any kind of delivery'), STEPS],
  web: [L('Página web', 'Website'), [[L('Definir qué páginas lleva', 'Decide which pages it needs'), 1], [L('Juntar textos y fotos', 'Gather copy and photos'), 2], [L('Diseñar la portada', 'Design the home page'), 2], [L('Diseñar el resto', 'Design the rest'), 2], [L('Programarla', 'Build it'), 4], [L('Probarla en el celular', 'Test it on a phone'), 1], [L('Hacer las correcciones', 'Make the changes'), 1.5], [L('Publicarla', 'Publish it'), .5]]],
  lan: [L('Lanzamiento de un producto', 'Product launch'), [[L('Definir el mensaje principal', 'Settle the main message'), 1], [L('Elegir a quién le hablamos', 'Choose who it is for'), 1], [L('Escribir los textos', 'Write the copy'), 2], [L('Hacer las fotos y el video', 'Make the photos and video'), 3], [L('Preparar la página', 'Prepare the page'), 3], [L('Probar la compra de punta a punta', 'Test the purchase end to end'), 1], [L('Avisar a clientes y prensa', 'Tell customers and press'), 1], [L('Lanzar', 'Launch'), .5]]],
  cam: [L('Campaña de anuncios', 'Ad campaign'), [[L('Definir objetivo y presupuesto', 'Set the goal and budget'), 1], [L('Elegir el público', 'Choose the audience'), 1], [L('Escribir los anuncios', 'Write the ads'), 2], [L('Diseñar las piezas', 'Design the pieces'), 3], [L('Aprobarlas con el cliente', 'Get client approval'), 1], [L('Cargar la campaña', 'Set up the campaign'), 1], [L('Publicarla', 'Go live'), .5]]],
  eve: [L('Evento', 'Event'), [[L('Fijar fecha, lugar y presupuesto', 'Set date, venue and budget'), 2], [L('Contratar proveedores', 'Book suppliers'), 3], [L('Armar la lista de invitados', 'Build the guest list'), 1.5], [L('Mandar las invitaciones', 'Send the invitations'), 1], [L('Confirmar quiénes van', 'Confirm who is coming'), 2], [L('Armar el orden del día', 'Plan the running order'), 1], [L('Ensayar y revisar el lugar', 'Rehearse and check the venue'), 1], [L('El evento', 'The event'), .5]]],
  red: [L('Contenido para redes', 'Social content'), [[L('Elegir los temas', 'Choose the topics'), 1], [L('Escribir los textos', 'Write the copy'), 2], [L('Hacer las fotos o los videos', 'Make the photos or videos'), 3], [L('Editar', 'Edit'), 2], [L('Aprobar', 'Approve'), 1], [L('Programar las publicaciones', 'Schedule the posts'), .5]]]
};
function plan(due, from = D.today(), STEPS = TPL.gen[1]) {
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
const blank = () => { const me = { id: 'me', name: L('Yo', 'Me') }; return { v: 1, me: me.id, cur: 'all', sample: false, people: [me], projects: [], tasks: [], events: [], tpl: [], time: [], cols: [], log: [] }; };
/* Una etiqueta se escribe siempre igual: en minúsculas y sin numeral */
const tag = v => String(v ?? '').replace(/[#,]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 24);
/* Los archivos de una tarea: acá va solo el dato, el archivo está en Supabase Storage (app/files.js) */
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, FMAX = 20, att = l => (Array.isArray(l) ? l : []).filter(f => UUID.test(f?.id)).slice(0, FMAX).map(f => ({ id: f.id, n: String(f.n || L('Archivo', 'File')).slice(0, 120), s: Math.max(0, +f.s || 0), t: String(f.t || '').slice(0, 100), ...(f.w > 0 && f.h > 0 ? { w: Math.round(+f.w), h: Math.round(+f.h) } : {}), by: String(f.by || '').slice(0, 40), at: +f.at || 0 }));
/* Quién hace algo: una persona va en who, y si son varias el resto va en also. Así todo lo que mira a la primera sigue andando */
const crew = l => { l = [...new Set(l.filter(Boolean))].slice(0, 12); return { who: l[0] || null, ...(l.length > 1 ? { also: l.slice(1) } : {}) }; };
/* Lo que entra por un archivo se revisa campo por campo */
function clean(o) {
  if (!o || !Array.isArray(o.tasks) || !Array.isArray(o.projects) || !Array.isArray(o.people)) return null;
  const S = (v, n = 200) => String(v ?? '').slice(0, n), N = v => Number.isFinite(v) ? Math.round(v) : null, A = v => Array.isArray(v) ? v : [], b = blank();
  b.people = o.people.map(p => { const q = { id: S(p.id, 40), name: S(p.name, 60) || '?' }, away = A(p.away).map(w => ({ id: S(w?.id, 40), a: N(w?.a), b: N(w?.b), w: /^[vdto]$/.test(w?.w) ? w.w : 'o' })).filter(w => w.a != null && w.b >= w.a).slice(0, 30); if (away.length) q.away = away; if (p.say) { q.say = S(p.say, 80); q.sayd = N(p.sayd); } return q; }); if (!b.people.length) b.people = blank().people;
  b.projects = o.projects.map(p => ({ id: S(p.id, 40), name: S(p.name, 120) || '?', due: N(p.due), c: N(p.c) ?? D.today(), arc: !!p.arc, ...(p.by ? { by: S(p.by, 40) } : {}) })); const pj = new Set(b.projects.map(p => p.id)), pe = new Set(b.people.map(p => p.id));
  b.tasks = o.tasks.filter(t => t && pj.has(S(t.p, 40))).map(t => { let s = N(t.s), e = N(t.e); if (s == null || e == null) s = e = s ?? e; if (e < s) e = s; const st = ST.some(x => x.id === t.st) ? t.st : 'todo'; return { id: S(t.id, 40), p: S(t.p, 40), title: S(t.title) || '?', st, ...(t.col ? { col: S(t.col, 40) } : {}), ...crew([t.who, ...A(t.also)].filter(i => pe.has(i))), s, e, dep: (Array.isArray(t.dep) ? t.dep : []).map(x => S(x, 40)), hot: !!t.hot, note: S(t.note, 4000), check: (Array.isArray(t.check) ? t.check : []).map(c => ({ t: S(c?.t), d: !!c?.d })), tags: [...new Set((Array.isArray(t.tags) ? t.tags : []).map(tag).filter(Boolean))].slice(0, 8), rep: /^(d|w|2w|m)$/.test(t.rep) ? t.rep : '', c: N(t.c) ?? D.today(), d: st === 'done' ? N(t.d) ?? D.today() : null, ...(A(t.files).length ? { files: att(t.files) } : {}) }; });
  b.events = A(o.events).filter(x => x && N(x.at)).map(x => { const who = [...new Set(A(x.who))].filter(i => pe.has(i)); return { id: S(x.id, 40), p: pj.has(x.p) ? x.p : '', title: S(x.title) || '?', at: N(x.at), len: Math.min(1440, Math.max(5, N(x.len) || 30)), who, no: A(x.no).filter(i => who.includes(i)), url: /^https?:\/\//i.test(x.url) ? S(x.url, 500) : '', note: S(x.note, 40), rep: /^(w|2w)$/.test(x.rep) ? x.rep : '', skip: A(x.skip).map(N).filter(v => v != null).slice(-60), c: N(x.c) ?? D.today() }; });
  /* Plantillas propias: cada paso guarda en qué día hábil empieza (a) y termina (b), contando desde el primero. Sin fecha, los dos van vacíos */
  b.tpl = A(o.tpl).filter(x => x && A(x.steps).length).map(x => ({ id: S(x.id, 40), name: S(x.name, 120) || '?', c: N(x.c) ?? D.today(), steps: A(x.steps).slice(0, 200).map((q, i) => { const a = N(q?.a), z = N(q?.b), ok = a >= 0 && z >= a && a != null; return { t: S(q?.t) || '?', a: ok ? Math.min(a, 2000) : null, b: ok ? Math.min(z, 2000) : null, dep: A(q?.dep).map(N).filter(k => k != null && k >= 0 && k !== i && k < 200), check: A(q?.check).map(c => S(c)).filter(Boolean).slice(0, 60), tags: [...new Set(A(q?.tags).map(tag).filter(Boolean))].slice(0, 8), note: S(q?.note, 4000), hot: !!q?.hot, ...crew([q?.who, ...A(q?.also)].filter(i => pe.has(i))) }; }) }));
  /* Columnas del tablero. Vacío son las cinco de siempre. Cada una cuenta como uno de los cinco estados (k); las que llevan el nombre de un estado como id son ese estado. Sin nombre usa el de siempre, en el idioma de cada uno */
  b.cols = A(o.cols).filter(c => c && ST.some(s => s.id === c.k) && (!ST.some(s => s.id === c.id) || c.id === c.k)).map(c => ({ id: S(c.id, 40), name: S(c.name, 30), k: c.k, o: N(c.o) ?? 0 })).sort((x, y) => x.o - y.o || (x.id < y.id ? -1 : 1)).slice(0, 12);
  if (b.cols.length) { if (!b.cols.some(c => c.k === 'todo')) b.cols.unshift({ id: 'todo', name: '', k: 'todo', o: -1 }); if (!b.cols.some(c => c.k === 'done')) b.cols.push({ id: 'done', name: '', k: 'done', o: 99 }); }
  /* Tiempo anotado: en qué tarea, quién, qué día y cuántos minutos. Con "on" todavía está corriendo, desde ese momento */
  b.time = A(o.time).filter(x => x && x.who && N(x.day) != null).map(x => ({ id: S(x.id, 40), t: S(x.t, 40), p: S(x.p, 40), n: S(x.n), who: S(x.who, 40), day: N(x.day), m: Math.min(1440, Math.max(0, N(x.m) || 0)), note: S(x.note, 200), ...(N(x.on) > 0 ? { on: N(x.on) } : {}) }));
  b.log = (Array.isArray(o.log) ? o.log : []).slice(0, 400).map(g => ({ id: S(g.id, 40), at: Number(g.at) || Date.now(), who: S(g.who, 40), k: S(g.k, 10), id2: S(g.id2, 40), t: S(g.t), p: S(g.p, 40), a: typeof g.a === 'number' ? g.a : S(g.a, 400), b: typeof g.b === 'number' ? g.b : S(g.b, 1000) }));
  b.me = pe.has(o.me) ? o.me : b.people[0].id; b.cur = pj.has(o.cur) ? o.cur : 'all'; b.sample = !!o.sample; return b;
}
let KEY = HOME; const use = k => { KEY = k || HOME; };             // con equipo, cada uno guarda su última copia aparte
const read = () => { try { return clean(JSON.parse(get(KEY))); } catch { return null; } };
const save = s => KEY === 'demo' || put(KEY, JSON.stringify(s));   // la prueba sin cuenta no deja nada guardado

/* A dónde habla Hermes. La clave es pública: lo que protege los datos son los permisos de la carpeta supabase */
/* La dirección y la clave pública de Supabase. google prende el botón "Seguir con Google" y su parte en la privacidad */
const api = { google: false, url: 'https://zghanhhazufuiteduavw.supabase.co', key: 'sb_publishable_5g-t3M0WDRpN7GgPoNK7tg_GQ9p_bfg' };

window.H = { api, FMAX, use, get KEY() { return KEY; }, lang, setLang, translate, D, ST, stName, glyph, id, esc, ini, cascade, reaches, plan, TPL, tag, crew, blank, clean, read, save };
})();
