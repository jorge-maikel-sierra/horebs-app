import type {
  CatalogService,
  ItemCarritoResuelto,
  ProductoDto,
} from '../catalog/catalog.service';
import type { CheckoutEnviosService } from './checkout-envios.service';
import type { ContextoCheckout } from './checkout-whatsapp';
import type { CheckoutWhatsappService } from './checkout-whatsapp.service';
import type { OrigenConversacionService } from './origen-conversacion.service';
import type { ItemCarritoPendiente } from './conversaciones.tipos';
import type { BotonRespuesta } from './mensajes-interactivos';
import { PedidoSocialService } from './pedido-social.service';

const CTX: ContextoCheckout = {
  canal: 'messenger',
  identificadorExterno: 'psid-1',
  conversacionId: 'cv-1',
  mensajeId: 'mid.1',
  telefono: null,
};

const variante = (id: string, nombre: string, precio: number) => ({
  id,
  nombre,
  precio,
  precio_oferta: null,
});

const producto = (
  id: string,
  nombre: string,
  variantes: ProductoDto['variantes'],
): ProductoDto => ({
  id,
  nombre,
  descripcion: null,
  imagen_url: null,
  destacado: false,
  categoria_id: 'cat-1',
  slug: id,
  ventas_historicas: null,
  variantes,
});

const MENU: ProductoDto[] = [
  producto('p-hw', 'Pizza Hawaiana', [
    variante('v-hw-g', 'Grande', 45000),
    variante('v-hw-p', 'Personal', 20000),
    variante('v-hw-m', 'Mediana', 35000),
  ]),
  producto('p-pz', 'Panzerotti', [variante('v-pz', 'Única', 12000)]),
  producto('p-ad', 'Adicional: Piña', [variante('v-ad', 'Única', 5000)]),
];

function crearServicio(
  carritoInicial: ItemCarritoPendiente[] = [],
  ultimoPedido: ItemCarritoPendiente[] = [],
  checkoutActivo: object | null = null,
  ultimoPedidoEn = new Date('2026-11-27T00:00:00Z'),
  mensajesBot: string[] = [],
) {
  const textos: string[] = [];
  let repreguntas = 0;
  let carrito: ItemCarritoPendiente[] | null = carritoInicial;
  const botones: { cuerpo: string; opciones: BotonRespuesta[] }[] = [];
  const conOpciones: { texto: string; opciones: BotonRespuesta[] }[] = [];
  const iniciados: ItemCarritoResuelto[][] = [];
  const catalog = {
    getProductos: () => Promise.resolve(MENU),
    resolverCarrito: (items: ItemCarritoPendiente[]) =>
      Promise.resolve({
        disponibles: items.map((i) => ({
          varianteId: i.varianteId,
          productoNombre: 'Pizza Hawaiana',
          varianteNombre: 'Mediana',
          conTamanos: true,
          cantidad: i.cantidad,
          precio: 35000,
        })),
        noDisponibles: 0,
      }),
  };
  const origenes = {
    itemsDelUltimoPedido: () => Promise.resolve(ultimoPedido),
    ultimoPedidoRepetible: () =>
      Promise.resolve(
        ultimoPedido.length > 0
          ? { items: ultimoPedido, creadoEn: ultimoPedidoEn }
          : null,
      ),
  };
  const checkout = {
    repreguntar: () => {
      repreguntas += 1;
      return Promise.resolve(true);
    },
    iniciar: (_ctx: unknown, items: ItemCarritoResuelto[]) => {
      iniciados.push(items);
      return Promise.resolve();
    },
  };
  const envios = {
    obtener: () => Promise.resolve(checkoutActivo),
    ultimosMensajesBot: () => Promise.resolve(mensajesBot),
    texto: (_ctx: unknown, texto: string) => {
      textos.push(texto);
      return Promise.resolve();
    },
    obtenerCarrito: () => Promise.resolve(carrito ?? []),
    guardarCarrito: (_ctx: unknown, items: unknown) => {
      carrito = items as ItemCarritoPendiente[] | null;
      return Promise.resolve();
    },
    botones: (_ctx: unknown, cuerpo: string, opciones: BotonRespuesta[]) => {
      botones.push({ cuerpo, opciones });
      return Promise.resolve();
    },
    textoConOpciones: (
      _ctx: unknown,
      texto: string,
      opciones: BotonRespuesta[],
    ) => {
      conOpciones.push({ texto, opciones });
      return Promise.resolve();
    },
  };
  const servicio = new PedidoSocialService(
    catalog as unknown as CatalogService,
    origenes as unknown as OrigenConversacionService,
    checkout as unknown as CheckoutWhatsappService,
    envios as unknown as CheckoutEnviosService,
  );
  return {
    servicio,
    botones,
    conOpciones,
    iniciados,
    textos,
    repreguntas: () => repreguntas,
    carrito: () => carrito,
  };
}

