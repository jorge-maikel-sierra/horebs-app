import { BOTON } from './checkout-whatsapp';
import {
  construirEstados,
  cuerpoPlantilla,
  productoPrincipal,
  diaLocal,
  motivoPorDefecto,
  planificarEnvios,
  primerNombre,
  type ClienteHistorial,
  type EstadoContacto,
  type OpcionesPlan,
} from './plantillas-whatsapp';

const TEL = '573001112233';
// Miércoles 9 dic 2026, 6:30 p. m. en Bogotá.
const AHORA = new Date('2026-12-09T23:30:00Z');
const OPCIONES: OpcionesPlan = {
  audiencia: 'todos',
  motivo: 'Motivo del mes.',
};

function fecha(dia: string, hora = '19:00'): Date {
  return new Date(`${dia}T${hora}:00-05:00`);
}

function cliente(
  dias: string[],
  extra: Partial<ClienteHistorial> = {},
): ClienteHistorial {
  return {
    clienteId: 'cli-1',
    nombre: 'maría josé pérez',
    telefono: TEL,
    pedidos: dias.map((d, i) => ({ id: `p-${i}`, fecha: fecha(d) })),
    ...extra,
  };
}

function estado(
  parcial: Partial<EstadoContacto> = {},
): Map<string, EstadoContacto> {
  return new Map([
    [
      TEL,
      {
        sinPromociones: false,
        conversoConBot: true,
        ultimaInteraccion: null,
        envios: [],
        ...parcial,
      },
    ],
  ]);
}

