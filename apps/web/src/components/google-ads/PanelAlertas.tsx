import { LISTA } from '@/components/formulario/estilos';
import type { Alerta } from '@/components/google-ads/google-ads.tipos';

const ESTILO: Record<Alerta['severidad'], { chip: string; texto: string }> = {
  critica: {
    chip: 'bg-peligro text-superficie',
    texto: 'Crítica',
  },
  alta: {
    chip: 'bg-peligro-suave text-peligro',
    texto: 'Alta',
  },
  media: {
    chip: 'bg-aviso-suave text-aviso',
    texto: 'Media',
  },
  baja: {
    chip: 'bg-relleno text-tinta',
    texto: 'Baja',
  },
};

/** Qué pasó, el dato y qué hacer. Ordenadas de crítica a baja por el API. */
export default function PanelAlertas({ alertas }: { alertas: Alerta[] }) {
  if (alertas.length === 0) {
    return (
      <p className="rounded-tarjeta bg-superficie p-5 text-apoyo text-tinta-2">
        Sin alertas: nada pide acción con los datos de este período.
      </p>
    );
  }
  return (
    <ul className={LISTA} aria-label="Alertas">
      {alertas.map((a, i) => {
        const e = ESTILO[a.severidad];
        return (
          <li key={`${a.codigo}-${i}`} className="px-5 py-4">
            <div className="flex items-start gap-2">
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-nota font-semibold ${e.chip}`}>
                {e.texto}
              </span>
              <p className="font-semibold text-tinta">{a.titulo}</p>
            </div>
            <p className="mt-1 text-apoyo [overflow-wrap:anywhere] text-tinta-2">{a.detalle}</p>
            <p className="mt-1 text-apoyo font-medium text-tinta">
              {a.accion}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
