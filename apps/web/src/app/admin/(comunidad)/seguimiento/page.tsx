'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { useRol } from '@/lib/use-rol';
import DialogoTiempos from './DialogoTiempos';
import DivisorLista, { useAnchoLista } from './DivisorLista';
import HiloConversacion from './HiloConversacion';
import { useAhora, useConversaciones } from './hooks';
import { IconAjustes, IconBandeja } from './iconos';
import ListaConversaciones from './ListaConversaciones';
import { resumir, tiempoRelativo } from './utilidades';

export default function SeguimientoPage() {
  const { session } = useRol();
  const usuarioId = session?.user.id ?? null;
  const ahora = useAhora();
  const { conversaciones, cargando, error, actualizadoEn, refrescar, cambiarEstado } =
    useConversaciones();
  const [seleccionadoId, setSeleccionadoId] = useState<string | null>(null);
  const [tiemposAbiertos, setTiemposAbiertos] = useState(false);
  const [anchoLista, setAnchoLista] = useAnchoLista();

  const resumen = useMemo(() => resumir(conversaciones), [conversaciones]);
  const seleccionada =
    conversaciones.find((c) => c.id === seleccionadoId) ?? null;
  const hayHiloAbierto = seleccionada !== null;

  return (
    <div
      className="flex min-h-0 w-full min-w-0 flex-1 flex-col"
    >
      <header
        className={`flex-wrap items-center gap-x-4 gap-y-2 pb-3 ${
          hayHiloAbierto ? 'hidden md:flex' : 'flex'
        }`}
      >
        <h1 className="sr-only">Seguimiento del bot</h1>
        <div className="flex w-full items-center justify-between gap-3 md:w-auto md:ml-auto">
          <p
            className="flex items-center gap-2 text-nota text-tinta-2"
            aria-live="off"
            title={
              'Si un cliente deja el pedido a medias, el bot le manda un ' +
              'recordatorio y, si sigue sin responder, una oferta.'
            }
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                error
                  ? 'bg-peligro'
                  : 'bg-exito'
              }`}
            />
            {error
              ? 'Sin conexión'
              : actualizadoEn
                ? `En vivo · ${tiempoRelativo(new Date(actualizadoEn).toISOString(), ahora)}`
                : 'Conectando…'}
          </p>
          <button
            type="button"
            onClick={() => setTiemposAbiertos(true)}
            aria-label="Configurar tiempos"
            title="Configurar tiempos"
            className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-control bg-relleno px-3 text-apoyo font-semibold"
          >
            <IconAjustes className="h-4 w-4" />
            <span className="hidden xl:inline">Configurar tiempos</span>
          </button>
        </div>
      </header>

      <section
        aria-label="Conversaciones"
        style={{ '--ancho-lista': `${anchoLista}px` } as CSSProperties}
        className="flex min-h-0 flex-1 overflow-hidden rounded-tarjeta bg-superficie"
      >
        <div
          className={`min-h-0 w-full flex-col border-linea md:flex md:w-[min(var(--ancho-lista),calc(100%-22.5rem))] md:shrink-0 ${
            hayHiloAbierto ? 'hidden' : 'flex'
          }`}
        >
          {error && conversaciones.length === 0 && !cargando ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <p role="alert" className="text-apoyo text-peligro">
                {error}
              </p>
              <button
                type="button"
                onClick={() => void refrescar()}
                className="min-h-11 rounded-control px-4 text-apoyo font-semibold bg-relleno"
              >
                Reintentar
              </button>
            </div>
          ) : (
            <ListaConversaciones
              conversaciones={conversaciones}
              cargando={cargando}
              seleccionadoId={seleccionadoId}
              ahora={ahora}
              onSeleccionar={setSeleccionadoId}
            />
          )}
        </div>

        <DivisorLista ancho={anchoLista} onCambiar={setAnchoLista} />

        <div
          className={`min-w-0 flex-1 flex-col md:flex ${
            hayHiloAbierto ? 'flex' : 'hidden'
          }`}
        >
          {seleccionada ? (
            <HiloConversacion
              key={seleccionada.id}
              conversacion={seleccionada}
              usuarioId={usuarioId}
              ahora={ahora}
              onVolver={() => setSeleccionadoId(null)}
              onCambiarEstado={cambiarEstado}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-fondo p-10 text-center">
              <IconBandeja className="h-12 w-12 text-tinta-2" />
              <p className="text-titulo-hoja text-tinta">
                {resumen.porAtender > 0
                  ? `${resumen.porAtender} ${resumen.porAtender === 1 ? 'cliente espera' : 'clientes esperan'} al equipo`
                  : 'Nadie espera al equipo'}
              </p>
              <p className="max-w-sm text-apoyo text-tinta-2">
                Elige una conversación para leerla. Hasta ahora el bot envió{' '}
                {resumen.recordatorios}{' '}
                {resumen.recordatorios === 1 ? 'recordatorio' : 'recordatorios'} y{' '}
                {resumen.ofertas} {resumen.ofertas === 1 ? 'oferta' : 'ofertas'}.
              </p>
            </div>
          )}
        </div>
      </section>

      {tiemposAbiertos && (
        <DialogoTiempos onCerrar={() => setTiemposAbiertos(false)} />
      )}
    </div>
  );
}