describe('PedidoSocialService: botones viejos con el checkout en curso', () => {
  const ITEM = [{ varianteId: 'v-hw-m', cantidad: 4 }];

  it('un botón de cantidad no suma unidades y repite la pregunta del paso', async () => {
    const { servicio, carrito, textos, repreguntas, botones } = crearServicio(
      ITEM,
      [],
      { paso: 'direccion' },
    );

    await expect(servicio.atenderBoton(CTX, 'ped:q:v-hw-m:1')).resolves.toBe(
      true,
    );

    expect(carrito()).toEqual(ITEM);
    expect(textos[0]).toContain('ya va en marcha');
    expect(repreguntas()).toBe(1);
    expect(botones).toHaveLength(0);
  });

  it('"Quiero pedir" con el checkout en curso tampoco reinicia el pedido', async () => {
    const { servicio, repreguntas, botones } = crearServicio(ITEM, [], {
      paso: 'nombre',
    });

    await expect(servicio.iniciarProducto(CTX, 'Pizza Hawaiana')).resolves.toBe(
      true,
    );
    expect(repreguntas()).toBe(1);
    expect(botones).toHaveLength(0);
  });
});

describe('PedidoSocialService: pedir un producto', () => {
  it('pregunta el tamaño con los precios reales, del más barato al más caro', async () => {
    const { servicio, botones } = crearServicio();

    await expect(servicio.iniciarProducto(CTX, 'Pizza Hawaiana')).resolves.toBe(
      true,
    );

    expect(botones[0].cuerpo).toContain('Pizza Hawaiana');
    expect(botones[0].opciones).toEqual([
      { id: 'ped:v:v-hw-p', titulo: 'Personal $20.000' },
      { id: 'ped:v:v-hw-m', titulo: 'Mediana $35.000' },
      { id: 'ped:v:v-hw-g', titulo: 'Grande $45.000' },
    ]);
  });

  it('un producto sin tamaños se anota directo, sin preguntar la cantidad', async () => {
    const { servicio, botones, carrito } = crearServicio();

    await servicio.iniciarProducto(CTX, 'Panzerotti');

    expect(carrito()).toEqual([{ varianteId: 'v-pz', cantidad: 1 }]);
    expect(botones[0].cuerpo).toContain('¡Anotado!');
    expect(botones[0].opciones[0].id).toBe('ped:q:v-pz:1');
  });

  it('un adicional o algo que no es del menú no inicia el pedido (responde Gemini)', async () => {
    const { servicio, botones } = crearServicio();

    await expect(
      servicio.iniciarProducto(CTX, 'Adicional: Piña'),
    ).resolves.toBe(false);
    await expect(
      servicio.iniciarProducto(CTX, 'Lasaña de la abuela'),
    ).resolves.toBe(false);
    expect(botones).toEqual([]);
  });

  it('tocar el tamaño agrega 1 pizza y deja "Agregar otra" del mismo tamaño', async () => {
    const { servicio, botones, carrito } = crearServicio();

    await expect(servicio.atenderBoton(CTX, 'ped:v:v-hw-m')).resolves.toBe(
      true,
    );

    expect(carrito()).toEqual([{ varianteId: 'v-hw-m', cantidad: 1 }]);
    expect(botones[0].cuerpo).toContain('¡Anotado!');
    expect(botones[0].opciones.map((b) => b.id)).toEqual([
      'ped:q:v-hw-m:1',
      'ped:mas',
      'ped:fin',
      'ped:vaciar',
    ]);
  });

  it('"Agregar otra" suma una unidad más del mismo tamaño', async () => {
    const { servicio, carrito } = crearServicio([
      { varianteId: 'v-hw-m', cantidad: 1 },
    ]);

    await servicio.atenderBoton(CTX, 'ped:q:v-hw-m:1');

    expect(carrito()).toEqual([{ varianteId: 'v-hw-m', cantidad: 2 }]);
  });
});

