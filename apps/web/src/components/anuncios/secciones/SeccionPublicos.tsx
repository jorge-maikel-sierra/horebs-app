'use client';

import type { PanelPublicos } from '@/components/anuncios/anuncios.tipos';

const PERSONAS = new Intl.NumberFormat('es-CO');

function fecha(iso: string | null): string {
  if (!iso) return 'Nunca';
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(iso));
}

export default function SeccionPublicos({
  panel,
  enviando,
  aviso,
  onActualizar,
}: {
  panel: PanelPublicos;
  enviando: boolean;
  aviso: string | null;
  onActualizar: () => void;
}) {
  return (
    <div className="mt-5">
      <div className="flex flex-col gap-4 bg-superficie rounded-tarjeta p-5 @2xl:flex-row @2xl:items-center @2xl:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${panel.encendido ? 'bg-exito' : 'bg-linea-control'}`}
            />
            <p className="text-apoyo font-semibold text-tinta">
              {panel.encendido ? 'Envío a Meta encendido' : 'Envío a Meta apagado'}
            </p>
          </div>
          <p className="mt-1 max-w-2xl text-apoyo text-tinta-2">
            Listas de tus clientes, con los datos cifrados, para elegirlas en el Administrador de anuncios.
            {!panel.encendido && ' Se enciende cuando el aviso de privacidad esté publicado.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onActualizar}
          disabled={enviando || !panel.encendido}
          className="presionable inline-flex h-11 shrink-0 items-center justify-center rounded-control bg-marca-mar px-5 text-apoyo font-semibold text-sobre-mar transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {enviando ? 'Enviando…' : 'Actualizar en Meta'}
        </button>
      </div>

      {aviso && (
        <p role="status" className="mt-3 rounded-control bg-fondo px-4 py-3 text-apoyo text-tinta">
          {aviso}
        </p>
      )}

      <ul className="mt-4 grid gap-3 @2xl:grid-cols-2 @2xl:gap-4 @5xl:grid-cols-3">
        {panel.segmentos.map((s, i) => (
          <li
            key={s.clave}
            className="bg-superficie flex flex-col justify-between rounded-tarjeta p-5"
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div>
              <p className="font-semibold text-tinta">{s.nombre}</p>
              <p className="mt-1 text-apoyo leading-snug text-tinta-2">{s.descripcion}</p>
            </div>
            <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
              <p className="text-titulo-grande text-tinta tabular-nums">
                {PERSONAS.format(s.personas)}
                <span className="ml-1.5 text-apoyo font-medium text-tinta-2">
                  {s.personas === 1 ? 'persona' : 'personas'}
                </span>
              </p>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-nota font-semibold ${
                  s.audiencia_id
                    ? 'bg-exito-suave text-exito'
                    : 'bg-relleno text-tinta-2'
                }`}
              >
                {s.audiencia_id ? `En Meta · ${fecha(s.sincronizado_en)}` : 'Aún no está en Meta'}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
