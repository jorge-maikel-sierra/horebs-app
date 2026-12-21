import type { DepsAjustes } from './checkout-ajustes';
import { ofrecerExtras, responderExtras } from './checkout-extras';
import { BOTON, type ContextoCheckout } from './checkout-whatsapp';
import type { CheckoutWhatsapp } from './conversaciones.tipos';

const CTX: ContextoCheckout = {
  identificadorExterno: '573157861208',
  conversacionId: 'conv-1',
  mensajeId: 'wamid.1',
};

const GRANDE = {
  varianteId: 'hawaiana-grande',
  productoNombre: 'Pizza Hawaiana',
  varianteNombre: 'Grande',
  conTamanos: true,
  cantidad: 1,
  precio: 45000,
};

const PRODUCTOS = [
  {
    id: 'bebidas',
    nombre: 'Bebidas',
    variantes: [
      {
        id: 'coca-15',
        nombre: 'Coca-Cola 1.5L',
        precio: 9000,
        precio_oferta: null,
      },
    ],
  },
];

function crearDeps(disponibles = [GRANDE], adicionales = true) {
  const historial = {
    carritoEditable: jest.fn().mockResolvedValue({
      carrito: [{ varianteId: 'hawaiana-grande', cantidad: 1 }],
      disponibles,
      productos: PRODUCTOS,
    }),
  };
  const envios = {
    guardar: jest.fn().mockResolvedValue(undefined),
    botones: jest.fn().mockResolvedValue(undefined),
    texto: jest.fn().mockResolvedValue(undefined),
    guardarCarrito: jest.fn().mockResolvedValue(undefined),
  };
  const preguntas = {
    ofrecerAdicionales: jest.fn().mockResolvedValue(adicionales),
    responderAdicionales: jest.fn().mockResolvedValue('esperando'),
  };
  const deps = { historial, envios, preguntas } as unknown as DepsAjustes;
  return { deps, historial, envios, preguntas };
}

describe('ofrecerExtras', () => {
  it('con pizza y sin bebida ofrece la bebida antes que los adicionales', async () => {
    const { deps, envios, preguntas } = crearDeps();
    const checkout: CheckoutWhatsapp = { paso: 'modalidad' };
    expect(await ofrecerExtras(deps, CTX, checkout, '¡Anotado! 🍕')).toBe(true);
    expect(checkout).toMatchObject({
      paso: 'adicionales',
      bebidaOfrecida: true,
      bebidaPendiente: true,
    });
    expect(envios.botones).toHaveBeenCalledWith(
      CTX,
      '¡Anotado! 🍕\n\n¿Le sumamos una Coca-Cola 1.5L por $9.000? 🥤',
      expect.any(Array),
    );
    expect(preguntas.ofrecerAdicionales).not.toHaveBeenCalled();
  });

  it('si ya se ofreció o no aplica, pasa directo a los adicionales', async () => {
    const { deps, envios, preguntas } = crearDeps();
    const checkout: CheckoutWhatsapp = {
      paso: 'modalidad',
      bebidaOfrecida: true,
    };
    await ofrecerExtras(deps, CTX, checkout, '¡Anotado!');
    expect(envios.botones).not.toHaveBeenCalled();
    expect(preguntas.ofrecerAdicionales).toHaveBeenCalledWith(
      CTX,
      checkout,
      '¡Anotado!',
    );
  });
});

describe('responderExtras', () => {
  const pendiente = (): CheckoutWhatsapp => ({
    paso: 'adicionales',
    bebidaOfrecida: true,
    bebidaPendiente: true,
  });

  it('con "Sí" agrega la bebida y sigue con los adicionales', async () => {
    const { deps, envios, preguntas } = crearDeps();
    const checkout = pendiente();
    const r = await responderExtras(deps, CTX, checkout, {
      tipo: 'boton',
      id: BOTON.bebidaSi,
    });
    expect(r).toBe('esperando');
    expect(envios.guardarCarrito).toHaveBeenCalledWith(CTX, [
      { varianteId: 'hawaiana-grande', cantidad: 1 },
      { varianteId: 'coca-15', cantidad: 1 },
    ]);
    expect(preguntas.ofrecerAdicionales).toHaveBeenCalledWith(
      CTX,
      checkout,
      'Listo ✅ Agregué una Coca-Cola 1.5L ($9.000).',
    );
    expect(checkout.bebidaPendiente).toBeUndefined();
  });

  it('con "no" escrito y sin adicionales avisa y sigue el checkout', async () => {
    const { deps, envios } = crearDeps([GRANDE], false);
    const r = await responderExtras(deps, CTX, pendiente(), {
      tipo: 'texto',
      texto: 'no',
    });
    expect(r).toBe('listo');
    expect(envios.guardarCarrito).not.toHaveBeenCalled();
    expect(envios.texto).toHaveBeenCalledWith(CTX, 'Listo, sin bebida 👍');
  });

  it('sin la pregunta de bebida abierta responde los adicionales de siempre', async () => {
    const { deps, preguntas } = crearDeps();
    const entrada = { tipo: 'boton' as const, id: BOTON.adicionalesNo };
    await responderExtras(deps, CTX, { paso: 'adicionales' }, entrada);
    expect(preguntas.responderAdicionales).toHaveBeenCalled();
  });
});