describe('PedidoSocialService: armar y seguir con el pedido', () => {
  it('un botón de cantidad viejo sigue sumando lo que dice', async () => {
    const { servicio, botones, carrito } = crearServicio();

    await expect(servicio.atenderBoton(CTX, 'ped:q:v-hw-m:2')).resolves.toBe(
      true,
    );

    expect(carrito()).toEqual([{ varianteId: 'v-hw-m', cantidad: 2 }]);
    expect(botones[0].cuerpo).toContain('¡Anotado!');
    expect(botones[0].cuerpo).toContain('2x Pizza Hawaiana (Mediana)');
    expect(botones[0].opciones.map((b) => b.id)).toEqual([
      'ped:q:v-hw-m:1',
      'ped:mas',
      'ped:fin',
      'ped:vaciar',
    ]);
  });

  it('la misma variante se acumula hasta el tope de 20', async () => {
    const { servicio, carrito } = crearServicio([
      { varianteId: 'v-hw-m', cantidad: 19 },
    ]);

    await servicio.atenderBoton(CTX, 'ped:q:v-hw-m:4');

    expect(carrito()).toEqual([{ varianteId: 'v-hw-m', cantidad: 20 }]);
  });

  it('una cantidad inválida o una variante que no existe no se atiende', async () => {
    const { servicio, carrito } = crearServicio();

    await expect(servicio.atenderBoton(CTX, 'ped:q:v-hw-m:99')).resolves.toBe(
      false,
    );
    await expect(
      servicio.atenderBoton(CTX, 'ped:q:v-fantasma:2'),
    ).resolves.toBe(false);
    await expect(servicio.atenderBoton(CTX, 'ped:v:v-fantasma')).resolves.toBe(
      false,
    );
    expect(carrito()).toEqual([]);
  });

  it('"Seguir con el pedido" arranca el checkout de siempre con lo que hay en el carrito', async () => {
    const { servicio, iniciados } = crearServicio([
      { varianteId: 'v-hw-m', cantidad: 1 },
      { varianteId: 'v-pz', cantidad: 2 },
    ]);

    await servicio.atenderBoton(CTX, 'ped:fin');

    expect(iniciados).toHaveLength(1);
    expect(iniciados[0].map((i) => i.varianteId)).toEqual(['v-hw-m', 'v-pz']);
  });

  it('con el carrito vacío no arranca el checkout y ofrece el inicio', async () => {
    const { servicio, iniciados, conOpciones } = crearServicio();

    await servicio.atenderBoton(CTX, 'ped:fin');

    expect(iniciados).toEqual([]);
    expect(conOpciones[0].texto).toContain('Todavía no tienes nada');
  });

  it('"Vaciar" deja el carrito en blanco', async () => {
    const { servicio, carrito, conOpciones } = crearServicio([
      { varianteId: 'v-hw-m', cantidad: 3 },
    ]);

    await servicio.atenderBoton(CTX, 'ped:vaciar');

    expect(carrito()).toBeNull();
    expect(conOpciones[0].texto).toContain('vacié tu pedido');
  });

  it('un id que no es del pedido por botones no se atiende', async () => {
    const { servicio } = crearServicio();

    await expect(servicio.atenderBoton(CTX, 'ck:pago:efectivo')).resolves.toBe(
      false,
    );
  });
});

describe('PedidoSocialService: botón de un producto', () => {
  it('"Pedir esta" abre el pedido del producto por su id', async () => {
    const { servicio, botones } = crearServicio();

    await expect(servicio.atenderBoton(CTX, 'ped:p:p-hw')).resolves.toBe(true);
    expect(botones[0].opciones).toHaveLength(3);
  });
});

describe('PedidoSocialService: repetir el último pedido', () => {
  it('arma el carrito con lo del último pedido y sigue al checkout', async () => {
    const { servicio, iniciados } = crearServicio(
      [],
      [{ varianteId: 'v-hw-m', cantidad: 2 }],
    );

    await expect(servicio.atenderBoton(CTX, 'ped:repetir')).resolves.toBe(true);

    expect(iniciados).toHaveLength(1);
    expect(iniciados[0]).toEqual([
      expect.objectContaining({ varianteId: 'v-hw-m', cantidad: 2 }),
    ]);
  });

  it('si nunca pidió por este chat, se lo dice y ofrece el menú', async () => {
    const { servicio, iniciados, conOpciones } = crearServicio();

    await servicio.atenderBoton(CTX, 'ped:repetir');

    expect(iniciados).toEqual([]);
    expect(conOpciones[0]?.texto).toContain('Todavía no tienes pedidos');
  });
});

