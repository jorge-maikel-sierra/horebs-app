import type { ItemVendido } from './inventario.tipos';

/**
 * La caja de cada tamaño de pizza (decisión del dueño, 15 dic 2026): Personal
 * 24x24, Mediana 30x30 y Grande 40x40. Son insumos de inventario, por nombre.
 */
const CAJA_POR_TAMANO = new Map<string, string>([
  ['Personal', 'Caja de pizza 24x24'],
  ['Mediana', 'Caja de pizza 30x30'],
  ['Grande', 'Caja de pizza 40x40'],
]);

const CATEGORIA_PIZZA = 'pizza';
const COMBO_PERSONAL = 'combo personal';

/** Dónde se arma una venta: la caja solo se gasta si la pizza sale del local. */
export function llevaCaja(modalidad: string | null | undefined): boolean {
  return modalidad === 'domicilio' || modalidad === 'retiro';
}

export interface FilaVarianteEmpaque {
  id: string;
  nombre: string;
  productos: {
    nombre: string;
    categorias: { nombre: string } | null;
  } | null;
}

export const VARIANTE_EMPAQUE_SELECT =
  'id, nombre, productos(nombre, categorias(nombre))';

/** Nombre del insumo-caja de una variante, o null si no es una pizza. */
export function cajaDeVariante(v: FilaVarianteEmpaque): string | null {
  const categoria = v.productos?.categorias?.nombre.trim().toLowerCase();
  if (categoria !== CATEGORIA_PIZZA) return null;
  const esCombo = v.productos?.nombre.trim().toLowerCase() === COMBO_PERSONAL;
  return CAJA_POR_TAMANO.get(esCombo ? 'Personal' : v.nombre) ?? null;
}

/**
 * Una caja por pizza vendida. En el mitad y mitad la caja es una sola, la de
 * la variante cobrada (`variante_id`), no una por mitad.
 */
export function cajasPorVenta(
  items: ItemVendido[],
  variantes: FilaVarianteEmpaque[],
): Map<string, number> {
  const cajaPorVariante = new Map(
    variantes.map((v) => [v.id, cajaDeVariante(v)]),
  );
  const cajas = new Map<string, number>();
  for (const item of items) {
    const caja = cajaPorVariante.get(item.variante_id);
    if (caja) cajas.set(caja, (cajas.get(caja) ?? 0) + item.cantidad);
  }
  return cajas;
}
