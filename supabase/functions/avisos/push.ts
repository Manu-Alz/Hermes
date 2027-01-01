// Web Push sin librerías: cifrado del contenido (RFC 8291, aes128gcm) y firma de quién lo manda (RFC 8292, VAPID)
const te = new TextEncoder(), b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const un = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), cat = (...l: Uint8Array[]) => { const r = new Uint8Array(l.reduce((n, a) => n + a.length, 0)); let i = 0; for (const a of l) { r.set(a, i); i += a.length; } return r; };
const ECDH = { name: "ECDH", namedCurve: "P-256" }, ECDSA = { name: "ECDSA", namedCurve: "P-256" };
const hkdf = async (salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, n: number) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8));

export async function makeKeys() {
  const k = await crypto.subtle.generateKey(ECDSA, true, ["sign", "verify"]) as CryptoKeyPair;
  return { pub: b64(await crypto.subtle.exportKey("raw", k.publicKey)), priv: (await crypto.subtle.exportKey("jwk", k.privateKey)).d! };
}
export async function seal(p256dh: string, auth: string, text: string) {
  const ua = un(p256dh), me = await crypto.subtle.generateKey(ECDH, true, ["deriveBits"]) as CryptoKeyPair, mine = new Uint8Array(await crypto.subtle.exportKey("raw", me.publicKey)), salt = crypto.getRandomValues(new Uint8Array(16));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", ua, ECDH, false, []) }, me.privateKey, 256));
  const ikm = await hkdf(un(auth), shared, cat(te.encode("WebPush: info\0"), ua, mine), 32), cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16), iv = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]), cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, mine.length]), mine, body);   // registro de 4096
}
export async function sign(endpoint: string, v: { pub: string; priv: string }) {
  const p = un(v.pub), key = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: b64(p.slice(1, 33)), y: b64(p.slice(33, 65)), d: v.priv }, ECDSA, false, ["sign"]);
  const t = b64(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" }))) + "." + b64(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: "https://manu-alz.github.io/Hermes/" })));
  return `vapid t=${t}.${b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, te.encode(t)))}, k=${v.pub}`;
}
export async function send(s: { endpoint: string; p256dh: string; auth: string }, m: unknown, v: { pub: string; priv: string }) {
  const r = await fetch(s.endpoint, { method: "POST", redirect: "error", signal: AbortSignal.timeout(10000), headers: { authorization: await sign(s.endpoint, v), "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: "86400", urgency: "high" }, body: await seal(s.p256dh, s.auth, JSON.stringify(m)) });
  await r.body?.cancel(); return r.status;
}
