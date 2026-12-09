import type { CheckoutEnviosService } from './checkout-envios.service';
import type { CheckoutHistorialService } from './checkout-historial.service';
import type { CheckoutPreguntasService } from './checkout-preguntas.service';
import type { ContextoCheckout } from './checkout-whatsapp';
import type { CheckoutWhatsapp } from './conversaciones.tipos';
import type { PasoAEquipoService } from './paso-a-equipo.service';
import { PedidoAbiertoService } from './pedido-abierto.service';
import { TEXTO_PEDIDO_CORREGIDO } from './pedido-abierto';

const CTX: ContextoCheckout = {
  canal: 'messenger',
  identificadorExterno: 'psid-1',
  conversacionId: 'cv-1',
  mensajeId: 'mid.1',
};

function crear(
  checkout: CheckoutWhatsapp | null,
  opciones: {
    carrito?: number;
    ultimo?: { estado: string; canal?: string; total?: number } | null;
  } = {},
) {
  const envios = {
    obtener: jest.fn().mockResolvedValue(checkout),
    obtenerCarrito: jest
      .fn()
      .mockResolvedValue(
        Array.from({ length: opciones.carrito ?? 0 }, () => ({})),
      ),
    guardar: jest.fn().mockResolvedValue(undefined),
    texto: jest.fn().mockResolvedValue(undefined),
    textoConOpciones: jest.fn().mockResolvedValue(undefined),
    limpiar: jest.fn().mockResolvedValue(undefined),
    reiniciarModelo: jest.fn().mockResolvedValue(undefined),
  };
  const preguntas = {
    resumenActual: jest.fn().mockResolvedValue('*Total: $45.000*'),
  };
  const historial = {
    pedidoEnCurso: jest.fn().mockResolvedValue(null),
    ultimoPedido: jest
      .fn()
      .mockResolvedValue(
        opciones.ultimo
          ? { id: 'be4d6afb-1', modalidad: 'domicilio', ...opciones.ultimo }
          : null,
      ),
  };
  const equipo = {
    derivar: jest.fn().mockResolvedValue(undefined),
    avisar: jest.fn().mockResolvedValue(undefined),
  };
  const servicio = new PedidoAbiertoService(
    envios as unknown as CheckoutEnviosService,
    preguntas as unknown as CheckoutPreguntasService,
    historial as unknown as CheckoutHistorialService,
    equipo as unknown as PasoAEquipoService,
  );
  return { servicio, envios, preguntas, historial, equipo };
}

describe('PedidoAbiertoService.atenderDuda', () => {
  it('la primera duda recibe el resumen real con corregir y una persona', async () => {
    const checkout: CheckoutWhatsapp = { paso: 'hora' };
    const { servicio, envios, equipo } = crear(checkout);

    await expect(servicio.atenderDuda(CTX)).resolves.toBe(true);

    expect(envios.textoConOpciones).toHaveBeenCalledWith(
      CTX,
      expect.stringContaining('*Total: $45.000*'),
      expect.arrayContaining([expect.objectContaining({ id: 'ped:corregir' })]),
    );
    expect(checkout.dudas).toEqual({ paso: 'hora', veces: 1 });
    expect(equipo.derivar).not.toHaveBeenCalled();
  });

  it('la segunda duda en el mismo paso pasa a una persona (freno de bucle)', async () => {
    const checkout: CheckoutWhatsapp = {
      paso: 'hora',
      dudas: { paso: 'hora', veces: 1 },
    };
    const { servicio, envios, equipo } = crear(checkout);

    await expect(servicio.atenderDuda(CTX)).resolves.toBe(true);

    expect(equipo.derivar).toHaveBeenCalledWith(CTX);
    expect(envios.textoConOpciones).not.toHaveBeenCalled();
  });

  it('sin checkout o con una persona atendiendo no la toma', async () => {
    await expect(crear(null).servicio.atenderDuda(CTX)).resolves.toBe(false);
    await expect(
      crear({ paso: 'pago', pausado: true }).servicio.atenderDuda(CTX),
    ).resolves.toBe(false);
  });
});

