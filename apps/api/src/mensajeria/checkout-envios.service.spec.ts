import type { InteresProductoService } from './interes-producto.service';
import type { ContextoCheckout } from './checkout-whatsapp';
import type { ConversionesMetaService } from './conversiones-meta.service';
import { CheckoutEnviosService } from './checkout-envios.service';
import type {
  CheckoutWhatsapp,
  ConversacionesService,
} from './conversaciones.service';
import type { MetaGraphService } from './meta-graph.service';
import { imagenAptaWhatsapp } from './imagen-whatsapp';

jest.mock('./imagen-whatsapp', () => ({
  imagenAptaWhatsapp: jest.fn().mockResolvedValue(true),
}));

const CTX: ContextoCheckout = {
  identificadorExterno: '573157861208',
  conversacionId: 'conv-1',
  mensajeId: 'wamid.9',
};
const BOTONES = [
  { id: 'domicilio', titulo: 'Domicilio' },
  { id: 'retiro', titulo: 'Retirar' },
];

function crearServicio() {
  const conversaciones = {
    registrarMensaje: jest.fn().mockResolvedValue(undefined),
    guardarCheckout: jest.fn().mockResolvedValue(undefined),
    guardarCarrito: jest.fn().mockResolvedValue(undefined),
    obtenerCheckout: jest.fn().mockResolvedValue({ paso: 'pago' }),
    guardarTelefono: jest.fn().mockResolvedValue(undefined),
    reiniciarInteraccionGemini: jest.fn().mockResolvedValue(undefined),
    listarMensajes: jest.fn().mockResolvedValue([
      { direccion: 'entrante', texto: 'Ana Pérez 300 111 2233' },
      { direccion: 'saliente_bot', texto: 'Llámanos al 3157861208' },
      { direccion: 'entrante', texto: 'Calle 44 bis 7-72' },
    ]),
  };
  const metaGraph = {
    enviarMensajeSesion: jest.fn().mockResolvedValue(undefined),
    enviarBotones: jest.fn().mockResolvedValue(undefined),
    enviarLista: jest.fn().mockResolvedValue(undefined),
    enviarCatalogo: jest.fn().mockResolvedValue('catalogo'),
    enviarInteractivo: jest.fn().mockResolvedValue(undefined),
  };
  const conversiones = { avisarConversacion: jest.fn() };
  const interes = {
    marcar: jest.fn().mockResolvedValue(undefined),
    marcarCarrito: jest.fn().mockResolvedValue(undefined),
    ultimosMensajesBot: jest.fn().mockResolvedValue(['hola']),
  };
  const servicio = new CheckoutEnviosService(
    conversaciones as unknown as ConversacionesService,
    metaGraph as unknown as MetaGraphService,
    conversiones as unknown as ConversionesMetaService,
    interes as unknown as InteresProductoService,
  );
  return { servicio, conversaciones, metaGraph, conversiones, interes };
}

