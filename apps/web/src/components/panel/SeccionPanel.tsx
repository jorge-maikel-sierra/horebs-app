import Link from 'next/link';
import type { ReactNode } from 'react';
import Icono from '@/components/tienda/Icono';

export default function SeccionPanel({
  titulo,
  subtitulo,
  enlace,
  children,
  className = '',
}: {
  titulo: string;
  subtitulo?: string;
  enlace?: { href: string; texto: string };
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`min-w-0 rounded-tarjeta p-4 sm:p-5 bg-superficie ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h2 className="text-titular text-tinta">
            {titulo}
          </h2>
          {subtitulo && (
            <p className="mt-0.5 text-nota text-tinta-2">
              {subtitulo}
            </p>
          )}
        </div>
        {enlace && (
          <Link
            href={enlace.href}
            className="-my-3 inline-flex min-h-11 items-center gap-1 text-apoyo font-semibold text-acento-tinta hover:underline"
          >
            {enlace.texto}
            <Icono nombre="flecha" tamano={18} />
          </Link>
        )}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}