describe('PedidoSocialService: "¿lo mismo de la última vez?" al saludar', () => {
  // Jueves 3 dic 2026, 6:00 p. m. en Bogotá: abierto.
  const ABIERTO = new Date('2026-12-03T23:00:00Z');
  beforeEach(() => jest.useFakeTimers().setSystemTime(ABIERTO));
  afterEach(() => jest.useRealTimers());

  it('ofrece el último pedido del chat con los botones para repetirlo', async () => {
    const { servicio, conOpciones } = crearServicio(
      [],
      [{ varianteId: 'v-hw-m', cantidad: 2 }],
    );

    await expect(servicio.ofrecerLoMismo(CTX)).resolves.toBe(true);

    expect(conOpciones[0].texto).toContain('lo mismo de la última vez');
    expect(conOpciones[0].texto).toContain('2x Pizza Hawaiana (Mediana)');
    expect(conOpciones[0].texto).toContain('$70.000');
    expect(conOpciones[0].opciones.map((o) => o.id)).toEqual([
      'ped:repetir',
      'mnu:menu',
      'mnu:humano',
    ]);
  });

  it('no ofrece nada si nunca pidió por este chat', async () => {
    const { servicio, conOpciones } = crearServicio();
    await expect(servicio.ofrecerLoMismo(CTX)).resolves.toBe(false);
    expect(conOpciones).toEqual([]);
  });

  it('no ofrece otro si el último pedido es de esta misma noche', async () => {
    const { servicio } = crearServicio(
      [],
      [{ varianteId: 'v-hw-m', cantidad: 1 }],
      null,
      new Date(ABIERTO.getTime() - 2 * 60 * 60 * 1000),
    );
    await expect(servicio.ofrecerLoMismo(CTX)).resolves.toBe(false);
  });

  it('en Instagram también se ofrece, igual que en Messenger', async () => {
    const { servicio } = crearServicio(
      [],
      [{ varianteId: 'v-hw-m', cantidad: 1 }],
    );
    await expect(
      servicio.ofrecerLoMismo({ ...CTX, canal: 'instagram' }),
    ).resolves.toBe(true);
  });

  it('en WhatsApp no aplica (tiene su propia oferta)', async () => {
    const { servicio } = crearServicio(
      [],
      [{ varianteId: 'v-hw-m', cantidad: 1 }],
    );
    await expect(
      servicio.ofrecerLoMismo({ ...CTX, canal: 'whatsapp' }),
    ).resolves.toBe(false);
  });

  it('con el local cerrado no ofrece (contesta el resto del bot)', async () => {
    jest.setSystemTime(new Date('2026-12-04T08:00:00Z'));
    const { servicio } = crearServicio(
      [],
      [{ varianteId: 'v-hw-m', cantidad: 1 }],
    );
    await expect(servicio.ofrecerLoMismo(CTX)).resolves.toBe(false);
  });
});

describe('PedidoSocialService: "1 grande" tras mostrar un producto', () => {
  const TARJETA = ['Productos mostrados: Pizza Hawaiana'];
  const HACE = new Date('2026-11-27T00:00:00Z');

  it('anota el producto que se acaba de mostrar en ese tamaño y cantidad', async () => {
    const { servicio, carrito, botones } = crearServicio(
      [],
      [],
      null,
      HACE,
      TARJETA,
    );

    await expect(servicio.pedidoCorto(CTX, '2 grandes')).resolves.toBe(true);

    expect(carrito()).toEqual([{ varianteId: 'v-hw-g', cantidad: 2 }]);
    expect(botones[0].cuerpo).toContain('¡Anotado!');
  });

  it('sin un producto claro en los últimos mensajes no lo atiende', async () => {
    const { servicio, carrito } = crearServicio([], [], null, HACE, [
      'Las más pedidas: Pizza Hawaiana, Panzerotti',
    ]);

    await expect(servicio.pedidoCorto(CTX, 'una grande')).resolves.toBe(false);
    expect(carrito()).toEqual([]);
  });

  it('con el checkout en curso lo deja al paso del checkout', async () => {
    const { servicio, botones } = crearServicio(
      [],
      [],
      { paso: 'direccion' },
      HACE,
      TARJETA,
    );

    await expect(servicio.pedidoCorto(CTX, '1 grande')).resolves.toBe(false);
    expect(botones).toEqual([]);
  });
});
