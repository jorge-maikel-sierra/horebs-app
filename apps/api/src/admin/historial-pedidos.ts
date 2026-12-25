import type { SupabaseClient } from '@supabase/supabase-js';
import { Logger } from '@nestjs/common';
import type {
  EditarPedidoInput,
  FilaPedidoParaEditar,
} from './pedidos-admin.tipos';

const logger = new Logger('HistorialPedidos');

export type CambioDeCampo = { de: unknown; a: unknown };

export interface EntradaHistorial {
  pedidoId: string;
  /** null: lo hizo el sistema (por ejemplo, la asignación automática). */
  usuarioId: string | null;
  accion: string;
  cambios: Record<string, CambioDeCampo>;
}

type Registro = Record<string, CambioDeCampo>;

function cambiosDeCampos(
  actual: FilaPedidoParaEditar,
  cambios: EditarPedidoInput,
): Registro {
  const registro: Registro = {};
  if (cambios.estado !== undefined && cambios.estado !== actual.estado) {
    registro.estado = { de: actual.estado, a: cambios.estado };
  }
  if (
    cambios.metodo_pago !== undefined &&
    cambios.metodo_pago !== actual.metodo_pago
  ) {
    registro.metodo_pago = { de: actual.metodo_pago, a: cambios.metodo_pago };
  }
  if (cambios.cobrado) registro.cobrado = { de: false, a: true };
  return registro;
}

function cambiosDeLineas(
  actual: FilaPedidoParaEditar,
  items: NonNullable<EditarPedidoInput['items']>,
  totalNuevo: number | undefined,
): Registro {
  return {
    items: { de: actual.items_pedido?.length ?? 0, a: items.length },
    total: { de: actual.total, a: totalNuevo ?? actual.total },
  };
}

function nombreDeAccion(campos: string[], estado: string | undefined): string {
  if (campos.length !== 1 || campos[0] !== 'estado') return 'edicion';
  return estado === 'cancelado' ? 'cancelar' : 'estado';
}

/**
 * Qué cambió una edición del panel frente al pedido guardado. null cuando no
 * cambió nada (repetir el mismo estado por doble toque no se anota).
 */
export function cambiosDeEdicion(
  actual: FilaPedidoParaEditar,
  cambios: EditarPedidoInput,
  totalNuevo: number | undefined,
): Omit<EntradaHistorial, 'pedidoId' | 'usuarioId'> | null {
  const registro = cambiosDeCampos(actual, cambios);
  if (cambios.items !== undefined) {
    Object.assign(registro, cambiosDeLineas(actual, cambios.items, totalNuevo));
  }
  const campos = Object.keys(registro);
  if (campos.length === 0) return null;
  return {
    accion: nombreDeAccion(campos, cambios.estado),
    cambios: registro,
  };
}

/**
 * Anota quién cambió un pedido. Un fallo al anotar no deshace el cambio ya
 * hecho: se deja en el log y nunca lanza.
 */
export async function registrarCambioPedido(
  client: SupabaseClient,
  entrada: EntradaHistorial,
): Promise<void> {
  const { error } = await client.from('pedidos_historial').insert({
    pedido_id: entrada.pedidoId,
    usuario_id: entrada.usuarioId,
    accion: entrada.accion,
    cambios: entrada.cambios,
  });
  if (error) {
    logger.error(
      `No se pudo anotar ${entrada.accion} del pedido ${entrada.pedidoId}: ${error.message}`,
    );
  }
}
