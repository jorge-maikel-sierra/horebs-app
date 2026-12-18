'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import AvisoFlotante from '@/components/AvisoFlotante';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import RequireRol from '@/components/RequireRol';
import SeccionModulos from '@/components/configuracion/SeccionModulos';
import Campo from '@/components/formulario/Campo';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';
import { BOTON_PRINCIPAL, PAGINA, TARJETA, claseCampo } from '@/components/formulario/estilos';
import { adminFetch } from '@/lib/admin-fetch';
import { useAviso } from '@/lib/use-aviso';
import { leerErrorApi } from '@/lib/error-api';

type ClaveCorreo = 'correo_avisos_bot';
type Correos = Record<ClaveCorreo, string>;

/** Una tarjeta por correo: cada una guarda solo su propia clave. */
function TarjetaCorreo({
  clave,
  titulo,
  descripcion,
  etiqueta,
  valorInicial,
  cargando,
  onGuardado,
}: {
  clave: ClaveCorreo;
  titulo: string;
  descripcion: string;
  etiqueta: string;
  valorInicial: string;
  cargando: boolean;
  onGuardado: () => void;
}) {
  const idCorreo = useId();
  const [correo, setCorreo] = useState(valorInicial);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      const res = await adminFetch('/admin/configuracion', {
        method: 'PATCH',
        body: JSON.stringify({ [clave]: correo }),
      });
      if (!res.ok) {
        throw new Error(
          await leerErrorApi(res, 'No se pudo guardar.'),
        );
      }
      onGuardado();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className={TARJETA}>
      <h2 className="text-titular text-tinta">
        {titulo}
      </h2>
      <p className="mt-1 text-apoyo text-tinta-2">
        {descripcion}
      </p>

      {cargando ? (
        <CargandoSkeleton filas={1} />
      ) : (
        <form onSubmit={guardar} className="mt-4 space-y-4">
          <Campo id={idCorreo} etiqueta={etiqueta} error={error ?? undefined}>
            <input
              id={idCorreo}
              required
              type="email"
              inputMode="email"
              autoComplete="off"
              value={correo}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? `${idCorreo}-error` : undefined}
              onChange={(e) => setCorreo(e.target.value)}
              className={claseCampo(Boolean(error))}
            />
          </Campo>

          <button
            type="submit"
            disabled={guardando}
            className={BOTON_PRINCIPAL}
          >
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </form>
      )}
    </section>
  );
}

function ConfiguracionInterna() {
  const { aviso, mostrar } = useAviso();
  const [correos, setCorreos] = useState<Correos | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminFetch('/admin/configuracion')
      .then(async (res) => {
        if (!res.ok) throw new Error('No se pudo cargar la configuración.');
        const data = await res.json();
        setCorreos({ correo_avisos_bot: data.correo_avisos_bot ?? '' });
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Error desconocido.'),
      );
  }, []);

  const cargando = correos === null && !error;

  return (
    <div className={PAGINA}>
      <EncabezadoPagina titulo="Configuración" />
      {error && (
        <p role="alert" className="mt-4 text-apoyo text-peligro">
          {error}
        </p>
      )}

      <div className="mt-5 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start">
        <SeccionModulos onAviso={mostrar} />

        <div className="grid min-w-0 grid-cols-1 gap-6">
          {/* key: el valor inicial llega después de la carga */}
          <TarjetaCorreo
            key={`avisos-bot-${cargando}`}
            clave="correo_avisos_bot"
            titulo="Avisos al equipo"
            descripcion="Aquí llegan los pagos con tarjeta, los comprobantes de transferencia, las reseñas para aprobar y otros avisos. Cuando el bot pasa un chat a una persona, el aviso llega solo por WhatsApp."
            etiqueta="Correo para avisos al equipo"
            valorInicial={correos?.correo_avisos_bot ?? ''}
            cargando={cargando}
            onGuardado={() => mostrar('Configuración guardada')}
          />
        </div>
      </div>

      <AvisoFlotante aviso={aviso} />
    </div>
  );
}

export default function ConfiguracionPage() {
  return (
    <RequireRol roles={['admin']}>
      <ConfiguracionInterna />
    </RequireRol>
  );
}
