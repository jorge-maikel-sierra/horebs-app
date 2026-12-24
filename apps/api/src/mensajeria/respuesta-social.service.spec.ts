import type { CheckoutEnviosService } from './checkout-envios.service';
import type { ConversacionCompleta } from './conversaciones.tipos';
import { MENSAJE_DERIVACION } from './aviso-equipo.service';
import type { BotonRespuesta } from './mensajes-interactivos';
import type { EventoEntrante } from './parseo-webhook';
import type { PedidoAbiertoService } from './pedido-abierto.service';
import type { PedidoSocialService } from './pedido-social.service';
import { RespuestaSocialService } from './respuesta-social.service';
import type { VitrinaSocialService } from './vitrina-social.service';

const CONVERSACION = { id: 'cv-1', estado: 'bot' } as ConversacionCompleta;

function evento(extra: Partial<EventoEntrante> = {}): EventoEntrante {
  return {
    canal: 'messenger',
    identificadorExterno: 'psid-1',
    telefono: null,
    texto: 'hola',
    procedenciaAnuncio: null,
    mensajeId: 'mid.1',
    ...extra,
  };
}

interface Opciones {
  ultimoBot?: string[];
  inicioProducto?: boolean;
  categoria?: boolean;
  atiendePedido?: boolean;
  /** Hay checkout en curso (lo retoma el pedido social). */
  checkout?: boolean;
  carrito?: number;
  duda?: boolean;
  pedidoDeLaNoche?: boolean;
  /** El cliente tiene un pedido anterior para repetir (Messenger). */
  loMismo?: boolean;
  /** "1 grande" con un producto recién mostrado. */
  pedidoCorto?: boolean;
}

function crearServicio(opciones: Opciones = {}) {
  const textos: string[] = [];
  const conOpciones: { texto: string; opciones: BotonRespuesta[] }[] = [];
  const registrados: string[] = [];
  const llamadas: string[] = [];
  const envios = {
    texto: (_c: unknown, t: string) => {
      textos.push(t);
      return Promise.resolve();
    },
    textoConOpciones: (_c: unknown, texto: string, o: BotonRespuesta[]) => {
      conOpciones.push({ texto, opciones: o });
      return Promise.resolve();
    },
    registrar: (_c: unknown, t: string) => {
      registrados.push(t);
      return Promise.resolve();
    },
    ultimosMensajesBot: () => Promise.resolve(opciones.ultimoBot ?? []),
    obtener: () => Promise.resolve(opciones.checkout ? {} : null),
    obtenerCarrito: () =>
      Promise.resolve(
        Array.from({ length: opciones.carrito ?? 0 }, () => ({
          varianteId: 'v-1',
          cantidad: 1,
        })),
      ),
  };
  const pedido = {
    iniciarProducto: (_c: unknown, nombre: string) => {
      llamadas.push(`producto:${nombre}`);
      return Promise.resolve(opciones.inicioProducto ?? false);
    },
    atenderBoton: (_c: unknown, id: string) => {
      llamadas.push(`boton:${id}`);
      return Promise.resolve(opciones.atiendePedido ?? false);
    },
    retomarCheckout: () => {
      if (opciones.checkout) llamadas.push('repreguntar');
      return Promise.resolve(opciones.checkout ?? false);
    },
    ofrecerLoMismo: () => {
      if (opciones.loMismo) llamadas.push('loMismo');
      return Promise.resolve(opciones.loMismo ?? false);
    },
    pedidoCorto: (_c: unknown, texto: string) => {
      if (opciones.pedidoCorto) llamadas.push(`corto:${texto}`);
      return Promise.resolve(opciones.pedidoCorto ?? false);
    },
  };
  const vitrina = {
    precios: () => {
      llamadas.push('precios');
      return Promise.resolve();
    },
    enviarMenu: (_c: unknown, paraPedir: boolean) => {
      llamadas.push(paraPedir ? 'menu:pedir' : 'menu');
      return Promise.resolve();
    },
    preguntarSabor: (_c: unknown, tamano: string) => {
      llamadas.push(`sabor:${tamano}`);
      return Promise.resolve();
    },
    tamanos: () => {
      llamadas.push('tamanos');
      return Promise.resolve();
    },
    mostrarCategoria: (_c: unknown, categoriaId: string) => {
      llamadas.push(`categoria:${categoriaId}`);
      return Promise.resolve(opciones.categoria ?? true);
    },
  };
  const abierto = {
    derivar: (ctx: { identificadorExterno: string }) => {
      llamadas.push(`derivar:${ctx.identificadorExterno}`);
      textos.push(MENSAJE_DERIVACION);
      return Promise.resolve();
    },
    hayPedidoAbierto: () =>
      Promise.resolve(
        Boolean(opciones.checkout) || (opciones.carrito ?? 0) > 0,
      ),
    atenderDuda: () => {
      if (opciones.duda) llamadas.push('duda');
      return Promise.resolve(opciones.duda ?? false);
    },
    corregir: () => {
      llamadas.push('corregir');
      return Promise.resolve();
    },
    contarEstado: () => {
      if (opciones.pedidoDeLaNoche) llamadas.push('estado');
      return Promise.resolve(opciones.pedidoDeLaNoche ?? false);
    },
  };
  const servicio = new RespuestaSocialService(
    envios as unknown as CheckoutEnviosService,
    pedido as unknown as PedidoSocialService,
    vitrina as unknown as VitrinaSocialService,
    abierto as unknown as PedidoAbiertoService,
  );
  return { servicio, textos, conOpciones, registrados, llamadas };
}

