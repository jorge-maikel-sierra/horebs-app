'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import ModalBase from '@/components/ModalBase';
import { formatPrecio } from '@/lib/formato';
import {
  TAMANOS,
  esAdicional,
  esPizza,
  nombreAdicional,
  nombreCorto,
  precioVariante,
  varianteDeTamano,
  type Producto,
  type Tamano,
} from '@/lib/pos/catalogo';
import {
  ETIQUETA_COCCION,
  precioAdicionales,
  precioBasePizza,
  type AdicionalElegido,
  type Coccion,
  type LineaPizza,
  type PoliticaMitad,
} from '@/lib/pos/pedido';

const campo =
  'h-11 w-full rounded-control px-3 text-apoyo bg-superficie ring-1 ring-linea-control ring-inset';

/** Pizza dividida: cada mitad muestra su sabor. Solo SVG, sin imágenes. */
function PizzaPreview({ a, b }: { a: string; b: string | null }) {
  return (
    <svg viewBox="0 0 120 120" className="h-24 w-24 shrink-0" role="img" aria-label={b ? `Mitad ${a} y mitad ${b}` : `Pizza ${a}`}>
      <circle cx="60" cy="60" r="56" fill="#E4B677" stroke="#A76224" strokeWidth="4" />
      <path d="M60 4 A56 56 0 0 0 60 116 Z" fill="#D9825B" />
      <path d="M60 4 A56 56 0 0 1 60 116 Z" fill={b ? '#F0B84A' : '#D9825B'} />
      {b && <line x1="60" y1="4" x2="60" y2="116" stroke="#fff" strokeWidth="3" />}
    </svg>
  );
}