describe('PedidoAbiertoService: corregir, estado y pedido abierto', () => {
  it('corregir borra el pedido y la sesión del modelo', async () => {
    const { servicio, envios } = crear({ paso: 'pago' });

    await servicio.corregir(CTX);

    expect(envios.limpiar).toHaveBeenCalledWith(CTX);
    expect(envios.reiniciarModelo).toHaveBeenCalledWith(CTX);
    expect(envios.texto).toHaveBeenCalledWith(CTX, TEXTO_PEDIDO_CORREGIDO);
  });

  it('"¿ya salió?" con el pedido en camino contesta el estado', async () => {
    const { servicio, envios, equipo } = crear(null, {
      ultimo: { estado: 'en_camino' },
    });

    await expect(servicio.contarEstado(CTX)).resolves.toBe(true);

    expect(envios.texto).toHaveBeenCalledWith(
      CTX,
      expect.stringContaining('en camino'),
    );
    expect(equipo.derivar).not.toHaveBeenCalled();
  });

  it('con el pedido ya entregado lo revisa una persona', async () => {
    const { servicio, equipo } = crear(null, {
      ultimo: { estado: 'entregado' },
    });

    await servicio.contarEstado(CTX);

    expect(equipo.derivar).toHaveBeenCalledWith(
      CTX,
      expect.stringContaining('entregado'),
    );
  });

  it('sin pedido de esta noche no contesta', async () => {
    await expect(crear(null).servicio.contarEstado(CTX)).resolves.toBe(false);
  });

  it('un carrito con productos cuenta como pedido abierto', async () => {
    await expect(
      crear(null, { carrito: 1 }).servicio.hayPedidoAbierto(CTX),
    ).resolves.toBe(true);
    await expect(crear(null).servicio.hayPedidoAbierto(CTX)).resolves.toBe(
      false,
    );
  });

  it('un pedido de esta noche sin entregar cuenta como reciente', async () => {
    const { servicio, historial } = crear(null);
    historial.pedidoEnCurso.mockResolvedValue('p-1');

    await expect(servicio.hayPedidoAbiertoOReciente(CTX)).resolves.toBe(true);
  });
});

describe('PedidoAbiertoService.saludarConPedidoEnCurso (6 dic 2026)', () => {
  it('con un pedido sin entregar saluda con su estado', async () => {
    const { servicio, envios } = crear(null, {
      ultimo: { estado: 'pendiente' },
    });
    await expect(servicio.saludarConPedidoEnCurso(CTX)).resolves.toBe(true);
    expect(envios.texto).toHaveBeenCalledWith(
      CTX,
      expect.stringContaining('¡Hola de nuevo!'),
    );
  });

  it.each(['entregado', 'cancelado'])('con el pedido %s no', async (estado) => {
    const { servicio, envios } = crear(null, { ultimo: { estado } });
    await expect(servicio.saludarConPedidoEnCurso(CTX)).resolves.toBe(false);
    expect(envios.texto).not.toHaveBeenCalled();
  });
});

describe('PedidoAbiertoService.contarTotal', () => {
  it('con el pedido de esta noche en curso contesta su total', async () => {
    const { servicio, envios } = crear(null, {
      ultimo: { estado: 'confirmado', total: 30000 },
    });
    await expect(servicio.contarTotal(CTX)).resolves.toBe(true);
    expect(envios.texto).toHaveBeenCalledWith(
      CTX,
      expect.stringContaining('*$30.000*, con el domicilio incluido'),
    );
  });

  it('con un pedido armándose no contesta: eso es del checkout', async () => {
    const { servicio, envios } = crear(null, {
      carrito: 1,
      ultimo: { estado: 'confirmado', total: 30000 },
    });
    await expect(servicio.contarTotal(CTX)).resolves.toBe(false);
    expect(envios.texto).not.toHaveBeenCalled();
  });

  it('sin pedido de esta noche devuelve false', async () => {
    const { servicio } = crear(null);
    await expect(servicio.contarTotal(CTX)).resolves.toBe(false);
  });
});
