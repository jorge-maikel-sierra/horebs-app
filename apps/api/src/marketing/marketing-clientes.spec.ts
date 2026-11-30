import { armarCicloVida, celularValido } from './marketing-clientes';

const CORTE = Date.parse('2026-11-30T23:00:00-05:00');
const hace = (dias: number): string =>
  new Date(CORTE - dias * 86_400_000).toISOString();
const pedido = (celular: string | null, dias: number, total = 10_000) => ({
  celular,
  total,
  creado_en: hace(dias),
});
const ventana = { inicio: CORTE - 30 * 86_400_000, corte: CORTE };

describe('celularValido', () => {
  it('une los formatos del mismo celular', () => {
    expect(celularValido('+57 315 786 1208')).toBe('3157861208');
    expect(celularValido('3157861208')).toBe('3157861208');
  });

  it('descarta los números de relleno de la caja', () => {
    expect(celularValido('3000000000')).toBeNull();
    expect(celularValido('0000000000')).toBeNull();
    expect(celularValido('12345')).toBeNull();
    expect(celularValido(null)).toBeNull();
  });
});

describe('armarCicloVida', () => {
  const ciclo = armarCicloVida(
    [
      pedido('a', 100),
      pedido('a', 80),
      pedido('b', 10, 30_000),
      pedido('c', 400, 20_000),
      pedido('c', 300, 20_000),
      pedido(null, 5),
    ],
    ventana,
  );

  it('segmenta por días sin comprar', () => {
    expect(ciclo.segmentos.map((s) => [s.clave, s.clientes])).toEqual([
      ['activos', 1],
      ['en_riesgo', 1],
      ['dormidos', 0],
      ['perdidos', 1],
    ]);
  });

  it('mide la recompra solo con quienes ya tuvieron tiempo de volver', () => {
    expect(ciclo.recompra[0]).toEqual({
      dias: 30,
      elegibles: 1,
      recompraron: 1,
      pct: 100,
    });
  });

  it('calcula el valor a 12 meses de la cohorte que ya los cumplió', () => {
    expect(ciclo.valor_vida).toEqual({
      clientes: 1,
      valor_12m: 40_000,
      pedidos_12m: 2,
    });
  });

  it('declara qué parte del período está identificada', () => {
    expect(ciclo.periodo).toEqual({
      nuevos: 1,
      recurrentes: 0,
      ventas_nuevos: 30_000,
      ventas_recurrentes: 0,
      identificados_pct: 50,
    });
  });

  it('sin historial no inventa porcentajes', () => {
    const vacio = armarCicloVida([], ventana);
    expect(vacio.con_recompra_pct).toBeNull();
    expect(vacio.valor_vida.valor_12m).toBeNull();
    expect(vacio.concentracion_top20_pct).toBeNull();
  });
});
