'use client';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Burbuja from './Burbuja';
import Composer from './Composer';
import { ANILLO } from './estilos';
import { useHilo } from './hooks';
import {
  IconBot,
  IconFlechaAbajo,
  IconVolver,
  InsigniaCanal,
} from './iconos';
import {
  ETIQUETA_CANAL,
  ETIQUETA_ETAPA,
  type Conversacion,
  type EstadoConversacion,
} from './tipos';
import {
  agruparMensajes,
  confirmacionDevolverAlBot,
  nombreCliente,
  tiempoRelativo,
  tituloDia,
} from './utilidades';

const DISTANCIA_AL_FINAL_PX = 80;
// Desde aquí la lista y el chat se ven lado a lado (`md` de Tailwind).
const ANCHO_ESCRITORIO_PX = 768;

type Props = {
  conversacion: Conversacion;
  usuarioId: string | null;
  ahora: number;
  onVolver: () => void;
  onCambiarEstado: (
    id: string,
    estado: EstadoConversacion,
  ) => Promise<string | null>;
};

export default function HiloConversacion({
  conversacion,
  usuarioId,
  ahora,
  onVolver,
  onCambiarEstado,
}: Props) {
  const { mensajes, cargando, error, enviar, enviarArchivo, enviarCatalogo } =
    useHilo(conversacion.id);
  const grupos = useMemo(() => agruparMensajes(mensajes), [mensajes]);
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const hiloRef = useRef<HTMLDivElement>(null);
  // Si el empleado subió a leer mensajes viejos, el refresco automático no
  // debe arrastrarlo de vuelta al final: solo seguimos pegados al final si ya
  // estaba ahí cuando llegó la actualización.
  const cercaDelFinal = useRef(true);
  const cantidadPrevia = useRef(0);
  const [nuevos, setNuevos] = useState(0);

  // En celular la conversación ocupa toda la pantalla: el foco pasa al título
  // para que lectores de pantalla y teclado sepan dónde están.
  useEffect(() => {
    if (window.innerWidth < ANCHO_ESCRITORIO_PX) tituloRef.current?.focus();
  }, []);

  useEffect(() => {
    const el = hiloRef.current;
    if (!el) return;
    const llegaron = mensajes.length - cantidadPrevia.current;
    if (cercaDelFinal.current) {
      el.scrollTo({ top: el.scrollHeight });
      setNuevos(0);
    } else if (cantidadPrevia.current > 0 && llegaron > 0) {
      setNuevos((n) => n + llegaron);
    }
    cantidadPrevia.current = mensajes.length;
  }, [mensajes]);

  function alHacerScroll() {
    const el = hiloRef.current;
    if (!el) return;
    cercaDelFinal.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < DISTANCIA_AL_FINAL_PX;
    if (cercaDelFinal.current) setNuevos(0);
  }

  function irAlFinal() {
    hiloRef.current?.scrollTo({
      top: hiloRef.current.scrollHeight,
      behavior: 'smooth',
    });
  }

  async function enviarYBajar(texto: string) {
    cercaDelFinal.current = true;
    return enviar(texto);
  }

  async function archivoYBajar(archivo: File, leyenda: string) {
    cercaDelFinal.current = true;
    return enviarArchivo(archivo, leyenda);
  }

  async function catalogoYBajar() {
    cercaDelFinal.current = true;
    return enviarCatalogo();
  }

  const derivado = conversacion.estado === 'derivado';
  const [devolviendo, setDevolviendo] = useState(false);
  const [errorEstado, setErrorEstado] = useState<string | null>(null);

  async function devolverAlBot() {
    if (!window.confirm(confirmacionDevolverAlBot(mensajes, ahora))) return;
    setDevolviendo(true);
    setErrorEstado(await onCambiarEstado(conversacion.id, 'bot'));
    setDevolviendo(false);
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-2.5 border-b border-zinc-200 px-2 py-2 sm:px-3 dark:border-zinc-800">
        <button
          type="button"
          onClick={onVolver}
          aria-label="Volver a la lista de conversaciones"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-700 hover:bg-zinc-100 md:hidden dark:text-zinc-300 dark:hover:bg-zinc-800 ${ANILLO}`}
        >
          <IconVolver className="h-5 w-5" />
        </button>
        <InsigniaCanal canal={conversacion.canal} />
        <div className="min-w-0 flex-1">
          <h2
            ref={tituloRef}
            tabIndex={-1}
            className="truncate text-base font-semibold text-zinc-900 focus:outline-none dark:text-zinc-50"
          >
            {nombreCliente(conversacion)}
          </h2>
          <p className="truncate text-xs text-zinc-600 dark:text-zinc-400">
            {ETIQUETA_CANAL[conversacion.canal]} · activo{' '}
            {tiempoRelativo(conversacion.ultima_interaccion, ahora)} ·{' '}
            {derivado
              ? 'vuelve sola al bot tras 30 min sin mensajes'
              : ETIQUETA_ETAPA[conversacion.seguimiento_etapa]}
          </p>
        </div>
        {derivado ? (
          <button
            type="button"
            disabled={devolviendo}
            onClick={devolverAlBot}
            title="No hace falta: la conversación vuelve sola al bot tras 30 minutos sin mensajes"
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-zinc-300 px-3 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800 ${ANILLO}`}
          >
            <IconBot className="h-3.5 w-3.5" />
            {devolviendo ? (
              'Devolviendo…'
            ) : (
              <>
                <span className="sm:hidden">Al bot ya</span>
                <span className="hidden sm:inline">Devolver ya al bot</span>
              </>
            )}
          </button>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-brand-navy/10 px-3 py-1 text-xs font-semibold text-brand-navy dark:bg-sky-950 dark:text-sky-200">
            <IconBot className="h-3.5 w-3.5" />
            <span className="sm:hidden">Bot</span>
            <span className="hidden sm:inline">Atiende el bot</span>
          </span>
        )}
      </header>
      {errorEstado && (
        <p
          role="alert"
          className="border-b border-zinc-200 px-3 py-1.5 text-sm text-red-700 dark:border-zinc-800 dark:text-red-400"
        >
          {errorEstado}
        </p>
      )}

      <div className="relative min-h-0 flex-1">
        <div
          ref={hiloRef}
          onScroll={alHacerScroll}
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          aria-label="Mensajes de la conversación"
          className="h-full overflow-y-auto overscroll-contain bg-zinc-50 px-3 py-2 sm:px-5 dark:bg-zinc-950/60"
        >
          {cargando ? (
            <div className="space-y-3" aria-hidden="true">
              <div className="skeleton h-12 w-2/3 rounded-2xl" />
              <div className="skeleton ml-auto h-16 w-3/5 rounded-2xl" />
              <div className="skeleton h-10 w-1/2 rounded-2xl" />
            </div>
          ) : error ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {error}
            </p>
          ) : grupos.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-600 dark:text-zinc-400">
              Todavía no hay mensajes en esta conversación.
            </p>
          ) : (
            grupos.map((g) => (
              <section key={g.dia} aria-label={tituloDia(g.dia, ahora)}>
                <h3 className="sticky top-0 z-10 my-2 flex justify-center">
                  <span className="rounded-full border border-zinc-200 bg-white/95 px-3 py-0.5 font-mono text-[10px] font-semibold tracking-[0.12em] text-zinc-600 uppercase backdrop-blur dark:border-zinc-700 dark:bg-zinc-900/95 dark:text-zinc-400">
                    {tituloDia(g.dia, ahora)}
                  </span>
                </h3>
                {g.bloques.map(({ mensaje, inicioDeRacha }) => (
                  <Burbuja
                    key={mensaje.id}
                    m={mensaje}
                    usuarioId={usuarioId}
                    inicioDeRacha={inicioDeRacha}
                  />
                ))}
              </section>
            ))
          )}
        </div>
        {nuevos > 0 && (
          <button
            type="button"
            onClick={irAlFinal}
            className={`animate-pop-in absolute bottom-3 left-1/2 inline-flex min-h-10 -translate-x-1/2 items-center gap-2 rounded-full bg-zinc-900 px-4 text-sm font-semibold text-white shadow-lg dark:bg-zinc-100 dark:text-zinc-900 ${ANILLO} focus-visible:ring-offset-2`}
          >
            <IconFlechaAbajo className="h-4 w-4" />
            {nuevos === 1 ? '1 mensaje nuevo' : `${nuevos} mensajes nuevos`}
          </button>
        )}
      </div>

      <Composer
        key={conversacion.id}
        conversacion={conversacion}
        enviar={enviarYBajar}
        enviarArchivo={archivoYBajar}
        enviarCatalogo={catalogoYBajar}
        onCambiarEstado={onCambiarEstado}
      />
    </div>
  );
}
