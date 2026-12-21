/** Las entregas como las ve un domiciliario. Puro: sin React ni red. */

export type Reparto = {
  id: string;
  cliente: string;
  telefono: string | null;
  direccion: string;
  estado: string;
  siguiente: 'en_camino' | 'entregado' | null;
  metodo_pago: string;
  cobro: 'efectivo' | 'pagado' | 'pendiente';
  /** Efectivo que recibe el domiciliario (en un pago mixto, solo esa parte). */
  a_cobrar?: number;
  total: number;
  notas: string | null;
  created_at: string;
  programado_para: string | null;
  items: { producto_nombre: string; variante_nombre: string; cantidad: number }[];
};

export function terminado(r: Pick<Reparto, 'estado'>): boolean {
  return r.estado === 'entregado' || r.estado === 'cancelado';
}

const ESTADOS: Record<string, { texto: string; tono: string }> = {
  pendiente: { texto: 'Por confirmar', tono: 'bg-relleno text-tinta-2' },
  confirmado: { texto: 'En cola de cocina', tono: 'bg-aviso-suave text-aviso' },
  en_preparacion: { texto: 'En el horno', tono: 'bg-acento-suave text-acento-tinta' },
  en_camino: { texto: 'Listo para entregar', tono: 'bg-exito-suave text-exito' },
  entregado: { texto: 'Entregado', tono: 'bg-relleno text-tinta-2' },
  cancelado: { texto: 'Cancelado: no lo lleves', tono: 'bg-peligro-suave text-peligro' },
};

export function estadoReparto(estado: string): { texto: string; tono: string } {
  return ESTADOS[estado] ?? { texto: estado, tono: 'bg-relleno text-tinta-2' };
}

export function efectivoRecibido(repartos: Reparto[]): number {
  return repartos
    .filter((r) => r.estado === 'entregado' && r.cobro === 'efectivo')
    .reduce((suma, r) => suma + (r.a_cobrar ?? r.total), 0);
}

export function enlaceMapa(direccion: string): string {
  const lugar = `${direccion}, Riohacha, La Guajira`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lugar)}`;
}

const LARGO_CELULAR = 10;

export function enlaceWhatsApp(telefono: string): string {
  const digitos = telefono.replace(/\D/g, '');
  return `https://wa.me/${digitos.length === LARGO_CELULAR ? `57${digitos}` : digitos}`;
}
