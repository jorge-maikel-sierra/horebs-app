import type { Aviso } from '@/lib/use-aviso';

/** La región aria-live existe siempre; así los lectores de pantalla anuncian cada aviso nuevo. */
export default function AvisoFlotante({ aviso }: { aviso: Aviso | null }) {
  return (
    <div role="status" aria-live="polite" className="contents">
      {aviso && (
        <p
          className={`animate-fade-up fixed inset-x-4 bottom-[calc(var(--barra-inferior)+1rem)] z-[60] mx-auto w-fit max-w-md rounded-control px-5 py-3 text-center text-apoyo font-semibold shadow-flota ${
            aviso.error ? 'bg-peligro text-superficie' : 'bg-tinta text-superficie'
          }`}
        >
          {aviso.texto}
        </p>
      )}
    </div>
  );
}
