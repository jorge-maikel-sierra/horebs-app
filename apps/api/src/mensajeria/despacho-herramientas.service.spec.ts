import type {
  CalculoPedidoBotService,
  ResultadoCalculo,
} from './calculo-pedido-bot.service';
import type { CheckoutHistorialService } from './checkout-historial.service';
import {
  DespachoHerramientasService,
  textoPedidoEnCurso,
} from './despacho-herramientas.service';
import type { PasoFunctionCall } from './gemini-cliente.service';
import type { HerramientasBotService } from './herramientas-bot.service';
import type { ContextoHerramienta } from './herramientas-bot.tipos';
import type { ResumenPedidoBotService } from './resumen-pedido-bot.service';

const CTX: ContextoHerramienta = {
  canal: 'whatsapp',
  identificadorExterno: '573157861208',
  telefono: '573157861208',
  conversacionId: 'cv-1',
};

const llamada = (name: string): PasoFunctionCall => ({
  id: 'call-9',
  type: 'function_call',
  name,
  arguments: { a: 1 },
});

function crearServicio(
  calculo: ResultadoCalculo,
  pedidoEnCurso: string | null = null,
  mensajesCliente: string[] = ['la quiero grande'],
) {
  const ejecutadas: unknown[][] = [];
  const resumenes: unknown[][] = [];
  const herramientas = {
    ejecutar: (...args: unknown[]) => {
      ejecutadas.push(args);
      return Promise.resolve('resultado');
    },
  };
  const calculos = {
    calcular: jest.fn(() => Promise.resolve(calculo)),
    mitadYMitadDe: jest.fn(),
    mitadPorTamanosDe: jest.fn(() =>
      Promise.resolve({ ok: true, texto: 'PRECIOS POR TAMAÑO' }),
    ),
  };
  const historial = {
    pedidoEnCurso: jest.fn(() => Promise.resolve(pedidoEnCurso)),
    mensajesDelCliente: jest.fn(() => Promise.resolve(mensajesCliente)),
  };
  const resumen = {
    enviar: (...args: unknown[]) => {
      resumenes.push(args);
      return Promise.resolve();
    },
    enviarCotizacionMitad: jest.fn(() => Promise.resolve()),
    enviarTamanosMitad: jest.fn(() => Promise.resolve()),
  };
  const servicio = new DespachoHerramientasService(
    herramientas as unknown as HerramientasBotService,
    calculos as unknown as CalculoPedidoBotService,
    resumen as unknown as ResumenPedidoBotService,
    historial as unknown as CheckoutHistorialService,
  );
  return { servicio, ejecutadas, resumenes, calculos, historial, resumen };
}

