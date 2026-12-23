'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from '@/lib/cart-context';
import ThemeToggle from './ThemeToggle';
import Icono from './tienda/Icono';
import { BOTON_REDONDO } from './tienda/estilos';

const NAV_LINKS = [
  { href: '/catalogo', label: 'Menú' },
  { href: '/blog', label: 'Blog' },
  { href: '/contacto', label: 'Contacto' },
  { href: '/cuenta', label: 'Cuenta' },
];

const CAPSULA = 'material mx-auto max-w-4xl rounded-hoja';

export default function SiteHeader() {
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [open]);

  if (pathname?.startsWith('/admin')) return null;

  const productos = `${count} ${count === 1 ? 'producto' : 'productos'}`;
  const actual = (href: string) => (pathname?.startsWith(href) ? 'page' : undefined);

  return (
    <header
      data-tienda
      className="sticky top-2 z-20 mt-2 px-2 font-sistema text-tinta sm:top-4 sm:mt-4 sm:px-4"
    >
      <div className={`${CAPSULA} flex items-center gap-1 py-1.5 pr-1.5 pl-3 sm:pr-2 sm:pl-4`}>
        <Link
          href="/"
          aria-current={pathname === '/' ? 'page' : undefined}
          className="presionable mr-auto flex min-h-11 items-center gap-2.5 rounded-control pr-2"
        >
          <Image src="/logo-horebs.png" alt="" width={40} height={40} className="size-9" priority />
          <span className="text-titular">Pizzería Horebs</span>
        </Link>

        <nav aria-label="Principal" className="hidden items-center sm:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={actual(link.href)}
              className="presionable grid min-h-11 place-items-center rounded-full px-3.5 text-apoyo aria-[current=page]:bg-relleno aria-[current=page]:font-semibold"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <ThemeToggle className={`${BOTON_REDONDO} hidden! sm:grid!`} />

        <Link
          href="/carrito"
          aria-label={count > 0 ? `Tu pedido, ${productos}` : 'Tu pedido, vacío'}
          aria-current={actual('/carrito')}
          className={BOTON_REDONDO}
        >
          <Icono nombre="bolsa" />
          {count > 0 && (
            <span
              aria-hidden="true"
              className="absolute top-0 right-0 grid h-[22px] min-w-[22px] place-items-center rounded-full bg-accion px-1.5 text-nota text-sobre-accion tabular-nums"
            >
              {count}
            </span>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'Cerrar navegación' : 'Abrir navegación'}
          aria-expanded={open}
          aria-controls="menu-movil"
          className={`${BOTON_REDONDO} sm:hidden`}
        >
          <Icono nombre={open ? 'cerrar' : 'menu'} />
        </button>
      </div>

      {open && (
        <nav
          id="menu-movil"
          aria-label="Principal"
          className={`${CAPSULA} absolute inset-x-2 top-full mt-2 p-2 sm:hidden`}
        >
          <ul>
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={actual(link.href)}
                  onClick={() => setOpen(false)}
                  className="presionable flex min-h-[50px] items-center rounded-control px-4 text-cuerpo aria-[current=page]:bg-relleno aria-[current=page]:font-semibold"
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li className="mt-1 border-t border-linea pt-1">
              <ThemeToggle
                conTexto
                className="presionable flex min-h-[50px] w-full items-center gap-3 rounded-control px-4 text-cuerpo"
              />
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
