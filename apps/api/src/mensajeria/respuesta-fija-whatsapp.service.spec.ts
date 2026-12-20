import { esPreguntaPorElPedido } from './estado-pedido-cliente';
import type { CatalogService } from '../catalog/catalog.service';
import type { CheckoutEnviosService } from './checkout-envios.service';
import type { CheckoutWhatsappService } from './checkout-whatsapp.service';
import type { ContextoCheckout } from './checkout-whatsapp';
import type { PedidoAbiertoService } from './pedido-abierto.service';
import {
  fijasWhatsappDe,
  RespuestaFijaWhatsappService,
} from './respuesta-fija-whatsapp.service';

const CTX: ContextoCheckout = {
  canal: 'whatsapp',
  identificadorExterno: '573157861208',
  conversacionId: 'cv-1',
  mensajeId: 'wamid.1',
};

describe('fijasWhatsappDe', () => {
  it.each([
    ['Buenasme puede regalar el menú y precios', 'menu'],
    ['Carta x fa', 'menu'],
    ['Dirección', 'ubicacion'],
    ['Ok', 'gracias'],
    ['Hola', 'saludo'],
    ['¿Cuál es el área de entrega habitual?', 'cobertura'],
    ['¿Puedo personalizar mi pizza en el combo?', 'comboCambios'],
    [
      '¿Hay algún descuento adicional para pedidos grandes?',
      'descuentoVolumen',
    ],
    ['Vengo por una promo que ví', 'combo'],
    ['q tiempo de mora el pedido', 'tiempo'],
    ['Solo quería saber cuánto se demora el pedido', 'tiempo'],
    ['q vale la pizza familiar', 'precios'],
    ['Por cuanto sale el precio', 'precios'],
    ['me regalas el link del catálogo', 'menu'],
    ['el pedido nada q llega', 'urgencia'],
    ['Estoy afuera', 'urgencia'],
    ['Está cerrado', 'urgencia'],
    ['Hice el pedido hace aproximadamente una hora', 'urgencia'],
    ['Si lo pedí y lo pagué hace una hora', 'urgencia'],
    ['Aun no llega el pedido', 'urgencia'],
    ['De cuantas porciones vienen', 'tamanos'],
    ['Y cuántos pedazos trae', 'tamanos'],
    ['Hasta q horas laboran', 'horario'],
    ['Hola buenas noches', 'saludo'],
    ['Hola buenas tardes', 'saludo'],
    ['Acomo el domicilio', 'cobertura'],
    ['Esa no es domicilio', 'cobertura'],
    ['Con el domi incluído cierto', 'cobertura'],
    ['el pedido lo realice a las 8 ya falta poco para las 10', 'urgencia'],
    ['q mal', 'urgencia'],
    [
      'vaya a escribir porque yo no sé leer, me tienen que enviar audio',
      'urgencia',
    ],
    ['Yo quiero una de 15 mil', 'precios'],
    ['regálame la de 20', 'precios'],
    ['indicaciones', 'ubicacion'],
    ['Cuantas porciones trae la de 20 personal?', 'tamanos'],
    ['50 mil pesos  un pizza  o no', 'precios'],
    // Conversaciones del 3 dic 2026 que se fueron al modelo.
    ['Buenas Noches Q Costo Tiene La Piza', 'precios'],
    ['¿Rango de precios del restaurante?', 'precios'],
    ['Hay servicio', 'horario'],
    ['Hola quiero información', 'saludo'],
    // Conversaciones del 6 dic 2026.
    ['regálame un tel para llamar', 'telefono'],
    ['vi una publicación de envío gratis', 'envioGratis'],
    ['Reciben pago por nequi', 'pagos'],
    // Conversaciones del 7 dic 2026: recibía la lista de todas las pizzas.
    ['Cuantas posiciones trae la grande de 40 mil', 'tamanos'],
  ])('"%s" → %s', (texto, esperada) => {
    expect(fijasWhatsappDe(texto)).toContain(esperada);
  });

  it.each([
    'quiero una pizza hawaiana mediana',
    'Cra 6 A N 22 A - 45 Barrio 7 de agosto',
    'quiero la de 30',
    'Nellys Cll 23c 1A-04 Barrio claudia Una pizza de 20 de jamón pollo',
  ])('"%s" lo contesta el modelo', (texto) => {
    expect(fijasWhatsappDe(texto)).toEqual([]);
  });
});

