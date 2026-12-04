import type { AvisosPedidoService } from '../mensajeria/avisos-pedido.service';
import type { ConversionesCajaService } from '../mensajeria/conversiones-caja.service';
import type { ConversionesSocialService } from '../mensajeria/conversiones-social.service';
import type { EntregaWebService } from './entrega-web.service';
import { AvisosCambioPedidoService } from './avisos-cambio-pedido.service';
import type { PedidoAdminDto } from './pedidos-admin.tipos';

function crearServicio() {
  const avisosPedido = { notificarEstado: jest.fn() };
  const conversionesCaja = { avisarVenta: jest.fn() };
  const conversionesSocial = { avisarPedidoPorId: jest.fn() };
  const entregaWeb = { avisarEntrega: jest.fn() };
  const servicio = new AvisosCambioPedidoService(
    avisosPedido as unknown as AvisosPedidoService,
    conversionesCaja as unknown as ConversionesCajaService,
    conversionesSocial as unknown as ConversionesSocialService,
    entregaWeb as unknown as EntregaWebService,
  );
  return {
    servicio,
    avisosPedido,
    conversionesCaja,
    conversionesSocial,
    entregaWeb,
  };
}

const PEDIDO = {
  id: 'ped-1',
  canal: 'whatsapp',
  total: 40000,
  modalidad: 'domicilio',
  created_at: '2026-12-03T23:00:00.000Z',
  cliente: {
    id: 'cli-1',
    nombre: 'Ana',
    apellido: null,
    telefono: '573157861208',
    correo: null,
  },
  items: [{ variante_id: 'var-1', cantidad: 2 }],
} as unknown as PedidoAdminDto;

describe('AvisosCambioPedidoService.avisar', () => {
  it('un pedido de Instagram entregado manda Purchase por la vía social', () => {
    const { servicio, conversionesCaja, conversionesSocial } = crearServicio();

    servicio.avisar(
      { ...PEDIDO, canal: 'instagram' },
      'entregado',
      'en_camino',
    );

    expect(conversionesSocial.avisarPedidoPorId).toHaveBeenCalledWith(
      'Purchase',
      'ped-1',
    );
    expect(conversionesCaja.avisarVenta).not.toHaveBeenCalled();
  });

  it('un pedido de Messenger cancelado manda OrderCanceled', () => {
    const { servicio, conversionesSocial } = crearServicio();

    servicio.avisar(
      { ...PEDIDO, canal: 'messenger' },
      'cancelado',
      'pendiente',
    );

    expect(conversionesSocial.avisarPedidoPorId).toHaveBeenCalledWith(
      'OrderCanceled',
      'ped-1',
    );
  });

  it('un pedido web entregado pasa por la entrega web (Purchase e invitación a reseñar)', () => {
    const { servicio, entregaWeb, conversionesSocial } = crearServicio();

    servicio.avisar({ ...PEDIDO, canal: 'web' }, 'entregado', 'en_camino');

    expect(entregaWeb.avisarEntrega).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'ped-1' }),
    );
    expect(conversionesSocial.avisarPedidoPorId).not.toHaveBeenCalled();
  });

  it('un pedido web cancelado no pasa por la entrega web', () => {
    const { servicio, entregaWeb } = crearServicio();

    servicio.avisar({ ...PEDIDO, canal: 'web' }, 'cancelado', 'pendiente');

    expect(entregaWeb.avisarEntrega).not.toHaveBeenCalled();
  });

  it('un pedido de WhatsApp no pasa por la vía social', () => {
    const { servicio, conversionesSocial } = crearServicio();

    servicio.avisar(PEDIDO, 'entregado', 'en_camino');

    expect(conversionesSocial.avisarPedidoPorId).not.toHaveBeenCalled();
  });

  it('sin cambio de estado no avisa a nadie', () => {
    const { servicio, avisosPedido, conversionesCaja } = crearServicio();

    servicio.avisar(PEDIDO, undefined, 'pendiente');
    servicio.avisar(PEDIDO, 'pendiente', 'pendiente');

    expect(avisosPedido.notificarEstado).not.toHaveBeenCalled();
    expect(conversionesCaja.avisarVenta).not.toHaveBeenCalled();
  });

  it('un cambio de estado le avisa al cliente', () => {
    const { servicio, avisosPedido, conversionesCaja } = crearServicio();

    servicio.avisar(PEDIDO, 'en_preparacion', 'confirmado');

    expect(avisosPedido.notificarEstado).toHaveBeenCalledWith('ped-1');
    expect(conversionesCaja.avisarVenta).not.toHaveBeenCalled();
  });

  it('entregar un pedido del bot manda la compra a Meta por el camino de la caja (anuncio o teléfono)', () => {
    const { servicio, conversionesCaja } = crearServicio();

    servicio.avisar(PEDIDO, 'entregado', 'en_camino');

    expect(conversionesCaja.avisarVenta).toHaveBeenCalledWith({
      pedidoId: 'ped-1',
      total: 40000,
      modalidad: 'domicilio',
      origen: 'whatsapp_bot',
      creadoEn: new Date('2026-12-03T23:00:00.000Z'),
      cliente: {
        id: 'cli-1',
        nombre: 'Ana',
        apellido: null,
        telefono: '573157861208',
        correo: null,
      },
      items: [{ varianteId: 'var-1', cantidad: 2 }],
    });
  });

  it('entregar un pedido de otro canal no manda la compra a Meta', () => {
    const { servicio, conversionesCaja } = crearServicio();

    servicio.avisar({ ...PEDIDO, canal: 'pos' }, 'entregado', 'en_camino');

    expect(conversionesCaja.avisarVenta).not.toHaveBeenCalled();
  });
});
