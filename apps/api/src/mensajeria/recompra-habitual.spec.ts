import {
  habitoDe,
  horaDeOferta,
  tocaRecompraHabitual,
  type Habito,
} from './recompra-habitual';

const VIERNES = 5;

describe('habitoDe', () => {
  it('lee el día de la semana en que más pide y su hora de siempre', () => {
    const habito = habitoDe([
      { dia: '2026-11-06', hora: 19 },
      { dia: '2026-11-13', hora: 20 },
      { dia: '2026-11-17', hora: 12 },
      { dia: '2026-11-20', hora: 18 },
    ]);
    expect(habito).toEqual({
      diaSemana: VIERNES,
      hora: 19,
      pedidosEseDia: 3,
      total: 4,
    });
  });

  it('con menos de tres días de compra no hay costumbre', () => {
    expect(
      habitoDe([
        { dia: '2026-11-06', hora: 19 },
        { dia: '2026-11-13', hora: 19 },
      ]),
    ).toBeNull();
  });

  it('dos pedidos la misma noche cuentan como un solo día', () => {
    expect(
      habitoDe([
        { dia: '2026-11-06', hora: 19 },
        { dia: '2026-11-06', hora: 21 },
        { dia: '2026-11-13', hora: 19 },
      ]),
    ).toBeNull();
  });

  it('quien pide cualquier día sin repetir no tiene costumbre', () => {
    expect(
      habitoDe([
        { dia: '2026-11-02', hora: 19 },
        { dia: '2026-11-10', hora: 19 },
        { dia: '2026-11-18', hora: 19 },
        { dia: '2026-11-26', hora: 19 },
        { dia: '2026-11-27', hora: 19 },
        { dia: '2026-11-21', hora: 19 },
        { dia: '2026-11-15', hora: 19 },
      ]),
    ).toBeNull();
  });

  it('en un empate gana el día de la compra más reciente', () => {
    const habito = habitoDe([
      { dia: '2026-11-03', hora: 19 },
      { dia: '2026-11-10', hora: 19 },
      { dia: '2026-11-13', hora: 19 },
      { dia: '2026-11-20', hora: 19 },
    ]);
    expect(habito?.diaSemana).toBe(VIERNES);
  });
});

describe('horaDeOferta', () => {
  const habito = (hora: number): Habito => ({
    diaSemana: VIERNES,
    hora,
    pedidosEseDia: 3,
    total: 3,
  });

  it('sale una hora antes de su hora de siempre', () => {
    expect(horaDeOferta(habito(19))).toBe(18);
  });

  it('nunca antes de las 11 a. m. ni después de las 8 p. m.', () => {
    expect(horaDeOferta(habito(11))).toBe(11);
    expect(horaDeOferta(habito(23))).toBe(20);
  });
});

describe('tocaRecompraHabitual', () => {
  const habito: Habito = {
    diaSemana: VIERNES,
    hora: 19,
    pedidosEseDia: 3,
    total: 3,
  };

  it('toca en su día si ya pasó una semana', () => {
    expect(tocaRecompraHabitual(habito, '2026-12-04', 7)).toBe(true);
  });

  it('no toca otro día de la semana', () => {
    expect(tocaRecompraHabitual(habito, '2026-12-03', 7)).toBe(false);
  });

  it('no toca si compró hace pocos días', () => {
    expect(tocaRecompraHabitual(habito, '2026-12-04', 3)).toBe(false);
  });

  it('pasado mes y medio sin pedir la costumbre se perdió', () => {
    expect(tocaRecompraHabitual(habito, '2026-12-04', 50)).toBe(false);
  });
});
