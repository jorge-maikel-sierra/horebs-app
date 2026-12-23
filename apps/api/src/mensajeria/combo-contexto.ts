import type { ProductoDto } from '../catalog/catalog.service';
import { normalizarConsulta } from './intenciones-whatsapp';
import { comboDe } from './precios-bot';

/**
 * Lo que el cliente contesta justo después de ver el combo. El 2 dic 2026 un
 * "Con Coca cola" terminó con una persona y un "y si le coloca pepperoni" no
 * recibió respuesta del bot.
 */
export type TrasElCombo =
  { tipo: 'bebida'; varianteId: string } | { tipo: 'cambios' };

const SOLO_BEBIDA = /^(con )?(la )?(coca|coca cola|cocacola|jugo|jugo hit)$/;
const CORTESIA = / (por favor|porfa|porfavor)$/;
const PIDE_CAMBIO =
  /\b(coloca\w*|ponle|ponen|agrega\w*|adicional\w*|cambia\w*|pep+eroni|maiz)\b/;

/** true si ese mensaje del bot fue el del combo. */
export function mostroElCombo(ultimoBot: string | undefined): boolean {
  // También la pregunta "¿Coca-Cola o Jugo Hit?" del combo (14 dic 2026: la
  // respuesta "Coca cola" pasó a una persona y el cliente se fue).
  return (
    (ultimoBot?.includes('combo no admite cambios') ?? false) ||
    /coca-cola o (con )?(el )?jugo hit/i.test(ultimoBot ?? '')
  );
}

export function respuestaTrasElCombo(
  texto: string,
  productos: ProductoDto[],
): TrasElCombo | null {
  const t = normalizarConsulta(texto);
  const sinCortesia = t.replace(/[.!]/g, '').replace(CORTESIA, '');
  const bebida = SOLO_BEBIDA.exec(sinCortesia)?.[0];
  if (bebida) {
    const marca = bebida.includes('jugo') ? 'jugo' : 'coca';
    const variante = comboDe(productos)?.variantes.find((v) =>
      v.nombre.toLowerCase().includes(marca),
    );
    return variante ? { tipo: 'bebida', varianteId: variante.id } : null;
  }
  return PIDE_CAMBIO.test(t) ? { tipo: 'cambios' } : null;
}
