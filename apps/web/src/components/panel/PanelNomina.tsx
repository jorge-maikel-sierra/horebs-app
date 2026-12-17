import CargandoSkeleton from '@/components/CargandoSkeleton';
import { formatPrecio } from '@/lib/formato';
import { IconCheck } from './iconos';
import SeccionPanel from './SeccionPanel';

export type FilaTableroNomina = {
  empleado: { nombre: string };
  semana: { neto_pagar: number; estado: 'en_curso' | 'liquidada' };
};

/** Lo que falta por pagar de la semana y cuántas semanas ya se liquidaron. */
export default function PanelNomina({
  cargando,
  fallo,
  filas,
}: {
  cargando: boolean;
  fallo: boolean;
  filas: FilaTableroNomina[] | null;
}) {
  const enCurso = filas?.filter((f) => f.semana.estado === 'en_curso') ?? [];
  const pendiente = enCurso.reduce((s, f) => s + f.semana.neto_pagar, 0);
  const liquidadas =
    filas?.filter((f) => f.semana.estado === 'liquidada').length ?? 0;

  return (
    <SeccionPanel
      titulo="Nómina de la semana"
      enlace={{ href: '/admin/nomina', texto: 'Ver nómina' }}
    >
      {cargando ? (
        <CargandoSkeleton filas={1} />
      ) : fallo ? (
        <p role="alert" className="text-apoyo text-peligro">
          No se pudo cargar la nómina.
        </p>
      ) : !filas || filas.length === 0 ? (
        <p className="text-apoyo text-tinta-2">
          No hay trabajadores activos registrados.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0 rounded-control bg-relleno p-3">
            <p className="text-nota font-semibold text-tinta-2">
              Por pagar
            </p>
            <p className="mt-1 [overflow-wrap:anywhere] text-titular tabular-nums text-tinta">
              {formatPrecio(pendiente)}
            </p>
            <p className="text-nota text-tinta-2">
              {enCurso.length} en curso
            </p>
          </div>
          <div className="min-w-0 rounded-control bg-relleno p-3">
            <p className="flex items-center gap-1 text-nota font-semibold text-tinta-2">
              <IconCheck /> Liquidadas
            </p>
            <p className="mt-1 text-titular tabular-nums text-tinta">
              {liquidadas}
            </p>
            <p className="text-nota text-tinta-2">
              esta semana
            </p>
          </div>
        </div>
      )}
    </SeccionPanel>
  );
}
