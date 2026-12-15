import type { CatalogService } from '../catalog/catalog.service';
import type { PedidosComprobantesService } from '../pedidos/pedidos-comprobantes.service';
import type { PedidosConsultasService } from '../pedidos/pedidos-consultas.service';
import { CheckoutHistorialService } from './checkout-historial.service';
import type { ConversacionesService } from './conversaciones.service';

const TELEFONO = '573157861208';

function crearServicio(ultimo: { items: unknown[] } | null) {
  const consultas = {
    clientePorTelefono: jest.fn().mockResolvedValue({ nombre: 'Ana' }),
    ultimoPedidoPorTelefono: jest.fn().mockResolvedValue(ultimo),
  };
  const catalog = {
    resolverCarrito: jest.fn().mockResolvedValue({
      disponibles: [{ varianteId: 'v-1' }],
      noDisponibles: 1,
    }),
  };
  const conversaciones = {
    listarMensajes: jest.fn().mockResolvedValue([
      { direccion: 'entrante', texto: 'la quiero grande' },
      { direccion: 'saliente_bot', texto: 'te recomiendo la mediana' },
    ]),
  };
  const servicio = new CheckoutHistorialService(
    catalog as unknown as CatalogService,
    consultas as unknown as PedidosConsultasService,
    conversaciones as unknown as ConversacionesService,
    {} as unknown as PedidosComprobantesService,
  );
  return { servicio, consultas, catalog, conversaciones };
}

describe('CheckoutHistorialService', () => {
  it('cliente consulta al cliente por su teléfono', async () => {
    const { servicio, consultas } = crearServicio(null);

    await expect(servicio.cliente(TELEFONO)).resolves.toEqual({
      nombre: 'Ana',
    });
    expect(consultas.clientePorTelefono).toHaveBeenCalledWith(TELEFONO);
  });

  it('sin pedidos anteriores no hay nada que repetir ni se consulta el catálogo', async () => {
    const { servicio, catalog } = crearServicio(null);

    await expect(servicio.ultimoPedidoRepetible(TELEFONO)).resolves.toEqual({
      disponibles: [],
      noDisponibles: 0,
    });
    expect(catalog.resolverCarrito).not.toHaveBeenCalled();
  });

  it('cruza el último pedido con lo que hoy hay en el catálogo', async () => {
    const items = [{ varianteId: 'v-1', cantidad: 2 }];
    const { servicio, catalog } = crearServicio({ items });

    await expect(servicio.ultimoPedidoRepetible(TELEFONO)).resolves.toEqual({
      disponibles: [{ varianteId: 'v-1' }],
      noDisponibles: 1,
    });
    expect(catalog.resolverCarrito).toHaveBeenCalledWith(items);
  });

  it('mensajesDelCliente devuelve solo lo que escribió el cliente', async () => {
    const { servicio, conversaciones } = crearServicio(null);

    await expect(servicio.mensajesDelCliente('cv-1')).resolves.toEqual([
      'la quiero grande',
    ]);
    expect(conversaciones.listarMensajes).toHaveBeenCalledWith('cv-1');
  });
});
