// Lo que dice cada aviso, en el idioma y la hora de quien lo recibe. go es a dónde lleva tocarlo: equipo/qué/cuál (app/push.js lo abre)
type N = { k: string; tag: string; team: string; tn?: string; x: Record<string, any> };
const ST: Record<string, [string, string]> = { idea: ["Ideas", "Ideas"], todo: ["Por hacer", "To do"], doing: ["En curso", "In progress"], review: ["En revisión", "In review"], done: ["Hecho", "Done"] };
export function words(l: N[], lang: string, tz: string) {
  const L = (es: string, en: string) => lang === "en" ? en : es, loc = lang === "en" ? "en-GB" : "es", go = (n: N, k: string, i: string) => [n.team, k, i].map(encodeURIComponent).join("/");
  const day = (n: number) => new Intl.DateTimeFormat(loc, { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(n * 864e5)), when = (ms: number) => new Intl.DateTimeFormat(loc, { timeZone: tz, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ms)), at = (ms: number) => new Intl.DateTimeFormat(loc, { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(ms));
  const q = (s: string) => lang === "en" ? `“${s}”` : `«${s}»`, text = (x: N["x"]) => String(x.b || "").replace(/https?:\/\/\S*#tarea=\S+/g, L("una tarea", "a task")).replace(/https?:\/\/\S*#nota=\S+/g, L("una nota", "a note")).replace(/\s+/g, " ").trim() || (x.f ? L(x.f > 1 ? `${x.f} archivos` : "Un archivo", x.f > 1 ? `${x.f} files` : "A file") : "");
  const one = (n: N) => {
    const x = n.x, w = x.w || L("Alguien", "Someone"), t = q(x.t || ""), T = (title: string, body: string, g: string) => ({ title: title + (n.tn ? ` · ${n.tn}` : ""), body, tag: n.tag, go: g, lang }), task = go(n, "tarea", x.i || "");
    switch (n.k) {
      case "dm": return T(w, text(x), go(n, "charla", x.room));
      case "at": return T(`${w}, ${x.p ? L(`en ${x.p}`, `in ${x.p}`) : L("en Todo el equipo", "in Everyone")}`, text(x), go(n, "charla", x.room));
      case "com": return T(L(`${w} comentó en ${t}`, `${w} commented on ${t}`), text(x), task);
      case "who": return T(w, L(`Te pasó ${t}.`, `Assigned ${t} to you.`), task);
      case "add": return T(w, L(`Te dejó una tarea nueva: ${t}.`, `Gave you a new task: ${t}.`), task);
      case "st": return T(w, x.b === "done" ? L(`Terminó ${t}.`, `Finished ${t}.`) : L(`Pasó ${t} a ${(ST[x.b] || [x.b])[0]}.`, `Moved ${t} to ${(ST[x.b] || [0, x.b])[1]}.`), task);
      case "date": return T(w, x.b === "" || x.b == null ? L(`Dejó sin fecha ${t}.`, `Removed the date from ${t}.`) : L(`Movió ${t} al ${day(+x.b)}.`, `Moved ${t} to ${day(+x.b)}.`), task);
      case "meet": return T(w, L(`Te espera en ${t}`, `Is expecting you at ${t}`) + (+x.a ? `: ${when(+x.a)}.` : "."), go(n, "reunion", x.i));
      case "soon": return T(x.t, L(`Empieza a las ${at(x.s)}.`, `Starts at ${at(x.s)}.`), go(n, "reunion", x.i));
      default: return null;
    }
  };
  const all = l.map(one).filter((m) => m !== null), chat = (n: string) => /^[me]:/.test(n), moves = all.filter((m) => !chat(m.tag));
  // Un cambio en grupo no llena la pantalla: más de tres movimientos juntos van en uno solo
  return moves.length > 3 ? [...all.filter((m) => chat(m.tag)), { title: "Hermes", body: L(`Hay ${moves.length} novedades en tus tareas.`, `${moves.length} updates on your tasks.`), tag: moves[0].tag, go: go(l.find((n) => n.tag === moves[0].tag)!, "dia", ""), lang }] : all;
}
