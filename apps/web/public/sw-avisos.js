// Avisos del panel: muestra las notificaciones push (llegan con el panel cerrado)
// y abre el chat al tocarlas. No intercepta peticiones ni cachea nada.
// Un service worker nuevo toma el control de una vez, sin esperar a que se cierren las pestañas.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (evento) => evento.waitUntil(self.clients.claim()));

const esPanel = (ventana) => new URL(ventana.url).pathname.startsWith('/admin');
const ventanas = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });

// Solo la página sabe si el navegador ya le deja sonar (tras recargar no puede
// hasta el primer toque). Si no contesta, suena la notificación.
function suenaLaPagina(ventana) {
  return new Promise((resolver) => {
    const canal = new MessageChannel();
    const espera = setTimeout(() => resolver(false), 700);
    canal.port1.onmessage = (evento) => {
      clearTimeout(espera);
      resolver(evento.data === true);
    };
    ventana.postMessage('suena-la-pagina', [canal.port2]);
  });
}

async function laPaginaSeEncarga() {
  const aLaVista = (await ventanas()).filter((v) => esPanel(v) && v.visibilityState === 'visible');
  return (await Promise.all(aLaVista.map(suenaLaPagina))).includes(true);
}

self.addEventListener('push', (evento) => {
  const aviso = evento.data?.json();
  if (!aviso) return;
  evento.waitUntil(
    (async () => {
      // Si la página ya suena, la notificación va callada. Hay que mostrarla
      // igual: iOS da de baja a quien recibe push sin avisar.
      const callada = await laPaginaSeEncarga();
      await self.registration.showNotification(aviso.titulo, {
        body: aviso.cuerpo,
        tag: aviso.etiqueta,
        renotify: true,
        silent: callada,
        vibrate: callada ? undefined : [200, 100, 200],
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
