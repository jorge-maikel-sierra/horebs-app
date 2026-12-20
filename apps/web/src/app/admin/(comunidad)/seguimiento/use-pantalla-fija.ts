'use client';

import { useEffect, useRef, useState } from 'react';

// Pasa en celular por el teclado y por la barra del navegador que aparece y
// desaparece: por eso se mide el viewport visible y no se usa un 100dvh fijo.
function altoVisible(): number {
  return window.visualViewport?.height ?? window.innerHeight;
}

const ALTO_MIN_TECLADO = 120;

/** La barra de pestañas tapa el final, salvo que el teclado ya la esconda. */
function altoBarra(): number {
  if (window.innerHeight - altoVisible() > ALTO_MIN_TECLADO) return 0;
  return document.querySelector<HTMLElement>('[data-barra-inferior]')?.offsetHeight ?? 0;
}

/**
 * Deja la pantalla quieta como una app: la página no hace scroll (solo la
 * lista y el hilo por dentro) y el contenedor mide exactamente lo que queda
 * visible debajo de lo que tenga encima (barra del panel, avisos).
 */
export function usePantallaFija<T extends HTMLElement>(): {
  ref: React.RefObject<T | null>;
  alto: number | null;
} {
  const ref = useRef<T>(null);
  const [alto, setAlto] = useState<number | null>(null);

  useEffect(() => {
    // html y body: Safari de iPhone solo frena el arrastre si ambos lo tienen.
    const fijados = [document.documentElement, document.body];
    const previos = fijados.map((el) => el.style.cssText);
    for (const el of fijados) {
      el.style.overflow = 'hidden';
      el.style.overscrollBehavior = 'none';
      // Nada puede ensanchar la página más que la pantalla (el chat se veía cortado).
      el.style.maxWidth = '100%';
      el.style.overflowX = 'hidden';
    }

    function medir() {
      // iOS y Android desplazan la página al abrir el teclado aunque no
      // tenga scroll: se vuelve al origen en los dos ejes.
      if (window.scrollY !== 0 || window.scrollX !== 0) window.scrollTo(0, 0);
      const el = ref.current;
      if (!el) return;
      const arriba = el.getBoundingClientRect().top + window.scrollY;
      setAlto(Math.max(0, Math.floor(altoVisible() - arriba - altoBarra())));
    }

    // Safari ignora user-scalable=no: el pellizco se frena con sus eventos.
    const sinZoom = (e: Event) => e.preventDefault();

    // Android Chrome no siempre relee el <meta viewport> al navegar dentro de la
    // app: se fija aquí para que enfocar el campo no amplíe la pantalla.
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const metaPrevio = meta?.content ?? null;
    meta?.setAttribute(
      'content',
      'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, interactive-widget=resizes-content',
    );

    medir();
    window.addEventListener('scroll', medir, { passive: true });
    window.visualViewport?.addEventListener('scroll', medir);
    const observador = new ResizeObserver(medir);
    // Lo de arriba (un aviso que se cierra) cambia el alto del cuerpo.
    observador.observe(document.body);
    window.visualViewport?.addEventListener('resize', medir);
    window.addEventListener('resize', medir);
    document.addEventListener('gesturestart', sinZoom);
    return () => {
      fijados.forEach((el, i) => {
        el.style.cssText = previos[i] ?? '';
      });
      observador.disconnect();
      if (meta && metaPrevio !== null) meta.setAttribute('content', metaPrevio);
      window.removeEventListener('scroll', medir);
      window.visualViewport?.removeEventListener('scroll', medir);
      window.visualViewport?.removeEventListener('resize', medir);
      window.removeEventListener('resize', medir);
      document.removeEventListener('gesturestart', sinZoom);
    };
  }, []);

  return { ref, alto };
}
