import { cambiosDeEdicion, registrarCambioPedido } from './historial-pedidos';
import type { FilaPedidoParaEditar } from './pedidos-admin.tipos';

const ACTUAL: FilaPedidoParaEditar = {
  id: 'p1',
  costo_domicilio: 5000,
  total: 30000,
  metodo_pago: 'efectivo',
  pago_efectivo: null,
  estado: 'confirmado',
  modalidad: 'domicilio',
  items_pedido: [
    { variante_id: 'v1', variante_mitad_id: null, cantidad: 1 },
    { variante_id: 'v2', variante_mitad_id: null, cantidad: 2 },
  ],
};

describe('cambiosDeEdicion', () => {
  it('anota un cambio de estado con el de antes y el de ahora', () => {
    expect(
      cambiosDeEdicion(ACTUAL, { estado: 'en_preparacion' }, undefined),
    ).toEqual({
      accion: 'estado',
      cambios: { estado: { de: 'confirmado', a: 'en_preparacion' } },
    });
  });

  it('distingue la cancelación', () => {
    expect(
      cambiosDeEdicion(ACTUAL, { estado: 'cancelado' }, undefined)?.accion,
    ).toBe('cancelar');
  });

  it('no anota repetir el mismo estado (doble toque)', () => {
    expect(
      cambiosDeEdicion(ACTUAL, { estado: 'confirmado' }, undefined),
    ).toBeNull();
  });

  it('anota el método de pago y el cobro como una edición', () => {
    const r = cambiosDeEdicion(
      ACTUAL,
      { metodo_pago: 'transferencia', cobrado: true },
      undefined,
    );
    expect(r?.accion).toBe('edicion');
    expect(r?.cambios).toEqual({
      metodo_pago: { de: 'efectivo', a: 'transferencia' },
      cobrado: { de: false, a: true },
    });
  });

  it('anota el cambio de líneas con el total nuevo', () => {
    const r = cambiosDeEdicion(
      ACTUAL,
      { items: [{ variante_id: 'v1', cantidad: 1 }] },
      25000,
    );
    expect(r?.cambios.items).toEqual({ de: 2, a: 1 });
    expect(r?.cambios.total).toEqual({ de: 30000, a: 25000 });
  });
});

describe('registrarCambioPedido', () => {
  it('no lanza si la base falla: el cambio ya se hizo', async () => {
    const insert = jest.fn().mockResolvedValue({ error: { message: 'caída' } });
    const client = { from: jest.fn().mockReturnValue({ insert }) };
    await expect(
      registrarCambioPedido(client as never, {
        pedidoId: 'p1',
        usuarioId: 'u1',
        accion: 'estado',
        cambios: {},
      }),
    ).resolves.toBeUndefined();
    expect(client.from).toHaveBeenCalledWith('pedidos_historial');
    expect(insert).toHaveBeenCalledWith({
      pedido_id: 'p1',
      usuario_id: 'u1',
      accion: 'estado',
      cambios: {},
    });
  });
});
