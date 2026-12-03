'use client';

import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import BarraCatalogo from './BarraCatalogo';
import { ANILLO } from './estilos';
import { IconEnviar, IconPersona } from './iconos';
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
  enviarCatalogo,
  onCambiarEstado,
  confirmacionDevolver,
}: {
  conversacion: Conversacion;
  enviar: (texto: string) => Promise<string | null>;
  enviarCatalogo: () => Promise<string | null>;
  onCambiarEstado: (
    id: string,
    estado: EstadoConversacion,
  ) => Promise<string | null>;
  /** Texto del "¿Devolver al bot?": avisa si una persona respondió hace poco. */
  confirmacionDevolver: string;
}) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [cambiando, setCambiando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);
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
    if (!limpio || enviando) return;
    setEnviando(true);
    setError(null);
    const fallo = await enviar(limpio);
    setEnviando(false);
    if (fallo) {
      setError(fallo);
      return;
    }
    setTexto('');
    requestAnimationFrame(ajustarAlto);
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

  const barraCatalogo = (
    <BarraCatalogo
      enviar={async () => {
        const fallo = await enviarCatalogo();
        // Mandarlo pausa al bot: se refresca la lista para que se vea.
        if (!fallo && !derivado) {
          await onCambiarEstado(conversacion.id, 'derivado');
        }
        return fallo;
      }}
    />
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
      <div className="border-t border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-md text-sm text-zinc-700 dark:text-zinc-300">
            <span className="font-semibold text-zinc-900 dark:text-zinc-50">
              El bot está atendiendo.
            </span>{' '}
            Si tomas la conversación, el bot deja de responder y los mensajes
            los escribes tú.
          </p>
          <button
            type="button"
            disabled={cambiando}
            onClick={() => cambiar('derivado')}
            className={`btn-gradient btn-press inline-flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-60 ${ANILLO} focus-visible:ring-offset-2`}
          >
            <IconPersona className="h-4 w-4" />
            {cambiando ? 'Tomando…' : 'Tomar la conversación'}
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
        <div className="mt-3">{barraCatalogo}</div>
      </div>
    );
  }

  return (
    <div className="border-t border-zinc-200 p-3 dark:border-zinc-800">
      {mostrarRapidas && (
        <PanelRespuestas
          sugeridas={sugeridas}
          rapidas={rapidas}
          onElegir={insertar}
        />
      )}
      <div className="mb-2">{barraCatalogo}</div>
      <form onSubmit={mandar} className="flex items-end gap-2">
        <button
          type="button"
          onClick={() => setPanelAbierto((v) => !v)}
          aria-expanded={mostrarRapidas}
          aria-label="Respuestas rápidas"
          className={`btn-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-zinc-300 text-lg dark:border-zinc-700 ${ANILLO}`}
        >
          ⚡
        </button>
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
            placeholder="Escribe una respuesta o / para las rápidas…"
            className={`max-h-36 min-h-11 w-full resize-none rounded-2xl border border-zinc-300 bg-white px-4 py-2.5 text-[15px] leading-relaxed text-zinc-900 placeholder:text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 ${ANILLO}`}
          />
        </div>
        <button
          type="submit"
          disabled={enviando || !texto.trim()}
          aria-label="Enviar mensaje"
          className={`btn-press flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-orange text-zinc-950 transition-opacity disabled:opacity-40 ${ANILLO} focus-visible:ring-offset-2`}
        >
          <IconEnviar className="h-5 w-5" />
        </button>
      </form>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 max-sm:justify-end dark:text-zinc-400">
        <span className="hidden sm:inline">
          <kbd className="font-mono">Enter</kbd> envía ·{' '}
          <kbd className="font-mono">Shift + Enter</kbd> salto de línea
          {texto.length > AVISO_CARACTERES && (
            <span className="ml-2 font-mono text-[var(--accent-ink)]">
              {texto.length}/{MAX_CARACTERES}
            </span>
          )}
        </span>
        <button
          type="button"
          disabled={cambiando}
          onClick={() => {
            if (window.confirm(confirmacionDevolver)) {
              void cambiar('bot');
            }
          }}
          className={`min-h-10 rounded-lg px-2 font-semibold underline decoration-dotted underline-offset-4 hover:text-zinc-900 disabled:opacity-60 dark:hover:text-zinc-100 ${ANILLO}`}
        >
          {cambiando ? 'Devolviendo…' : 'Devolver al bot'}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
