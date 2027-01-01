// El calendario que se actualiza solo. Google, Apple y Outlook lo piden cada tanto en /calendario/<llave>.ics y siempre reciben lo último.
// La llave es secreta y de cada persona (private.feeds, en supabase/07_vencimientos_clientes_horas.sql). Si se cambia o la persona sale del equipo, deja de andar.
const env = (k: string) => Deno.env.get(k) || "", BASE = env("SUPABASE_URL");
const KEY = (() => { try { return JSON.parse(env("SUPABASE_SECRET_KEYS")).default; } catch { return ""; } })() || env("SUPABASE_SERVICE_ROLE_KEY");
const no = (status: number) => new Response(status === 404 ? "Este calendario ya no existe. / This calendar no longer exists." : "Error", { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
type T = { i: string; t: string; e: number; p?: string; w?: string }; type M = { i: string; t: string; s: number; n: number; u?: string; w?: string };
// Cada renglón lleva hasta 75 bytes; lo que sigue va en otro que empieza con un espacio
const fold = (s: string) => { const enc = new TextEncoder(); let out = "", n = 0; for (const c of s) { const b = enc.encode(c).length; if (n + b > 73) { out += "\r\n "; n = 1; } out += c; n += b; } return out; };
const txt = (s: unknown) => String(s ?? "").replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n"), day = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10).replace(/-/g, ""), at = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, "");
Deno.serve(async (q) => {
  if (q.method !== "GET" && q.method !== "HEAD") return no(405);
  const key = /\/([0-9a-f]{32})(?:\.ics)?$/.exec(new URL(q.url).pathname)?.[1]; if (!key) return no(404);
  try {
    const r = await fetch(BASE + "/rest/v1/rpc/feed_read", { method: "POST", headers: { apikey: KEY, "content-type": "application/json", ...(KEY.startsWith("sb_") ? {} : { authorization: "Bearer " + KEY }) }, body: JSON.stringify({ key }) });
    if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`); const d = await r.json(); if (!d) return no(404);
    const L = (es: string, en: string) => d.lang === "en" ? en : es, now = at(Date.now());
    const all = (i: string, name: string, n: number, x = "") => ["BEGIN:VEVENT", `UID:${i}@hermes`, `DTSTAMP:${now}`, `DTSTART;VALUE=DATE:${day(n)}`, `DTEND;VALUE=DATE:${day(n + 1)}`, `SUMMARY:${txt(name)}`, x && `DESCRIPTION:${txt(x)}`, "TRANSP:TRANSPARENT", "END:VEVENT"];
    const out = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Hermes//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${txt("Hermes · " + d.name)}`, "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H",
      ...(d.tasks as T[]).flatMap((t) => all(t.i, t.t, t.e, [t.p, t.w].filter(Boolean).join(", "))),
      ...(d.due as T[]).flatMap((t) => all("p-" + t.i, L("Entrega: ", "Due: ") + t.t, t.e)),
      ...(d.meets as M[]).flatMap((m) => ["BEGIN:VEVENT", `UID:${m.i}-${day(Math.floor(m.s / 864e5))}@hermes`, `DTSTAMP:${now}`, `DTSTART:${at(m.s)}`, `DTEND:${at(m.s + (m.n || 30) * 6e4)}`, `SUMMARY:${txt(m.t)}`, `DESCRIPTION:${txt([m.u, m.w].filter(Boolean).join("\n"))}`, m.u && /^https?:\/\/\S+$/i.test(m.u) ? `URL:${m.u}` : "", "END:VEVENT"]), "END:VCALENDAR"];
    return new Response(q.method === "HEAD" ? null : out.filter(Boolean).map((x) => fold(x as string)).join("\r\n") + "\r\n", { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'inline; filename="hermes.ics"', "cache-control": "private, max-age=300" } });
  } catch (e) { console.error(String(e)); return no(500); }
});
