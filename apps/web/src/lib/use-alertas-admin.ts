'use client';

import { useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { sonar } from '@/lib/sonido-panel';
import { useModulos } from '@/lib/use-modulos';
import { useRol } from '@/lib/use-rol';

export type AlertasAdmin = {
  pedidosActivos: number;
  stockBajo: number;
  whatsappEsperando: number;
  /** Lo que espera al equipo de comunidad: chats derivados + reseñas por aprobar. */
  comunidad: number;
  /** Pedidos del bot de WhatsApp todavía sin confirmar. */
  pedidosWhatsappPendientes: number;
  /** Último aviso de pedido nuevo: cuántos entraron y cuándo (para el toast). */
  pedidoNuevo: { cantidad: number; en: number } | null;
};

// 30s: un pedido del bot no puede quedar un minuto sin que nadie se entere.
const POLL_MS = 30_000;
const VACIAS: AlertasAdmin = {
  pedidosActivos: 0,
  stockBajo: 0,
  whatsappEsperando: 0,
  comunidad: 0,
  pedidosWhatsappPendientes: 0,
  pedidoNuevo: null,
};

export const CLAVE_SONIDO_PEDIDOS = 'horebs:sonido-pedidos';

/** Preferencia del equipo; sin localStorage (modo privado) suena igual. */
export function sonidoPedidosActivo(): boolean {
  try {
    return localStorage.getItem(CLAVE_SONIDO_PEDIDOS) !== '0';
  } catch {
    return true;
  }
}

const PREFIJO_TITULO = /^\(\d+\) Nuevo pedido — /;

/** "(2) Nuevo pedido — Pedidos | Horebs" mientras haya pendientes nuevos. */
export function marcarTituloPedidos(cantidad: number) {
  const base = document.title.replace(PREFIJO_TITULO, '');
  document.title = cantidad > 0 ? `(${cantidad}) Nuevo pedido — ${base}` : base;
}

async function leerLista<T>(ruta: string): Promise<T[]> {
  const res = await adminFetch(ruta);
  return res.ok ? await res.json() : [];
}

/**
 * Conteos de alerta que ya se calculan en el dashboard (/admin) — acá se
 * exponen aparte para poder mostrarlos también en el sidebar (badges por
 * ítem) y en la campana de notificaciones, visibles desde cualquier página.
 *
 * Los endpoints admiten admin y empleado; a los demás roles no se les consultan. Un módulo
 * apagado en Configuración no se consulta: no tiene badge ni cuenta en la
 * campana.
 */
export function useAlertasAdmin(): AlertasAdmin {
  const { session, rol } = useRol();
  // El API les niega estos avisos al mesero y al domiciliario.
  const conAvisos = rol === 'admin' || rol === 'empleado';
  const { cargando, activo } = useModulos();
  const conPedidos = activo('pedidos');
  const conInventario = activo('inventario');
  const conSeguimiento = activo('seguimiento');
  const [alertas, setAlertas] = useState<AlertasAdmin>(VACIAS);

  useEffect(() => {
    if (!session || cargando || !conAvisos) return;
    let vigente = true;
    let previo: number | null = null;

    async function cargar() {
      const [pedidos, insumos, conversaciones, resenas] = await Promise.all([
        conPedidos
          ? leerLista<{ estado: string; canal: string }>('/admin/pedidos')
          : [],
        conInventario
          ? leerLista<unknown>('/inventario/insumos?stockBajo=true')
          : [],
        conSeguimiento
          ? leerLista<{ estado: string }>('/admin/seguimiento/conversaciones')
          : [],
        leerLista<unknown>('/admin/resenas?estado=para_revisar'),
      ]);

      const pedidosActivos = pedidos.filter(
        (p) => p.estado !== 'entregado' && p.estado !== 'cancelado',
      ).length;
      const whatsappEsperando = conversaciones.filter(
        (c) => c.estado === 'derivado',
      ).length;
      const pedidosWhatsappPendientes = pedidos.filter(
        (p) => p.canal === 'whatsapp' && p.estado === 'pendiente',
      ).length;
      // En la primera carga no se avisa: solo lo que entra con el panel abierto.
      const nuevos =
        previo === null ? 0 : Math.max(0, pedidosWhatsappPendientes - previo);
      previo = pedidosWhatsappPendientes;
      if (!vigente) return;

      if (nuevos > 0) {
        if (sonidoPedidosActivo()) sonar('pedido');
        marcarTituloPedidos(pedidosWhatsappPendientes);
      } else if (pedidosWhatsappPendientes === 0) {
        marcarTituloPedidos(0);
      }
      setAlertas((anterior) => ({
        pedidosActivos,
        stockBajo: insumos.length,
        whatsappEsperando,
        comunidad: whatsappEsperando + resenas.length,
        pedidosWhatsappPendientes,
        pedidoNuevo:
          nuevos > 0
            ? { cantidad: nuevos, en: Date.now() }
            : anterior.pedidoNuevo,
      }));
    }

    cargar();
    const id = setInterval(cargar, POLL_MS);
    return () => {
      vigente = false;
      clearInterval(id);
    };
  }, [session, cargando, conAvisos, conPedidos, conInventario, conSeguimiento]);

  return alertas;
}
