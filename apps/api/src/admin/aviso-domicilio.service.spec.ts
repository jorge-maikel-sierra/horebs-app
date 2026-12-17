import type { MailService } from '../mail/mail.service';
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
  const mail = { enviarNotificacionDomicilio: jest.fn() };
  const servicio = new AvisoDomicilioService(
    {
      getClient: () => ({ from: () => consulta }),
    } as unknown as SupabaseService,
    { avisarAUsuario: push } as unknown as PushService,
    mail as unknown as MailService,
  );
  return { servicio, mail };
}

describe('AvisoDomicilioService', () => {
  it('con los avisos activos le llega la notificación y no el correo', async () => {
    const push = jest.fn().mockResolvedValue(1);
    const { servicio, mail } = crear({ id: 'u-1' }, push);
    servicio.avisar(PEDIDO, 'luis@correo.co');
    await esperar();
    expect(push).toHaveBeenCalledWith(
      'u-1',
      expect.objectContaining({
        cuerpo: 'Calle 1 # 2-3',
        url: '/admin/repartos',
      }),
    );
    expect(mail.enviarNotificacionDomicilio).not.toHaveBeenCalled();
  });

  it('sin cuenta en el panel sigue recibiendo el correo', async () => {
    const push = jest.fn();
    const { servicio, mail } = crear(null, push);
    servicio.avisar(PEDIDO, 'luis@correo.co');
    await esperar();
    expect(push).not.toHaveBeenCalled();
    expect(mail.enviarNotificacionDomicilio).toHaveBeenCalledWith(
      expect.objectContaining({
        pedidoId: PEDIDO.id,
        destinatario: 'luis@correo.co',
        items: [
          {
            cantidad: 1,
            nombre: 'Pizza Hawaiana (Grande)',
            precioUnitario: 30000,
          },
        ],
      }),
    );
  });

  it.each([
    ['no llegó a ningún celular', jest.fn().mockResolvedValue(0)],
    ['falló', jest.fn().mockRejectedValue(new Error('sin red'))],
  ])('si la notificación %s, sale el correo', async (_caso, push) => {
    const { servicio, mail } = crear({ id: 'u-1' }, push);
    servicio.avisar(PEDIDO, 'luis@correo.co');
    await esperar();
    expect(mail.enviarNotificacionDomicilio).toHaveBeenCalledTimes(1);
  });
});
