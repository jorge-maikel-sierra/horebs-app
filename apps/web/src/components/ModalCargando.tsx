export default function ModalCargando({ mensaje }: { mensaje: string }) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-velo p-4"
      role="status"
      aria-live="polite"
    >
      <div className="flex w-full max-w-xs flex-col items-center gap-4 rounded-hoja bg-superficie-alta p-8 text-center shadow-hoja">
        <Giro className="size-8 text-accion" />
        <p className="text-titular">{mensaje}</p>
      </div>
    </div>
  );
}

/** Indicador de espera. Quieto con "reducir movimiento": el texto ya lo dice. */
export function Giro({ className = 'size-5' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`block animate-spin rounded-full border-[3px] border-current border-r-transparent motion-reduce:animate-none ${className}`}
    />
  );
}
