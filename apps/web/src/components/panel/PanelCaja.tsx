import CargandoSkeleton from '@/components/CargandoSkeleton';
import { formatHora } from '@/lib/formato';
import CajaTurno, { type MontosCaja } from './CajaTurno';
import SeccionPanel from './SeccionPanel';

/** Reparto de lo cobrado en el turno abierto, por método de pago. */
export default function PanelCaja({
  cargando,
  fallo,
  abiertoEn,
  montos,
}: {
  cargando: boolean;
  fallo: boolean;
  abiertoEn: string | null;
  montos: MontosCaja;
}) {
  return (
    <SeccionPanel
      titulo="Caja del turno"
      subtitulo={abiertoEn ? `Abierta desde las ${formatHora(abiertoEn)}` : undefined}
      enlace={{ href: '/admin/pos/caja', texto: 'Caja y cierre' }}
    >
      {cargando ? (
        <CargandoSkeleton filas={2} />
      ) : fallo ? (
        <p role="alert" className="text-apoyo text-peligro">
          No se pudo cargar el turno.
        </p>
      ) : !abiertoEn ? (
        <p className="text-apoyo text-tinta-2">
          La caja está cerrada. Al abrirla verás aquí lo cobrado por método de pago.
        </p>
      ) : (
        <CajaTurno montos={montos} />
      )}
    </SeccionPanel>
  );
}
