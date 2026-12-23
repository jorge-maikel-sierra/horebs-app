'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NEGOCIO, whatsappUrl } from '@/lib/negocio';
import WhatsappCta from '@/components/WhatsappCta';
import IconoMarca from '@/components/tienda/IconoMarca';
import { BOTON_REDONDO } from '@/components/tienda/estilos';

const ENLACES = [
  { href: '/catalogo', label: 'Menú' },
  { href: '/blog', label: 'Blog' },
  { href: '/contacto', label: 'Contacto' },
  { href: '/cuenta', label: 'Cuenta' },
  { href: '/politica-privacidad', label: 'Política de privacidad' },
  { href: '/terminos', label: 'Términos y condiciones' },
];

const RED = `${BOTON_REDONDO} bg-relleno`;
const ENLACE_PIE = 'inline-flex min-h-11 items-center text-tinta-2 hover:text-tinta hover:underline';

function Externo({ href, etiqueta, children }: { href: string; etiqueta: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={etiqueta} className={RED}>
      {children}
    </a>
  );
}

export default function SiteFooter() {
  const pathname = usePathname();

  if (pathname?.startsWith('/admin')) return null;

  const pedirPorWhatsapp = whatsappUrl('¡Hola! Quiero hacer un pedido.');

  return (
    <footer
      data-tienda
      className="mt-8 border-t border-linea pt-8 pb-10 font-sistema text-apoyo text-tinta"
    >
      <div className="mx-auto grid max-w-4xl gap-8 px-4 sm:px-6 sm:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="text-titular">{NEGOCIO.nombre}</p>
          <address className="mt-2 text-tinta-2 not-italic">
            {NEGOCIO.direccion}
            <br />
            {NEGOCIO.horario}
          </address>
          <WhatsappCta href={pedirPorWhatsapp} className={ENLACE_PIE}>
            WhatsApp {NEGOCIO.whatsapp}
          </WhatsappCta>
          <div className="mt-2 flex gap-2">
            <Externo href={NEGOCIO.facebook} etiqueta="Facebook">
              <IconoMarca marca="facebook" />
            </Externo>
            <Externo href={NEGOCIO.instagram} etiqueta="Instagram">
              <IconoMarca marca="instagram" />
            </Externo>
            <WhatsappCta href={pedirPorWhatsapp} ariaLabel="WhatsApp" className={RED}>
              <IconoMarca marca="whatsapp" />
            </WhatsappCta>
          </div>
        </div>

        <nav aria-label="Pie de página">
          <ul className="grid grid-cols-2 gap-x-4">
            {ENLACES.map((enlace) => (
              <li key={enlace.href}>
                <Link href={enlace.href} className={ENLACE_PIE}>
                  {enlace.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <p className="mx-auto mt-6 max-w-4xl px-4 text-nota text-tinta-2 sm:px-6">
        © {new Date().getFullYear()} {NEGOCIO.nombre}. Sitio desarrollado por{' '}
        <a
          href="https://jorge-sierra.dev/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-3"
        >
          Jorge Maikel Sierra
        </a>
        .
      </p>
    </footer>
  );
}
