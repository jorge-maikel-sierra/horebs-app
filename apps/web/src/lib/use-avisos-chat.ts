'use client';

import { useEffect } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { avisoDe, memoriaInicial, mensajesNuevos, type AvisoChat, type MemoriaChat, type MensajeReciente } from '@/lib/avisos-chat';
import { notificar } from '@/lib/notificaciones-sistema';
import { pushActivo } from '@/lib/push';
import { sonar } from '@/lib/sonido-panel';
import { sonidoPedidosActivo } from '@/lib/use-alertas-admin';

// 10 consultas por minuto por equipo: deja cupo en el límite de 120/min del API
// para varios dispositivos en la misma red.
const POLL_MS = 6_000;

function anunciar(aviso: AvisoChat) {
  const porPush = aviso.notificacion !== null && pushActivo();
  // En segundo plano el push ya trae su notificación con sonido: no se duplica.
  if (porPush && document.hidden) return;
  const conSonido = sonidoPedidosActivo();
  const sono = conSonido && sonar(aviso.sonido);
  const aLaVista = !document.hidden && document.hasFocus();
  if (aviso.notificacion && !porPush && !aLaVista) {
    // Si el panel ya sonó (o está silenciado), la notificación va callada.
    void notificar(aviso.notificacion, sono || !conSonido);
  }
}

function crearReloj(alTic: () => void): () => void {
  try {
    const reloj = new Worker('/reloj-avisos.js');
    reloj.onmessage = alTic;
    reloj.postMessage(POLL_MS);
    return () => reloj.terminate();
  } catch {
    const id = setInterval(alTic, POLL_MS);
    return () => clearInterval(id);
  }
}

/** Escucha los chats del bot mientras el panel esté abierto, en cualquier página. */
export function useAvisosChat(activo: boolean) {
  useEffect(() => {
    if (!activo) return;
    let memoria: MemoriaChat | null = null;
    let ocupado = false;
    let vigente = true;

    async function revisar() {
      if (ocupado) return;
      ocupado = true;
      try {
        const res = await adminFetch('/admin/seguimiento/mensajes');
        if (!res.ok || !vigente) return;
        const mensajes: MensajeReciente[] = await res.json();
        if (!memoria) {
          memoria = memoriaInicial(mensajes);
          return;
        }
        const aviso = avisoDe(mensajesNuevos(memoria, mensajes));
        if (aviso) anunciar(aviso);
      } catch {
        // Sin red: la próxima ronda recupera lo que faltó.
      } finally {
        ocupado = false;
      }
    }

    void revisar();
    const detener = crearReloj(() => void revisar());
    return () => {
      vigente = false;
      detener();
    };
  }, [activo]);
}
