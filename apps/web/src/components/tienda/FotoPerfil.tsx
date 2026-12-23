import { iniciales } from '@/lib/usuario';

export default function FotoPerfil({
  foto,
  nombre,
  correo,
  className = 'size-11',
}: {
  foto?: string;
  nombre: string;
  correo: string;
  className?: string;
}) {
  return foto ? (
    // eslint-disable-next-line @next/next/no-img-element -- URL externa de Google, no vale la pena optimizarla con next/image.
    <img src={foto} alt="" className={`shrink-0 rounded-full object-cover ${className}`} />
  ) : (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-relleno text-titular ${className}`}
    >
      {iniciales(nombre, correo)}
    </span>
  );
}
