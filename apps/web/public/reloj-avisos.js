// Reloj en un worker: con la pestaña en segundo plano el navegador frena los
// temporizadores de la página y los avisos llegarían tarde.
self.onmessage = (evento) => setInterval(() => self.postMessage('tic'), evento.data);