describe('RespuestaSocialService: respuestas fijas', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    // Miércoles 3:00 p.m. en Bogotá.
    jest.setSystemTime(new Date('2026-11-04T15:00:00-05:00'));
  });
  afterEach(() => jest.useRealTimers());

  it('un saludo presenta al asistente y ofrece el menú de inicio, sin pasar por Gemini', async () => {
    const { servicio, conOpciones } = crearServicio();

    await expect(servicio.atender(evento(), CONVERSACION)).resolves.toBe(true);

    expect(conOpciones[0].texto).toContain(
      'asistente virtual de Pizzería Horebs',
    );
    expect(conOpciones[0].texto).toContain('"humano"');
    expect(conOpciones[0].opciones.map((o) => o.id)).toEqual([
      'mnu:menu',
      'mnu:pedir',
      'mnu:horario',
      'ped:repetir',
      'mnu:descuento',
      'mnu:humano',
    ]);
  });

  it('un saludo de quien ya pidió por este chat recibe "¿lo mismo de la última vez?" en vez del menú de inicio', async () => {
    const { servicio, conOpciones, llamadas } = crearServicio({
      loMismo: true,
    });

    await expect(servicio.atender(evento(), CONVERSACION)).resolves.toBe(true);

    expect(llamadas).toContain('loMismo');
    expect(conOpciones).toEqual([]);
  });

  it('el descuento del 20% se contesta según el día y la hora', async () => {
    const { servicio, conOpciones } = crearServicio();

    await servicio.atender(
      evento({ texto: '¿Cómo aplico el 20% de descuento?' }),
      CONVERSACION,
    );

    expect(conOpciones[0].texto).toContain(
      'Hoy miércoles tienes 20% de descuento',
    );
    expect(conOpciones[0].texto).toContain('hasta las 8:00 p.m.');
  });

  it('el mismo descuento fuera del horario explica la regla', async () => {
    jest.setSystemTime(new Date('2026-11-07T12:00:00-05:00'));
    const { servicio, conOpciones } = crearServicio();

    await servicio.atender(evento({ texto: 'hay descuento?' }), CONVERSACION);

    expect(conOpciones[0].texto).toContain(
      'solo los miércoles y jueves, hasta las 8:00 p.m.',
    );
    expect(conOpciones[0].texto).toContain('Hoy sábado no está activo');
  });

  it('horario, ubicación, domicilio y pagos salen de los datos del negocio', async () => {
    const { servicio, conOpciones } = crearServicio();

    for (const texto of [
      'cual es el horario',
      'dónde están ubicados',
      'cuanto cuesta el domicilio',
      'como pago',
    ]) {
      await servicio.atender(evento({ texto }), CONVERSACION);
    }

    expect(conOpciones[0].texto).toContain('4:00pm – 11:00pm');
    expect(conOpciones[1].texto).toContain('Carrera 7 # 17B - 66');
    expect(conOpciones[2].texto).toContain('$5.000');
    expect(conOpciones[3].texto).toContain('efectivo, transferencia y tarjeta');
    expect(conOpciones[3].texto).toContain('Nequi');
  });

  it('el botón del menú de inicio responde igual que el texto', async () => {
    const { servicio, conOpciones } = crearServicio();

    await servicio.atender(
      evento({ entrada: { tipo: 'boton', id: 'mnu:descuento' } }),
      CONVERSACION,
    );

    expect(conOpciones[0].texto).toContain('20% de descuento');
  });

  it('lo que no reconoce lo deja pasar para que responda Gemini', async () => {
    const { servicio, conOpciones, textos } = crearServicio();

    await expect(
      servicio.atender(
        evento({ texto: '¿Qué trae la Horebs Especial?' }),
        CONVERSACION,
      ),
    ).resolves.toBe(false);
    expect(conOpciones).toEqual([]);
    expect(textos).toEqual([]);
  });
});