const PRODUCTOS = [
  {
    nombre: 'Combo Personal',
    descripcion: 'Pizza personal + bebida',
    variantes: [
      { id: 'v-coca', nombre: 'Con Coca-Cola 400 ml', precio: 21900 },
    ],
  },
  {
    nombre: 'Pizza Hawaiana',
    variantes: [
      { id: 'v-hp', nombre: 'Personal', precio: 20000 },
      { id: 'v-hm', nombre: 'Mediana', precio: 35000 },
    ],
  },
  {
    id: 'p-esp',
    nombre: 'Pizza Horebs Especial',
    imagen_url: 'https://fotos.test/especial.jpg',
    variantes: [
      { id: 'v-ep', nombre: 'Personal', precio: 26000 },
      { id: 'v-em', nombre: 'Mediana', precio: 42000 },
      { id: 'v-eg', nombre: 'Grande', precio: 56000 },
    ],
  },
];

// 6:00 p.m. y 8:00 a.m. en Bogotá (UTC-5).
const ABIERTO = new Date('2026-12-03T23:00:00Z');
const CERRADO = new Date('2026-12-03T13:00:00Z');

function crearServicio(ultimosBot: string[]) {
  const envios = {
    catalogo: jest.fn().mockResolvedValue(undefined),
    texto: jest.fn().mockResolvedValue(undefined),
    textoConOpciones: jest.fn().mockResolvedValue(undefined),
    botones: jest.fn().mockResolvedValue(undefined),
    ultimosMensajesBot: jest.fn().mockResolvedValue(ultimosBot),
    tarjeta: jest.fn().mockResolvedValue(undefined),
    marcarInteres: jest.fn(),
    obtener: jest.fn().mockResolvedValue(null),
  };
  const catalog = {
    getProductos: jest.fn().mockResolvedValue(PRODUCTOS),
    resolverCarrito: jest.fn().mockResolvedValue({
      disponibles: [{ varianteId: 'v-eg', cantidad: 2 }],
      noDisponibles: 0,
    }),
  };
  const equipo = {
    derivar: jest.fn().mockResolvedValue(undefined),
    contarEstado: jest.fn().mockResolvedValue(true),
    atenderPedidoEnCurso: jest
      .fn()
      .mockImplementation((ctx: unknown, texto: string): Promise<boolean> =>
        esPreguntaPorElPedido(texto)
          ? (equipo.contarEstado(ctx) as Promise<boolean>)
          : Promise.resolve(false),
      ),
    contarTotal: jest.fn().mockResolvedValue(false),
    saludarConPedidoEnCurso: jest.fn().mockResolvedValue(false),
  };
  const checkout = {
    manejar: jest.fn().mockResolvedValue(true),
    iniciar: jest.fn().mockResolvedValue(undefined),
  };
  const servicio = new RespuestaFijaWhatsappService(
    envios as unknown as CheckoutEnviosService,
    catalog as unknown as CatalogService,
    equipo as unknown as PedidoAbiertoService,
    checkout as unknown as CheckoutWhatsappService,
  );
  return { servicio, envios, equipo, checkout, catalog };
}

