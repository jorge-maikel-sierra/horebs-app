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
import {
  BOTON_PRINCIPAL,
  BOTON_REDONDO,
  BOTON_SECUNDARIO,
  BOTON_TEXTO,
  CAMPO,
} from '@/components/formulario/estilos';
import Segmentado from '@/components/formulario/Segmentado';
import Icono from '@/components/tienda/Icono';
import SelectorCampana from '@/components/pos/SelectorCampana';
import SelectorMesa from './SelectorMesa';

const campo = CAMPO;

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
        <ul className="absolute left-0 right-0 top-12 z-10 overflow-hidden rounded-control shadow-flota bg-superficie">
          {visibles.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => elegir(c)} className="flex min-h-11 w-full items-center justify-between px-3 text-left text-apoyo hover:bg-relleno">
                <span className="font-semibold">{c.nombre} {c.apellido}</span>
                <span className="text-tinta-2">{c.telefono}</span>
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
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-titular">{nombreLinea(l, catalogo)}</p>
          <p className="text-nota text-tinta-2">
            {l.tipo === 'pizza' ? l.tamano : l.varianteNombre}
            {l.cantidad > 1 && ` · ${formatPrecio(unit)} c/u`}
          </p>
          {mods.map((m) => (
            <p key={m} className="text-nota text-aviso">{m}</p>
          ))}
        </div>
        <p className="shrink-0 text-titular tabular-nums">{formatPrecio(totalLinea(l, catalogo, politica))}</p>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <div className="flex items-center rounded-full bg-relleno" role="group" aria-label="Cantidad">
          <button type="button" className={BOTON_REDONDO} onClick={onMenos} aria-label="Quitar uno">
            <Icono nombre="menos" tamano={18} />
          </button>
          <span className="min-w-6 text-center text-apoyo font-semibold tabular-nums" aria-live="polite">{l.cantidad}</span>
          <button type="button" className={BOTON_REDONDO} onClick={onMas} aria-label="Agregar uno">
            <Icono nombre="mas" tamano={18} />
          </button>
        </div>
        <div className="flex">
          {onEditar && <button type="button" onClick={onEditar} className={BOTON_TEXTO}>Editar</button>}
          <button type="button" onClick={onDuplicar} aria-label="Duplicar" title="Duplicar" className={BOTON_REDONDO}>
            <Icono nombre="copiar" tamano={18} />
          </button>
          <button type="button" onClick={onEliminar} aria-label="Eliminar" title="Eliminar" className={BOTON_REDONDO}>
            <Icono nombre="quitar" tamano={18} />
          </button>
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
          className={CAMPO} />
        <button type="button" onClick={onAplicar} className={BOTON_SECUNDARIO}>Aplicar</button>
        <button type="button" onClick={onCancelar} className={BOTON_TEXTO}>Cancelar</button>
      </div>
    );
  }
  return (
    <div className="flex items-center justify-between">
      <dt className="text-tinta-2">Descuento</dt>
      <dd className="flex items-center gap-2 tabular-nums">
        {descuento > 0 && <span className="text-acento-tinta">− {formatPrecio(descuento)}</span>}
        <button type="button" onClick={onAbrir} className="min-h-11 rounded-md px-2 text-nota font-semibold text-acento-tinta hover:bg-relleno">{descuento > 0 ? 'Cambiar' : 'Agregar'}</button>
        {descuento > 0 && <button type="button" onClick={onQuitar} className="min-h-11 rounded-md px-2 text-nota font-semibold text-peligro hover:bg-peligro-suave">Quitar</button>}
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
  const [ajustando, setAjustando] = useState(false);
  const [montoAjuste, setMontoAjuste] = useState('');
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
    <aside aria-label="Pedido activo" className="flex h-full min-h-0 w-full flex-col bg-superficie">
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="flex min-h-11 items-center justify-between">
          <h2 className="text-titulo-hoja">Pedido</h2>
          {lineas.length > 0 && (
            <button type="button" onClick={onVaciar} className={`${BOTON_TEXTO} -mr-3`}>
              Vaciar
            </button>
          )}
        </div>
        <div className="mt-2">
          <Segmentado
            unaFilaEnMovil
            etiqueta="Tipo de servicio"
            valor={datos.servicio}
            onCambiar={(servicio) => onCambioDatos({ servicio })}
            opciones={SERVICIOS.map((s) => ({ valor: s.id, texto: s.etiqueta }))}
          />
        </div>

        {lineas.length === 0 ? (
          <p className="py-10 text-center text-apoyo text-tinta-2">Toca un producto para agregarlo.</p>
        ) : (
          <ul className="divide-y divide-linea">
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

        <div className="space-y-3 border-t border-linea pt-4">
        {datos.servicio === 'mesa' && (
          <SelectorMesa valor={datos.mesa} onCambio={(mesa) => onCambioDatos({ mesa })} campo={campo} demo={demo} />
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
              <label className="flex items-center gap-2 text-nota text-tinta-2">
                Domicilio $
                <input aria-label="Costo del domicilio" inputMode="numeric" className={campo} value={datos.costoDomicilio} onChange={(e) => onCambioDatos({ costoDomicilio: Number(e.target.value.replace(/\D/g, '')) })} />
              </label>
            </div>
            <input aria-label="Referencias" className={campo} placeholder="Referencias (casa blanca, esquina…)" value={datos.referencias} onChange={(e) => onCambioDatos({ referencias: e.target.value })} maxLength={120} />
          </div>
        )}
        <details className="text-apoyo">
          <summary className="flex min-h-11 cursor-pointer items-center text-apoyo text-acento-tinta select-none">Origen: {ORIGENES.find((o) => o.valor === datos.origen)?.etiqueta}</summary>
          <div className="space-y-2 pt-2">
            <select aria-label="Origen de la venta" className={campo} value={datos.origen} onChange={(e) => onCambioDatos({ origen: e.target.value, campanaId: null })}>
              {ORIGENES.map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}
            </select>
            {!demo && <SelectorCampana valor={datos.campanaId} origen={datos.origen as never} onCambio={(c) => onCambioDatos({ campanaId: c })} />}
          </div>
        </details>
        </div>
      </div>

      <div className="shrink-0 space-y-2 border-t border-linea p-4">
        <dl className="space-y-1 text-apoyo">
          <div className="flex justify-between"><dt className="text-tinta-2">Subtotal</dt><dd className="tabular-nums">{formatPrecio(subtotal)}</dd></div>
          {datos.servicio === 'domicilio' && <div className="flex justify-between"><dt className="text-tinta-2">Domicilio</dt><dd className="tabular-nums">{formatPrecio(domicilio)}</dd></div>}
          <FilaDescuento descuento={descuento} ajustando={ajustando} monto={montoAjuste} maximo={subtotal + domicilio}
            onAbrir={() => { setMontoAjuste(descuento > 0 ? String(descuento) : ''); setAjustando(true); }}
            onMonto={setMontoAjuste}
            onAplicar={() => { onDescuento(Math.min(Number(montoAjuste) || 0, subtotal + domicilio)); setAjustando(false); }}
            onCancelar={() => setAjustando(false)}
            onQuitar={() => { onDescuento(0); setAjustando(false); }} />
          {descuentoPuntos > 0 && <div className="flex justify-between"><dt className="text-tinta-2">Puntos canjeados</dt><dd className="tabular-nums text-acento-tinta">− {formatPrecio(descuentoPuntos)}</dd></div>}
          <div className="flex items-end justify-between pt-1"><dt className="text-titular">Total</dt><dd className="text-titulo-grande tabular-nums">{formatPrecio(total)}</dd></div>
        </dl>
        {puedeCanjear && saldo && (
          <label className="flex min-h-9 items-center gap-2 text-nota">
            <input type="checkbox" className="h-5 w-5 accent-accion" checked={datos.usarPuntos} onChange={(e) => onCambioDatos({ usarPuntos: e.target.checked })} />
            Canjear puntos ({saldo.puntos} disponibles; el descuento se calcula al cobrar)
          </label>
        )}
        <button
          type="button"
          disabled={falta !== null}
          onClick={onCobrar}
          className={`${BOTON_PRINCIPAL} min-h-14 w-full`}
        >
          {falta ?? `Cobrar ${formatPrecio(total)}`}
        </button>
        {lineas.length > 0 && (
          <button type="button" disabled={falta !== null} onClick={onEnviarCocina} className={`${BOTON_SECUNDARIO} w-full`}>
            Enviar a cocina y cobrar después
          </button>
        )}
      </div>
    </aside>
  );
}
