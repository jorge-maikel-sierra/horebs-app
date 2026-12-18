import {
  anuncioDePedido,
  conversacionAEventos,
  estadoPlantilla,
  limiteActividad,
  logAEvento,
  mensajeAEvento,
  paginarEventos,
  pedidoAEventos,
  plantillaAEvento,
  unirAnuncios,
  variantesTelefono,
} from './actividad-reglas';
import type {
  EventoActividadDto,
  FilaConversacionActividad,
  FilaPedidoActividad,
  FilaPlantillaActividad,
} from './actividad.tipos';

const pedido = (
  extra: Partial<FilaPedidoActividad> = {},
): FilaPedidoActividad => ({
  id: 'p1',
  canal: 'whatsapp_bot',
  estado: 'entregado',
  total: 45000,
  created_at: '2026-12-10T22:00:00Z',
  pagado_en: null,
  pago_estado: null,
  comprobante_recibido_en: null,
  recompra_enviada_en: null,
  origen_fuente: null,
  origen_anuncio_id: null,
  origen_ref: null,
  conversacion_id: null,
  ...extra,
});

const conversacion = (
  extra: Partial<FilaConversacionActividad> = {},
): FilaConversacionActividad => ({
  id: 'c1',
  canal: 'whatsapp',
  estado: 'bot',
  ultima_interaccion: '2026-12-10T22:00:00Z',
  origen_fuente: null,
  origen_anuncio_id: null,
  origen_titulo: null,
  origen_capturado_en: null,
  derivado_en: null,
  seguimiento_etapa: null,
  seguimiento_enviado_en: null,
  oferta_enviada_en: null,
  ...extra,
});

const evento = (id: string, ocurrio_en: string): EventoActividadDto => ({
  id,
  ocurrio_en,
  categoria: 'mensaje',
  direccion: 'entrante',
  autor: 'cliente',
  canal: 'whatsapp',
  titulo: id,
  detalle: null,
  estado: null,
  referencia_id: null,
});

describe('variantesTelefono', () => {
  it('devuelve el celular con y sin 57', () => {
    expect(variantesTelefono('3148234968')).toEqual([
      '3148234968',
      '573148234968',
    ]);
    expect(variantesTelefono('+57 314 823 4968')).toEqual([
      '3148234968',
      '573148234968',
    ]);
  });

  it('sin número no hay variantes', () => {
    expect(variantesTelefono(null)).toEqual([]);
    expect(variantesTelefono('abc')).toEqual([]);
  });

  it('solo deja dígitos: nada que se cuele en un filtro', () => {
    expect(variantesTelefono('3148),id.neq.(1')).toEqual(['31481', '5731481']);
  });
});

describe('limiteActividad', () => {
  it('aplica un valor por defecto y un tope', () => {
    expect(limiteActividad(undefined)).toBe(50);
    expect(limiteActividad(0)).toBe(50);
    expect(limiteActividad(20)).toBe(20);
    expect(limiteActividad(9999)).toBe(200);
  });
});

describe('mensajeAEvento', () => {
  it('distingue cliente, bot y persona', () => {
    const base = {
      id: 'm1',
      conversacion_id: 'c1',
      texto: 'hola',
      created_at: '2026-12-10T22:00:00Z',
      media_tipo: null,
      autor_usuario_id: null,
    };
    const e = mensajeAEvento({ ...base, direccion: 'entrante' }, 'whatsapp');
    expect(e).toMatchObject({ autor: 'cliente', direccion: 'entrante' });
    const b = mensajeAEvento(
      { ...base, direccion: 'saliente_bot' },
      'messenger',
    );
    expect(b).toMatchObject({
      autor: 'bot',
      direccion: 'saliente',
      canal: 'messenger',
    });
    const h = mensajeAEvento(
      { ...base, direccion: 'saliente_humano', media_tipo: 'image' },
      'whatsapp',
    );
    expect(h).toMatchObject({ autor: 'persona', detalle: '[image] hola' });
  });
});

describe('plantillas', () => {
  const fila: FilaPlantillaActividad = {
    id: 'e1',
    clave: 'reactivacion:573148234968',
    plantilla: 'reactivacion',
    telefono: '573148234968',
    estado: 'enviado',
    error: null,
    enviado_en: '2026-12-10T22:00:00Z',
    entregado_en: null,
    leido_en: null,
    fallo_detalle: null,
  };

  it('muestra lo más avanzado: leído > entregado > enviado', () => {
    expect(estadoPlantilla(fila)).toBe('enviado');
    expect(estadoPlantilla({ ...fila, entregado_en: 'x' })).toBe('entregado');
    expect(estadoPlantilla({ ...fila, entregado_en: 'x', leido_en: 'y' })).toBe(
      'leido',
    );
  });

  it('el fallo queda en el detalle', () => {
    const e = plantillaAEvento({
      ...fila,
      estado: 'fallido',
      fallo_detalle: 'Número inválido',
    });
    expect(e).toMatchObject({
      estado: 'fallido',
      detalle: 'Número inválido',
      autor: 'sistema',
    });
  });
});

