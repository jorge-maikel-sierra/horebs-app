'use client';

import { useEffect } from 'react';

const VERSION_CARGADA = process.env.NEXT_PUBLIC_BUILD_ID ?? '';
const MINUTOS_OCULTA = 5;
const MS_POR_MINUTO = 60_000;
// Pantallas donde recargar de golpe haría perder un pedido a medio armar.
const RUTAS_SIN_RECARGA = ['/admin/pos', '/admin/mesas/pedido'];

async function hayVersionNueva(): Promise<boolean> {
  try {
    const res = await fetch('/api/version', { cache: 'no-store' });
    if (!res.ok) return false;
    const { version } = (await res.json()) as { version: string };
    return version !== '' && version !== VERSION_CARGADA;
  } catch {
    return false;
  }
}

/**
 * En el celular el navegador congela la pestaña (o la PWA instalada) y al
 * volver muestra la vista de hace horas con el código de un despliegue
 * anterior. Acá se detecta y se recarga una sola vez; el servidor ya manda
 * el HTML sin caché, así que la recarga trae lo nuevo.
 */
export default function ActualizarVersion() {
  useEffect(() => {
    if (!VERSION_CARGADA) return;
    let ocultaDesde = 0;

    const alMostrar = (evento: PageTransitionEvent) => {
      // Restaurada desde la caché de ida y vuelta (bfcache): es la vista vieja.
      if (evento.persisted) window.location.reload();
    };
    const alCambiarVisibilidad = async () => {
      if (document.visibilityState === 'hidden') {
        ocultaDesde = Date.now();
        return;
      }
      const estuvoOculta = Date.now() - ocultaDesde > MINUTOS_OCULTA * MS_POR_MINUTO;
      const protegida = RUTAS_SIN_RECARGA.some((r) => window.location.pathname.startsWith(r));
      if (ocultaDesde && estuvoOculta && !protegida && (await hayVersionNueva())) {
        window.location.reload();
      }
    };

    window.addEventListener('pageshow', alMostrar);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    return () => {
      window.removeEventListener('pageshow', alMostrar);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, []);

  return null;
}
