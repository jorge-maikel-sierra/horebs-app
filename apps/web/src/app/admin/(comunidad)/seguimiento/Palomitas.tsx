import type { EntregaMensaje } from './tipos';

const TEXTO = {
  enviado: 'Enviado',
  entregado: 'Entregado',
  leido: 'Leído',
  fallido: 'No se pudo entregar',
} as const;

/** ✓ enviado, ✓✓ entregado, ✓✓ firmes leído; un aviso rojo si WhatsApp no lo entregó. */
export default function Palomitas({ entrega }: { entrega: EntregaMensaje }) {
  const titulo =
    entrega.estado === 'fallido' && entrega.fallo_detalle
      ? `${TEXTO.fallido}: ${entrega.fallo_detalle}`
      : TEXTO[entrega.estado];
  if (entrega.estado === 'fallido') {
    return (
      <span title={titulo} role="img" aria-label={titulo} className="font-semibold text-peligro">
        !
      </span>
    );
  }
  const dobles = entrega.estado !== 'enviado';
  return (
    <svg
      viewBox="0 0 20 12"
      className={`h-3 w-4 ${entrega.estado === 'leido' ? '' : 'opacity-60'}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label={titulo}
    >
      <title>{titulo}</title>
      <path d="M2 6.5 5.5 10 12 2" />
      {dobles && <path d="M8 9.5 9 10 16 2" />}
    </svg>
  );
}
