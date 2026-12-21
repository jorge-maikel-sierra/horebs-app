import { Injectable } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PuntosService } from '../clientes/puntos.service';
import { errorDeBase } from '../common/error-de-base';
import { InventarioService } from '../inventario/inventario.service';
import { SupabaseService } from '../supabase/supabase.service';
import { AvisosVentaService } from './avisos-venta.service';
import { calcularItemsVenta } from './calcular-items-venta';
import { dividirPago } from '../common/metodos-pago';
import { itemsConVariante } from './items-stock';
import type {
  CrearVentaInput,
  FilaClienteVenta,
  FilaPedidoVenta,
  ItemVentaCalculado,
  VentaDto,
} from './pedidos-admin.tipos';
import {
  armarVentaDto,
  costoDomicilioDeVenta,
  datosClienteDeVenta,
  descuentoManualDeVenta,
  notasConDescuento,
  validarVenta,
  type CanjeDeVenta,
  type DatosClienteVenta,
} from './venta-reglas';

const CLIENTE_SELECT =
  'id, nombre, apellido, telefono, correo, cedula, ciudad, departamento';
const PEDIDO_VENTA_SELECT =
  'id, modalidad, direccion_entrega, costo_domicilio, metodo_pago, total, created_at, origen_venta';
const SIN_CANJE: CanjeDeVenta = { puntos: 0, descuento: 0 };

/** Lo que `registrarPedido` necesita para insertar el pedido de la venta. */
interface PedidoPorRegistrar {
  input: CrearVentaInput;
  clienteId: string;
  costoDomicilio: number;
  total: number;
  canje: CanjeDeVenta;
  descuentoManual: number;
  registradoPor: string;
}

/** Venta de mostrador (POS): cliente, pedido, ítems, stock, puntos y avisos. */
/** A dónde va la venta: dirección si es domicilio, mesa si se come en el local. */
function destinoDeVenta(input: CrearVentaInput): {
  direccion_entrega: string | null;
  mesa: string | null;
} {
  return {
    direccion_entrega:
      input.modalidad === 'domicilio'
        ? (input.direccion_entrega ?? null)
        : null,
    mesa: input.modalidad === 'local' ? (input.mesa ?? null) : null,
  };
}

/**
 * Un domicilio del POS sale 'confirmado': 'entregado' lo sacaba del panel de
 * domicilios y no se podía asignar a un domiciliario. Local y para llevar
 * siguen entregándose en el momento.
 */
function estadoInicialDeVenta(input: CrearVentaInput): string {
  if (input.estado) return input.estado;
  if (input.por_cobrar || input.modalidad === 'domicilio') return 'confirmado';
  return 'entregado';
}

