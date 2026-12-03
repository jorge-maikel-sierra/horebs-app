// Avisos del panel: muestra las notificaciones push (llegan con el panel cerrado)
// y abre el chat al tocarlas. No intercepta peticiones ni cachea nada.
const esPanel = (ventana) => new URL(ventana.url).pathname.startsWith('/admin');
const ventanas = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });

self.addEventListener('push', (evento) => {
  const aviso = evento.data?.json();
  if (!aviso) return;
  evento.waitUntil(
    (async () => {
      // Con el panel a la vista ya suena la página: la notificación va callada.
      // Hay que mostrarla igual, iOS da de baja a quien recibe push sin avisar.
      const aLaVista = (await ventanas()).some((v) => esPanel(v) && v.visibilityState === 'visible');
      await self.registration.showNotification(aviso.titulo, {
        body: aviso.cuerpo,
        tag: aviso.etiqueta,
        renotify: true,
        silent: aLaVista,
        vibrate: aLaVista ? undefined : [200, 100, 200],
        icon: '/logo-horebs.png',
        data: { url: aviso.url },
      });
    })(),
  );
});

self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const url = evento.notification.data?.url ?? '/admin/seguimiento';
  evento.waitUntil(
    (async () => {
      const panel = (await ventanas()).find(esPanel);
      if (panel) return panel.focus();
      return self.clients.openWindow(url);
    })(),
  );
});
