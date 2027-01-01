/* Lo único que queda despierto con Hermes cerrado: muestra el aviso que llega y, al tocarlo, abre Hermes en el lugar justo.
   No guarda páginas ni datos: la app siempre se baja de nuevo, así nadie queda con una versión vieja. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
const open0 = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(c => c.url.startsWith(self.registration.scope));
self.addEventListener('push', e => e.waitUntil((async () => {
  let m = {}; try { m = e.data.json(); } catch { }
  /* Si se está mirando Hermes, el aviso ya salió adentro. Safari exige mostrarlo siempre */
  const safari = /^((?!chrome|android|crios|fxios).)*safari/i.test(self.navigator.userAgent); if (!safari && (await open0()).some(c => c.focused && c.visibilityState === 'visible')) return;
  await self.registration.showNotification(m.title || 'Hermes', { body: m.body || '', tag: m.tag, lang: m.lang, icon: 'icons/icono-192.png', badge: 'icons/marca-96.png', data: { go: m.go } });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil((async () => {
  const to = e.notification.data?.go, l = await open0(), c = l.find(x => x.visibilityState === 'visible') || l[0];
  if (c) { try { await c.focus(); } catch { } if (to) c.postMessage({ go: to }); } else await self.clients.openWindow(self.registration.scope + (to ? '#ir=' + to : ''));
})()); });
