/** Lo puro de las zonas de domicilio: detectar la zona y juntar pedidos cercanos. */

/** Tope sugerido por salida; la caja puede llevar más o menos. */
export const MAX_PEDIDOS_POR_SALIDA = 3;
const MIN_PEDIDOS_SUGERENCIA = 2;
const MS_POR_MINUTO_ZONA = 60_000;

export interface ZonaDomicilio {
  id: string;
  nombre: string;
  barrios: string[];
}

export interface PedidoParaAgrupar {
  id: string;
  zona_id: string | null;
  direccion: string | null;
  created_at: string;
}

export interface GrupoSugerido {
  zona_id: string;
  zona_nombre: string;
  pedido_ids: string[];
  /** Minutos que lleva esperando el pedido más viejo del grupo. */
  espera_min: number;
}

/** "Cra 7 # 17B, Barrio El Cármen" → minúsculas, sin tildes ni signos. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .trim();
}

/** Parte "a, b\nc" en barrios sin repetir ni vacíos. */
export function separarBarrios(crudo: string): string[] {
  const vistos = new Set<string>();
  const barrios: string[] = [];
  for (const parte of crudo.split(/[,\n;]/)) {
    const barrio = parte.trim();
    const clave = normalizarTexto(barrio);
    if (clave && !vistos.has(clave)) {
      vistos.add(clave);
      barrios.push(barrio);
    }
  }
  return barrios;
}

/**
 * Zona cuyo barrio aparece escrito en la dirección. Si caben varios, gana el
 * nombre más largo ("Los Olivos II" antes que "Olivos"). null si ninguno.
 */
export function detectarZona(
  direccion: string | null,
  zonas: ZonaDomicilio[],
): ZonaDomicilio | null {
  if (!direccion) return null;
  const texto = ` ${normalizarTexto(direccion)} `;
  const candidatos = zonas.flatMap((zona) =>
    zona.barrios.map((barrio) => ({ zona, clave: normalizarTexto(barrio) })),
  );
  const coinciden = candidatos.filter(
    (c) => c.clave.length > 0 && texto.includes(` ${c.clave} `),
  );
  const mejor = coinciden.sort((x, y) => y.clave.length - x.clave.length)[0];
  return mejor?.zona ?? null;
}

function pedidosPorZona(
  pedidos: PedidoParaAgrupar[],
  zonas: ZonaDomicilio[],
): Map<string, PedidoParaAgrupar[]> {
  const porZona = new Map<string, PedidoParaAgrupar[]>();
  for (const pedido of pedidos) {
    const zonaId =
      pedido.zona_id ?? detectarZona(pedido.direccion, zonas)?.id ?? null;
    if (zonaId) porZona.set(zonaId, [...(porZona.get(zonaId) ?? []), pedido]);
  }
  return porZona;
}

/**
 * Junta los pedidos sin domiciliario de una misma zona, del más viejo al más
 * nuevo, en salidas de hasta `MAX_PEDIDOS_POR_SALIDA`. Una salida de uno solo
 * no es sugerencia: ese pedido espera a un compañero o sale solo.
 */
export function agruparPorZona(
  pedidos: PedidoParaAgrupar[],
  zonas: ZonaDomicilio[],
  ahora: Date,
): GrupoSugerido[] {
  const grupos: GrupoSugerido[] = [];
  for (const [zonaId, lista] of pedidosPorZona(pedidos, zonas)) {
    const zona = zonas.find((z) => z.id === zonaId);
    const ordenados = [...lista].sort((a, b) =>
      a.created_at.localeCompare(b.created_at),
    );
    for (let i = 0; zona && i < ordenados.length; i += MAX_PEDIDOS_POR_SALIDA) {
      const salida = ordenados.slice(i, i + MAX_PEDIDOS_POR_SALIDA);
      if (salida.length < MIN_PEDIDOS_SUGERENCIA) continue;
      const espera = ahora.getTime() - Date.parse(salida[0].created_at);
      grupos.push({
        zona_id: zona.id,
        zona_nombre: zona.nombre,
        pedido_ids: salida.map((p) => p.id),
        espera_min: Math.max(0, Math.floor(espera / MS_POR_MINUTO_ZONA)),
      });
    }
  }
  return grupos.sort((a, b) => b.espera_min - a.espera_min);
}

/** Entre los activos, el que lleva menos domicilios en la calle (empate: el primero). */
export function elegirDomiciliario<T extends { nombre: string }>(
  activos: T[],
  cargas: Map<string, number>,
): T | null {
  let elegido: T | null = null;
  for (const d of activos) {
    const carga = cargas.get(d.nombre) ?? 0;
    if (!elegido || carga < (cargas.get(elegido.nombre) ?? 0)) elegido = d;
  }
  return elegido;
}
