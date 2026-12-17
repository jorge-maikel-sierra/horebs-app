import Cifras from '@/components/panel/Cifras';
import { formatPrecio } from '@/lib/formato';
import type { Directorio } from '@/lib/clientes-directorio';

const NUMERO = new Intl.NumberFormat('es-CO');
const PCT = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

/** Cifras de toda la base de clientes (no cambian con la búsqueda). */
export default function ResumenClientes({
  resumen,
  valorPunto,
}: {
  resumen: Directorio['resumen'] | null;
  /** Valor en pesos de un punto; solo lo conoce el admin. */
  valorPunto: number | null;
}) {
  if (!resumen) return <div className="esqueleto h-40 rounded-tarjeta lg:h-28" aria-hidden="true" />;

  const conPedidosPct = resumen.clientes > 0 ? (resumen.con_pedidos / resumen.clientes) * 100 : 0;

  return (
    <Cifras
      etiqueta="Resumen de clientes"
      items={[
        { etiqueta: 'Clientes', valor: NUMERO.format(resumen.clientes) },
        {
          etiqueta: 'Han comprado',
          valor: NUMERO.format(resumen.con_pedidos),
          nota: `${PCT.format(conPedidosPct)} % del total`,
        },
        { etiqueta: 'Nuevos en 30 días', valor: NUMERO.format(resumen.nuevos_30d) },
        {
          etiqueta: 'Puntos sin canjear',
          valor: NUMERO.format(resumen.puntos_total),
          nota:
            valorPunto !== null
              ? `${formatPrecio(resumen.puntos_total * valorPunto)} en descuentos`
              : undefined,
        },
      ]}
    />
  );
}