describe('planificarEnvios', () => {
  it('manda la reseña al día siguiente del primer pedido, desde las 6 p. m.', () => {
    const plan = planificarEnvios(
      [cliente(['2026-12-08'])],
      estado(),
      AHORA,
      OPCIONES,
    );
    expect(plan).toEqual([
      expect.objectContaining({
        tipo: 'resena_dia1',
        clave: 'resena:cli-1',
        parametros: ['María'],
      }),
    ]);
    const temprano = new Date('2026-12-09T21:00:00Z'); // 4 p. m.
    expect(
      planificarEnvios([cliente(['2026-12-08'])], estado(), temprano, OPCIONES),
    ).toEqual([]);
  });

  it('no manda la reseña si ya le preguntaron qué tal estuvo el pedido', () => {
    const c = cliente(['2026-12-08']);
    c.pedidos[0].recompraEnviada = true;
    expect(planificarEnvios([c], estado(), AHORA, OPCIONES)).toEqual([]);
  });

  it('recompra a los 10 días con el producto del último pedido', () => {
    const c = cliente(['2026-11-01', '2026-11-29']);
    c.pedidos[1].producto = 'pizza hawaiana personal';
    const [envio] = planificarEnvios([c], estado(), AHORA, OPCIONES);
    expect(envio).toMatchObject({
      tipo: 'recompra_dia10',
      clave: 'dia10:p-1',
      parametros: ['María', 'pizza hawaiana personal'],
    });
  });

  it('a quien suele pedir los miércoles le escribe el miércoles, una hora antes', () => {
    const c = cliente(['2026-11-18', '2026-11-25', '2026-12-02']);
    c.pedidos[2].producto = 'pizza horebs especial grande';
    expect(planificarEnvios([c], estado(), AHORA, OPCIONES)).toEqual([
      expect.objectContaining({
        tipo: 'recompra_habitual',
        clave: 'habitual:cli-1:2026-12-09',
        parametros: ['María', 'pizza horebs especial grande'],
      }),
    ]);
    const cincoYMedia = new Date('2026-12-09T22:30:00Z');
    expect(planificarEnvios([c], estado(), cincoYMedia, OPCIONES)).toEqual([]);
  });

  it('quien tiene costumbre no recibe la recompra del día 10 en otro día', () => {
    // Martes de costumbre; el último pedido fue un domingo, hace 10 días.
    const c = cliente(['2026-11-10', '2026-11-17', '2026-11-24', '2026-11-29']);
    expect(planificarEnvios([c], estado(), AHORA, OPCIONES)).toEqual([]);
  });

  it('la recompra por costumbre usa la plantilla aprobada de recompra', () => {
    expect(cuerpoPlantilla('recompra_habitual', ['Ana', 'x'])).toMatchObject({
      template: { name: 'horebs_recompra_dia10' },
    });
  });

  it('dormido a los 30 días y último mensaje a los 60', () => {
    expect(
      planificarEnvios([cliente(['2026-11-09'])], estado(), AHORA, OPCIONES)[0],
    ).toMatchObject({
      tipo: 'dormido_dia30',
      parametros: ['María', 'Motivo del mes.'],
    });
    expect(
      planificarEnvios([cliente(['2026-10-10'])], estado(), AHORA, OPCIONES)[0],
    ).toMatchObject({
      tipo: 'ultimo_dia60',
    });
  });

  it('difusión de fecha especial y de viernes solo a recurrentes', () => {
    const novenas = new Date('2026-12-16T22:15:00Z'); // 5:15 p. m.
    const recurrente = cliente(['2026-11-20', '2026-12-08']);
    expect(
      planificarEnvios([recurrente], estado(), novenas, OPCIONES)[0],
    ).toMatchObject({
      tipo: 'novenas',
      clave: 'novenas:2026-12-16:cli-1',
    });
    const viernes = new Date('2026-12-11T22:15:00Z');
    expect(
      planificarEnvios(
        [cliente(['2026-11-20', '2026-12-05'])],
        estado(),
        viernes,
        OPCIONES,
      )[0],
    ).toMatchObject({
      tipo: 'viernes',
    });
    expect(
      planificarEnvios([cliente(['2026-12-05'])], estado(), viernes, OPCIONES),
    ).toEqual([]);
  });

  it('respeta la baja, la audiencia del bot y el horario', () => {
    const c = [cliente(['2026-12-08'])];
    expect(
      planificarEnvios(c, estado({ sinPromociones: true }), AHORA, OPCIONES),
    ).toEqual([]);
    expect(
      planificarEnvios(c, estado({ conversoConBot: false }), AHORA, {
        ...OPCIONES,
        audiencia: 'bot',
      }),
    ).toEqual([]);
    expect(
      planificarEnvios(c, estado(), new Date('2026-12-10T02:30:00Z'), OPCIONES), // 9:30 p. m.
    ).toEqual([]);
  });

  it('no repite, pausa tras dos sin respuesta y topa dos promociones por semana', () => {
    const c = [cliente(['2026-11-01', '2026-11-29'])];
    const yaEnviado = estado({
      envios: [
        { clave: 'dia10:p-1', fecha: fecha('2026-12-08'), promocional: true },
      ],
    });
    expect(planificarEnvios(c, yaEnviado, AHORA, OPCIONES)).toEqual([]);
    const sinRespuesta = estado({
      ultimaInteraccion: fecha('2026-11-01'),
      envios: [
        { clave: 'x', fecha: fecha('2026-11-20'), promocional: true },
        { clave: 'y', fecha: fecha('2026-11-27'), promocional: true },
      ],
    });
    expect(planificarEnvios(c, sinRespuesta, AHORA, OPCIONES)).toEqual([]);
    const dosEnLaSemana = estado({
      ultimaInteraccion: fecha('2026-12-08'),
      envios: [
        { clave: 'a', fecha: fecha('2026-12-04'), promocional: true },
        { clave: 'b', fecha: fecha('2026-12-06'), promocional: true },
      ],
    });
    expect(planificarEnvios(c, dosEnLaSemana, AHORA, OPCIONES)).toEqual([]);
  });

  it('no manda promociones a quien pidió en los últimos 3 días', () => {
    const viernes = new Date('2026-12-11T22:15:00Z');
    const recien = cliente(['2026-11-20', '2026-12-10']);
    expect(planificarEnvios([recien], estado(), viernes, OPCIONES)).toEqual([]);
  });
});