describe('RespuestaSocialService: menú, pedido y persona', () => {
  it('"1 grande" tras mostrar un producto lo anota el pedido, sin pasar por Gemini', async () => {
    const { servicio, llamadas, conOpciones } = crearServicio({
      pedidoCorto: true,
    });

    await expect(
      servicio.atender(evento({ texto: '1 grande' }), CONVERSACION),
    ).resolves.toBe(true);

    expect(llamadas).toEqual(['corto:1 grande']);
    expect(conOpciones).toEqual([]);
  });

  it('un tamaño suelto sin pizza clara pregunta el sabor en vez de repetir el menú', async () => {
    const { servicio, llamadas } = crearServicio();

    await expect(
      servicio.atender(evento({ texto: 'Grande' }), CONVERSACION),
    ).resolves.toBe(true);

    expect(llamadas).toEqual(['sabor:Grande']);
  });

  it('un tamaño suelto con el checkout en curso no pregunta el sabor', async () => {
    const { servicio, llamadas } = crearServicio({ checkout: true });

    await servicio.atender(evento({ texto: 'Grande' }), CONVERSACION);

    expect(llamadas).not.toContain('sabor:Grande');
  });

  it('"el menú" manda el menú de la vitrina', async () => {
    const { servicio, llamadas, conOpciones } = crearServicio();

    await servicio.atender(
      evento({ texto: 'Me regalas el menú' }),
      CONVERSACION,
    );

    expect(llamadas).toEqual(['menu']);
    expect(conOpciones).toEqual([]);
  });

  it('"hacer un pedido" manda el menú para pedir', async () => {
    const { servicio, llamadas } = crearServicio();

    await servicio.atender(
      evento({ texto: 'Hacer un pedido 🛵' }),
      CONVERSACION,
    );

    expect(llamadas).toEqual(['menu:pedir']);
  });

  it('si piden el WhatsApp manda el enlace que abre el chat', async () => {
    const { servicio, conOpciones } = crearServicio();

    await servicio.atender(
      evento({ texto: 'Cuál es el número de WhatsApp' }),
      CONVERSACION,
    );

    expect(conOpciones[0].texto).toContain('https://wa.me/573157861208');
  });

  it('"agregar al pedido" de una tarjeta inicia el pedido por botones', async () => {
    const { servicio, llamadas } = crearServicio({ inicioProducto: true });

    await expect(
      servicio.atender(
        evento({ texto: 'Quiero pedir Pizza Hawaiana' }),
        CONVERSACION,
      ),
    ).resolves.toBe(true);
    expect(llamadas).toEqual(['producto:Pizza Hawaiana']);
  });

  it('si el producto no existe sigue su camino (Gemini)', async () => {
    const { servicio } = crearServicio({ inicioProducto: false });

    await expect(
      servicio.atender(
        evento({ texto: 'Quiero pedir una lasaña' }),
        CONVERSACION,
      ),
    ).resolves.toBe(false);
  });

  it('la pregunta por porciones la contesta la vitrina (con la pizza de la conversación)', async () => {
    const { servicio, llamadas } = crearServicio();

    await servicio.atender(
      evento({ texto: 'Cuantas porciones trae la mediana' }),
      CONVERSACION,
    );

    expect(llamadas).toEqual(['tamanos']);
  });

  it('la pregunta por precios la contesta la vitrina', async () => {
    const { servicio, llamadas } = crearServicio();

    await servicio.atender(
      evento({ texto: 'Que precio tiene las pizzas' }),
      CONVERSACION,
    );

    expect(llamadas).toEqual(['precios']);
  });

  it('"humano" deriva, avisa al equipo y confirma sin hablar de pedidos', async () => {
    const { servicio, textos, llamadas } = crearServicio();

    await servicio.atender(
      evento({ texto: 'Mi vida necesito hablar con una persona' }),
      CONVERSACION,
    );

    expect(llamadas).toEqual(['derivar:psid-1']);
    expect(textos[0]).toContain('una persona te responde por acá mismo');
    expect(textos[0]).not.toContain('pedido');
  });

  it('dos preguntas en un mensaje reciben las dos respuestas fijas', async () => {
    const { servicio, conOpciones } = crearServicio();

    await servicio.atender(
      evento({
        texto:
          'buenas tardes me dicen cuánto cuesta el domicilio porfa, es que no tengo carro. tienen whatsapp?',
      }),
      CONVERSACION,
    );

    const enviados = conOpciones.map((c) => c.texto).join('\n');
    expect(enviados).toContain('wa.me');
    expect(enviados).toContain('zona urbana de Riohacha');
    expect(conOpciones).toHaveLength(2);
  });

  it('"humano" junto a otra pregunta solo deriva', async () => {
    const { servicio, llamadas, textos } = crearServicio();
    await servicio.atender(
      evento({
        texto:
          'quiero hablar con una persona porque necesito saber cuál es el whatsapp de ustedes por favor',
      }),
      CONVERSACION,
    );
    expect(llamadas).toEqual(['derivar:psid-1']);
    expect(textos).toHaveLength(1);
  });

  it('una categoría muestra sus productos; si no tiene, no se atiende', async () => {
    const ok = crearServicio();
    await expect(
      ok.servicio.atender(
        evento({ entrada: { tipo: 'boton', id: 'cat:cat-1' } }),
        CONVERSACION,
      ),
    ).resolves.toBe(true);
    expect(ok.llamadas).toEqual(['categoria:cat-1']);

    const vacia = crearServicio({ categoria: false });
    await expect(
      vacia.servicio.atender(
        evento({ entrada: { tipo: 'boton', id: 'cat:cat-9' } }),
        CONVERSACION,
      ),
    ).resolves.toBe(false);
  });

  it('"Agregar otro" vuelve a mostrar el menú', async () => {
    const { servicio, llamadas } = crearServicio();

    await servicio.atender(
      evento({ entrada: { tipo: 'boton', id: 'ped:mas' } }),
      CONVERSACION,
    );

    expect(llamadas).toEqual(['menu']);
  });

  it('los botones del pedido (tamaño, cantidad, seguir) se delegan al pedido social', async () => {
    const { servicio, llamadas } = crearServicio({ atiendePedido: true });

    await expect(
      servicio.atender(
        evento({ entrada: { tipo: 'boton', id: 'ped:q:v-1:2' } }),
        CONVERSACION,
      ),
    ).resolves.toBe(true);
    expect(llamadas).toEqual(['boton:ped:q:v-1:2']);
  });
});

