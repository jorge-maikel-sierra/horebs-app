'use client';

import { useId, useState, type FormEvent } from 'react';
import Campo from '@/components/formulario/Campo';
import { BOTON_SECUNDARIO, TARJETA, claseCampo } from '@/components/formulario/estilos';
import { formatFecha } from '@/lib/formato';
import type {
  ClienteDetalle,
  MovimientoPuntos,
} from '@/lib/clientes-directorio';

const NUMERO = new Intl.NumberFormat('es-CO');
const POR_LOTE = 6;

const TIPO: Record<MovimientoPuntos['tipo'], { texto: string; clase: string }> =
  {
    ganado: {
      texto: 'Ganado',
      clase:
        'bg-exito-suave text-exito',
    },
    canjeado: {
      texto: 'Canjeado',
      clase: 'bg-relleno text-tinta-2',
    },
    vencido: {
      texto: 'Vencido',
      clase: 'bg-peligro-suave text-peligro',
    },
    ajuste: {
      texto: 'Ajuste manual',
      clase:
        'bg-relleno text-tinta',
    },
  };

const FECHA_HORA = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'America/Bogota',
});

export default function PuntosCliente({
  cliente,
  movimientos,
  esAdmin,
  onAjustar,
}: {
  cliente: ClienteDetalle;
  movimientos: MovimientoPuntos[];
  esAdmin: boolean;
  /** Devuelve el mensaje de error, o null si el ajuste se registró. */
  onAjustar: (puntos: number, motivo: string) => Promise<string | null>;
}) {
  const uid = useId();
  const [puntos, setPuntos] = useState('');
  const [motivo, setMotivo] = useState('');
  const [errores, setErrores] = useState<{
    puntos?: string;
    motivo?: string;
    general?: string;
  }>({});
  const [enviando, setEnviando] = useState(false);
  const [visibles, setVisibles] = useState(POR_LOTE);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const n = Number(puntos);
    const nuevos: typeof errores = {};
    if (!puntos.trim() || !Number.isFinite(n) || Math.round(n) === 0) {
      nuevos.puntos =
        'Escribe una cantidad distinta de cero (usa un número negativo para restar).';
    }
    if (!motivo.trim()) nuevos.motivo = 'Escribe el motivo del ajuste.';
    setErrores(nuevos);
    if (nuevos.puntos || nuevos.motivo) return;

    setEnviando(true);
    const error = await onAjustar(Math.round(n), motivo.trim());
    setEnviando(false);
    if (error) {
      setErrores({ general: error });
      return;
    }
    setPuntos('');
    setMotivo('');
  }

  return (
    <section className={TARJETA} aria-labelledby={`${uid}-titulo`}>
      <h2 id={`${uid}-titulo`} className="text-titular">
        Puntos de fidelidad
      </h2>
      <p className="mt-1 text-titulo-grande tabular-nums">{NUMERO.format(cliente.puntos_actuales)}</p>
      <p className="text-nota text-tinta-2">
        {cliente.puntos_ultima_actividad
          ? `Última actividad: ${formatFecha(cliente.puntos_ultima_actividad)}`
          : 'Sin actividad todavía'}
      </p>

      {esAdmin && (
        <details className="mt-2">
          <summary className="flex min-h-11 cursor-pointer items-center text-apoyo font-semibold text-acento-tinta">
            Ajustar puntos
          </summary>
        <form
          onSubmit={enviar}
          noValidate
          className="space-y-3 pt-1 pb-2"
        >
          <Campo
            id={`${uid}-puntos`}
            etiqueta="Puntos (+ suma, − resta)"
            error={errores.puntos}
          >
            <input
              id={`${uid}-puntos`}
              type="number"
              inputMode="numeric"
              value={puntos}
              placeholder="Ej. 50 o -30"
              aria-invalid={Boolean(errores.puntos)}
              aria-describedby={
                errores.puntos ? `${uid}-puntos-error` : undefined
              }
              onChange={(e) => setPuntos(e.target.value)}
              className={claseCampo(Boolean(errores.puntos))}
            />
          </Campo>
          <Campo id={`${uid}-motivo`} etiqueta="Motivo" error={errores.motivo}>
            <input
              id={`${uid}-motivo`}
              value={motivo}
              placeholder="Ej. Compensación por pedido tardío"
              autoComplete="off"
              aria-invalid={Boolean(errores.motivo)}
              aria-describedby={
                errores.motivo ? `${uid}-motivo-error` : undefined
              }
              onChange={(e) => setMotivo(e.target.value)}
              className={claseCampo(Boolean(errores.motivo))}
            />
          </Campo>
          {errores.general && (
            <p
              role="alert"
              className="text-apoyo font-medium text-peligro"
            >
              {errores.general}
            </p>
          )}
          <button
            type="submit"
            disabled={enviando}
            className={`${BOTON_SECUNDARIO} w-full`}
          >
            {enviando ? 'Guardando…' : 'Aplicar ajuste'}
          </button>
        </form>
        </details>
      )}

      <h3 className="mt-5 text-apoyo font-semibold">
        Historial de puntos
      </h3>
      {movimientos.length === 0 ? (
        <p className="mt-2 text-apoyo text-tinta-2">
          Sin movimientos todavía.
        </p>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-linea">
            {movimientos.slice(0, visibles).map((m) => {
              const tipo = TIPO[m.tipo] ?? {
                texto: m.tipo,
                clase: TIPO.canjeado.clase,
              };
              return (
                <li key={m.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <span
                      className={`rounded-full px-2 py-0.5 text-nota ${tipo.clase}`}
                    >
                      {tipo.texto}
                    </span>
                    {(m.motivo || m.referencia_tipo === 'pedido') && (
                      <p className="mt-1 text-nota [overflow-wrap:anywhere] text-tinta-2">
                        {m.motivo ?? 'Pedido'}
                      </p>
                    )}
                    <p className="text-nota text-tinta-2">
                      {FECHA_HORA.format(new Date(m.created_at))}
                    </p>
                  </div>
                  <p
                    className={`shrink-0 text-titular tabular-nums ${
                      m.puntos >= 0
                        ? 'text-exito'
                        : 'text-peligro'
                    }`}
                  >
                    {m.puntos >= 0 ? '+' : '−'}
                    {NUMERO.format(Math.abs(m.puntos))}
                  </p>
                </li>
              );
            })}
          </ul>
          {movimientos.length > visibles && (
            <button
              type="button"
              onClick={() => setVisibles((v) => v + POR_LOTE)}
              className="presionable mt-2 h-11 w-full rounded-control text-apoyo font-semibold text-acento-tinta hover:bg-acento-suave"
            >
              Ver más ({movimientos.length - visibles})
            </button>
          )}
        </>
      )}
    </section>
  );
}
