'use client';

/* eslint-disable @next/next/no-img-element -- URL firmada y temporal: next/image no aplica. */
import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import ModalBase from '@/components/ModalBase';
import { ANILLO } from './estilos';
import type { Mensaje, TipoMedia } from './tipos';

type Medio = { url: string; mime: string };

/** Pide la URL firmada una sola vez: el refresco del hilo no la cambia. */
function useMedio(mensajeId: string) {
  const [medio, setMedio] = useState<Medio | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const res = await adminFetch(
        `/admin/seguimiento/mensajes/${mensajeId}/medio`,
      );
      if (!res.ok) {
        setError(await leerErrorApi(res, 'No se pudo cargar el archivo.'));
        return;
      }
      setMedio(await res.json());
    } catch {
      setError('No se pudo cargar el archivo.');
    }
  }, [mensajeId]);

  useEffect(() => {
    const id = setTimeout(cargar, 0);
    return () => clearTimeout(id);
  }, [cargar]);

  return { medio, error, cargar };
}

function Imagen({
  url,
  sticker,
  propio,
}: {
  url: string;
  sticker: boolean;
  propio: boolean;
}) {
  const [ampliada, setAmpliada] = useState(false);
  const quien = propio ? 'del equipo' : 'del cliente';
  const alt = sticker ? `Sticker ${quien}` : `Imagen enviada por el ${propio ? 'equipo' : 'cliente'}`;
  if (sticker) return <img src={url} alt={alt} className="h-32 w-32" />;
  return (
    <>
      <button
        type="button"
        onClick={() => setAmpliada(true)}
        aria-label="Ampliar imagen"
        className={`block cursor-zoom-in rounded-xl ${ANILLO}`}
      >
        <img
          src={url}
          alt={alt}
          className="max-h-80 w-auto max-w-full rounded-xl object-contain"
        />
      </button>
      {ampliada && (
        <ModalBase titulo="Imagen" ancho="lg" onCerrar={() => setAmpliada(false)}>
          <img src={url} alt={alt} className="mx-auto max-w-full rounded-xl" />
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-block text-sm font-semibold underline"
          >
            Abrir en otra pestaña
          </a>
        </ModalBase>
      )}
    </>
  );
}

function Contenido({
  tipo,
  medio,
  propio,
}: {
  tipo: TipoMedia;
  medio: Medio;
  propio: boolean;
}) {
  if (tipo === 'imagen' || tipo === 'sticker') {
    return <Imagen url={medio.url} sticker={tipo === 'sticker'} propio={propio} />;
  }
  if (tipo === 'audio') {
    return (
      <audio
        controls
        preload="metadata"
        src={medio.url}
        aria-label="Nota de voz del cliente"
        className="w-64 max-w-full"
      />
    );
  }
  if (tipo === 'video') {
    return (
      <video
        controls
        preload="metadata"
        src={medio.url}
        className="max-h-80 max-w-full rounded-xl"
      />
    );
  }
  return (
    <a
      href={medio.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-11 items-center gap-2 rounded-xl bg-black/5 px-3 text-sm font-semibold underline dark:bg-white/10 ${ANILLO}`}
    >
      📄 Abrir documento{medio.mime === 'application/pdf' ? ' (PDF)' : ''}
    </a>
  );
}

function MedioDisponible({
  id,
  tipo,
  propio,
}: {
  id: string;
  tipo: TipoMedia;
  propio: boolean;
}) {
  const { medio, error, cargar } = useMedio(id);
  if (error) {
    return (
      <p role="alert" className="text-sm">
        {error}{' '}
        <button type="button" onClick={cargar} className="font-semibold underline">
          Reintentar
        </button>
      </p>
    );
  }
  if (!medio) {
    return <div aria-label="Cargando archivo" className="skeleton h-24 w-56 rounded-xl" />;
  }
  return <Contenido tipo={tipo} medio={medio} propio={propio} />;
}

export default function MedioMensaje({ mensaje }: { mensaje: Mensaje }) {
  if (!mensaje.media_tipo) return null;
  return (
    <div className="mb-1">
      {mensaje.media_path ? (
        <MedioDisponible
          id={mensaje.id}
          tipo={mensaje.media_tipo}
          propio={mensaje.direccion !== 'entrante'}
        />
      ) : (
        <p className="text-sm italic opacity-80">
          Este archivo ya no está disponible.
        </p>
      )}
    </div>
  );
}
