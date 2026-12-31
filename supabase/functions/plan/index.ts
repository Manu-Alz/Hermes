// Suscripción de Hermes. Habla con Polar, que cobra, guarda la tarjeta y hace las facturas.
//   POST /plan        lo que pide la app: empezar, confirmar, cancelar, seguir, cambiar, portal
//   POST /plan/aviso  lo que avisa Polar cuando cambia una suscripción
// La clave de Polar está en Supabase, Edge Functions, Secrets, con el nombre Hermes (también sirve POLAR_TOKEN). Nunca en este archivo.
const APP = "https://manu-alz.github.io/Hermes/app/index.html", SITIO = new URL(APP), VERSION = "2026-10";
// Para probar en la computadora, solo con el modo de prueba de Polar
const PRUEBA = ["127.0.0.1:8790", "localhost:8790"];
const API: Record<string, string> = { sandbox: "https://sandbox-api.polar.sh", production: "https://api.polar.sh" };
// Los mismos precios que shared/plans.js, en centavos de dólar. Se usan solo al crear los productos en Polar
const PLANES: Record<string, { name: string; description: string; amount: number }> = {
  solo: { name: "Hermes Individual", description: "Hermes para una persona, con todas las funciones.", amount: 800 },
  team: { name: "Hermes Equipo", description: "Hermes para todo el equipo, con un precio fijo.", amount: 2900 },
};
const AVISOS = ["created", "updated", "active", "canceled", "uncanceled", "cycled", "revoked", "past_due"].map((x) => "subscription." + x);

const env = (k: string) => Deno.env.get(k) || "", BASE = env("SUPABASE_URL"), TOKEN = () => (env("POLAR_TOKEN") || env("Hermes")).trim();
const KEY = (() => { try { return JSON.parse(env("SUPABASE_SECRET_KEYS")).default; } catch { return ""; } })() || env("SUPABASE_SERVICE_ROLE_KEY");
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, apikey, content-type, x-client-info", "access-control-allow-methods": "POST, OPTIONS" };
const say = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, "content-type": "application/json" } });
class Stop extends Error { code: string; status: number; constructor(code: string, status = 400) { super(code); this.code = code; this.status = status; } }

