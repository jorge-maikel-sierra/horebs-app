import { ConflictException, NotFoundException } from '@nestjs/common';
import { validarObjeto } from '../common/validacion';
import type { SupabaseService } from '../supabase/supabase.service';
import type { CorreosDomiciliariosService } from './correos-domiciliarios.service';
import { ESQUEMA_ESTADO_REPARTO } from './esquemas';
import type { PedidosAdminService } from './pedidos-admin.service';
import { cobroDe, mapReparto, siguienteEstado } from './repartos-reglas';
import type { FilaReparto } from './repartos-reglas';
import { RepartosService } from './repartos.service';

// factura.service es .tsx (react-pdf) y jest no resuelve esa extensión.
jest.mock('../facturas/factura.service', () => ({ FacturaService: class {} }), {
  virtual: true,
});

const FILA: FilaReparto = {
  id: 'p-1',
  estado: 'en_preparacion',
  direccion_entrega: 'Calle 1 # 2-3',
  metodo_pago: 'efectivo',
  pago_estado: 'no_aplica',
  total: 65000,
  notas: null,
  created_at: '2026-12-17T23:00:00Z',
  programado_para: null,
  clientes: {
    nombre: 'Ana',
    apellido: 'Ruiz',
    telefono: '3001234567',
    direccion: null,
  },
  items_pedido: [
    {
      variante_id: 'v-1',
      cantidad: 1,
      precio_unitario: 60000,
      variantes_producto: {
        nombre: 'Grande',
        productos: { nombre: 'Pizza Hawaiana' },
      },
    },
  ],
};

function crear(fila: FilaReparto | null, domiciliario: object | null) {
  const filtros: unknown[][] = [];
  const consulta: Record<string, unknown> = {
    returns: () => Promise.resolve({ data: fila ? [fila] : [], error: null }),
    maybeSingle: () => Promise.resolve({ data: fila, error: null }),
    eq: (...args: unknown[]) => {
      filtros.push(args);
      return consulta;
    },
  };
  consulta.select = () => consulta;
  consulta.or = () => consulta;
  consulta.order = () => consulta;
  consulta.limit = () => consulta;
  const pedidos = { editarPedido: jest.fn().mockResolvedValue({}) };
  const servicio = new RepartosService(
    {
      getClient: () => ({ from: () => consulta }),
    } as unknown as SupabaseService,
    {
      deUsuario: () => Promise.resolve(domiciliario),
    } as unknown as CorreosDomiciliariosService,
    pedidos as unknown as PedidosAdminService,
  );
  return { servicio, pedidos, filtros };
}

describe('reglas de un reparto', () => {
  it.each([
    ['efectivo', 'no_aplica', 'efectivo'],
    ['efectivo', 'pendiente', 'efectivo'],
    ['efectivo', 'pagado', 'pagado'],
    ['mixto', 'no_aplica', 'efectivo'],
    ['transferencia', 'no_aplica', 'pagado'],
    ['transferencia', 'pendiente', 'pendiente'],
    ['tarjeta', 'rechazado', 'pendiente'],
    ['tarjeta', 'pagado', 'pagado'],
  ])('%s con pago %s se cobra como %s', (metodo_pago, pago_estado, cobro) => {
    expect(cobroDe({ metodo_pago, pago_estado })).toBe(cobro);
  });

  it.each([
    ['pendiente', null],
    ['confirmado', 'en_camino'],
    ['en_preparacion', 'en_camino'],
    ['en_camino', 'entregado'],
    ['entregado', null],
    ['cancelado', null],
  ])('después de %s sigue %s', (estado, siguiente) => {
    expect(siguienteEstado(estado)).toBe(siguiente);
  });

  it('en un pago mixto el domiciliario cobra solo la parte en efectivo', () => {
    expect(
      mapReparto({
        ...FILA,
        metodo_pago: 'mixto',
        pago_efectivo: 20000,
        pago_transferencia: 45000,
      }),
    ).toMatchObject({ cobro: 'efectivo', a_cobrar: 20000, total: 65000 });
  });

  it('lleva lo que hace falta para entregar', () => {
    expect(mapReparto(FILA)).toMatchObject({
      cliente: 'Ana Ruiz',
      telefono: '3001234567',
      direccion: 'Calle 1 # 2-3',
      cobro: 'efectivo',
      total: 65000,
    });
  });
});

describe('RepartosService', () => {
  it('pide solo los domicilios de esa persona', async () => {
    const { servicio, filtros } = crear(FILA, { id: 'd-1' });
    await expect(servicio.listar('u-1')).resolves.toHaveLength(1);
    expect(filtros).toContainEqual(['domiciliario_id', 'd-1']);
  });

  it('una cuenta sin domiciliario es 409 y no lista nada', async () => {
    const { servicio } = crear(FILA, null);
    await expect(servicio.listar('u-1')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('marca el paso que sigue sin tocar el pago', async () => {
    const { servicio, pedidos, filtros } = crear(
      { ...FILA, estado: 'en_camino' },
      { id: 'd-1' },
    );
    const r = await servicio.cambiarEstado('p-1', 'entregado', 'u-1');
    expect(r.estado).toBe('entregado');
    expect(filtros).toContainEqual(['domiciliario_id', 'd-1']);
    expect(pedidos.editarPedido).toHaveBeenCalledWith(
      'p-1',
      { estado: 'entregado' },
      'u-1',
    );
  });

  it('repetir el mismo paso no vuelve a avisarle al cliente', async () => {
    const { servicio, pedidos } = crear(
      { ...FILA, estado: 'entregado' },
      { id: 'd-1' },
    );
    await servicio.cambiarEstado('p-1', 'entregado', 'u-1');
    expect(pedidos.editarPedido).not.toHaveBeenCalled();
  });

  it('un pedido cancelado no se puede entregar', async () => {
    const { servicio, pedidos } = crear(
      { ...FILA, estado: 'cancelado' },
      { id: 'd-1' },
    );
    await expect(
      servicio.cambiarEstado('p-1', 'entregado', 'u-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(pedidos.editarPedido).not.toHaveBeenCalled();
  });

  it('el domicilio de otro es 404', async () => {
    const { servicio } = crear(null, { id: 'd-1' });
    await expect(
      servicio.cambiarEstado('p-1', 'entregado', 'u-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('ESQUEMA_ESTADO_REPARTO', () => {
  it('solo admite en_camino o entregado, sin otros campos', () => {
    const errores = (b: object) => validarObjeto(ESQUEMA_ESTADO_REPARTO, b);
    expect(errores({ estado: 'en_camino' })).toEqual([]);
    expect(errores({ estado: 'cancelado' })).not.toEqual([]);
    expect(errores({ estado: 'entregado', cobrado: true })).not.toEqual([]);
  });
});