describe('RespuestaFijaWhatsappService', () => {
  it('manda el catálogo cuando piden el menú y los precios', async () => {
    const { servicio, envios } = crearServicio([]);

    await expect(servicio.atender(CTX, 'el menú y precios')).resolves.toBe(
      true,
    );
    expect(envios.catalogo).toHaveBeenCalledWith(CTX);
  });

  it('contesta la dirección del negocio', async () => {
    const { servicio, envios } = crearServicio([]);

    await servicio.atender(CTX, 'Dirección');
    expect(envios.texto).toHaveBeenCalledWith(
      CTX,
      expect.stringContaining('Carrera 7 # 17B - 66'),
    );
  });

  it('un "ok" después de un aviso del pedido recibe un agradecimiento', async () => {
    const { servicio, envios } = crearServicio([
      '🔥 Tu pedido *#af0658c6* ya está en el horno.',
    ]);

    await expect(servicio.atender(CTX, 'Ok')).resolves.toBe(true);
    expect(envios.texto).toHaveBeenCalledWith(
      CTX,
      expect.stringContaining('Con gusto'),
    );
  });

  it('un "ok" a una pregunta del bot es un sí: lo contesta el modelo', async () => {
    const { servicio, envios } = crearServicio([
      '¿Te gustaría ver el menú o hacer un pedido?',
    ]);

    await expect(servicio.atender(CTX, 'Ok')).resolves.toBe(false);
    expect(envios.texto).not.toHaveBeenCalled();
  });

  it('un "ok" sin mensajes previos del bot lo contesta el modelo', async () => {
    const { servicio } = crearServicio([]);

    await expect(servicio.atender(CTX, 'Ok')).resolves.toBe(false);
  });

  it('un mensaje que no es de estos devuelve false sin enviar nada', async () => {
    const { servicio, envios } = crearServicio([]);

    await expect(servicio.atender(CTX, 'quiero una hawaiana')).resolves.toBe(
      false,
    );
    expect(envios.texto).not.toHaveBeenCalled();
    expect(envios.catalogo).not.toHaveBeenCalled();
  });

  it('la pregunta del anuncio sobre el combo ofrece el botón para pedirlo', async () => {
    const { servicio, envios } = crearServicio([]);

    await servicio.atender(CTX, '¿Puedo personalizar mi pizza en el combo?');
    expect(envios.textoConOpciones).toHaveBeenCalledWith(
      CTX,
      expect.stringMatching(/^No 🙏 El combo no admite cambios/),
      [
        { id: 'ck:combo:v-coca', titulo: 'Con Coca-Cola 400 ml' },
        { id: 'ck:lomismo:menu', titulo: 'Ver el menú' },
      ],
    );
  });

  it('el precio de un sabor va con su foto y un botón por tamaño', async () => {
    const { servicio, envios } = crearServicio([]);

    await servicio.atender(CTX, 'Que precio tiene la hawaiana');
    expect(envios.tarjeta).toHaveBeenCalledWith(
      CTX,
      expect.objectContaining({
        cuerpo: expect.stringContaining('Mediana: $35.000') as string,
        botones: [
          { id: 'ck:pedir:v-hp', titulo: '🛒 Personal' },
          { id: 'ck:pedir:v-hm', titulo: '🛒 Mediana' },
        ],
      }),
    );
    expect(envios.textoConOpciones).not.toHaveBeenCalled();
  });

  it('"La horebs especial mediana con domicilio?" da el total con el domicilio (6 dic 2026)', async () => {
    const { servicio, envios } = crearServicio([]);

    await servicio.atender(CTX, 'La horebs especial mediana con domicilio?');
    expect(envios.tarjeta).toHaveBeenCalledWith(
      CTX,
      expect.objectContaining({
        cuerpo: expect.stringContaining(
          'Mediana: $42.000 + domicilio $5.000 = *$47.000*',
        ) as string,
      }),
    );
  });

  it('"Con domicilio?" usa la pizza de la que se viene hablando', async () => {
    const { servicio, envios } = crearServicio([
      '*Pizza Hawaiana* 🍕\n• Mediana: $35.000',
    ]);

    await servicio.atender(CTX, 'Con domicilio?');
    expect(envios.tarjeta).toHaveBeenCalledWith(
      CTX,
      expect.objectContaining({
        cuerpo: expect.stringContaining('= *$40.000*') as string,
      }),
    );
  });

  it('"valor" tras hablar de la hawaiana da el de la hawaiana, no la tabla (6 dic 2026)', async () => {
    const { servicio, envios } = crearServicio([
      'La *Pizza Hawaiana* la tenemos en tres tamaños',
    ]);

    await servicio.atender(CTX, 'valor');
    expect(envios.tarjeta).toHaveBeenCalledTimes(1);
    expect(envios.tarjeta).toHaveBeenCalledWith(
      CTX,
      expect.objectContaining({
        cuerpo: expect.stringContaining('Pizza Hawaiana') as string,
      }),
    );
    expect(envios.textoConOpciones).not.toHaveBeenCalled();
  });

  it('"regálame un tel para llamar" da el teléfono del negocio', async () => {
    const { servicio, envios, equipo } = crearServicio([]);

    await servicio.atender(CTX, 'regálame un tel para llamar');
    expect(envios.texto).toHaveBeenCalledWith(
      CTX,
      expect.stringContaining('+57 315 786 1208'),
    );
    expect(equipo.derivar).not.toHaveBeenCalled();
  });

  describe('saludo y estado del pedido (6 dic 2026)', () => {
    it('un segundo saludo seguido recibe la versión corta', async () => {
      const { servicio, envios } = crearServicio([
        '¡Hola! 👋 Soy el asistente virtual de Pizzería Horebs 🍕',
      ]);
      await servicio.atender(CTX, 'Buenas tarde');
      expect(envios.botones).toHaveBeenCalledWith(
        CTX,
        '¡Aquí estoy! 🍕 ¿Qué se te antoja hoy?',
        expect.any(Array),
      );
    });

    it('con un pedido en curso el saludo da su estado', async () => {
      const { servicio, envios, equipo } = crearServicio([]);
      equipo.saludarConPedidoEnCurso.mockResolvedValue(true);
      await servicio.atender(CTX, 'hola');
      expect(envios.botones).not.toHaveBeenCalled();
    });

    it('"amigo la pizza si va a venir" contesta con el estado real', async () => {
      const { servicio, equipo } = crearServicio([]);
      await expect(
        servicio.atender(CTX, 'amigo la pizza si va a venir'),
      ).resolves.toBe(true);
      expect(equipo.contarEstado).toHaveBeenCalledWith(CTX);
    });

    it('sin combo en el catálogo el saludo no ofrece "Ver el combo"', async () => {
      const { servicio, envios, catalog } = crearServicio([]);
      catalog.getProductos.mockResolvedValue(PRODUCTOS.slice(1));
      await servicio.atender(CTX, 'hola');
      const botones = (envios.botones.mock.calls[0] as unknown[])[2];
      expect(botones).toContainEqual({
        id: 'ck:lomismo:menu',
        titulo: 'Ver el menú',
      });
      expect(botones).not.toContainEqual(
        expect.objectContaining({ titulo: 'Ver el combo' }),
      );
    });

    it('el botón "Pizza para la novena" manda el texto y la pizza de la casa', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-12-15T23:00:00Z'));
      const { servicio, envios } = crearServicio([]);
      await expect(servicio.verNovena(CTX)).resolves.toBe(true);
      expect(envios.texto).toHaveBeenCalledWith(
        CTX,
        expect.stringContaining('Para la novena'),
      );
      expect(envios.tarjeta).toHaveBeenCalled();
      jest.useRealTimers();
    });

    it('con el combo pausado lo dice y ofrece la pizza de la casa', async () => {
      const { servicio, envios, catalog } = crearServicio([]);
      catalog.getProductos.mockResolvedValue(PRODUCTOS.slice(1));
      await servicio.verCombo(CTX);
      expect(envios.texto).toHaveBeenCalledWith(
        CTX,
        expect.stringContaining('no está disponible'),
      );
    });
  });

  it('con el tamaño nombrado el botón es "Pedir ahora"', async () => {
    const { servicio, envios } = crearServicio([]);

    await servicio.atender(CTX, 'precio de la hawaiana mediana');
    expect(envios.tarjeta).toHaveBeenCalledWith(
      CTX,
      expect.objectContaining({
        botones: [
          { id: 'ck:pedir:v-hm', titulo: '🛒 Pedir ahora' },
          { id: 'ck:lomismo:menu', titulo: 'Ver el menú' },
        ],
      }),
    );
  });

  it('"con coca cola" tras ver el combo arranca el pedido', async () => {
    const { servicio, checkout } = crearServicio([
      'El combo no admite cambios ni adicionales.',
    ]);

    await expect(servicio.atender(CTX, 'Con Coca cola')).resolves.toBe(true);
    expect(checkout.manejar).toHaveBeenCalledWith(CTX, {
      tipo: 'boton',
      id: 'ck:combo:v-coca',
    });
  });

  it('"la de 20" lista las pizzas de ese precio', async () => {
    const { servicio, envios } = crearServicio([]);

    await servicio.atender(CTX, 'regálame la de 20');
    expect(envios.textoConOpciones).toHaveBeenCalledWith(
      CTX,
      expect.stringContaining('• Personal: Hawaiana'),
      expect.any(Array),
    );
  });

  describe('la pizza de la casa después de la respuesta', () => {
    afterEach(() => jest.useRealTimers());

    it('"precio" a secas recibe la tabla y la Especial lista para pedir', async () => {
      jest.useFakeTimers({ now: ABIERTO });
      const { servicio, envios } = crearServicio([]);

      await servicio.atender(CTX, 'precio');
      expect(envios.textoConOpciones).toHaveBeenCalledWith(
        CTX,
        expect.stringContaining('Personal: de $20.000 a $26.000'),
        expect.any(Array),
      );
      expect(envios.tarjeta).toHaveBeenCalledTimes(1);
      expect(envios.tarjeta).toHaveBeenCalledWith(
        CTX,
        expect.objectContaining({
          cuerpo: expect.stringContaining('La firma de la casa') as string,
          imagenUrl: 'https://fotos.test/especial.jpg',
        }),
      );
      expect(envios.marcarInteres).toHaveBeenCalledWith(CTX, 'p-esp');
    });

    it('el horario va seguido de la Especial con sus tres tamaños', async () => {
      jest.useFakeTimers({ now: ABIERTO });
      const { servicio, envios } = crearServicio([]);

      await servicio.atender(CTX, 'Hasta q horas laboran');
      expect(envios.texto).toHaveBeenCalledWith(
        CTX,
        expect.stringContaining('Nuestro horario'),
      );
      expect(envios.tarjeta).toHaveBeenCalledWith(
        CTX,
        expect.objectContaining({
          botones: [
            { id: 'ck:pedir:v-ep', titulo: '🛒 Personal' },
            { id: 'ck:pedir:v-em', titulo: '🛒 Mediana' },
            { id: 'ck:pedir:v-eg', titulo: '🛒 Grande' },
          ],
        }),
      );
    });

    it('con el local cerrado solo va el horario', async () => {
      jest.useFakeTimers({ now: CERRADO });
      const { servicio, envios } = crearServicio([]);

      await servicio.atender(CTX, 'Hasta q horas laboran');
      expect(envios.texto).toHaveBeenCalled();
      expect(envios.tarjeta).not.toHaveBeenCalled();
    });

    it('el precio de un sabor no trae además la Especial', async () => {
      jest.useFakeTimers({ now: ABIERTO });
      const { servicio, envios } = crearServicio([]);

      await servicio.atender(CTX, 'precio de la hawaiana');
      expect(envios.tarjeta).toHaveBeenCalledTimes(1);
      expect(envios.marcarInteres).not.toHaveBeenCalledWith(CTX, 'p-esp');
    });
  });

  it('da el tiempo aproximado de entrega', async () => {
    const { servicio, envios } = crearServicio([]);

    await servicio.atender(CTX, 'cuanto se demora');
    expect(envios.texto).toHaveBeenCalledWith(
      CTX,
      expect.stringContaining('30 minutos'),
    );
  });

  it('un reclamo pasa a una persona', async () => {
    const { servicio, equipo } = crearServicio([]);

    await servicio.atender(CTX, 'Estoy afuera');
    expect(equipo.derivar).toHaveBeenCalledWith(CTX);
  });

  it('quien dice que va a retirar recibe la confirmación y el menú', async () => {
    const { servicio, envios } = crearServicio([]);

    await servicio.atender(CTX, 'Retirarla manito');
    expect(envios.texto).toHaveBeenCalledWith(
      CTX,
      expect.stringContaining('recoger tu pedido'),
    );
    expect(envios.catalogo).toHaveBeenCalledTimes(1);
  });

  it('un segundo "gracias" seguido no repite el "con gusto"', async () => {
    const { servicio, envios } = crearServicio([
      '¡Con gusto! 🍕 Aquí estoy si se te antoja algo.',
    ]);

    await expect(servicio.atender(CTX, 'Gracias')).resolves.toBe(true);
    expect(envios.texto).not.toHaveBeenCalled();
  });

  describe('preguntas sugeridas del anuncio', () => {
    afterEach(() => jest.useRealTimers());

    it('la reserva explica el pedido programado y ofrece la pizza de la casa', async () => {
      jest.useFakeTimers({ now: ABIERTO });
      const { servicio, envios } = crearServicio([]);

      await expect(
        servicio.atender(CTX, 'Quiero hacer una reserva.'),
      ).resolves.toBe(true);
      expect(envios.texto).toHaveBeenCalledWith(
        CTX,
        expect.stringContaining('desde las 4:00 p. m.'),
      );
      expect(envios.tarjeta).toHaveBeenCalledTimes(1);
    });

    it('sin adicionales en el catálogo, personalizar lo contesta el flujo normal', async () => {
      const { servicio, envios } = crearServicio([]);

      await servicio.atender(
        CTX,
        '¿Se puede personalizar la pizza con ingredientes adicionales?',
      );
      expect(envios.texto).not.toHaveBeenCalledWith(
        CTX,
        expect.stringContaining('Le puedes agregar'),
      );
    });

    it('el área de entrega trae "Ver el menú" y la pizza de la casa (dic 2026: 0 de 18 compraron)', async () => {
      jest.useFakeTimers({ now: ABIERTO });
      const { servicio, envios } = crearServicio([]);

      await servicio.atender(CTX, '¿Cuál es el área de entrega habitual?');
      expect(envios.textoConOpciones).toHaveBeenCalledWith(
        CTX,
        expect.stringContaining('zona urbana'),
        expect.arrayContaining([
          { id: 'ck:lomismo:menu', titulo: 'Ver el menú' },
        ]),
      );
      expect(envios.tarjeta).toHaveBeenCalledTimes(1);
    });

    it('el descuento por volumen también ofrece la pizza de la casa', async () => {
      jest.useFakeTimers({ now: ABIERTO });
      const { servicio, envios } = crearServicio([]);

      await servicio.atender(
        CTX,
        '¿Hay algún descuento adicional para pedidos grandes?',
      );
      expect(envios.tarjeta).toHaveBeenCalledTimes(1);
    });
  });
});

