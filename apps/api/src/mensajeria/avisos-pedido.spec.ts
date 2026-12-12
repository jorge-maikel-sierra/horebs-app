import {
  dentroDeLaVentana,
  enVentanaDeRecompra,
  hayIncidenteReciente,
  textoAvisoEstado,
  textoRecompra,
  waId,
} from './avisos-pedido';

const HORA = 60 * 60 * 1000;
const PEDIDO = {
  id: 'abcd1234-0000-0000-0000-000000000000',
  modalidad: 'domicilio',
  direccionEntrega: 'Carrera 7H1 # 33 - 66',
};

describe('textoAvisoEstado', () => {
  it.each([
    ['confirmado', '✅ ¡Confirmamos tu pedido *#abcd1234*!'],
    ['en_preparacion', '🔥 Tu pedido *#abcd1234* ya está en el horno.'],
    ['en_camino', 'va en camino a Carrera 7H1 # 33 - 66.'],
    ['cancelado', 'fue cancelado'],
  ])('%s → texto fijo', (estado, esperado) => {
    expect(textoAvisoEstado({ ...PEDIDO, estado })).toContain(esperado);
  });

  it('entregado distingue domicilio de retiro', () => {
    expect(textoAvisoEstado({ ...PEDIDO, estado: 'entregado' })).toContain(
      'Gracias por pedirnos',
    );
    expect(
      textoAvisoEstado({ ...PEDIDO, modalidad: 'retiro', estado: 'entregado' }),
    ).toContain('está listo');
  });

  it('entregado pide la reseña de Google con el enlace directo', () => {
    for (const modalidad of ['domicilio', 'retiro']) {
      expect(
        textoAvisoEstado({ ...PEDIDO, modalidad, estado: 'entregado' }),
      ).toContain(
        'https://search.google.com/local/writereview?placeid=ChIJu6cS8Kdji44R_bd9ffP39PM',
      );
    }
  });

  it('pendiente no avisa nada (ya recibió la confirmación)', () => {
    expect(textoAvisoEstado({ ...PEDIDO, estado: 'pendiente' })).toBeNull();
  });
});

describe('textoRecompra', () => {
  const config = { valorPuntoPesos: 50, minimoCanje: 100 };

  it('con saldo canjeable muestra cuánta plata representa', () => {
    expect(textoRecompra({ ganados: 70, saldo: 410, ...config })).toContain(
      '⭐ Con esa compra sumaste 70 puntos y ya tienes 410: son *$20.500* para tu próxima compra.',
    );
  });

  it('bajo el mínimo dice desde cuánto se canjean', () => {
    expect(textoRecompra({ ganados: 40, saldo: 40, ...config })).toContain(
      'ya vas en 40. Desde 100 los puedes cambiar por descuento.',
    );
  });

  it('sin puntos queda solo la invitación', () => {
    const texto = textoRecompra(null);
    expect(texto).not.toContain('⭐');
    expect(texto).toContain('repítelo con un toque');
  });
});

describe('ventana de 24h', () => {
  const ahora = new Date('2026-10-28T20:00:00Z');
  const hace = (horas: number) => new Date(ahora.getTime() - horas * HORA);

  it('dentro de la ventana hasta las 24h', () => {
    expect(dentroDeLaVentana(hace(2), ahora)).toBe(true);
    expect(dentroDeLaVentana(hace(23.9), ahora)).toBe(true);
    expect(dentroDeLaVentana(hace(24), ahora)).toBe(false);
  });

  it('la recompra sale solo en la última hora', () => {
    expect(enVentanaDeRecompra(hace(22.9), ahora)).toBe(false);
    expect(enVentanaDeRecompra(hace(23), ahora)).toBe(true);
    expect(enVentanaDeRecompra(hace(23.8), ahora)).toBe(true);
    expect(enVentanaDeRecompra(hace(24), ahora)).toBe(false);
  });
});

describe('waId', () => {
  it('agrega el prefijo 57 si es teléfono local de 10 dígitos', () => {
    expect(waId('3187592616')).toBe('573187592616');
  });

  it('mantiene el 57 si ya viene con prefijo país', () => {
    expect(waId('+573187592616')).toBe('573187592616');
    expect(waId('573187592616')).toBe('573187592616');
  });
});

describe('hayIncidenteReciente y el aviso de entrega', () => {
  const AHORA = new Date('2026-12-10T19:00:00Z');
  const msg = (
    direccion: 'entrante' | 'saliente_bot',
    texto: string,
    media_tipo: 'imagen' | null = null,
    minutos = 30,
  ) => ({
    id: texto,
    conversacion_id: 'c',
    direccion,
    texto,
    autor_usuario_id: null,
    created_at: new Date(AHORA.getTime() - minutos * 60000).toISOString(),
    media_tipo,
  });
  const pedido = {
    id: '90efe9a2-0000-0000-0000-000000000000',
    estado: 'entregado',
    modalidad: 'domicilio',
    direccionEntrega: 'Calle 1',
  };

  it('una queja reciente es un incidente y no se pide la reseña', () => {
    const incidente = hayIncidenteReciente(
      [msg('entrante', 'Soy alergico a los champiñones')],
      AHORA,
    );
    expect(incidente).toBe(true);
    expect(textoAvisoEstado(pedido, incidente)).not.toContain('reseña');
    expect(textoAvisoEstado(pedido, false)).toContain('reseña');
  });

  it('una imagen sin respuesta de comprobante es incidente', () => {
    expect(
      hayIncidenteReciente(
        [
          msg('entrante', '📎 Imagen', 'imagen'),
          msg('saliente_bot', '¡Recibí tu archivo! 📎'),
        ],
        AHORA,
      ),
    ).toBe(true);
  });

  it('el comprobante de la transferencia no es incidente', () => {
    expect(
      hayIncidenteReciente(
        [
          msg('entrante', '📎 Imagen', 'imagen'),
          msg('saliente_bot', '¡Recibido el comprobante del pedido *#1*!'),
        ],
        AHORA,
      ),
    ).toBe(false);
  });

  it('una queja de hace más de 3 horas no cuenta', () => {
    expect(
      hayIncidenteReciente([msg('entrante', 'llegó frio', null, 400)], AHORA),
    ).toBe(false);
  });
});