export default function ConfiguradorPizza({
  pizza,
  catalogo,
  politica,
  inicial,
  onCancelar,
  onGuardar,
}: {
  pizza: Producto;
  catalogo: Producto[];
  politica: PoliticaMitad;
  /** Presente al editar una línea ya agregada. */
  inicial?: LineaPizza;
  onCancelar: () => void;
  onGuardar: (l: Omit<LineaPizza, 'id' | 'enviadaACocina'>) => void;
}) {
  const sabores = useMemo(() => catalogo.filter(esPizza), [catalogo]);
  const adicionales = useMemo(() => catalogo.filter(esAdicional), [catalogo]);

  const [tamano, setTamano] = useState<Tamano>(inicial?.tamano ?? 'Personal');
  const [sabor2Id, setSabor2Id] = useState<string | null>(inicial?.sabor2Id ?? null);
  const [elegidos, setElegidos] = useState<AdicionalElegido[]>(inicial?.adicionales ?? []);
  const [aplicaA, setAplicaA] = useState<AdicionalElegido['aplicaA']>('toda');
  const [quitar, setQuitar] = useState(inicial?.quitar ?? '');
  const [coccion, setCoccion] = useState<Coccion>(inicial?.coccion ?? 'normal');
  const [obs, setObs] = useState(inicial?.observaciones ?? '');
  const [manual, setManual] = useState(inicial?.precioManual ? String(inicial.precioManual) : '');

  const sabor2 = sabor2Id ? (sabores.find((s) => s.id === sabor2Id) ?? null) : null;
  const sinTamano = (p: Producto) => !varianteDeTamano(p, tamano);
  const precioManual = manual.trim() ? Number(manual) : null;
  const base = precioBasePizza({ tamano, precioManual }, pizza, sabor2, politica);
  const extras = precioAdicionales({ tamano, adicionales: elegidos }, catalogo);
  const total = base + extras;
  const manualFalta = Boolean(sabor2) && politica === 'personalizado' && (precioManual === null || !(precioManual >= 0));

  function alternar(a: Producto) {
    setElegidos((prev) => {
      const existe = prev.find((x) => x.productoId === a.id && x.aplicaA === aplicaA);
      if (existe) return prev.filter((x) => x !== existe);
      return [...prev, { productoId: a.id, nombre: nombreAdicional(a), aplicaA }];
    });
  }

  function guardar() {
    onGuardar({
      tipo: 'pizza',
      tamano,
      sabor1Id: pizza.id,
      sabor2Id,
      adicionales: elegidos,
      quitar,
      coccion,
      observaciones: obs,
      precioManual: politica === 'personalizado' ? precioManual : null,
      cantidad: inicial?.cantidad ?? 1,
    });
  }

  return (
    <ModalBase
      titulo={inicial ? 'Editar pizza' : 'Personalizar pizza'}
      ancho="md"
      cerrarConFondo={false}
      enfocarPrimerCampo={false}
      onCerrar={onCancelar}
      pie={
        <div className="flex w-full items-center justify-between gap-3">
          <div>
            <p className="text-nota text-tinta-2">Total</p>
            <p className="text-titulo-grande tabular-nums">{formatPrecio(total)}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onCancelar} className="max-sm:hidden min-h-12 rounded-control px-4 text-apoyo font-semibold hover:bg-relleno bg-relleno">
              Cancelar
            </button>
            <button
              type="button"
              disabled={manualFalta}
              onClick={guardar}
              className="min-h-12 rounded-control bg-accion px-6 text-apoyo font-semibold text-sobre-accion disabled:opacity-50"
            >
              {inicial ? 'Guardar cambios' : 'Agregar'}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          {sabor2 ? (
            <PizzaPreview a={nombreCorto(pizza)} b={nombreCorto(sabor2)} />
          ) : pizza.imagen_url ? (
            <Image src={pizza.imagen_url} alt={pizza.nombre} width={96} height={96} className="h-24 w-24 shrink-0 rounded-control object-cover" />
          ) : (
            <PizzaPreview a={nombreCorto(pizza)} b={null} />
          )}
          <div className="min-w-0">
            <p className="text-titular">{sabor2 ? `½ ${nombreCorto(pizza)} / ½ ${nombreCorto(sabor2)}` : nombreCorto(pizza)}</p>
            {pizza.descripcion && <p className="line-clamp-3 text-apoyo text-tinta-2">{pizza.descripcion}</p>}
          </div>
        </div>

        <fieldset>
          <legend className="mb-1.5 text-nota">Tamaño</legend>
          <div className="grid grid-cols-3 gap-2">
            {TAMANOS.map((t) => {
              const v = varianteDeTamano(pizza, t);
              return (
                <button
                  key={t}
                  type="button"
                  disabled={!v}
                  aria-pressed={tamano === t}
                  onClick={() => setTamano(t)}
                  className={`min-h-14 rounded-control border px-2 text-apoyo font-semibold disabled:opacity-40 ${tamano === t ? 'border-acento-tinta bg-acento-suave text-tinta' : 'border-transparent bg-relleno'}`}
                >
                  {t}
                  {v && <span className="block text-nota font-normal text-tinta-2">{formatPrecio(precioVariante(v))}</span>}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label className="block text-nota">
            ¿Mitad y mitad?
            <select
              className={`${campo} mt-1 font-normal`}
              value={sabor2Id ?? ''}
              onChange={(e) => setSabor2Id(e.target.value || null)}
            >
              <option value="">No, un solo sabor</option>
              {sabores
                .filter((s) => s.id !== pizza.id && !sinTamano(s))
                .map((s) => (
                  <option key={s.id} value={s.id}>{nombreCorto(s)}</option>
                ))}
            </select>
          </label>
        </div>

        {sabor2 && (
          <div className="rounded-control bg-aviso-suave p-3 text-apoyo text-aviso">
            {politica === 'mayor' && 'Mitad y mitad: se cobra el sabor de mayor precio.'}
            {politica === 'promedio' && 'Mitad y mitad: se cobra el promedio de los dos sabores.'}
            {politica === 'personalizado' && (
              <label className="flex items-center gap-2">
                Precio de la pizza (sin adicionales)
                <input inputMode="numeric" value={manual} onChange={(e) => setManual(e.target.value.replace(/\D/g, ''))} className={`${campo} w-32`} />
              </label>
            )}
          </div>
        )}

        <fieldset>
          <legend className="mb-1 flex w-full items-center justify-between text-nota">
            Adiciones
            {sabor2 && (
              <select
                aria-label="Aplicar adiciones a"
                className="h-9 rounded-md px-2 text-nota font-normal bg-superficie ring-1 ring-linea-control ring-inset"
                value={aplicaA}
                onChange={(e) => setAplicaA(e.target.value as AdicionalElegido['aplicaA'])}
              >
                <option value="toda">Toda la pizza</option>
                <option value="mitad1">½ {nombreCorto(pizza)}</option>
                <option value="mitad2">½ {nombreCorto(sabor2)}</option>
              </select>
            )}
          </legend>
          <ul className="grid gap-1 sm:grid-cols-2">
            {adicionales.map((a) => {
              const v = varianteDeTamano(a, tamano);
              const marcado = elegidos.some((x) => x.productoId === a.id && x.aplicaA === aplicaA);
              return (
                <li key={a.id}>
                  <label className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-control border px-3 text-apoyo ${marcado ? 'border-acento-tinta bg-acento-suave' : 'border-transparent bg-relleno'} ${!v ? 'opacity-40' : ''}`}>
                    <span className="flex items-center gap-2">
                      <input type="checkbox" className="h-5 w-5 accent-accion" checked={marcado} disabled={!v} onChange={() => alternar(a)} />
                      {nombreAdicional(a)}
                    </span>
                    {v && <span className="tabular-nums text-tinta-2">{formatPrecio(precioVariante(v))}</span>}
                  </label>
                </li>
              );
            })}
          </ul>
          {elegidos.length > 0 && (
            <p className="mt-2 text-nota text-tinta-2">
              Elegidas: {elegidos.map((e) => `${e.nombre}${e.aplicaA === 'toda' ? '' : e.aplicaA === 'mitad1' ? ' (½ 1)' : ' (½ 2)'}`).join(', ')}
            </p>
          )}
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-nota sm:col-span-2">
            Quitar / sustituir ingredientes
            <input className={`${campo} mt-1 font-normal`} value={quitar} onChange={(e) => setQuitar(e.target.value)} placeholder="Ej. sin cebolla, cambiar jamón por pollo" maxLength={120} />
          </label>
          <label className="block text-nota">
            Cocción
            <select className={`${campo} mt-1 font-normal`} value={coccion} onChange={(e) => setCoccion(e.target.value as Coccion)}>
              {(Object.keys(ETIQUETA_COCCION) as Coccion[]).map((c) => (
                <option key={c} value={c}>{ETIQUETA_COCCION[c]}</option>
              ))}
            </select>
          </label>
          <label className="block text-nota sm:col-span-2">
            Observaciones
            <textarea className="mt-1 min-h-20 w-full rounded-control p-3 text-apoyo font-normal bg-superficie ring-1 ring-linea-control ring-inset" value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Indicaciones para cocina" maxLength={160} />
          </label>
        </div>
      </div>
    </ModalBase>
  );
}

/** Productos sin configurador (bebidas, panzerotti, combos): se elige la variante y se agrega. */
export function ElegirVariante({
  producto,
  onCancelar,
  onElegir,
}: {
  producto: Producto;
  onCancelar: () => void;
  onElegir: (varianteId: string, varianteNombre: string, precio: number) => void;
}) {
  return (
    <ModalBase titulo={producto.nombre} subtitulo="Elige una opción" ancho="sm" onCerrar={onCancelar}>
      <ul className="space-y-2">
        {producto.variantes.map((v) => (
          <li key={v.id}>
            <button
              type="button"
              onClick={() => onElegir(v.id, v.nombre, precioVariante(v))}
              className="flex min-h-12 w-full items-center justify-between rounded-control px-4 text-left text-apoyo font-semibold hover:border-acento-tinta hover:bg-relleno bg-relleno"
            >
              {v.nombre}
              <span className="tabular-nums text-tinta-2">{formatPrecio(precioVariante(v))}</span>
            </button>
          </li>
        ))}
      </ul>
    </ModalBase>
  );
}
