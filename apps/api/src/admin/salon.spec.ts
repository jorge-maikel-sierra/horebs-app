import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { validarObjeto } from '../common/validacion';
import type { SupabaseService } from '../supabase/supabase.service';
import { ESQUEMA_CANCELAR_SALON, ESQUEMA_PEDIDO_SALON } from './esquemas';
import type { PedidosAdminService } from './pedidos-admin.service';
import {
  mapPedidoSalon,
  ventaDeSalon,
  type FilaPedidoSalon,
} from './salon-reglas';
import { SalonService } from './salon.service';
import type { VentasService } from './ventas.service';

// factura.service es .tsx (react-pdf) y jest no resuelve esa extensión.
jest.mock('../facturas/factura.service', () => ({ FacturaService: class {} }), {
  virtual: true,
});

const FILA: FilaPedidoSalon = {
  id: 'p1',
  mesa: 'Mesa 2',
  estado: 'confirmado',
  pago_estado: 'pendiente',
  notas: 'MESA Mesa 2',
  total: 42_000,
  created_at: '2026-12-17T22:00:00Z',
  registrado_por: 'mesero-1',
  clientes: { nombre: 'Ana' },
  items_pedido: [],
};
const PEDIDO = {
  mesa: 'Mesa 2',
  items: [{ variante_id: 'v-1', cantidad: 1 }],
};

function crear(filas: Record<string, object | null>) {
  const from = (tabla: string) => {
    const fila = new Map(Object.entries(filas)).get(tabla) ?? null;
    const q = {
      select: () => q,
      eq: () => q,
      neq: () => q,
      not: () => q,
      or: () => q,
      order: () => q,
      limit: () => q,
      maybeSingle: () => Promise.resolve({ data: fila, error: null }),
      returns: () => Promise.resolve({ data: fila ? [fila] : [], error: null }),
    };
    return q;
  };
  const crearVenta = jest.fn().mockResolvedValue({ id: 'p1' });
  const editarPedido = jest.fn().mockResolvedValue({});
  const servicio = new SalonService(
    { getClient: () => ({ from }) } as unknown as SupabaseService,
    { crearVenta } as unknown as VentasService,
    { editarPedido } as unknown as PedidosAdminService,
  );
  return { servicio, crearVenta, editarPedido };
}

describe('ventaDeSalon', () => {
  it('arma una venta en el local, a cocina y por cobrar', () => {
    expect(ventaDeSalon({ ...PEDIDO, notas: 'sin cebolla' })).toEqual({
      cliente: { nombre: 'Cliente ocasional' },
      modalidad: 'local',
      mesa: 'Mesa 2',
      notas: 'MESA Mesa 2\nsin cebolla',
      metodo_pago: 'efectivo',
      estado: 'confirmado',
      origen: 'mostrador',
      por_cobrar: true,
      items: PEDIDO.items,
    });
  });

  it.each([
    [{ variante_id: 'v-1', cantidad: 1, precio_unitario: 1 }],
    [{ nombre_personalizado: 'Pizza regalada', cantidad: 1 }],
    [{ cantidad: 1 }],
    [null],
  ])('no admite precio manual ni productos fuera del catálogo: %j', (item) => {
    expect(() => ventaDeSalon({ mesa: 'Mesa 2', items: [item] })).toThrow(
      BadRequestException,
    );
  });
});

describe('SalonService', () => {
  const ABIERTO = { mesas: { id: 'm2' }, turnos: { id: 't1' }, pedidos: FILA };

  it('toma el pedido a nombre de quien lo registra', async () => {
    const { servicio, crearVenta } = crear(ABIERTO);
    const pedido = await servicio.crear(PEDIDO, 'mesero-1');
    expect(crearVenta).toHaveBeenCalledWith(
      expect.objectContaining({ por_cobrar: true }),
      'mesero-1',
    );
    expect(pedido).toMatchObject({ mesa: 'Mesa 2', puede_cancelar: true });
  });

  it('lista los pedidos de las mesas', async () => {
    const { servicio } = crear(ABIERTO);
    await expect(servicio.listar('otro')).resolves.toMatchObject([
      { id: 'p1', por_cobrar: true, puede_cancelar: false },
    ]);
  });

  it('con la caja cerrada es 409 y no registra nada', async () => {
    const { servicio, crearVenta } = crear({ ...ABIERTO, turnos: null });
    await expect(servicio.crear(PEDIDO, 'mesero-1')).rejects.toThrow(
      ConflictException,
    );
    expect(crearVenta).not.toHaveBeenCalled();
  });

  it('una mesa que no existe es 400 y no registra nada', async () => {
    const { servicio, crearVenta } = crear({ ...ABIERTO, mesas: null });
    await expect(servicio.crear(PEDIDO, 'mesero-1')).rejects.toThrow(
      BadRequestException,
    );
    expect(crearVenta).not.toHaveBeenCalled();
  });

  it('cancela su propio pedido si la cocina no ha empezado', async () => {
    const { servicio, editarPedido } = crear(ABIERTO);
    await servicio.cancelar('p1', 'mesero-1');
    expect(editarPedido).toHaveBeenCalledWith(
      'p1',
      { estado: 'cancelado' },
      'mesero-1',
    );
  });

  it.each([
    ['de otra persona', { registrado_por: 'otro' }],
    ['en el horno', { estado: 'en_preparacion' }],
    ['ya cobrado', { pago_estado: 'pagado' }],
  ])('no cancela un pedido %s', async (_caso, cambio) => {
    const { servicio, editarPedido } = crear({
      ...ABIERTO,
      pedidos: { ...FILA, ...cambio },
    });
    await expect(servicio.cancelar('p1', 'mesero-1')).rejects.toThrow(
      ConflictException,
    );
    expect(editarPedido).not.toHaveBeenCalled();
  });

  it('un pedido que no es de mesa es 404', async () => {
    const { servicio } = crear({ ...ABIERTO, pedidos: null });
    await expect(servicio.cancelar('p1', 'mesero-1')).rejects.toThrow(
      NotFoundException,
    );
  });
});

describe('mapPedidoSalon', () => {
  it('del cliente solo sale el nombre', () => {
    const fila = {
      ...FILA,
      clientes: { nombre: 'Ana', telefono: '300', correo: 'a@b.co' },
    };
    const texto = JSON.stringify(mapPedidoSalon(fila, 'x'));
    expect(texto).toContain('Ana');
    expect(texto).not.toContain('300');
    expect(texto).not.toContain('a@b.co');
  });
});

describe('esquemas del salón', () => {
  it('valida el pedido y rechaza campos de la caja', () => {
    expect(validarObjeto(ESQUEMA_PEDIDO_SALON, PEDIDO)).toEqual([]);
    expect(validarObjeto(ESQUEMA_PEDIDO_SALON, { items: [] })).not.toEqual([]);
    for (const extra of [{ descuento: 1 }, { por_cobrar: false }]) {
      expect(
        validarObjeto(ESQUEMA_PEDIDO_SALON, { ...PEDIDO, ...extra }),
      ).not.toEqual([]);
    }
  });

  it('solo admite cancelar', () => {
    const con = (cuerpo: object) =>
      validarObjeto(ESQUEMA_CANCELAR_SALON, cuerpo);
    expect(con({ estado: 'cancelado' })).toEqual([]);
    expect(con({ estado: 'entregado' })).not.toEqual([]);
    expect(con({ estado: 'cancelado', cobrado: true })).not.toEqual([]);
  });
});
