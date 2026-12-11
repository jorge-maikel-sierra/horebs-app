'use client';

import { useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { formatPrecio } from '@/lib/formato';
import type { Producto } from '@/lib/pos/catalogo';
import {
  modificacionesLinea,
  nombreLinea,
  precioUnitarioLinea,
  totalLinea,
  type Linea,
  type PoliticaMitad,
} from '@/lib/pos/pedido';
import type { DatosServicio, Servicio } from '@/lib/pos/use-pedido';
import SelectorCampana from '@/components/pos/SelectorCampana';

const campo =
  'h-11 w-full rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 text-sm outline-none focus:border-[color:var(--pos-primario)] focus:ring-2 focus:ring-[color:var(--pos-suave)]';

const SERVICIOS: { id: Servicio; etiqueta: string }[] = [
  { id: 'mesa', etiqueta: 'Mesa' },
  { id: 'recoger', etiqueta: 'Recoger' },
  { id: 'domicilio', etiqueta: 'Domicilio' },
];

const ORIGENES = [
  { valor: 'mostrador', etiqueta: 'En el local' },
  { valor: 'whatsapp', etiqueta: 'WhatsApp Business' },
  { valor: 'whatsapp_bot', etiqueta: 'Bot WhatsApp' },
  { valor: 'llamada', etiqueta: 'Llamada' },
  { valor: 'messenger', etiqueta: 'Messenger' },
  { valor: 'instagram', etiqueta: 'Instagram' },
];

type ClienteBusqueda = { id: string; nombre: string; apellido: string | null; telefono: string | null; direccion: string | null };
export type SaldoPuntos = { puntos: number; valorPuntoPesos: number; puntosMinimoCanje: number };

function CampoCliente({ datos, onCambio, onSaldo, demo }: { datos: DatosServicio; onCambio: (c: Partial<DatosServicio>) => void; onSaldo: (s: SaldoPuntos | null) => void; demo: boolean }) {
  const [resultados, setResultados] = useState<ClienteBusqueda[]>([]);

  // Clientes frecuentes: se busca por teléfono o nombre en la misma base de Clientes.
  useEffect(() => {
    const q = datos.telefono.trim();
    if (q.length < 4 || demo) return;
    const t = setTimeout(async () => {
      const res = await adminFetch(`/admin/clientes?q=${encodeURIComponent(q)}`);
      if (res.ok) setResultados(((await res.json()) as ClienteBusqueda[]).slice(0, 4));
    }, 300);
    return () => clearTimeout(t);
  }, [datos.telefono, demo]);

  const visibles = datos.telefono.trim().length < 4 ? [] : resultados;

  async function elegir(c: ClienteBusqueda) {
    onCambio({
      nombre: `${c.nombre}${c.apellido ? ` ${c.apellido}` : ''}`,
      telefono: c.telefono ?? '',
      direccion: datos.servicio === 'domicilio' && !datos.direccion ? (c.direccion ?? '') : datos.direccion,
    });
    setResultados([]);
    if (c.telefono && !demo) {
      const res = await adminFetch(`/puntos/saldo?telefono=${encodeURIComponent(c.telefono)}`);
      onSaldo(res.ok ? ((await res.json()) as SaldoPuntos | null) : null);
    }
  }

  return (
    <div className="relative grid grid-cols-2 gap-2">
      <input aria-label="Nombre del cliente" className={campo} placeholder="Cliente ocasional" value={datos.nombre} onChange={(e) => onCambio({ nombre: e.target.value })} maxLength={80} />
      <input aria-label="Teléfono (busca clientes frecuentes)" inputMode="tel" className={campo} placeholder="Teléfono" value={datos.telefono} onChange={(e) => { onSaldo(null); onCambio({ telefono: e.target.value, usarPuntos: false }); }} maxLength={20} />
      {visibles.length > 0 && (
        <ul className="absolute left-0 right-0 top-12 z-10 overflow-hidden rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] shadow-lg">
          {visibles.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => elegir(c)} className="flex min-h-11 w-full items-center justify-between px-3 text-left text-sm hover:bg-[color:var(--pos-suave)]">
                <span className="font-semibold">{c.nombre} {c.apellido}</span>
                <span className="text-[color:var(--pos-secundario)]">{c.telefono}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Linea_({
  l,
  catalogo,
  politica,
  onMas,
  onMenos,
  onDuplicar,
  onEliminar,
  onEditar,
}: {
  l: Linea;
  catalogo: Producto[];
  politica: PoliticaMitad;
  onMas: () => void;
  onMenos: () => void;
  onDuplicar: () => void;
  onEliminar: () => void;
  onEditar?: () => void;
}) {
  const mods = modificacionesLinea(l, catalogo);
  const unit = precioUnitarioLinea(l, catalogo, politica);
  const btn = 'grid h-9 w-9 place-items-center rounded-lg border border-[color:var(--pos-borde)] text-base font-bold hover:bg-[color:var(--pos-fondo)] focus-visible:outline-2 focus-visible:outline-[color:var(--pos-primario)]';
  return (
    <li className="rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold">{nombreLinea(l, catalogo)}</p>
          <p className="text-xs text-[color:var(--pos-secundario)]">{l.tipo === 'pizza' ? l.tamano : l.varianteNombre} · {formatPrecio(unit)} c/u</p>
          {mods.map((m) => (
            <p key={m} className="text-xs font-semibold text-[color:var(--pos-aviso)]">{m}</p>
          ))}
        </div>
        <p className="shrink-0 text-sm font-bold tabular-nums">{formatPrecio(totalLinea(l, catalogo, politica))}</p>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <div className="flex items-center gap-1" role="group" aria-label="Cantidad">
          <button type="button" className={btn} onClick={onMenos} aria-label="Quitar uno">−</button>
          <span className="w-8 text-center text-sm font-bold tabular-nums" aria-live="polite">{l.cantidad}</span>
          <button type="button" className={btn} onClick={onMas} aria-label="Agregar uno">+</button>
        </div>
        <div className="flex gap-1 text-xs font-semibold">
          {onEditar && <button type="button" onClick={onEditar} className="min-h-9 rounded-lg px-2 text-[color:var(--pos-primario)] hover:bg-[color:var(--pos-suave)]">Editar</button>}
          <button type="button" onClick={onDuplicar} className="min-h-9 rounded-lg px-2 text-[color:var(--pos-primario)] hover:bg-[color:var(--pos-suave)]">Duplicar</button>
          <button type="button" onClick={onEliminar} className="min-h-9 rounded-lg px-2 text-[color:var(--pos-error)] hover:bg-[color:var(--pos-error-suave)]">Eliminar</button>
        </div>
      </div>
    </li>
  );
}

function FilaDescuento({ descuento, ajustando, monto, maximo, onAbrir, onMonto, onAplicar, onCancelar, onQuitar }: {
  descuento: number;
  ajustando: boolean;
  monto: string;
  maximo: number;
  onAbrir: () => void;
  onMonto: (v: string) => void;
  onAplicar: () => void;
  onCancelar: () => void;
  onQuitar: () => void;
}) {
  if (ajustando) {
    return (
      <div className="flex items-center gap-2">
        <input aria-label="Descuento en pesos" inputMode="numeric" autoFocus value={monto} onChange={(e) => onMonto(e.target.value.replace(/\D/g, ''))}
          onKeyDown={(e) => { if (e.key === 'Enter') onAplicar(); if (e.key === 'Escape') onCancelar(); }}
          placeholder={`Descuento (máx. ${formatPrecio(maximo)})`}
          className="h-10 min-w-0 flex-1 rounded-lg border border-[color:var(--pos-borde)] px-3 text-sm outline-none focus:border-[color:var(--pos-primario)]" />
        <button type="button" onClick={onAplicar} className="min-h-10 rounded-lg bg-[color:var(--pos-primario)] px-3 text-sm font-semibold text-white">Aplicar</button>
        <button type="button" onClick={onCancelar} className="min-h-10 rounded-lg px-2 text-sm font-semibold text-[color:var(--pos-secundario)]">Cancelar</button>
      </div>
    );
  }
  return (
    <div className="flex items-center justify-between">
      <dt className="text-[color:var(--pos-secundario)]">Descuento</dt>
      <dd className="flex items-center gap-2 tabular-nums">
        {descuento > 0 && <span className="text-[color:var(--pos-primario)]">− {formatPrecio(descuento)}</span>}
        <button type="button" onClick={onAbrir} className="min-h-8 rounded-md px-2 text-xs font-semibold text-[color:var(--pos-primario)] hover:bg-[color:var(--pos-fondo)]">{descuento > 0 ? 'Cambiar' : 'Ajustar'}</button>
        {descuento > 0 && <button type="button" onClick={onQuitar} className="min-h-8 rounded-md px-2 text-xs font-semibold text-[color:var(--pos-error)] hover:bg-[color:var(--pos-error-suave)]">Quitar</button>}
      </dd>
    </div>
  );
}

export default function CarritoPos({
  lineas,
  catalogo,
  politica,
  datos,
  subtotal,
  domicilio,
  descuentoPuntos,
  total,
  saldo,
  turnoAbierto,
  onCambioDatos,
  onSaldo,
  onMas,
  onMenos,
  onDuplicar,
  onEliminar,
  onEditar,
  onCobrar,
  onEnviarCocina,
  descuento,
  onDescuento,
  onVaciar,
  demo = false,
}: {
  lineas: Linea[];
  catalogo: Producto[];
  politica: PoliticaMitad;
  datos: DatosServicio;
  subtotal: number;
  domicilio: number;
  descuentoPuntos: number;
  total: number;
  saldo: SaldoPuntos | null;
  turnoAbierto: boolean;
  onCambioDatos: (c: Partial<DatosServicio>) => void;
  onSaldo: (s: SaldoPuntos | null) => void;
  onMas: (id: string) => void;
  onMenos: (id: string) => void;
  onDuplicar: (id: string) => void;
  onEliminar: (id: string) => void;
  onEditar: (id: string) => void;
  onCobrar: () => void;
  onEnviarCocina: () => void;
  descuento: number;
  onDescuento: (n: number) => void;
  onVaciar: () => void;
  demo?: boolean;
}) {
  const [guardado, setGuardado] = useState(false);
  const [ajustando, setAjustando] = useState(false);
  const [montoAjuste, setMontoAjuste] = useState('');
  const guardar = (): void => {
    // El borrador ya se guarda solo en este equipo; el botón lo confirma.
    setGuardado(true);
    setTimeout(() => setGuardado(false), 2000);
  };
  const puedeCanjear = Boolean(saldo && saldo.puntos >= saldo.puntosMinimoCanje && datos.telefono.trim());
  const falta =
    lineas.length === 0
      ? 'Agrega productos'
      : datos.servicio === 'domicilio' && !datos.direccion.trim()
        ? 'Falta la dirección'
        : !turnoAbierto
          ? 'Abre la caja para cobrar'
          : null;

  return (
    <aside aria-label="Pedido activo" className="flex h-full min-h-0 w-full flex-col border-l border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]">
      <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="space-y-3 border-b border-[color:var(--pos-borde)] p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold tracking-widest text-[color:var(--pos-secundario)]">PEDIDO ACTIVO</p>
            <p className="text-lg font-bold">Borrador</p>
          </div>
          {lineas.length > 0 && (
            <button type="button" onClick={onVaciar} className="min-h-9 rounded-lg px-3 text-xs font-semibold text-[color:var(--pos-error)] hover:bg-[color:var(--pos-error-suave)]">Vaciar pedido</button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Tipo de servicio">
          {SERVICIOS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={datos.servicio === s.id}
              onClick={() => onCambioDatos({ servicio: s.id })}
              className={`min-h-11 rounded-lg border text-sm font-semibold ${datos.servicio === s.id ? 'border-[color:var(--pos-primario)] bg-[color:var(--pos-suave)] text-[color:var(--pos-marca)]' : 'border-[color:var(--pos-borde)] text-[color:var(--pos-secundario)] hover:bg-[color:var(--pos-fondo)]'}`}
            >
              {s.etiqueta}
            </button>
          ))}
        </div>
        {datos.servicio === 'mesa' && (
          <input aria-label="Número de mesa" className={campo} placeholder="Mesa (ej. 5)" value={datos.mesa} onChange={(e) => onCambioDatos({ mesa: e.target.value })} maxLength={10} />
        )}
        {datos.servicio === 'recoger' && (
          <input aria-label="Hora estimada" className={campo} placeholder="Hora estimada (ej. 7:30 p. m.)" value={datos.horaEstimada} onChange={(e) => onCambioDatos({ horaEstimada: e.target.value })} maxLength={20} />
        )}
        <CampoCliente datos={datos} onCambio={onCambioDatos} onSaldo={onSaldo} demo={demo} />
        {datos.servicio === 'domicilio' && (
          <div className="space-y-2">
            <input aria-label="Dirección de entrega" className={campo} placeholder="Dirección *" value={datos.direccion} onChange={(e) => onCambioDatos({ direccion: e.target.value })} maxLength={200} />
            <div className="grid grid-cols-2 gap-2">
              <input aria-label="Barrio" className={campo} placeholder="Barrio" value={datos.barrio} onChange={(e) => onCambioDatos({ barrio: e.target.value })} maxLength={60} />
              <label className="flex items-center gap-2 text-xs text-[color:var(--pos-secundario)]">
                Domicilio $
                <input aria-label="Costo del domicilio" inputMode="numeric" className={campo} value={datos.costoDomicilio} onChange={(e) => onCambioDatos({ costoDomicilio: Number(e.target.value.replace(/\D/g, '')) })} />
              </label>
            </div>
            <input aria-label="Referencias" className={campo} placeholder="Referencias (casa blanca, esquina…)" value={datos.referencias} onChange={(e) => onCambioDatos({ referencias: e.target.value })} maxLength={120} />
          </div>
        )}
        <details className="text-sm">
          <summary className="min-h-9 cursor-pointer select-none py-1 text-xs font-semibold text-[color:var(--pos-secundario)]">Origen de la venta: {ORIGENES.find((o) => o.valor === datos.origen)?.etiqueta}</summary>
          <div className="space-y-2 pt-2">
            <select aria-label="Origen de la venta" className={campo} value={datos.origen} onChange={(e) => onCambioDatos({ origen: e.target.value, campanaId: null })}>
              {ORIGENES.map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
            </select>
            {!demo && <SelectorCampana valor={datos.campanaId} origen={datos.origen as never} onCambio={(c) => onCambioDatos({ campanaId: c })} />}
          </div>
        </details>
      </div>

      <div className="p-3">
        {lineas.length === 0 ? (
          <div className="grid min-h-40 place-items-center text-center text-sm text-[color:var(--pos-secundario)]">
            <div>
              <p className="text-3xl" aria-hidden="true">🛒</p>
              <p className="mt-2 font-semibold">Tu pedido está vacío</p>
              <p>Agrega una pizza, bebida o combo del menú.</p>
            </div>
          </div>
        ) : (
          <ul className="space-y-2">
            {lineas.map((l) => (
              <Linea_
                key={l.id}
                l={l}
                catalogo={catalogo}
                politica={politica}
                onMas={() => onMas(l.id)}
                onMenos={() => onMenos(l.id)}
                onDuplicar={() => onDuplicar(l.id)}
                onEliminar={() => onEliminar(l.id)}
                onEditar={l.tipo === 'pizza' ? () => onEditar(l.id) : undefined}
              />
            ))}
          </ul>
        )}
      </div>
      </div>

      <div className="shrink-0 space-y-2 border-t border-[color:var(--pos-borde)] p-4">
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between"><dt className="text-[color:var(--pos-secundario)]">Subtotal</dt><dd className="tabular-nums">{formatPrecio(subtotal)}</dd></div>
          {datos.servicio === 'domicilio' && <div className="flex justify-between"><dt className="text-[color:var(--pos-secundario)]">Domicilio</dt><dd className="tabular-nums">{formatPrecio(domicilio)}</dd></div>}
          <FilaDescuento descuento={descuento} ajustando={ajustando} monto={montoAjuste} maximo={subtotal + domicilio}
            onAbrir={() => { setMontoAjuste(descuento > 0 ? String(descuento) : ''); setAjustando(true); }}
            onMonto={setMontoAjuste}
            onAplicar={() => { onDescuento(Math.min(Number(montoAjuste) || 0, subtotal + domicilio)); setAjustando(false); }}
            onCancelar={() => setAjustando(false)}
            onQuitar={() => { onDescuento(0); setAjustando(false); }} />
          {descuentoPuntos > 0 && <div className="flex justify-between"><dt className="text-[color:var(--pos-secundario)]">Puntos canjeados</dt><dd className="tabular-nums text-[color:var(--pos-primario)]">− {formatPrecio(descuentoPuntos)}</dd></div>}
          <div className="flex items-end justify-between pt-1"><dt className="font-bold">Total</dt><dd className="text-3xl font-bold tabular-nums">{formatPrecio(total)}</dd></div>
        </dl>
        {puedeCanjear && saldo && (
          <label className="flex min-h-9 items-center gap-2 text-xs">
            <input type="checkbox" className="h-5 w-5 accent-[var(--pos-primario)]" checked={datos.usarPuntos} onChange={(e) => onCambioDatos({ usarPuntos: e.target.checked })} />
            Canjear puntos ({saldo.puntos} disponibles; el API calcula el descuento al cobrar)
          </label>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={falta !== null && lineas.length === 0} onClick={guardar} className="min-h-11 rounded-lg border border-[color:var(--pos-borde)] text-sm font-semibold text-[color:var(--pos-texto)] hover:bg-[color:var(--pos-fondo)] disabled:opacity-50">{guardado ? 'Guardado ✓' : 'Guardar'}</button>
          <button type="button" disabled={falta !== null} onClick={onEnviarCocina} className="min-h-11 rounded-lg border border-[color:var(--pos-borde)] text-sm font-semibold text-[color:var(--pos-texto)] hover:bg-[color:var(--pos-fondo)] disabled:opacity-50">Enviar a cocina</button>
        </div>
        <button
          type="button"
          disabled={falta !== null}
          onClick={onCobrar}
          className="min-h-14 w-full rounded-xl bg-[color:var(--pos-primario)] text-base font-bold text-white transition-colors hover:bg-[color:var(--pos-primario-hover)] disabled:bg-[color:var(--pos-desactivado)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--pos-primario)]"
        >
          {falta ?? `Cobrar ${formatPrecio(total)}`}
        </button>
      </div>
    </aside>
  );
}
