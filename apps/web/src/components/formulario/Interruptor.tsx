import { FOCO } from '@/components/formulario/estilos';

/** Interruptor de encendido/apagado (role="switch") con área táctil de 44px. */
export default function Interruptor({
  encendido,
  deshabilitado,
  etiquetadoPor,
  descritoPor,
  etiqueta,
  onCambiar,
}: {
  encendido: boolean;
  deshabilitado?: boolean;
  etiquetadoPor?: string;
  descritoPor?: string;
  etiqueta?: string;
  onCambiar: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={encendido}
      aria-labelledby={etiquetadoPor}
      aria-describedby={descritoPor}
      aria-label={etiqueta}
      disabled={deshabilitado}
      onClick={onCambiar}
      className={`group flex h-11 w-14 shrink-0 items-center justify-center rounded-full disabled:cursor-wait disabled:opacity-60 ${FOCO}`}
    >
      <span
        className={`flex h-7 w-12 items-center rounded-full px-1 transition-colors ${
          encendido ? 'btn-gradient' : 'bg-zinc-300 dark:bg-zinc-700'
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
            encendido ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
}
