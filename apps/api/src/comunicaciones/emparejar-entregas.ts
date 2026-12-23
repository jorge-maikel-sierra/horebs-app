import { MS_POR_SEGUNDO } from '../common/tiempo';

/**
 * Los envíos no guardan el id de Meta (wamid) del mensaje que registran, así que
 * se une cada mensaje saliente con su estado por cercanía en el tiempo: Meta
 * avisa del envío a los pocos segundos de que el mensaje queda en el historial.
 */
const VENTANA_SEGUNDOS = 20;
export const VENTANA_EMPAREJAR_MS = VENTANA_SEGUNDOS * MS_POR_SEGUNDO;

export interface MensajeAEmparejar {
  id: string;
  created_at: string;
}

export interface EntregaAEmparejar {
  id: string;
  ocurrio_en: string;
}

/** Cada mensaje con a lo sumo una entrega y viceversa; primero los pares más cercanos. */
export function emparejarEntregas(
  mensajes: MensajeAEmparejar[],
  entregas: EntregaAEmparejar[],
): Map<string, string> {
  const pares: { mensaje: string; entrega: string; distancia: number }[] = [];
  for (const m of mensajes) {
    const tm = Date.parse(m.created_at);
    for (const e of entregas) {
      const distancia = Math.abs(Date.parse(e.ocurrio_en) - tm);
      if (distancia <= VENTANA_EMPAREJAR_MS) {
        pares.push({ mensaje: m.id, entrega: e.id, distancia });
      }
    }
  }
  pares.sort((a, b) => a.distancia - b.distancia);
  const porMensaje = new Map<string, string>();
  const usadas = new Set<string>();
  for (const p of pares) {
    if (porMensaje.has(p.mensaje) || usadas.has(p.entrega)) continue;
    porMensaje.set(p.mensaje, p.entrega);
    usadas.add(p.entrega);
  }
  return porMensaje;
}
