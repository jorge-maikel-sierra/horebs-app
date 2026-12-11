'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import { esPizza, type Categoria, type Producto } from '@/lib/pos/catalogo';
import { DEMO_CATEGORIAS, DEMO_PRODUCTOS, DEMO_TURNO } from '@/lib/pos/demo-datos';
import { armarItemsVenta, nombreDeMesa, subtotal as sumarSubtotal, type LineaPizza } from '@/lib/pos/pedido';
import { usePedidoPos } from '@/lib/pos/use-pedido';
import { camposCampana } from '@/components/pos/SelectorCampana';
import type { TurnoDto } from '@/lib/pos/turno';
import ModalBase from '@/components/ModalBase';
import EstacionShell from '@/components/pos/estacion/EstacionShell';
import CatalogoPos from '@/components/pos/estacion/CatalogoPos';
import ConfiguradorPizza, { ElegirVariante } from '@/components/pos/estacion/ConfiguradorPizza';
import CarritoPos, { type SaldoPuntos } from '@/components/pos/estacion/CarritoPos';
import ModalCobro, { type PagoConfirmado } from '@/components/pos/estacion/ModalCobro';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
const ETIQUETA_MEDIO: Record<string, string> = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', nequi: 'Nequi', daviplata: 'Daviplata', transferencia: 'Transferencia' };

type Resultado = { total: number; puntos_ganados?: number; cambio: number; medio: string; aCocina: boolean; demo?: boolean; sinCocina?: boolean; porCobrar?: boolean };

