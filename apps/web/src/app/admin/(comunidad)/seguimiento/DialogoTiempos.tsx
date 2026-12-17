'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import ModalBase from '@/components/ModalBase';
import { BOTON_PRINCIPAL } from '@/components/formulario/estilos';
import { VENTANA_META_MINUTOS } from './tipos';
import { minutosEnPalabras } from './utilidades';

const ATAJOS_RECORDATORIO = [60, 120, 180, 240];
const ATAJOS_OFERTA = [120, 180, 360, 720];
const DEFECTO_RECORDATORIO = 180;
const DEFECTO_OFERTA = 360;

function Campo({
  id,
  etiqueta,
  ayuda,
  valor,
  atajos,
  onCambio,
}: {
  id: string;
  etiqueta: string;
  ayuda: string;
  valor: number;
  atajos: number[];
  onCambio: (v: number) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-nota">
        {etiqueta}
      </label>
      <p id={`${id}-ayuda`} className="text-nota text-tinta-2">
        {ayuda}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <div className="relative">
          <input
            id={id}
            required
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={Number.isFinite(valor) ? valor : ''}
            aria-describedby={`${id}-ayuda`}
            onChange={(e) => onCambio(Number(e.target.value))}
            className="h-11 w-32 rounded-control pr-12 pl-3 text-base text-tinta bg-superficie ring-1 ring-linea-control ring-inset"
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-nota text-tinta-2">
            min
          </span>
        </div>
        <span className="text-apoyo text-tinta-2">
          = {minutosEnPalabras(valor)}
        </span>
      </div>
      <div
        role="group"
        aria-label={`Atajos para ${etiqueta.toLowerCase()}`}
        className="mt-2 flex flex-wrap gap-2"
      >
        {atajos.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={valor === m}
            onClick={() => onCambio(m)}
            className={`presionable min-h-11 rounded-full px-4 text-apoyo font-semibold ${
              valor === m
                ? 'bg-tinta text-superficie'
                : 'bg-relleno'
            }`}
          >
            {minutosEnPalabras(m)}
          </button>
        ))}
      </div>
    </div>
  );
}

function LineaDeTiempo({
  recordatorio,
  oferta,
}: {
  recordatorio: number;
  oferta: number;
}) {
  const total = recordatorio + oferta;
  const pasos = [
    { marca: 'Inicio', texto: 'El cliente deja de responder' },
    {
      marca: `+${minutosEnPalabras(recordatorio)}`,
      texto: 'El bot manda el recordatorio',
    },
    {
      marca: `+${minutosEnPalabras(total)}`,
      texto: `Si sigue sin responder, manda la oferta (${minutosEnPalabras(oferta)} después del recordatorio)`,
    },
  ];
  return (
    <ol
      aria-label="Línea de tiempo del seguimiento"
      className="rounded-control bg-fondo p-4"
    >
      {pasos.map((p, i) => (
        <li key={p.marca + i} className="relative flex gap-3 pb-4 last:pb-0">
          {i < pasos.length - 1 && (
            <span
              aria-hidden="true"
              className="absolute top-4 bottom-0 left-[5px] w-px bg-linea-control"
            />
          )}
          <span
            aria-hidden="true"
            className={`relative mt-1 h-3 w-3 shrink-0 rounded-full ${
              i === 0 ? 'bg-linea-control' : 'bg-tinta'
            }`}
          />
          <p className="text-apoyo text-tinta">
            <span className="mr-2 text-nota font-semibold text-tinta">
              {p.marca}
            </span>
            {p.texto}
          </p>
        </li>
      ))}
    </ol>
  );
}

export default function DialogoTiempos({ onCerrar }: { onCerrar: () => void }) {
  const [recordatorio, setRecordatorio] = useState(DEFECTO_RECORDATORIO);
  const [oferta, setOferta] = useState(DEFECTO_OFERTA);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);

  useEffect(() => {
    adminFetch('/admin/seguimiento/configuracion')
      .then(async (res) => {
        if (!res.ok) throw new Error('No se pudo cargar la configuración.');
        const datos = await res.json();
        setRecordatorio(datos.recordatorio_minutos);
        setOferta(datos.oferta_minutos);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Error desconocido.'),
      )
      .finally(() => setCargando(false));
  }, []);

  const valido =
    Number.isInteger(recordatorio) &&
    recordatorio >= 1 &&
    Number.isInteger(oferta) &&
    oferta >= 1;
  const fueraDeVentana = valido && recordatorio + oferta > VENTANA_META_MINUTOS;

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!valido) return;
    setError(null);
    setGuardado(false);
    setGuardando(true);
    try {
      const res = await adminFetch('/admin/seguimiento/configuracion', {
        method: 'PATCH',
        body: JSON.stringify({
          recordatorio_minutos: recordatorio,
          oferta_minutos: oferta,
        }),
      });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo guardar.'));
      setGuardado(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ModalBase
      titulo="Tiempos de seguimiento"
      subtitulo="Cuándo escribe el bot a quien dejó el pedido a medias."
      cerrarConFondo={false}
      enfocarPrimerCampo={false}
      bloqueado={guardando}
      onCerrar={onCerrar}
      pie={
        <button
          type="submit"
          form="form-tiempos"
          disabled={cargando || guardando || !valido}
          className={`${BOTON_PRINCIPAL} w-full`}
        >
          {guardando ? 'Guardando…' : 'Guardar tiempos'}
        </button>
      }
    >
      <form id="form-tiempos" onSubmit={guardar}>
        {cargando ? (
          <div className="mt-6 space-y-3" aria-hidden="true">
            <div className="esqueleto h-24 w-full" />
            <div className="esqueleto h-24 w-full" />
          </div>
        ) : (
          <div className="mt-5 space-y-5">
            <Campo
              id="tiempo-recordatorio"
              etiqueta="Recordatorio"
              ayuda="Minutos sin respuesta del cliente antes de recordarle su pedido."
              valor={recordatorio}
              atajos={ATAJOS_RECORDATORIO}
              onCambio={setRecordatorio}
            />
            <Campo
              id="tiempo-oferta"
              etiqueta="Oferta"
              ayuda="Minutos después del recordatorio para mandar la oferta."
              valor={oferta}
              atajos={ATAJOS_OFERTA}
              onCambio={setOferta}
            />
            {valido && <LineaDeTiempo recordatorio={recordatorio} oferta={oferta} />}
            {fueraDeVentana && (
              <p
                role="status"
                className="rounded-control bg-aviso-suave px-4 py-3 text-apoyo text-aviso"
              >
                Con estos tiempos la oferta sale pasadas 24 horas. Meta solo
                deja escribirle al cliente dentro de esa ventana, así que la
                oferta podría no llegar.
              </p>
            )}
          </div>
        )}

        <div aria-live="polite" className="mt-4 text-apoyo">
          {error && <span className="text-peligro">{error}</span>}
          {guardado && !error && <span className="font-semibold text-exito">Tiempos guardados.</span>}
        </div>
      </form>
    </ModalBase>
  );
}