describe('DespachoHerramientasService.resultado', () => {
  it('cotizar_pizza_mitad_y_mitad le manda la cotización al cliente y no deja que el modelo la reescriba', async () => {
    const { servicio, calculos, resumen, ejecutadas } = crearServicio({
      ok: false,
      texto: 'x',
    });
    calculos.mitadYMitadDe.mockResolvedValueOnce({
      ok: true,
      texto: 'Pizza Grande mitad Jamón y Queso y mitad Hawaiana: $45.000.',
      variante: { id: 'v-haw' },
      varianteMitad: { id: 'v-jq' },
    });

    await expect(
      servicio.resultado(
        {
          ...llamada('cotizar_pizza_mitad_y_mitad'),
          arguments: {
            sabor_1: 'Jamón y Queso',
            sabor_2: 'Hawaiana',
            tamano: 'grande',
          },
        },
        CTX,
        'int-1',
      ),
    ).resolves.toBeNull();
    expect(calculos.mitadYMitadDe).toHaveBeenCalledWith({
      sabor1: 'Jamón y Queso',
      sabor2: 'Hawaiana',
      tamano: 'grande',
    });
    expect(resumen.enviarCotizacionMitad).toHaveBeenCalledWith(
      CTX,
      {
        texto: 'Pizza Grande mitad Jamón y Queso y mitad Hawaiana: $45.000.',
        varianteId: 'v-haw',
        varianteMitadId: 'v-jq',
      },
      'int-1',
      'call-9',
    );
    expect(ejecutadas).toEqual([]);
  });

  it('cotizar_pizza_mitad_y_mitad con un tamaño que el cliente no dijo le manda los precios de cada tamaño', async () => {
    const { servicio, calculos, resumen } = crearServicio(
      { ok: false, texto: 'x' },
      null,
      ['mitad jamón y queso y mitad pollo champiñón', 'para dos personas'],
    );

    const texto = await servicio.resultado(
      {
        ...llamada('cotizar_pizza_mitad_y_mitad'),
        arguments: {
          sabor_1: 'Jamón y Queso',
          sabor_2: 'Pollo Champiñón',
          tamano: 'mediana',
        },
      },
      CTX,
      'int-1',
    );
    expect(texto).toBeNull();
    expect(calculos.mitadYMitadDe).not.toHaveBeenCalled();
    expect(calculos.mitadPorTamanosDe).toHaveBeenCalledWith({
      sabor1: 'Jamón y Queso',
      sabor2: 'Pollo Champiñón',
      tamano: 'mediana',
    });
    expect(resumen.enviarTamanosMitad).toHaveBeenCalledWith(
      CTX,
      'PRECIOS POR TAMAÑO',
      {
        herramienta: 'cotizar_pizza_mitad_y_mitad',
        interaccionId: 'int-1',
        llamadaId: 'call-9',
      },
    );
    expect(resumen.enviarCotizacionMitad).not.toHaveBeenCalled();
  });

  it('cotizar_pizza_mitad_y_mitad sin tamaño le pregunta al cliente con los precios del catálogo', async () => {
    const { servicio, calculos, resumen } = crearServicio(
      { ok: false, texto: 'x' },
      null,
      ['me la pueden enviar mitad jamón y queso y mitad pollo champiñón'],
    );

    const texto = await servicio.resultado(
      {
        ...llamada('cotizar_pizza_mitad_y_mitad'),
        arguments: { sabor_1: 'Jamón y Queso', sabor_2: 'Pollo Champiñón' },
      },
      CTX,
      'int-1',
    );
    expect(texto).toBeNull();
    expect(calculos.mitadPorTamanosDe).toHaveBeenCalledWith({
      sabor1: 'Jamón y Queso',
      sabor2: 'Pollo Champiñón',
      tamano: null,
    });
    expect(resumen.enviarTamanosMitad).toHaveBeenCalled();
    expect(calculos.mitadYMitadDe).not.toHaveBeenCalled();
  });

  it('sin tamaño y con un sabor que no es pizza le devuelve el error al modelo', async () => {
    const { servicio, calculos, resumen } = crearServicio(
      { ok: false, texto: 'x' },
      null,
      ['mitad y mitad'],
    );
    calculos.mitadPorTamanosDe.mockResolvedValueOnce({
      ok: false,
      error: '"Coca-Cola" no es una pizza.',
    } as never);

    const texto = await servicio.resultado(
      {
        ...llamada('cotizar_pizza_mitad_y_mitad'),
        arguments: { sabor_1: 'Hawaiana', sabor_2: 'Coca-Cola' },
      },
      CTX,
      'int-1',
    );
    expect(texto).toContain('no es una pizza');
    expect(resumen.enviarTamanosMitad).not.toHaveBeenCalled();
  });

  it('calcular_pedido con una mitad y mitad de tamaño no dicho pregunta el tamaño y no calcula el total', async () => {
    const { servicio, calculos, resumen } = crearServicio(
      { ok: false, texto: 'x' },
      null,
      ['mitad y mitad por favor'],
    );

    const texto = await servicio.resultado(
      {
        ...llamada('calcular_pedido'),
        arguments: {
          items: [
            {
              producto: 'Jamón y Queso',
              segundo_sabor: 'Pollo Champiñón',
              tamano: 'mediana',
            },
          ],
        },
      },
      CTX,
      'int-1',
    );
    expect(texto).toBeNull();
    expect(resumen.enviarTamanosMitad).toHaveBeenCalledWith(
      CTX,
      'PRECIOS POR TAMAÑO',
      {
        herramienta: 'calcular_pedido',
        interaccionId: 'int-1',
        llamadaId: 'call-9',
      },
    );
    expect(calculos.calcular).not.toHaveBeenCalled();
  });

  it('cotizar_pizza_mitad_y_mitad con un sabor que no existe le devuelve el error al modelo', async () => {
    const { servicio, calculos, resumen } = crearServicio({
      ok: false,
      texto: 'x',
    });
    calculos.mitadYMitadDe.mockResolvedValueOnce({
      ok: false,
      error: 'No encontré el sabor.',
    });

    const texto = await servicio.resultado(
      {
        ...llamada('cotizar_pizza_mitad_y_mitad'),
        arguments: {
          sabor_1: 'Marciana',
          sabor_2: 'Hawaiana',
          tamano: 'grande',
        },
      },
      CTX,
      'int-1',
    );
    expect(texto).toContain('No encontré el sabor.');
    expect(resumen.enviarCotizacionMitad).not.toHaveBeenCalled();
  });

  it('una herramienta común se ejecuta y devuelve su texto', async () => {
    const { servicio, ejecutadas } = crearServicio({ ok: false, texto: 'x' });

    await expect(
      servicio.resultado(llamada('obtener_horario'), CTX, 'int-1'),
    ).resolves.toBe('resultado');
    expect(ejecutadas[0]).toEqual(['obtener_horario', { a: 1 }, CTX]);
  });

  it('calcular_pedido con un problema le devuelve el texto al modelo', async () => {
    const { servicio, resumenes } = crearServicio({
      ok: false,
      texto: 'Falta la dirección.',
    });

    await expect(
      servicio.resultado(llamada('calcular_pedido'), CTX, 'int-1'),
    ).resolves.toBe('Falta la dirección.');
    expect(resumenes).toEqual([]);
  });

  it('calcular_pedido listo manda el resumen y no queda nada que contestar', async () => {
    const listo = {
      ok: true,
      items: [],
      lineas: [],
      datos: {},
    } as unknown as ResultadoCalculo;
    const { servicio, resumenes } = crearServicio(listo);

    await expect(
      servicio.resultado(llamada('calcular_pedido'), CTX, 'int-1'),
    ).resolves.toBeNull();
    expect(resumenes[0]).toEqual([CTX, listo, 'int-1', 'call-9']);
  });
});

