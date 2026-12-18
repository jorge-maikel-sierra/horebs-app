import { cambiarMetodoDePago, type DepsAjustes } from './checkout-ajustes';
import { quierePagarEnEfectivo } from './checkout-whatsapp';
import { TEXTO_PASO_A_EFECTIVO } from './textos-whatsapp';
import type { ContextoCheckout } from './checkout-whatsapp';

describe('quierePagarEnEfectivo', () => {
  it.each(['Voy a pagar en efectivo', 'Ok efectivo', 'pago en efectivo'])(
    '"%s" pide efectivo',
    (t) => expect(quierePagarEnEfectivo(t)).toBe(true),
  );
  it.each([
    'El billete es de $ 50.000 efectivo',
    'tienen vueltos en efectivo?',
    'hola',
  ])('"%s" no cambia el método', (t) =>
    expect(quierePagarEnEfectivo(t)).toBe(false),
  );
});

describe('cambiarMetodoDePago a efectivo', () => {
  const ctx = { conversacionId: 'c1' } as ContextoCheckout;
  function deps(cambia: boolean): {
    deps: DepsAjustes;
    texto: jest.Mock;
  } {
    const texto = jest.fn().mockResolvedValue(undefined);
    return {
      texto,
      deps: {
        envios: { texto },
        historial: {
          pasarPedidoATransferencia: jest.fn().mockResolvedValue(false),
          pasarPedidoAEfectivo: jest.fn().mockResolvedValue(cambia),
        },
        preguntas: {},
      } as unknown as DepsAjustes,
    };
  }

  it('pasa a efectivo y lo confirma sin derivar', async () => {
    const { deps: d, texto } = deps(true);
    const hecho = await cambiarMetodoDePago(d, ctx, {
      tipo: 'texto',
      texto: 'Voy a pagar en efectivo',
    });
    expect(hecho).toBe(true);
    expect(texto).toHaveBeenCalledWith(ctx, TEXTO_PASO_A_EFECTIVO);
  });

  it('si el pedido no se puede cambiar (ya pagó o mandó comprobante) no responde', async () => {
    const { deps: d, texto } = deps(false);
    const hecho = await cambiarMetodoDePago(d, ctx, {
      tipo: 'texto',
      texto: 'Voy a pagar en efectivo',
    });
    expect(hecho).toBe(false);
    expect(texto).not.toHaveBeenCalled();
  });
});
