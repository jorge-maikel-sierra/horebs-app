import type { Estado } from './tipos';

/** Estado con punto + texto: nunca depende solo del color. */
export default function EstadoChip({ estado }: { estado: Estado }) {
  const publicado = estado === 'publicado';
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-nota font-bold ${
        publicado
          ? 'bg-exito-suave text-exito'
          : 'bg-relleno text-tinta-2'
      }`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${
          publicado
            ? 'bg-exito'
            : 'border border-linea-control'
        }`}
      />
      {publicado ? 'Publicado' : 'Borrador'}
    </span>
  );
}
