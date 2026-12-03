// Solo sirve para mostrar las notificaciones del panel (Android lo exige) y
// abrir el chat al tocarlas. No intercepta peticiones ni cachea nada.
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const url = evento.notification.data?.url ?? '/admin/seguimiento';
  evento.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const panel = ventanas.find((v) => new URL(v.url).pathname.startsWith('/admin'));
      if (panel) return panel.focus();
      return self.clients.openWindow(url);
    })(),
  );
});
