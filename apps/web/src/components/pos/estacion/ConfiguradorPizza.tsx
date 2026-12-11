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
  'h-11 w-full rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 text-sm outline-none focus:border-[color:var(--pos-primario)] focus:ring-2 focus:ring-[color:var(--pos-suave)]';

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
      onCerrar={onCancelar}
      pie={
        <div className="flex w-full items-center justify-between gap-3">
          <div>
            <p className="text-xs text-[color:var(--pos-secundario)]">Total</p>
            <p className="text-3xl font-bold tabular-nums">{formatPrecio(total)}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onCancelar} className="min-h-12 rounded-lg border border-[color:var(--pos-borde)] px-4 text-sm font-semibold hover:bg-[color:var(--pos-fondo)]">
              Cancelar
            </button>
            <button
              type="button"
              disabled={manualFalta}
              onClick={guardar}
              className="min-h-12 rounded-lg bg-[color:var(--pos-primario)] px-6 text-sm font-bold text-white hover:bg-[color:var(--pos-primario-hover)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--pos-primario)]"
            >
              {inicial ? 'Guardar cambios' : 'Agregar al pedido'}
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
            <Image src={pizza.imagen_url} alt={pizza.nombre} width={96} height={96} className="h-24 w-24 shrink-0 rounded-xl object-cover" />
          ) : (
            <PizzaPreview a={nombreCorto(pizza)} b={null} />
          )}
          <div className="min-w-0">
            <p className="text-lg font-bold">{sabor2 ? `½ ${nombreCorto(pizza)} / ½ ${nombreCorto(sabor2)}` : nombreCorto(pizza)}</p>
            {pizza.descripcion && <p className="line-clamp-3 text-sm text-[color:var(--pos-secundario)]">{pizza.descripcion}</p>}
          </div>
        </div>

        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Tamaño</legend>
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
                  className={`min-h-14 rounded-lg border px-2 text-sm font-semibold disabled:opacity-40 ${tamano === t ? 'border-[color:var(--pos-primario)] bg-[color:var(--pos-suave)] text-[color:var(--pos-marca)]' : 'border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]'}`}
                >
                  {t}
                  {v && <span className="block text-xs font-normal text-[color:var(--pos-secundario)]">{formatPrecio(precioVariante(v))}</span>}
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Primer sabor
            <select className={`${campo} mt-1 font-normal`} value={pizza.id} disabled>
              <option>{nombreCorto(pizza)}</option>
            </select>
          </label>
          <label className="block text-sm font-semibold">
            Segundo sabor
            <select
              className={`${campo} mt-1 font-normal`}
              value={sabor2Id ?? ''}
              onChange={(e) => setSabor2Id(e.target.value || null)}
            >
              <option value="">Un solo sabor</option>
              {sabores
                .filter((s) => s.id !== pizza.id && !sinTamano(s))
                .map((s) => (
                  <option key={s.id} value={s.id}>{nombreCorto(s)}</option>
                ))}
            </select>
          </label>
        </div>

        {sabor2 && (
          <div className="rounded-lg bg-[color:var(--pos-aviso-suave)] p-3 text-sm text-[color:var(--pos-aviso)]">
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
          <legend className="mb-1 flex w-full items-center justify-between text-sm font-semibold">
            Adiciones
            {sabor2 && (
              <select
                aria-label="Aplicar adiciones a"
                className="h-9 rounded-md border border-[color:var(--pos-borde)] px-2 text-xs font-normal"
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
                  <label className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 text-sm ${marcado ? 'border-[color:var(--pos-primario)] bg-[color:var(--pos-suave)]' : 'border-[color:var(--pos-borde)]'} ${!v ? 'opacity-40' : ''}`}>
                    <span className="flex items-center gap-2">
                      <input type="checkbox" className="h-5 w-5 accent-[var(--pos-primario)]" checked={marcado} disabled={!v} onChange={() => alternar(a)} />
                      {nombreAdicional(a)}
                    </span>
                    {v && <span className="tabular-nums text-[color:var(--pos-secundario)]">{formatPrecio(precioVariante(v))}</span>}
                  </label>
                </li>
              );
            })}
          </ul>
          {elegidos.length > 0 && (
            <p className="mt-2 text-xs text-[color:var(--pos-secundario)]">
              Elegidas: {elegidos.map((e) => `${e.nombre}${e.aplicaA === 'toda' ? '' : e.aplicaA === 'mitad1' ? ' (½ 1)' : ' (½ 2)'}`).join(', ')}
            </p>
          )}
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold sm:col-span-2">
            Quitar / sustituir ingredientes
            <input className={`${campo} mt-1 font-normal`} value={quitar} onChange={(e) => setQuitar(e.target.value)} placeholder="Ej. sin cebolla, cambiar jamón por pollo" maxLength={120} />
          </label>
          <label className="block text-sm font-semibold">
            Cocción
            <select className={`${campo} mt-1 font-normal`} value={coccion} onChange={(e) => setCoccion(e.target.value as Coccion)}>
              {(Object.keys(ETIQUETA_COCCION) as Coccion[]).map((c) => (
                <option key={c} value={c}>{ETIQUETA_COCCION[c]}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold sm:col-span-2">
            Observaciones
            <textarea className="mt-1 min-h-20 w-full rounded-lg border border-[color:var(--pos-borde)] p-3 text-sm font-normal outline-none focus:border-[color:var(--pos-primario)]" value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Indicaciones para cocina" maxLength={160} />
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
              className="flex min-h-12 w-full items-center justify-between rounded-lg border border-[color:var(--pos-borde)] px-4 text-left text-sm font-semibold hover:border-[color:var(--pos-primario)] hover:bg-[color:var(--pos-suave)] focus-visible:outline-2 focus-visible:outline-[color:var(--pos-primario)]"
            >
              {v.nombre}
              <span className="tabular-nums text-[color:var(--pos-secundario)]">{formatPrecio(precioVariante(v))}</span>
            </button>
          </li>
        ))}
      </ul>
    </ModalBase>
  );
}
