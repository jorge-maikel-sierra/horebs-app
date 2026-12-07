import {
  claveHabitualMessenger,
  textoLoMismoDeSiempre,
  tocaHabitualMessenger,
} from './recompra-habitual-messenger';

// Pide los viernes a las 7 p. m. (Bogotá = UTC-5).
const VIERNES = ['2026-11-06', '2026-11-13', '2026-11-20'].map(
  (d) => new Date(`${d}T19:00:00-05:00`),
);
const HORA = 60 * 60 * 1000;

describe('tocaHabitualMessenger', () => {
  const viernes630 = new Date('2026-12-04T18:30:00-05:00');

  it('su día, desde una hora antes de su hora y con la ventana abierta: sí', () => {
    expect(
      tocaHabitualMessenger(
        {
          pedidos: VIERNES,
          ultimaInteraccion: new Date(viernes630.getTime() - 5 * HORA),
        },
        viernes630,
      ),
    ).toBe(true);
  });

  it('con la ventana de 24 h cerrada no se le puede escribir', () => {
    expect(
      tocaHabitualMessenger(
        {
          pedidos: VIERNES,
          ultimaInteraccion: new Date(viernes630.getTime() - 25 * HORA),
        },
        viernes630,
      ),
    ).toBe(false);
  });

  it('con la ventana cerrada pero suscrito a los mensajes de marketing: sí', () => {
    expect(
      tocaHabitualMessenger(
        {
          pedidos: VIERNES,
          ultimaInteraccion: new Date(viernes630.getTime() - 25 * HORA),
          suscrito: true,
        },
        viernes630,
      ),
    ).toBe(true);
  });

  it('antes de la hora de la oferta todavía no', () => {
    const viernes5 = new Date('2026-12-04T17:00:00-05:00');
    expect(
      tocaHabitualMessenger(
        { pedidos: VIERNES, ultimaInteraccion: viernes5 },
        viernes5,
      ),
    ).toBe(false);
  });

  it('otro día de la semana no', () => {
    const jueves = new Date('2026-12-03T19:00:00-05:00');
    expect(
      tocaHabitualMessenger(
        { pedidos: VIERNES, ultimaInteraccion: jueves },
        jueves,
      ),
    ).toBe(false);
  });

  it('sin costumbre (menos de 3 días con pedido) no', () => {
    expect(
      tocaHabitualMessenger(
        { pedidos: VIERNES.slice(0, 2), ultimaInteraccion: viernes630 },
        viernes630,
      ),
    ).toBe(false);
  });
});

describe('textos y claves', () => {
  it('la clave es una por cliente y día, distinta de la de WhatsApp', () => {
    expect(claveHabitualMessenger('c-1', '2026-12-04')).toBe(
      'habitual-ms:c-1:2026-12-04',
    );
  });

  it('"¿lo mismo de siempre?" con la lista y el subtotal', () => {
    const texto = textoLoMismoDeSiempre([
      {
        varianteId: 'v',
        productoNombre: 'Pizza Hawaiana',
        varianteNombre: 'Mediana',
        conTamanos: true,
        cantidad: 2,
        precio: 35000,
      },
    ]);
    expect(texto).toContain('¿Te mando lo mismo de siempre?');
    expect(texto).toContain('2x Pizza Hawaiana (Mediana)');
    expect(texto).toContain('$70.000');
  });
});
