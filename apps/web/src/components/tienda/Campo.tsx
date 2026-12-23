import type { InputHTMLAttributes, ReactNode } from 'react';
import Icono from './Icono';

const CONTROL =
  'block w-full min-h-[50px] rounded-control bg-superficie px-4 py-3 text-cuerpo text-tinta placeholder:text-tinta-2';

/**
 * Campo de formulario: etiqueta asociada, pista y error debajo del propio
 * campo, con `aria-invalid` y `aria-describedby` para el lector de pantalla.
 * 17px de letra: con menos de 16, Safari de iOS hace zoom al enfocar.
 */
export default function Campo({
  id,
  etiqueta,
  pista,
  error,
  opcional = false,
  multilinea = false,
  value,
  onChange,
  ...resto
}: {
  id: string;
  etiqueta: string;
  pista?: ReactNode;
  error?: string;
  opcional?: boolean;
  multilinea?: boolean;
  value: string;
  onChange: (valor: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'value' | 'onChange'>) {
  const idPista = pista ? `${id}-pista` : undefined;
  const idError = error ? `${id}-error` : undefined;
  const describe = [idError, idPista].filter(Boolean).join(' ') || undefined;
  const clase = `${CONTROL} ${error ? 'ring-2 ring-peligro' : 'ring-1 ring-linea-control'} ring-inset`;

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-2 block text-apoyo font-semibold">
        {etiqueta}
        {opcional && <span className="font-normal text-tinta-2"> (opcional)</span>}
      </label>
      {multilinea ? (
        <textarea
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={2}
          maxLength={resto.maxLength}
          placeholder={resto.placeholder}
          aria-describedby={describe}
          className={clase}
        />
      ) : (
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describe}
          className={clase}
          {...resto}
        />
      )}
      {error && (
        <p id={idError} className="mt-2 flex items-center gap-1.5 text-nota text-peligro">
          <Icono nombre="alerta" tamano={16} />
          {error}
        </p>
      )}
      {pista && (
        <p id={idPista} className="mt-2 text-nota text-tinta-2">
          {pista}
        </p>
      )}
    </div>
  );
}
