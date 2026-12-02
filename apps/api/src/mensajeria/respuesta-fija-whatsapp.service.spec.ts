import type { CheckoutEnviosService } from './checkout-envios.service';
import type { ContextoCheckout } from './checkout-whatsapp';
import {
  fijaWhatsappDe,
  RespuestaFijaWhatsappService,
} from './respuesta-fija-whatsapp.service';

const CTX: ContextoCheckout = {
  canal: 'whatsapp',
  identificadorExterno: '573157861208',
  conversacionId: 'cv-1',
  mensajeId: 'wamid.1',
};

describe('fijaWhatsappDe', () => {
  it.each([
    'Buenasme puede regalar el menú y precios',
    'Carta x fa',
    'Me regala por favor el menú',
  ])('"%s" pide el menú', (texto) => {
    expect(fijaWhatsappDe(texto)).toBe('menu');
  });

  it.each(['Dirección', 'dónde están ubicados', 'cual es la dirección?'])(
    '"%s" pide la dirección del negocio',
    (texto) => {
      expect(fijaWhatsappDe(texto)).toBe('ubicacion');
    },
  );

  it.each(['Ok', 'gracias', 'okey'])('"%s" es un agradecimiento', (texto) => {
    expect(fijaWhatsappDe(texto)).toBe('gracias');
  });

  it.each([
    'quiero una pizza hawaiana mediana',
    'dónde están ubicados y a qué hora abren',
    '¿Hay algún descuento adicional para pedidos grandes?',
    'q vale la pizza familiar',
  ])('"%s" lo contesta el modelo', (texto) => {
    expect(fijaWhatsappDe(texto)).toBeNull();
  });
});

function crearServicio(ultimosBot: string[]) {
  const envios = {
    catalogo: jest.fn().mockResolvedValue(undefined),
    texto: jest.fn().mockResolvedValue(undefined),
    ultimosMensajesBot: jest.fn().mockResolvedValue(ultimosBot),
  };
  const servicio = new RespuestaFijaWhatsappService(
    envios as unknown as CheckoutEnviosService,
  );
  return { servicio, envios };
}

describe('RespuestaFijaWhatsappService', () => {
  it('manda el catálogo cuando piden el menú y los precios', async () => {
    const { servicio, envios } = crearServicio([]);

    await expect(servicio.atender(CTX, 'el menú y precios')).resolves.toBe(
      true,
    );
    expect(envios.catalogo).toHaveBeenCalledWith(CTX, expect.any(String));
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
});