describe('CheckoutEnviosService', () => {
  describe('tarjeta', () => {
    const TARJETA = {
      cuerpo: '*Pizza Hawaiana* 🍕',
      imagenUrl: 'https://fotos.test/h.jpg',
      botones: BOTONES,
    };

    it('manda los botones con la foto arriba y lo registra', async () => {
      const { servicio, metaGraph, conversaciones } = crearServicio();

      await servicio.tarjeta(CTX, TARJETA);
      expect(metaGraph.enviarInteractivo).toHaveBeenCalledWith(
        '573157861208',
        expect.objectContaining({
          header: {
            type: 'image',
            image: { link: 'https://fotos.test/h.jpg' },
          },
        }),
      );
      expect(metaGraph.enviarBotones).not.toHaveBeenCalled();
      expect(conversaciones.registrarMensaje).toHaveBeenCalled();
    });

    it('si WhatsApp rechaza la foto, van los botones sin ella', async () => {
      const { servicio, metaGraph } = crearServicio();
      metaGraph.enviarInteractivo.mockRejectedValue(new Error('imagen'));

      await servicio.tarjeta(CTX, TARJETA);
      expect(metaGraph.enviarBotones).toHaveBeenCalledWith(
        'whatsapp',
        '573157861208',
        TARJETA.cuerpo,
        BOTONES,
      );
    });

    it('una foto que WhatsApp no acepta (más de 5 MB) no se manda', async () => {
      const { servicio, metaGraph } = crearServicio();
      jest.mocked(imagenAptaWhatsapp).mockResolvedValueOnce(false);

      await servicio.tarjeta(CTX, TARJETA);
      expect(metaGraph.enviarInteractivo).not.toHaveBeenCalled();
      expect(metaGraph.enviarBotones).toHaveBeenCalled();
    });

    it('sin foto son botones normales', async () => {
      const { servicio, metaGraph } = crearServicio();

      await servicio.tarjeta(CTX, { ...TARJETA, imagenUrl: null });
      expect(metaGraph.enviarInteractivo).not.toHaveBeenCalled();
      expect(metaGraph.enviarBotones).toHaveBeenCalled();
    });
  });

  it('texto envía el mensaje y lo registra como saliente del bot', async () => {
    const { servicio, metaGraph, conversaciones } = crearServicio();

    await servicio.texto(CTX, 'Hola');

    expect(metaGraph.enviarMensajeSesion).toHaveBeenCalledWith(
      'whatsapp',
      '573157861208',
      'Hola',
    );
    expect(conversaciones.registrarMensaje).toHaveBeenCalledWith(
      'conv-1',
      'saliente_bot',
      'Hola',
    );
  });

  it('botones deja en el historial el cuerpo con los títulos de las opciones', async () => {
    const { servicio, metaGraph, conversaciones } = crearServicio();

    await servicio.botones(CTX, '¿Cómo lo quieres?', BOTONES);

    expect(metaGraph.enviarBotones).toHaveBeenCalledWith(
      'whatsapp',
      '573157861208',
      '¿Cómo lo quieres?',
      BOTONES,
    );
    expect(conversaciones.registrarMensaje).toHaveBeenCalledWith(
      'conv-1',
      'saliente_bot',
      '¿Cómo lo quieres?\n[Domicilio · Retirar]',
    );
  });

  it('textoConOpciones manda el texto con las opciones en un solo mensaje si cabe', async () => {
    const { servicio, metaGraph, conversaciones } = crearServicio();

    await servicio.textoConOpciones(CTX, 'Hola', BOTONES);

    expect(metaGraph.enviarBotones).toHaveBeenCalledTimes(1);
    expect(metaGraph.enviarMensajeSesion).not.toHaveBeenCalled();
    expect(conversaciones.registrarMensaje).toHaveBeenCalledTimes(1);
  });

  it('textoConOpciones separa el texto largo de las opciones (Instagram admite 1000 bytes)', async () => {
    const { servicio, metaGraph } = crearServicio();
    const largo = 'ñ'.repeat(600);

    await servicio.textoConOpciones(
      { ...CTX, canal: 'instagram', identificadorExterno: 'igsid-1' },
      largo,
      BOTONES,
    );

    expect(metaGraph.enviarMensajeSesion).toHaveBeenCalledWith(
      'instagram',
      'igsid-1',
      largo,
    );
    expect(metaGraph.enviarBotones).toHaveBeenCalledWith(
      'instagram',
      'igsid-1',
      '¿Qué quieres hacer?',
      BOTONES,
    );
  });

  it('lista manda cuerpo, botón y filas, y registra las opciones', async () => {
    const { servicio, metaGraph, conversaciones } = crearServicio();

    await servicio.lista(CTX, 'Elige la hora', 'Ver horas', BOTONES);

    expect(metaGraph.enviarLista).toHaveBeenCalledWith(
      'whatsapp',
      '573157861208',
      {
        cuerpo: 'Elige la hora',
        boton: 'Ver horas',
        filas: BOTONES,
      },
    );
    expect(conversaciones.registrarMensaje).toHaveBeenCalledWith(
      'conv-1',
      'saliente_bot',
      'Elige la hora\n[Domicilio · Retirar]',
    );
  });

  it('catalogo registra que el menú salió como catálogo de WhatsApp', async () => {
    const { servicio, metaGraph, conversaciones } = crearServicio();

    await servicio.catalogo(CTX);

    expect(metaGraph.enviarCatalogo).toHaveBeenCalledWith(
      'whatsapp',
      '573157861208',
    );
    expect(conversaciones.registrarMensaje).toHaveBeenCalledWith(
      'conv-1',
      'saliente_bot',
      'Menú enviado como catálogo de WhatsApp.',
    );
  });

  it('guardar persiste el estado del checkout de esa conversación', async () => {
    const { servicio, conversaciones } = crearServicio();
    const checkout: CheckoutWhatsapp = { paso: 'pago' };

    await servicio.guardar(CTX, checkout);

    expect(conversaciones.guardarCheckout).toHaveBeenCalledWith(
      'whatsapp',
      '573157861208',
      checkout,
    );
  });

  it('reiniciarModelo borra la sesión del modelo de esa conversación', async () => {
    const { servicio, conversaciones } = crearServicio();

    await servicio.reiniciarModelo({ ...CTX, canal: 'messenger' });

    expect(conversaciones.reiniciarInteraccionGemini).toHaveBeenCalledWith(
      'messenger',
      '573157861208',
    );
  });

  it('limpiar borra el paso en curso y el carrito pendiente', async () => {
    const { servicio, conversaciones } = crearServicio();

    await servicio.limpiar(CTX);

    expect(conversaciones.guardarCheckout).toHaveBeenCalledWith(
      'whatsapp',
      '573157861208',
      null,
    );
    expect(conversaciones.guardarCarrito).toHaveBeenCalledWith(
      'whatsapp',
      '573157861208',
      null,
    );
  });

  it('obtener lee el checkout en curso del cliente', async () => {
    const { servicio, conversaciones } = crearServicio();

    await expect(servicio.obtener(CTX)).resolves.toEqual({ paso: 'pago' });
    expect(conversaciones.obtenerCheckout).toHaveBeenCalledWith(
      'whatsapp',
      '573157861208',
    );
  });

  it('guardarCarrito deja los ítems pendientes del cliente', async () => {
    const { servicio, conversaciones } = crearServicio();
    const items = [{ varianteId: 'v-1', cantidad: 2 }];

    await servicio.guardarCarrito(CTX, items);

    expect(conversaciones.guardarCarrito).toHaveBeenCalledWith(
      'whatsapp',
      '573157861208',
      items,
    );
  });

  it('respeta el canal del contexto en texto, botones y catálogo', async () => {
    const { servicio, metaGraph, conversaciones } = crearServicio();
    const ctxInstagram: ContextoCheckout = {
      ...CTX,
      canal: 'instagram',
      identificadorExterno: 'igsid-123',
    };

    await servicio.texto(ctxInstagram, 'Hola Instagram');
    expect(metaGraph.enviarMensajeSesion).toHaveBeenCalledWith(
      'instagram',
      'igsid-123',
      'Hola Instagram',
    );

    await servicio.catalogo(ctxInstagram);
    expect(metaGraph.enviarCatalogo).toHaveBeenCalledWith(
      'instagram',
      'igsid-123',
    );
    expect(conversaciones.registrarMensaje).toHaveBeenCalledWith(
      'conv-1',
      'saliente_bot',
      'Menú enviado como catálogo de WhatsApp.',
    );
  });

  it('guardarTelefono delega en ConversacionesService con el canal del contexto', async () => {
    const { servicio, conversaciones } = crearServicio();
    const ctxMessenger: ContextoCheckout = {
      ...CTX,
      canal: 'messenger',
      identificadorExterno: 'psid-888',
    };

    await servicio.guardarTelefono(ctxMessenger, '3157861208');

    expect(conversaciones.guardarTelefono).toHaveBeenCalledWith(
      'messenger',
      'psid-888',
      '3157861208',
    );
  });

  it('guardarCarrito con productos marca el carrito del chat; vacío no', async () => {
    const { servicio, interes, conversiones } = crearServicio();
    interes.marcarCarrito.mockRejectedValueOnce(new Error('caída'));

    await servicio.guardarCarrito(CTX, [{ varianteId: 'v1', cantidad: 1 }]);
    await servicio.guardarCarrito(CTX, null);

    expect(interes.marcarCarrito).toHaveBeenCalledTimes(1);
    expect(interes.marcarCarrito).toHaveBeenCalledWith('conv-1');
    expect(conversiones.avisarConversacion).toHaveBeenCalledTimes(1);
  });

  it('marcarInteres guarda el producto visto y no rompe si falla', async () => {
    const { servicio, interes } = crearServicio();
    interes.marcar.mockRejectedValueOnce(new Error('caída'));

    servicio.marcarInteres(CTX_INTERES, 'p-1');
    await Promise.resolve();

    expect(interes.marcar).toHaveBeenCalledWith('cv-1', 'p-1');
    await expect(servicio.ultimosMensajesBot(CTX_INTERES)).resolves.toEqual([
      'hola',
    ]);
  });
});

const CTX_INTERES = {
  canal: 'messenger' as const,
  identificadorExterno: 'psid-1',
  conversacionId: 'cv-1',
  mensajeId: 'mid.1',
  telefono: null,
};

describe('CheckoutEnviosService.telefonoEscrito', () => {
  it('busca solo en lo que escribió el cliente', async () => {
    const { servicio } = crearServicio();
    await expect(servicio.telefonoEscrito(CTX)).resolves.toBe('3001112233');
  });

  it('con un límite de mensajes no mira más atrás', async () => {
    const { servicio } = crearServicio();
    await expect(servicio.telefonoEscrito(CTX, 1)).resolves.toBeNull();
  });
});
