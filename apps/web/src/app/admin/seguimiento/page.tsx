'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { Bricolage_Grotesque } from 'next/font/google';
import { useRol } from '@/lib/use-rol';
import DialogoTiempos from './DialogoTiempos';
import DivisorLista, { useAnchoLista } from './DivisorLista';
import HiloConversacion from './HiloConversacion';
import { useAhora, useConversaciones } from './hooks';
import { usePantallaFija } from './use-pantalla-fija';
import { IconAjustes, IconBandeja } from './iconos';
import ListaConversaciones from './ListaConversaciones';
import { resumir, tiempoRelativo } from './utilidades';

// Solo para el título y las cifras de esta página: les da carácter sin
// cambiar la tipografía del resto del admin.
const display = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const ANILLO =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ink)]';

function Cifra({
  valor,
  etiqueta,
  titulo,
  destacada = false,
}: {
  valor: number;
  etiqueta: string;
  titulo: string;
  destacada?: boolean;
}) {
  return (
    <div
      title={titulo}
      className="flex flex-row-reverse items-baseline justify-end gap-1 whitespace-nowrap"
    >
      <dt className="text-xs text-zinc-600 dark:text-zinc-400">{etiqueta}</dt>
      <dd
        className={`text-sm font-semibold tabular-nums [font-family:var(--font-display)] ${
          destacada && valor > 0
            ? 'text-[var(--accent-ink)]'
            : 'text-zinc-900 dark:text-zinc-50'
        }`}
      >
        {valor}
      </dd>
    </div>
  );
}

export default function SeguimientoPage() {
  const { session } = useRol();
  const usuarioId = session?.user.id ?? null;
  const ahora = useAhora();
  const { conversaciones, cargando, error, actualizadoEn, refrescar, cambiarEstado } =
    useConversaciones();
  const [seleccionadoId, setSeleccionadoId] = useState<string | null>(null);
  const [tiemposAbiertos, setTiemposAbiertos] = useState(false);
  const [anchoLista, setAnchoLista] = useAnchoLista();
  const { ref: refPantalla, alto: altoPantalla } =
    usePantallaFija<HTMLDivElement>();

  const resumen = useMemo(() => resumir(conversaciones), [conversaciones]);
  const seleccionada =
    conversaciones.find((c) => c.id === seleccionadoId) ?? null;
  const hayHiloAbierto = seleccionada !== null;

  return (
    <div
      ref={refPantalla}
      style={altoPantalla ? { height: altoPantalla } : undefined}
      className={`${display.variable} mx-auto flex h-[calc(100dvh-4rem)] max-w-[96rem] flex-col lg:h-dvh lg:px-4 lg:pt-3 lg:pb-4`}
    >
      <header
        className={`items-center gap-x-4 gap-y-1 px-3 py-2 lg:px-0 lg:pt-0 lg:pb-3 ${
          hayHiloAbierto ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* En celular la barra del panel ya muestra el título. */}
        <h1 className="sr-only text-xl leading-none font-semibold tracking-tight whitespace-nowrap text-zinc-900 [font-family:var(--font-display)] lg:not-sr-only dark:text-zinc-50">
          Seguimiento del bot
        </h1>
        <dl className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-3 gap-y-1 lg:flex-none lg:border-l lg:border-zinc-300 lg:pl-4 dark:lg:border-zinc-700">
          <Cifra
            valor={resumen.porAtender}
            etiqueta="esperan"
            titulo="Esperan al equipo"
            destacada
          />
          <Cifra valor={resumen.conBot} etiqueta="con el bot" titulo="Atiende el bot" />
          <Cifra
            valor={resumen.recordatorios}
            etiqueta="recordatorios"
            titulo="Recordatorios enviados"
          />
          <Cifra valor={resumen.ofertas} etiqueta="ofertas" titulo="Ofertas enviadas" />
        </dl>
        <div className="ml-auto flex shrink-0 items-center gap-3">
          <p
            className="hidden items-center gap-2 font-mono text-[11px] text-zinc-600 sm:flex dark:text-zinc-400"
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
                  ? 'bg-red-500'
                  : 'animate-pulse bg-emerald-500 motion-reduce:animate-none'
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
            className={`inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-xl border border-zinc-300 px-2.5 text-sm font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-900 ${ANILLO}`}
          >
            <IconAjustes className="h-4 w-4" />
            <span className="hidden xl:inline">Configurar tiempos</span>
          </button>
        </div>
      </header>

      <section
        aria-label="Conversaciones"
        style={{ '--ancho-lista': `${anchoLista}px` } as CSSProperties}
        className="flex min-h-0 flex-1 overflow-hidden border-t border-zinc-200 bg-white lg:rounded-2xl lg:border lg:shadow-sm dark:border-zinc-800 dark:bg-zinc-950"
      >
        <div
          className={`min-h-0 w-full flex-col border-zinc-200 md:flex md:w-[min(var(--ancho-lista),calc(100%-22.5rem))] md:shrink-0 dark:border-zinc-800 ${
            hayHiloAbierto ? 'hidden' : 'flex'
          }`}
        >
          {error && conversaciones.length === 0 && !cargando ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <p role="alert" className="text-sm text-red-700 dark:text-red-400">
                {error}
              </p>
              <button
                type="button"
                onClick={() => void refrescar()}
                className={`min-h-11 rounded-xl border border-zinc-300 px-4 text-sm font-semibold dark:border-zinc-700 ${ANILLO}`}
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
            <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-zinc-50 p-10 text-center dark:bg-zinc-950/60">
              <IconBandeja className="h-12 w-12 text-zinc-400" />
              <p className="text-xl font-semibold text-zinc-900 [font-family:var(--font-display)] dark:text-zinc-50">
                {resumen.porAtender > 0
                  ? `${resumen.porAtender} ${resumen.porAtender === 1 ? 'cliente espera' : 'clientes esperan'} al equipo`
                  : 'Nadie espera al equipo'}
              </p>
              <p className="max-w-sm text-sm text-zinc-600 dark:text-zinc-400">
                Elige una conversación de la lista para leer el hilo completo.
                Las que esperan al equipo aparecen primero.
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
