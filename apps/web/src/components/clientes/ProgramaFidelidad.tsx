'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import Campo from '@/components/formulario/Campo';
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, TARJETA, claseCampo } from '@/components/formulario/estilos';
import { formatPrecio } from '@/lib/formato';
import { adminFetch } from '@/lib/admin-fetch';

export type ConfiguracionPuntos = {
  puntosPor1000Pesos: number;
  valorPuntoPesos: number;
  puntosMinimoCanje: number;
  puntosVencimientoMeses: number;
};

const CAMPOS: {
  clave: keyof ConfiguracionPuntos;
  etiqueta: string;
  ayuda: string;
}[] = [
  {
    clave: 'puntosPor1000Pesos',
    etiqueta: 'Puntos por cada $ 1.000 gastados',
    ayuda: 'Lo que gana el cliente en cada compra.',
  },
  {
    clave: 'valorPuntoPesos',
    etiqueta: 'Valor de cada punto (pesos)',
    ayuda: 'Descuento que da cada punto al canjearlo.',
  },
  {
    clave: 'puntosMinimoCanje',
    etiqueta: 'Mínimo de puntos para canjear',
    ayuda: 'Por debajo de esto no se puede canjear.',
  },
  {
    clave: 'puntosVencimientoMeses',
    etiqueta: 'Vencimiento por inactividad (meses)',
    ayuda: 'Sin compras en este tiempo, los puntos vencen.',
  },
];

function resumen(c: ConfiguracionPuntos) {
  const pts = (n: number) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;
  return [
    `${pts(c.puntosPor1000Pesos)} por cada ${formatPrecio(1000)}`,
    `cada punto vale ${formatPrecio(c.valorPuntoPesos)}`,
    `canje desde ${pts(c.puntosMinimoCanje)}`,
    `vencen a los ${c.puntosVencimientoMeses} ${c.puntosVencimientoMeses === 1 ? 'mes' : 'meses'} sin compras`,
  ].join(' · ');
}

/** Reglas del programa de puntos: resumen siempre visible y edición plegable (solo admin). */
export default function ProgramaFidelidad({
  onConfig,
  onAviso,
}: {
  onConfig: (config: ConfiguracionPuntos) => void;
  onAviso: (texto: string, error?: boolean) => void;
}) {
  const uid = useId();
  const [config, setConfig] = useState<ConfiguracionPuntos | null>(null);
  const [fallo, setFallo] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vigente = true;
    adminFetch('/admin/puntos/configuracion')
      .then((res) =>
        res.ok ? (res.json() as Promise<ConfiguracionPuntos>) : null,
      )
      .catch(() => null)
      .then((data) => {
        if (!vigente) return;
        if (data) {
          setConfig(data);
          onConfig(data);
        } else {
          setFallo(true);
        }
      });
    return () => {
      vigente = false;
    };
    // onConfig solo avisa al padre; no debe re-disparar la carga.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!config) return;
    setGuardando(true);
    try {
      const res = await adminFetch('/admin/puntos/configuracion', {
        method: 'PATCH',
        body: JSON.stringify(config),
      });
      if (!res.ok) throw new Error('guardar');
      onConfig(config);
      onAviso('Reglas de fidelidad guardadas');
      setAbierto(false);
    } catch {
      onAviso('No se pudo guardar la configuración', true);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className={`${TARJETA}`} aria-labelledby={`${uid}-titulo`}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2
            id={`${uid}-titulo`}
            className="text-titular"
          >
            Programa de fidelidad
          </h2>
          {fallo ? (
            <p className="mt-0.5 text-apoyo text-peligro">
              No se pudieron cargar las reglas.
            </p>
          ) : config ? (
            <p className="mt-0.5 text-apoyo text-tinta-2">
              {resumen(config)}
            </p>
          ) : (
            <div
              className="esqueleto mt-1.5 h-4 w-3/4 max-w-md"
              aria-hidden="true"
            />
          )}
        </div>
        <button
          type="button"
          disabled={!config}
          aria-expanded={abierto}
          aria-label={abierto ? 'Cerrar reglas' : 'Ajustar reglas'}
          aria-controls={`${uid}-form`}
          onClick={() => setAbierto((v) => !v)}
          className={`${BOTON_SECUNDARIO} shrink-0`}
        >
          {abierto ? 'Cerrar' : 'Ajustar'}
        </button>
      </div>

      {abierto &&
        (config ? (
          <form
            id={`${uid}-form`}
            onSubmit={guardar}
            className="animate-desplegar mt-4 grid gap-4 border-t border-linea pt-4 sm:grid-cols-2"
          >
            {CAMPOS.map((campo) => {
              const id = `${uid}-${campo.clave}`;
              return (
                <Campo
                  key={campo.clave}
                  id={id}
                  etiqueta={campo.etiqueta}
                  ayuda={campo.ayuda}
                >
                  <input
                    id={id}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    required
                    value={config[campo.clave]}
                    aria-describedby={`${id}-ayuda`}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        [campo.clave]: Number(e.target.value),
                      })
                    }
                    className={claseCampo(false)}
                  />
                </Campo>
              );
            })}
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={guardando}
                className={BOTON_PRINCIPAL}
              >
                {guardando ? 'Guardando…' : 'Guardar reglas'}
              </button>
            </div>
          </form>
        ) : (
          <CargandoSkeleton filas={1} />
        ))}
    </section>
  );
}