describe('pedidoAEventos', () => {
  it('un pedido simple es un solo evento', () => {
    expect(pedidoAEventos(pedido())).toHaveLength(1);
  });

  it('suma pago, comprobante e invitación a repetir', () => {
    const e = pedidoAEventos(
      pedido({
        pagado_en: '2026-12-10T22:05:00Z',
        pago_estado: 'pagado',
        comprobante_recibido_en: '2026-12-10T22:03:00Z',
        recompra_enviada_en: '2026-12-17T22:00:00Z',
      }),
    );
    expect(e.map((x) => x.id)).toEqual([
      'pedido:p1',
      'pedido-pago:p1',
      'pedido-comprobante:p1',
      'pedido-recompra:p1',
    ]);
    expect(e.every((x) => x.referencia_id === 'p1')).toBe(true);
  });
});

describe('anuncios', () => {
  it('un pedido sin origen no trae anuncio', () => {
    expect(anuncioDePedido(pedido())).toBeNull();
  });

  it('el anuncio del chat y del pedido es uno solo', () => {
    const delChat = conversacionAEventos(
      conversacion({
        origen_fuente: 'ad',
        origen_anuncio_id: 'A1',
        origen_titulo: 'Pizza 2x1',
        origen_capturado_en: '2026-12-01T10:00:00Z',
      }),
    );
    expect(delChat[0]).toMatchObject({
      categoria: 'anuncio',
      titulo: 'Llegó desde un anuncio: Pizza 2x1',
    });
    const unidos = unirAnuncios([
      {
        anuncio_id: 'A1',
        fuente: 'ad',
        titulo: null,
        capturado_en: '2026-12-02T00:00:00Z',
        via: 'pedido',
      },
      {
        anuncio_id: 'A1',
        fuente: 'ad',
        titulo: 'Pizza 2x1',
        capturado_en: '2026-12-01T10:00:00Z',
        via: 'conversacion',
      },
    ]);
    expect(unidos).toHaveLength(1);
    expect(unidos[0].via).toBe('conversacion');
  });
});

describe('conversacionAEventos', () => {
  it('registra la derivación a una persona y el seguimiento automático', () => {
    const e = conversacionAEventos(
      conversacion({
        derivado_en: '2026-12-10T22:00:00Z',
        seguimiento_enviado_en: '2026-12-10T23:00:00Z',
        seguimiento_etapa: 'recordatorio_enviado',
      }),
    );
    expect(e.map((x) => x.id)).toEqual([
      'conv-derivado:c1',
      'conv-seguimiento:c1',
    ]);
  });
});

describe('paginarEventos', () => {
  const todos = [
    evento('a', '2026-12-10T10:00:00Z'),
    evento('b', '2026-12-10T12:00:00Z'),
    evento('c', '2026-12-10T11:00:00Z'),
  ];

  it('ordena del más reciente al más antiguo y avisa si hay más', () => {
    const p = paginarEventos(todos, 2, undefined);
    expect(p.eventos.map((e) => e.id)).toEqual(['b', 'c']);
    expect(p.siguiente).toBe('2026-12-10T11:00:00Z');
  });

  it('la página siguiente continúa donde quedó el cursor, sin repetir', () => {
    const p = paginarEventos(todos, 2, '2026-12-10T11:00:00Z');
    expect(p.eventos.map((e) => e.id)).toEqual(['a']);
    expect(p.siguiente).toBeNull();
  });

  it('en empate de hora el orden es estable por id', () => {
    const e = paginarEventos(
      [
        evento('z', '2026-12-10T10:00:00Z'),
        evento('y', '2026-12-10T10:00:00Z'),
      ],
      10,
      undefined,
    );
    expect(e.eventos.map((x) => x.id)).toEqual(['y', 'z']);
  });
});

describe('logAEvento', () => {
  it('muestra el estado de entrega y el tipo de cobro, o el motivo del fallo', () => {
    const base = {
      id: 'l1',
      id_externo: 'w1',
      estado: 'leido',
      created_at: '2026-12-10T22:00:00Z',
      fallo_detalle: null,
      categoria: 'marketing',
    };
    expect(logAEvento(base)).toMatchObject({
      id: 'entrega:l1',
      categoria: 'entrega',
      estado: 'leido',
      detalle: 'Tipo de conversación: marketing',
    });
    expect(
      logAEvento({
        ...base,
        estado: 'fallido',
        fallo_detalle: 'Número inválido',
      }).detalle,
    ).toBe('Número inválido');
  });
});
