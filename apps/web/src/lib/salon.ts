/** Pedidos de las mesas como los ve un mesero. Puro: sin React ni red. */

export type PedidoSalon = {
  id: string;
  mesa: string;
  cliente: string;
  estado: string;
  por_cobrar: boolean;
  puede_cancelar: boolean;
  notas: string | null;
  total: number;
  created_at: string;
  items: {
    producto_nombre: string;
    variante_nombre: string;
    cantidad: number;
    precio_unitario: number;
  }[];
};

export type MesaSalon = { id: string; nombre: string; capacidad: number };

/** La mesa sigue ocupada hasta que la cocina termina y la caja cobra. */
export function estaAbierto(p: Pick<PedidoSalon, 'estado' | 'por_cobrar'>): boolean {
  return p.por_cobrar || p.estado !== 'entregado';
}

/** La cocina marca "entregado" al terminar un pedido de mesa: para el mesero es "listo". */
export function estadoSalon(p: Pick<PedidoSalon, 'estado' | 'por_cobrar'>): {
  texto: string;
  tono: string;
} {
  if (p.estado === 'en_preparacion') {
    return { texto: 'En el horno', tono: 'bg-acento-suave text-acento-tinta' };
  }
  if (p.estado !== 'entregado') {
    return { texto: 'En cola de cocina', tono: 'bg-aviso-suave text-aviso' };
  }
  return p.por_cobrar
    ? { texto: 'Listo, por cobrar', tono: 'bg-exito-suave text-exito' }
    : { texto: 'Cobrado', tono: 'bg-relleno text-tinta-2' };
}

/** La primera línea repite la mesa para la cocina; en la tarjeta sobra. */
export function notasSinMesa(p: Pick<PedidoSalon, 'notas' | 'mesa'>): string {
  return (p.notas ?? '')
    .split('\n')
    .filter((l) => l !== `MESA ${p.mesa}`)
    .join('\n')
    .trim();
}

export function rutaTomarPedido(mesa: string): string {
  return `/admin/mesas/pedido?mesa=${encodeURIComponent(mesa)}`;
}
