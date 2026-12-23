import Link from 'next/link';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';
import { BOTON_PRINCIPAL } from '@/components/formulario/estilos';

const HORA_BOGOTA = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  hour12: false,
  timeZone: 'America/Bogota',
});
const FECHA_LARGA = new Intl.DateTimeFormat('es-CO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'America/Bogota',
});

function saludo(ahora: Date) {
  // hour12:false puede devolver "24" a medianoche en algunos motores.
  const hora = Number(HORA_BOGOTA.format(ahora)) % 24;
  if (hora < 12) return 'Buenos días';
  if (hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

/** Saludo y la acción del momento: abrir la caja o, si ya está abierta, vender. */
export default function EncabezadoPanel({
  conCaja,
  turnoAbierto,
}: {
  conCaja: boolean;
  turnoAbierto: boolean | null;
}) {
  const ahora = new Date();
  const fecha = FECHA_LARGA.format(ahora);
  return (
    <EncabezadoPagina
      titulo={saludo(ahora)}
      detalle={fecha.charAt(0).toUpperCase() + fecha.slice(1)}
      accion={
        conCaja && turnoAbierto !== null ? (
          <Link href="/admin/pos" className={BOTON_PRINCIPAL}>
            {turnoAbierto ? 'Nueva venta' : 'Abrir caja'}
          </Link>
        ) : undefined
      }
    />
  );
}