describe('cuerpoPlantilla', () => {
  it('arma los parámetros del cuerpo y el payload de cada botón', () => {
    const cuerpo = cuerpoPlantilla('recompra_dia10', [
      'María',
      'pizza hawaiana',
    ]);
    expect(cuerpo).toEqual({
      type: 'template',
      template: {
        name: 'horebs_recompra_dia10',
        language: { code: 'es' },
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: 'María' },
              { type: 'text', text: 'pizza hawaiana' },
            ],
          },
          {
            type: 'button',
            sub_type: 'quick_reply',
            index: '0',
            parameters: [{ type: 'payload', payload: BOTON.loMismo }],
          },
          {
            type: 'button',
            sub_type: 'quick_reply',
            index: '1',
            parameters: [{ type: 'payload', payload: BOTON.verMenu }],
          },
          {
            type: 'button',
            sub_type: 'quick_reply',
            index: '2',
            parameters: [{ type: 'payload', payload: BOTON.noRecibir }],
          },
        ],
      },
    });
  });

  it('la reseña solo lleva el nombre (su botón es un enlace fijo)', () => {
    const cuerpo = cuerpoPlantilla('resena_dia1', ['Ana']) as {
      template: { components: unknown[] };
    };
    expect(cuerpo.template.components).toHaveLength(1);
  });
});

describe('utilidades', () => {
  it('primerNombre limpia y pone mayúscula', () => {
    expect(primerNombre('  CARLOS andrés')).toBe('Carlos');
    expect(primerNombre(null)).toBe('amigo');
    expect(primerNombre('3001112233')).toBe('amigo');
  });

  it('diaLocal usa la hora de Bogotá', () => {
    expect(diaLocal(new Date('2026-12-10T03:00:00Z'))).toBe('2026-12-09');
  });

  it('el motivo por defecto de diciembre es el combo', () => {
    expect(motivoPorDefecto(AHORA)).toContain('$21.900');
    expect(motivoPorDefecto(new Date('2027-01-15T20:00:00Z'))).not.toContain(
      '$21.900',
    );
  });
});

describe('construirEstados', () => {
  it('junta conversación, baja y envíos previos por teléfono', () => {
    const estados = construirEstados(
      [{ telefono: TEL, ultimaInteraccion: fecha('2026-12-01') }],
      ['573009998877'],
      [
        {
          telefono: TEL,
          clave: 'dia10:p-1',
          plantilla: 'horebs_recompra_dia10',
          fecha: fecha('2026-12-05'),
        },
        {
          telefono: TEL,
          clave: 'resena:c',
          plantilla: 'horebs_resena_dia1',
          fecha: fecha('2026-12-02'),
        },
      ],
    );
    expect(estados.get(TEL)).toMatchObject({
      conversoConBot: true,
      sinPromociones: false,
      envios: [
        expect.objectContaining({ promocional: true }),
        expect.objectContaining({ promocional: false }),
      ],
    });
    expect(estados.get('573009998877')?.sinPromociones).toBe(true);
  });
});

describe('productoPrincipal', () => {
  it('toma el ítem de mayor valor con su tamaño', () => {
    expect(
      productoPrincipal([
        { subtotal: 4000, producto: 'Coca-Cola', variante: 'Única' },
        { subtotal: 15000, producto: 'Pizza Hawaiana', variante: 'Personal' },
      ]),
    ).toBe('pizza hawaiana personal');
    expect(productoPrincipal([])).toBeNull();
  });
});

describe('planificarEnvios con un chat en curso', () => {
  it('no manda plantilla a quien escribió hace menos de 2 horas', () => {
    const reciente = new Date(AHORA.getTime() - 30 * 60 * 1000);
    expect(
      planificarEnvios(
        [cliente(['2026-12-08'])],
        estado({ ultimaInteraccion: reciente }),
        AHORA,
        OPCIONES,
      ),
    ).toEqual([]);
  });

  it('sí la manda si el último mensaje fue hace más de 2 horas', () => {
    const antes = new Date(AHORA.getTime() - 3 * 60 * 60 * 1000);
    expect(
      planificarEnvios(
        [cliente(['2026-12-08'])],
        estado({ ultimaInteraccion: antes }),
        AHORA,
        OPCIONES,
      ),
    ).toHaveLength(1);
  });
});
