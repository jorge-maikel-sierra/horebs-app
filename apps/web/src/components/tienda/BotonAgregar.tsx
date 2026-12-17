import { formatPrecio } from '@/lib/formato';

export default function BotonAgregar({
  total,
  agregado = false,
  onClick,
}: {
  total: number | null;
  agregado?: boolean;
  onClick: () => void;
}) {
  const texto = total === null ? 'Elige una opción' : `Agregar · ${formatPrecio(total)}`;
  return (
    <button
      type="button"
      disabled={total === null}
      onClick={onClick}
      className="presionable min-h-[50px] w-full rounded-control bg-accion px-5 py-3 text-titular text-sobre-accion tabular-nums active:bg-accion-presionada disabled:cursor-not-allowed disabled:bg-relleno disabled:text-tinta-2"
    >
      {agregado ? 'Agregado a tu pedido' : texto}
    </button>
  );
}