describe('RespuestaSocialService: con un pedido abierto (fase 2 del plan)', () => {
  it('"Listo" al "¿algo más?" sigue el pedido, no se despide', async () => {
    const { servicio, llamadas, conOpciones } = crearServicio({
      carrito: 1,
      atiendePedido: true,
    });

    await expect(
      servicio.atender(evento({ texto: 'Listo' }), CONVERSACION),
    ).resolves.toBe(true);

    expect(llamadas).toEqual(['boton:ped:fin']);
    expect(conOpciones).toEqual([]);
  });

  it('"no" con carrito también sigue el pedido; "sí" agrega otro', async () => {
    const { servicio, llamadas } = crearServicio({
      carrito: 2,
      atiendePedido: true,
    });

    await servicio.atender(evento({ texto: 'no' }), CONVERSACION);
    await servicio.atender(evento({ texto: 'Sí' }), CONVERSACION);

    expect(llamadas).toEqual(['boton:ped:fin', 'menu']);
  });

  it('con el checkout en curso, "listo" repite la pregunta del paso', async () => {
    const { servicio, llamadas } = crearServicio({ checkout: true });

    await servicio.atender(evento({ texto: 'ok' }), CONVERSACION);

    expect(llamadas).toEqual(['repreguntar']);
  });

  it('sin pedido abierto, "listo" sigue siendo un agradecimiento', async () => {
    const { servicio, conOpciones, llamadas } = crearServicio();

    await servicio.atender(evento({ texto: 'listo' }), CONVERSACION);

    expect(llamadas).toEqual([]);
    expect(conOpciones[0].texto).toContain('¡Con gusto!');
  });

  it('un segundo "gracias" seguido no repite el "con gusto" con los botones', async () => {
    const { servicio, conOpciones } = crearServicio({
      ultimoBot: ['¡Con gusto! 🍕 Aquí estoy si se te antoja algo.'],
    });

    await servicio.atender(evento({ texto: 'listo' }), CONVERSACION);

    expect(conOpciones).toHaveLength(0);
  });

  it('"¿No son 45 mil???" en el checkout recibe el resumen real', async () => {
    const { servicio, llamadas } = crearServicio({ duda: true });

    await expect(
      servicio.atender(evento({ texto: '¿No son 45 mil???' }), CONVERSACION),
    ).resolves.toBe(true);

    expect(llamadas).toEqual(['duda']);
  });

  it('"¿Ya salió??" contesta con el estado del pedido de la noche', async () => {
    const { servicio, llamadas } = crearServicio({ pedidoDeLaNoche: true });

    await servicio.atender(evento({ texto: '¿Ya salió??' }), CONVERSACION);

    expect(llamadas).toEqual(['estado']);
  });

  it('"¿Ya salió?" sin pedido de esta noche sigue su camino', async () => {
    const { servicio } = crearServicio();

    await expect(
      servicio.atender(evento({ texto: '¿Ya salió?' }), CONVERSACION),
    ).resolves.toBe(false);
  });

  it('la dirección del cliente con un pedido abierto no recibe la del local', async () => {
    const { servicio, conOpciones } = crearServicio({ checkout: true });

    await expect(
      servicio.atender(
        evento({ texto: 'mi dirección: frente al parque' }),
        CONVERSACION,
      ),
    ).resolves.toBe(false);
    expect(conOpciones).toEqual([]);
  });

  it('sin pedido abierto, "¿cuál es la dirección?" sí recibe la del local', async () => {
    const { servicio, conOpciones } = crearServicio();

    await servicio.atender(
      evento({ texto: '¿Cuál es la dirección?' }),
      CONVERSACION,
    );

    expect(conOpciones[0].texto).toContain('Carrera 7 # 17B - 66');
  });

  it('"Corregir pedido" borra el pedido y manda el menú para pedir', async () => {
    const { servicio, llamadas } = crearServicio();

    await servicio.atender(
      evento({ entrada: { tipo: 'boton', id: 'ped:corregir' } }),
      CONVERSACION,
    );

    expect(llamadas).toEqual(['corregir', 'menu:pedir']);
  });
});