describe('RespuestaFijaWhatsappService: "1 grande" tras mostrar un producto', () => {
  const TARJETA = ['⭐ La firma de la casa\nPizza Horebs Especial 🍕'];

  it('arranca el pedido del producto mostrado en ese tamaño y cantidad', async () => {
    const { servicio, checkout, catalog } = crearServicio(TARJETA);

    await expect(servicio.atender(CTX, '2 grandes')).resolves.toBe(true);

    expect(catalog.resolverCarrito).toHaveBeenCalledWith([
      { varianteId: 'v-eg', cantidad: 2 },
    ]);
    expect(checkout.iniciar).toHaveBeenCalledWith(
      CTX,
      [{ varianteId: 'v-eg', cantidad: 2 }],
      0,
      null,
    );
  });

  it('si el producto mostrado no tiene ese tamaño no arranca nada', async () => {
    const { servicio, checkout } = crearServicio([
      'Pizza Hawaiana 🍕\n• Personal $20.000',
    ]);

    await servicio.atender(CTX, 'una grande');

    expect(checkout.iniciar).not.toHaveBeenCalled();
  });

  it('con un checkout en curso no lo reinicia', async () => {
    const { servicio, checkout, envios } = crearServicio(TARJETA);
    envios.obtener.mockResolvedValue({ paso: 'direccion' });

    await servicio.atender(CTX, '1 grande');

    expect(checkout.iniciar).not.toHaveBeenCalled();
  });
});
