// Manda los avisos que la base dejó pendientes (private.outbox) a los teléfonos y computadoras que los tienen prendidos.
// La llama la base cuando hay algo. No recibe ningún dato: solo vacía lo pendiente, así que llamarla de más no hace nada.
// El contenido viaja cifrado de punta a punta (RFC 8291): Apple, Google y Mozilla lo entregan sin poder leerlo.
import { send, makeKeys } from "./push.ts";
import { words } from "./words.ts";

const env = (k: string) => Deno.env.get(k) || "", BASE = env("SUPABASE_URL");
const KEY = (() => { try { return JSON.parse(env("SUPABASE_SECRET_KEYS")).default; } catch { return ""; } })() || env("SUPABASE_SERVICE_ROLE_KEY");
const rpc = async (n: string, a: unknown = {}) => {
  const r = await fetch(`${BASE}/rest/v1/rpc/${n}`, { method: "POST", headers: { apikey: KEY, "content-type": "application/json", ...(KEY.startsWith("sb_") ? {} : { authorization: "Bearer " + KEY }) }, body: JSON.stringify(a) });
  if (!r.ok) throw new Error(`${n}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
};
const say = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { "content-type": "application/json" } });

Deno.serve(async (q) => {
  if (q.method !== "POST") return say({ error: "method" }, 405);
  try {
    await new Promise((r) => setTimeout(r, 4000));   // un momento: si la persona tiene el chat abierto, lo lee y ya no hace falta avisarle
    let d = await rpc("push_take"), ok = 0; const gone: string[] = [];
    if (!d.pub) { const k = await makeKeys(); await rpc("push_keys", { p: k.pub, q: k.priv }); d = await rpc("push_take"); }
    const jobs: (() => Promise<void>)[] = [];
    for (const v of d.to) for (const m of words(v.n, v.l, v.z)) jobs.push(async () => {
      try { const s = await send({ endpoint: v.e, p256dh: v.p, auth: v.a }, m, { pub: d.pub, priv: d.priv }); if (s === 404 || s === 410) gone.push(v.e); else if (s >= 200 && s < 300) ok++; else console.error("push", new URL(v.e).host, s); } catch (e) { console.error("push", String(e)); }
    });
    for (let i = 0; i < jobs.length; i += 20) await Promise.all(jobs.slice(i, i + 20).map((f) => f()));
    if (gone.length) await rpc("push_gone", { l: [...new Set(gone)] });
    return say({ ok });
  } catch (e) { console.error(String(e)); return say({ error: "server" }, 500); }
});