// deno-lint-ignore no-explicit-any
type Any = any;
async function db(fn: string, args: unknown): Promise<Any> {
  const r = await fetch(`${BASE}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: KEY, "content-type": "application/json", ...(KEY.startsWith("sb_") ? {} : { authorization: "Bearer " + KEY }) }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
async function polar(modo: string, method: string, path: string, body?: unknown): Promise<Any> {
  const r = await fetch(API[modo] + "/v1/" + path, { method, headers: { authorization: "Bearer " + TOKEN(), "polar-version": VERSION, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) throw Object.assign(new Error(`Polar ${method} ${path}: ${r.status} ${(await r.text()).slice(0, 400)}`), { polar: r.status });
  const t = await r.text(); return t ? JSON.parse(t) : null;
}

// Lee la suscripción de Polar y guarda cómo está. Siempre se pregunta de nuevo, así no importa en qué orden llegan los avisos
async function guardar(c: Any, id: string) {
  const s = await polar(c.modo, "GET", "subscriptions/" + id), plan = Object.keys(c.productos).find((k) => c.productos[k] === s.product_id), team = s.metadata?.team;
  if (!plan || !team) return { r: "ajena", s };
  const r = await db("cobro_guardar", { x: { team, sub: s.id, payer: s.metadata.user ?? null, plan, status: s.status, price: s.amount, currency: s.currency, trial_end: s.trial_end, ends: s.current_period_end, cancel: s.cancel_at_period_end, past_due: s.past_due_at, modified: s.modified_at || s.created_at } });
  // El equipo se borró, o ya tenía otra igual: se corta acá para que nadie pague de más
  if ((r === "gone" || r === "double") && ["trialing", "active", "past_due"].includes(s.status)) await polar(c.modo, "DELETE", "subscriptions/" + s.id);
  return { r, s, team };
}

// ---- Lo que pide la app ----
async function quien(req: Request) {
  const a = req.headers.get("authorization") || ""; if (!a) throw new Stop("no_session", 401);
  const r = await fetch(BASE + "/auth/v1/user", { headers: { apikey: KEY, authorization: a } }); if (!r.ok) throw new Stop("no_session", 401);
  return await r.json();
}
// La página donde se abre el formulario de pago: Polar le avisa solo a esa cómo salió
const origen = (modo: string, req: Request) => { const o = req.headers.get("origin") || ""; return modo === "sandbox" && PRUEBA.some((h) => o === "http://" + h) ? o : SITIO.origin; };
const uuid = (x: unknown) => { if (typeof x !== "string" || !/^[0-9a-f-]{36}$/i.test(x)) throw new Stop("bad_request"); return x; };
async function app(req: Request) {
  const u = await quien(req), q = await req.json().catch(() => { throw new Stop("bad_request"); }), team = uuid(q.team), c = await db("cobro_ver", { t: team, u: u.id });
  if (!c.owner) throw new Stop("not_owner", 403); if (!c.activa) throw new Stop("off");
  const fresh = async () => { await guardar(c, c.sub); return say({ ok: true }); }, live = () => { if (!c.sub || !c.alive) throw new Stop("no_plan"); };
  switch (q.do) {
    case "empezar": {
      if (c.gift || c.alive) throw new Stop("already"); if (!c.productos[q.plan]) throw new Stop("bad_request"); if (q.plan === "solo" && c.members > 1) throw new Stop("many");
      const s = await polar(c.modo, "POST", "checkouts/", { products: [c.productos[q.plan]], external_customer_id: u.id, customer_email: u.email, allow_trial: !c.used, metadata: { team, user: u.id }, success_url: APP + "?pago={CHECKOUT_ID}", return_url: APP, embed_origin: origen(c.modo, req), locale: q.lang === "en" ? "en" : "es" });
      return say({ id: s.id, url: s.url + (s.url.includes("?") ? "&" : "?") + "theme=dark" });
    }
    // Al volver de pagar no se espera al aviso: se pregunta en el momento
    case "confirmar": {
      const k = await polar(c.modo, "GET", "checkouts/" + uuid(q.pago)); if (k.metadata?.team !== team) throw new Stop("bad_request"); if (!k.subscription_id) return say({ ok: false, status: k.status });
      const { r } = await guardar(c, k.subscription_id); return say({ ok: r === "ok" || r === "old" || r === "double" });
    }
    case "mirar": if (!c.sub) return say({ ok: true }); return fresh();
    case "cancelar": live(); if (!c.cancel) await polar(c.modo, "PATCH", "subscriptions/" + c.sub, { cancel_at_period_end: true }); return fresh();
    case "seguir": live(); if (c.cancel) await polar(c.modo, "PATCH", "subscriptions/" + c.sub, { cancel_at_period_end: false }); return fresh();
    case "cambiar": {
      live(); if (c.cancel) throw new Stop("canceling"); if (!c.productos[q.plan]) throw new Stop("bad_request"); if (q.plan === "solo" && c.members > 1) throw new Stop("many");
      if (q.plan !== c.plan) await polar(c.modo, "PATCH", "subscriptions/" + c.sub, { product_id: c.productos[q.plan], proration_behavior: "prorate" }); return fresh();
    }
    case "portal": {
      if (!c.sub) throw new Stop("no_plan"); const s = await polar(c.modo, "GET", "subscriptions/" + c.sub), k = await polar(c.modo, "POST", "customer-sessions/", { customer_id: s.customer_id, return_url: APP });
      return say({ url: k.customer_portal_url });
    }
  }
  throw new Stop("bad_request");
}

// ---- Lo que avisa Polar. Se controla la firma: nadie más puede escribir acá ----
const raw = (b: string) => Uint8Array.from(atob(b), (x) => x.charCodeAt(0)), txt = new TextEncoder();
async function firmado(secret: string, h: Headers, body: string) {
  const id = h.get("webhook-id") || "", at = h.get("webhook-timestamp") || "", sigs = (h.get("webhook-signature") || "").split(" ").filter((x) => x.startsWith("v1,")).map((x) => x.slice(3));
  if (!secret || !id || !sigs.length || !(Math.abs(Date.now() / 1000 - Number(at)) < 300)) return false;
  // Polar cambió la forma de la clave en septiembre de 2026: sirven las dos
  const keys: Uint8Array[] = [txt.encode(secret)]; try { keys.push(raw(secret.replace(/^whsec_/, ""))); } catch { /* no es base64 */ }
  for (const k of keys) {
    const key = await crypto.subtle.importKey("raw", k as BufferSource, { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    for (const s of sigs) { try { if (await crypto.subtle.verify("HMAC", key, raw(s) as BufferSource, txt.encode(`${id}.${at}.${body}`))) return true; } catch { /* firma mal escrita */ } }
  }
  return false;
}
async function aviso(req: Request) {
  const body = await req.text(), c = await db("cobro_ver", { t: null, u: null }); if (!(await firmado(c.secreto, req.headers, body))) return say({ error: "firma" }, 403);
  const e = JSON.parse(body); if (String(e.type).startsWith("subscription.") && e.data?.id) await guardar(c, e.data.id);
  return say({ ok: true }, 202);
}

// ---- Preparación, una sola vez: crea en Polar los dos planes, los ajustes y el aviso. Se puede repetir sin duplicar nada ----
async function preparar(req: Request) {
  const { llave } = await req.json().catch(() => ({})), c = await db("cobro_ver", { t: null, u: null }); if (!c.llave || llave !== c.llave) return say({ error: "llave" }, 403); if (!TOKEN()) return say({ error: "falta POLAR_TOKEN" }, 400);
  let modo = "", org: Any; for (const m of ["production", "sandbox"]) { try { org = (await polar(m, "GET", "organizations/?limit=1")).items[0]; if (org) { modo = m; break; } } catch (e) { if ((e as Any).polar !== 401) throw e; } } if (!org) return say({ error: "Polar no acepta la clave" }, 400);
  const p = org.customer_portal_settings;
  await polar(modo, "PATCH", "organizations/" + org.id, {
    // Un dueño puede tener varios equipos; la prueba es una por persona o tarjeta; el cambio de plan se hace en Hermes, que mira cuánta gente hay
    subscription_settings: { ...org.subscription_settings, allow_multiple_subscriptions: true, prevent_trial_abuse: true, proration_behavior: "prorate", benefit_revocation_grace_period: 14 },
    customer_portal_settings: { ...p, subscription: { ...p.subscription, update_plan: false, update_seats: false } },
    // Las páginas que pueden abrir el formulario de pago. Se suman a las que ya haya
    embed_hosts: [...new Set([...(org.embed_hosts || []), SITIO.host, ...(modo === "sandbox" ? PRUEBA : [])])],
    feature_settings: { ...org.feature_settings, checkout_localization_enabled: true },
  });
  const have = (await polar(modo, "GET", "products/?limit=100&is_archived=false")).items, productos: Record<string, string> = {};
  for (const [k, x] of Object.entries(PLANES)) {
    const old = have.find((h: Any) => h.metadata?.hermes === k);
    productos[k] = (old || await polar(modo, "POST", "products/", { name: x.name, description: x.description, metadata: { hermes: k }, recurring_interval: "month", trial_interval: "week", trial_interval_count: 1, prices: [{ amount_type: "fixed", price_amount: x.amount, price_currency: "usd", tax_behavior: "inclusive" }] })).id;
  }
  const url = BASE + "/functions/v1/plan/aviso", ya = (await polar(modo, "GET", "webhooks/endpoints?limit=100")).items.find((w: Any) => w.url === url);
  // Polar muestra el secreto una sola vez: si acá falta, se pide uno nuevo
  const w = !ya ? await polar(modo, "POST", "webhooks/endpoints", { url, name: "Hermes", format: "raw", api_version: VERSION, events: AVISOS }) : c.secreto && c.modo === modo ? null : await polar(modo, "PATCH", `webhooks/endpoints/${ya.id}/secret`);
  await db("cobro_preparar", { m: modo, p: productos, s: w?.secret || null }); return say({ ok: true, modo, productos });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS }); if (req.method !== "POST") return say({ error: "bad_request" }, 405);
  const path = new URL(req.url).pathname.replace(/\/+$/, "");
  try { return path.endsWith("/aviso") ? await aviso(req) : path.endsWith("/preparar") ? await preparar(req) : await app(req); }
  catch (e) { if (e instanceof Stop) return say({ error: e.code }, e.status); console.error(e); return say({ error: "server" }, 502); }
});
