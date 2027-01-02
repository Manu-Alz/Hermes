/* Aviso de errores: si algo se rompe, Hermes se entera sin que nadie tenga que contarlo.
   Se manda qué falló y en qué parte del programa, nunca lo que la persona escribió ni quién es (supabase/08_columnas_varias_personas_errores.sql).
   Va primero en cada página y se vale solo: tiene que andar aunque falle todo lo demás. Por eso repite la dirección, que es la misma de shared/store.js */
window.Faults = (() => {
  const URL0 = 'https://zghanhhazufuiteduavw.supabase.co/rest/v1/rpc/fault', KEY = 'sb_publishable_5g-t3M0WDRpN7GgPoNK7tg_GQ9p_bfg', seen = new Set(), local = /^(localhost|127\.|192\.168\.|\[)/.test(location.hostname) || location.protocol === 'file:';
  /* Lo de siempre que no es un error nuestro: cortes de internet, extensiones y avisos del navegador */
  const BAH = /ResizeObserver|Script error|Failed to fetch|Load failed|NetworkError|network connection|Importing a module|AbortError|aborted|The operation was|play\(\)|QuotaExceeded|extension:\/\/|not allowed by the user agent/i;
  /* Lo que va entre comillas puede ser algo que alguien escribió: se tapa. Queda solo el nombre del dato que faltaba, que es del programa */
  const hide = s => String(s || '').replace(/^Uncaught /, '').replace(/^(.*?)["'«].*(JSON.*)$/s, '$1… $2').replace(/\((reading|setting) '([\w$]{1,40})'\)/g, '($1 $2)').replace(/"[^"]*"|'[^']*'|`[^`]*`|«[^»]*»|“[^”]*”/g, '"…"').replace(/[^\s@]+@[^\s@]+/g, '…').replace(/https?:\/\/\S+/g, '…').replace(/\s+/g, ' ').trim().slice(0, 300);
  /* Del recorrido queda solo archivo y línea */
  const path = s => [...String(s || '').matchAll(/([\w.-]+\.(?:js|html)|\/)(?:[?#][^:\s)]*)?:(\d+):(\d+)/g)].slice(0, 5).map(m => `${m[1]}:${m[2]}:${m[3]}`).join(' ');
  const browser = () => { const u = navigator.userAgent, m = /(Edg|OPR|SamsungBrowser|CriOS|FxiOS|Firefox|Chrome)\/(\d+)/.exec(u) || /(Version)\/([\d.]+).*Safari/.exec(u) || [0, '?', '']; return `${{ Edg: 'Edge', OPR: 'Opera', CriOS: 'Chrome iOS', FxiOS: 'Firefox iOS', Version: 'Safari' }[m[1]] || m[1]} ${m[2]}, ${/iP(hone|ad|od)/.test(u) ? 'iOS' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : 'Linux'}`; };
  let where = () => '', told = () => { };
  const send = (msg, at, kind) => {
    const m = hide(msg), k = m + at; if (!m || BAH.test(msg) || seen.has(k) || seen.size >= 5) return; seen.add(k);
    let v = ''; try { v = new Date(document.lastModified).toISOString().slice(0, 16); } catch { } let w = ''; try { w = where(); } catch { }
    const x = { m, at, v, page: (location.pathname.split('/').slice(-2).join('/') || '/') + (w ? ' ' + w : ''), nav: browser(), lang: document.documentElement.lang, w: innerWidth, kind };
    if (kind === 'error') told(); if (local && !Faults.test) return;
    try { fetch(URL0, { method: 'POST', keepalive: true, headers: { apikey: KEY, 'content-type': 'application/json' }, body: JSON.stringify({ x }) }).catch(() => { }); } catch { }
  };
  addEventListener('error', e => { if (!e.message || e.filename && !e.filename.startsWith(location.origin)) return; send(e.message, path(e.error?.stack) || path(`${e.filename}:${e.lineno}:${e.colno}`), 'error'); });
  addEventListener('unhandledrejection', e => { const r = e.reason; if (!r || /extension:\/\//.test(r.stack || '')) return; const s = r.message || (typeof r === 'string' ? r : r.code); if (s) send((r.code ? r.code + ' ' : '') + s, path(r.stack), 'promesa'); });
  return { test: false, hide, context: f => { where = f; }, onTell: f => { told = f; } };
})();
