import type { PushService } from '../push/push.service';
import type { SupabaseService } from '../supabase/supabase.service';
import { AvisoDomicilioService } from './aviso-domicilio.service';
import type { PedidoAdminDto } from './pedidos-admin.tipos';

const PEDIDO = {
  id: '12345678-0000-4000-8000-000000000000',
  cliente: { nombre: 'Ana', telefono: '300', direccion: null },
  direccion_entrega: 'Calle 1 # 2-3',
  costo_domicilio: 5000,
  metodo_pago: 'efectivo',
  total: 35000,
  notas: null,
  items: [
    {
      producto_nombre: 'Pizza Hawaiana',
      variante_nombre: 'Grande',
      cantidad: 1,
      precio_unitario: 30000,
    },
  ],
} as unknown as PedidoAdminDto;

const esperar = () => new Promise((r) => setImmediate(r));

function crear(cuenta: { id: string } | null, push: jest.Mock) {
  const consulta: Record<string, unknown> = {
    maybeSingle: () => Promise.resolve({ data: cuenta, error: null }),
  };
  consulta.select = () => consulta;
  consulta.eq = () => consulta;
  const servicio = new AvisoDomicilioService(
    {
      getClient: () => ({ from: () => consulta }),
    } as unknown as SupabaseService,
    { avisarAUsuario: push } as unknown as PushService,
  );
  return { servicio };
}

describe('AvisoDomicilioService', () => {
  it('le llega la notificación al domiciliario con los avisos activos', async () => {
    const push = jest.fn().mockResolvedValue(1);
    const { servicio } = crear({ id: 'u-1' }, push);
    servicio.avisar(PEDIDO, 'luis@correo.co');
    await esperar();
    expect(push).toHaveBeenCalledWith(
      'u-1',
      expect.objectContaining({
        cuerpo: 'Calle 1 # 2-3',
        url: '/admin/repartos',
      }),
    );
  });

  it('sin cuenta en el panel no avisa ni falla', async () => {
    const push = jest.fn();
    const { servicio } = crear(null, push);
    servicio.avisar(PEDIDO, 'luis@correo.co');
    await esperar();
    expect(push).not.toHaveBeenCalled();
  });

  it('si la notificación falla, no tumba la asignación', async () => {
    const push = jest.fn().mockRejectedValue(new Error('sin red'));
    const { servicio } = crear({ id: 'u-1' }, push);
    expect(() => servicio.avisar(PEDIDO, 'luis@correo.co')).not.toThrow();
    await esperar();
  });
});
