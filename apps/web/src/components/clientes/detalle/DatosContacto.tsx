'use client';

import { useId, type FormEvent } from 'react';
import Campo from '@/components/formulario/Campo';
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, TARJETA, claseCampo } from '@/components/formulario/estilos';
import type { ClienteDetalle } from '@/lib/clientes-directorio';

export type FormCliente = {
  nombre: string;
  apellido: string;
  telefono: string;
  correo: string;
  cedula: string;
  direccion: string;
  ciudad: string;
  departamento: string;
};

export type ErroresCliente = Partial<Record<keyof FormCliente, string>>;

const CAMPOS: {
  clave: keyof FormCliente;
  etiqueta: string;
  tipo?: string;
  ancho?: boolean;
}[] = [
  { clave: 'nombre', etiqueta: 'Nombre' },
  { clave: 'apellido', etiqueta: 'Apellido' },
  { clave: 'telefono', etiqueta: 'Teléfono', tipo: 'tel' },
  { clave: 'correo', etiqueta: 'Correo', tipo: 'email' },
  { clave: 'cedula', etiqueta: 'Cédula' },
  { clave: 'direccion', etiqueta: 'Dirección', ancho: true },
  { clave: 'ciudad', etiqueta: 'Ciudad' },
  { clave: 'departamento', etiqueta: 'Departamento' },
];

function Fila({
  etiqueta,
  valor,
}: {
  etiqueta: string;
  valor: string | null;
}) {
  return (
    <div className="py-2.5">
      <div className="min-w-0">
        <dt className="text-nota text-tinta-2">
          {etiqueta}
        </dt>
        <dd className="mt-0.5 text-apoyo [overflow-wrap:anywhere] text-tinta">
          {valor ?? (
            <span className="font-normal text-tinta-2">
              Sin registrar
            </span>
          )}
        </dd>
      </div>
    </div>
  );
}

export default function DatosContacto({
  cliente,
  editando,
  form,
  errores,
  errorGeneral,
  guardando,
  onCambiar,
  onGuardar,
  onCancelar,
}: {
  cliente: ClienteDetalle;
  editando: boolean;
  form: FormCliente;
  errores: ErroresCliente;
  errorGeneral: string | null;
  guardando: boolean;
  onCambiar: (clave: keyof FormCliente, valor: string) => void;
  onGuardar: (e: FormEvent) => void;
  onCancelar: () => void;
}) {
  const uid = useId();

  if (!editando) {
    return (
      <section className={TARJETA} aria-labelledby={`${uid}-titulo`}>
        <h2
          id={`${uid}-titulo`}
          className="text-titular"
        >
          Datos de contacto
        </h2>
        <dl className="mt-1 divide-y divide-linea">
          <Fila
            etiqueta="Teléfono"
            valor={cliente.telefono}
          />
          <Fila
            etiqueta="Correo"
            valor={cliente.correo}
          />
          <Fila
            etiqueta="Cédula"
            valor={cliente.cedula}
          />
          <Fila
            etiqueta="Dirección"
            valor={cliente.direccion}
          />
          <Fila
            etiqueta="Ciudad"
            valor={`${cliente.ciudad}, ${cliente.departamento}`}
          />
        </dl>
      </section>
    );
  }

  return (
    <section className={TARJETA} aria-labelledby={`${uid}-titulo`}>
      <h2
        id={`${uid}-titulo`}
        className="text-titular"
      >
        Editar datos
      </h2>
      <form
        onSubmit={onGuardar}
        noValidate
        className="animate-desplegar mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-1"
      >
        {CAMPOS.map((c) => {
          const id = `${uid}-${c.clave}`;
          return (
            <div
              key={c.clave}
              className={c.ancho ? 'sm:col-span-2 lg:col-span-1' : ''}
            >
              <Campo id={id} etiqueta={c.etiqueta} error={errores[c.clave]}>
                <input
                  id={id}
                  type={c.tipo ?? 'text'}
                  value={form[c.clave]}
                  autoComplete="off"
                  aria-invalid={Boolean(errores[c.clave])}
                  aria-describedby={
                    errores[c.clave] ? `${id}-error` : undefined
                  }
                  onChange={(e) => onCambiar(c.clave, e.target.value)}
                  className={claseCampo(Boolean(errores[c.clave]))}
                />
              </Campo>
            </div>
          );
        })}

        {errorGeneral && (
          <p
            role="alert"
            className="rounded-control bg-peligro-suave p-3 text-apoyo font-medium text-peligro sm:col-span-2 lg:col-span-1"
          >
            {errorGeneral}
          </p>
        )}

        <div className="flex gap-2 sm:col-span-2 lg:col-span-1">
          <button
            type="submit"
            disabled={guardando}
            className={`${BOTON_PRINCIPAL} flex-1`}
          >
            {guardando ? 'Guardando…' : 'Guardar cambios'}
          </button>
          <button
            type="button"
            onClick={onCancelar}
            className={BOTON_SECUNDARIO}
          >
            Cancelar
          </button>
        </div>
      </form>
    </section>
  );
}
