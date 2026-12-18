import Cifras from '@/components/panel/Cifras';
import { TARJETA } from '@/components/formulario/estilos';
import { formatPrecio } from '@/lib/formato';
import type { ResultadoTotal } from '@/lib/finanzas.tipos';

function Fila({ texto, valor, resta = false }: { texto: string; valor: number; resta?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-apoyo text-tinta-2">{texto}</dt>
      <dd className="text-apoyo tabular-nums text-tinta">
        {resta ? '− ' : ''}
        {formatPrecio(valor)}
      </dd>
    </div>
  );
}

/** Cascada de la utilidad: de lo vendido a lo que de verdad queda. */
export default function ResultadoTotalWidget({ r }: { r: ResultadoTotal }) {
  const gana = r.utilidad_neta >= 0;
  const sinCosto = r.ventas_sin_costo > 0;
  return (
    <div className="space-y-4">
      <Cifras
        etiqueta="Resultado del período"
        items={[
          {
            etiqueta: 'Ventas de productos',
            valor: formatPrecio(r.ventas_productos),
            nota: `Informes suma ${formatPrecio(r.domicilios)} de domicilios: ${formatPrecio(r.ventas_totales)}`,
          },
          { etiqueta: 'Utilidad bruta', valor: formatPrecio(r.utilidad_bruta), nota: 'después de insumos' },
          {
            etiqueta: gana ? 'Rentabilidad total' : 'Pérdida',
            valor: <span className={gana ? 'text-tinta' : 'text-peligro'}>{formatPrecio(r.utilidad_neta)}</span>,
            nota: r.margen_neto_pct === null ? undefined : `${r.margen_neto_pct}% de las ventas`,
          },
        ]}
      />
      <section className={TARJETA}>
        <h2 className="text-titular text-tinta">Cómo se llega a ese número</h2>
        <dl className="mt-2 divide-y divide-linea">
          <Fila texto="Ventas de productos" valor={r.ventas_productos} />
          <Fila texto="Inventario: costo de los insumos vendidos" valor={r.costo_productos} resta />
          <Fila texto="Nómina (días trabajados)" valor={r.nomina} resta />
          <Fila texto="Publicidad (Meta)" valor={r.publicidad} resta />
          {r.gastos_fijos.items.map((g) => (
            <Fila key={g.id} texto={g.nombre} valor={g.monto_periodo} resta />
          ))}
          <div className="flex items-baseline justify-between gap-4 pt-3">
            <dt className="text-titular text-tinta">{gana ? 'Queda' : 'Se pierde'}</dt>
            <dd className={`text-titular tabular-nums ${gana ? 'text-tinta' : 'text-peligro'}`}>
              {formatPrecio(r.utilidad_neta)}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-nota text-tinta-2">
          {r.gastos_fijos.modo === 'mes_completo'
            ? 'Los gastos fijos cuentan el mes completo, aunque no haya terminado.'
            : 'Como el período no empieza el día 1, los gastos fijos se reparten por sus días.'}{' '}
          El domicilio no cuenta como utilidad. No incluye el gasto de Google Ads.
          {sinCosto && ` ${formatPrecio(r.ventas_sin_costo)} de ventas (líneas personalizadas) no tienen costo de insumos y no restan.`}
        </p>
      </section>
    </div>
  );
}