describe('DespachoHerramientasService con un pedido en curso', () => {
  it('calcular_pedido no arma otro pedido y le dice al modelo cuál está en curso', async () => {
    const { servicio, resumenes, calculos, historial } = crearServicio(
      { ok: false, texto: 'x' },
      '443a66d1-6f39-4f5c-bf81-88dd69d06c6e',
    );

    const texto = await servicio.resultado(
      llamada('calcular_pedido'),
      CTX,
      'int-1',
    );

    expect(historial.pedidoEnCurso).toHaveBeenCalledWith('cv-1');
    expect(texto).toBe(
      textoPedidoEnCurso('443a66d1-6f39-4f5c-bf81-88dd69d06c6e'),
    );
    expect(texto).toContain('#443a66d1');
    expect(texto).toContain('derivar_a_humano');
    expect(calculos.calcular).not.toHaveBeenCalled();
    expect(resumenes).toEqual([]);
  });

  it('las demás herramientas no miran si hay pedido en curso', async () => {
    const { servicio, historial } = crearServicio({ ok: false, texto: 'x' });

    await servicio.resultado(llamada('obtener_horario'), CTX, 'int-1');

    expect(historial.pedidoEnCurso).not.toHaveBeenCalled();
  });
});

describe('DespachoHerramientasService.derivar', () => {
  it('ejecuta derivar_a_humano sin argumentos', async () => {
    const { servicio, ejecutadas } = crearServicio({ ok: false, texto: 'x' });

    await servicio.derivar(CTX);

    expect(ejecutadas[0]).toEqual(['derivar_a_humano', {}, CTX]);
  });
});
