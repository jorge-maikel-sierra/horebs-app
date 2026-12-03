import type { ReactNode } from 'react';
import { ANILLO } from './estilos';

const ENLACE = /(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]*_~])/g;
/** *negrita*, _cursiva_ y ~tachado~, como los escribe WhatsApp. */
const MARCA =
  /(?<![\p{L}\p{N}])([*_~])(?=\S)([^\n]*?\S)\1(?![\p{L}\p{N}])/gu;
const DOMINIO_PROPIO = 'pizzeriahorebs.shop';

function conMarcas(texto: string, clave: string): ReactNode[] {
  const partes: ReactNode[] = [];
  let desde = 0;
  for (const m of texto.matchAll(MARCA)) {
    const [todo, marca, dentro] = m;
    partes.push(texto.slice(desde, m.index));
    const k = `${clave}-${m.index}`;
    const hijos = conMarcas(dentro, k);
    if (marca === '*') partes.push(<strong key={k}>{hijos}</strong>);
    else if (marca === '_') partes.push(<em key={k}>{hijos}</em>);
    else partes.push(<s key={k}>{hijos}</s>);
    desde = m.index + todo.length;
  }
  partes.push(texto.slice(desde));
  return partes;
}

function enlacePropio(texto: string): URL | null {
  for (const [enlace] of texto.matchAll(ENLACE)) {
    try {
      const url = new URL(enlace);
      if (url.hostname.replace(/^www\./, '') === DOMINIO_PROPIO) return url;
    } catch {
      // Un texto que parece enlace pero no lo es: se deja como está.
    }
  }
  return null;
}

/** Vista previa fija de nuestro sitio: no se consulta ninguna página externa. */
function TarjetaEnlace({ url }: { url: URL }) {
  const esCatalogo = url.pathname.startsWith('/catalogo');
  return (
    <a
      href={url.href}
      target="_blank"
      rel="noopener noreferrer"
      className={`mb-1.5 block rounded-xl border-l-4 border-brand-orange bg-black/5 px-3 py-2 dark:bg-white/10 ${ANILLO}`}
    >
      <span className="block text-sm font-semibold">
        {esCatalogo ? 'Catálogo · Pizzería Horebs 🍕' : 'Pizzería Horebs 🍕'}
      </span>
      <span className="block truncate text-xs opacity-80">
        {url.hostname}
        {url.pathname === '/' ? '' : url.pathname}
      </span>
    </a>
  );
}

export function TextoWhatsapp({ texto }: { texto: string }) {
  const propio = enlacePropio(texto);
  // split con grupo de captura: las posiciones impares son los enlaces.
  const trozos = texto.split(ENLACE);
  return (
    <>
      {propio && <TarjetaEnlace url={propio} />}
      <p className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">
        {trozos.map((trozo, i) =>
          i % 2 === 1 ? (
            <a
              key={i}
              href={trozo}
              target="_blank"
              rel="noopener noreferrer"
              className={`break-all underline underline-offset-2 ${ANILLO}`}
            >
              {trozo}
            </a>
          ) : (
            <span key={i}>{conMarcas(trozo, String(i))}</span>
          ),
        )}
      </p>
    </>
  );
}
