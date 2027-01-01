// Limpia los archivos del chat que ya no son de nadie: los de equipos borrados y los que se subieron pero nunca se mandaron.
// La app la llama después de borrar un equipo y, a lo sumo, una vez por día al adjuntar algo. Qué sobra lo decide la base (loose_files);
// la limpieza diaria (supabase/06_avisos.sql) la llama con su llave. De afuera no llega ningún otro dato, así que llamarla de más no hace nada.
const env = (k: string) => Deno.env.get(k) || "", BASE = env("SUPABASE_URL");
const KEY = (() => { try { return JSON.parse(env("SUPABASE_SECRET_KEYS")).default; } catch { return ""; } })() || env("SUPABASE_SERVICE_ROLE_KEY");
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info", "access-control-allow-methods": "POST, OPTIONS" };
const say = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, "content-type": "application/json" } });
const call = async (method: string, path: string, body: unknown) => {
  const r = await fetch(BASE + path, { method, headers: { apikey: KEY, "content-type": "application/json", ...(KEY.startsWith("sb_") ? {} : { authorization: "Bearer " + KEY }) }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${path}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.json();
};
Deno.serve(async (q) => {
  if (q.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (q.method !== "POST") return say({ error: "method" }, 405);
  try {
    const llave = String((await q.json().catch(() => null))?.llave || "").slice(0, 200);
    if (!(llave && await call("POST", "/rest/v1/rpc/llave_ok", { k: llave }) === true)) { const u = await fetch(BASE + "/auth/v1/user", { headers: { apikey: KEY, authorization: q.headers.get("authorization") || "" } }); if (!u.ok) return say({ error: "no_session" }, 401); }   // solo con una cuenta, o la base misma
    let n = 0;
    for (let i = 0; i < 10; i++) {
      const l: string[] = await call("POST", "/rest/v1/rpc/loose_files", {}); if (!l.length) break;
      const gone: unknown[] = await call("DELETE", "/storage/v1/object/chat", { prefixes: l }); n += gone.length; if (!gone.length || l.length < 500) break;
    }
    return say({ n });
  } catch (e) { console.error(String(e)); return say({ error: "server" }, 500); }
});
