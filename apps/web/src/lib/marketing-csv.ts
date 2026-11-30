import type { InformeDto } from '@/components/informes/informes.tipos';
import type { CampanaUnificada, CanalPagado, Totales } from '@/lib/marketing-resumen';
import { etiquetaOrigen } from '@/lib/origen-venta';

type Celda = string | number | null;

/** Los nombres de campaña vienen de afuera: sin el apóstrofo Excel ejecutaría los que empiezan como fórmula. */
function celda(v: Celda): string {
  if (v === null) return '';
  if (typeof v === 'number') return String(Math.round(v * 100) / 100).replace('.', ',');
  const seguro = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[";\n\r]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro;
}

export type DatosReporte = {
  desde: string;
  hasta: string;
  totales: Totales;
  canales: CanalPagado[];
  campanas: CampanaUnificada[];
  informe: InformeDto;
  metricas: { etiqueta: string; valor: string; formula: string }[];
};

/** Separador ";" y coma decimal: así lo abre Excel en español de Colombia. */
export function reporteCsv(datos: DatosReporte): string {
  const { desde, hasta, totales: t, canales, campanas, informe, metricas } = datos;
  const filas: Celda[][] = [
    ['Reporte de marketing', `${desde} a ${hasta}`],
    [],
    ['Resumen'],
    ['Ventas brutas', t.ventas],
    ['Pedidos', informe.resumen.pedidos],
    ['Ticket promedio', informe.resumen.ticket_promedio],
    ['Inversión total', t.inversion],
    ['Ventas totales / inversión', t.retorno],
    ['Inversión como % de ventas', t.pesoInversion],
    ['Inversión por pedido', t.costoPorPedido],
    ['Clientes nuevos', informe.clientes.nuevos],
    ['Clientes recurrentes', informe.clientes.recurrentes],
    [],
    ['Métrica de negocio', 'Valor', 'Cómo se calcula'],
    ...metricas.map((m) => [m.etiqueta, m.valor, m.formula]),
    [],
    ['Canal', 'Inversión', 'Impresiones o destinatarios', 'Clics', 'Conversaciones o conversiones', 'Pedidos atribuidos', 'Ventas atribuidas'],
    ...canales.map((c) => [c.nombre, c.inversion, c.impresiones, c.clics, c.contactos, c.pedidos, c.ventas]),
    [],
    ['Campaña', 'Canal', 'Inversión', 'Pedidos', 'Ventas', 'Costo por pedido', 'Retorno atribuido', 'Nota'],
    ...campanas.map((c) => [c.nombre, c.canal, c.inversion, c.pedidos, c.ventas, c.costoPorPedido, c.retorno, c.nota]),
    [],
    ['Origen del pedido', 'Pedidos', 'Ventas'],
    ...informe.por_origen.map((o) => [etiquetaOrigen(o.clave), o.pedidos, o.total]),
    [],
    ['Fecha', 'Pedidos', 'Ventas'],
    ...informe.serie_diaria.map((d) => [d.fecha, d.pedidos, d.total]),
  ];
  return filas.map((f) => f.map(celda).join(';')).join('\r\n');
}

export function descargarCsv(nombre: string, contenido: string) {
  // El BOM hace que Excel lea las tildes como UTF-8.
  const url = URL.createObjectURL(new Blob([`﻿${contenido}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(url);
}
