/** Pedidos que la cocina todavía tiene que sacar: del que llega al que está en el horno. */
export const ESTADOS_COCINA = [
  'pendiente',
  'confirmado',
  'en_preparacion',
] as const;

export const LIMITE_PEDIDOS_COCINA = 100;

const PREFIJO_ADICIONAL = 'Adicional: ';

export const COCINA_SELECT =
  'id, modalidad, estado, notas, created_at, programado_para, clientes(nombre, apellido), items_pedido(cantidad, nombre_personalizado, variantes_producto!items_pedido_variante_id_fkey(nombre, productos(nombre, ingredientes)))';

export interface FilaPedidoCocina {
  id: string;
  modalidad: string;
  estado: string;
  notas: string | null;
  created_at: string;
  programado_para: string | null;
  clientes: { nombre: string; apellido: string | null } | null;
  items_pedido:
    | {
        cantidad: number;
        nombre_personalizado: string | null;
        variantes_producto: {
          nombre: string;
          productos: { nombre: string; ingredientes: string[] | null } | null;
        } | null;
      }[]
    | null;
}

export interface ItemCocinaDto {
  cantidad: number;
  producto: string;
  variante: string;
  ingredientes: string[];
  /** Línea "Adicional: piña": se muestra como extra de la pizza, no como plato. */
  es_adicional: boolean;
}

export interface PedidoCocinaDto {
  id: string;
  /** Los primeros 8 caracteres del uuid: el número que ve el cliente. */
  numero: string;
  estado: string;
  modalidad: string;
  cliente: string;
  notas: string | null;
  created_at: string;
  /** Reserva: hora de entrega (ISO). null = lo antes posible. */
  programado_para: string | null;
  items: ItemCocinaDto[];
}

type FilaItemCocina = NonNullable<FilaPedidoCocina['items_pedido']>[number];

const LARGO_NUMERO = 8;

function nombreProducto(i: FilaItemCocina): string {
  return (
    i.variantes_producto?.productos?.nombre ?? i.nombre_personalizado ?? ''
  );
}

function itemDeFila(i: FilaItemCocina): ItemCocinaDto {
  const producto = nombreProducto(i);
  const esAdicional = producto.startsWith(PREFIJO_ADICIONAL);
  return {
    cantidad: i.cantidad,
    producto: esAdicional ? producto.slice(PREFIJO_ADICIONAL.length) : producto,
    variante: i.variantes_producto?.nombre ?? '',
    ingredientes: i.variantes_producto?.productos?.ingredientes ?? [],
    es_adicional: esAdicional,
  };
}

function nombreCliente(c: FilaPedidoCocina['clientes']): string {
  if (!c) return '';
  return [c.nombre, c.apellido].filter(Boolean).join(' ');
}

export function mapPedidoCocina(p: FilaPedidoCocina): PedidoCocinaDto {
  return {
    id: p.id,
    numero: p.id.slice(0, LARGO_NUMERO),
    estado: p.estado,
    modalidad: p.modalidad,
    cliente: nombreCliente(p.clientes),
    notas: p.notas,
    created_at: p.created_at,
    programado_para: p.programado_para,
    items: (p.items_pedido ?? []).map(itemDeFila),
  };
}
