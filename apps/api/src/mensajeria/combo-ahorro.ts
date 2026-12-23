import type {
  ItemCarritoResuelto,
  ProductoDto,
} from '../catalog/catalog.service';
import { COSTO_DOMICILIO_DEFAULT } from '../common/costos';
import { BOTONES_LO_MISMO, PREFIJO_COMBO } from './checkout-whatsapp';
import { comboDe } from './precios-bot';
import { pesos } from './resumen-pedido';

/**
 * Quien repite "pizza personal de jamón y queso + Coca-Cola o Jugo Hit de 400
 * ml" paga menos con el Combo Personal, que es lo mismo con el domicilio
 * incluido. El 13 dic 2026 una clienta que había pagado $22.000 el 2 dic
 * recibió $24.000 por las mismas piezas (subieron pizza y bebida) y lo notó,
 * cuando el combo cuesta $21.900 con domicilio.
 */
export interface AhorroConCombo {
  varianteId: string;
  texto: string;
}

const PIEZAS_DEL_COMBO = 2;

const norm = (t: string): string =>
  t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function bebidaDe(items: ItemCarritoResuelto[]): ItemCarritoResuelto | null {
  return (
    items.find(
      (i) =>
        norm(i.productoNombre) === 'bebidas' &&
        /(coca-? ?cola|jugo hit) 400/.test(norm(i.varianteNombre)),
    ) ?? null
  );
}

function esPizzaDelCombo(i: ItemCarritoResuelto): boolean {
  return (
    norm(i.productoNombre) === 'pizza de jamon y queso' &&
    norm(i.varianteNombre) === 'personal'
  );
}

/** El ahorro de pedir el combo en vez de esas piezas sueltas; null si no aplica o no ahorra. */
export function ahorroConCombo(
  items: ItemCarritoResuelto[],
  productos: ProductoDto[],
): AhorroConCombo | null {
  const pizza = items.find(esPizzaDelCombo);
  const bebida = bebidaDe(items);
  const combo = comboDe(productos);
  if (!pizza || !bebida || !combo || items.length !== PIEZAS_DEL_COMBO)
    return null;
  if (pizza.cantidad !== bebida.cantidad) return null;
  const marca = norm(bebida.varianteNombre).includes('jugo') ? 'jugo' : 'coca';
  const variante = combo.variantes.find((v) => norm(v.nombre).includes(marca));
  if (!variante) return null;
  const precioCombo =
    (variante.precio_oferta ?? variante.precio) * pizza.cantidad;
  const sueltos =
    (pizza.precio + bebida.precio) * pizza.cantidad + COSTO_DOMICILIO_DEFAULT;
  if (precioCombo >= sueltos) return null;
  return {
    varianteId: variante.id,
    texto: `💡 Con el *Combo Personal* (lo mismo, con domicilio incluido) te sale ${pesos(precioCombo)} en vez de ${pesos(sueltos)}.`,
  };
}

/** Los botones de "¿lo mismo?", con "Pedir el combo" en medio si el combo ahorra. */
export function botonesLoMismo(
  ahorro: AhorroConCombo | null,
): Array<{ id: string; titulo: string }> {
  if (!ahorro) return BOTONES_LO_MISMO;
  return [
    BOTONES_LO_MISMO[0],
    { id: `${PREFIJO_COMBO}${ahorro.varianteId}`, titulo: 'Pedir el combo' },
    BOTONES_LO_MISMO[1],
  ];
}