export default function EstacionPos({ demo = false, embebido = false }: { demo?: boolean; embebido?: boolean }) {
  const pedido = usePedidoPos();
  const { lineas, datos, politica } = pedido;
  const [productos, setProductos] = useState<Producto[]>(demo ? DEMO_PRODUCTOS : []);
  const [categorias, setCategorias] = useState<Categoria[]>(demo ? DEMO_CATEGORIAS : []);
  const [cargando, setCargando] = useState(!demo);
  const [errorCatalogo, setErrorCatalogo] = useState<string | null>(null);
  const [turno, setTurno] = useState<TurnoDto | null>(demo ? DEMO_TURNO : null);
  const [cargandoTurno, setCargandoTurno] = useState(!demo);
  const [montoInicial, setMontoInicial] = useState('');
  const [errorTurno, setErrorTurno] = useState<string | null>(null);
  const [configurando, setConfigurando] = useState<{ producto: Producto; editar?: LineaPizza } | null>(null);
  const [eligiendo, setEligiendo] = useState<Producto | null>(null);
  const [cobrando, setCobrando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorCobro, setErrorCobro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [saldo, setSaldo] = useState<SaldoPuntos | null>(null);
  const [confirmarVaciar, setConfirmarVaciar] = useState(false);
  // Doble clic: el estado `enviando` llega tarde; la referencia bloquea al instante.
  const enVuelo = useRef(false);

  useEffect(() => {
    if (demo) return;
    Promise.all([
      fetch(`${API}/catalogo/categorias`).then((r) => r.json() as Promise<Categoria[]>),
      fetch(`${API}/catalogo/productos`).then((r) => r.json() as Promise<Producto[]>),
    ])
      .then(([c, p]) => { setCategorias(c); setProductos(p); })
      .catch(() => setErrorCatalogo('No se pudo cargar el catálogo. Revisa la conexión y recarga.'))
      .finally(() => setCargando(false));
  }, [demo]);

  useEffect(() => {
    if (demo) return;
    adminFetch('/turnos/actual')
      .then(async (res) => {
        if (res.ok) setTurno(((await res.json()) as { turno: TurnoDto | null }).turno);
      })
      .finally(() => setCargandoTurno(false));
  }, [demo]);

  async function abrirCaja(e: FormEvent) {
    e.preventDefault();
    setErrorTurno(null);
    const monto = Number(montoInicial);
    if (!Number.isFinite(monto) || monto < 0 || montoInicial === '') return setErrorTurno('Ingresa la base inicial (puede ser 0).');
    if (demo) return setTurno(DEMO_TURNO);
    const res = await adminFetch('/turnos', { method: 'POST', body: JSON.stringify({ monto_inicial: monto }) });
    if (!res.ok) return setErrorTurno(await leerErrorApi(res, 'No se pudo abrir la caja.'));
    setTurno((await res.json()) as TurnoDto);
  }

  const sub = useMemo(() => sumarSubtotal(lineas, productos, politica), [lineas, productos, politica]);
  const domicilio = datos.servicio === 'domicilio' ? datos.costoDomicilio : 0;
  const descuento = Math.min(Math.max(0, datos.descuento ?? 0), sub + domicilio);
  const total = sub + domicilio - descuento;

  function elegirProducto(p: Producto) {
    if (esPizza(p)) setConfigurando({ producto: p });
    else setEligiendo(p);
  }

  function editarLinea(id: string) {
    const l = lineas.find((x) => x.id === id);
    if (l?.tipo !== 'pizza') return;
    const p = productos.find((x) => x.id === l.sabor1Id);
    if (p) setConfigurando({ producto: p, editar: l });
  }

  function textoServicio(): string[] {
    const t: string[] = [];
    if (datos.servicio === 'mesa' && datos.mesa.trim()) t.push(`MESA ${datos.mesa.trim()}`);
    if (datos.servicio === 'recoger') t.push(`RECOGER${datos.horaEstimada.trim() ? ` ${datos.horaEstimada.trim()}` : ''}`);
    if (datos.servicio === 'domicilio') t.push(`DOMICILIO${datos.barrio.trim() ? ` · ${datos.barrio.trim()}` : ''}${datos.referencias.trim() ? ` · ${datos.referencias.trim()}` : ''}`);
    return t;
  }

  function enviarSinCobrar() {
    setErrorCobro(null);
    void confirmarCobro({ medio: 'efectivo', recibido: 0, referencia: '', aCocina: true, porCobrar: true });
  }

  async function confirmarCobro(pago: PagoConfirmado) {
    if (enVuelo.current) return;
    enVuelo.current = true;
    setEnviando(true);
    setErrorCobro(null);
    try {
      const { items, notas } = armarItemsVenta(lineas, productos, politica);
      const notasVenta = [
        ...textoServicio(),
        pago.medio === 'nequi' || pago.medio === 'daviplata' ? `Pago ${ETIQUETA_MEDIO[pago.medio]}` : '',
        pago.referencia ? `Ref. ${pago.referencia}` : '',
        notas ?? '',
      ].filter(Boolean).join('\n').slice(0, 1000);
      const domicilioDireccion = [datos.direccion.trim(), datos.barrio.trim()].filter(Boolean).join(', ');
      if (demo) {
        // Demostración: nada se envía al API; se simula la respuesta de la venta.
        const totalDemo = items.reduce((a, i) => a + i.cantidad * i.precio_unitario, 0) + domicilio;
        setResultado({ total: totalDemo, cambio: Math.max(0, pago.recibido - totalDemo), medio: pago.medio, aCocina: pago.aCocina, demo: true, porCobrar: pago.porCobrar });
        setCobrando(false);
        pedido.vaciar();
        return;
      }
      const cuerpo = (conEstado: boolean, conMesa = true) =>
        JSON.stringify({
          cliente: { nombre: datos.nombre.trim() || 'Cliente ocasional', telefono: datos.telefono.trim() || undefined },
          modalidad: datos.servicio === 'mesa' ? 'local' : datos.servicio === 'recoger' ? 'retiro' : 'domicilio',
          direccion_entrega: datos.servicio === 'domicilio' ? domicilioDireccion : undefined,
          mesa: conMesa && datos.servicio === 'mesa' && datos.mesa.trim() ? nombreDeMesa(datos.mesa) : undefined,
          costo_domicilio: datos.servicio === 'domicilio' ? datos.costoDomicilio : undefined,
          // El API solo conoce efectivo/transferencia/tarjeta: Nequi y Daviplata son transferencias.
          metodo_pago: pago.medio === 'nequi' || pago.medio === 'daviplata' ? 'transferencia' : pago.medio,
          estado: conEstado ? 'confirmado' : undefined,
          notas: notasVenta || undefined,
          origen: datos.origen,
          ...camposCampana(datos.campanaId),
          items,
          usar_puntos: pago.porCobrar ? undefined : datos.usarPuntos,
          descuento: descuento > 0 ? descuento : undefined,
          por_cobrar: pago.porCobrar ? true : undefined,
        });
      const enviar = (conEstado: boolean, conMesa = true) => adminFetch('/admin/ventas', { method: 'POST', body: cuerpo(conEstado, conMesa) });
      let res = await enviar(pago.aCocina);
      // API sin el campo `mesa` todavía: se reintenta sin él (la mesa queda en las notas).
      if (res.status === 400 && (await res.clone().text()).includes('mesa')) res = await enviar(pago.aCocina, false);
      let aCocina = pago.aCocina;
      // API todavía sin el campo `estado` (deploy pendiente): la validación lo
      // rechaza antes de escribir nada, así que es seguro reintentar sin él y avisar.
      if (aCocina && !pago.porCobrar && res.status === 400 && (await res.clone().text()).includes('estado')) {
        aCocina = false;
        res = await enviar(false, false);
      }
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo registrar la venta.'));
      const venta = (await res.json()) as { total: number; puntos_ganados?: number };
      setResultado({ total: venta.total, puntos_ganados: venta.puntos_ganados, cambio: Math.max(0, pago.recibido - venta.total), medio: pago.medio, aCocina, sinCocina: pago.aCocina && !aCocina, porCobrar: pago.porCobrar });
      setCobrando(false);
      setSaldo(null);
      pedido.vaciar();
    } catch (err) {
      setErrorCobro(err instanceof Error ? err.message : 'No se pudo registrar la venta.');
    } finally {
      enVuelo.current = false;
      setEnviando(false);
    }
  }

  return (
    <EstacionShell embebido={embebido} titulo={demo ? 'Punto de venta · DEMOSTRACIÓN' : 'Punto de venta'} turno={turno}>
      {demo && (
        <div role="note" className="shrink-0 bg-[color:var(--pos-aviso-suave)] px-4 py-2 text-sm font-semibold text-[color:var(--pos-aviso)]">
          Modo demostración: el catálogo es una copia y nada se guarda ni se cobra.
        </div>
      )}
      {!cobrando && errorCobro && (
        <div role="alert" className="flex shrink-0 items-center justify-between gap-3 bg-[color:var(--pos-error-suave)] px-4 py-2 text-sm font-semibold text-[color:var(--pos-error)]">
          <span>{errorCobro}</span>
          <button type="button" onClick={() => setErrorCobro(null)} className="min-h-9 rounded-lg px-3 hover:bg-white/60">Cerrar</button>
        </div>
      )}
      {pedido.recuperado && (
        <div role="status" className="flex shrink-0 items-center justify-between gap-3 bg-[color:var(--pos-aviso-suave)] px-4 py-2 text-sm text-[color:var(--pos-aviso)]">
          <span>Recuperamos el pedido que dejaste a medias.</span>
          <button type="button" onClick={pedido.descartarAviso} className="min-h-9 rounded-lg px-3 font-semibold hover:bg-white/60">Entendido</button>
        </div>
      )}
      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <CatalogoPos productos={productos} categorias={categorias} cargando={cargando} error={errorCatalogo} onElegir={elegirProducto} onNuevoPedido={() => (lineas.length ? setConfirmarVaciar(true) : pedido.vaciar())} />
        <div className="hidden h-full min-h-0 md:block">
          <CarritoPos
            lineas={lineas} catalogo={productos} politica={politica} datos={datos}
            subtotal={sub} domicilio={domicilio} descuentoPuntos={0} total={total}
            saldo={saldo} turnoAbierto={Boolean(turno)}
            onCambioDatos={pedido.editarDatos} onSaldo={setSaldo} demo={demo}
            onMas={(id) => pedido.cambiarCantidad(id, 1)} onMenos={(id) => pedido.cambiarCantidad(id, -1)}
            onDuplicar={pedido.duplicar} onEliminar={pedido.eliminar} onEditar={editarLinea}
            onCobrar={() => { setErrorCobro(null); setCobrando(true); }}
            onEnviarCocina={enviarSinCobrar} descuento={descuento} onDescuento={(n) => pedido.editarDatos({ descuento: n })}
            onVaciar={() => setConfirmarVaciar(true)}
          />
        </div>
      </div>

      {/* Móvil: el pedido vive en un cajón y el total queda siempre a un toque. */}
      <MovilCarrito total={total} cantidad={lineas.reduce((a, l) => a + l.cantidad, 0)}>
        <CarritoPos
          lineas={lineas} catalogo={productos} politica={politica} datos={datos}
          subtotal={sub} domicilio={domicilio} descuentoPuntos={0} total={total}
          saldo={saldo} turnoAbierto={Boolean(turno)}
          onCambioDatos={pedido.editarDatos} onSaldo={setSaldo} demo={demo}
          onMas={(id) => pedido.cambiarCantidad(id, 1)} onMenos={(id) => pedido.cambiarCantidad(id, -1)}
          onDuplicar={pedido.duplicar} onEliminar={pedido.eliminar} onEditar={editarLinea}
          onCobrar={() => { setErrorCobro(null); setCobrando(true); }}
            onEnviarCocina={enviarSinCobrar} descuento={descuento} onDescuento={(n) => pedido.editarDatos({ descuento: n })}
          onVaciar={() => setConfirmarVaciar(true)}
        />
      </MovilCarrito>

      {configurando && (
        <ConfiguradorPizza
          pizza={configurando.producto} catalogo={productos} politica={politica} inicial={configurando.editar}
          onCancelar={() => setConfigurando(null)}
          onGuardar={(l) => {
            if (configurando.editar) pedido.reemplazarPizza(configurando.editar.id, l);
            else pedido.agregarPizza(l);
            setConfigurando(null);
          }}
        />
      )}
      {eligiendo && (
        <ElegirVariante
          producto={eligiendo} onCancelar={() => setEligiendo(null)}
          onElegir={(varianteId, varianteNombre, precio) => {
            pedido.agregarSimple({ productoId: eligiendo.id, varianteId, nombre: eligiendo.nombre, varianteNombre, precio });
            setEligiendo(null);
          }}
        />
      )}
      {cobrando && <ModalCobro total={total} enviando={enviando} error={errorCobro} onConfirmar={confirmarCobro} onCerrar={() => setCobrando(false)} />}

      {confirmarVaciar && (
        <ModalBase titulo="¿Descartar el pedido?" ancho="sm" onCerrar={() => setConfirmarVaciar(false)}
          pie={<div className="flex w-full gap-2"><button type="button" onClick={() => setConfirmarVaciar(false)} className="min-h-12 flex-1 rounded-lg border border-[color:var(--pos-borde)] font-semibold">Seguir editando</button><button type="button" onClick={() => { pedido.vaciar(); setSaldo(null); setConfirmarVaciar(false); }} className="min-h-12 flex-1 rounded-lg bg-[color:var(--pos-error)] font-bold text-white">Descartar</button></div>}>
          <p className="text-sm text-[color:var(--pos-secundario)]">Se borran los productos y los datos del cliente de este pedido. No se puede deshacer.</p>
        </ModalBase>
      )}

      {resultado && (
        <ModalBase titulo={resultado.demo ? 'Venta simulada (demostración)' : resultado.porCobrar ? 'Enviada a cocina' : 'Venta registrada'} ancho="sm" onCerrar={() => setResultado(null)}
          pie={<button type="button" onClick={() => setResultado(null)} className="min-h-12 w-full rounded-xl bg-[color:var(--pos-primario)] font-bold text-white">Nueva venta</button>}>
          <div className="space-y-1 text-center">
            <p className="text-4xl font-bold tabular-nums">{formatPrecio(resultado.total)}</p>
            {resultado.porCobrar ? (
              <p className="text-sm font-semibold text-[color:var(--pos-aviso)]">Por cobrar: la caja la cuenta cuando la cobres desde Pedidos.</p>
            ) : (
              <p className="text-sm text-[color:var(--pos-secundario)]">{ETIQUETA_MEDIO[resultado.medio]}{resultado.aCocina ? ' · enviada a cocina' : ''}</p>
            )}
            {resultado.medio === 'efectivo' && !resultado.porCobrar && <p className="text-lg font-bold text-success-700">Cambio: {formatPrecio(resultado.cambio)}</p>}
            {resultado.sinCocina && <p role="alert" className="text-sm font-semibold text-[color:var(--pos-error)]">La venta quedó registrada, pero NO se envió a cocina: el API todavía no está actualizado. Avisa a cocina de palabra.</p>}
            {resultado.puntos_ganados ? <p className="text-sm">El cliente ganó {resultado.puntos_ganados} puntos.</p> : null}
          </div>
        </ModalBase>
      )}

      {!cargandoTurno && !turno && (
        <ModalBase titulo="Abrir caja" subtitulo="Registra la base inicial para empezar a vender." ancho="sm" cerrarConFondo={false} onCerrar={() => undefined}
          pie={<button form="abrir-caja" type="submit" className="min-h-12 w-full rounded-xl bg-[color:var(--pos-primario)] font-bold text-white">Abrir caja</button>}>
          <form id="abrir-caja" onSubmit={abrirCaja} className="space-y-2">
            <label className="block text-sm font-semibold">Base inicial en efectivo
              <input inputMode="numeric" autoFocus value={montoInicial} onChange={(e) => setMontoInicial(e.target.value.replace(/\D/g, ''))} className="mt-1 h-12 w-full rounded-lg border border-[color:var(--pos-borde)] px-3 text-lg font-bold" placeholder="0" />
            </label>
            {errorTurno && <p role="alert" className="text-sm text-[color:var(--pos-error)]">{errorTurno}</p>}
          </form>
        </ModalBase>
      )}
    </EstacionShell>
  );
}

function MovilCarrito({ total, cantidad, children }: { total: number; cantidad: number; children: React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="md:hidden">
      <button type="button" onClick={() => setAbierto(true)} className="fixed inset-x-3 bottom-3 z-30 flex min-h-14 items-center justify-between rounded-xl bg-[color:var(--pos-primario)] px-4 font-bold text-white shadow-lg">
        <span>Pedido ({cantidad})</span><span className="tabular-nums">{formatPrecio(total)}</span>
      </button>
      {abierto && (
        <div role="dialog" aria-modal="true" aria-label="Pedido activo" className="fixed inset-0 z-50 flex flex-col bg-[color:var(--pos-superficie)]">
          <button type="button" onClick={() => setAbierto(false)} className="min-h-12 bg-[color:var(--pos-lateral)] text-sm font-semibold text-white">← Volver al menú</button>
          <div className="relative min-h-0 flex-1"><div className="absolute inset-0">{children}</div></div>
        </div>
      )}
    </div>
  );
}
