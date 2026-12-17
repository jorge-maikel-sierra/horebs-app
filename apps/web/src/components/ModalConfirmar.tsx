'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from '@/components/formulario/estilos';

/** Borrar o cancelar: el mismo tamaño, con el color de peligro. */
const BOTON_ROJO = BOTON_PRINCIPAL.replace(
  'bg-accion text-sobre-accion active:bg-accion-presionada',
  'bg-peligro text-superficie',
);

export default function ModalConfirmar({
  titulo,
  descripcion,
  textoConfirmar,
  textoCancelar = 'Cancelar',
  peligro = false,
  cargando = false,
  onConfirmar,
  onCancelar,
}: {
  titulo: string;
  descripcion: ReactNode;
  textoConfirmar: string;
  textoCancelar?: string;
  peligro?: boolean;
  cargando?: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}) {
  const idTitulo = useId();
  const idDescripcion = useId();
  const dialogoRef = useRef<HTMLDivElement>(null);
  const cancelarRef = useRef<HTMLButtonElement>(null);
  const cancelarActual = useRef(onCancelar);
  const cargandoActual = useRef(cargando);

  useEffect(() => {
    cancelarActual.current = onCancelar;
    cargandoActual.current = cargando;
  });

  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    // En acciones destructivas el foco inicial va a la opción segura.
    cancelarRef.current?.focus();
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (!cargandoActual.current) cancelarActual.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const enfocables =
        dialogoRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled])',
        ) ?? [];
      if (enfocables.length === 0) return;
      const primero = enfocables[0];
      const ultimo = enfocables[enfocables.length - 1];
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflowPrevio;
      previo?.focus();
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-velo p-4">
      <div
        className="absolute inset-0"
        onClick={() => {
          if (!cargando) onCancelar();
        }}
      />
      <div
        ref={dialogoRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        aria-describedby={idDescripcion}
        className="animate-fade-up relative w-full max-w-sm rounded-hoja bg-superficie-alta p-6 font-sistema text-tinta shadow-hoja"
      >
        <h2
          id={idTitulo}
          className="text-titulo-hoja"
        >
          {titulo}
        </h2>
        <div
          id={idDescripcion}
          className="mt-2 text-apoyo text-tinta-2"
        >
          {descripcion}
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row">
          <button
            ref={cancelarRef}
            type="button"
            onClick={onCancelar}
            disabled={cargando}
            className={`${BOTON_SECUNDARIO} flex-1`}
          >
            {textoCancelar}
          </button>
          <button
            type="button"
            onClick={onConfirmar}
            disabled={cargando}
            className={`${peligro ? BOTON_ROJO : BOTON_PRINCIPAL} flex-1`}
          >
            {cargando ? 'Procesando…' : textoConfirmar}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
