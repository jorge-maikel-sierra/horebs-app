import type { ReactNode } from 'react';
import { TarjetaKpi } from '@/components/informes/TarjetasResumen';
import { formatPrecio } from '@/lib/formato';
import type { Directorio } from '@/lib/clientes-directorio';
import { IconChequeo, IconEstrella, IconUsuarioMas } from './iconos';
import { IconClientes } from '@/components/admin-iconos';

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
  if (!resumen) {
    return (
      <div
        className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4"
        aria-hidden="true"
      >
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-16 rounded-2xl sm:h-32" />
        ))}
      </div>
    );
  }

  const conPedidosPct =
    resumen.clientes > 0 ? (resumen.con_pedidos / resumen.clientes) * 100 : 0;

  const detallePuntos =
    valorPunto !== null
      ? `≈ ${formatPrecio(resumen.puntos_total * valorPunto)}`
      : 'Suma total';

  return (
    <>
      <div className="animate-fade-up grid grid-cols-2 gap-2 lg:hidden">
        <MiniKpi
          icono={<IconClientes tamano={16} />}
          label="Clientes"
          valor={NUMERO.format(resumen.clientes)}
          detalle="En toda la base"
          clase="bg-brand-orange/15 text-accent-ink"
        />
        <MiniKpi
          icono={<IconChequeo />}
          label="Con pedidos"
          valor={NUMERO.format(resumen.con_pedidos)}
          detalle={`${PCT.format(conPedidosPct)} % de la base`}
          clase="bg-green-500/15 text-green-700 dark:text-green-400"
        />
        <MiniKpi
          icono={<IconUsuarioMas />}
          label="Nuevos · 30 d"
          valor={NUMERO.format(resumen.nuevos_30d)}
          detalle="Este mes"
          clase="bg-blue-500/15 text-blue-700 dark:text-blue-400"
        />
        <MiniKpi
          icono={<IconEstrella tamano={16} />}
          label="Puntos"
          valor={NUMERO.format(resumen.puntos_total)}
          detalle={`${detallePuntos} en descuentos`}
          clase="bg-brand-yellow/30 text-amber-700 dark:text-brand-yellow"
        />
      </div>
      <div className="animate-fade-up hidden grid-cols-4 gap-4 lg:grid">
      <TarjetaKpi
        icono={<IconClientes tamano={20} />}
        label="Clientes"
        valor={NUMERO.format(resumen.clientes)}
        detalle="En toda la base"
        tono="naranja"
      />
      <TarjetaKpi
        icono={<IconChequeo />}
        label="Con pedidos"
        valor={NUMERO.format(resumen.con_pedidos)}
        detalle={`${PCT.format(conPedidosPct)} % de la base`}
        tono="verde"
      />
      <TarjetaKpi
        icono={<IconUsuarioMas />}
        label="Nuevos · 30 días"
        valor={NUMERO.format(resumen.nuevos_30d)}
        detalle="Se registraron este mes"
        tono="azul"
      />
      <TarjetaKpi
        icono={<IconEstrella tamano={18} />}
        label="Puntos en circulación"
        valor={NUMERO.format(resumen.puntos_total)}
        detalle={
          valorPunto !== null
            ? `≈ ${formatPrecio(resumen.puntos_total * valorPunto)} en descuentos`
            : 'Suma de todos los clientes'
        }
        tono="amarillo"
      />
      </div>
    </>
  );
}

/** Cifra compacta para teléfono: icono, valor y una línea de detalle. */
function MiniKpi({
  icono,
  label,
  valor,
  detalle,
  clase,
}: {
  icono: ReactNode;
  label: string;
  valor: string;
  detalle: string;
  clase: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-2.5">
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${clase}`}
      >
        {icono}
      </span>
      <div className="min-w-0">
        <p className="truncate text-[10px] leading-tight font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
          {label}
        </p>
        <p className="text-lg leading-tight font-extrabold tabular-nums text-[color:var(--pos-texto)]">
          {valor}
        </p>
        <p className="truncate text-[11px] leading-tight text-zinc-500 dark:text-zinc-400">
          {detalle}
        </p>
      </div>
    </div>
  );
}
