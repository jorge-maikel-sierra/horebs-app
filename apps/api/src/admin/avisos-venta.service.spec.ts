import type { ConversionesCajaService } from '../mensajeria/conversiones-caja.service';
import type { OrigenConversacionService } from '../mensajeria/origen-conversacion.service';
import type { AvisoVentaCajaService } from '../mensajeria/aviso-venta-caja.service';
import type { AsignacionDomiciliarioService } from './asignacion-domiciliario.service';
import { AvisosVentaService } from './avisos-venta.service';
import type {
  FilaClienteVenta,
  FilaPedidoVenta,
  ItemVentaCalculado,
} from './pedidos-admin.tipos';

const CLIENTE: FilaClienteVenta = {
  id: 'c-1',
  nombre: 'Ana',
  apellido: null,
  telefono: '573157861208',
  correo: null,
  cedula: null,
  ciudad: 'Riohacha',
  departamento: 'La Guajira',
};
const ITEMS: ItemVentaCalculado[] = [
  {
    variante_id: 'v-1',
    nombre_personalizado: null,
    producto_nombre: 'Pizza Hawaiana',
    variante_nombre: 'Personal',
    cantidad: 2,
    precio_unitario: 18000,
    subtotal: 36000,
  },
  {
    variante_id: null,
    nombre_personalizado: 'Borde de queso',
    producto_nombre: 'Borde de queso',
    variante_nombre: '',
    cantidad: 1,
    precio_unitario: 4000,
    subtotal: 4000,
  },
];

function pedido(cambios: Partial<FilaPedidoVenta> = {}): FilaPedidoVenta {
  return {
    id: 'ped-1',
    modalidad: 'local',
    direccion_entrega: null,
    costo_domicilio: 0,
    metodo_pago: 'efectivo',
    total: 40000,
    created_at: '2026-11-01T20:00:00Z',
    origen_venta: null,
    ...cambios,
  };
}

function crearServicio() {
  const conversionesCaja = { avisarVenta: jest.fn() };
  const origenes = { vincularVentaCaja: jest.fn().mockResolvedValue(true) };
  const avisoChat = { avisar: jest.fn() };
  const asignacion = { asignarSiHayUno: jest.fn() };
  const servicio = new AvisosVentaService(
    conversionesCaja as unknown as ConversionesCajaService,
    origenes as unknown as OrigenConversacionService,
    avisoChat as unknown as AvisoVentaCajaService,
    asignacion as unknown as AsignacionDomiciliarioService,
  );
  return { servicio, conversionesCaja, origenes, avisoChat, asignacion };
}

describe('AvisosVentaService.avisar', () => {
  it('toda venta avisa la compra a Meta con el cliente, el total, el origen y las variantes', () => {
    const { servicio, conversionesCaja } = crearServicio();

    servicio.avisar({
      pedido: pedido({ origen_venta: 'llamada' }),
      cliente: CLIENTE,
      items: ITEMS,
      notas: null,
    });

    expect(conversionesCaja.avisarVenta).toHaveBeenCalledWith({
      pedidoId: 'ped-1',
      total: 40000,
      modalidad: 'local',
      origen: 'llamada',
      creadoEn: new Date('2026-11-01T20:00:00Z'),
      cliente: CLIENTE,
      items: [
        { varianteId: 'v-1', cantidad: 2 },
        { varianteId: null, cantidad: 1 },
      ],
    });
  });

  it('un domicilio pide asignar solo si hay un domiciliario; un pedido en el local no', () => {
    const { servicio, asignacion } = crearServicio();
    const datos = { cliente: CLIENTE, items: ITEMS, notas: null };
    servicio.avisar({ ...datos, pedido: pedido({ modalidad: 'local' }) });
    expect(asignacion.asignarSiHayUno).not.toHaveBeenCalled();
    servicio.avisar({ ...datos, pedido: pedido({ modalidad: 'domicilio' }) });
    expect(asignacion.asignarSiHayUno).toHaveBeenCalledWith('ped-1');
  });

  it('una venta de WhatsApp busca el anuncio del chat del bot por el teléfono', () => {
    const { servicio, origenes } = crearServicio();

    servicio.avisar({
      pedido: pedido({ origen_venta: 'whatsapp_bot' }),
      cliente: { ...CLIENTE, telefono: '3157861208' },
      items: ITEMS,
      notas: null,
    });

    expect(origenes.vincularVentaCaja).toHaveBeenCalledWith({
      waId: '573157861208',
      pedidoId: 'ped-1',
      creadoEn: new Date('2026-11-01T20:00:00Z'),
    });
  });

  it('una venta de mostrador o de otra red no se liga al chat de WhatsApp', () => {
    const { servicio, origenes } = crearServicio();

    for (const origen of ['mostrador', 'messenger'] as const) {
      servicio.avisar({
        pedido: pedido({ origen_venta: origen }),
        cliente: CLIENTE,
        items: ITEMS,
        notas: null,
      });
    }

    expect(origenes.vincularVentaCaja).not.toHaveBeenCalled();
  });

  it('sin teléfono no hay chat que buscar', () => {
    const { servicio, origenes } = crearServicio();

    servicio.avisar({
      pedido: pedido({ origen_venta: 'whatsapp' }),
      cliente: { ...CLIENTE, telefono: null },
      items: ITEMS,
      notas: null,
    });

    expect(origenes.vincularVentaCaja).not.toHaveBeenCalled();
  });
});