@Injectable()
export class VentasService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly inventario: InventarioService,
    private readonly puntos: PuntosService,
    private readonly avisos: AvisosVentaService,
  ) {}

  async crearVenta(
    input: CrearVentaInput,
    registradoPor: string,
  ): Promise<VentaDto> {
    validarVenta(input);
    const costoDomicilio = costoDomicilioDeVenta(input);

    const client = this.supabase.getClient();
    const { itemsCalculados, descuentoManual, subtotal } =
      await this.calcularSubtotal(client, input, costoDomicilio);

    const datosCliente = datosClienteDeVenta(input.cliente);
    const cliente = await this.guardarCliente(client, datosCliente);

    // Sin teléfono no hay forma de reconocer al mismo cliente en la próxima
    // visita: esa venta no puede acumular ni canjear puntos.
    // Una venta por cobrar tampoco: los puntos se mueven cuando entra la plata.
    const reconocible = Boolean(datosCliente.telefono) && !input.por_cobrar;
    const canje = await this.calcularCanje(cliente.id, subtotal, {
      quiereUsar: reconocible && Boolean(input.usar_puntos),
    });
    const total = subtotal - canje.descuento;

    const pedido = await this.registrarPedido(client, {
      input,
      clienteId: cliente.id,
      costoDomicilio,
      total,
      canje,
      descuentoManual,
      registradoPor,
    });
    await this.registrarItems(client, pedido.id, itemsCalculados);
    await this.inventario.descontarPorVentaSeguro(
      itemsConVariante(itemsCalculados),
      pedido.id,
      registradoPor,
      input.modalidad,
    );

    const puntosGanados = reconocible
      ? await this.moverPuntos(cliente.id, pedido.id, { canje, total })
      : 0;
    this.avisos.avisar({
      pedido,
      cliente,
      items: itemsCalculados,
      notas: notasConDescuento(input.notas, descuentoManual),
    });

    return armarVentaDto({
      pedido,
      cliente,
      items: itemsCalculados,
      canje,
      puntosGanados,
    });
  }

  /** Ítems con su precio de Supabase, el descuento manual y lo que queda por cobrar. */
  private async calcularSubtotal(
    client: SupabaseClient,
    input: CrearVentaInput,
    costoDomicilio: number,
  ): Promise<{
    itemsCalculados: ItemVentaCalculado[];
    descuentoManual: number;
    subtotal: number;
  }> {
    const { itemsCalculados, total } = await calcularItemsVenta(
      client,
      input.items,
    );
    const bruto = total + costoDomicilio;
    const descuentoManual = descuentoManualDeVenta(input, bruto);
    return {
      itemsCalculados,
      descuentoManual,
      subtotal: bruto - descuentoManual,
    };
  }

  /**
   * A diferencia de los pedidos web, una venta sin teléfono no se puede
   * "upsertear": cada visita sin teléfono queda como su propio registro, y
   * está bien para una venta rápida de local.
   */
  private async guardarCliente(
    client: SupabaseClient,
    datos: DatosClienteVenta,
  ): Promise<FilaClienteVenta> {
    const { telefono, ...base } = datos;
    const tabla = client.from('clientes');
    const consulta = telefono
      ? tabla.upsert({ ...base, telefono }, { onConflict: 'telefono' })
      : tabla.insert(base);
    const { data, error } = await consulta
      .select(CLIENTE_SELECT)
      .single<FilaClienteVenta>();
    if (error) throw errorDeBase(error);
    return data;
  }

  private async calcularCanje(
    clienteId: string,
    subtotal: number,
    opciones: { quiereUsar: boolean },
  ): Promise<CanjeDeVenta> {
    if (!opciones.quiereUsar) return SIN_CANJE;
    return this.puntos.calcularCanjeMaximo(clienteId, subtotal);
  }

  private async registrarPedido(
    client: SupabaseClient,
    venta: PedidoPorRegistrar,
  ): Promise<FilaPedidoVenta> {
    const { input, canje } = venta;
    const { data, error } = await client
      .from('pedidos')
      .insert({
        cliente_id: venta.clienteId,
        modalidad: input.modalidad,
        ...destinoDeVenta(input),
        costo_domicilio: venta.costoDomicilio,
        metodo_pago: input.metodo_pago,
        ...dividirPago(input.metodo_pago, venta.total, input.pago_efectivo),
        estado: estadoInicialDeVenta(input),
        pago_estado: input.por_cobrar ? 'pendiente' : 'no_aplica',
        canal: 'pos',
        registrado_por: venta.registradoPor,
        total: venta.total,
        notas: notasConDescuento(input.notas, venta.descuentoManual),
        origen_venta: input.origen ?? null,
        origen_campana_id: input.origen_campana_id ?? null,
        campana_mensajeria_id: input.campana_mensajeria_id ?? null,
        puntos_canjeados: canje.puntos,
        descuento_puntos: canje.descuento,
      })
      .select(PEDIDO_VENTA_SELECT)
      .single<FilaPedidoVenta>();
    if (error) throw errorDeBase(error);
    return data;
  }

  private async registrarItems(
    client: SupabaseClient,
    pedidoId: string,
    items: ItemVentaCalculado[],
  ): Promise<void> {
    const { error } = await client.from('items_pedido').insert(
      items.map((i) => ({
        pedido_id: pedidoId,
        variante_id: i.variante_id,
        ...(i.variante_mitad_id
          ? { variante_mitad_id: i.variante_mitad_id }
          : {}),
        nombre_personalizado: i.nombre_personalizado,
        cantidad: i.cantidad,
        precio_unitario: i.precio_unitario,
        subtotal: i.subtotal,
      })),
    );
    if (error) throw errorDeBase(error);
  }

  /**
   * Descuenta el canje (si falla, el pedido queda marcado para revisión a
   * mano) y otorga los puntos ganados. Devuelve los puntos ganados.
   */
  private async moverPuntos(
    clienteId: string,
    pedidoId: string,
    venta: { canje: CanjeDeVenta; total: number },
  ): Promise<number> {
    if (venta.canje.puntos > 0) {
      try {
        await this.puntos.registrarCanje(
          clienteId,
          venta.canje.puntos,
          pedidoId,
        );
      } catch (err) {
        await this.puntos.marcarCanjePendiente(
          pedidoId,
          (err as Error).message,
        );
      }
    }
    return this.puntos.otorgarPuntosPorCompraSeguro(
      clienteId,
      venta.total,
      pedidoId,
    );
  }
}
