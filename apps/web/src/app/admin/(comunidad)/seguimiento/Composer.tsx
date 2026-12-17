'use client';

import {
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { ACEPTAR_ADJUNTO, errorDeAdjunto } from './adjuntos';
import BotonCatalogo, { type AvisoCatalogo } from './BotonCatalogo';
import { ANILLO } from './estilos';
import { IconClip, IconEnviar, IconPersona } from './iconos';
import PanelRespuestas from './RespuestasRapidas';
import type { Conversacion, EstadoConversacion } from './tipos';
import {
  consultaDeAtajo,
  filtrarRespuestas,
  useRespuestasRapidas,
} from './use-respuestas-rapidas';

const MAX_CARACTERES = 4000;
const AVISO_CARACTERES = 3500;
const ALTO_MAXIMO_PX = 144;

export default function Composer({
  conversacion,
  enviar,
  enviarArchivo,
  enviarCatalogo,
  onCambiarEstado,
}: {
  conversacion: Conversacion;
  enviar: (texto: string) => Promise<string | null>;
  enviarArchivo: (archivo: File, leyenda: string) => Promise<string | null>;
  enviarCatalogo: () => Promise<string | null>;
  onCambiarEstado: (
    id: string,
    estado: EstadoConversacion,
  ) => Promise<string | null>;
}) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [cambiando, setCambiando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<AvisoCatalogo>(null);
  const [adjunto, setAdjunto] = useState<File | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
  const archivoRef = useRef<HTMLInputElement>(null);
  const derivado = conversacion.estado === 'derivado';

  function ajustarAlto() {
    const el = areaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, ALTO_MAXIMO_PX)}px`;
  }

  async function cambiar(estado: EstadoConversacion) {
    setCambiando(true);
    setError(await onCambiarEstado(conversacion.id, estado));
    setCambiando(false);
  }

  async function mandar(e?: FormEvent) {
    e?.preventDefault();
    const limpio = texto.trim();
    if ((!limpio && !adjunto) || enviando) return;
    setEnviando(true);
    setError(null);
    // Con un archivo adjunto, el texto va como pie del archivo.
    const fallo = adjunto
      ? await enviarArchivo(adjunto, limpio)
      : await enviar(limpio);
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setTexto('');
    setAdjunto(null);
    requestAnimationFrame(ajustarAlto);
  }

  function elegirArchivo(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    const motivo = errorDeAdjunto(archivo);
    setError(motivo);
    if (!motivo) setAdjunto(archivo);
  }

  const rapidas = useRespuestasRapidas();
  const [panelAbierto, setPanelAbierto] = useState(false);
  const consulta = consultaDeAtajo(texto);
  const mostrarRapidas = panelAbierto || consulta !== null;
  const sugeridas = filtrarRespuestas(rapidas.respuestas, consulta ?? '');

  function insertar(respuesta: string) {
    // Se inserta para revisarlo: nunca se envía solo.
    setTexto((actual) =>
      consultaDeAtajo(actual) !== null || !actual.trim()
        ? respuesta
        : `${actual.trimEnd()} ${respuesta}`,
    );
    setPanelAbierto(false);
    requestAnimationFrame(() => {
      ajustarAlto();
      areaRef.current?.focus();
    });
  }

  async function mandarCatalogo() {
    const fallo = await enviarCatalogo();
    // Mandarlo pausa al bot: se refresca la lista para que se vea.
    if (!fallo && !derivado) {
      await onCambiarEstado(conversacion.id, 'derivado');
    }
    return fallo;
  }

  const avisos = (error || aviso) && (
        <p
          role={error || aviso?.error ? 'alert' : 'status'}
          className={`mb-1.5 px-1 text-sm ${
            error || aviso?.error
              ? 'text-red-700 dark:text-red-400'
              : 'text-zinc-600 dark:text-zinc-400'
          }`}
        >
          {error ?? aviso?.texto}
        </p>
  );

  function alTeclear(e: KeyboardEvent<HTMLTextAreaElement>) {
    // En celular Enter es salto de línea; se envía con el botón.
    if (mostrarRapidas && e.key === 'Escape') {
      e.preventDefault();
      setPanelAbierto(false);
      if (consulta !== null) setTexto('');
      return;
    }
    if (window.matchMedia('(pointer: coarse)').matches) return;
    if (consulta !== null && sugeridas[0] && e.key === 'Enter') {
      e.preventDefault();
      insertar(sugeridas[0].texto);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void mandar();
    }
  }

  if (!derivado) {
    return (
      <div className="border-t border-zinc-200 bg-zinc-50 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-3 dark:border-zinc-800 dark:bg-zinc-900/60">
        {avisos}
        <div className="flex items-center gap-2">
          <p
            className="min-w-0 flex-1 truncate text-sm leading-snug text-zinc-700 dark:text-zinc-300"
            title="Si tomas la conversación, el bot deja de responder y los mensajes los escribes tú. Vuelve sola al bot tras 30 minutos sin mensajes."
          >
            <span className="font-semibold text-zinc-900 dark:text-zinc-50">
              El bot está atendiendo.
            </span>{' '}
            <span className="hidden 2xl:inline">
              Si la tomas, el bot deja de responder.
            </span>
          </p>
          <BotonCatalogo enviar={mandarCatalogo} onAviso={setAviso} conTexto />
          <button
            type="button"
            disabled={cambiando}
            onClick={() => cambiar('derivado')}
            className={`btn-gradient btn-press inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold text-white disabled:opacity-60 ${ANILLO} focus-visible:ring-offset-2`}
          >
            <IconPersona className="h-4 w-4" />
            {cambiando ? 'Tomando…' : 'Tomar'}
            <span className="sr-only"> la conversación</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-zinc-200 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-3 dark:border-zinc-800">
      {mostrarRapidas && (
        <PanelRespuestas
          sugeridas={sugeridas}
          rapidas={rapidas}
          onElegir={insertar}
        />
      )}
      {avisos}
      {texto.length > AVISO_CARACTERES && (
        <p className="mb-1.5 px-1 text-right font-mono text-xs text-[var(--accent-ink)]">
          {texto.length}/{MAX_CARACTERES}
        </p>
      )}
      {adjunto && (
        <p className="mb-1.5 flex items-center gap-2 rounded-xl bg-zinc-100 px-3 py-1.5 text-sm text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
          <span aria-hidden="true">
            {adjunto.type === 'application/pdf' ? '📄' : '🖼️'}
          </span>
          <span className="min-w-0 flex-1 truncate">{adjunto.name}</span>
          <button
            type="button"
            onClick={() => setAdjunto(null)}
            aria-label={`Quitar ${adjunto.name}`}
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-zinc-200 dark:hover:bg-zinc-700 ${ANILLO}`}
          >
            ✕
          </button>
        </p>
      )}
      <form onSubmit={mandar} className="flex items-end gap-1.5">
        <input
          ref={archivoRef}
          type="file"
          accept={ACEPTAR_ADJUNTO}
          onChange={elegirArchivo}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
        />
        <button
          type="button"
          onClick={() => archivoRef.current?.click()}
          aria-label="Adjuntar foto o PDF"
          title="Adjuntar foto (JPG, PNG) o PDF"
          className={`btn-press flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zinc-300 dark:border-zinc-700 ${ANILLO}`}
        >
          <IconClip className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setPanelAbierto((v) => !v)}
          aria-expanded={mostrarRapidas}
          aria-label="Respuestas rápidas"
          title="Respuestas rápidas"
          className={`btn-press flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-zinc-300 text-base dark:border-zinc-700 ${ANILLO}`}
        >
          ⚡
        </button>
        <BotonCatalogo enviar={mandarCatalogo} onAviso={setAviso} />
        <div className="min-w-0 flex-1">
          <label htmlFor="respuesta" className="sr-only">
            Respuesta para el cliente
          </label>
          <textarea
            id="respuesta"
            ref={areaRef}
            rows={1}
            value={texto}
            maxLength={MAX_CARACTERES}
            onChange={(e) => {
              setTexto(e.target.value);
              ajustarAlto();
            }}
            onKeyDown={alTeclear}
            placeholder="Escribe un mensaje…"
            title="Enter envía · Shift + Enter salto de línea · / para las respuestas rápidas"
            className={`block max-h-36 min-h-10 w-full resize-none rounded-[1.25rem] border border-zinc-300 bg-white px-4 py-2 text-base leading-snug text-zinc-900 placeholder:text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 ${ANILLO}`}
          />
        </div>
        <button
          type="submit"
          disabled={enviando || (!texto.trim() && !adjunto)}
          aria-label={adjunto ? 'Enviar archivo' : 'Enviar mensaje'}
          className={`btn-press flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-orange text-zinc-950 transition-opacity disabled:opacity-40 ${ANILLO} focus-visible:ring-offset-2`}
        >
          <IconEnviar className="h-5 w-5" />
        </button>
      </form>
    </div>
  );
}
